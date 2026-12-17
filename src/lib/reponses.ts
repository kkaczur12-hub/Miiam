"use client";

import { useCallback, useEffect, useState } from "react";
import { REPONSES_DEFAUT, type Reponses } from "./types";
import { stockage } from "./stockage";

const CLE = "miam.reponses";

/**
 * Avant le paiement il n'y a pas de compte : les réponses vivent dans le navigateur.
 * On ne demande ni e-mail ni mot de passe avant que la personne ait vu son menu.
 */
export function lireReponses(): Reponses {
  if (typeof window === "undefined") return REPONSES_DEFAUT;
  try {
    const brut = stockage.getItem(CLE);
    if (!brut) return REPONSES_DEFAUT;
    // Fusion avec les valeurs par défaut : un ancien enregistrement à qui il manque
    // un champ ajouté depuis ne doit pas casser l'écran.
    return { ...REPONSES_DEFAUT, ...(JSON.parse(brut) as Partial<Reponses>) };
  } catch {
    return REPONSES_DEFAUT;
  }
}

export function ecrireReponses(r: Reponses) {
  if (typeof window === "undefined") return;
  stockage.setItem(CLE, JSON.stringify(r));
  // L'appétit, doublé en cookie comme l'enseigne : la fiche recette est rendue côté
  // serveur et doit afficher le même prix par portion que la carte du menu, qui en
  // tient compte. Sans lui, une « grosse faim » voyait 2,20 € sur le menu et 1,91 €
  // sur la fiche du même plat.
  try {
    document.cookie = `miam_appetit=${r.appetit}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    // Le cookie affine la fiche recette ; les réponses restent disponibles en mémoire.
  }
}

export function useReponses() {
  // On part TOUJOURS des valeurs par défaut au premier rendu, puis on hydrate dans
  // un effet : lire le localStorage pendant le rendu casserait l'hydratation SSR.
  const [reponses, setReponses] = useState<Reponses>(REPONSES_DEFAUT);
  const [pret, setPret] = useState(false);

  useEffect(() => {
    setReponses(lireReponses());
    setPret(true);
  }, []);

  const modifier = useCallback((patch: Partial<Reponses>) => {
    setReponses((precedent) => {
      const suivant = { ...precedent, ...patch };
      ecrireReponses(suivant);
      return suivant;
    });
  }, []);

  return { reponses, modifier, pret };
}

/** Ajoute ou retire une valeur d'une liste — le geste de base des choix multiples. */
export function bascule<T>(liste: T[], valeur: T, max?: number): T[] {
  if (liste.includes(valeur)) return liste.filter((v) => v !== valeur);
  if (max && liste.length >= max) return liste;
  return [...liste, valeur];
}
