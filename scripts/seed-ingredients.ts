/**
 * Importe les ingrédients de data/ingredients/*.json en base.
 *
 * Relançable : upsert sur le slug. Deux garde-fous avant toute écriture, parce qu'une
 * erreur ici se propage silencieusement dans les 500 recettes et dans tous les prix affichés :
 *
 *  1. validation stricte du schéma (zod) — un enum mal orthographié rendrait
 *     la recette invisible pour tous les filtres, sans jamais lever d'erreur ;
 *  2. contrôle de plausibilité des macros contre la formule d'Atwater
 *     (4 kcal/g de protéines et de glucides, 9 kcal/g de lipides).
 *     Si l'énergie déclarée s'écarte de plus de 25 % du calcul, on signale.
 *
 * Options : --dry-run (valide et rapporte sans écrire), --strict (échoue si un avertissement).
 */
import "./_env";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import { z } from "zod";

const DIR = join(process.cwd(), "data", "ingredients");
const CIQUAL = join(process.cwd(), "data", "ciqual.csv");

const RAYONS = [
  "fruits_legumes", "boucherie", "poissonnerie", "cremerie",
  "epicerie_salee", "epicerie_sucree", "surgeles", "boissons",
] as const;

const ALLERGENES = [
  "gluten", "lactose", "oeuf", "poisson", "crustaces", "mollusques", "arachide",
  "fruits_a_coque", "soja", "sesame", "moutarde", "celeri", "sulfites", "lupin",
] as const;

const REGIMES = ["vegetarien", "pescetarien", "sans_gluten", "sans_lactose"] as const;

const FAMILLES = [
  "poulet", "dinde", "boeuf", "porc", "agneau", "poisson_blanc", "poisson_gras",
  "fruits_de_mer", "oeuf", "legumineuse", "fromage", "tofu",
  // Ajoutées après mesure : sans elles, fromages à pâte dure, laitages, céréales
  // et graines n\'avaient aucune famille et tombaient dans un panier indifférencié.
  "laitier", "cereale", "graines",
] as const;

const Ingredient = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/, "slug en minuscules, chiffres et tirets"),
  nom: z.string().min(2),
  nom_pluriel: z.string().min(2),
  emoji: z.string().min(1),
  rayon: z.enum(RAYONS),
  unite_achat: z.enum(["g", "piece", "ml"]),
  pas_achat_g: z.number().positive(),
  poids_piece_g: z.number().positive().nullable(),
  prix_kg: z.number().positive().max(120),
  ciqual_code: z.union([z.string(), z.number()]).nullable(),
  kcal_100g: z.number().min(0).max(950),
  proteines_100g: z.number().min(0).max(100),
  glucides_100g: z.number().min(0).max(100),
  lipides_100g: z.number().min(0).max(100),
  allergenes: z.array(z.enum(ALLERGENES)),
  regimes_exclus: z.array(z.enum(REGIMES)),
  famille_proteine: z.enum(FAMILLES).nullable(),
  placard: z.boolean(),
});

type Ingredient = z.infer<typeof Ingredient>;

/** Table CIQUAL, indexée par code, pour recouper les macros déclarées. */
function chargerCiqual(): Map<string, { nom: string; kcal: number; prot: number; gluc: number; lip: number }> {
  const map = new Map<string, { nom: string; kcal: number; prot: number; gluc: number; lip: number }>();
  if (!existsSync(CIQUAL)) return map;

  const lignes = readFileSync(CIQUAL, "utf8").split("\n");
  for (const ligne of lignes.slice(1)) {
    if (!ligne.trim()) continue;
    // CSV avec guillemets sur le nom seulement : un découpage simple suffit ici.
    const champs = decouper(ligne);
    if (champs.length < 6) continue;
    map.set(champs[0].trim(), {
      nom: champs[1],
      kcal: Number(champs[2]) || 0,
      prot: Number(champs[3]) || 0,
      gluc: Number(champs[4]) || 0,
      lip: Number(champs[5]) || 0,
    });
  }
  return map;
}

function decouper(ligne: string): string[] {
  const out: string[] = [];
  let courant = "";
  let dansGuillemets = false;
  for (const c of ligne) {
    if (c === '"') dansGuillemets = !dansGuillemets;
    else if (c === "," && !dansGuillemets) {
      out.push(courant);
      courant = "";
    } else courant += c;
  }
  out.push(courant);
  return out;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const strict = process.argv.includes("--strict");

  if (!existsSync(DIR)) {
    console.error(`Dossier introuvable : ${DIR}`);
    process.exit(1);
  }

  const fichiers = readdirSync(DIR).filter((f) => f.endsWith(".json")).sort();
  if (fichiers.length === 0) {
    console.error("Aucun fichier JSON dans data/ingredients/");
    process.exit(1);
  }

  const ciqual = chargerCiqual();
  const tous: Ingredient[] = [];
  const erreurs: string[] = [];
  const avertissements: string[] = [];
  const vus = new Map<string, string>();

  for (const f of fichiers) {
    let brut: unknown;
    try {
      brut = JSON.parse(readFileSync(join(DIR, f), "utf8"));
    } catch (e) {
      erreurs.push(`${f} : JSON illisible — ${(e as Error).message}`);
      continue;
    }
    if (!Array.isArray(brut)) {
      erreurs.push(`${f} : le fichier doit contenir un tableau JSON`);
      continue;
    }

    brut.forEach((item, i) => {
      const r = Ingredient.safeParse(item);
      if (!r.success) {
        const nom = (item as { slug?: string })?.slug ?? `#${i}`;
        erreurs.push(`${f} [${nom}] : ${r.error.issues.map((x) => `${x.path.join(".")} ${x.message}`).join(" ; ")}`);
        return;
      }
      const ing = r.data;

      const deja = vus.get(ing.slug);
      if (deja) {
        erreurs.push(`slug en double « ${ing.slug} » (${deja} et ${f})`);
        return;
      }
      vus.set(ing.slug, f);

      // Cohérence interne : une pièce doit avoir un poids de pièce.
      if (ing.unite_achat === "piece" && ing.poids_piece_g == null)
        erreurs.push(`${ing.slug} : unite_achat « piece » sans poids_piece_g`);

      // Atwater : l'énergie déclarée doit correspondre aux macros déclarées.
      const atwater = ing.proteines_100g * 4 + ing.glucides_100g * 4 + ing.lipides_100g * 9;
      if (atwater > 20 && Math.abs(atwater - ing.kcal_100g) / atwater > 0.25)
        avertissements.push(
          `${ing.slug} : ${ing.kcal_100g} kcal déclarées, ${Math.round(atwater)} kcal calculées depuis les macros`
        );

      // Recoupement CIQUAL quand le code est fourni.
      const code = ing.ciqual_code == null ? null : String(ing.ciqual_code).trim();
      if (code && ciqual.size > 0) {
        const ref = ciqual.get(code);
        if (!ref) avertissements.push(`${ing.slug} : code CIQUAL ${code} introuvable dans la table`);
        else if (ref.kcal > 20 && Math.abs(ref.kcal - ing.kcal_100g) / ref.kcal > 0.3)
          avertissements.push(
            `${ing.slug} : ${ing.kcal_100g} kcal vs ${ref.kcal} kcal en CIQUAL (« ${ref.nom.slice(0, 45)} »)`
          );
      }

      // Cohérence régime : de la viande qui n'exclut pas le végétarien est une bombe à retardement.
      const carne: string[] = ["poulet", "dinde", "boeuf", "porc", "agneau"];
      if (ing.famille_proteine && carne.includes(ing.famille_proteine)) {
        if (!ing.regimes_exclus.includes("vegetarien") || !ing.regimes_exclus.includes("pescetarien"))
          erreurs.push(`${ing.slug} : viande mais regimes_exclus incomplet (vegetarien + pescetarien attendus)`);
      }
      if (ing.famille_proteine === "poisson_blanc" || ing.famille_proteine === "poisson_gras" || ing.famille_proteine === "fruits_de_mer") {
        if (!ing.regimes_exclus.includes("vegetarien"))
          erreurs.push(`${ing.slug} : poisson/fruits de mer mais « vegetarien » absent de regimes_exclus`);
        if (ing.regimes_exclus.includes("pescetarien"))
          erreurs.push(`${ing.slug} : poisson/fruits de mer ne doit pas exclure « pescetarien »`);
      }
      if (ing.allergenes.includes("gluten") && !ing.regimes_exclus.includes("sans_gluten"))
        erreurs.push(`${ing.slug} : allergène gluten mais « sans_gluten » absent de regimes_exclus`);
      if (ing.allergenes.includes("lactose") && !ing.regimes_exclus.includes("sans_lactose"))
        erreurs.push(`${ing.slug} : allergène lactose mais « sans_lactose » absent de regimes_exclus`);

      tous.push(ing);
    });
  }

  console.log(`\n${fichiers.length} fichier(s), ${tous.length} ingrédient(s) valides`);

  const parRayon = new Map<string, number>();
  for (const i of tous) parRayon.set(i.rayon, (parRayon.get(i.rayon) ?? 0) + 1);
  for (const r of RAYONS) console.log(`  ${r.padEnd(16)} ${parRayon.get(r) ?? 0}`);

  if (avertissements.length) {
    console.log(`\n⚠ ${avertissements.length} avertissement(s) :`);
    for (const a of avertissements) console.log(`  - ${a}`);
  }

  if (erreurs.length) {
    console.error(`\n✗ ${erreurs.length} erreur(s) bloquante(s) :`);
    for (const e of erreurs) console.error(`  - ${e}`);
    process.exit(1);
  }

  if (strict && avertissements.length) {
    console.error("\n--strict : des avertissements subsistent, rien n'a été écrit.");
    process.exit(1);
  }

  if (dryRun) {
    console.log("\n--dry-run : rien n'a été écrit.");
    return;
  }

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  for (const i of tous) {
    await client.query(
      `insert into ingredients (
         slug, nom, nom_pluriel, emoji, rayon, unite_achat, pas_achat_g, poids_piece_g,
         prix_kg, ciqual_code, kcal_100g, proteines_100g, glucides_100g, lipides_100g,
         allergenes, regimes_exclus, famille_proteine, placard
       ) values ($1,$2,$3,$4,$5::rayon,$6,$7,$8,$9,$10,$11,$12,$13,$14,
                 $15::allergene[],$16::regime[],$17,$18)
       on conflict (slug) do update set
         nom = excluded.nom, nom_pluriel = excluded.nom_pluriel, emoji = excluded.emoji,
         rayon = excluded.rayon, unite_achat = excluded.unite_achat,
         pas_achat_g = excluded.pas_achat_g, poids_piece_g = excluded.poids_piece_g,
         prix_kg = excluded.prix_kg, ciqual_code = excluded.ciqual_code,
         kcal_100g = excluded.kcal_100g, proteines_100g = excluded.proteines_100g,
         glucides_100g = excluded.glucides_100g, lipides_100g = excluded.lipides_100g,
         allergenes = excluded.allergenes, regimes_exclus = excluded.regimes_exclus,
         famille_proteine = excluded.famille_proteine, placard = excluded.placard`,
      [
        i.slug, i.nom, i.nom_pluriel, i.emoji, i.rayon, i.unite_achat, i.pas_achat_g,
        i.poids_piece_g, i.prix_kg, i.ciqual_code == null ? null : String(i.ciqual_code),
        i.kcal_100g, i.proteines_100g, i.glucides_100g, i.lipides_100g,
        i.allergenes, i.regimes_exclus, i.famille_proteine, i.placard,
      ]
    );
  }

  const { rows } = await client.query<{ n: string }>("select count(*)::text as n from ingredients");
  console.log(`\n✓ ${tous.length} ingrédient(s) écrits — ${rows[0].n} en base au total`);
  await client.end();
}

main();
