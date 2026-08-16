import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Les ingrédients qu'on peut bannir. On ne propose pas les 200 : personne ne déteste
 * le sel ou la farine. On ne garde que ceux qui portent vraiment un plat — les protéines
 * et les légumes marquants — triés par nombre de recettes concernées, pour que les
 * choix les plus utiles soient en haut.
 */
export async function GET(req: Request) {
  const pour = new URL(req.url).searchParams.get("pour");

  // Deux listes, deux logiques opposées.
  //
  // Pour BANNIR, on propose ce qui porte un plat : les protéines et les légumes
  // marquants. Personne ne déteste la farine.
  //
  // Pour le VIDE-FRIGO, on propose exactement l'inverse : ce qui se garde d'une
  // semaine sur l'autre et qu'on a donc des chances d'avoir déjà — épicerie,
  // boissons, surgelés. Proposer d'y cocher du poisson frais ferait manquer
  // quelqu'un qui a coché de bonne foi une barquette périmée depuis.
  const rayons =
    pour === "videfrigo"
      ? "'epicerie_salee','epicerie_sucree','boissons','surgeles'"
      : "'fruits_legumes','boucherie','poissonnerie','cremerie','surgeles'";

  const ingredients = await sql<{
    id: string;
    slug: string;
    nom: string;
    emoji: string;
    nb: number;
  }>(
    `select i.id, i.slug, i.nom, i.emoji, count(*)::int as nb
     from ingredients i
     join recipe_ingredients ri on ri.ingredient_id = i.id
     where i.placard = false
       and i.rayon in (${rayons})
     group by i.id, i.slug, i.nom, i.emoji
     having count(*) >= 3
     order by count(*) desc, i.nom
     limit ${pour === "videfrigo" ? 24 : 60}`
  );

  return NextResponse.json({ ingredients });
}
