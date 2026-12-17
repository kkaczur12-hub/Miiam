import { seConserve, type Placard, type ProduitReport } from "./placard";
import type { LigneCourses } from "./types";

export type ResteDurable = ProduitReport;
const MIN_RESTANT = 5;
const MAX_STOCK = 50_000; // Même plafond par ingrédient que le calculateur de menu.

/** Les quantités reçues d'une ancienne liste ou du navigateur ne sont pas toutes exploitables. */
function mesure(quantites: Readonly<Record<string, number>>, id: string): number | undefined {
  if (!Object.hasOwn(quantites, id)) return undefined;
  const n = quantites[id];
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : undefined;
}

function valides(lignes: readonly LigneCourses[], videFrigo: readonly string[]) {
  const exclus = new Set(videFrigo);
  const compte = new Map<string, number>();
  for (const l of lignes) compte.set(l.ingredient_id, (compte.get(l.ingredient_id) ?? 0) + 1);
  return lignes.filter((l) =>
    l.ingredient_id &&
    compte.get(l.ingredient_id) === 1 &&
    seConserve(l.rayon) &&
    !l.placard &&
    !exclus.has(l.ingredient_id)
  );
}

export function restesDurables(
  lignes: readonly LigneCourses[],
  coches: Readonly<Record<string, boolean>>,
  besoins: Readonly<Record<string, number>>,
  prisAuStock: Readonly<Record<string, number>>,
  videFrigo: readonly string[] = [],
): ResteDurable[] {
  return valides(lignes, videFrigo).flatMap((l) => {
    const id = l.ingredient_id;
    if (l.dejaPossede ||
      !Object.hasOwn(coches, id) || coches[id] !== true ||
      !Number.isFinite(l.quantite_g) || l.quantite_g <= 0
    ) return [];

    // Il faut connaître le besoin de la semaine. Une réponse ancienne qui ne
    // le donne pas ne veut pas dire que le paquet est resté intact.
    const besoin = mesure(besoins, id);
    const pris = mesure(prisAuStock, id) ?? 0;
    if (besoin === undefined || besoin <= 0 || pris >= besoin) return [];
    const grammes = Math.min(MAX_STOCK, Math.floor(l.quantite_g - (besoin - pris)));
    if (grammes < MIN_RESTANT) return [];
    return [{
      id,
      nom: l.nom,
      emoji: l.emoji,
      grammes,
      ...(/(?:^|\s)(?:ml|cl|l)$/i.test(l.quantite_affichee.trim()) ? { unite: "ml" as const } : {}),
    }];
  });
}

export function preparerStock(
  avant: Readonly<Placard>,
  lignes: readonly LigneCourses[],
  prisAuStock: Readonly<Record<string, number>>,
  videFrigo: readonly string[],
  restes: readonly ResteDurable[],
  quantites: Readonly<Record<string, number>>,
): { stock: Placard; produits: ResteDurable[] } {
  const stock = new Map<string, number>(
    Object.entries(avant).flatMap(([id, n]) => (
      Number.isFinite(n) && n > 0 ? [[id, Math.min(MAX_STOCK, Math.floor(n))]] : []
    )),
  );
  const admissibles = new Set(valides(lignes, videFrigo).map((l) => l.ingredient_id));
  for (const id of admissibles) {
    const ancien = stock.get(id);
    if (ancien === undefined) continue;
    const pris = mesure(prisAuStock, id);
    if (pris !== undefined) stock.set(id, Math.max(0, ancien - Math.ceil(pris)));
  }

  const produits: ResteDurable[] = [];
  const traites = new Set<string>();
  for (const r of restes) {
    if (!admissibles.has(r.id) || traites.has(r.id) || !Number.isInteger(r.grammes)) continue;
    traites.add(r.id);
    const q = mesure(quantites, r.id);
    if (q === undefined || !Number.isInteger(q) || q < MIN_RESTANT || q > r.grammes) continue;
    const avant = stock.get(r.id) ?? 0;
    // Le total transmis au moteur est plafonné. Ne pas annoncer une quantité
    // qu'il ne pourra de toute façon pas reprendre dans la prochaine liste.
    const ajoute = Math.min(q, MAX_STOCK - avant);
    if (ajoute < MIN_RESTANT) continue;
    stock.set(r.id, avant + ajoute);
    produits.push({ ...r, grammes: ajoute });
  }

  return { stock: Object.fromEntries([...stock].filter(([, g]) => g >= MIN_RESTANT)), produits };
}

/** Date ISO de la semaine suivante, sans décalage d'heure d'été. */
export function dateSemaineSuivante(semaine: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(semaine)) return null;
  const d = new Date(`${semaine}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== semaine || d.getUTCDay() !== 1) return null;
  d.setUTCDate(d.getUTCDate() + 7);
  const suivante = d.toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(suivante) ? suivante : null;
}
