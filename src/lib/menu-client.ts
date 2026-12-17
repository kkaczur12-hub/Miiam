"use client";

import { useCallback, useEffect, useState } from "react";
import { lireParcoursMenu, useParcoursMenu } from "./parcours-menu";
import { lireFavoris } from "./favoris";
import { noterSemaine } from "./historique";
import { stockComplet } from "./placard";
import { lirePlatsBannis } from "./refus";
import { lireReponses } from "./reponses";
import type { LigneCourses, Magasin, Menu, Recipe } from "./types";
import { stockage } from "./stockage";

/** Un équivalent moins cher proposé sous un plat. `economie` est en euros sur la liste. */
export interface PropositionEchange {
  recette_id: string;
  titre: string;
  slug: string;
  kcal_portion: number;
  cout_portion: number;
  /** Ce que le passage en caisse perd vraiment si on accepte — pas un écart au portion. */
  economie: number;
}

/** Ce que valent les dîners de la semaine, mesuré : sert à dire ce que le mode fin de mois coûte. */
export interface ProfilAssiette {
  familles: number;
  viande_poisson: number;
  legumineuses: number;
}

export interface ReponseMenu {
  menu: Menu;
  recettes: Record<string, Recipe>;
  courses: {
    lignes: LigneCourses[];
    total: number;
    resteAAcheter: number;
    nbArticles: number;
    /** Ce que le placard et le vide-frigo font économiser sur cette liste. */
    economiePlacard: number;
    /** Grammes nécessaires par ingrédient — sert à ranger les restes après les courses. */
    besoins: Record<string, number>;
    /** Grammes pris dans le stock par ingrédient. */
    prisAuStock: Record<string, number>;
  };
  magasin: Magasin | null;
  /** Le même panier chiffré dans les neuf enseignes, de la moins chère à la plus chère. */
  comparaison: { id: string; nom: string; couleur: string; total: number }[];
  echanges: {
    /** recipe_id du plat à l'écran → l'équivalent moins cher proposé. */
    propositions: Record<string, PropositionEchange>;
    nb: number;
    /** Le total si l'on accepte tout, calculé en appliquant les échanges ensemble. */
    total_apres: number;
    gain_total: number;
  };
  economie:
    | { actif: false }
    | {
        actif: true;
        habituel: number;
        ecart: number;
        habituelle: ProfilAssiette;
        actuelle: ProfilAssiette;
      };
  budget: {
    cible: number;
    reel: number;
    tenu: boolean;
    plancher: number;
    message?: string;
  };
  alerte?: string;
}

const CLE_REMPLACEMENTS = "miam.remplacements";
const CLE_ECONOMIE = "miam.economie";
const CLE_ABONNE = "miam.abonne";
const CLE_EMAIL = "miam.email";
const CLE_ESSAI = "miam.essai_debut";

/** Trois jours, pas sept : assez pour cuisiner deux dîners et faire une vraie course. */
export const JOURS_ESSAI = 3;
const CLE_COCHES = "miam.coches";
const CLE_SEMAINE = "miam.semaine";

/**
 * Un remplacement demandé sur un plat. Deux gestes, deux formes :
 *  - `clics` : le bouton « Changer », qui décale d'un cran dans les équivalents ;
 *  - `cible` : l'échange « pour économiser », qui vise une recette **précise** —
 *    c'est celle qu'on a annoncée à l'écran, pas le cran suivant d'une liste.
 */
export type Remplacement = { clics: number } | { cible: string };

/**
 * Les remplacements demandés, par recette.
 *
 * Le format a changé : c'était `recipe_id → nombre de clics`. Le vieux contenu est
 * simplement ignoré à la lecture — c'est du localStorage, la migration se résume à
 * ne pas le comprendre, et l'écran se recharge sur un menu propre.
 */
export function lireRemplacements(): Record<string, Remplacement> {
  if (typeof window === "undefined") return {};
  let brut: unknown;
  try {
    brut = JSON.parse(stockage.getItem(CLE_REMPLACEMENTS) ?? "{}");
  } catch {
    return {};
  }
  if (!brut || typeof brut !== "object") return {};

  const propres: Record<string, Remplacement> = {};
  for (const [id, v] of Object.entries(brut as Record<string, unknown>)) {
    if (!v || typeof v !== "object") continue;
    const o = v as { clics?: unknown; cible?: unknown };
    if (typeof o.cible === "string") propres[id] = { cible: o.cible };
    else if (typeof o.clics === "number" && o.clics > 0) propres[id] = { clics: o.clics };
  }
  return propres;
}

function ecrireRemplacements(r: Record<string, Remplacement>) {
  stockage.setItem(CLE_REMPLACEMENTS, JSON.stringify(r));
}

/**
 * Remet les remplacements dans l'état où ils étaient. Sert à l'annulation : on
 * photographie la réserve avant « tout échanger », et le bouton « annuler » repose
 * la photo. C'est la seule façon honnête d'annuler un geste qui a touché cinq plats
 * d'un coup — revenir en arrière plat par plat serait faux.
 */
export function restaurerRemplacements(r: Record<string, Remplacement>) {
  ecrireRemplacements(r);
}

export function ajouterRemplacement(recipeId: string) {
  const actuels = lireRemplacements();
  const courant = actuels[recipeId];
  const clics = courant && "clics" in courant ? courant.clics : 0;
  actuels[recipeId] = { clics: clics + 1 };
  ecrireRemplacements(actuels);
}

/** L'échange « pour économiser » : on vise la recette proposée, et elle seule. */
export function echangerContre(recipeId: string, cibleId: string) {
  const actuels = lireRemplacements();
  actuels[recipeId] = { cible: cibleId };
  ecrireRemplacements(actuels);
}

export function echangerPlusieurs(paires: [string, string][]) {
  const actuels = lireRemplacements();
  for (const [id, cible] of paires) actuels[id] = { cible };
  ecrireRemplacements(actuels);
}

/**
 * Le mode « fin de mois ». Il vit dans le localStorage pour survivre au rechargement,
 * et il ne touche jamais aux réglages enregistrés : c'est un drapeau passé à l'API,
 * pas un budget réécrit dans le dos de la personne.
 *
 * Basculer vide les remplacements : le menu change entièrement, et des échanges
 * accrochés à des plats qui ont disparu n'auraient plus de sens.
 */
export function modeEconomie(): boolean {
  if (typeof window === "undefined") return false;
  return stockage.getItem(CLE_ECONOMIE) === "1";
}

export function definirModeEconomie(actif: boolean) {
  if (actif) stockage.setItem(CLE_ECONOMIE, "1");
  else stockage.removeItem(CLE_ECONOMIE);
  stockage.removeItem(CLE_REMPLACEMENTS);
}

/**
 * L'accès, côté navigateur.
 *
 * Le produit est verrouillé : le menu se voit, mais les ingrédients, les étapes et
 * la liste de courses demandent un compte et un essai. On distingue deux états :
 *
 *  - **l'essai** : trois jours, démarré une seule fois, carte enregistrée mais
 *    non débitée. Assez pour cuisiner deux dîners et faire une vraie course —
 *    c'est-à-dire assez pour juger le produit sur ce qu'il promet.
 *  - **l'abonnement** : après conversion, ou souscrit directement.
 *
 * En attendant Stripe, ce sont des drapeaux locaux. Ils déverrouillent exactement
 * ce que le vrai paiement déverrouillera, pour qu'on branche Stripe sans toucher
 * une ligne d'interface.
 */
export function estAbonne(): boolean {
  if (typeof window === "undefined") return false;
  return stockage.getItem(CLE_ABONNE) === "1";
}

export function debutEssai(): Date | null {
  if (typeof window === "undefined") return null;
  const brut = stockage.getItem(CLE_ESSAI);
  return brut ? new Date(brut) : null;
}

export function finEssai(): Date | null {
  const debut = debutEssai();
  if (!debut) return null;
  const fin = new Date(debut);
  fin.setDate(fin.getDate() + JOURS_ESSAI);
  return fin;
}

export function essaiActif(): boolean {
  const fin = finEssai();
  return fin !== null && fin.getTime() > Date.now();
}

/**
 * L'essai a existé et il est fini. À distinguer de « pas encore d'essai » : les deux
 * mènent au même écran verrouillé, mais on ne dit pas la même chose à quelqu'un qui
 * découvre le produit et à quelqu'un dont l'essai vient d'expirer. Sans ce test, la
 * seconde personne voit son menu se refermer sans explication, ce qui se lit comme
 * une panne plutôt que comme une fin d'essai.
 */
export function essaiTermine(): boolean {
  const fin = finEssai();
  return fin !== null && fin.getTime() <= Date.now() && !estAbonne();
}

/** Le seul test qui compte pour l'affichage : a-t-on le droit de voir le contenu payant ? */
export function estDebloque(): boolean {
  return estAbonne() || essaiActif();
}

export function lireEmail(): string {
  if (typeof window === "undefined") return "";
  return stockage.getItem(CLE_EMAIL) ?? "";
}

/**
 * Démarre l'essai. `email` vient de l'écran de déverrouillage — c'est le seul
 * champ à taper de tout le produit, et il n'arrive qu'après le résultat.
 */
export function demarrerEssai(email: string) {
  stockage.setItem(CLE_EMAIL, email);
  if (!stockage.getItem(CLE_ESSAI)) {
    stockage.setItem(CLE_ESSAI, new Date().toISOString());
  }
  poserCookieAcces();
}

/**
 * Au retour de Stripe. On ne se fie pas au paramètre d'URL — le serveur
 * interroge Stripe sur l'identifiant de session, et n'ouvre que si c'est payé.
 * Sans cela, quelqu'un ouvrirait l'URL de succès à la main et débloquerait tout.
 */
export async function verifierRetourPaiement(
  idSession: string
): Promise<"ouvert" | "connexion" | "ferme"> {
  try {
    const r = await fetch(`/api/session?id=${encodeURIComponent(idSession)}`);
    const j = await r.json();
    // Payé depuis un autre navigateur, ou cookie perdu en route : le paiement est
    // enregistré côté serveur, il suffit de se connecter pour le retrouver.
    if (!j.ouvert) return j.connexion ? "connexion" : "ferme";
    if (j.email) stockage.setItem(CLE_EMAIL, j.email);
    stockage.setItem(CLE_ABONNE, "1");
    if (j.formule) stockage.setItem("miam.formule", j.formule);
    poserCookieAcces();
    window.dispatchEvent(new Event(EVENEMENT_ACCES));
    return "ouvert";
  } catch {
    return "ferme";
  }
}

export function activerAbonnement(formule: string) {
  stockage.setItem(CLE_ABONNE, "1");
  stockage.setItem("miam.formule", formule);
  poserCookieAcces();
}

/**
 * Recopie dans le navigateur l'accès tel que le serveur le voit.
 *
 * Le miroir local était écrit une seule fois, à la connexion, et avec le mauvais
 * geste : `demarrerEssai()` posait un essai local de trois jours même pour un abonné.
 * Un abonné qui se connectait sur un nouveau téléphone se retrouvait verrouillé trois
 * jours plus tard, renvoyé de `/debloquer` vers `/menu` et inversement. On recopie
 * désormais l'état complet à chaque lecture du compte.
 */
export function synchroniserAcces(etat: {
  connecte: boolean;
  email: string;
  abonnement: string | null;
  abonnementActif: boolean;
  essaiDebut: string | null;
}) {
  if (!etat.connecte || typeof window === "undefined") return;
  try {
    if (etat.email) stockage.setItem(CLE_EMAIL, etat.email);
    if (etat.essaiDebut) stockage.setItem(CLE_ESSAI, etat.essaiDebut);
    if (etat.abonnementActif) {
      stockage.setItem(CLE_ABONNE, "1");
      if (etat.abonnement) stockage.setItem("miam.formule", etat.abonnement);
      poserCookieAcces();
    } else {
      stockage.removeItem(CLE_ABONNE);
      stockage.removeItem("miam.formule");
      if (!essaiActif()) document.cookie = "miam_abonne=; path=/; max-age=0; samesite=lax";
    }
    window.dispatchEvent(new Event(EVENEMENT_ACCES));
  } catch {
    // Stockage bloqué : le serveur reste l'autorité, l'affichage suivra au prochain essai.
  }
}

/** Prévient les écrans ouverts que l'accès a changé. */
const EVENEMENT_ACCES = "miam:acces";

export function resilier() {
  stockage.removeItem(CLE_ABONNE);
  stockage.removeItem(CLE_ESSAI);
  stockage.removeItem("miam.formule");
  document.cookie = "miam_abonne=; path=/; max-age=0; samesite=lax";
}

/**
 * Doublé en cookie pour que le serveur puisse verrouiller le contenu payant AVANT
 * de l'envoyer. Aujourd'hui ce cookie est falsifiable ; quand Stripe sera branché
 * il deviendra une session signée, et la barrière deviendra réelle sans qu'une
 * seule ligne d'interface ne bouge.
 */
function poserCookieAcces() {
  document.cookie = "miam_abonne=1; path=/; max-age=31536000; samesite=lax";
}

export function useAbonne() {
  const [debloque, setDebloque] = useState(false);
  useEffect(() => setDebloque(estDebloque()), []);
  return debloque;
}

/** L'état d'accès complet, pour les écrans qui doivent expliquer où on en est. */
export function useAcces() {
  const [etat, setEtat] = useState<{
    debloque: boolean;
    abonne: boolean;
    essai: boolean;
    termine: boolean;
    joursRestants: number;
    email: string;
    fin: Date | null;
  }>({
    debloque: false,
    abonne: false,
    essai: false,
    termine: false,
    joursRestants: 0,
    email: "",
    fin: null,
  });
  const [pret, setPret] = useState(false);

  useEffect(() => {
    const lire = () => {
      const fin = finEssai();
      const restants = fin
        ? Math.max(0, Math.ceil((fin.getTime() - Date.now()) / 86_400_000))
        : 0;
      setEtat({
        debloque: estDebloque(),
        abonne: estAbonne(),
        essai: essaiActif(),
        termine: essaiTermine(),
        joursRestants: restants,
        email: lireEmail(),
        fin,
      });
      setPret(true);
    };
    lire();
    window.addEventListener(EVENEMENT_ACCES, lire);
    return () => window.removeEventListener(EVENEMENT_ACCES, lire);
  }, []);

  return { ...etat, pret };
}

/**
 * Cases cochées de la liste de courses — c'est la fonction qu'on utilise vraiment,
 * une main sur le caddie, l'autre sur le téléphone. L'état est donc sauvegardé à
 * chaque geste, et il est rangé **par semaine** : la liste de la semaine prochaine
 * ne doit pas s'ouvrir à moitié cochée avec les achats de la semaine dernière.
 */
export function lireCoches(semaine: string): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(stockage.getItem(`${CLE_COCHES}.${semaine}`) ?? "{}");
  } catch {
    return {};
  }
}

export function ecrireCoches(semaine: string, c: Record<string, boolean>) {
  stockage.setItem(`${CLE_COCHES}.${semaine}`, JSON.stringify(c));
}

export function viderCoches(semaine: string) {
  stockage.removeItem(`${CLE_COCHES}.${semaine}`);
}

/**
 * Le lundi de la semaine affichée, au format ISO. C'est la graine du tirage.
 *
 * Une semaine choisie à la main (« semaine suivante », « revoir » une semaine passée)
 * est rangée avec le lundi où elle a été choisie, et **elle expire quand le calendrier
 * avance**. Rangée seule, elle ne suivait plus jamais le calendrier : après avoir
 * revu une vieille semaine, on restait dessus pour toujours.
 */
export function lireSemaine(): string {
  const courant = lundiCourant();
  if (typeof window === "undefined") return courant;
  let brut: string | null = null;
  try {
    brut = stockage.getItem(CLE_SEMAINE);
  } catch {
    return courant;
  }
  if (!brut) return courant;
  try {
    const v = JSON.parse(brut) as { semaine?: string; pour?: string };
    if (v && typeof v.semaine === "string" && v.pour === courant) return v.semaine;
  } catch {
    // L'ancien format, une date seule : valable tant qu'elle n'est pas dépassée.
    if (/^\d{4}-\d{2}-\d{2}$/.test(brut) && brut >= courant) return brut;
  }
  return courant;
}

/** Pose la semaine affichée, jusqu'au prochain changement de semaine du calendrier. */
export function choisirSemaine(semaine: string) {
  try {
    stockage.setItem(
      CLE_SEMAINE,
      JSON.stringify({ semaine, pour: lundiCourant() })
    );
    stockage.removeItem(CLE_REMPLACEMENTS);
  } catch {
    // Stockage bloqué : on reste sur la semaine du calendrier.
  }
}

/**
 * « Générer la semaine suivante » : on avance d'une semaine et on repart d'une
 * liste de courses vierge. Le tirage étant indexé sur la semaine, le menu change
 * réellement — sans quoi le bouton ne ferait que recharger le même écran.
 */
export function avancerSemaine() {
  const d = new Date(`${lireSemaine()}T12:00:00`);
  d.setDate(d.getDate() + 7);
  choisirSemaine(isoLocal(d));
}

/**
 * La date en heure locale, jamais en UTC.
 *
 * `toISOString()` convertit en UTC : à Paris, entre minuit et deux heures, le lundi
 * devenait le dimanche — autre graine, autre menu, autres cases cochées que dans la
 * journée. Et chaque « semaine suivante » reculait d'un jour : lundi, dimanche,
 * samedi…
 */
export function isoLocal(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const j = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${j}`;
}

function lundiCourant(): string {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoLocal(d);
}

const CLE_CACHE = "miam.menu_cache";

/** Ce qu'on envoie à l'API. Extrait pour servir aussi de signature du cache. */
function entreesMenu() {
  return {
    // Les favoris et les refus vivent dans leurs propres réserves, pas dans le
    // questionnaire : ils se collectent au fil de l'usage, pas à l'inscription.
    // On les fond ici plutôt que de les dupliquer dans les réponses.
    reponses: { ...lireReponses(), favoris: lireFavoris(), plats_bannis: lirePlatsBannis() },
    semaine: lireSemaine(),
    // Le stock de CETTE semaine : les restes d'une semaine rangée ne valent qu'à
    // partir de la suivante.
    stock: stockComplet(lireSemaine()),
    remplacements: lireRemplacements(),
    economie: modeEconomie(),
  };
}

interface CacheMenu {
  signature: string;
  quand: number;
  reponse: ReponseMenu;
}

/**
 * Le dernier menu obtenu, gardé en clair dans le navigateur.
 *
 * C'est la pièce qui rend la liste de courses utilisable **là où on l'utilise** :
 * au sous-sol d'un supermarché, sur une 4G saturée, un samedi matin. Sans ce
 * cache, `/courses` refait un appel réseau à chaque ouverture et n'affiche qu'un
 * écran crème vide — le produit tombe en panne précisément à l'endroit qui
 * justifie son prix.
 *
 * La signature est l'ensemble des entrées du calcul. Si elle correspond, le
 * contenu est exact et on peut peindre l'écran immédiatement, sans attendre le
 * réseau. Si elle diffère, le cache ne correspond plus aux choix ou à l’accès et reste masqué.
 */
function lireCacheMenu(): CacheMenu | null {
  if (typeof window === "undefined") return null;
  try {
    const brut = stockage.getItem(CLE_CACHE);
    if (!brut) return null;
    const c = JSON.parse(brut) as CacheMenu;
    return c?.reponse?.menu ? c : null;
  } catch {
    return null;
  }
}

function ecrireCacheMenu(signature: string, reponse: ReponseMenu) {
  try {
    stockage.setItem(
      CLE_CACHE,
      JSON.stringify({ signature, quand: Date.now(), reponse } satisfies CacheMenu)
    );
  } catch {
    // Quota dépassé : le cache est un confort, jamais une condition. On continue.
  }
}

export function useMenu() {
  const parcours = useParcoursMenu();
  const [data, setData] = useState<ReponseMenu | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);
  /**
   * Une requête est en vol, premier chargement compris. Les écrans s'en servent
   * pour désactiver les boutons et montrer que quelque chose se passe : sans ce
   * drapeau, « changer » ou « plus jamais » ne produisaient aucun retour visuel
   * pendant la regénération, et le bouton restait cliquable — donc cliqué deux fois.
   */
  const [occupe, setOccupe] = useState(true);
  /** On affiche un menu de cache faute de réseau. L'écran doit le dire. */
  const [horsLigne, setHorsLigne] = useState(false);

  const charger = useCallback(async (silencieux = false) => {
    if (!lireParcoursMenu().existe) return;
    const entrees = entreesMenu();
    const corps = JSON.stringify(entrees);
    // La signature du cache inclut l'état d'accès, la requête non.
    //
    // Sans cela, le cache gardait la version VERROUILLÉE du menu après un paiement : le
    // serveur retient les vingt-cinq lignes de la liste de courses pour un visiteur qui
    // n'a pas payé, et cette réponse-là restait en cache. L'écran des courses peignait
    // donc une liste vide instantanément, puis la vraie arrivait du réseau quelques
    // instants plus tard — ce qui se voyait, et se lisait comme une lenteur alors que
    // c'était une donnée périmée.
    const signature = `${corps}|${estDebloque() ? "debloque" : "verrouille"}`;
    setOccupe(true);
    if (!silencieux) setChargement(true);
    let requeteAAbouti = false;
    try {
      const r = await fetch("/api/menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: corps,
      });
      requeteAAbouti = true;
      const json = await r.json();
      if (!r.ok) throw new Error(typeof json.erreur === "string" ? json.erreur : "Génération impossible");
      const reponse = json as ReponseMenu;
      setData(reponse);
      setErreur(null);
      setHorsLigne(false);
      ecrireCacheMenu(signature, reponse);

      // On note la semaine au passage : l'historique n'a besoin que de sa date,
      // le moteur étant déterministe.
      noterSemaine(
        lireSemaine(),
        reponse.menu,
        reponse.courses.resteAAcheter,
        reponse.magasin?.nom ?? null,
        Object.values(reponse.recettes).map((r) => r.titre)
      );
    } catch (e) {
      const cache = lireCacheMenu();
      if (!requeteAAbouti && cache?.signature === signature) {
        setData(cache.reponse);
        setHorsLigne(true);
        setErreur(null);
      } else {
        setData(null);
        setHorsLigne(false);
        setErreur(
          !requeteAAbouti
            ? "Connexion indisponible. Réessaie sans refaire tes choix."
            : e instanceof Error && !(e instanceof SyntaxError)
              ? e.message
              : "Le menu n’a pas pu être chargé. Réessaie dans un instant."
        );
      }
    } finally {
      setChargement(false);
      setOccupe(false);
    }
  }, []);

  useEffect(() => {
    if (!parcours.pret) return;
    if (!parcours.existe) {
      setData(null);
      setChargement(false);
      setOccupe(false);
      return;
    }
    // Le cache d'abord, s'il correspond exactement : l'écran est peint avant même
    // que la requête ne parte, et le réseau ne fait plus que confirmer.
    const cache = lireCacheMenu();
    const exact =
      cache?.signature ===
      `${JSON.stringify(entreesMenu())}|${estDebloque() ? "debloque" : "verrouille"}`;
    if (cache && exact) {
      setData(cache.reponse);
      setChargement(false);
    }
    charger(Boolean(cache && exact));
  }, [charger, parcours.existe, parcours.pret]);

  const recharger = useCallback(() => charger(true), [charger]);
  return { data, erreur, chargement, occupe, horsLigne, recharger, parcours };
}

export { NOMS_JOURS as JOURS } from "./types";
