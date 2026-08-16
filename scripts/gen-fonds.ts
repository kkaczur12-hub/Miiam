/**
 * Génération des trois images de fond d'ambiance de Miiam.
 *
 * Ce sont des décors, jamais des sujets : elles passent derrière du texte, en
 * bandeau, sous un voile crème. D'où la contrainte qui gouverne tous les
 * prompts : beaucoup de vide, faible contraste, aucun objet au centre.
 *
 * Même recette technique que scripts/gen-marque.ts (queue fal, openai/gpt-image-2),
 * mais en paysage 1536x1024 et en JPEG, parce qu'un fond photographique n'a
 * aucun besoin de canal alpha et doit rester léger (< 400 Ko à l'arrivée).
 *
 * Qualité `medium` : comme la direction artistique, et non `low` comme les
 * photos de plats. Un fond de marque se regarde plein écran.
 *
 * Le script est relançable sans dépense : un fichier déjà présent est sauté.
 * Pour refaire une image, supprime-la (ou passe --force).
 *
 * Usage :
 *   npx tsx scripts/gen-fonds.ts                          # génère ce qui manque
 *   npx tsx scripts/gen-fonds.ts --only fond-hero         # une seule image
 *   npx tsx scripts/gen-fonds.ts --only fond-hero --force # la refait même si présente
 *   npx tsx scripts/gen-fonds.ts --dry-run                # montre sans appeler ni écrire
 */
import "./_env";
import { existsSync, mkdirSync, writeFileSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";

// ---------------------------------------------------------------------------
// Constantes de génération
// ---------------------------------------------------------------------------

/** Même modèle que le reste du projet : openai/gpt-image-2 via la queue fal. */
const MODELE = "openai/gpt-image-2";

/** Qualité medium (et non `low` comme les plats) : consigne client pour la DA. */
const QUALITE = "medium";

/** Paysage : ces images servent de bandeau en tête d'écran, jamais de carré. */
const LARGEUR = 1536;
const HAUTEUR = 1024;

/** JPEG : pas de transparence utile ici, et un PNG photographique pèse 10 fois plus. */
const FORMAT = "jpeg";

/** Dossier de destination. Les copies vers public/fonds/ se font ensuite. */
const DOSSIER_MARQUE = join(process.cwd(), "data", "marque");

/** Attente maximale d'un job fal avant abandon, et intervalle de sondage. */
const TIMEOUT_MS = 180_000;
const INTERVALLE_SONDAGE_MS = 1_500;

// ---------------------------------------------------------------------------
// Direction artistique — vocabulaire commun aux trois fonds
// ---------------------------------------------------------------------------

/**
 * Négatif commun, répété dans chaque prompt. Le texte est l'interdit numéro un :
 * un modèle d'image écrit mal, et une faute dans un décor de marque se voit
 * d'autant plus qu'on ne la cherche pas. Les mains et les personnes sont
 * interdites pour la même raison : elles attirent l'œil, or ce sont des décors.
 */
const NEGATIF =
  "Aucun texte, aucune lettre, aucun mot, aucun chiffre, aucune écriture, " +
  "aucune inscription, aucun logo, aucune marque, aucune étiquette, " +
  "aucune signature, aucun filigrane. " +
  "Aucune personne, aucun visage, aucune main, aucun bras.";

/** Rappel de palette, identique partout : jamais de blanc pur, jamais de saturé. */
const PALETTE =
  "Palette crème chaud #faf5ec (jamais blanc pur), vert sapin profond #133a2b " +
  "et vert clair très pâle #e4efe4. Rien de saturé, rien de criard.";

type Fond = { nom: string; fichier: string; prompt: string };

const FONDS: Fond[] = [
  {
    // En-tête de l'écran de déverrouillage : le plus habité des trois, mais le
    // tiers gauche et le centre restent vides, c'est là que tombe le titre.
    nom: "fond-hero",
    fichier: "fond-hero.jpg",
    prompt:
      "Photographie d'ambiance, format paysage. " +
      "Mur de plâtre crème chaud baigné d'une lumière naturelle douce du matin, " +
      "traversé par les ombres portées nettes de feuilles d'olivier. " +
      "Quelques branches vertes fraîches entrent dans le cadre par le coin supérieur gauche " +
      "et par la droite. " +
      "Dans le coin inférieur droit, un bol en céramique mate crème avec trois citrons jaunes. " +
      "Le tiers gauche et tout le centre restent volontairement vides, sans aucun objet. " +
      "Photographie douce, faible contraste, teintes crème et vert sauge, grain naturel. " +
      `${PALETTE} ` +
      "Ambiance méditerranéenne, calme et chaleureuse, beaucoup de vide. " +
      "Aucun plat cuisiné, aucun couvert, aucune assiette, aucune casserole. " +
      `${NEGATIF}`,
  },
  {
    // En-tête de l'écran du menu : passera sous un gros prix en vert sapin.
    // C'est le plus discret des trois, presque une texture.
    nom: "fond-menu",
    fichier: "fond-menu.jpg",
    prompt:
      "Photographie d'ambiance, format paysage. " +
      "Mur de plâtre crème chaud, ombres portées très douces et diffuses de feuillage, " +
      "lumière naturelle rasante. " +
      "Une seule petite branche d'eucalyptus entre par le coin supérieur droit. " +
      "Le reste du cadre est vide. " +
      "Photographie très douce, contraste faible, teintes crème et vert pâle, presque monochrome. " +
      `${PALETTE} ` +
      "Image calme et minimale, presque une texture, aucun objet au centre. " +
      `${NEGATIF}`,
  },
  {
    // En-tête de la liste de courses : le seul des trois qui quitte le mur.
    nom: "fond-courses",
    fichier: "fond-courses.jpg",
    prompt:
      "Photographie d'ambiance, format paysage, vue du dessus. " +
      "Plan de travail en bois clair vu du dessus, baigné d'une lumière naturelle douce. " +
      "Dans le coin supérieur gauche, un petit cabas en toile écrue d'où dépassent quelques " +
      "légumes frais — une botte de carottes, un poireau, des tomates. " +
      // Premier essai : le cabas et les fanes débordaient sur toute la moitié gauche,
      // du haut au bas du cadre, et les feuilles de poireau vert foncé arrivaient au
      // centre — un titre vert sapin s'y perdait. On borne donc explicitement la zone
      // occupée et on désature les verts.
      "Le cabas et les légumes restent cantonnés au quart supérieur gauche du cadre : " +
      "ils ne descendent pas sous le tiers supérieur et ne dépassent pas le quart gauche. " +
      "Les deux tiers droits du cadre et toute la moitié basse sont vides, " +
      "seulement le bois clair et une ombre douce. " +
      "Teintes crème, bois clair et vert frais mais désaturé, verts pâles et doux, " +
      "aucun vert foncé, aucun orange vif. " +
      `${PALETTE} ` +
      "Lumière matinale, faible contraste, grain naturel, beaucoup de vide. " +
      `${NEGATIF}`,
  },
];

// ---------------------------------------------------------------------------
// Options de ligne de commande
// ---------------------------------------------------------------------------

type Options = { only: string | null; force: boolean; dryRun: boolean };

function lireOptions(argv: string[]): Options {
  const opts: Options = { only: null, force: false, dryRun: false };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--force") {
      opts.force = true;
    } else if (a === "--dry-run") {
      opts.dryRun = true;
    } else if (a === "--only" || a.startsWith("--only=")) {
      const brut = a.startsWith("--only=") ? a.slice("--only=".length) : argv[++i];
      if (!brut || !FONDS.some((f) => f.nom === brut)) {
        console.error(`--only attend un nom parmi : ${FONDS.map((f) => f.nom).join(", ")}`);
        process.exit(1);
      }
      opts.only = brut;
    } else {
      console.error(`Option inconnue : ${a}`);
      console.error("Options acceptées : --only NOM, --force, --dry-run");
      process.exit(1);
    }
  }

  return opts;
}

// ---------------------------------------------------------------------------
// Appel fal (API queue) — fetch natif, aucune dépendance
// ---------------------------------------------------------------------------

function pause(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

type Resultat = { url: string; unitesFacturees: string | null };

/** Soumet le prompt, attend la fin du job, renvoie l'URL temporaire de l'image. */
async function genererImage(falKey: string, prompt: string): Promise<Resultat> {
  const entetes = { Authorization: `Key ${falKey}`, "Content-Type": "application/json" };

  const soumission = await fetch(`https://queue.fal.run/${MODELE}`, {
    method: "POST",
    headers: entetes,
    body: JSON.stringify({
      prompt,
      image_size: { width: LARGEUR, height: HAUTEUR },
      quality: QUALITE,
      output_format: FORMAT,
      num_images: 1,
    }),
  });

  if (!soumission.ok) {
    throw new Error(`soumission fal ${soumission.status} : ${(await soumission.text()).slice(0, 300)}`);
  }

  const { request_id } = (await soumission.json()) as { request_id?: string };
  if (!request_id) throw new Error("fal n'a pas renvoyé de request_id");

  const base = `https://queue.fal.run/${MODELE}/requests/${request_id}`;
  const echeance = Date.now() + TIMEOUT_MS;

  while (Date.now() < echeance) {
    await pause(INTERVALLE_SONDAGE_MS);

    const etat = await fetch(`${base}/status`, { headers: entetes });
    if (!etat.ok) continue; // hoquet réseau : on resonde au tour suivant

    const { status } = (await etat.json()) as { status?: string };

    if (status === "COMPLETED") {
      const res = await fetch(base, { headers: entetes });
      if (!res.ok) {
        throw new Error(`résultat fal ${res.status} : ${(await res.text()).slice(0, 300)}`);
      }
      const data = (await res.json()) as { images?: { url?: string }[] };
      const url = data.images?.[0]?.url;
      if (!url) throw new Error("réponse fal sans URL d'image");
      // fal facture à l'unité ; on remonte l'en-tête pour connaître le coût réel.
      return { url, unitesFacturees: res.headers.get("x-fal-billable-units") };
    }

    if (status !== "IN_QUEUE" && status !== "IN_PROGRESS") {
      throw new Error(`job fal en statut inattendu : ${status}`);
    }
  }

  throw new Error(`job fal toujours en cours après ${TIMEOUT_MS / 1000}s`);
}

/**
 * Rapatriement obligatoire : l'URL renvoyée par fal expire au bout de quelques
 * semaines. Écriture via un fichier temporaire puis renommage, pour ne jamais
 * laisser un JPEG tronqué que la relance suivante prendrait pour un fichier fini.
 */
async function telechargerImage(url: string, chemin: string): Promise<number> {
  const reponse = await fetch(url);
  if (!reponse.ok) throw new Error(`téléchargement ${reponse.status} depuis fal`);

  const octets = Buffer.from(await reponse.arrayBuffer());
  if (octets.length === 0) throw new Error("image vide reçue de fal");

  const temporaire = `${chemin}.tmp`;
  writeFileSync(temporaire, octets);
  renameSync(temporaire, chemin);

  return octets.length;
}

// ---------------------------------------------------------------------------
// Programme principal
// ---------------------------------------------------------------------------

async function main() {
  const opts = lireOptions(process.argv.slice(2));

  const falKey = process.env.FAL_KEY;
  if (!falKey && !opts.dryRun) {
    console.error("FAL_KEY absente de .env.local — impossible de générer.");
    process.exit(1);
  }

  const candidats = opts.only ? FONDS.filter((f) => f.nom === opts.only) : FONDS;

  console.log(`Modèle    : ${MODELE} (qualité ${QUALITE}, ${LARGEUR}x${HAUTEUR}, ${FORMAT})`);
  if (opts.dryRun) console.log("Mode      : --dry-run (aucun appel fal, aucune écriture)");
  if (opts.force) console.log("Mode      : --force (les fichiers existants seront écrasés)");
  console.log("");

  if (!opts.dryRun) mkdirSync(DOSSIER_MARQUE, { recursive: true });

  let generees = 0;
  let sautees = 0;
  let echecs = 0;

  for (const fond of candidats) {
    const chemin = join(DOSSIER_MARQUE, fond.fichier);

    // Relançabilité : une image déjà sur disque n'est jamais repayée.
    if (existsSync(chemin) && !opts.force) {
      sautees++;
      console.log(`= ${fond.nom} — déjà présent, sauté`);
      continue;
    }

    if (opts.dryRun) {
      console.log(`→ ${fond.nom} → ${chemin}`);
      console.log(`  prompt : ${fond.prompt}\n`);
      continue;
    }

    const debut = Date.now();
    try {
      const { url, unitesFacturees } = await genererImage(falKey!, fond.prompt);
      const octets = await telechargerImage(url, chemin);
      generees++;
      const secondes = ((Date.now() - debut) / 1000).toFixed(1);
      console.log(
        `✓ ${fond.nom} (${secondes}s, ${Math.round(octets / 1024)} Ko` +
          `, facturé : ${unitesFacturees ?? "en-tête absent"})`
      );
    } catch (e) {
      // Un échec ne doit pas laisser de fichier partiel derrière lui.
      rmSync(`${chemin}.tmp`, { force: true });
      echecs++;
      console.log(`✗ ${fond.nom} — ${(e as Error).message}`);
    }
  }

  if (!opts.dryRun) {
    console.log("\n──────────────────────────────");
    console.log(`${generees} générée(s), ${sautees} sautée(s), ${echecs} échec(s)`);
  }
}

main().catch((e) => {
  console.error(`Erreur fatale : ${(e as Error).message}`);
  process.exit(1);
});
