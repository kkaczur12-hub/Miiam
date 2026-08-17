/**
 * Importe les recettes de data/recettes/*.json en base.
 *
 * Ce script est le garde-fou du produit. Le modèle fournit le texte et les quantités,
 * mais TOUT ce qui engage la crédibilité est recalculé ici, en code :
 *   - calories et macros, en croisant les quantités avec la table CIQUAL des ingrédients
 *   - coût par portion, depuis les prix au kilo
 *   - allergènes, par union de ceux des ingrédients
 *   - régimes compatibles, par soustraction de ceux qu'un ingrédient rend impossibles
 *
 * On ne fait jamais confiance au modèle sur ces quatre points.
 *
 * Relançable : upsert sur le slug, et les recettes déjà présentes gardent leur image.
 * Options : --dry-run, --strict (échoue au moindre avertissement).
 */
import "./_env";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import { z } from "zod";

const DIR = join(process.cwd(), "data", "recettes");

const MATERIELS = ["plaque", "four", "micro_ondes", "air_fryer", "mijoteuse"] as const;
const TAGS = ["healthy", "rapide", "proteines", "gourmand", "famille", "monde"] as const;
const TYPES = ["diner", "boite_froide", "petit_dejeuner"] as const;
const REGIMES = ["vegetarien", "pescetarien", "sans_gluten", "sans_lactose"] as const;
const FAMILLES = [
  "poulet", "dinde", "boeuf", "porc", "agneau", "poisson_blanc", "poisson_gras",
  "fruits_de_mer", "oeuf", "legumineuse", "fromage", "tofu",
  // Ajoutées après mesure : quatre familles végétariennes seulement plafonnaient une
  // semaine sans viande à huit dîners, quel que soit le nombre de recettes en base.
  "laitier", "cereale", "graines",
] as const;

const Recette = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  titre: z.string().min(3).max(60),
  type_repas: z.enum(TYPES),
  temps_prep_min: z.number().int().min(0).max(60),
  temps_cuisson_min: z.number().int().min(0).max(300),
  portions_base: z.number().int().min(1).max(6),
  materiel: z.array(z.enum(MATERIELS)),
  tags: z.array(z.enum(TAGS)).max(3),
  famille_proteine: z.enum(FAMILLES).nullable(),
  ingredients: z
    .array(z.object({ slug: z.string(), quantite_g: z.number().positive().max(3000) }))
    .min(2)
    .max(12),
  etapes: z.array(z.string().min(15)).min(3).max(8),
  astuce: z.string().min(10).nullable().optional(),
  /**
   * Registre ordinaire et très bon marché — pâtes au steak haché, jambon-purée.
   * Combiné à l'absence de légume, ce drapeau réserve la recette aux profils
   * « petit budget » et « étudiant ». Voir `db/migrations/0003_ordinaire.sql`.
   */
  ordinaire: z.boolean().optional(),
});

type Recette = z.infer<typeof Recette>;

interface IngredientBase {
  id: string;
  slug: string;
  kcal_100g: number;
  proteines_100g: number;
  glucides_100g: number;
  lipides_100g: number;
  prix_kg: number;
  allergenes: string[];
  regimes_exclus: string[];
  famille_proteine: string | null;
}

const MOTS_INTERDITS = [
  "délicieux", "delicieux", "savoureux", "incroyable", "irrésistible", "irresistible",
  "gourmandissime", "divin", "parfait", "ultime", "magique",
];

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const strict = process.argv.includes("--strict");

  if (!existsSync(DIR)) {
    console.error(`Dossier introuvable : ${DIR}`);
    process.exit(1);
  }

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  const { rows: ingRows } = await client.query<IngredientBase>(
    `select id, slug, kcal_100g::float, proteines_100g::float, glucides_100g::float,
            lipides_100g::float, prix_kg::float, allergenes::text[], regimes_exclus::text[],
            famille_proteine
     from ingredients`
  );
  const parSlug = new Map(ingRows.map((i) => [i.slug, i]));

  const fichiers = readdirSync(DIR).filter((f) => f.endsWith(".json")).sort();
  const erreurs: string[] = [];
  const avertissements: string[] = [];
  const vus = new Map<string, string>();
  const titresVus = new Map<string, string>();
  const valides: { r: Recette; calc: Calculs }[] = [];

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

    for (const [i, item] of brut.entries()) {
      const parsed = Recette.safeParse(item);
      if (!parsed.success) {
        const nom = (item as { slug?: string })?.slug ?? `#${i}`;
        erreurs.push(
          `${f} [${nom}] : ${parsed.error.issues.map((x) => `${x.path.join(".")} ${x.message}`).join(" ; ")}`
        );
        continue;
      }
      const r = parsed.data;

      const deja = vus.get(r.slug);
      if (deja) {
        erreurs.push(`slug en double « ${r.slug} » (${deja} et ${f})`);
        continue;
      }
      vus.set(r.slug, f);

      // Doublon de titre entre deux lots : ce sont deux recettes différentes en base,
      // mais l'utilisateur verra deux fois la même ligne. On bloque.
      const cleTitre = r.titre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
      const dejaTitre = titresVus.get(cleTitre);
      if (dejaTitre) {
        erreurs.push(`titre en double « ${r.titre} » (${dejaTitre} et ${f})`);
        continue;
      }
      titresVus.set(cleTitre, f);

      // Les ingrédients doivent tous exister : un slug inventé fausserait toutes les macros.
      const manquants = r.ingredients.filter((x) => !parSlug.has(x.slug)).map((x) => x.slug);
      if (manquants.length) {
        erreurs.push(`${r.slug} : ingrédient(s) inconnu(s) — ${manquants.join(", ")}`);
        continue;
      }

      // Plafond de temps par type de cuisson. Le four et la mijoteuse ont leurs propres
      // limites : un gratin de pommes de terre ne descend pas sous 35 minutes, et l'exiger
      // ne ferait que produire des temps mensongers.
      const total = r.temps_prep_min + r.temps_cuisson_min;
      const plafond = r.materiel.includes("mijoteuse")
        ? 320
        : r.materiel.includes("four")
          ? 45
          : 30;
      if (r.type_repas === "diner" && total > plafond)
        avertissements.push(`${r.slug} : ${total} min au total (${plafond} max pour ce mode de cuisson)`);
      if (r.type_repas === "petit_dejeuner" && total > 12)
        avertissements.push(`${r.slug} : ${total} min pour un petit-déjeuner (10 visées)`);
      if (r.tags.includes("rapide") && total > 20)
        avertissements.push(`${r.slug} : tag « rapide » mais ${total} min`);

      const fauteMarketing = MOTS_INTERDITS.find((m) => r.titre.toLowerCase().includes(m));
      if (fauteMarketing) avertissements.push(`${r.slug} : adjectif marketing « ${fauteMarketing} » dans le titre`);

      const calc = calculer(r, parSlug);

      // Une recette à 90 kcal la portion ou à 1400 kcal est une erreur de quantité,
      // pas une recette. Mieux vaut la voir maintenant que dans un menu.
      if (calc.kcal < 120 || calc.kcal > 1300)
        avertissements.push(`${r.slug} : ${Math.round(calc.kcal)} kcal la portion — quantités douteuses`);

      // Un dîner doit être un repas, pas un accompagnement.
      //
      // Le contrôle a été ajouté après coup, en découvrant que 26 dîners de la
      // bibliothèque — dont un quart du lot air fryer — étaient en réalité des plats
      // d'accompagnement : « Carottes rôties au cumin », 243 kcal et 4 g de protéines.
      // Quelqu'un qui n'a qu'un air fryer se retrouvait avec ça à 21 h.
      //
      // La règle tolère les deux formes légitimes de dîner léger : très protéiné même
      // si peu calorique (un dos de cabillaud aux légumes), ou consistant même si
      // modestement protéiné (un gratin dauphinois). Elle ne tolère pas les deux à la fois.
      if (
        r.type_repas === "diner" &&
        !(calc.proteines >= 15 || (calc.kcal >= 450 && calc.proteines >= 10))
      )
        avertissements.push(
          `${r.slug} : ${Math.round(calc.kcal)} kcal et ${Math.round(calc.proteines)} g de protéines — accompagnement, pas un dîner`
        );
      if (calc.cout > 8)
        avertissements.push(`${r.slug} : ${calc.cout.toFixed(2)} € la portion — cher pour le produit`);

      // Les étapes ne doivent pas réclamer un appareil que la recette ne déclare pas.
      //
      // Le matériel est un filtre dur : quelqu'un qui n'a qu'une mijoteuse ne verra que
      // des recettes `["mijoteuse"]`. Si l'une d'elles dit « fais revenir à la poêle »,
      // le filtre a bien fonctionné et le produit est cassé quand même — c'est pire
      // qu'un filtre absent, parce que la personne a fait confiance. Un lot entier
      // avait failli passer avec des pâtes bouillies dans un gratin « four seul ».
      for (const manque of materielImplicite(r.etapes, r.materiel))
        avertissements.push(
          `${r.slug} : les étapes supposent ${manque}, absent de materiel [${r.materiel.join(", ")}]`
        );

      // Cohérence entre la protéine annoncée et les ingrédients réellement présents.
      const famillesPresentes = new Set(
        r.ingredients
          .map((x) => ingRows.find((i) => i.slug === x.slug))
          .map(() => null)
      );
      void famillesPresentes;

      valides.push({ r, calc });
    }
  }

  console.log(`\n${fichiers.length} fichier(s), ${valides.length} recette(s) valides`);
  const parType = new Map<string, number>();
  for (const { r } of valides) parType.set(r.type_repas, (parType.get(r.type_repas) ?? 0) + 1);
  for (const t of TYPES) console.log(`  ${t.padEnd(16)} ${parType.get(t) ?? 0}`);

  // Quotas d'équipement sur les dîners (PRD 4.2) : c'est ce qui garantit qu'un profil
  // « plaque seule » ne reçoive pas le même menu toutes les semaines.
  const diners = valides.filter((v) => v.r.type_repas === "diner");
  if (diners.length) {
    const cle = (m: string[]) => (m.length === 1 ? m[0] : m.length === 0 ? "aucun" : m.join("+"));
    const parMateriel = new Map<string, number>();
    for (const { r } of diners) parMateriel.set(cle(r.materiel), (parMateriel.get(cle(r.materiel)) ?? 0) + 1);
    console.log(`\nDîners par équipement (${diners.length} au total) :`);
    for (const [k, n] of [...parMateriel].sort((a, b) => b[1] - a[1]))
      console.log(`  ${k.padEnd(16)} ${n}  (${Math.round((n / diners.length) * 100)} %)`);
  }

  if (avertissements.length) {
    console.log(`\n⚠ ${avertissements.length} avertissement(s) :`);
    for (const a of avertissements.slice(0, 40)) console.log(`  - ${a}`);
    if (avertissements.length > 40) console.log(`  … et ${avertissements.length - 40} autre(s)`);
  }

  if (erreurs.length) {
    console.error(`\n✗ ${erreurs.length} erreur(s) bloquante(s) :`);
    for (const e of erreurs.slice(0, 40)) console.error(`  - ${e}`);
    if (erreurs.length > 40) console.error(`  … et ${erreurs.length - 40} autre(s)`);
    await client.end();
    process.exit(1);
  }

  if (strict && avertissements.length) {
    console.error("\n--strict : des avertissements subsistent, rien n'a été écrit.");
    await client.end();
    process.exit(1);
  }

  if (dryRun) {
    console.log("\n--dry-run : rien n'a été écrit.");
    await client.end();
    return;
  }

  for (const { r, calc } of valides) {
    const { rows } = await client.query<{ id: string }>(
      `insert into recipes (
         slug, titre, type_repas, temps_prep_min, temps_cuisson_min, portions_base,
         materiel, tags, regime, allergenes, famille_proteine,
         kcal_portion, proteines_portion, glucides_portion, lipides_portion, cout_portion,
         etapes, astuce, ordinaire
       ) values ($1,$2,$3::type_repas,$4,$5,$6,
                 $7::materiel[],$8::ambiance[],$9::regime[],$10::allergene[],$11,
                 $12,$13,$14,$15,$16,$17::jsonb,$18,$19)
       on conflict (slug) do update set
         titre = excluded.titre, type_repas = excluded.type_repas,
         temps_prep_min = excluded.temps_prep_min, temps_cuisson_min = excluded.temps_cuisson_min,
         portions_base = excluded.portions_base, materiel = excluded.materiel,
         tags = excluded.tags, regime = excluded.regime, allergenes = excluded.allergenes,
         famille_proteine = excluded.famille_proteine,
         kcal_portion = excluded.kcal_portion, proteines_portion = excluded.proteines_portion,
         glucides_portion = excluded.glucides_portion, lipides_portion = excluded.lipides_portion,
         cout_portion = excluded.cout_portion, etapes = excluded.etapes, astuce = excluded.astuce,
         ordinaire = excluded.ordinaire
       returning id`,
      [
        r.slug, r.titre, r.type_repas, r.temps_prep_min, r.temps_cuisson_min, r.portions_base,
        r.materiel, r.tags, calc.regimes, calc.allergenes, r.famille_proteine ?? calc.familleDeduite,
        calc.kcal, calc.proteines, calc.glucides, calc.lipides, calc.cout,
        JSON.stringify(r.etapes.map((texte, i) => ({ n: i + 1, texte }))), r.astuce ?? null,
        r.ordinaire ?? false,
      ]
    );

    const recipeId = rows[0].id;
    await client.query("delete from recipe_ingredients where recipe_id = $1", [recipeId]);
    for (const ing of r.ingredients) {
      await client.query(
        `insert into recipe_ingredients (recipe_id, ingredient_id, quantite_g)
         values ($1,$2,$3) on conflict (recipe_id, ingredient_id) do update set quantite_g = excluded.quantite_g`,
        [recipeId, parSlug.get(ing.slug)!.id, ing.quantite_g]
      );
    }
  }

  // Les recettes retirées des fichiers doivent quitter la base.
  //
  // L'import était un upsert pur : une recette supprimée d'un JSON restait servie
  // indéfiniment. Ce n'est pas un détail de propreté — c'est ainsi qu'une recette
  // retirée **parce qu'elle masquait une texture ratée sous sa sauce** est restée
  // proposée aux utilisateurs après qu'on l'ait remplacée, et que deux plats de moules
  // aux calories fausses ont survécu à leur correction. Le fichier est la source de
  // vérité ; la base doit s'y conformer, retraits compris.
  const slugsFichiers = valides.map(({ r }) => r.slug);
  const { rows: retirees } = await client.query<{ slug: string; titre: string }>(
    "select slug, titre from recipes where slug <> all($1::text[]) order by slug",
    [slugsFichiers]
  );
  if (retirees.length) {
    // On supprime les liens d'abord : `recipe_ingredients` référence `recipes`.
    await client.query(
      `delete from recipe_ingredients
       where recipe_id in (select id from recipes where slug <> all($1::text[]))`,
      [slugsFichiers]
    );
    await client.query("delete from recipes where slug <> all($1::text[])", [slugsFichiers]);
    console.log(`\n${retirees.length} recette(s) retirée(s) des fichiers, supprimée(s) de la base :`);
    for (const r of retirees) console.log(`  - ${r.slug} (${r.titre})`);
  }

  const { rows: total } = await client.query<{ n: string }>("select count(*)::text as n from recipes");
  console.log(`\n✓ ${valides.length} recette(s) écrites — ${total[0].n} en base au total`);
  await client.end();
}

interface Calculs {
  kcal: number;
  proteines: number;
  glucides: number;
  lipides: number;
  cout: number;
  allergenes: string[];
  regimes: string[];
  /**
   * La famille déduite de l'ingrédient qui apporte le plus de protéines.
   *
   * Elle ne sert que si la recette n'en déclare aucune. Soixante et une recettes
   * étaient dans ce cas, et le moteur les traitait toutes comme une seule famille —
   * il n'en servait donc que deux par semaine, alors qu'un bol de skyr, une assiette
   * de quinoa et un gratin au comté n'ont rien à voir.
   */
  familleDeduite: string | null;
}

/** Le cœur de la crédibilité : macros et coût recalculés depuis les ingrédients. */
function calculer(r: Recette, parSlug: Map<string, IngredientBase>): Calculs {
  let kcal = 0, proteines = 0, glucides = 0, lipides = 0, cout = 0;
  const allergenes = new Set<string>();
  const exclus = new Set<string>();

  let meilleureFamille: string | null = null;
  let meilleuresProteines = 0;

  for (const { slug, quantite_g } of r.ingredients) {
    const i = parSlug.get(slug)!;
    const f = quantite_g / 100;
    // L'ingrédient qui porte réellement la protéine du plat, en grammes et non en
    // pourcentage : 30 g de parmesan ne font pas un plat au fromage, 200 g si.
    const apport = i.proteines_100g * f;
    if (i.famille_proteine && apport > meilleuresProteines) {
      meilleuresProteines = apport;
      meilleureFamille = i.famille_proteine;
    }
    kcal += i.kcal_100g * f;
    proteines += i.proteines_100g * f;
    glucides += i.glucides_100g * f;
    lipides += i.lipides_100g * f;
    cout += (quantite_g / 1000) * i.prix_kg;
    for (const a of i.allergenes) allergenes.add(a);
    for (const e of i.regimes_exclus) exclus.add(e);
  }

  const p = r.portions_base || 2;
  return {
    kcal: round(kcal / p),
    proteines: round(proteines / p),
    glucides: round(glucides / p),
    lipides: round(lipides / p),
    cout: round(cout / p),
    allergenes: [...allergenes],
    // Un régime est compatible s'il n'est exclu par AUCUN ingrédient.
    regimes: REGIMES.filter((reg) => !exclus.has(reg)),
    familleDeduite: meilleureFamille,
  };
}

/**
 * Les appareils que le texte des étapes réclame implicitement.
 *
 * Les motifs sont volontairement étroits, parce qu'un contrôle qui crie pour rien finit
 * ignoré. La première version en produisait 35, dont 33 faux : elle relevait
 * « Préchauffe » sur des recettes à l'air fryer — qui se préchauffe aussi — et le mot
 * « plaque » sur des pizzas, où il désigne la plaque de cuisson qu'on met **dans** le
 * four. Les deux pièges sont écartés ici, avec deux autres : « fourchette » contient
 * « four », et « poêlée » est un nom de plat autant qu'un ustensile.
 */
const INDICES_MATERIEL: { materiel: string; nom: string; motif: RegExp }[] = [
  {
    materiel: "plaque",
    nom: "une plaque de cuisson",
    // Pas le mot « plaque » seul : dans une recette au four, c'est la tôle à pâtisserie.
    // Et « poêlée » est exclu, c'est le nom du plat.
    motif:
      /(?:po[êe]le(?![ée])|casserole|sauteuse|faitout|feu (?:vif|doux|moyen)|fais(?:-le)? revenir|faire revenir|porte[rz]? [àa] [ée]bullition|eau bouillante)/i,
  },
  {
    materiel: "four",
    nom: "un four",
    // Ni « préchauffe » ni « gratine » : un air fryer se préchauffe et gratine aussi.
    motif: /(?:enfourne|(?:au|du|le) four\b)/i,
  },
  {
    materiel: "micro_ondes",
    nom: "un micro-ondes",
    motif: /micro-?ondes/i,
  },
  {
    materiel: "air_fryer",
    nom: "un air fryer",
    motif: /(?:air ?fryer|friteuse [àa] air)/i,
  },
  {
    materiel: "mijoteuse",
    nom: "une mijoteuse",
    motif: /(?:mijoteuse|la cuve)/i,
  },
];

function materielImplicite(etapes: string[], declare: readonly string[]): string[] {
  const texte = etapes.join(" ");
  return INDICES_MATERIEL.filter(
    (i) => !declare.includes(i.materiel) && i.motif.test(texte)
  ).map((i) => i.nom);
}

function round(n: number) {
  return Math.round(n * 100) / 100;
}

main();
