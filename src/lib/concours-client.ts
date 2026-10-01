"use client";

import { useCallback, useEffect, useState } from "react";
import { stockage } from "./stockage";

/** Le concours, côté navigateur : l'état lu sur `/api/concours`, et les deux gestes. */

export interface EtatConcours {
  pret: boolean;
  ouvert: boolean;
  connecte: boolean;
  participe: boolean;
  tickets: number;
  formule: string | null;
  statut: string | null;
  instagram: string | null;
  indisponible?: boolean;
}

const VIDE: EtatConcours = {
  pret: false,
  ouvert: false,
  connecte: false,
  participe: false,
  tickets: 0,
  formule: null,
  statut: null,
  instagram: null,
};

function versEtat(j: Partial<EtatConcours>): EtatConcours {
  return {
    pret: true,
    ouvert: Boolean(j.ouvert),
    connecte: Boolean(j.connecte),
    participe: Boolean(j.participe),
    tickets: Number(j.tickets ?? 0),
    formule: j.formule ?? null,
    statut: j.statut ?? null,
    instagram: j.instagram ?? null,
    indisponible: j.indisponible,
  };
}

export function useConcours() {
  const [etat, setEtat] = useState<EtatConcours>(VIDE);

  const relire = useCallback(async () => {
    try {
      const r = await fetch("/api/concours", { cache: "no-store" });
      setEtat(versEtat(await r.json()));
    } catch {
      setEtat({ ...VIDE, pret: true, indisponible: true });
    }
  }, []);

  useEffect(() => {
    relire();
  }, [relire]);

  return { ...etat, relire, setEtat };
}

export async function participer(
  instagram?: string
): Promise<{ ok: true; etat: EtatConcours } | { ok: false; message: string }> {
  return envoyer({ action: "participer", reglement: true, instagram });
}

export async function quitter() {
  return envoyer({ action: "quitter" });
}

async function envoyer(corps: Record<string, unknown>) {
  try {
    const r = await fetch("/api/concours", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corps),
    });
    const j = await r.json();
    if (!r.ok) return { ok: false as const, message: j.erreur ?? "L'inscription n'a pas marché." };
    return { ok: true as const, etat: versEtat(j) };
  } catch {
    return { ok: false as const, message: "Pas de réseau. Réessaie dans un instant." };
  }
}

/**
 * L'intention venue d'Instagram. Quelqu'un qui arrive par `/concours` et clique
 * « Participer » n'a pas encore de compte : on garde sa réponse jusqu'à l'écran de
 * déverrouillage, où la case du tirage s'affiche alors déjà cochée — c'est sa propre
 * réponse, pas un consentement supposé.
 */
const CLE_INTENTION = "miam.concours_intention";
const CLE_REFUS = "miam.concours_refus";

export function noterIntention() {
  stockage.setItem(CLE_INTENTION, "1");
}

export function lireIntention(): boolean {
  return stockage.getItem(CLE_INTENTION) === "1";
}

export function oublierIntention() {
  stockage.removeItem(CLE_INTENTION);
}

/** « Non merci » : on ne repose pas la question à chaque ouverture du menu. */
export function noterRefus(concours: string) {
  stockage.setItem(CLE_REFUS, concours);
}

export function aRefuse(concours: string): boolean {
  return stockage.getItem(CLE_REFUS) === concours;
}
