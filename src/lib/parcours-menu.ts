"use client";

import { useEffect, useState } from "react";
import { stockage } from "./stockage";
import { NB_ETAPES } from "./types";

const CLE = "miam.parcours-menu.v1";
const CLE_REPONSES = "miam.reponses";
const CLE_ETAPES_AVANT_MIGRATION = "miam.etapes";

export interface EtatParcours {
  existe: boolean;
  commence: boolean;
  derniere: number;
  reprendre: string;
}

function lireJson(cle: string): unknown {
  try {
    return JSON.parse(stockage.getItem(cle) ?? "null");
  } catch {
    return null;
  }
}

function choixMagasin(): boolean {
  const reponses = lireJson(CLE_REPONSES);
  return !!reponses && typeof reponses === "object" &&
    "magasin" in reponses && typeof reponses.magasin === "string" && reponses.magasin.trim().length > 0;
}

/** Un ancien accès direct pouvait mettre un menu en cache : il ne prouve rien. */
export function lireParcoursMenu(): EtatParcours {
  const aUnMagasin = choixMagasin();
  const valeur = lireJson(CLE);
  const derniere = aUnMagasin && typeof valeur === "number" &&
    Number.isInteger(valeur) && valeur >= 0 && valeur <= NB_ETAPES ? valeur : -1;
  const anciennes = lireJson(CLE_ETAPES_AVANT_MIGRATION);
  // Seul le clic terminal de l’ancien questionnaire écrivait cet événement local.
  const ancienValide = aUnMagasin && Array.isArray(anciennes) && anciennes.includes("questionnaire");
  const existe = derniere === NB_ETAPES || ancienValide;
  const commence = aUnMagasin;
  return {
    existe,
    commence,
    derniere,
    reprendre: !commence ? "/commencer" : existe ? "/menu" : `/q/${Math.max(1, derniere + 1)}`,
  };
}

export function commencerParcoursMenu() {
  const p = lireParcoursMenu();
  if (p.commence && p.derniere < 0 && !p.existe) stockage.setItem(CLE, "0");
}

export function validerEtapeMenu(etape: number): boolean {
  const p = lireParcoursMenu();
  if (p.existe) return true;
  if (!p.commence || !Number.isInteger(etape) || etape < 1 || etape > NB_ETAPES || etape > Math.max(0, p.derniere) + 1) {
    return false;
  }
  if (etape > p.derniere) stockage.setItem(CLE, String(etape));
  return true;
}

export function useParcoursMenu(cleDeNavigation: string | number = ""): EtatParcours & { pret: boolean } {
  const [snapshot, setSnapshot] = useState<{ cle: string | number; valeur: EtatParcours } | null>(null);
  useEffect(() => {
    const relire = () => setSnapshot({ cle: cleDeNavigation, valeur: lireParcoursMenu() });
    relire();
    window.addEventListener("pageshow", relire);
    window.addEventListener("storage", relire);
    return () => {
      window.removeEventListener("pageshow", relire);
      window.removeEventListener("storage", relire);
    };
  }, [cleDeNavigation]);
  const parcours = snapshot?.cle === cleDeNavigation ? snapshot.valeur : null;
  return {
    existe: parcours?.existe ?? false,
    commence: parcours?.commence ?? false,
    derniere: parcours?.derniere ?? -1,
    reprendre: parcours?.reprendre ?? "/commencer",
    pret: parcours !== null,
  };
}
