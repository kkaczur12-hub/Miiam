import { coutPortion, type RecetteAvecIngredients } from "./courses";

interface PrixReference {
  slug: string;
  prixKg: number;
  serie: string;
}

/** Couche de prix versionnée, sans requête réseau ni mutation du catalogue. */
export function appliquerPrixReference(
  recettes: RecetteAvecIngredients[],
  releves: ReadonlyArray<PrixReference>
): RecetteAvecIngredients[] {
  const prixParSlug = new Map(
    releves
      .filter((r) => /^[0-9]{9}$/.test(r.serie) && Number.isFinite(r.prixKg) && r.prixKg > 0)
      .map((r) => [r.slug, r.prixKg] as const)
  );

  return recettes.map((recette) => {
    let aChange = false;
    const ingredients = recette.ingredients.map((lien) => {
      const prix = prixParSlug.get(lien.ingredient.slug);
      if (prix === undefined || prix === lien.ingredient.prix_kg) return lien;
      aChange = true;
      return { ...lien, ingredient: { ...lien.ingredient, prix_kg: prix } };
    });
    if (!aChange) return recette;
    const aJour = { ...recette, ingredients };
    return { ...aJour, cout_portion: coutPortion(aJour) };
  });
}
