"use client";

import { useCallback, useEffect, useState } from "react";
import { stockage } from "./stockage";

const CLE = "miam.plats_bannis";

/**
 * « Plus jamais ce plat ».
 *
 * Le signal le plus fort qu'on puisse collecter, et le moins cher à traiter :
 * quelqu'un qui prend la peine de refuser un plat ne doit jamais le revoir, pas
 * même dans six mois. Le moteur le traite comme une allergie — un filtre dur, pas
 * une pondération — parce qu'un refus qui ressort deux semaines plus tard est pire
 * que pas de refus du tout : il apprend à l'utilisateur que le bouton ne sert à rien.
 *
 * Avec 520 recettes, en bannir quelques dizaines ne met pas la bibliothèque en
 * danger ; le garde-fou du moteur signale de toute façon un profil trop étroit.
 */
export interface PlatRefuse {
  id: string;
  titre: string;
}

/**
 * On garde le titre à côté de l'identifiant, et pas seulement l'identifiant.
 * Sans lui, l'écran des préférences afficherait cinq lignes « Plat refusé »
 * identiques : impossible d'annuler le bon refus, donc impossible d'annuler.
 */
function lireBrut(): PlatRefuse[] {
  if (typeof window === "undefined") return [];
  try {
    const brut = JSON.parse(stockage.getItem(CLE) ?? "[]");
    if (!Array.isArray(brut)) return [];
    // Ancien format (de simples identifiants) : on le lit sans le perdre.
    return brut.map((x) => (typeof x === "string" ? { id: x, titre: "Plat refusé" } : x));
  } catch {
    return [];
  }
}

export function platsRefuses(): PlatRefuse[] {
  return lireBrut();
}

/** Ce que le moteur consomme : la liste nue des identifiants. */
export function lirePlatsBannis(): string[] {
  return lireBrut().map((p) => p.id);
}

export function bannirPlat(id: string, titre: string) {
  const actuels = lireBrut();
  if (actuels.some((p) => p.id === id)) return;
  stockage.setItem(CLE, JSON.stringify([...actuels, { id, titre }]));
}

export function reautoriserPlat(id: string) {
  stockage.setItem(CLE, JSON.stringify(lireBrut().filter((p) => p.id !== id)));
}

export function usePlatsBannis() {
  const [bannis, setBannis] = useState<PlatRefuse[]>([]);
  useEffect(() => setBannis(lireBrut()), []);

  const reautoriser = useCallback((id: string) => {
    reautoriserPlat(id);
    setBannis(lireBrut());
  }, []);

  return { bannis, reautoriser };
}
