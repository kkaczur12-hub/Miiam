/**
 * Génération des visuels de marque Miam : icône d'application et illustrations
 * d'écrans (attente de génération, mur de paiement, ajout à l'écran d'accueil).
 *
 * Ce lot est distinct des photos de plats (scripts/gen-images.ts) : ici on paie
 * la qualité `medium`, parce qu'une icône d'app et une illustration de marque se
 * regardent de près et se gardent des années, contrairement à une vignette.
 *
 * Le script est relançable sans dégât ni dépense : un fichier déjà présent sur
 * disque est sauté. Pour refaire une image, supprime-la (ou passe --force).
 *
 * Usage :
 *   npx tsx scripts/gen-marque.ts                       # génère ce qui manque
 *   npx tsx scripts/gen-marque.ts --only icone-app      # une seule image
 *   npx tsx scripts/gen-marque.ts --only icone-app --force  # la refait même si présente
 *   npx tsx scripts/gen-marque.ts --dry-run             # montre sans appeler ni écrire
 */
import "./_env";
import { existsSync, mkdirSync, writeFileSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";

// ---------------------------------------------------------------------------
// Constantes de génération
// ---------------------------------------------------------------------------

/** Même modèle que les photos de plats : openai/gpt-image-2 via la queue fal. */
const MODELE = "openai/gpt-image-2";

/** Qualité medium (et non `low` comme les plats) : consigne client pour la DA. */
const QUALITE = "medium";

/** Carré 1024x1024 pour tout le lot : icône iOS et illustrations plein cadre. */
const COTE = 1024;

/** Dossier de destination. Les copies vers public/ se font ensuite, à la main. */
const DOSSIER_MARQUE = join(process.cwd(), "data", "marque");

/** Attente maximale d'un job fal avant abandon, et intervalle de sondage. */
const TIMEOUT_MS = 180_000;
const INTERVALLE_SONDAGE_MS = 1_500;

// ---------------------------------------------------------------------------
// Direction artistique — vocabulaire commun à tous les prompts
// ---------------------------------------------------------------------------

/**
 * Le fond est toujours crème chaud #faf5ec, jamais blanc pur : c'est ce qui
 * distingue Miam des mille apps de recettes blanches sur l'App Store.
 */
const FOND = "fond uni crème chaud #faf5ec, jamais blanc pur";

/** Vert sapin profond pour le trait, vert pâle et corail en appoint seulement. */
const VERT = "vert sapin profond #133a2b";

/**
 * Négatif commun. Le texte est l'interdit numéro un : un modèle d'image écrit
 * mal, et une faute d'orthographe dans un logo tue la marque. On l'interdit
 * explicitement dans chaque prompt, sous plusieurs formulations.
 */
const NEGATIF =
  "Aucun texte, aucune lettre, aucun mot, aucun chiffre, aucune écriture, " +
  "aucun logo, aucune marque, aucune signature, aucun filigrane. " +
  "Aucun dégradé, aucune ombre portée, aucun reflet, aucune texture, " +
  "aucun cadre, aucune bordure. Couleurs plates uniquement.";

type Visuel = { nom: string; fichier: string; prompt: string };

const VISUELS: Visuel[] = [
  {
    nom: "icone-app",
    fichier: "icone-app.png",
    prompt:
      `Icône d'application mobile : un symbole unique et simple, centré, plein cadre, sur ${FOND}. ` +
      `Le symbole est un bol de céramique vu de trois quarts, dessiné uniquement au trait ${VERT}, ` +
      "style pictogramme moderne très épuré, dessin au trait à plat. " +
      "Traits épais et peu nombreux : cinq à six traits au maximum, une seule forme simple et fermée, " +
      "pas de petits détails, pas de hachures, pas de motif sur le bol. " +
      "L'ensemble doit rester parfaitement lisible et reconnaissable réduit à 48 pixels de côté. " +
      "Le bol occupe largement le centre du cadre avec une marge régulière tout autour. " +
      `${NEGATIF}`,
  },
  {
    nom: "illustration-generation",
    fichier: "illustration-generation.png",
    prompt:
      `Petite illustration au trait, centrée, sur ${FOND}. ` +
      `Une casserole qui fume doucement, dessinée au trait fin ${VERT}, style dessin au trait épuré et calme. ` +
      "Trois volutes de vapeur simples et régulières s'élèvent au-dessus de la casserole. " +
      "Quelques aplats de vert clair très pâle #e4efe4 en remplissage léger sur la casserole et la vapeur. " +
      // Premier essai : sujet minuscule au milieu d'un cadre vide et trait presque
      // gris. L'image étant affichée en petit, on impose la taille et la densité.
      "Le dessin occupe environ 70% de la hauteur du cadre, bien centré, avec une marge régulière. " +
      `Le trait est net, franc et bien lisible, d'un ${VERT} soutenu, jamais gris ni délavé. ` +
      "Illustration chaleureuse et rassurante, composition simple et aérée. " +
      `${NEGATIF}`,
  },
  {
    nom: "illustration-courses",
    fichier: "illustration-courses.png",
    prompt:
      `Petite illustration au trait, centrée, sur ${FOND}. ` +
      `Un panier de courses en osier tressé, dessiné au trait fin ${VERT}, style dessin au trait épuré. ` +
      "Trois légumes dépassent du panier : une carotte, un poireau et un poivron, au trait fin également. " +
      "Quelques aplats de vert clair très pâle #e4efe4 sur les légumes et le panier, " +
      "et une seule petite touche de corail #d9552f, très discrète, sur un seul légume. " +
      "Illustration chaleureuse, composition aérée, beaucoup de fond visible autour. " +
      `${NEGATIF}`,
  },
  {
    nom: "illustration-ecran-accueil",
    fichier: "illustration-ecran-accueil.png",
    prompt:
      `Petite illustration au trait, centrée, sur ${FOND}. ` +
      `Un téléphone mobile vu de face, debout, dessiné au trait fin ${VERT}, style dessin au trait épuré. ` +
      "Sur l'écran du téléphone, une seule petite icône carrée aux coins arrondis contenant un bol " +
      "dessiné au trait fin, rien d'autre sur l'écran : pas de rangée d'icônes, pas de barre d'état. " +
      "Quelques aplats de vert clair très pâle #e4efe4. " +
      // Même correction que l'illustration de génération : sujet plus grand, trait plus franc.
      "Le téléphone occupe environ 75% de la hauteur du cadre, bien centré, avec une marge régulière. " +
      `Le trait est net, franc et bien lisible, d'un ${VERT} soutenu, jamais gris ni délavé. ` +
      "Illustration calme et rassurante, composition simple et aérée. " +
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
      if (!brut || !VISUELS.some((v) => v.nom === brut)) {
        console.error(`--only attend un nom parmi : ${VISUELS.map((v) => v.nom).join(", ")}`);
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
      image_size: { width: COTE, height: COTE },
      quality: QUALITE,
      output_format: "png",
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
 * laisser un PNG tronqué que la relance suivante prendrait pour un fichier fini.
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

  const candidats = opts.only ? VISUELS.filter((v) => v.nom === opts.only) : VISUELS;

  console.log(`Modèle    : ${MODELE} (qualité ${QUALITE}, ${COTE}x${COTE}, png)`);
  if (opts.dryRun) console.log("Mode      : --dry-run (aucun appel fal, aucune écriture)");
  if (opts.force) console.log("Mode      : --force (les fichiers existants seront écrasés)");
  console.log("");

  if (!opts.dryRun) mkdirSync(DOSSIER_MARQUE, { recursive: true });

  let generees = 0;
  let sautees = 0;
  let echecs = 0;

  for (const visuel of candidats) {
    const chemin = join(DOSSIER_MARQUE, visuel.fichier);

    // Relançabilité : une image déjà sur disque n'est jamais repayée.
    if (existsSync(chemin) && !opts.force) {
      sautees++;
      console.log(`= ${visuel.nom} — déjà présent, sauté`);
      continue;
    }

    if (opts.dryRun) {
      console.log(`→ ${visuel.nom} → ${chemin}`);
      console.log(`  prompt : ${visuel.prompt}\n`);
      continue;
    }

    const debut = Date.now();
    try {
      const { url, unitesFacturees } = await genererImage(falKey!, visuel.prompt);
      const octets = await telechargerImage(url, chemin);
      generees++;
      const secondes = ((Date.now() - debut) / 1000).toFixed(1);
      console.log(
        `✓ ${visuel.nom} (${secondes}s, ${Math.round(octets / 1024)} Ko` +
          `, facturé : ${unitesFacturees ?? "en-tête absent"})`
      );
    } catch (e) {
      // Un échec ne doit pas laisser de fichier partiel derrière lui.
      rmSync(`${chemin}.tmp`, { force: true });
      echecs++;
      console.log(`✗ ${visuel.nom} — ${(e as Error).message}`);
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
