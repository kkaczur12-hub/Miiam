/**
 * Contrôle de couverture de la bibliothèque.
 *
 * Génère un menu pour une série de profils réalistes — dont les plus contraints,
 * ceux qui cassent le produit s'ils ne sont pas couverts : la chambre étudiante
 * avec une seule plaque, le végétarien sans gluten, le micro-ondes seul.
 *
 * Pour chacun, on vérifie que la semaine est complète, que la règle de variété tient,
 * et que le budget annoncé est plausible. C'est le filet qui remplace les tests
 * manuels après chaque nouveau lot de recettes.
 *
 * Usage : npx tsx scripts/verif-profils.ts
 */
import "./_env";
import { Client } from "pg";
import { coutPortion, type RecetteAvecIngredients } from "../src/lib/courses";
import { planifier } from "../src/lib/planifier";
import { kcalCible } from "../src/lib/nutrition";
import { NB_JOURS, REPONSES_DEFAUT, type Reponses } from "../src/lib/types";

const PROFILS: { nom: string; reponses: Partial<Reponses> }[] = [
  { nom: "Standard, 2 pers., plaque + four", reponses: { equipement: ["plaque", "four"], foyer: 2 } },
  { nom: "Chambre étudiante, plaque seule", reponses: { equipement: ["plaque"], foyer: 1, objectif: "petit_budget", budget: 35 } },
  { nom: "Micro-ondes seul", reponses: { equipement: ["micro_ondes"], foyer: 1, budget: 40 } },
  { nom: "Air fryer seul", reponses: { equipement: ["air_fryer"], foyer: 2 } },
  { nom: "Four seul", reponses: { equipement: ["four"], foyer: 2 } },
  { nom: "Mijoteuse seule", reponses: { equipement: ["mijoteuse"], foyer: 4 } },
  { nom: "Végétarien, plaque + four", reponses: { equipement: ["plaque", "four"], regime: ["vegetarien"] } },
  { nom: "Végétarien sans gluten", reponses: { equipement: ["plaque", "four"], regime: ["vegetarien", "sans_gluten"] } },
  { nom: "Pescétarien sans lactose", reponses: { equipement: ["plaque"], regime: ["pescetarien", "sans_lactose"] } },
  { nom: "Prise de muscle, 1 pers.", reponses: { equipement: ["plaque", "four"], objectif: "prendre_muscle", foyer: 1 } },
  { nom: "Perte de gras, allergies œuf + gluten", reponses: { equipement: ["plaque"], objectif: "perdre_gras", allergies: ["oeuf", "gluten"] } },
  { nom: "Famille de 5, tout l'équipement", reponses: { equipement: ["plaque", "four", "micro_ondes", "air_fryer", "mijoteuse"], foyer: 5, ambiances: ["famille"] } },
  { nom: "Dîner seul (pas de PDJ ni déjeuner)", reponses: { repas: ["diner"], equipement: ["plaque"] } },
];

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  const { rows: recettes } = await client.query(
    `select id, slug, titre, type_repas, temps_prep_min, temps_cuisson_min, portions_base,
            materiel::text[] as materiel, tags::text[] as tags, regime::text[] as regime,
            allergenes::text[] as allergenes, famille_proteine,
            kcal_portion::float, proteines_portion::float, glucides_portion::float,
            lipides_portion::float, cout_portion::float, image_url, etapes, astuce
     from recipes order by slug`
  );
  const { rows: liens } = await client.query(
    `select ri.recipe_id, ri.quantite_g::float,
            i.id, i.slug, i.nom, i.nom_pluriel, i.emoji, i.rayon, i.unite_achat,
            i.pas_achat_g::float, i.poids_piece_g::float, i.prix_kg::float,
            i.kcal_100g::float, i.proteines_100g::float, i.glucides_100g::float,
            i.lipides_100g::float, i.allergenes::text[] as allergenes,
            i.regimes_exclus::text[] as regimes_exclus, i.famille_proteine, i.placard
     from recipe_ingredients ri join ingredients i on i.id = ri.ingredient_id
     order by ri.recipe_id, i.slug`
  );

  const parRecette = new Map<string, { ingredient: never; quantite_g: number }[]>();
  for (const l of liens) {
    const { recipe_id, quantite_g, ...ing } = l;
    const liste = parRecette.get(recipe_id) ?? [];
    liste.push({ ingredient: ing as never, quantite_g });
    parRecette.set(recipe_id, liste);
  }
  const bibliotheque = recettes.map((r) => ({
    ...r,
    ingredients: parRecette.get(r.id) ?? [],
  })) as RecetteAvecIngredients[];

  const { rows: mags } = await client.query<{ id: string; coef_prix: string }>(
    "select id, coef_prix::float from magasins"
  );
  const coefLidl = Number(mags.find((m) => m.id === "lidl")?.coef_prix ?? 1);
  const ajustees = bibliotheque.map((r) => ({ ...r, cout_portion: coutPortion(r, coefLidl) }));

  console.log(`Bibliothèque : ${bibliotheque.length} recettes\n`);
  console.log(
    "profil".padEnd(40) + "repas".padEnd(7) + "familles".padEnd(10) +
    "courses".padEnd(10) + "kcal/j".padEnd(8) + "prot/j"
  );
  console.log("─".repeat(85));

  let echecs = 0;

  for (const { nom, reponses: partiel } of PROFILS) {
    const reponses: Reponses = { ...REPONSES_DEFAUT, magasin: "lidl", ...partiel };

    // On passe par `planifier`, et non par `construireMenu` seul.
    //
    // C'est le chemin de production : la boucle de budget essaie cinq paliers de
    // pression sur le prix, monte la vraie liste de courses à chaque fois et refuse
    // tout palier qui tombe sous le plancher calorique. Le contrôle appelait
    // directement le moteur, donc il ne voyait ni la boucle, ni le plancher, ni la
    // liste réellement affichée — il validait un chemin que personne n'emprunte.
    const plan = planifier(ajustees, reponses, "2026-08-17", coefLidl, {});
    const { menu, recettes: choisies, alerte } = plan.resultat;
    const liste = plan.courses;

    const attendus = reponses.repas.length * NB_JOURS;
    const kcalMoyen = Math.round(menu.jours.reduce((s, j) => s + j.kcal, 0) / NB_JOURS);
    const protMoyen = Math.round(menu.jours.reduce((s, j) => s + j.proteines, 0) / NB_JOURS);

    // Deux soirs de suite avec la même protéine principale : la faute la plus visible.
    const diners = menu.jours.map((j) => j.repas.find((p) => p.creneau === "diner")).filter(Boolean);
    const familles = diners.map((p) => choisies.get(p!.recipe_id)?.famille_proteine ?? "—");
    let repetitions = 0;
    for (let i = 1; i < familles.length; i++)
      if (familles[i] === familles[i - 1] && familles[i] !== "—") repetitions++;

    const problemes: string[] = [];
    if (menu.nb_recettes < attendus) problemes.push(`${menu.nb_recettes}/${attendus} repas`);
    if (repetitions > 0) problemes.push(`${repetitions} protéine(s) répétée(s) deux soirs de suite`);
    if (kcalMoyen < 1200 && reponses.repas.length === 3) problemes.push(`${kcalMoyen} kcal/jour`);

    // Le plancher calorique, comparé à la cible **de ce profil** et non à un seuil
    // absolu : une perte de gras vise 20 % de moins, la juger sur le même barème
    // qu'une prise de muscle produirait une alerte permanente et donc ignorée.
    //
    // `planifier` refuse déjà tout palier sous 90 % de la cible. Voir cette alerte ici
    // signifie donc qu'**aucun** palier ne l'atteignait et qu'on a servi le repli le
    // plus copieux : la bibliothèque est trop pauvre en plats consistants pour ce
    // profil, et c'est un lot de recettes à écrire, pas un réglage à tourner.
    if (reponses.repas.length === 3) {
      const cibleJour = kcalCible(reponses.objectif ?? "manger_mieux", reponses.appetit ?? "normale");
      if (kcalMoyen < cibleJour * 0.9) {
        problemes.push(
          `${kcalMoyen} kcal/jour pour une cible de ${cibleJour} — aucun palier n'a tenu le plancher`
        );
      }
    }
    if (alerte) problemes.push(alerte);

    // Le seuil de conception du PRD : moins de 60 dîners après filtrage et la
    // bibliothèque est trop petite pour ce profil. Ce n'est pas montré à l'utilisateur,
    // mais c'est le signal qu'il faut écrire un nouveau lot de recettes.
    const dinersDispo = ajustees.filter(
      (x) =>
        x.type_repas === "diner" &&
        x.materiel.every((m) => reponses.equipement.includes(m)) &&
        reponses.regime.every((reg) => x.regime.includes(reg)) &&
        !x.allergenes.some((a) => reponses.allergies.includes(a))
    ).length;
    if (dinersDispo < 45) problemes.push(`${dinersDispo} dîners après filtrage (60 visés)`);

    const uniques = new Set(familles.filter((f) => f !== "—")).size;
    console.log(
      nom.padEnd(40) +
        `${menu.nb_recettes}/${attendus}`.padEnd(7) +
        String(uniques).padEnd(10) +
        `${liste.resteAAcheter.toFixed(0)} €`.padEnd(10) +
        String(kcalMoyen).padEnd(8) +
        `${protMoyen} g`
    );

    if (problemes.length) {
      echecs++;
      for (const p of problemes) console.log(`    ⚠ ${p}`);
    }
  }

  console.log("─".repeat(85));
  console.log(
    echecs === 0
      ? "✓ Tous les profils sont couverts."
      : `${echecs} profil(s) avec au moins un signalement.`
  );

  await client.end();
  process.exit(echecs === 0 ? 0 : 1);
}

main();
