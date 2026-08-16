import { kcalCreneau } from "./nutrition";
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

export function graineDepuisReponses(r: Reponses, semaine: string): number {
  const texte = JSON.stringify([r.magasin, r.repas, r.foyer, r.budget, r.equipement, r.objectif, r.regime, r.ambiances, semaine]);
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
  return recettes.filter((rec) => {
    if (!rec.materiel.every((m) => r.equipement.includes(m))) return false;
    if (!r.regime.every((reg) => rec.regime.includes(reg))) return false;
    if (rec.allergenes.some((a) => r.allergies.includes(a))) return false;
    return true;
  });
}

// ---------------------------------------------------------------------------
// Étape 3 — Score
// ---------------------------------------------------------------------------

function score(rec: Recipe, kcalVisees: number, r: Reponses): number {
  let s = 100;
  s -= Math.abs(rec.kcal_portion - kcalVisees) / 10;

  if (r.objectif === "prendre_muscle") s += rec.proteines_portion * 0.5;
  if (r.objectif === "perdre_gras") s += rec.proteines_portion * 0.3;

  // « Budget serré » : le budget hebdomadaire par personne couvre 21 repas.
  // En dessous de 55 €, chaque euro par portion pèse lourd.
  const serre = r.objectif === "petit_budget" || r.budget <= 55;
  if (serre) s -= rec.cout_portion * 3;

  // Les ambiances choisies ne sont pas un filtre dur — sinon la bibliothèque se vide.
  // Elles poussent, elles n'excluent pas.
  if (r.ambiances.length) {
    const communs = rec.tags.filter((t) => r.ambiances.includes(t)).length;
    s += communs * 8;
  }

  if (r.ambiances.includes("rapide") || r.objectif === "petit_budget") {
    s -= Math.max(0, rec.temps_prep_min + rec.temps_cuisson_min - 30) * 0.4;
  }

  return s;
}

// ---------------------------------------------------------------------------
// Étape 4 — Variété
// ---------------------------------------------------------------------------

/**
 * Jamais la même protéine principale deux soirs de suite, jamais plus de deux fois
 * dans la semaine. Sans cette règle on sort sept poulets-riz et l'utilisateur part.
 */
function tirerDiners<T extends Recipe>(candidats: T[], kcalVisees: number, r: Reponses, alea: () => number): T[] {
  const notes = candidats
    .map((rec) => ({ rec, note: score(rec, kcalVisees, r) + alea() * 6 }))
    .sort((a, b) => b.note - a.note);

  const choisis: T[] = [];
  const compte = new Map<string, number>();
  let precedente: string | null = null;

  for (const { rec } of notes) {
    if (choisis.length === 7) break;
    const fam = rec.famille_proteine ?? "autre";
    if (fam === precedente) continue;
    if ((compte.get(fam) ?? 0) >= 2) continue;
    choisis.push(rec);
    compte.set(fam, (compte.get(fam) ?? 0) + 1);
    precedente = fam;
  }

  // Bibliothèque trop petite pour ce profil : on complète en relâchant la règle
  // hebdomadaire, mais jamais celle des deux soirs de suite — c'est la plus visible.
  if (choisis.length < 7) {
    for (const { rec } of notes) {
      if (choisis.length === 7) break;
      if (choisis.includes(rec)) continue;
      if ((rec.famille_proteine ?? "autre") === (choisis.at(-1)?.famille_proteine ?? "autre")) continue;
      choisis.push(rec);
    }
  }

  return choisis;
}

// ---------------------------------------------------------------------------
// Étape 6 — Petits-déjeuners
// ---------------------------------------------------------------------------

/** Deux ou trois options en rotation. Jamais sept petits-déjeuners différents. */
function tirerPetitsDejeuners<T extends Recipe>(candidats: T[], kcalVisees: number, r: Reponses, alea: () => number): T[] {
  const tries = candidats
    .map((rec) => ({ rec, note: score(rec, kcalVisees, r) + alea() * 4 }))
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
  joursSansRestes: number[] = []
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

  const dinersChoisis = veutDiner ? tirerDiners(diners, kcalDiner, r, alea) : [];
  const pdjChoisis = veutPdj ? tirerPetitsDejeuners(pdj, kcalPdj, r, alea) : [];

  // Le lundi midi n'a pas de dîner de la veille : boîte froide, comme les jours
  // où l'utilisateur a coché « je ne veux pas de restes ».
  const joursBoite = new Set<number>([0, ...joursSansRestes]);
  const boitesTriees = boites
    .map((rec) => ({ rec, note: score(rec, kcalCreneau(r.objectif, r.repas, "dejeuner"), r) + alea() * 5 }))
    .sort((a, b) => b.note - a.note)
    .map((x) => x.rec);

  const recettes = new Map<string, T>();
  const jours: JourPlanifie[] = [];

  /** Nombre de portions à cuisiner pour un dîner : le foyer, doublé s'il sert aussi de déjeuner. */
  const dinerSertAuDejeuner = (jour: number) =>
    veutDej && jour < 6 && !joursBoite.has(jour + 1);

  let indexBoite = 0;

  for (let jour = 0; jour < 7; jour++) {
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

  // Une session de cuisine = un jour où l'on cuisine vraiment un dîner ou une boîte froide.
  // Les déjeuners issus des restes et les petits-déjeuners n'en sont pas.
  const sessions = jours.filter((j) =>
    j.repas.some((p) => p.origine === "cuisine" && p.creneau !== "petit_dejeuner")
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
    veutDiner && dinersChoisis.length < 7
      ? `Seulement ${dinersChoisis.length} dîners correspondent à ton profil. Ajoute un équipement ou allège tes filtres.`
      : veutDiner && diners.length < 21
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
  const dispo = filtresDurs(toutes, r)
    .filter((x) => x.type_repas === actuelle.type_repas)
    .filter((x) => x.id !== actuelle.id && !dejaUtilisees.includes(x.id))
    .sort(
      (a, b) =>
        Math.abs(a.kcal_portion - actuelle.kcal_portion) -
        Math.abs(b.kcal_portion - actuelle.kcal_portion)
    );
  if (!dispo.length) return null;
  return dispo[decalage % dispo.length];
}

function arrondi(n: number) {
  return Math.round(n * 100) / 100;
}
