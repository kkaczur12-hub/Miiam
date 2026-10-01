import { construireListe, type Liste, type RecetteAvecIngredients, type RepasPourCourses, type Stock } from "./courses";
import { construireMenu, type ResultatMenu } from "./moteur";
import { kcalCible, partJournee } from "./nutrition";
import { NB_JOURS, type LigneCourses, type Reponses } from "./types";

/**
 * Le budget, pour de vrai.
 *
 * Le curseur de l'écran 3 promet un montant par semaine et par personne. Jusqu'ici
 * ce chiffre ne faisait que peser un peu dans le score, et le menu pouvait sortir au
 * double du budget demandé sans que personne ne le signale. C'est le pire défaut
 * possible pour un produit dont toute la promesse est le prix.
 *
 * On procède donc en deux temps :
 *
 *  1. On construit le menu, on monte la vraie liste de courses — celle avec les
 *     paquets entiers, parce que c'est ce qu'on paie en caisse — et on compare au
 *     budget. Tant qu'on dépasse, on relance en mettant plus de poids sur le prix.
 *
 *  2. Si même à pression maximale on ne rentre pas, **on le dit**. On ne fabrique
 *     pas un chiffre flatteur, et on n'affiche pas non plus le budget demandé comme
 *     s'il était tenu : on explique ce qu'il faudrait changer pour y arriver.
 *
 * Le plancher n'est pas une opinion, c'est une conséquence arithmétique : à une
 * personne, une barquette de 400 g de viande sert un repas et demi, le reste part
 * dans les autres repas ou au congélateur. Plus le foyer est grand, plus le coût
 * par personne baisse — c'est exactement ce que le produit doit expliquer plutôt
 * que le cacher derrière un curseur qui descend à 30 €.
 */

/** Les paliers de pression essayés, du plus gourmand au plus économe. */
const PALIERS = [0, 0.25, 0.5, 0.75, 1];

export interface Plan {
  resultat: ResultatMenu<RecetteAvecIngredients>;
  courses: Liste;
  /**
   * Ce qu'aurait donné la semaine habituelle, renseigné uniquement en mode `moinsCher`.
   * Le mode fin de mois doit annoncer un écart (« 21 € de moins que ta semaine
   * habituelle ») : la référence sort de la même boucle, plutôt que d'une seconde
   * planification qui referait cinq fois le même travail.
   */
  habituel?: {
    resultat: ResultatMenu<RecetteAvecIngredients>;
    courses: Plan["courses"];
  };
  budget: {
    /** Ce que la personne a demandé, pour tout le foyer. */
    cible: number;
    /** Ce que coûtera vraiment le passage en caisse. */
    reel: number;
    /** Vrai si on tient la promesse. */
    tenu: boolean;
    /** Le moins cher qu'on sache faire pour ce profil, tous leviers activés. */
    plancher: number;
    /** Message honnête à afficher quand on ne tient pas. */
    message?: string;
  };
}

export interface OptionsPlan {
  /**
   * Mode « fin de mois » : on parcourt tous les paliers sans s'arrêter au premier qui
   * tient le budget, et on garde le panier le moins cher — c'est-à-dire exactement le
   * `plancher` que la boucle calcule déjà. Le budget enregistré n'est pas modifié :
   * on ne touche pas aux réglages de la personne, on cesse simplement de s'en contenter.
   *
   * On ne se contente pas de la pression 1. La pression pèse sur le prix **par
   * portion**, alors que la note en caisse dépend des paquets entiers et des
   * ingrédients partagés : le palier le plus dur n'est pas toujours le moins cher au
   * total. Sur treize profils, trois sortaient plus chers à pression 1 qu'au palier
   * retenu par la boucle normale — annoncer une baisse et livrer une hausse serait
   * exactement le contraire de ce que ce mode promet.
   */
  moinsCher?: boolean;
  /**
   * Ce qu'on a déjà chez soi — restes de la semaine passée et vide-frigo déclaré.
   * Il compte dans le budget, et c'est voulu : le budget porte sur ce qu'on paiera
   * en caisse, pas sur ce qu'on mangera. Un placard bien garni doit donc permettre
   * une semaine plus riche à budget égal.
   */
  stock?: Stock;
  /** Facteur de portion issu de l'appétit : il change les quantités, donc la note. */
  coefPortion?: number;
}

export function planifier(
  bibliotheque: RecetteAvecIngredients[],
  reponses: Reponses,
  semaine: string,
  coefMagasin = 1,
  options: OptionsPlan = {}
): Plan {
  const cible = reponses.budget * reponses.foyer;

  type Essai = {
    resultat: ResultatMenu<RecetteAvecIngredients>;
    courses: Plan["courses"];
    kcal: number;
  };
  let meilleur: Essai | null = null;
  let retenu: Essai | null = null;
  /** Le premier palier qui tient le budget au prix de l'enseigne, pour les enseignes chères. */
  let retenuEnCaisse: Essai | null = null;
  /** Le palier le plus nourrissant, quand aucun ne tient le plancher calorique. */
  let plusNourrissant: Essai | null = null;

  // Le plancher calorique de la semaine.
  //
  // C'est le garde-fou qui empêche le moteur d'acheter de la baisse de prix en
  // rétrécissant les assiettes. Sans lui, la pression sur le prix trouvait un marché
  // parfaitement rationnel et parfaitement malhonnête : mesuré, la semaine tombait à
  // 1 819 kcal par jour pour une cible de 2 258, et on annonçait ça comme une
  // économie. Une baisse obtenue en servant moins à manger n'est pas une baisse.
  //
  // Il vit ici, sur la semaine entière, et non dans le score plat par plat. La
  // raison est mesurée elle aussi : la cible d'un dîner ressort à 903 kcal quand la
  // bibliothèque a été écrite entre 430 et 800 kcal la portion. Pénaliser chaque
  // plat « en manque » ferait courir le moteur après les rares plats les plus
  // caloriques, donc les plus chers — le prix montait de 4 € et les quarante plats
  // ordinaires disparaissaient du tirage.
  //
  // 90 % : assez pour bloquer la dérive, assez souple pour ne pas rejeter une
  // semaine honnête que l'arrondi des portions place juste sous la cible.
  // La cible porte sur les repas qu'on planifie, pas sur la journée entière : quelqu'un
  // qui ne nous demande que le dîner prend ses deux autres repas ailleurs.
  const kcalCibleSemaine =
    kcalCible(reponses.objectif, reponses.appetit) * partJournee(reponses.repas) * NB_JOURS;
  const plancherKcal = kcalCibleSemaine * 0.9;

  for (const pression of PALIERS) {
    const resultat = construireMenu(bibliotheque, reponses, semaine, [], pression, coefMagasin);
    const courses = listePour(resultat, coefMagasin, options.stock, options.coefPortion ?? 1);
    // Les calories servies suivent les portions réellement achetées : la cible est déjà
    // multipliée par l'appétit, la comparer à des portions qui ne le sont pas rejetait
    // les semaines honnêtes d'une « grosse faim » et laissait passer une « petite faim »
    // sous son plancher.
    const kcal = kcalDeLaSemaine(resultat) * (options.coefPortion ?? 1);
    const essai = { resultat, courses, kcal };

    if (!plusNourrissant || kcal > plusNourrissant.kcal) plusNourrissant = essai;

    // On garde trace du moins cher — c'est lui qui donne le plancher et c'est lui
    // qu'on affiche si le budget demandé est hors d'atteinte — mais **seulement
    // parmi les semaines qui nourrissent vraiment**.
    if (kcal < plancherKcal) continue;
    if (!meilleur || courses.resteAAcheter < meilleur.courses.resteAAcheter)
      meilleur = essai;

    // **La décision se prend sur des prix nationaux, jamais sur ceux de l'enseigne.**
    //
    // C'est le correctif du défaut le plus déroutant qu'on ait eu. La boucle comparait le
    // total dans l'enseigne choisie au budget ; elle s'arrêtait donc à un palier différent
    // selon l'enseigne, et rendait un menu différent. Résultat mesuré : passer de Lidl à
    // Aldi — l'enseigne moins chère — faisait monter la note de 39,46 € à 46,03 € et
    // basculer l'écran sur « au-dessus de ton budget ». Choisir moins cher coûtait plus
    // cher, ce qui est le contraire de ce que ce produit vend.
    //
    // Cela rendait faux, du même coup, le comparateur qui annonce « le même panier dans
    // les neuf enseignes » : ce n'était pas le même panier.
    //
    // En divisant par le coefficient, on compare toujours le même panier au même budget.
    // Le menu devient donc identique dans les neuf enseignes, et le total exactement
    // proportionnel : la moins chère est toujours la moins chère.
    //
    // Le renoncement est assumé : dans une enseigne bon marché, on ne dépense pas la marge
    // gagnée pour offrir un menu plus riche. On rend un panier moins cher que le budget, ce
    // qui est le bon sens de l'erreur. Et dans une enseigne chère, l'écran dit franchement
    // qu'on dépasse et explique quoi changer.
    const coutNational = courses.resteAAcheter / (coefMagasin || 1);
    if (!retenu && coutNational <= cible) retenu = essai;
    if (!retenuEnCaisse && courses.resteAAcheter <= cible) retenuEnCaisse = essai;

    // **Dans une enseigne chère, le panier national ne suffit pas.** Il tient le budget
    // aux prix nationaux et le dépasse en caisse : on s'arrêtait là, et l'écran annonçait
    // « au-dessus de ton budget » avec un minimum calculé sur les seuls paliers essayés.
    // Mesuré chez Franprix, seul, 65 € : 72,10 € affichés et « minimum 72 € », quand un
    // palier plus serré tenait à 56,51 €. On continue donc à descendre jusqu'à un panier
    // qui tient en caisse. Dans les enseignes moins chères que la moyenne, le panier
    // national tient toujours en caisse et rien ne change.
    if (!options.moinsCher) {
      if (retenu && retenu.courses.resteAAcheter <= cible) break;
      if (retenuEnCaisse) break;
    }
  }

  // Le panier national ne tient pas en caisse : on prend le premier qui y tient.
  if (retenu && retenu.courses.resteAAcheter > cible && retenuEnCaisse) retenu = retenuEnCaisse;

  // Si aucun palier ne nourrit — profil très contraint, bibliothèque étroite — on
  // sert la semaine la plus copieuse plutôt que la moins chère. Mieux vaut annoncer
  // un budget dépassé que servir cinq jours de sous-alimentation en silence.
  meilleur ??= plusNourrissant!;

  const plancher = meilleur.courses.resteAAcheter;
  const habituel = retenu ?? meilleur;
  const choisi = options.moinsCher ? meilleur : habituel;
  const tenu = choisi.courses.resteAAcheter <= cible;

  return {
    resultat: choisi.resultat,
    courses: choisi.courses,
    habituel: options.moinsCher ? habituel : undefined,
    budget: {
      cible: arrondi(cible),
      reel: choisi.courses.resteAAcheter,
      tenu,
      plancher: arrondi(plancher),
      message: tenu ? undefined : messageDepassement(reponses, cible, plancher),
    },
  };
}

/**
 * Les calories réellement servies sur la semaine, par personne.
 *
 * On somme les portions du menu, pas les recettes distinctes : un déjeuner repris de
 * la veille nourrit autant que le dîner dont il vient, et l'oublier ferait rejeter
 * comme insuffisantes des semaines qui ne le sont pas.
 */
function kcalDeLaSemaine(resultat: ResultatMenu<RecetteAvecIngredients>): number {
  let total = 0;
  for (const jour of resultat.menu.jours)
    for (const repas of jour.repas)
      total += resultat.recettes.get(repas.recipe_id)?.kcal_portion ?? 0;
  return total;
}

/**
 * Le plancher réaliste pour un profil, sans construire le menu qu'on affichera.
 * Sert au curseur de l'écran 3 : plutôt que de laisser choisir 30 € quand le
 * minimum est à 62 €, on borne le curseur et on explique pourquoi.
 */
export function plancherBudget(
  bibliotheque: RecetteAvecIngredients[],
  reponses: Reponses,
  semaine: string,
  coefMagasin = 1
): number {
  const plan = planifier(bibliotheque, reponses, semaine, coefMagasin, { moinsCher: true });
  // Par personne, arrondi aux 5 € supérieurs : le curseur avance par pas de 5.
  return Math.ceil(plan.courses.resteAAcheter / reponses.foyer / 5) * 5;
}

function listePour(
  resultat: ResultatMenu<RecetteAvecIngredients>,
  coefMagasin: number,
  stock?: Stock,
  coefPortion = 1
): Liste {
  const pourCourses: RepasPourCourses[] = [];
  for (const j of resultat.menu.jours)
    for (const p of j.repas) {
      // Un déjeuner repris de la veille n'achète rien : le dîner doublé l'a payé.
      if (p.origine !== "cuisine") continue;
      const rec = resultat.recettes.get(p.recipe_id);
      if (rec) pourCourses.push({ recette: rec, portions: p.portions * coefPortion });
    }
  return construireListe(pourCourses, coefMagasin, stock);
}

/**
 * Le message affiché quand le budget n'est pas tenable. Il doit dire trois choses :
 * combien ça coûte vraiment, pourquoi, et quoi faire. Pas d'excuse, pas de jargon.
 */
function messageDepassement(r: Reponses, cible: number, plancher: number): string {
  // Arrondi comme le total : « revient à 42 € — soit 43 € par personne » pour une
  // personne seule se lisait comme une erreur de calcul.
  const parPersonne = Math.round(plancher / r.foyer);
  const nbRepas = r.repas.length;

  const pistes: string[] = [];
  if (r.foyer === 1)
    pistes.push("cuisiner pour deux fait tomber le prix par personne d'environ un tiers, parce qu'on achète les mêmes paquets");
  if (nbRepas === 3)
    pistes.push("retirer le petit-déjeuner enlève à peu près un quart de la note");
  if (r.regime.length > 0)
    pistes.push("ton régime écarte une partie des recettes les moins chères");

  const base = `Ton budget est à ${Math.round(cible)} € pour la semaine, et le menu le moins cher qu'on sache composer pour ton profil revient à ${Math.round(plancher)} € — soit ${parPersonne} € par personne.`;

  return pistes.length
    ? `${base} Pour descendre : ${pistes.join(" ; ")}.`
    : `${base} On a pris les recettes les moins chères de la bibliothèque.`;
}

function arrondi(n: number) {
  return Math.round(n * 100) / 100;
}
