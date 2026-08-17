import type { RecetteAvecIngredients } from "./courses";
import type { Reponses } from "./types";

/**
 * Les plats ordinaires, et qui a le droit de les voir.
 *
 * Le registre existe parce que la cible le cuisine : steak haché et pâtes au
 * ketchup, jambon-purée, spaghetti au beurre. Ce sont aussi les moins chers de la
 * bibliothèque — 1,44 € la portion contre 2,30 € ailleurs. Les écarter par bon goût
 * reviendrait à écarter les gens pour qui le produit est fait.
 *
 * Mais quelqu'un qui a répondu « manger mieux » et qui reçoit des pâtes au ketchup
 * n'a pas obtenu ce qu'il a demandé. La règle retenue : un plat du registre
 * ordinaire **qui ne contient aucun légume** ne sort que pour « petit budget » et
 * pour le raccourci « étudiant ». Ceux qui en contiennent — steak haché, purée et
 * haricots verts — restent proposés à tout le monde, parce qu'ils sont défendables.
 */

/**
 * Ce qui compte comme légume dans une assiette.
 *
 * La liste est explicite plutôt que déduite du rayon, et c'est délibéré. Le rayon
 * `fruits_legumes` contient l'ail, l'échalote, le persil et la banane ; le rayon
 * `surgeles` contient les frites et le colin. Compter l'un ou l'autre ferait passer
 * « pâtes à l'ail » pour un plat de légumes.
 *
 * Sont volontairement exclus :
 *  - les aromates (oignon, ail, échalote, gingembre, herbes) — un assaisonnement ;
 *  - la pomme de terre et les frites — un féculent, et précisément la garniture des
 *    plats que cette règle vise ;
 *  - les fruits, qui ne rachètent pas un dîner ;
 *  - les légumineuses, comptées comme protéine et non comme légume.
 */
const LEGUMES: ReadonlySet<string> = new Set([
  "carotte",
  "courgette",
  "aubergine",
  "tomate",
  "tomate-cerise",
  "poivron-rouge",
  "poivron-vert",
  "concombre",
  "poireau",
  "brocoli",
  "chou-fleur",
  "chou-blanc",
  "endive",
  "epinard-frais",
  "salade-verte",
  "mache",
  "champignon-de-paris",
  "haricot-vert-frais",
  "celeri-branche",
  "navet",
  "betterave-cuite",
  "radis",
  "courge-butternut",
  "petits-pois-surgeles",
  "epinards-surgeles",
  "brocoli-surgele",
  "haricots-verts-surgeles",
  "poelee-de-legumes-surgelee",
  "melange-wok-surgele",
  "ratatouille-surgelee",
  "mais-en-conserve",
  "tomates-concassees",
  "coulis-de-tomate",
  "sauce-tomate-cuisinee",
  "champignons-en-conserve",
]);

/**
 * Le seuil : 50 g de légume par portion.
 *
 * Il sert à distinguer un légume d'un assaisonnement. Une cuillère de concentré de
 * tomate dans une sauce ne fait pas de la ratatouille ; 50 g, soit une petite
 * portion de conserve, est le premier montant qu'on voit dans l'assiette.
 */
const SEUIL_LEGUME_G = 50;

export function legumeParPortion(rec: RecetteAvecIngredients): number {
  const total = rec.ingredients
    .filter((i) => LEGUMES.has(i.ingredient.slug))
    .reduce((s, i) => s + i.quantite_g, 0);
  return total / Math.max(1, rec.portions_base);
}

/** Les deux profils pour qui le prix passe avant la composition de l'assiette. */
export function profilServe(r: Reponses): boolean {
  return r.etudiant === true || r.objectif === "petit_budget";
}

/**
 * Faut-il écarter ce plat pour ce profil ?
 *
 * Ne concerne que les recettes marquées `ordinaire` — une quarantaine. On ne déduit
 * surtout pas la règle du contenu seul : mesuré sur la bibliothèque, 160 des 400
 * dîners existants contiennent moins de 80 g de légume par portion (un dos de
 * cabillaud pané, des boulettes au cumin). Un filtre déduit aurait amputé de 40 %
 * la bibliothèque de tout le monde pour régler le cas d'un seul lot.
 */
export function reserveAuxPetitsBudgets(rec: RecetteAvecIngredients): boolean {
  return rec.ordinaire === true && legumeParPortion(rec) < SEUIL_LEGUME_G;
}
