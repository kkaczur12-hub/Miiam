/**
 * Génération de masse des photos de plats (PRD 4.4).
 *
 * Un seul modèle, un seul gabarit de prompt pour les 500 recettes : seul le nom
 * du plat change. Le script est relançable sans dégât — il ne prend que les
 * recettes sans image — et il rapatrie systématiquement le fichier en local,
 * parce que l'URL renvoyée par fal expire au bout de quelques semaines.
 *
 * Usage :
 *   npx tsx scripts/gen-images.ts                 # traite les recettes en attente
 *   npx tsx scripts/gen-images.ts --limit 5       # n'en traite que 5 (test)
 *   npx tsx scripts/gen-images.ts --retry         # retraite aussi les échecs
 *   npx tsx scripts/gen-images.ts --dry-run       # montre sans rien appeler ni écrire
 */
import "./_env";
import { mkdirSync, writeFileSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { Pool } from "pg";

// ---------------------------------------------------------------------------
// Constantes de génération — NE PAS CHANGER EN COURS DE LOT.
// Changer de modèle ou de gabarit au milieu des 500 casse la ligne visuelle
// de la grille (PRD 4.4, règle 4).
// ---------------------------------------------------------------------------

/** Modèle fal validé : openai/gpt-image-2, qualité basse, 3:4 vertical. */
const MODELE = "openai/gpt-image-2";

/** Qualité basse : ~0,0047 $ l'image, largement suffisant pour une vignette. */
const QUALITE = "low";

/** 768x1024 = exactement 3:4. Multiples de 16, dans les bornes du modèle. */
const LARGEUR = 768;
const HAUTEUR = 1024;

/** Coût constaté par image (en-tête x-fal-billable-units du 16/08). */
const COUT_PAR_IMAGE = 0.0047;

/** Cinq appels en parallèle, pas plus : au-delà fal limite et la moitié échoue. */
const CONCURRENCE = 5;

/** Le gabarit officiel. Seul {PLAT} change d'une recette à l'autre. */
const GABARIT_PROMPT =
  "Photographie culinaire d'un {PLAT}, vue de trois quarts en légère plongée, " +
  "dans une assiette blanche unie en céramique mate, posée sur un plan de travail " +
  "en bois clair. Lumière naturelle douce venant de la gauche, ombres douces. " +
  "Faible profondeur de champ, arrière-plan flou et vide. Portion réaliste de repas " +
  "maison, pas un dressage de restaurant. Aucun autre objet dans le cadre, pas de " +
  "tasse, pas de verre, pas de couverts, pas de mains, pas de texte, pas de logo.";

/** Dossier de destination des images rapatriées. */
const DOSSIER_PLATS = join(process.cwd(), "public", "plats");

/** Attente maximale d'un job fal avant abandon, et intervalle de sondage. */
const TIMEOUT_MS = 180_000;
const INTERVALLE_SONDAGE_MS = 1_500;

// ---------------------------------------------------------------------------
// Options de ligne de commande
// ---------------------------------------------------------------------------

type Options = { limit: number | null; retry: boolean; dryRun: boolean };

function lireOptions(argv: string[]): Options {
  const opts: Options = { limit: null, retry: false, dryRun: false };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--retry") {
      opts.retry = true;
    } else if (a === "--dry-run") {
      opts.dryRun = true;
    } else if (a === "--limit" || a.startsWith("--limit=")) {
      const brut = a.startsWith("--limit=") ? a.slice("--limit=".length) : argv[++i];
      const n = Number(brut);
      if (!Number.isInteger(n) || n <= 0) {
        console.error(`--limit attend un entier positif (reçu : ${brut ?? "rien"})`);
        process.exit(1);
      }
      opts.limit = n;
    } else {
      console.error(`Option inconnue : ${a}`);
      console.error("Options acceptées : --limit N, --retry, --dry-run");
      process.exit(1);
    }
  }

  return opts;
}

// ---------------------------------------------------------------------------
// Appel fal (API queue) — fetch natif, aucune dépendance
// ---------------------------------------------------------------------------

type Recette = { id: string; slug: string; titre: string };

function construirePrompt(titre: string): string {
  // Le titre arrive en base avec une majuscule ; en milieu de phrase on la retire.
  const plat = titre.charAt(0).toLowerCase() + titre.slice(1);
  return GABARIT_PROMPT.replace("{PLAT}", plat);
}

function pause(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** Soumet le prompt, attend la fin du job, renvoie l'URL temporaire de l'image. */
async function genererImage(falKey: string, prompt: string): Promise<string> {
  const entetes = { Authorization: `Key ${falKey}`, "Content-Type": "application/json" };

  const soumission = await fetch(`https://queue.fal.run/${MODELE}`, {
    method: "POST",
    headers: entetes,
    body: JSON.stringify({
      prompt,
      image_size: { width: LARGEUR, height: HAUTEUR },
      quality: QUALITE,
      output_format: "jpeg",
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
      return url;
    }

    if (status !== "IN_QUEUE" && status !== "IN_PROGRESS") {
      throw new Error(`job fal en statut inattendu : ${status}`);
    }
  }

  throw new Error(`job fal toujours en cours après ${TIMEOUT_MS / 1000}s`);
}

/**
 * Rapatriement obligatoire (PRD 4.4, règle 3) : l'URL fal expire, on écrit le
 * fichier sur notre stockage avant de toucher à la base. Écriture via un fichier
 * temporaire puis renommage, pour ne jamais laisser un JPEG tronqué derrière soi.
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

  // Par défaut on ne touche qu'aux recettes jamais tentées. --retry rouvre les
  // échecs. Dans les deux cas image_url doit être vide : une recette déjà
  // illustrée n'est jamais repayée, même si on relance après un plantage.
  const statutsCibles = opts.retry ? ["attente", "echec"] : ["attente"];

  const falKey = process.env.FAL_KEY;
  if (!falKey && !opts.dryRun) {
    console.error("FAL_KEY absente de .env.local — impossible de générer.");
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: CONCURRENCE + 1 });

  const { rows: recettes } = await pool.query<Recette>(
    `select id, slug, titre
       from recipes
      where image_url is null
        and image_statut = any($1::image_statut[])
      order by cree_le, slug
      ${opts.limit ? "limit $2" : ""}`,
    opts.limit ? [statutsCibles, opts.limit] : [statutsCibles]
  );

  const total = recettes.length;

  console.log(`Modèle    : ${MODELE} (qualité ${QUALITE}, ${LARGEUR}x${HAUTEUR})`);
  console.log(`Statuts   : ${statutsCibles.join(", ")}${opts.retry ? " (--retry)" : ""}`);
  if (opts.limit) console.log(`Limite    : ${opts.limit}`);
  if (opts.dryRun) console.log("Mode      : --dry-run (aucun appel fal, aucune écriture)");
  console.log(`${total} recette${total > 1 ? "s" : ""} à traiter\n`);

  if (total === 0) {
    await pool.end();
    return;
  }

  if (!opts.dryRun) mkdirSync(DOSSIER_PLATS, { recursive: true });

  let ok = 0;
  let echecs = 0;
  let traitees = 0;
  let curseur = 0;

  /** Un worker pioche les recettes une par une : c'est le pool de concurrence. */
  async function worker() {
    while (true) {
      const index = curseur++;
      if (index >= total) return;

      const recette = recettes[index];
      const debut = Date.now();
      const numero = `[${index + 1}/${total}]`;
      const chemin = join(DOSSIER_PLATS, `${recette.id}.jpg`);
      const urlPublique = `/plats/${recette.id}.jpg`;

      if (opts.dryRun) {
        traitees++;
        console.log(`${numero} → ${recette.slug} → ${urlPublique}`);
        console.log(`         prompt : ${construirePrompt(recette.titre).slice(0, 110)}…`);
        continue;
      }

      try {
        const urlFal = await genererImage(falKey!, construirePrompt(recette.titre));
        const octets = await telechargerImage(urlFal, chemin);

        // Le fichier est sur disque : on peut écrire l'URL locale en base.
        // Jamais l'URL fal, elle expire.
        await pool.query(
          `update recipes
              set image_url = $1, image_statut = 'ok'::image_statut, image_erreur = null
            where id = $2`,
          [urlPublique, recette.id]
        );
        await pool.query(
          `insert into generation_log (etape, cible, statut, message) values ('images', $1, 'ok', $2)`,
          [recette.slug, `${MODELE} ${LARGEUR}x${HAUTEUR} ${QUALITE} — ${Math.round(octets / 1024)} Ko`]
        );

        ok++;
        traitees++;
        const secondes = ((Date.now() - debut) / 1000).toFixed(1);
        console.log(`${numero} ✓ ${recette.slug} (${secondes}s)`);
      } catch (e) {
        const message = (e as Error).message;

        // Un échec ne doit jamais laisser un fichier partiel qui ferait croire
        // à la prochaine relance que l'image existe.
        rmSync(`${chemin}.tmp`, { force: true });

        try {
          await pool.query(
            `update recipes
                set image_statut = 'echec'::image_statut, image_erreur = $1
              where id = $2`,
            [message.slice(0, 500), recette.id]
          );
          await pool.query(
            `insert into generation_log (etape, cible, statut, message) values ('images', $1, 'echec', $2)`,
            [recette.slug, message.slice(0, 500)]
          );
        } catch (eDb) {
          console.error(`${numero} ! journalisation impossible : ${(eDb as Error).message}`);
        }

        echecs++;
        traitees++;
        const secondes = ((Date.now() - debut) / 1000).toFixed(1);
        console.log(`${numero} ✗ ${recette.slug} (${secondes}s) — ${message}`);
      }
    }
  }

  const debutLot = Date.now();
  await Promise.all(Array.from({ length: Math.min(CONCURRENCE, total) }, worker));
  const duree = ((Date.now() - debutLot) / 1000).toFixed(1);

  console.log("\n──────────────────────────────");
  if (opts.dryRun) {
    console.log(`Simulation : ${traitees} recette(s) auraient été générées`);
    console.log(`Coût qui aurait été engagé : ~${(traitees * COUT_PAR_IMAGE).toFixed(2)} $`);
  } else {
    console.log(`Terminé en ${duree}s — ${ok} ok, ${echecs} échec(s) sur ${total}`);
    console.log(`Coût estimé : ~${(ok * COUT_PAR_IMAGE).toFixed(2)} $ (${COUT_PAR_IMAGE} $/image)`);
    if (echecs > 0) console.log("Relance les échecs avec : npx tsx scripts/gen-images.ts --retry");
  }

  await pool.end();
}

main().catch((e) => {
  console.error(`Erreur fatale : ${(e as Error).message}`);
  process.exit(1);
});
