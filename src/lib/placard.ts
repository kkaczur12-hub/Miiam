"use client";

import type { LigneCourses, Rayon } from "./types";

/**
 * Le placard : ce qui reste d'une semaine sur l'autre.
 *
 * C'est le plus gros levier d'économie du produit, et il vient d'un défaut
 * arithmétique qu'on ne peut pas supprimer : on achète des paquets entiers.
 * Une recette demande 160 g de riz, le magasin vend des sacs d'un kilo. La
 * première semaine on paie le sac ; sans mémoire, on le repaie la deuxième.
 *
 * C'est exactement ce qui rend une semaine solo si chère — on a mesuré 58 €
 * de plancher pour une personne contre 37 € par personne à quatre, et l'écart
 * est presque entièrement de l'arrondi au conditionnement.
 *
 * Le placard corrige ça : on retient ce qui reste après avoir cuisiné, et on le
 * déduit des courses suivantes. Sur la deuxième semaine et les suivantes, la
 * note baisse de 10 à 20 %.
 *
 * **Ce qui s'y range, et ce qui n'y entre jamais.** Un sac de riz entamé se
 * garde ; une botte de persil, non. On ne reporte donc que les rayons dont les
 * produits traversent réellement la semaine — épicerie, boissons, surgelés.
 * Reporter du poisson frais ferait économiser trois euros et perdre un client.
 */

const CLE = "miam.placard";

/** Les rayons dont le contenu traverse la semaine sans s'abîmer. */
const RAYONS_QUI_SE_GARDENT: Rayon[] = [
  "epicerie_salee",
  "epicerie_sucree",
  "boissons",
  "surgeles",
];

export function seConserve(rayon: Rayon): boolean {
  return RAYONS_QUI_SE_GARDENT.includes(rayon);
}

/** Le stock, en grammes par slug d'ingrédient. */
export type Placard = Record<string, number>;

export function lirePlacard(): Placard {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(CLE) ?? "{}");
  } catch {
    return {};
  }
}

export function ecrirePlacard(p: Placard) {
  if (typeof window === "undefined") return;
  // On ne garde pas les miettes : sous 5 g, ce n'est plus du stock, c'est du bruit
  // qui ferait afficher « il te reste 2 g de farine ».
  const propre = Object.fromEntries(Object.entries(p).filter(([, g]) => g >= 5));
  window.localStorage.setItem(CLE, JSON.stringify(propre));
}

export function viderPlacard() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(CLE);
}

/**
 * Ce qu'il reste après avoir cuisiné la semaine.
 *
 * Chaque ligne de courses porte la quantité **achetée** (arrondie au paquet) ;
 * la quantité **utilisée** est celle dont les recettes avaient besoin. La
 * différence part au placard, si le produit s'y garde.
 *
 * On n'ajoute au stock que les lignes réellement achetées : une ligne cochée
 * « j'ai déjà » ne doit pas venir gonfler le placard d'un produit qu'on n'a pas
 * acheté — et une ligne déjà couverte par le stock ne doit pas le compter deux fois.
 */
export function restesApresCourses(
  lignes: LigneCourses[],
  utilise: Record<string, number>,
  stockUtilise: Record<string, number>
): Placard {
  const placard = lirePlacard();

  for (const l of lignes) {
    if (!seConserve(l.rayon)) continue;

    const besoin = utilise[l.ingredient_id] ?? 0;
    const prisAuPlacard = stockUtilise[l.ingredient_id] ?? 0;

    // stock restant = stock d'avant − ce qu'on y a pris + ce qu'on a acheté − ce qu'on a consommé
    const avant = placard[l.ingredient_id] ?? 0;
    const apres = avant - prisAuPlacard + l.quantite_g - Math.max(0, besoin - prisAuPlacard);

    placard[l.ingredient_id] = Math.max(0, Math.round(apres));
  }

  return placard;
}

/** Enregistre les restes et rend le placard mis à jour. */
export function rangerLesCourses(
  lignes: LigneCourses[],
  utilise: Record<string, number>,
  stockUtilise: Record<string, number>
): Placard {
  const p = restesApresCourses(lignes, utilise, stockUtilise);
  ecrirePlacard(p);
  return p;
}
