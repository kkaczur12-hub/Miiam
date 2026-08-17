/**
 * L'adresse publique du site.
 *
 * **Aucun domaine n'est écrit en dur, et c'est délibéré.** Le repli valait
 * `https://miiam.fr`, un domaine que le projet ne possède pas : le sitemap, les URL
 * canoniques et le `robots.txt` désignaient donc le site de quelqu'un d'autre chaque fois
 * que la variable d'environnement manquait. Pour du référencement, c'est pire qu'une
 * absence de canonique — on déclare qu'une autre adresse est la version de référence de
 * nos propres pages.
 *
 * L'ordre de résolution va donc du plus sûr au plus approximatif, sans jamais inventer :
 *
 *  1. `NEXT_PUBLIC_SITE_URL` — le domaine définitif, une fois qu'il existe ;
 *  2. `VERCEL_PROJECT_PRODUCTION_URL` — l'adresse de production que l'hébergeur connaît,
 *     qu'il s'agisse du domaine sur mesure ou du `.vercel.app` ;
 *  3. `http://localhost:3000` en développement.
 */
export function adresseSite(): string {
  const declaree = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (declaree) return declaree.replace(/\/+$/, "");

  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/+$/, "")}`;

  return "http://localhost:3000";
}
