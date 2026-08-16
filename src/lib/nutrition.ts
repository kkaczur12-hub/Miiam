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

/** Répartition de la journée. Si un repas est désactivé, sa part est redistribuée au prorata. */
const PART_BASE: Record<Creneau, number> = {
  petit_dejeuner: 0.25,
  dejeuner: 0.35,
  diner: 0.4,
};

export function repartition(repasActifs: Creneau[]): Record<Creneau, number> {
  const actifs = repasActifs.length ? repasActifs : (["diner"] as Creneau[]);
  const total = actifs.reduce((s, c) => s + PART_BASE[c], 0);
  const out = { petit_dejeuner: 0, dejeuner: 0, diner: 0 } as Record<Creneau, number>;
  for (const c of actifs) out[c] = PART_BASE[c] / total;
  return out;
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
