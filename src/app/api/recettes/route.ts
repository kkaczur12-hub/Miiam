import { NextResponse } from "next/server";
import { bibliotheque } from "@/lib/requetes";

export const dynamic = "force-dynamic";

/** Renvoie quelques recettes par slug — utilisé par la page Favoris. */
export async function GET(req: Request) {
  const slugs = new URL(req.url).searchParams.get("slugs")?.split(",").filter(Boolean) ?? [];
  if (slugs.length === 0) return NextResponse.json({ recettes: [] });

  const toutes = await bibliotheque();
  const voulus = new Set(slugs);

  return NextResponse.json({
    recettes: toutes
      .filter((r) => voulus.has(r.slug))
      .map((r) => ({
        id: r.id,
        slug: r.slug,
        titre: r.titre,
        type_repas: r.type_repas,
        temps_prep_min: r.temps_prep_min,
        temps_cuisson_min: r.temps_cuisson_min,
        tags: r.tags,
        kcal_portion: r.kcal_portion,
        proteines_portion: r.proteines_portion,
        cout_portion: r.cout_portion,
        image_url: r.image_url,
      })),
  });
}
