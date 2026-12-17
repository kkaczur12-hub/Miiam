import type { RecetteAvecIngredients } from "@/lib/courses";
import { COEF_APPETIT } from "@/lib/types";

// Jusqu'à huit personnes, dîner doublé pour le déjeuner du lendemain.
export const MAX_PORTIONS = 16;

type Parametre = string | string[] | undefined;
export type Origine = "accueil" | "favoris" | "menu";

export function contexteRecette(
  params: { depuis?: Parametre; portions?: Parametre },
  appetit: string | undefined,
  base: number,
) {
  const origine: Origine = params.depuis === "accueil" || params.depuis === "favoris" ? params.depuis : "menu";
  const n = typeof params.portions === "string" && /^\d{1,2}$/.test(params.portions) ? Number(params.portions) : 0;
  const portions = n >= 1 && n <= MAX_PORTIONS ? n : base;
  const faim = appetit === "petite" || appetit === "grosse" ? appetit : "normale";
  return { origine, portions, coefficient: COEF_APPETIT[faim], faim } as const;
}

export function urlRecette(slug: string, origine: Origine, portions: number, cuisine = false) {
  const params = new URLSearchParams({ portions: String(portions) });
  if (origine !== "menu") params.set("depuis", origine);
  return `/recette/${encodeURIComponent(slug)}${cuisine ? "/cuisine" : ""}?${params}`;
}

/** La fiche ne reçoit que les lignes autorisées et uniquement les données d'affichage. */
export function ingredientPourUnePart(
  ligne: RecetteAvecIngredients["ingredients"][number],
  base: number,
  coefficient: number,
) {
  const { ingredient, quantite_g } = ligne;
  return {
    nom: ingredient.nom,
    emoji: ingredient.emoji,
    grammes: (quantite_g * coefficient) / base,
    unite: ingredient.unite_achat,
    poidsPiece: ingredient.poids_piece_g,
  };
}

export type IngredientFiche = ReturnType<typeof ingredientPourUnePart>;

/** En cuisine on mesure la quantité utilisée, pas le conditionnement acheté.
 * 10 g d'ail ne doivent pas devenir une tête entière, ni 0,4 g de sel devenir 0 g. */
export function quantiteRecette(i: IngredientFiche, portions: number): string {
  const grammes = i.grammes * portions;
  if (i.unite === "piece" && i.poidsPiece) {
    const pieces = grammes / i.poidsPiece;
    if (Number.isInteger(pieces) && pieces > 0) return `× ${pieces}`;
  }
  const liquide = i.unite === "ml";
  if (grammes >= 1000) {
    return `${String(Math.round(grammes) / 1000).replace(".", ",")} ${liquide ? "L" : "kg"}`;
  }
  const valeur = grammes < 10 ? Math.round(grammes * 10) / 10 : Math.round(grammes);
  return `${valeur > 0 ? String(valeur).replace(".", ",") : "< 0,1"} ${liquide ? "ml" : "g"}`;
}
