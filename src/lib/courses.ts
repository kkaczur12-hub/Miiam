import { ORDRE_RAYONS, type Ingredient, type LigneCourses, type Recipe } from "./types";

/**
 * La liste de courses. On additionne les ingrédients de la semaine, on regroupe les
 * doublons, on arrondit au format d'achat réel — on n'écrit jamais « 3 œufs et demi » —
 * et on trie dans l'ordre de circulation d'un supermarché.
 */

export interface RecetteAvecIngredients extends Recipe {
  ingredients: { ingredient: Ingredient; quantite_g: number }[];
}

export interface RepasPourCourses {
  recette: RecetteAvecIngredients;
  /** Portions réellement cuisinées (foyer, doublé quand le plat sert aussi demain midi). */
  portions: number;
}

/** Ce qu'on a déjà chez soi, en grammes, par identifiant d'ingrédient. */
export type Stock = Record<string, number>;

export interface Liste {
  lignes: LigneCourses[];
  total: number;
  resteAAcheter: number;
  nbArticles: number;
  /** Ce que le stock déjà possédé fait économiser sur cette liste. */
  economiePlacard: number;
  /** Grammes réellement nécessaires par ingrédient — sert à ranger les restes. */
  besoins: Record<string, number>;
  /** Grammes pris dans le stock par ingrédient. */
  prisAuStock: Record<string, number>;
}

/**
 * @param stock Ce qu'on a déjà — restes de la semaine passée et vide-frigo déclaré.
 *   On le retranche du besoin **avant** l'arrondi au conditionnement, ce qui est tout
 *   l'intérêt : il reste 840 g de riz d'un sac entamé, la recette en demande 160 g,
 *   on n'achète rien du tout au lieu de racheter un kilo.
 */
export function construireListe(
  repas: RepasPourCourses[],
  coefMagasin = 1,
  stock: Stock = {}
): Liste {
  const cumul = new Map<string, { ing: Ingredient; grammes: number; recettes: Set<string> }>();

  for (const { recette, portions } of repas) {
    // Les quantités en base valent pour `portions_base` (2 en général).
    const facteur = portions / (recette.portions_base || 2);
    for (const { ingredient, quantite_g } of recette.ingredients) {
      const e = cumul.get(ingredient.id) ?? {
        ing: ingredient,
        grammes: 0,
        recettes: new Set<string>(),
      };
      e.grammes += quantite_g * facteur;
      e.recettes.add(recette.titre);
      cumul.set(ingredient.id, e);
    }
  }

  const lignes: LigneCourses[] = [];
  const besoins: Record<string, number> = {};
  const prisAuStock: Record<string, number> = {};
  let economiePlacard = 0;

  for (const { ing, grammes, recettes } of cumul.values()) {
    besoins[ing.id] = Math.round(grammes);

    // Ce qu'on a déjà couvre d'abord le besoin ; on n'achète que la différence.
    const dispo = Math.max(0, stock[ing.id] ?? 0);
    const pris = Math.min(dispo, grammes);
    if (pris > 0) prisAuStock[ing.id] = Math.round(pris);
    const aAcheter = grammes - pris;

    // On achète des paquets entiers, pas des grammes : on arrondit au conditionnement
    // supérieur. C'est ce qui fait la différence entre une liste théorique et une
    // liste qu'on peut suivre dans le magasin.
    const pas = ing.pas_achat_g > 0 ? ing.pas_achat_g : 1;
    const achete = aAcheter > 0 ? Math.ceil(aAcheter / pas) * pas : 0;
    const prix = arrondi((achete / 1000) * ing.prix_kg * coefMagasin);

    // Ce que le stock a évité de payer : ce qu'on aurait acheté sans lui, moins
    // ce qu'on achète avec. C'est le chiffre qu'on montrera à l'écran.
    if (pris > 0) {
      const sansStock = Math.ceil(grammes / pas) * pas;
      economiePlacard += ((sansStock - achete) / 1000) * ing.prix_kg * coefMagasin;
    }

    // Une ligne entièrement couverte par le placard reste affichée, mais elle ne
    // s'achète pas : la faire disparaître laisserait croire à un oubli, et on perdrait
    // l'occasion de montrer ce que le placard fait gagner.
    lignes.push({
      ingredient_id: ing.id,
      nom: achete > (ing.poids_piece_g ?? Infinity) ? ing.nom_pluriel : ing.nom,
      emoji: ing.emoji,
      rayon: ing.rayon,
      quantite_g: achete,
      quantite_affichee: achete > 0 ? formaterQuantite(ing, achete) : "déjà chez toi",
      prix,
      recettes: [...recettes],
      placard: ing.placard,
      coche: false,
      dejaPossede: achete === 0,
      prisAuPlacard: pris > 0 ? Math.round(pris) : undefined,
    });
  }

  lignes.sort((a, b) => {
    const dr = ORDRE_RAYONS.indexOf(a.rayon) - ORDRE_RAYONS.indexOf(b.rayon);
    return dr !== 0 ? dr : a.nom.localeCompare(b.nom, "fr");
  });

  const total = arrondi(lignes.reduce((s, l) => s + l.prix, 0));
  // « Reste à acheter » ignore le placard : personne n'achète du sel chaque semaine.
  const resteAAcheter = arrondi(
    lignes.filter((l) => !l.placard).reduce((s, l) => s + l.prix, 0)
  );

  return {
    lignes,
    total,
    resteAAcheter,
    // On ne compte pas dans les articles ce qu'on n'a pas à acheter.
    nbArticles: lignes.filter((l) => !l.dejaPossede).length,
    economiePlacard: arrondi(economiePlacard),
    besoins,
    prisAuStock,
  };
}

/** « 400 g », « 1,2 kg », « 3 œufs », « 50 cl ». Jamais de décimale absurde. */
export function formaterQuantite(ing: Ingredient, grammes: number): string {
  if (ing.unite_achat === "piece" && ing.poids_piece_g) {
    const n = Math.max(1, Math.round(grammes / ing.poids_piece_g));
    return `${n} ${n > 1 ? ing.nom_pluriel.toLowerCase() : ing.nom.toLowerCase()}`;
  }
  if (ing.unite_achat === "ml") {
    if (grammes >= 1000) return `${nombre(grammes / 1000)} L`;
    if (grammes >= 100) return `${nombre(grammes / 10)} cl`;
    return `${Math.round(grammes)} ml`;
  }
  if (grammes >= 1000) return `${nombre(grammes / 1000)} kg`;
  return `${Math.round(grammes)} g`;
}

/** Le coût réellement consommé par portion — la base du prix affiché sur chaque plat. */
export function coutPortion(recette: RecetteAvecIngredients, coefMagasin = 1): number {
  const total = recette.ingredients.reduce(
    (s, { ingredient, quantite_g }) => s + (quantite_g / 1000) * ingredient.prix_kg,
    0
  );
  return arrondi((total * coefMagasin) / (recette.portions_base || 2));
}

function nombre(n: number): string {
  const arrondie = Math.round(n * 10) / 10;
  return String(arrondie).replace(".", ",");
}

function arrondi(n: number) {
  return Math.round(n * 100) / 100;
}

/** Formatage des euros à la française : « 43,80 € ». */
export function euros(n: number, decimales = 2): string {
  return `${n.toFixed(decimales).replace(".", ",")} €`;
}
