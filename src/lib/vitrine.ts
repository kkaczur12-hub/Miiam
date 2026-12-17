import { coutPortion, type RecetteAvecIngredients } from "./courses";
import { planifier } from "./planifier";
import { REPONSES_DEFAUT, type Magasin } from "./types";

/**
 * La semaine d'exemple de la vitrine : celle du hero de l'accueil et de la page du
 * concours. Une seule fonction pour les deux, pour qu'elles annoncent le même chiffre.
 */
type Plan = ReturnType<typeof planifier>;

let CACHE: {
  lundi: string;
  catalogue: RecetteAvecIngredients[];
  enseignes: Magasin[];
  valeur: { exemple: Plan | null; magasin: Magasin | undefined };
} | null = null;

/** Le lundi de la semaine en cours : la graine du menu d'exemple. */
function lundiCourant(): string {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function semaineVitrine(
  biblio: RecetteAvecIngredients[],
  listeMagasins: Magasin[]
): { exemple: Plan | null; magasin: Magasin | undefined } {
  // Le chiffre du hero est CALCULÉ, pas écrit à la main.
  //
  // C'est le prix réel d'une semaine complète pour une personne, dans l'enseigne la
  // moins chère : on compose vraiment le menu, on monte la vraie liste de courses avec
  // ses paquets entiers, et on affiche ce qu'elle coûte. Un chiffre d'accroche saisi en
  // dur vieillirait au premier changement de prix, et surtout il serait démenti par le
  // premier menu généré — c'est-à-dire trente secondes plus tard, sur la seule promesse
  // que ce produit vend.
  if (!biblio.length || !listeMagasins.length) return { exemple: null, magasin: undefined };
  const lundi = lundiCourant();
  if (CACHE?.lundi === lundi && CACHE.catalogue === biblio && CACHE.enseignes === listeMagasins) return CACHE.valeur;

  const moinsChere = [...listeMagasins].sort((a, b) => a.coef_prix - b.coef_prix)[0];
  const coef = moinsChere?.coef_prix ?? 1;
  const catalogue = biblio.map((r) => ({ ...r, cout_portion: coutPortion(r, coef) }));
  // On cherche la semaine la moins chère, on ne prend pas la première venue.
  //
  // Le budget demandé était 200 € : le moteur n'avait donc **aucune raison
  // d'économiser** et rendait son optimum libre, autour de 50 €. L'accroche annonçait
  // ainsi vingt pour cent de plus que ce que le produit sait faire — la seule promesse
  // qu'il vend, sous-vendue par le réglage de sa propre vitrine.
  //
  // On balaie plusieurs paliers et on garde le panier le plus bas. Le balayage n'est
  // pas de la coquetterie : la recherche n'est pas monotone. Mesuré sur cette
  // bibliothèque, demander 25 € rend un panier à 42,70 € là où demander 30 € le rend à
  // 39,04 € — parce qu'une contrainte intenable fait renoncer le moteur à des paliers
  // intermédiaires qu'il aurait acceptés. Un seul budget écrit en dur tomberait juste
  // aujourd'hui et faux au prochain lot de recettes.
  //
  // Le chiffre obtenu reste une semaine réelle : quinze repas, la vraie liste avec ses
  // paquets entiers, et le plancher calorique de `planifier` toujours en vigueur. Rien
  // n'est arrondi vers le bas, rien n'est promis qu'un visiteur ne puisse obtenir en
  // posant son curseur au minimum.
  //
  // Le résultat est gardé en mémoire pour la semaine : la bibliothèque est figée dans
  // le déploiement, donc cinq menus recomposés à chaque visite donnaient cinq fois le
  // même chiffre — environ 200 ms de calcul par affichage de la seule page que voit
  // un pic de trafic TikTok.
  let exemple: Plan | null = null;
  for (const budget of [30, 35, 40, 45, 50]) {
    const essai = planifier(
      catalogue,
      { ...REPONSES_DEFAUT, magasin: moinsChere?.id ?? "", foyer: 1, objectif: "petit_budget", budget },
      lundi,
      coef
    );
    if (!exemple || essai.courses.resteAAcheter < exemple.courses.resteAAcheter) exemple = essai;
  }
  const valeur = { exemple, magasin: moinsChere };
  CACHE = { lundi, catalogue: biblio, enseignes: listeMagasins, valeur };
  return valeur;
}
