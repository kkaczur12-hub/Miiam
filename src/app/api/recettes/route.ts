import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { coutPortion } from "@/lib/courses";
import { bibliotheque, magasinParId } from "@/lib/requetes";

export const dynamic = "force-dynamic";

/** Renvoie quelques recettes par slug — utilisé par la page Favoris. */
export async function GET(req: Request) {
  const slugs = new URL(req.url).searchParams.get("slugs")?.split(",").filter(Boolean) ?? [];
  if (slugs.length === 0) return NextResponse.json({ recettes: [] });

  const toutes = await bibliotheque();
  const voulus = new Set(slugs);
  // Le prix de l'enseigne choisie, comme partout ailleurs : les favoris affichaient le
  // prix national, différent de celui du même plat sur le menu.
  const magasin = await magasinParId((await cookies()).get("miam_magasin")?.value ?? "");
  const coef = magasin?.coef_prix ?? 1;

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
        cout_portion: coutPortion(r, coef),
        image_url: r.image_url,
      })),
  });
}
