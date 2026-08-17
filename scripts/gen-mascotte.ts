/**
 * Génère les poses de la mascotte, à partir d'une image de référence.
 *
 * **Pourquoi une référence et non des prompts indépendants.** Un personnage regénéré de
 * zéro à chaque pose n'est plus le même personnage : l'épaisseur du trait bouge, la
 * courbure de l'anse change, les yeux se déplacent. `openai/gpt-image-2/edit` prend
 * `data/mascotte/reference.png` en entrée et ne fait varier que la pose — c'est ce qui
 * rend la série cohérente.
 *
 * **Le fond est un aplat magenta, jamais transparent.** Le modèle ne sait pas produire de
 * canal alpha. On génère donc sur une couleur absente de la palette et on la retire ici :
 * l'alpha est calculé depuis la distance à cette couleur, ce qui préserve les bords
 * anticrénelés au lieu de les découper au couteau, et la teinte magenta est soustraite des
 * pixels semi-transparents — sans quoi la mascotte garde un liseré rose sur fond crème.
 *
 * Trois défauts du premier essai sont corrigés dans chaque prompt : les bras étaient trop
 * fins et disparaissaient sous 40 px, le corps lisait plutôt « seau » que panier de marché,
 * et sur fond vert sapin le personnage se noyait — d'où la variante à contour crème.
 *
 * Usage :
 *   npx tsx scripts/gen-mascotte.ts               # les poses manquantes
 *   npx tsx scripts/gen-mascotte.ts --only cache  # une seule
 *   npx tsx scripts/gen-mascotte.ts --force       # refait tout
 *   npx tsx scripts/gen-mascotte.ts --dry-run     # montre les prompts, n'appelle rien
 */
import "./_env";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MODELE = "openai/gpt-image-2/edit";
const QUALITE = "low";
const REFERENCE = join(process.cwd(), "data", "mascotte", "reference.png");
const SORTIE = join(process.cwd(), "public", "marque");

const TIMEOUT_MS = 240_000;
const INTERVALLE_SONDAGE_MS = 3_000;

/**
 * Le socle commun, répété dans chaque pose.
 *
 * Il est volontairement bavard sur ce qu'il ne faut PAS faire : un modèle d'édition dérive
 * vers le rendu réaliste et les ombres portées dès qu'on le laisse respirer, et une seule
 * ombre suffit à sortir la mascotte de la direction artistique.
 */
const SOCLE = `Garde EXACTEMENT le même personnage que l'image de référence : le petit panier de marché en osier avec son visage. Même palette, même épaisseur de trait, mêmes yeux ronds noirs, même sourire minuscule d'un seul trait.

Trois corrections à appliquer par rapport à la référence :
1. Épaissis nettement les bras et les jambes — ils doivent rester visibles quand l'image est réduite à quarante pixels de haut. Termine chaque bras par une petite main ronde et pleine.
2. Resserre le corps : moins évasé vers le haut, plus proche d'un panier de marché que d'un seau.
3. Remplace les tirets du tressage par un motif d'osier simplifié : de fines lignes croisées, régulières et discrètes.

Style : illustration vectorielle à plat, deux dimensions, aucun dégradé, aucune texture, aucune ombre portée, aucun effet de lumière, aucun rendu tridimensionnel. Contour au trait fin et d'épaisseur constante. Formes géométriques simples aux angles arrondis.

Cadrage : personnage entier sauf mention contraire, centré, marge vide généreuse tout autour, rien qui touche les bords.

Fond : aplat uniforme de magenta pur #FF00FF, absolument rien d'autre. Pas de sol, pas d'ombre au sol, pas de décor, pas de motif, pas de cadre.

Interdit : aucun texte, aucune lettre, aucun chiffre, aucun logo, aucune signature. Pas de style aquarelle, ni crayonné, ni 3D, ni photoréaliste.`;

/** Le corps en crème sur les fonds sombres : le contour passe au crème, sinon il disparaît. */
const SOCLE_CLAIR = SOCLE.replace(
  "Même palette, même épaisseur de trait",
  "Même forme, mais INVERSE les couleurs pour un usage sur fond sombre : le contour, le cerclage, l'anse, les bras et les jambes passent en crème #faf5ec, et le corps du panier passe en vert sapin très foncé #0b241a avec le motif d'osier en vert #1d5440. Même épaisseur de trait"
);

interface Pose {
  nom: string;
  /** À quoi elle sert dans le produit — sert de mémoire, pas au modèle. */
  usage: string;
  instruction: string;
  clair?: boolean;
}

const POSES: Pose[] = [
  {
    nom: "neutre",
    usage: "accueil, écrans vides, fiche de référence",
    instruction:
      "POSE : debout, de trois quarts, calme. Un bras levé à hauteur d'épaule qui salue, main ouverte. L'autre bras le long du corps. Expression bienveillante.",
  },
  {
    nom: "cache",
    usage: "cartes d'abonnement — il dépasse du bord supérieur",
    instruction:
      "POSE : on ne voit QUE LE HAUT du personnage, comme s'il se cachait derrière un mur et regardait par-dessus. Visibles : l'anse, le cerclage du panier, le haut du corps avec les deux yeux, et deux petites mains rondes agrippées au bord, une de chaque côté. Le bas du corps et les jambes sont HORS CADRE, coupés net par le bord inférieur de l'image — le personnage touche donc le bord du bas, et lui seul. Les yeux regardent droit devant, l'air curieux et complice.",
  },
  {
    nom: "ticket",
    usage: "écran du prix, comparateur d'enseignes",
    instruction:
      "POSE : debout, de face, tenant à deux mains un long ticket de caisse blanc qui pend devant lui, bord inférieur dentelé. Le ticket est vierge, sans un seul caractère, sans ligne, sans chiffre. Il regarde le ticket, l'air satisfait.",
  },
  {
    nom: "dort",
    usage: "bandeau hors réseau, écran d'erreur",
    instruction:
      "POSE : assis par terre, penché sur le côté, endormi. Les yeux sont deux traits horizontaux fermés au lieu de points. Les bras reposent mollement. L'anse est légèrement affaissée. Aucune bulle de sommeil, aucune lettre Z.",
  },
  {
    nom: "content",
    usage: "génération du menu, confettis",
    instruction:
      "POSE : sautant de joie, les deux bras levés en V au-dessus de l'anse, mains ouvertes, les deux pieds décollés du sol et légèrement fléchis. Les yeux sont deux arcs joyeux tournés vers le haut. Grand sourire, toujours d'un seul trait courbe.",
  },
  {
    nom: "caddie",
    usage: "liste de courses",
    instruction:
      "POSE : de profil, marchant vers la droite, poussant à deux mains un petit chariot de supermarché vide dessiné au même trait fin et dans les mêmes couleurs. Le chariot est vide, sans aucun produit dedans. Air décidé.",
  },
  {
    nom: "neutre-clair",
    usage: "fonds vert sapin — bouton principal, pied de page",
    instruction:
      "POSE : debout, de trois quarts, calme, un bras levé qui salue, main ouverte. L'autre bras le long du corps.",
    clair: true,
  },
  {
    nom: "tete",
    usage: "favicon et petites tailles — le corps entier devient illisible sous 40 px",
    instruction:
      "POSE : gros plan sur le HAUT du personnage seulement — l'anse et le cerclage du panier, avec les deux yeux et le sourire juste en dessous. Le reste du corps est hors cadre. La forme doit rester reconnaissable et lisible réduite à vingt-quatre pixels : simplifie, épaissis les traits, écarte les yeux.",
  },
];

interface Options {
  seulement: string | null;
  force: boolean;
  simulation: boolean;
}

function lireOptions(): Options {
  const o: Options = { seulement: null, force: false, simulation: false };
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--only") o.seulement = args[++i] ?? null;
    else if (args[i] === "--force") o.force = true;
    else if (args[i] === "--dry-run") o.simulation = true;
    else {
      console.error(`Option inconnue : ${args[i]}`);
      console.error("Acceptées : --only NOM, --force, --dry-run");
      process.exit(1);
    }
  }
  return o;
}

function pause(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function generer(falKey: string, prompt: string, referenceDataUri: string): Promise<string> {
  const entetes = { Authorization: `Key ${falKey}`, "Content-Type": "application/json" };

  const soumission = await fetch(`https://queue.fal.run/${MODELE}`, {
    method: "POST",
    headers: entetes,
    body: JSON.stringify({
      prompt,
      image_urls: [referenceDataUri],
      quality: QUALITE,
      output_format: "png",
      num_images: 1,
      image_size: { width: 1024, height: 1024 },
    }),
  });
  if (!soumission.ok) {
    throw new Error(`fal ${soumission.status} : ${(await soumission.text()).slice(0, 300)}`);
  }

  // On lit les URL de suivi que fal renvoie, au lieu de les reconstruire.
  //
  // Les reconstruire échouait en 405 : pour un point d'entrée à sous-chemin comme
  // `openai/gpt-image-2/edit`, les adresses de statut et de résultat ne portent pas le
  // sous-chemin — elles s'adressent au modèle de base. Deviner ce genre de règle est
  // inutile quand la réponse de soumission contient déjà les bonnes adresses.
  const { status_url, response_url } = (await soumission.json()) as {
    status_url?: string;
    response_url?: string;
  };
  if (!status_url || !response_url) throw new Error("fal n'a pas renvoyé d'URL de suivi");

  const echeance = Date.now() + TIMEOUT_MS;
  while (Date.now() < echeance) {
    await pause(INTERVALLE_SONDAGE_MS);
    const etat = await fetch(status_url, { headers: entetes });
    if (!etat.ok) continue; // hoquet réseau : on resonde
    const { status } = (await etat.json()) as { status?: string };
    if (status === "COMPLETED") break;
    if (status === "FAILED") throw new Error("fal a échoué sur cette image");
  }

  const reponse = await fetch(response_url, { headers: entetes });
  if (!reponse.ok) throw new Error(`résultat fal ${reponse.status}`);
  const { images } = (await reponse.json()) as { images?: { url?: string }[] };
  const url = images?.[0]?.url;
  if (!url) throw new Error("aucune image dans la réponse");
  return url;
}

async function main() {
  const o = lireOptions();
  const falKey = process.env.FAL_KEY;
  if (!falKey && !o.simulation) {
    console.error("FAL_KEY manquante dans .env.local");
    process.exit(1);
  }
  if (!existsSync(REFERENCE)) {
    console.error(`Référence introuvable : ${REFERENCE}`);
    process.exit(1);
  }

  // La référence part en data URI : une URL fal expire, et la série doit rester
  // reproductible dans six mois.
  const referenceDataUri = `data:image/png;base64,${readFileSync(REFERENCE).toString("base64")}`;

  const aFaire = POSES.filter((p) => !o.seulement || p.nom === o.seulement).filter(
    (p) => o.force || !existsSync(join(SORTIE, `mascotte-${p.nom}.png`))
  );

  if (aFaire.length === 0) {
    console.log("Rien à générer. --force pour tout refaire.");
    return;
  }
  console.log(`${aFaire.length} pose(s) à générer, qualité ${QUALITE}\n`);

  let ok = 0;
  for (const [i, pose] of aFaire.entries()) {
    const prompt = `${pose.clair ? SOCLE_CLAIR : SOCLE}\n\n${pose.instruction}`;
    console.log(`[${i + 1}/${aFaire.length}] ${pose.nom} — ${pose.usage}`);

    if (o.simulation) {
      console.log(`         prompt de ${prompt.length} caractères`);
      continue;
    }

    const debut = Date.now();
    try {
      const url = await generer(falKey!, prompt, referenceDataUri);
      const brut = Buffer.from(await (await fetch(url)).arrayBuffer());
      writeFileSync(join(SORTIE, `mascotte-${pose.nom}.brut.png`), brut);
      console.log(`         ✓ ${((Date.now() - debut) / 1000).toFixed(1)} s`);
      ok++;
    } catch (e) {
      console.error(`         ✗ ${(e as Error).message}`);
    }
  }

  console.log(`\n${ok}/${aFaire.length} générée(s). Détourage : npx tsx scripts/detoure-mascotte.ts`);
}

main();
