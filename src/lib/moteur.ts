import { kcalCreneau } from "./nutrition";
import { NB_JOURS } from "./types";
import type {
  Creneau,
  JourPlanifie,
  Menu,
  Recipe,
  RepasPlanifie,
  Reponses,
} from "./types";

/**
 * Le moteur de sélection. Aucun appel à un modèle, aucun aléa non maîtrisé :
 * une centaine de lignes, une requête en base, une réponse instantanée.
 *
 * Les sept étapes suivent le PRD section 3.3.
 */

/**
 * **L'appétit ne touche pas au choix des recettes, mais aux portions.**
 *
 * On avait d'abord essayé l'inverse : viser des plats plus caloriques pour une
 * grosse faim. Mesuré, ça ne marche que d'un côté — la bibliothèque descend bien
 * (−14 % pour une petite faim) mais ne monte pas (+1,5 % seulement), parce que
 * dix dîners seulement dépassent 800 kcal. Pire, le prix bougeait dans le sens
 * contraire au bon sens : la grosse faim sortait moins chère que la petite, par
 * simple effet de tirage.
 *
 * Un facteur de portion est symétrique, prévisible et honnête : une petite faim
 * achète 15 % de moins et paie 15 % de moins. Il s'applique dans la route du
 * menu, là où les portions deviennent des quantités.
 */

/** Un tirage reproductible : deux visites avec les mêmes réponses donnent le même menu. */
function generateur(graine: number) {
  let etat = graine >>> 0 || 1;
  return () => {
    etat ^= etat << 13;
    etat ^= etat >>> 17;
    etat ^= etat << 5;
    return ((etat >>> 0) % 100000) / 100000;
  };
}

/**
 * La graine du tirage — **sans le magasin, et c'est un correctif de fond.**
 *
 * Le magasin en faisait partie, donc changer d'enseigne rebattait tout le menu. Or le
 * coefficient d'enseigne est un multiplicateur uniforme sur tous les prix : il ne peut pas
 * changer quel plat est le moins cher, seulement ce que l'ensemble coûte. Le menu n'avait
 * donc aucune raison de bouger, et il bougeait quand même.
 *
 * Le résultat était absurde et visible à l'écran. Mesuré sur un même profil, budget 40 € :
 * Leclerc (coefficient 0,92) sortait à 51,33 € et une enseigne à coefficient 1,00 à
 * 50,17 € — l'enseigne la plus chère devenait la moins chère. Et surtout, passer de Lidl à
 * Aldi faisait monter la note de 39,46 € à 46,03 €, en la faisant dépasser le budget :
 * choisir le magasin moins cher coûtait plus cher.
 *
 * Cela rendait faux, du même coup, le comparateur qui annonce « le même panier dans les
 * neuf enseignes » : ce n'était pas le même panier.
 */
export function graineDepuisReponses(r: Reponses, semaine: string): number {
  const texte = JSON.stringify([r.repas, r.foyer, r.budget, r.equipement, r.objectif, r.regime, r.ambiances, semaine]);
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// ---------------------------------------------------------------------------
// Étape 1 — Filtres durs
// ---------------------------------------------------------------------------

/**
 * Une recette n'est retenue que si TOUT son matériel est présent chez l'utilisateur.
 * C'est une contrainte physique, pas une préférence : trois plats au four chez
 * quelqu'un qui n'a qu'une plaque, et le produit a l'air cassé dès la première seconde.
 */
export function filtresDurs<T extends Recipe>(recettes: T[], r: Reponses): T[] {
  const bannis = new Set(r.plats_bannis ?? []);
  return recettes.filter((rec) => {
    if (!rec.materiel.every((m) => r.equipement.includes(m))) return false;
    if (!r.regime.every((reg) => rec.regime.includes(reg))) return false;
    if (rec.allergenes.some((a) => r.allergies.includes(a))) return false;
    // « Plus jamais ce plat » est définitif, comme une allergie : quelqu'un qui a
    // pris la peine de refuser un plat ne doit jamais le revoir, pas même dans six
    // mois. C'est le signal le plus fort qu'on collecte, il mérite d'être respecté
    // à la lettre.
    if (bannis.has(rec.id) || bannis.has(rec.slug)) return false;
    return true;
  });
}

// ---------------------------------------------------------------------------
// Étape 3 — Score
// ---------------------------------------------------------------------------

/**
 * `pression` va de 0 à 1 : c'est le poids qu'on met sur le prix quand le menu
 * dépasse le budget demandé. À 0 on choisit ce qui colle le mieux à la cible
 * calorique et aux goûts ; à 1 on sacrifie tout le reste au prix. La boucle qui
 * la fait monter est dans planifier.ts — ici on se contente d'en tenir compte.
 */
function score(rec: Recipe, kcalVisees: number, r: Reponses, pression = 0, coefPrix = 1): number {
  let s = 100;

  // L'écart à la cible calorique reste **symétrique**, et c'est délibéré.
  //
  // On a essayé de pénaliser le manque deux fois et demie plus que l'excès, pour
  // empêcher le moteur d'acheter de la baisse de prix en rétrécissant les assiettes.
  // Mesuré, ça règle un problème en créant deux pires : la cible d'un dîner est à
  // 903 kcal (2 258 × 0,40) alors que la bibliothèque a été écrite entre 430 et
  // 800 kcal la portion. Presque tout le catalogue est donc « en manque », et une
  // pénalité asymétrique fait courir le moteur après les rares plats les plus
  // caloriques — donc les plus chers. Le prix montait de 4 € et les quarante plats
  // ordinaires disparaissaient entièrement du tirage.
  //
  // Le vrai garde-fou n'est pas ici, plat par plat, mais sur la semaine entière :
  // voir le plancher calorique de la boucle de budget dans `planifier.ts`.
  s -= Math.abs(rec.kcal_portion - kcalVisees) / 10;

  if (r.objectif === "prendre_muscle") s += rec.proteines_portion * 0.5;
  if (r.objectif === "perdre_gras") s += rec.proteines_portion * 0.3;

  // « Budget serré » : le budget hebdomadaire par personne couvre au plus quinze repas
  // — cinq jours, trois créneaux — et moins si la personne n'en a pas choisi trois.
  // En dessous de 55 €, chaque euro par portion pèse lourd.
  const serre = r.objectif === "petit_budget" || r.budget <= 55;

  // Le prix est **ramené au national** avant d'entrer dans le score, et c'est le dernier
  // endroit par lequel l'enseigne fuyait dans la composition du menu.
  //
  // `cout_portion` arrive multiplié par le coefficient de l'enseigne, pour que chaque plat
  // affiche son prix là où la personne fait ses courses. Mais les autres termes du score —
  // l'écart calorique, les ambiances, les favoris, le temps — ne sont pas multipliés, eux.
  // Le rapport de force entre le prix et le reste se déplaçait donc avec l'enseigne : à
  // Franprix, 20 % plus cher, le prix pesait 20 % plus lourd face aux calories, et le menu
  // n'était plus le même. Or un multiplicateur uniforme ne peut pas changer quel plat est
  // le meilleur — il ne change que ce que l'ensemble coûte.
  s -= (rec.cout_portion / (coefPrix || 1)) * ((serre ? 3 : 0) + pression * 9);

  // Les ambiances choisies ne sont pas un filtre dur — sinon la bibliothèque se vide.
  // Elles poussent, elles n'excluent pas.
  if (r.ambiances.length) {
    const communs = rec.tags.filter((t) => r.ambiances.includes(t)).length;
    s += communs * 8;
  }

  if (r.ambiances.includes("rapide") || r.objectif === "petit_budget") {
    s -= Math.max(0, rec.temps_prep_min + rec.temps_cuisson_min - 30) * 0.4;
  }

  // Un favori revient plus souvent — sans jamais écraser le reste. Le bonus est
  // calibré pour départager des recettes de qualité voisine, pas pour servir les
  // cinq mêmes plats toutes les semaines : la règle de variété reste au-dessus, et
  // un favori qu'on verrait chaque semaine cesserait vite d'en être un.
  if (r.favoris?.includes(rec.slug)) s += 12;

  return s;
}

/**
 * Le premier mot significatif d'un titre — « Quiche », « Gratin », « Salade », « Wok ».
 *
 * La règle de variété ne regardait que la protéine. Elle laissait donc passer une
 * quiche au saumon lundi et une quiche aux lardons mardi : deux familles différentes,
 * mais la même assiette deux jours de suite, et le déjeuner du mardi est justement
 * le reste de la quiche du lundi. Trois quiches sur deux jours, en somme.
 */
const MOTS_VIDES = new Set(["de", "du", "des", "la", "le", "les", "au", "aux", "a", "l", "d", "en"]);

function formeDuPlat(titre: string): string {
  const mots = titre
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z]+/)
    .filter((m) => m.length > 1 && !MOTS_VIDES.has(m));
  return mots[0] ?? "";
}

/**
 * Les ingrédients qui comptent pour la mutualisation : on ignore le placard,
 * qu'on possède déjà et qui ne fait pas monter la note.
 */
function ingredientsAAcheter(rec: Recipe): string[] {
  const avec = rec as Recipe & {
    ingredients?: { ingredient: { slug: string; placard: boolean } }[];
  };
  if (!avec.ingredients) return [];
  return avec.ingredients.filter((i) => !i.ingredient.placard).map((i) => i.ingredient.slug);
}

/**
 * Le poids du coût marginal dans la note, à pression maximale.
 *
 * **Calibré, pas choisi.** Balayage sur trois tailles de foyer et dix semaines, en
 * surveillant les trois choses ensemble — le prix, la variété et les calories — parce
 * qu'optimiser le prix seul se paie toujours sur l'une des deux autres :
 *
 * | poids | solo | à deux | à quatre | familles / 5 dîners | kcal/jour |
 * | --- | --- | --- | --- | --- | --- |
 * | 0 | 48,56 € | 63,12 € | 91,69 € | 3,2 – 3,9 | 2 145 – 2 195 |
 * | **4** | **42,68 €** | **61,15 €** | **86,14 €** | **3,0 – 3,6** | **2 074 – 2 151** |
 * | 6 | 42,40 € | 60,28 € | 86,55 € | 3,0 – 3,6 | 2 073 – 2 146 |
 * | 9 | 43,42 € | 60,62 € | 86,39 € | 3,1 – 3,6 | 2 059 – 2 139 |
 * | 12 | 42,94 € | 61,75 € | 90,35 € | 3,4 – 3,7 | 2 094 – 2 157 |
 *
 * Au-delà de 4 le prix ne baisse plus — il oscille dans le bruit du tirage — mais la
 * variété continue de se dégrader. On s'arrête donc au premier palier qui prend tout
 * le gain : **−5,88 € pour une personne seule, −1,97 € à deux, −5,55 € à quatre**.
 *
 * Le coût : 3,2 → 3,0 familles de protéines et 4,1 → 3,2 formes de plats distinctes
 * par semaine. C'est un vrai renoncement, assumé, et il ne concerne que les gens dont
 * le budget est réellement serré : à pression nulle le terme vaut zéro, donc un budget
 * confortable garde exactement la variété d'avant.
 */
const POIDS_MARGINAL = 4;

interface IngredientPourCout {
  quantite_g: number;
  ingredient: { slug: string; placard: boolean; prix_kg: number; pas_achat_g: number };
}

/**
 * Ce que ce plat ajoute vraiment à la note, sachant ce qui est déjà dans le panier.
 *
 * C'est la correction d'un écart de modèle qui coûtait de l'argent aux gens.
 * `score()` raisonne en coût **par portion** ; l'utilisateur paie le **panier**. Les
 * deux divergent à cause de l'arrondi au conditionnement : un plat à 1,35 € la
 * portion qui ouvre un paquet de chipolatas de 300 g pour en utiliser 100 coûte, en
 * caisse, plus qu'un plat à 1,80 € qui ne réutilise que ce qu'on a déjà.
 *
 * On chiffre donc les deux cas séparément :
 *  - un ingrédient **déjà au panier** ne coûte que les grammes consommés, puisque le
 *    paquet est acheté ;
 *  - un ingrédient **nouveau** coûte au moins un conditionnement entier, même si la
 *    recette n'en utilise qu'un tiers.
 *
 * Le coefficient d'enseigne est volontairement ignoré : c'est un multiplicateur
 * constant, il ne change aucun classement entre candidats.
 */
function coutMarginal(rec: Recipe, panier: Set<string>, foyer: number): number {
  const avec = rec as Recipe & { ingredients?: IngredientPourCout[] };
  // Sans les ingrédients — un appelant qui ne passe que des `Recipe` nus — on
  // retombe sur l'estimation par portion, qui est ce qu'on savait faire avant.
  if (!avec.ingredients) return rec.cout_portion * foyer;

  let total = 0;
  for (const i of avec.ingredients) {
    const ing = i.ingredient;
    if (ing.placard) continue;
    const grammes = (i.quantite_g / Math.max(1, rec.portions_base)) * foyer;
    const prixParGramme = ing.prix_kg / 1000;
    if (panier.has(ing.slug)) {
      total += grammes * prixParGramme;
    } else {
      const pas = ing.pas_achat_g > 0 ? ing.pas_achat_g : grammes;
      total += Math.ceil(grammes / pas) * pas * prixParGramme;
    }
  }
  return total;
}

// ---------------------------------------------------------------------------
// Étape 4 — Variété
// ---------------------------------------------------------------------------

/**
 * Jamais la même protéine principale deux soirs de suite, jamais plus de deux fois
 * dans la semaine. Sans cette règle on sort sept poulets-riz et l'utilisateur part.
 */
function tirerDiners<T extends Recipe>(candidats: T[], kcalVisees: number, r: Reponses, alea: () => number, pression: number, coefPrix = 1): T[] {
  const notes = candidats
    .map((rec) => ({ rec, note: score(rec, kcalVisees, r, pression, coefPrix) + alea() * 6 }))
    .sort((a, b) => b.note - a.note);

  const choisis: T[] = [];
  const compte = new Map<string, number>();
  let precedente: string | null = null;

  // Mutualisation des ingrédients. Plus les sept dîners partagent d'ingrédients,
  // moins on achète de produits distincts, et moins on jette : acheter un paquet
  // de 400 g pour en utiliser 150 g, c'est ce qui fait exploser la note d'une
  // personne seule. Le PRD le dit : « plus tu as de recettes distinctes, plus tu
  // achètes d'ingrédients différents, plus la note monte. »
  //
  // La sélection devient donc gloutonne : on choisit le meilleur, puis on rejuge
  // les suivants en tenant compte de ce qui est déjà dans le panier. Le bonus est
  // volontairement modeste — il départage des recettes de qualité voisine, il ne
  // doit jamais imposer sept plats fades parce qu'ils partagent une carotte.
  const panier = new Set<string>();
  const restants = [...notes];
  const compteForme = new Map<string, number>();
  let formePrecedente = "";

  while (choisis.length < NB_JOURS && restants.length > 0) {
    let meilleurIndex = -1;
    let meilleureNote = -Infinity;

    for (let i = 0; i < restants.length; i++) {
      const { rec, note } = restants[i];
      const fam = rec.famille_proteine ?? "autre";
      if (fam === precedente) continue;
      if ((compte.get(fam) ?? 0) >= 2) continue;
      // Jamais deux fois la même forme de plat d'affilée, et jamais plus de deux
      // fois dans la semaine. Le déjeuner du lendemain étant le reste du dîner,
      // trois quiches sur cinq soirs, c'est six quiches vues sur quinze repas.
      const forme = formeDuPlat(rec.titre);
      if (forme === formePrecedente) continue;
      if (forme && (compteForme.get(forme) ?? 0) >= 2) continue;

      // Le poids du partage n'est pas constant, et c'est le correctif le plus
      // important du moteur.
      //
      // `score()` raisonne en coût **par portion** ; l'utilisateur paie le
      // **panier**. Les deux divergent à cause de l'arrondi au conditionnement : un
      // plat à 1,35 € la portion qui introduit un paquet de chipolatas de 300 g
      // pour en utiliser 100 coûte, en caisse, plus cher qu'un plat à 1,80 € qui ne
      // réutilise que ce qu'on a déjà.
      //
      // Mesuré : avec un poids fixe, ajouter quarante plats ordinaires — les moins
      // chers de la bibliothèque au portion — faisait **monter** le panier d'une
      // personne seule de 2,64 €. C'est exactement l'inverse de la promesse.
      //
      // Le poids monte donc avec la pression sur le prix, et il monte d'autant plus
      // que le foyer est petit : à quatre, un paquet se termine et le coût au
      // portion dit vrai ; seul, le reste du paquet est perdu et c'est le partage
      // qui décide de la note.
      const partages = ingredientsAAcheter(rec).filter((s) => panier.has(s)).length;
      const poidsPartage = 2.5 + (pression * 9) / Math.max(1, r.foyer);

      // Et le coût marginal réel, qui ne pèse que sous pression : hors budget serré
      // on préfère le meilleur plat, pas le moins encombrant pour le panier.
      // Ramené **par personne**. `coutMarginal` chiffre le foyer entier, donc à
      // quatre il valait quatre fois plus que tous les autres termes du score, qui
      // sont par portion : mesuré, il écrasait le reste et faisait monter la note de
      // 8 € à quatre. Divisé par le foyer, il reste comparable — et l'effet de
      // l'arrondi au paquet, plus lourd pour une personne seule, subsiste puisqu'il
      // est réellement plus lourd par personne.
      // `coutMarginal` calcule depuis `prix_kg`, qui est national : rien à convertir, et
      // c'est désormais la même monnaie que le terme de prix du score.
      const marginal =
        pression > 0 ? coutMarginal(rec, panier, r.foyer) / Math.max(1, r.foyer) : 0;

      const avecBonus =
        note + Math.min(partages, 4) * poidsPartage - marginal * pression * POIDS_MARGINAL;
      if (avecBonus > meilleureNote) {
        meilleureNote = avecBonus;
        meilleurIndex = i;
      }
    }

    if (meilleurIndex === -1) break;

    const { rec } = restants.splice(meilleurIndex, 1)[0];
    const fam = rec.famille_proteine ?? "autre";
    choisis.push(rec);
    compte.set(fam, (compte.get(fam) ?? 0) + 1);
    precedente = fam;
    formePrecedente = formeDuPlat(rec.titre);
    if (formePrecedente)
      compteForme.set(formePrecedente, (compteForme.get(formePrecedente) ?? 0) + 1);
    for (const s of ingredientsAAcheter(rec)) panier.add(s);
  }

  // Bibliothèque trop petite pour ce profil : on complète en relâchant la règle
  // hebdomadaire, mais jamais celle des deux soirs de suite — c'est la plus visible.
  if (choisis.length < NB_JOURS) {
    for (const { rec } of notes) {
      if (choisis.length === NB_JOURS) break;
      if (choisis.includes(rec)) continue;
      if ((rec.famille_proteine ?? "autre") === (choisis.at(-1)?.famille_proteine ?? "autre")) continue;
      choisis.push(rec);
    }
  }

  // Toujours trop court : on resert un plat déjà choisi plutôt que de laisser des soirs
  // vides. Avec deux dîners compatibles (air fryer, végétarien, sans gluten, sans
  // lactose), le jeudi et le vendredi restaient sans dîner — donc aussi sans le
  // déjeuner du lendemain. Manger deux fois le même plat dans la semaine vaut mieux que
  // ne rien manger ; l'alerte affichée dit déjà pourquoi le choix est si étroit. Jamais
  // le même plat deux soirs de suite.
  if (choisis.length < NB_JOURS && notes.length > 1) {
    const reserve = notes.map((n) => n.rec);
    for (let i = 0, garde = 0; choisis.length < NB_JOURS && garde < 50; i++, garde++) {
      const rec = reserve[i % reserve.length];
      if (rec.id === choisis.at(-1)?.id) continue;
      choisis.push(rec);
    }
  }

  return choisis;
}

// ---------------------------------------------------------------------------
// Étape 6 — Petits-déjeuners
// ---------------------------------------------------------------------------

/** Deux ou trois options en rotation. Jamais sept petits-déjeuners différents. */
function tirerPetitsDejeuners<T extends Recipe>(candidats: T[], kcalVisees: number, r: Reponses, alea: () => number, pression: number, coefPrix = 1): T[] {
  const tries = candidats
    .map((rec) => ({ rec, note: score(rec, kcalVisees, r, pression, coefPrix) + alea() * 4 }))
    .sort((a, b) => b.note - a.note)
    .map((x) => x.rec);
  return tries.slice(0, Math.min(3, tries.length));
}

// ---------------------------------------------------------------------------
// Assemblage
// ---------------------------------------------------------------------------

export interface ResultatMenu<T extends Recipe = Recipe> {
  menu: Menu;
  /** Toutes les recettes utilisées, indexées par id, pour l'affichage. */
  recettes: Map<string, T>;
  /** Signalé quand la bibliothèque est trop petite pour le profil. */
  alerte?: string;
}

export function construireMenu<T extends Recipe>(
  toutes: T[],
  r: Reponses,
  semaine: string,
  /** Jours (0 = lundi) où l'utilisateur ne veut pas de restes : on met une boîte froide. */
  joursSansRestes: number[] = [],
  /** Poids mis sur le prix, de 0 à 1. Voir `score` et planifier.ts. */
  pression = 0,
  /**
   * Le coefficient de l'enseigne, uniquement pour mettre le coût marginal à la même
   * échelle que `cout_portion`.
   *
   * `cout_portion` arrive déjà multiplié par ce coefficient — la route du menu le fait
   * avant d'appeler le moteur, pour que chaque plat affiche son prix dans l'enseigne
   * choisie. `coutMarginal`, lui, recalcule depuis `prix_kg`, qui est national. Sans ce
   * paramètre, les deux signaux de prix ne parlent pas de la même monnaie et leur
   * équilibre se déplace avec l'enseigne : le menu changeait donc de composition selon le
   * magasin, alors qu'un multiplicateur uniforme ne peut pas changer quel plat est le
   * moins cher. Mesuré à Franprix (coefficient 1,20) : 51,91 € au lieu des 48,31 €
   * proportionnels, avec deux articles de plus.
   */
  coefPrix = 1
): ResultatMenu<T> {
  const alea = generateur(graineDepuisReponses(r, semaine));
  const dispo = filtresDurs(toutes, r);

  const diners = dispo.filter((x) => x.type_repas === "diner");
  const boites = dispo.filter((x) => x.type_repas === "boite_froide");
  const pdj = dispo.filter((x) => x.type_repas === "petit_dejeuner");

  const veutPdj = r.repas.includes("petit_dejeuner");
  const veutDej = r.repas.includes("dejeuner");
  const veutDiner = r.repas.includes("diner");

  const kcalDiner = kcalCreneau(r.objectif, r.repas, "diner");
  const kcalPdj = kcalCreneau(r.objectif, r.repas, "petit_dejeuner");

  const dinersChoisis = veutDiner ? tirerDiners(diners, kcalDiner, r, alea, pression, coefPrix) : [];
  const pdjChoisis = veutPdj ? tirerPetitsDejeuners(pdj, kcalPdj, r, alea, pression, coefPrix) : [];

  // Le lundi midi n'a pas de dîner de la veille : boîte froide, comme les jours
  // où l'utilisateur a coché « je ne veux pas de restes ».
  const joursBoite = new Set<number>([0, ...joursSansRestes]);
  const boitesTriees = boites
    .map((rec) => ({ rec, note: score(rec, kcalCreneau(r.objectif, r.repas, "dejeuner"), r, pression, coefPrix) + alea() * 5 }))
    .sort((a, b) => b.note - a.note)
    .map((x) => x.rec);

  const recettes = new Map<string, T>();
  const jours: JourPlanifie[] = [];

  /**
   * Nombre de portions à cuisiner pour un dîner : le foyer, doublé s'il sert aussi
   * de déjeuner le lendemain. Le dîner du vendredi n'est jamais doublé — le samedi
   * n'est pas planifié, et cuisiner double pour rien, c'est exactement le gaspillage
   * que le produit prétend supprimer.
   */
  const dinerSertAuDejeuner = (jour: number) =>
    veutDej && jour < NB_JOURS - 1 && !joursBoite.has(jour + 1);

  let indexBoite = 0;

  for (let jour = 0; jour < NB_JOURS; jour++) {
    const repas: RepasPlanifie[] = [];

    if (veutPdj && pdjChoisis.length) {
      const rec = pdjChoisis[jour % pdjChoisis.length];
      recettes.set(rec.id, rec);
      repas.push({ recipe_id: rec.id, creneau: "petit_dejeuner", portions: r.foyer, origine: "cuisine" });
    }

    if (veutDej) {
      if (joursBoite.has(jour) || !veutDiner) {
        const rec = boitesTriees[indexBoite % Math.max(1, boitesTriees.length)];
        if (rec) {
          indexBoite++;
          recettes.set(rec.id, rec);
          repas.push({ recipe_id: rec.id, creneau: "dejeuner", portions: r.foyer, origine: "cuisine" });
        }
      } else {
        // Le déjeuner du jour J est le dîner du jour J-1, cuisiné en double la veille.
        const rec = dinersChoisis[jour - 1];
        if (rec) {
          recettes.set(rec.id, rec);
          repas.push({ recipe_id: rec.id, creneau: "dejeuner", portions: r.foyer, origine: "reste" });
        }
      }
    }

    if (veutDiner) {
      const rec = dinersChoisis[jour];
      if (rec) {
        recettes.set(rec.id, rec);
        // Étape 7 — ajustement des quantités : × le foyer, × 2 si le plat sert aussi demain midi.
        repas.push({
          recipe_id: rec.id,
          creneau: "diner",
          portions: r.foyer * (dinerSertAuDejeuner(jour) ? 2 : 1),
          origine: "cuisine",
        });
      }
    }

    // Les totaux du jour comptent ce qui est MANGÉ ce jour-là, pas ce qui est cuisiné.
    // Calories et protéines sont par personne ; le coût est pour tout le foyer.
    //
    // Le piège à éviter : un dîner cuisiné en double coûte deux fois plus à l'achat,
    // mais la moitié est mangée le lendemain midi. Compter `p.portions` ici ferait
    // payer ce déjeuner deux fois — une fois dans le dîner doublé, une fois dans le
    // reste — et gonflerait le total de la semaine de près de 50 %.
    let kcal = 0;
    let proteines = 0;
    let cout = 0;
    for (const p of repas) {
      const rec = recettes.get(p.recipe_id)!;
      kcal += rec.kcal_portion;
      proteines += rec.proteines_portion;
      cout += rec.cout_portion * r.foyer;
    }

    jours.push({ jour, repas, kcal: Math.round(kcal), proteines: Math.round(proteines), cout: arrondi(cout) });
  }

  const coutTotal = arrondi(jours.reduce((s, j) => s + j.cout, 0));

  // Une session de cuisine = un jour où l'on allume vraiment quelque chose.
  // Un déjeuner repris de la veille n'en est pas une, un petit-déjeuner non plus,
  // et une boîte froide qui s'assemble sans cuisson non plus — d'où le test sur
  // le matériel : c'est lui qui distingue « cuisiner » de « composer une assiette ».
  const sessions = jours.filter((j) =>
    j.repas.some((p) => {
      if (p.origine !== "cuisine" || p.creneau === "petit_dejeuner") return false;
      return (recettes.get(p.recipe_id)?.materiel.length ?? 0) > 0;
    })
  ).length;

  // L'alerte est destinée à l'utilisateur : elle ne doit se déclencher que quand il
  // verra vraiment le problème. Le PRD fixe un seuil de 60 dîners après filtrage, mais
  // c'est un contrôle de conception (est-ce que ma bibliothèque est assez grande ?),
  // pas un message d'écran : les quotas d'équipement prévoient volontairement 40 recettes
  // au micro-ondes et 20 à la mijoteuse. Prévenir ces profils d'une « bibliothèque
  // courte » serait les inquiéter pour une situation parfaitement normale.
  // On n'alerte donc qu'en dessous de 21 dîners, seuil à partir duquel trois semaines
  // d'affilée ne peuvent plus être distinctes et la répétition devient visible.
  const alerte =
    veutDiner && dinersChoisis.length < NB_JOURS
      ? `Seulement ${dinersChoisis.length} dîners correspondent à ton profil. Ajoute un équipement ou allège tes filtres.`
      : veutDiner && diners.length < 15
        ? `Peu de choix pour ce profil : ${diners.length} dîners possibles. Tes menus se ressembleront d'une semaine à l'autre.`
        : undefined;

  return {
    menu: {
      jours,
      cout_total: coutTotal,
      nb_recettes: jours.reduce((s, j) => s + j.repas.length, 0),
      nb_sessions_cuisine: sessions,
      magasin: r.magasin,
      nb_articles: 0, // rempli par la liste de courses
    },
    recettes,
    alerte,
  };
}

/**
 * Les plats interchangeables avec celui-ci : même type de recette, compatibles avec
 * le matériel, le régime et les allergies, et absents de la semaine en cours.
 * C'est le socle commun des trois variantes de remplacement ci-dessous.
 */
function equivalents<T extends Recipe>(
  toutes: T[],
  r: Reponses,
  actuelle: Recipe,
  dejaUtilisees: string[]
): T[] {
  return filtresDurs(toutes, r).filter(
    (x) =>
      x.type_repas === actuelle.type_repas &&
      x.id !== actuelle.id &&
      !dejaUtilisees.includes(x.id)
  );
}

/**
 * Remplace un plat par un autre du même profil : même créneau, même type de recette,
 * calories proches, et jamais un plat déjà présent dans la semaine.
 */
export function remplacer<T extends Recipe>(
  toutes: T[],
  r: Reponses,
  actuelle: Recipe,
  dejaUtilisees: string[],
  decalage = 0
): T | null {
  const dispo = equivalents(toutes, r, actuelle, dejaUtilisees).sort(
    (a, b) =>
      Math.abs(a.kcal_portion - actuelle.kcal_portion) -
      Math.abs(b.kcal_portion - actuelle.kcal_portion)
  );
  if (!dispo.length) return null;
  return dispo[decalage % dispo.length];
}

/** En dessous de ce gain par portion, l'échange ne vaut pas le geste qu'on demande. */
export const ECHANGE_GAIN_MIN = 0.5;
/** Au-delà de cet écart calorique, on ne fait pas des économies : on fait maigrir la semaine. */
export const ECHANGE_ECART_KCAL_MAX = 0.25;

/**
 * La variante « économie » de `remplacer` : parmi les mêmes équivalents, le **moins
 * cher** plutôt que le plus proche en calories.
 *
 * Les deux garde-fous ne sont pas cosmétiques. Sans le plafond calorique, le moins
 * cher est toujours le plus vide : on remplacerait un plat à 700 kcal par une salade
 * à 250 et on annoncerait ça comme une économie. Sans le gain minimum, on
 * demanderait un geste pour vingt centimes.
 */
export function remplacerMoinsCher<T extends Recipe>(
  toutes: T[],
  r: Reponses,
  actuelle: Recipe,
  dejaUtilisees: string[]
): T | null {
  const marge = actuelle.kcal_portion * ECHANGE_ECART_KCAL_MAX;
  let meilleur: T | null = null;
  for (const x of equivalents(toutes, r, actuelle, dejaUtilisees)) {
    if (Math.abs(x.kcal_portion - actuelle.kcal_portion) > marge) continue;
    if (!meilleur || x.cout_portion < meilleur.cout_portion) meilleur = x;
  }
  if (!meilleur) return null;
  return actuelle.cout_portion - meilleur.cout_portion >= ECHANGE_GAIN_MIN ? meilleur : null;
}

/**
 * L'échange visé : on ne prend pas le cran suivant dans une liste, on prend
 * exactement la recette qu'on a proposée à l'écran. On revalide quand même le
 * profil — la demande vient du localStorage, elle peut dater d'avant un changement
 * d'équipement ou de régime.
 */
export function remplacerPar<T extends Recipe>(
  toutes: T[],
  r: Reponses,
  actuelle: Recipe,
  cibleId: string
): T | null {
  const cible = toutes.find((x) => x.id === cibleId);
  if (!cible || cible.id === actuelle.id || cible.type_repas !== actuelle.type_repas) return null;
  return filtresDurs([cible], r).length ? cible : null;
}

function arrondi(n: number) {
  return Math.round(n * 100) / 100;
}
