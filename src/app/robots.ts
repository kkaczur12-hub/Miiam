import type { MetadataRoute } from "next";
import { adresseSite } from "@/lib/site";

/**
 * Le produit est un tunnel : seule la page d'accueil a un intérêt à être indexée.
 * Le menu, la liste et le déverrouillage dépendent du navigateur de la personne —
 * les indexer ne donnerait que des pages vides dans les résultats de recherche.
 */
export default function robots(): MetadataRoute.Robots {
  const site = adresseSite();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/menu", "/courses", "/debloquer", "/generation", "/compte", "/preferences", "/q/"],
      },
    ],
    sitemap: `${site}/sitemap.xml`,
  };
}
