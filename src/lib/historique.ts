"use client";

import type { Menu } from "./types";
import { stockage } from "./stockage";

const CLE = "miam.historique";
const MAX = 12;

export interface SemainePassee {
  /** Le lundi de la semaine, au format ISO — c'est aussi la graine du tirage. */
  semaine: string;
  cout: number;
  nbRepas: number;
  magasin: string | null;
  /** Les titres, pour reconnaître la semaine d'un coup d'œil. */
  plats: string[];
  vueLe: string;
}

/**
 * L'historique des semaines.
 *
 * Il ne stocke pas les menus : il stocke leur **graine**. Le moteur étant
 * déterministe — mêmes réponses et même semaine donnent toujours le même menu —
 * il suffit de retenir la date pour pouvoir reconstruire la semaine à l'identique.
 * On garde en plus le prix et les titres, pour que la liste soit reconnaissable
 * sans avoir à tout recalculer.
 *
 * Une limite à connaître : si les réglages changent entre-temps, revenir sur une
 * semaine passée ne redonnera pas exactement le même menu. C'est la contrepartie
 * de ne rien stocker, et c'est le bon compromis tant qu'il n'y a pas de compte.
 */
export function lireHistorique(): SemainePassee[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(stockage.getItem(CLE) ?? "[]");
  } catch {
    return [];
  }
}

export function noterSemaine(
  semaine: string,
  menu: Menu,
  cout: number,
  magasin: string | null,
  plats: string[]
) {
  if (typeof window === "undefined") return;
  const actuel = lireHistorique().filter((s) => s.semaine !== semaine);
  const entree: SemainePassee = {
    semaine,
    cout,
    nbRepas: menu.nb_recettes,
    magasin,
    plats: plats.slice(0, 3),
    vueLe: new Date().toISOString(),
  };
  const suivant = [entree, ...actuel].slice(0, MAX);
  stockage.setItem(CLE, JSON.stringify(suivant));
}

/** « Lundi 17 août » — on parle en dates, pas en identifiants ISO. */
export function libelleSemaine(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  const fin = new Date(d);
  fin.setDate(fin.getDate() + 4);
  const j = (x: Date) => x.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  return `${j(d)} — ${j(fin)}`;
}
