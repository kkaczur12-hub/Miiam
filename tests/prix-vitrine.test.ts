import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import prixInsee from "../data/prix/referentiel-insee.json";
import { NotePrix } from "../src/components/NotePrix";
import { construireListe, coutPortion, type RecetteAvecIngredients } from "../src/lib/courses";
import { appliquerPrixReference } from "../src/lib/prix-reference";
import { bibliotheque, recetteParSlug } from "../src/lib/requetes";
import { NB_JOURS, type Ingredient, type Magasin } from "../src/lib/types";
import { semaineVitrine } from "../src/lib/vitrine";

// Valeurs fictives, choisies pour rendre les opérations de prix vérifiables à la main.
function ing(id: string, prix: number, paquet: number, extra: Partial<Ingredient> = {}): Ingredient {
  return {
    id, slug: id, nom: id, nom_pluriel: id, emoji: "🥣", rayon: "epicerie_salee",
    unite_achat: "g", pas_achat_g: paquet, poids_piece_g: null, prix_kg: prix,
    ciqual_code: null, kcal_100g: 200, proteines_100g: 20, glucides_100g: 20,
    lipides_100g: 5, allergenes: [], regimes_exclus: [], famille_proteine: null,
    placard: false, ...extra,
  };
}

function recette(
  id: string,
  contenu: [Ingredient, number][],
  extra: Partial<RecetteAvecIngredients> = {},
): RecetteAvecIngredients {
  return {
    id, slug: id, titre: id, type_repas: "diner", temps_prep_min: 5, temps_cuisson_min: 10,
    portions_base: 2, materiel: [], tags: [], regime: [], allergenes: [],
    famille_proteine: null, kcal_portion: 800, proteines_portion: 45,
    glucides_portion: 80, lipides_portion: 30, cout_portion: 0, image_url: null,
    etapes: [], astuce: null, ordinaire: false,
    ingredients: contenu.map(([ingredient, quantite_g]) => ({ ingredient, quantite_g })),
    ...extra,
  };
}

function magasin(id: string, coefficient: number): Magasin {
  return { id, nom: id, coef_prix: coefficient, couleur: "#124738", couleur_texte: "#fff", ordre: 0 };
}

test("l'estimation mutualise les achats et compte leurs paquets, pas les portions", () => {
  const riz = ing("riz", 2.2, 1_000);
  const poulet = ing("poulet", 11.9, 400);
  const huile = ing("huile", 9, 1_000, { unite_achat: "ml", placard: true });
  const premier = recette("premier-plat", [[riz, 160], [poulet, 260], [huile, 20]]);
  const second = recette("second-plat", [[riz, 140], [poulet, 220], [huile, 40]]);
  const liste = construireListe([
    { recette: premier, portions: 4 },
    { recette: second, portions: 1 },
  ], 0.84, { riz: 600, poulet: 250, huile: 5 });

  assert.equal(coutPortion(premier, 0.84), 1.52);
  assert.deepEqual(liste.besoins, { riz: 390, poulet: 630, huile: 60 });
  assert.deepEqual(liste.prisAuStock, { riz: 390, poulet: 250, huile: 5 });
  const lignes = Object.fromEntries(liste.lignes.map((ligne) => [ligne.ingredient_id, ligne]));
  assert.equal(lignes.riz.prix, 0);
  assert.equal(lignes.riz.dejaPossede, true);
  assert.equal(lignes.poulet.quantite_g, 400);
  assert.equal(lignes.poulet.prix, 4);
  assert.equal(lignes.huile.quantite_g, 1_000);
  assert.equal(lignes.huile.prix, 7.56);
  assert.equal(liste.total, 11.56);
  assert.equal(liste.resteAAcheter, 4, "hors basiques du placard");
});

test("le coefficient d'enseigne s'applique avant l'arrondi au centime de chaque ligne", () => {
  const menu = [{ recette: recette("plat", [[ing("a", 1, 100), 75], [ing("b", 1, 100), 75]]), portions: 2 }];
  assert.equal(construireListe(menu, 0.84).resteAAcheter, 0.16);
  assert.equal(construireListe(menu, 1.20).resteAAcheter, 0.24);
});

function catalogueVitrine(prix = 2): RecetteAvecIngredients[] {
  const ingredient = ing("base", prix, 1_000);
  return [
    ...(["poulet", "oeuf", "tofu", "boeuf", "fromage"] as const).map((famille) =>
      recette(famille, [[ingredient, 200]], { famille_proteine: famille }),
    ),
    recette("bol", [[ingredient, 200]], { type_repas: "boite_froide" }),
    recette("porridge", [[ingredient, 200]], { type_repas: "petit_dejeuner" }),
  ];
}

function verifierExemple(vitrine: ReturnType<typeof semaineVitrine>) {
  const plan = vitrine.exemple;
  assert.ok(plan);
  assert.equal(plan.resultat.menu.jours.length, NB_JOURS);
  assert.equal(plan.resultat.menu.nb_recettes, NB_JOURS * 3);
  assert.equal(plan.budget.reel, plan.courses.resteAAcheter);
  assert.ok(Number.isFinite(plan.courses.resteAAcheter) && plan.courses.resteAAcheter > 0);
  return plan.courses.resteAAcheter;
}

test("la vitrine ne conserve pas un ancien prix quand le catalogue est remplacé à taille égale", () => {
  const enseignes = [magasin("boutique-a", 1), magasin("boutique-b", 1.2)];
  const avant = verifierExemple(semaineVitrine(catalogueVitrine(2), enseignes));
  const apres = verifierExemple(semaineVitrine(catalogueVitrine(4), enseignes));
  assert.equal(apres, avant * 2);
});

test("une mise à jour des coefficients recalcule à la fois l'enseigne et le panier", () => {
  const recettes = catalogueVitrine(4);
  const avant = semaineVitrine(recettes, [magasin("boutique-a", 1), magasin("boutique-b", 1.2)]);
  const apres = semaineVitrine(recettes, [magasin("boutique-a", 1), magasin("boutique-b", 0.75)]);
  assert.equal(avant.magasin?.id, "boutique-a");
  assert.equal(apres.magasin?.id, "boutique-b");
  assert.equal(verifierExemple(apres), verifierExemple(avant) * 0.75);
});

test("un catalogue vide ne fournit pas de faux panier à zéro euro", () => {
  assert.equal(semaineVitrine([], [magasin("boutique-a", 1)]).exemple, null);
});

test("les prix de la bibliothèque embarquée correspondent aux ingrédients versionnés", () => {
  type DonneesPrix = Pick<Ingredient, "slug" | "prix_kg" | "pas_achat_g" | "placard" | "unite_achat">;
  const dossier = new URL("../data/ingredients/", import.meta.url);
  const sources = readdirSync(dossier).filter((nom) => nom.endsWith(".json"));
  const prixSource = new Map<string, DonneesPrix>();
  for (const nom of sources) {
    const ingredients = JSON.parse(readFileSync(new URL(nom, dossier), "utf8")) as DonneesPrix[];
    for (const ingredient of ingredients) {
      assert.equal(prixSource.has(ingredient.slug), false, ingredient.slug);
      prixSource.set(ingredient.slug, ingredient);
    }
  }
  const bibliotheque = JSON.parse(readFileSync(new URL("../data/bibliotheque.json", import.meta.url), "utf8")) as {
    recettes: RecetteAvecIngredients[];
    magasins: Magasin[];
  };
  assert.ok(bibliotheque.recettes.length > 0);
  assert.ok(bibliotheque.magasins.length > 0);
  for (const r of bibliotheque.recettes) {
    assert.ok(r.ingredients.length > 0, r.slug);
    for (const { ingredient, quantite_g } of r.ingredients) {
      const source = prixSource.get(ingredient.slug);
      assert.ok(source, `Source manquante pour ${ingredient.slug} (${r.slug})`);
      for (const cle of ["prix_kg", "pas_achat_g", "placard", "unite_achat"] as const)
        assert.equal(ingredient[cle], source[cle], `${r.slug} : ${ingredient.slug} (${cle})`);
      assert.ok(Number.isFinite(quantite_g) && quantite_g > 0, `${r.slug} : quantité`);
      assert.ok(Number.isFinite(ingredient.prix_kg) && ingredient.prix_kg > 0, `${ingredient.slug} : prix`);
      assert.ok(Number.isFinite(ingredient.pas_achat_g) && ingredient.pas_achat_g > 0, `${ingredient.slug} : conditionnement`);
    }
  }
  assert.equal(new Set(bibliotheque.magasins.map((m) => m.id)).size, bibliotheque.magasins.length);
  for (const m of bibliotheque.magasins)
    assert.ok(Number.isFinite(m.coef_prix) && m.coef_prix > 0, `${m.id} : coefficient`);
});

test("le référentiel met à jour le prix et recalcule la portion sans toucher aux autres données", () => {
  const oignon = ing("oignon", 1.6, 110, { rayon: "fruits_legumes", unite_achat: "piece", poids_piece_g: 110 });
  const riz = ing("riz", 2.2, 1_000);
  const avecOignon = recette("plat-oignon", [[oignon, 200], [riz, 200]], { cout_portion: 0.38 });
  const sansOignon = recette("plat-riz", [[riz, 200]], { cout_portion: 0.22 });
  const archive = structuredClone([avecOignon, sansOignon]);

  const [misAJour, intact] = appliquerPrixReference([avecOignon, sansOignon], [
    { slug: "oignon", prixKg: 2.82, serie: "000641427" },
    { slug: "introuvable", prixKg: 2.1, serie: "000641421" },
  ]);

  assert.notStrictEqual(misAJour, avecOignon);
  assert.strictEqual(intact, sansOignon);
  assert.deepEqual(misAJour.ingredients[0], { ingredient: { ...oignon, prix_kg: 2.82 }, quantite_g: 200 });
  assert.strictEqual(misAJour.ingredients[1], avecOignon.ingredients[1]);
  assert.equal(misAJour.cout_portion, 0.50);
  assert.equal(misAJour.kcal_portion, avecOignon.kcal_portion);
  assert.deepEqual([avecOignon, sansOignon], archive);
});

test("une série illisible ou un prix invalide ne remplace jamais le prix de référence", () => {
  const base = recette("plat", [[ing("oignon", 1.6, 110), 110]], { cout_portion: 0.09 });
  const resultats = appliquerPrixReference([base], [
    { slug: "oignon", prixKg: 6, serie: "sans-serie" },
    ...[0, -1, Number.NaN, Number.POSITIVE_INFINITY].map((prixKg) => ({
      slug: "oignon", prixKg, serie: "000641427",
    })),
  ]);
  assert.strictEqual(resultats[0], base);
});

test("le référentiel est daté et ses séries alimentent la bibliothèque et les fiches", async () => {
  assert.match(prixInsee.mois, /^\d{4}-(0[1-9]|1[0-2])$/);
  const consultation = new Date(`${prixInsee.consulteLe}T00:00:00Z`);
  assert.equal(consultation.toISOString().slice(0, 10), prixInsee.consulteLe);
  assert.ok(prixInsee.consulteLe.slice(0, 7) > prixInsee.mois, "observation mensuelle après la fin du mois");
  const source = new URL(prixInsee.url);
  assert.equal(source.origin, "https://www.insee.fr");
  const prixParSlug = new Map(prixInsee.releves.map((r) => [r.slug, r]));
  assert.ok(prixParSlug.size > 0);
  assert.equal(prixParSlug.size, prixInsee.releves.length);
  for (const r of prixParSlug.values()) {
    assert.match(r.serie, /^\d{9}$/);
    assert.ok(Number.isFinite(r.prixKg) && r.prixKg > 0);
  }

  const usages = new Set<string>();
  for (const r of await bibliotheque()) {
    let impactee = false;
    for (const { ingredient } of r.ingredients) {
      const attendu = prixParSlug.get(ingredient.slug);
      if (!attendu) continue;
      assert.equal(ingredient.prix_kg, attendu.prixKg, `${r.slug} : ${ingredient.slug}`);
      usages.add(ingredient.slug);
      impactee = true;
    }
    if (impactee) {
      assert.equal(r.cout_portion, coutPortion(r), r.slug);
      assert.strictEqual(await recetteParSlug(r.slug), r);
    }
  }
  assert.deepEqual(usages, new Set(prixParSlug.keys()), "pas de série orpheline");
});

test("la note visible affiche le véritable mois observé et ne promet pas des prix en direct", () => {
  const note = renderToStaticMarkup(createElement(NotePrix, { compact: true }));
  const mois = new Intl.DateTimeFormat("fr-FR", {
    month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(`${prixInsee.mois}-01T00:00:00Z`));
  assert.ok(note.includes(prixInsee.url));
  assert.ok(note.includes(mois));
  assert.ok(note.includes(`${prixInsee.releves.length} fruits et légumes`));
  assert.match(note, /ne sont relevés en direct/);
});
