"use client";

import type { LigneCourses, Rayon } from "./types";
import { stockage } from "./stockage";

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
const CLE_FRIGO = "miam.videfrigo";

/**
 * Le vide-frigo est modélisé autrement que le placard, et c'est délibéré.
 *
 * Le placard connaît des grammes : ils viennent d'un calcul, pas d'une déclaration.
 * Le vide-frigo, lui, est une case cochée — « j'ai du riz ». Demander combien de
 * grammes de riz il reste dans le paquet, c'est demander à quelqu'un d'aller peser
 * son riz, et personne ne le fera. On considère donc qu'un ingrédient coché couvre
 * le besoin de la semaine, et on ne l'ajoute jamais au placard : on ne sait pas ce
 * qu'il en restera.
 */
const COUVRE_TOUT = 100_000;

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

/**
 * Le placard est daté.
 *
 * Il était un seul stock, écrit dès « J'ai fait mes courses ». Or le stock fait partie
 * des entrées du menu : la semaine qu'on venait d'acheter se recalculait aussitôt avec
 * ses propres restes déduits — autres recettes, liste à 32 € au lieu de 41 €, douze
 * lignes devenues « déjà chez toi ». Appuyer une seconde fois vidait le placard un peu
 * plus.
 *
 * On garde donc deux photos : le stock **d'avant** la semaine rangée, qui reste celui
 * de cette semaine-là, et celui **d'après**, qui ne vaut qu'à partir de la suivante.
 */
export interface ProduitReport {
  id: string;
  nom: string;
  emoji: string;
  grammes: number;
  /** L'unité interne des volumes est le millilitre. */
  unite?: "ml";
}

interface PlacardOrigine {
  semaine: string;
  avant: Placard;
  apres: Placard;
  report?: ProduitReport[];
}

interface PlacardDate extends PlacardOrigine {
  /** Dernière photo, sans chaînage d'annulations. null = premier report. */
  precedent?: PlacardOrigine | null;
}

const CLE_DATE = "miam.placard.v2";

function lundiValide(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const jour = new Date(`${iso}T12:00:00Z`);
  return !Number.isNaN(jour.getTime()) && jour.toISOString().slice(0, 10) === iso && jour.getUTCDay() === 1;
}

function validerStock(v: unknown): Placard | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  return Object.fromEntries(
    Object.entries(v).filter(([, n]) => typeof n === "number" && Number.isFinite(n) && n > 0),
  );
}

function validerProduits(v: unknown): ProduitReport[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const produits: ProduitReport[] = [];
  const vus = new Set<string>();
  for (const p of v) {
    if (!p || typeof p !== "object" || typeof p.id !== "string" || !p.id || vus.has(p.id) ||
      typeof p.nom !== "string" || !p.nom || typeof p.emoji !== "string" ||
      !Number.isInteger(p.grammes) || p.grammes < 5 || p.grammes > 50_000 ||
      (p.unite !== undefined && p.unite !== "ml")
    ) return undefined;
    vus.add(p.id);
    produits.push({ id: p.id, nom: p.nom, emoji: p.emoji, grammes: p.grammes, ...(p.unite === "ml" ? { unite: "ml" } : {}) });
  }
  return produits.length > 0 ? produits : undefined;
}

function validerDate(v: unknown): PlacardOrigine | null {
  if (!v || typeof v !== "object" || !("semaine" in v) || typeof v.semaine !== "string" || !lundiValide(v.semaine)) return null;
  const avant = validerStock("avant" in v ? v.avant : null);
  const apres = validerStock("apres" in v ? v.apres : null);
  if (!avant || !apres) return null;
  const report = validerProduits("report" in v ? v.report : null);
  return { semaine: v.semaine, avant, apres, ...(report ? { report } : {}) };
}

function lireDate(brut = stockage.getItem(CLE_DATE)): PlacardDate | null {
  try {
    const valeur: unknown = JSON.parse(brut ?? "null");
    const v = validerDate(valeur);
    if (!v || !valeur || typeof valeur !== "object" || !("precedent" in valeur)) return v;
    if (valeur.precedent === null) return { ...v, precedent: null };
    const precedent = validerDate(valeur.precedent);
    return precedent && precedent.semaine < v.semaine ? { ...v, precedent } : v;
  } catch {
    return null;
  }
}

function lireStockAncien(brut = stockage.getItem(CLE)): Placard {
  try {
    return validerStock(JSON.parse(brut ?? "{}")) ?? {};
  } catch {
    return {};
  }
}

function stockPourDate(d: PlacardDate, semaine: string): Placard {
  if (semaine < d.semaine && d.precedent) {
    // Quand B est préparée à l'avance, sa photo d'avant contient les restes
    // de A. Revoir A ne doit pas lui déduire ses propres restes.
    return semaine > d.precedent.semaine ? d.precedent.apres : d.precedent.avant;
  }
  return semaine > d.semaine ? d.apres : d.avant;
}

/** Le stock disponible pour une semaine donnée. */
export function lirePlacardPour(semaine: string): Placard {
  if (typeof window === "undefined") return {};
  const d = lireDate();
  if (d) return stockPourDate(d, semaine);
  // L'ancien format, un stock sans date : on le prend tel quel.
  return lireStockAncien();
}

/** Le stock le plus récent, pour l'afficher dans les préférences. */
export function lirePlacard(): Placard {
  if (typeof window === "undefined") return {};
  const d = lireDate();
  if (d) return d.apres;
  return lirePlacardPour("");
}

function sansMiettes(p: Placard): Placard {
  // On ne garde pas les miettes : sous 5 g, ce n'est plus du stock, c'est du bruit
  // qui ferait afficher « il te reste 2 g de farine ».
  return Object.fromEntries(Object.entries(p).filter(([, g]) => g >= 5));
}

export function viderPlacard() {
  if (typeof window === "undefined") return;
  try {
    stockage.removeItem(CLE);
    stockage.removeItem(CLE_DATE);
  } catch {}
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
  base: Placard,
  lignes: LigneCourses[],
  utilise: Record<string, number>,
  stockUtilise: Record<string, number>
): Placard {
  const placard = { ...base };

  const frigo = new Set(lireVideFrigo());

  for (const l of lignes) {
    if (!seConserve(l.rayon)) continue;
    // Un ingrédient déclaré au vide-frigo n'entre pas au placard : on ne connaît pas
    // la quantité réelle, et inventer un reste ferait sous-acheter la semaine suivante.
    if (frigo.has(l.ingredient_id)) continue;

    const besoin = utilise[l.ingredient_id] ?? 0;
    const prisAuPlacard = stockUtilise[l.ingredient_id] ?? 0;

    // stock restant = stock d'avant − ce qu'on y a pris + ce qu'on a acheté − ce qu'on a consommé
    const avant = placard[l.ingredient_id] ?? 0;
    const apres = avant - prisAuPlacard + l.quantite_g - Math.max(0, besoin - prisAuPlacard);

    placard[l.ingredient_id] = Math.max(0, Math.round(apres));
  }

  return placard;
}

/** Les ingrédients déclarés au vide-frigo, par identifiant. */
export function lireVideFrigo(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const v: unknown = JSON.parse(stockage.getItem(CLE_FRIGO) ?? "[]");
    return Array.isArray(v) ? v.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function ecrireVideFrigo(ids: string[]) {
  if (typeof window === "undefined") return;
  try {
    stockage.setItem(CLE_FRIGO, JSON.stringify(ids));
  } catch {}
}

/**
 * Ce qu'on envoie au serveur : le placard en grammes, plus les cases du vide-frigo
 * traitées comme couvrant tout le besoin. Les deux se fondent en une seule notion —
 * « ça, je l'ai déjà » — parce que la liste de courses n'a pas à savoir d'où ça vient.
 */
export function stockComplet(semaine: string): Record<string, number> {
  const stock = { ...lirePlacardPour(semaine) };
  for (const id of lireVideFrigo()) stock[id] = COUVRE_TOUT;
  return stock;
}

/**
 * Enregistre les restes de la semaine `semaine` et rend le placard mis à jour.
 *
 * On repart toujours du stock d'avant cette semaine : appuyer deux fois sur le bouton
 * ne compte donc pas deux fois la consommation.
 */
export function rangerLesCourses(
  semaine: string,
  lignes: LigneCourses[],
  utilise: Record<string, number>,
  stockUtilise: Record<string, number>
): Placard {
  const avant = lirePlacardPour(semaine);
  const apres = sansMiettes(restesApresCourses(avant, lignes, utilise, stockUtilise));
  try {
    stockage.setItem(CLE_DATE, JSON.stringify({ semaine, avant, apres }));
    stockage.removeItem(CLE);
  } catch {}
  return apres;
}


function lireBrouillon() {
  const date = stockage.getItem(CLE_DATE);
  const ancien = stockage.getItem(CLE);
  const frigo = stockage.getItem(CLE_FRIGO);
  return { date, ancien, empreinte: JSON.stringify([date, ancien, frigo]) };
}

function reportPersistant(date: string | null): boolean {
  if (date === null || typeof window === "undefined") return false;
  try {
    // Lecture seule : le wrapper reste responsable de toute écriture et
    // l'état mémoire marche même si le navigateur bloque le stockage.
    return window.localStorage.getItem(CLE_DATE) === date;
  } catch {
    return false;
  }
}

/** Un report n'a d'effet que sur les semaines ouvertes après cette date. */
export function lirePreparationSemaine(semaine: string) {
  const { date, ancien, empreinte } = lireBrouillon();
  const d = lireDate(date);
  const courant = d?.semaine === semaine ? d : null;
  return {
    empreinte,
    dernier: d?.semaine ?? null,
    avant: d ? stockPourDate(d, semaine) : lireStockAncien(ancien),
    report: courant?.report ?? null,
    persistant: reportPersistant(date),
    annulationPossible: !!courant?.report && courant.precedent !== undefined,
  };
}

/**
 * Le report enregistre en une seule écriture la photo d'avant et celle d'après.
 * La liste actuelle continue à lire la photo d'avant, y compris si on la recharge.
 */
export function enregistrerPreparationSemaine(
  semaine: string,
  empreinte: string,
  apres: Placard,
  produits: readonly ProduitReport[],
): boolean {
  if (typeof window === "undefined" || !lundiValide(semaine)) return false;
  const brouillon = lireBrouillon();
  if (empreinte !== brouillon.empreinte) return false;
  const d = lireDate(brouillon.date);
  if (d && d.semaine >= semaine) return false;
  const report = validerProduits(produits);
  const stock = validerStock(apres);
  if (!report || !stock || report.some((p) => p.grammes > (Object.hasOwn(stock, p.id) ? stock[p.id] : 0))) return false;
  const avant = d?.apres ?? lireStockAncien(brouillon.ancien);
  const precedent = d ? validerDate(d) : null;
  stockage.setItem(CLE_DATE, JSON.stringify({ semaine, avant, apres: stock, report, precedent } satisfies PlacardDate));
  // L'ancien stock reste intact. Si c'est le premier report, undo y revient.
  return true;
}

/** Ne jamais remettre un ancien placard par-dessus un report plus récent. */
export function annulerPreparationSemaine(semaine: string, empreinte: string): boolean {
  if (typeof window === "undefined") return false;
  const brouillon = lireBrouillon();
  if (empreinte !== brouillon.empreinte) return false;
  const d = lireDate(brouillon.date);
  if (!d || d.semaine !== semaine || !d.report || d.precedent === undefined) return false;
  if (d.precedent) stockage.setItem(CLE_DATE, JSON.stringify(d.precedent));
  else stockage.removeItem(CLE_DATE);
  return true;
}
