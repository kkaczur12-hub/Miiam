import { NextResponse } from "next/server";
import { bibliotheque } from "@/lib/requetes";
import type { Ingredient, Rayon } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Les ingrédients qu'on peut bannir, et ceux qu'on peut déclarer déjà chez soi.
 *
 * On ne propose pas les 207 : personne ne déteste le sel ou la farine. On ne garde que
 * ceux qui portent vraiment un plat, triés par nombre de recettes concernées, pour que
 * les choix les plus utiles soient en haut.
 *
 * Le décompte se fait sur la bibliothèque en mémoire et non par une requête SQL. Ce
 * n'était pas un choix de performance mais de robustesse : cette route était la dernière
 * du parcours utilisateur à dépendre de la base, et son échec faisait disparaître en
 * silence le vide-frigo — donc plusieurs euros d'économies par semaine — sans qu'aucun
 * écran ne le signale.
 */

// Deux listes, deux logiques opposées.
//
// Pour BANNIR, on propose ce qui porte un plat : les protéines et les légumes
// marquants. Personne ne déteste la farine.
//
// Pour le VIDE-FRIGO, on propose exactement l'inverse : ce qui se garde d'une semaine
// sur l'autre et qu'on a donc des chances d'avoir déjà — épicerie, boissons, surgelés.
// Proposer d'y cocher du poisson frais ferait manquer quelqu'un qui a coché de bonne foi
// une barquette périmée depuis.
const RAYONS_VIDE_FRIGO: Rayon[] = ["epicerie_salee", "epicerie_sucree", "boissons", "surgeles"];
const RAYONS_A_BANNIR: Rayon[] = [
  "fruits_legumes",
  "boucherie",
  "poissonnerie",
  "cremerie",
  "surgeles",
];

/** En dessous de trois recettes, bannir un ingrédient ne change rien au menu. */
const MINIMUM_RECETTES = 3;

export async function GET(req: Request) {
  const pour = new URL(req.url).searchParams.get("pour");
  const videFrigo = pour === "videfrigo";
  const rayons = videFrigo ? RAYONS_VIDE_FRIGO : RAYONS_A_BANNIR;

  const compte = new Map<string, { ingredient: Ingredient; nb: number }>();
  for (const recette of await bibliotheque()) {
    // Une recette qui emploie deux fois le même ingrédient ne le compte qu'une fois.
    const vus = new Set<string>();
    for (const { ingredient } of recette.ingredients) {
      if (ingredient.placard) continue;
      if (!rayons.includes(ingredient.rayon)) continue;
      if (vus.has(ingredient.id)) continue;
      vus.add(ingredient.id);
      const entree = compte.get(ingredient.id) ?? { ingredient, nb: 0 };
      entree.nb += 1;
      compte.set(ingredient.id, entree);
    }
  }

  const ingredients = [...compte.values()]
    .filter((e) => e.nb >= MINIMUM_RECETTES)
    .sort((a, b) => b.nb - a.nb || a.ingredient.nom.localeCompare(b.ingredient.nom, "fr"))
    .slice(0, videFrigo ? 24 : 60)
    .map((e) => ({
      id: e.ingredient.id,
      slug: e.ingredient.slug,
      nom: e.ingredient.nom,
      emoji: e.ingredient.emoji,
      nb: e.nb,
    }));

  return NextResponse.json({ ingredients });
}
