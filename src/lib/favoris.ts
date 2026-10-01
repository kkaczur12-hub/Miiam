"use client";

import { useCallback, useEffect, useState } from "react";
import { stockage } from "./stockage";

const CLE = "miam.favoris";

/** Les favoris, par slug de recette. Rien à synchroniser tant qu'il n'y a pas de compte. */
export function lireFavoris(): string[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(stockage.getItem(CLE) ?? "[]");
  } catch {
    return [];
  }
}

export function useFavoris() {
  const [favoris, setFavoris] = useState<string[]>([]);

  useEffect(() => {
    setFavoris(lireFavoris());
    // Deux onglets ouverts, ou un aller-retour depuis une fiche recette :
    // on se resynchronise plutôt que d'afficher une liste périmée.
    const surStockage = (e: StorageEvent) => {
      if (e.key === CLE) setFavoris(lireFavoris());
    };
    window.addEventListener("storage", surStockage);
    return () => window.removeEventListener("storage", surStockage);
  }, []);

  const basculer = useCallback((slug: string) => {
    setFavoris((precedent) => {
      const suivant = precedent.includes(slug)
        ? precedent.filter((s) => s !== slug)
        : [...precedent, slug];
      stockage.setItem(CLE, JSON.stringify(suivant));
      return suivant;
    });
  }, []);

  return { favoris, basculer };
}
