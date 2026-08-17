import { COEF_APPETIT, type Appetit, type Creneau, type Objectif } from "./types";

/**
 * Cible calorique — Mifflin-St Jeor.
 *
 * Le questionnaire ne demande ni âge, ni poids, ni taille, ni sexe : la règle
 * « aucun clavier » prime, et demander ces champs ferait abandonner la moitié des gens.
 * On calcule donc sur un profil de référence, représentatif de la cible 18-35 ans,
 * puis on ajuste selon l'objectif. Ces constantes sont le seul endroit à toucher
 * si un jour on ajoute un écran de réglages fins.
 */
const PROFIL_REFERENCE = {
  poids_kg: 70,
  taille_cm: 172,
  age: 28,
  /** Moyenne des deux formules : le questionnaire ne demande pas le sexe. */
  constante_sexe: (5 + -161) / 2,
  /** Sédentaire à légèrement actif — l'hypothèse honnête pour du grand public. */
  niveau_activite: 1.45,
};

export function metabolismeDeBase(): number {
  const p = PROFIL_REFERENCE;
  return 10 * p.poids_kg + 6.25 * p.taille_cm - 5 * p.age + p.constante_sexe;
}

/** Ajustement par objectif : −20 % pour la perte de gras, +10 % pour la prise de muscle. */
const AJUSTEMENT: Record<Objectif, number> = {
  manger_mieux: 1.0,
  perdre_gras: 0.8,
  prendre_muscle: 1.1,
  petit_budget: 1.0,
};

export function kcalCible(objectif: Objectif, appetit: Appetit = "normale"): number {
  return Math.round(
    metabolismeDeBase() * PROFIL_REFERENCE.niveau_activite * AJUSTEMENT[objectif] * COEF_APPETIT[appetit]
  );
}

/**
 * Cible protéique quotidienne, en grammes.
 * 1,8 g/kg en prise de muscle, 1,6 g/kg en perte de gras (préserver le muscle en déficit),
 * 1,0 g/kg sinon.
 */
export function proteinesCible(objectif: Objectif): number {
  const parKg =
    objectif === "prendre_muscle" ? 1.8 : objectif === "perdre_gras" ? 1.6 : 1.0;
  return Math.round(PROFIL_REFERENCE.poids_kg * parKg);
}

/** La part de la journée que représente chaque repas. */
const PART_BASE: Record<Creneau, number> = {
  petit_dejeuner: 0.25,
  dejeuner: 0.35,
  diner: 0.4,
};

/**
 * Un repas désactivé n'est **pas** redistribué sur les autres, et c'est un correctif.
 *
 * La part de chaque repas était renormalisée pour que les repas choisis couvrent 100 % de
 * la journée. Conséquence absurde : quelqu'un qui ne demande que le petit-déjeuner et le
 * dîner se voyait viser un dîner de 1 390 kcal — alors que la recette la plus copieuse de
 * la bibliothèque en fait 990. La cible devenait donc inatteignable, et par ricochet le
 * plancher calorique de `planifier.ts` échouait à **tous** les paliers de pression : la
 * boucle de budget était entièrement court-circuitée, et l'écran annonçait « au-dessus de
 * ton budget » même dans l'enseigne la moins chère.
 *
 * Le raisonnement de départ était faux. Quelqu'un qui ne nous demande pas le déjeuner ne
 * saute pas le déjeuner : il le prend ailleurs. Nous n'avons donc pas à couvrir sa journée
 * entière avec les repas qu'il nous confie, seulement à servir chacun d'eux à sa juste
 * proportion.
 */
export function repartition(repasActifs: Creneau[]): Record<Creneau, number> {
  const actifs = repasActifs.length ? repasActifs : (["diner"] as Creneau[]);
  const out = { petit_dejeuner: 0, dejeuner: 0, diner: 0 } as Record<Creneau, number>;
  for (const c of actifs) out[c] = PART_BASE[c];
  return out;
}

/**
 * La part de la journée réellement planifiée, entre 0 et 1.
 *
 * Sert au plancher calorique : on ne peut pas juger une semaine de deux repas par jour à
 * l'aune d'une journée complète. Trois repas donnent 1, petit-déjeuner et dîner 0,65,
 * dîner seul 0,40.
 */
export function partJournee(repasActifs: Creneau[]): number {
  const actifs = repasActifs.length ? repasActifs : (["diner"] as Creneau[]);
  return actifs.reduce((s, c) => s + PART_BASE[c], 0);
}

/** Les kcal visées pour un créneau donné, sur la journée complète. */
export function kcalCreneau(
  objectif: Objectif,
  repasActifs: Creneau[],
  creneau: Creneau,
  appetit: Appetit = "normale"
): number {
  return Math.round(kcalCible(objectif, appetit) * repartition(repasActifs)[creneau]);
}
