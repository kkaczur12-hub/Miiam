import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { one, sql } from "./db";

/**
 * Les comptes, côté serveur.
 *
 * Un e-mail, un mot de passe, une session signée. Rien de plus, parce que rien de plus
 * n'est utile : le produit n'a ni profil public, ni pseudo, ni photo.
 *
 * **Pourquoi un compte plutôt qu'un e-mail seul.** Tout l'état vivait dans le
 * localStorage — réponses, favoris, plats refusés, placard, historique. Cela marche pour
 * une personne sur un téléphone, et cela perd tout au changement d'appareil ou au
 * nettoyage du navigateur, c'est-à-dire précisément le jour où quelqu'un revient. Le
 * début de l'essai était dans le même panier : il suffisait de vider le localStorage
 * pour s'offrir trois jours de plus, indéfiniment.
 *
 * **La session est une signature, pas une ligne en base.** Le cookie porte l'identité et
 * l'état d'accès, scellés par un HMAC : le vérifier ne demande donc aucune requête, et
 * les pages continuent de fonctionner si la base est momentanément injoignable. C'est le
 * même principe que le reste de l'architecture — la base ne sert qu'à ce qui s'écrit.
 *
 * Le prix de ce choix est assumé : une résiliation n'est visible qu'au renouvellement du
 * cookie. On le borne donc à sept jours, et on le renouvelle à chaque lecture réussie.
 */

export const NOM_COOKIE = "miam_session";

/** Sept jours : c'est le retard maximal entre une résiliation et sa prise d'effet. */
const DUREE_SESSION_S = 7 * 24 * 60 * 60;

/** Coût 12 : environ 250 ms sur un serveur Vercel — assez lent pour décourager, assez rapide pour ne pas gêner. */
const COUT_BCRYPT = 12;

/** Huit caractères, et rien d'autre. Les règles de complexité produisent des mots de passe pires, notés sur un papier. */
export const LONGUEUR_MOT_DE_PASSE_MIN = 8;

const TENTATIVES_MAX = 10;
const FENETRE_TENTATIVES = "15 minutes";

export interface SessionCompte {
  id: string;
  email: string;
  /** Début de l'essai, en ISO, ou null s'il n'a jamais commencé. */
  essai_debut: string | null;
  abonnement: string | null;
  abonnement_actif: boolean;
}

/**
 * Le secret de signature.
 *
 * Sans lui, on ne peut pas sceller de session : on refuse alors de créer un compte
 * plutôt que de signer avec une valeur devinable, ce qui laisserait n'importe qui
 * fabriquer une session valide et déverrouiller le contenu payant.
 */
function secret(): string | null {
  const s = process.env.SESSION_SECRET;
  return s && s.length >= 32 ? s : null;
}

export function signatureDisponible(): boolean {
  return secret() !== null;
}

function sceller(payload: SessionCompte & { exp: number }): string {
  const cle = secret();
  if (!cle) throw new Error("SESSION_SECRET manquante");
  const corps = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", cle).update(corps).digest("base64url");
  return `${corps}.${sig}`;
}

/**
 * Vérifie la signature avant de lire quoi que ce soit.
 *
 * La comparaison est à temps constant : comparer deux signatures avec `===` laisse fuir,
 * par la durée, combien de caractères de tête sont corrects, et c'est assez pour
 * reconstituer une signature valide octet par octet.
 */
export function ouvrir(cookie: string | undefined): SessionCompte | null {
  const cle = secret();
  if (!cle || !cookie) return null;
  const point = cookie.lastIndexOf(".");
  if (point <= 0) return null;

  const corps = cookie.slice(0, point);
  const fournie = Buffer.from(cookie.slice(point + 1), "base64url");
  const attendue = createHmac("sha256", cle).update(corps).digest();
  if (fournie.length !== attendue.length || !timingSafeEqual(fournie, attendue)) return null;

  try {
    const p = JSON.parse(Buffer.from(corps, "base64url").toString("utf8")) as SessionCompte & {
      exp: number;
    };
    if (!p.exp || p.exp * 1000 < Date.now()) return null;
    return { id: p.id, email: p.email, essai_debut: p.essai_debut, abonnement: p.abonnement, abonnement_actif: p.abonnement_actif };
  } catch {
    return null;
  }
}

/** Le cookie prêt à poser, avec ses drapeaux de sécurité. */
export function cookieSession(compte: SessionCompte): {
  name: string;
  value: string;
  options: Record<string, unknown>;
} {
  const exp = Math.floor(Date.now() / 1000) + DUREE_SESSION_S;
  return {
    name: NOM_COOKIE,
    value: sceller({ ...compte, exp }),
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: DUREE_SESSION_S,
    },
  };
}

export function cookieEffacement() {
  return {
    name: NOM_COOKIE,
    value: "",
    options: { httpOnly: true, sameSite: "lax" as const, path: "/", maxAge: 0 },
  };
}

// ---------------------------------------------------------------------------
// Inscription et connexion
// ---------------------------------------------------------------------------

export function emailValide(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/** Toujours en minuscules et sans espaces : sinon « Paul@x.fr » et « paul@x.fr » font deux comptes. */
export function normaliserEmail(email: string): string {
  return email.trim().toLowerCase();
}

interface LigneUtilisateur {
  id: string;
  email: string;
  mot_de_passe_hash: string | null;
  essai_debut: string | null;
  abonnement: string | null;
  abonnement_actif: boolean;
}

export type Resultat =
  | { ok: true; compte: SessionCompte }
  | { ok: false; code: "email" | "motdepasse" | "existe" | "achat" | "inconnu" | "trop" | "indisponible"; message: string };

/**
 * Crée le compte et démarre l'essai.
 *
 * Une ligne `users` peut déjà exister sans mot de passe : les webhooks Stripe en créent
 * une à partir du seul e-mail. On complète alors la ligne au lieu d'en refuser une
 * seconde, sinon quelqu'un qui a payé avant d'avoir un compte ne pourrait plus en créer.
 */
export async function inscrire(emailBrut: string, motDePasse: string): Promise<Resultat> {
  const email = normaliserEmail(emailBrut);
  if (!emailValide(email)) return { ok: false, code: "email", message: "Cet e-mail ne ressemble pas à un e-mail." };
  if (motDePasse.length < LONGUEUR_MOT_DE_PASSE_MIN)
    return {
      ok: false,
      code: "motdepasse",
      message: `Il faut au moins ${LONGUEUR_MOT_DE_PASSE_MIN} caractères.`,
    };

  try {
    const existant = await one<LigneUtilisateur>(
      "select id, email, mot_de_passe_hash, essai_debut, abonnement, abonnement_actif from users where email = $1",
      [email]
    );
    if (existant?.mot_de_passe_hash)
      return { ok: false, code: "existe", message: "Un compte existe déjà avec cet e-mail." };

    // **Une ligne déjà payée ne se réclame pas avec un simple formulaire.**
    //
    // Le paiement peut créer une ligne sans mot de passe, rattachée par l'e-mail que
    // Stripe a renvoyé. La compléter ici revenait à donner l'accès payé à quiconque
    // tapait cet e-mail, sans jamais prouver qu'il lui appartient : reproduit, une
    // inscription sur l'adresse d'un acheteur « à vie » rendait une session
    // déverrouillée. Tant qu'on n'envoie pas de lien de vérification par e-mail, ce
    // rattachement passe par le support — c'est rare, et c'est le seul chemin sûr.
    if (existant && (existant.abonnement_actif || existant.abonnement))
      return {
        ok: false,
        code: "achat",
        message:
          "Un achat existe déjà avec cet e-mail. Écris-nous depuis cette adresse pour le rattacher à un mot de passe.",
      };

    const hash = await bcrypt.hash(motDePasse, COUT_BCRYPT);

    // **L'inscription ne démarre PAS l'essai.**
    //
    // Elle le faisait, et c'était une porte ouverte : créer un compte suffisait à obtenir
    // trois jours d'accès complet sans jamais donner de carte, et il suffisait de revenir
    // en arrière depuis la page de paiement pour en profiter. Le produit annonce « essai
    // gratuit 3 jours, carte requise » — la carte fait partie de la promesse, pas de la
    // petite ligne.
    //
    // `essai_debut` est donc posé par la confirmation de Stripe : le webhook
    // `checkout.session.completed`, ou le retour sur `/api/session`. Un compte fraîchement
    // créé est un compte verrouillé.
    const ligne = await one<LigneUtilisateur>(
      `insert into users (email, mot_de_passe_hash, derniere_connexion)
       values ($1, $2, now())
       on conflict (email) do update set
         mot_de_passe_hash = excluded.mot_de_passe_hash,
         derniere_connexion = now()
       returning id, email, mot_de_passe_hash, essai_debut, abonnement, abonnement_actif`,
      [email, hash]
    );
    if (!ligne) return { ok: false, code: "indisponible", message: "Le compte n'a pas pu être créé." };

    return { ok: true, compte: versSession(ligne) };
  } catch {
    // Base injoignable : on le dit franchement plutôt que de laisser un bouton tourner.
    return {
      ok: false,
      code: "indisponible",
      message: "La création de compte est momentanément indisponible. Réessaie dans un instant.",
    };
  }
}

export async function connecter(emailBrut: string, motDePasse: string): Promise<Resultat> {
  const email = normaliserEmail(emailBrut);
  if (!emailValide(email)) return { ok: false, code: "email", message: "Cet e-mail ne ressemble pas à un e-mail." };

  try {
    const { rows: recents } = await compterTentatives(email);
    if (recents >= TENTATIVES_MAX)
      return {
        ok: false,
        code: "trop",
        message: "Trop d'essais. Attends un quart d'heure avant de recommencer.",
      };

    const ligne = await one<LigneUtilisateur>(
      "select id, email, mot_de_passe_hash, essai_debut, abonnement, abonnement_actif from users where email = $1",
      [email]
    );

    // Même message et même temps de réponse dans les deux cas : dire « cet e-mail est
    // inconnu » révèle qui est inscrit, ce qui aide au bourrinage ciblé.
    const hash = ligne?.mot_de_passe_hash;
    const bon = hash ? await bcrypt.compare(motDePasse, hash) : await faussePause(motDePasse);

    if (!ligne || !hash || !bon) {
      await sql("insert into tentatives_connexion (email) values ($1)", [email]);
      return { ok: false, code: "inconnu", message: "E-mail ou mot de passe incorrect." };
    }

    await sql("update users set derniere_connexion = now() where id = $1", [ligne.id]);
    await sql("delete from tentatives_connexion where email = $1", [email]);
    return { ok: true, compte: versSession(ligne) };
  } catch {
    return {
      ok: false,
      code: "indisponible",
      message: "La connexion est momentanément indisponible. Réessaie dans un instant.",
    };
  }
}

/**
 * Recharge l'état d'accès depuis la base, pour un cookie déjà valide.
 *
 * Sert à raccourcir le délai entre une résiliation et sa prise d'effet : on renouvelle le
 * cookie quand la base répond, et on garde l'ancien quand elle ne répond pas.
 */
export async function rafraichir(id: string): Promise<SessionCompte | null | undefined> {
  // Deux absences qui ne veulent pas dire la même chose : `null`, la ligne n'existe
  // plus (compte supprimé) et la session doit mourir ; `undefined`, la base ne répond
  // pas et le cookie continue de faire foi. Les confondre gardait en vie, et
  // re-scellait à chaque visite, la session d'un compte effacé.
  try {
    const ligne = await one<LigneUtilisateur>(
      "select id, email, mot_de_passe_hash, essai_debut, abonnement, abonnement_actif from users where id = $1",
      [id]
    );
    return ligne ? versSession(ligne) : null;
  } catch {
    return undefined;
  }
}

/** Au-delà d'un jour, une session se relit en base avant d'être prolongée. */
const RENOUVELLEMENT_S = 24 * 60 * 60;

/**
 * Prolonge la session d'une personne qui utilise le produit.
 *
 * Le cookie ne se renouvelait que sur `/compte` et `/debloquer`. Un abonné qui
 * n'ouvrait que le Plan et les Courses perdait donc sa session au bout de sept jours :
 * le serveur retenait alors la liste et les ingrédients alors que le navigateur, lui,
 * le croyait toujours abonné — un onglet Courses vide sans explication.
 *
 * On ne relit la base qu'une fois par jour et par personne : prolonger sans relire
 * aurait gardé ouvert, indéfiniment, l'accès de quelqu'un qui a résilié.
 *
 * Renvoie le cookie à poser, `"effacer"` si le compte n'existe plus, ou `null` s'il
 * n'y a rien à faire.
 */
export async function renouveler(
  cookie: string | undefined
): Promise<ReturnType<typeof cookieSession> | "effacer" | null> {
  const session = ouvrir(cookie);
  if (!session || !cookie) return null;
  const exp = expiration(cookie);
  if (exp === null || exp - Date.now() / 1000 > DUREE_SESSION_S - RENOUVELLEMENT_S) return null;
  const frais = await rafraichir(session.id);
  if (frais === null) return "effacer";
  if (frais === undefined) return null;
  return cookieSession(frais);
}

function expiration(cookie: string): number | null {
  try {
    const corps = cookie.slice(0, cookie.lastIndexOf("."));
    const p = JSON.parse(Buffer.from(corps, "base64url").toString("utf8")) as { exp?: number };
    return typeof p.exp === "number" ? p.exp : null;
  } catch {
    return null;
  }
}

function versSession(l: LigneUtilisateur): SessionCompte {
  return {
    id: l.id,
    email: l.email,
    essai_debut: l.essai_debut ? new Date(l.essai_debut).toISOString() : null,
    abonnement: l.abonnement,
    abonnement_actif: l.abonnement_actif,
  };
}

async function compterTentatives(email: string): Promise<{ rows: number }> {
  const r = await one<{ n: string }>(
    `select count(*)::text as n from tentatives_connexion
     where email = $1 and quand > now() - interval '${FENETRE_TENTATIVES}'`,
    [email]
  );
  return { rows: Number(r?.n ?? 0) };
}

/**
 * Une comparaison bcrypt sur une empreinte jetable, quand l'e-mail est inconnu.
 *
 * Sans elle, une réponse instantanée trahirait qu'aucun compte ne porte cet e-mail,
 * alors qu'un compte existant coûte les 250 ms du hachage. C'est la même fuite que le
 * message d'erreur, par un autre canal.
 */
const EMPREINTE_LEURRE = bcrypt.hashSync("miiam-leurre-de-comparaison", COUT_BCRYPT);
async function faussePause(motDePasse: string): Promise<boolean> {
  await bcrypt.compare(motDePasse, EMPREINTE_LEURRE);
  return false;
}

// ---------------------------------------------------------------------------
// L'accès
// ---------------------------------------------------------------------------

/** Trois jours, comme le dit l'écran de déverrouillage. */
export const JOURS_ESSAI = 3;

export function essaiActif(compte: SessionCompte): boolean {
  if (!compte.essai_debut) return false;
  const fin = new Date(compte.essai_debut).getTime() + JOURS_ESSAI * 86_400_000;
  return fin > Date.now();
}

/** Le seul test qui compte : a-t-on le droit de voir le contenu payant ? */
export function debloque(compte: SessionCompte | null): boolean {
  if (!compte) return false;
  return compte.abonnement_actif || essaiActif(compte);
}

/**
 * L'accès au contenu payant, côté serveur, et **la seule autorité qui compte**.
 *
 * Le contenu payant était découpé sur un cookie `miam_abonne=1` posé par le navigateur.
 * Il était donc falsifiable : une ligne dans la console du navigateur suffisait à obtenir
 * les ingrédients, la préparation et la liste de courses de 890 recettes. Mesuré : la
 * fiche recette passait de 24 313 à 25 980 octets rien qu'en ajoutant le cookie à la main.
 *
 * On tranche désormais sur la session signée, qu'un visiteur ne peut pas fabriquer sans le
 * secret du serveur. Le cookie `miam_abonne` continue d'exister pour l'affichage côté
 * navigateur — savoir s'il faut griser un bouton — mais le serveur ne le croit plus.
 *
 * `NEXT_PUBLIC_PAYWALL_MOCK` reste l'échappatoire du développement local, et elle est
 * désormais **inopérante en production**, quoi qu'on mette dans l'environnement.
 *
 * La discipline ne suffisait pas ici. Une variable en `NEXT_PUBLIC_` est inlinée à la
 * construction : sa valeur est écrite en dur dans le bundle, côté serveur comme côté
 * navigateur. Si elle se retrouvait un jour dans l'environnement de build — une ligne
 * recopiée depuis `.env.local`, un aller-retour de configuration — le produit serait
 * gratuit pour tout le monde, et **aucun réglage à chaud ne le refermerait** : il
 * faudrait s'en apercevoir, puis reconstruire. Le commentaire « ne jamais poser en
 * production » protégeait donc de l'erreur d'inattention, mais pas de sa conséquence.
 *
 * Le test sur `NODE_ENV` est lui aussi figé à la construction, et il vaut `production`
 * dans toute construction déployée. La maquette ne vit donc plus que sous `npm run dev`,
 * qui est le seul endroit où on en a besoin.
 */
export function accesServeur(cookieSigne: string | undefined): {
  compte: SessionCompte | null;
  debloque: boolean;
} {
  const compte = ouvrir(cookieSigne);
  return { compte, debloque: maquettePaiement() || debloque(compte) };
}

/**
 * La maquette de paiement est-elle active ? Un seul endroit décide, pour que le mur du
 * serveur et l'affichage du navigateur ne puissent pas se contredire.
 */
export function maquettePaiement(): boolean {
  return (
    process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_PAYWALL_MOCK === "1"
  );
}
