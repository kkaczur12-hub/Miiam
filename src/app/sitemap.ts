import type { MetadataRoute } from "next";
import { bibliotheque } from "@/lib/requetes";
import { adresseSite } from "@/lib/site";

/**
 * L'accueil, plus les 520 fiches recette.
 *
 * Les fiches sont la seule surface indexable qui a du sens : ce sont de vraies
 * pages de contenu, avec une photo, des macros et des ingrédients. C'est aussi
 * le seul canal d'acquisition gratuit du produit à côté de TikTok.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = adresseSite();

  let recettes: { slug: string }[] = [];
  try {
    recettes = await bibliotheque();
  } catch {
    // Un sitemap incomplet vaut mieux qu'un déploiement bloqué par la base.
  }

  return [
    { url: site, changeFrequency: "weekly", priority: 1 },
    { url: `${site}/concours`, changeFrequency: "weekly", priority: 0.8 },
    ...recettes.map((r) => ({
      url: `${site}/recette/${r.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
