import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Les ingrédients qu'on peut bannir. On ne propose pas les 200 : personne ne déteste
 * le sel ou la farine. On ne garde que ceux qui portent vraiment un plat — les protéines
 * et les légumes marquants — triés par nombre de recettes concernées, pour que les
 * choix les plus utiles soient en haut.
 */
export async function GET() {
  const ingredients = await sql<{
    slug: string;
    nom: string;
    emoji: string;
    nb: number;
  }>(
    `select i.slug, i.nom, i.emoji, count(*)::int as nb
     from ingredients i
     join recipe_ingredients ri on ri.ingredient_id = i.id
     where i.placard = false
       and i.rayon in ('fruits_legumes','boucherie','poissonnerie','cremerie','surgeles')
     group by i.slug, i.nom, i.emoji
     having count(*) >= 3
     order by count(*) desc, i.nom
     limit 60`
  );

  return NextResponse.json({ ingredients });
}
