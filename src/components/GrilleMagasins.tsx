"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { lireReponses, ecrireReponses } from "@/lib/reponses";
import type { Magasin } from "@/lib/types";

/**
 * Écran 1. La page d'accueil EST le choix du magasin : pas de présentation,
 * pas de navigation. On touche un logo et on est parti.
 *
 * Les enseignes gardent leur vraie couleur sur une carte blanche. C'est le seul
 * endroit du produit où la palette est brisée, et c'est voulu : ce sont les
 * repères de la vraie vie.
 */
export function GrilleMagasins({ magasins }: { magasins: Magasin[] }) {
  const router = useRouter();
  const [choisi, setChoisi] = useState<string | null>(null);

  function choisir(id: string) {
    setChoisi(id);
    ecrireReponses({ ...lireReponses(), magasin: id });
    // Doublé en cookie : les pages rendues côté serveur (la fiche recette) doivent
    // pouvoir appliquer le coefficient de l'enseigne. Sans ça, un plat affiché à
    // 2,20 € dans le menu apparaît à 2,59 € sur sa fiche, et le prix perd toute crédibilité.
    document.cookie = `miam_magasin=${id}; path=/; max-age=31536000; samesite=lax`;
    // Un battement pour que la sélection soit visible avant la transition.
    setTimeout(() => router.push("/q/1"), 160);
  }

  return (
    <div className="grid grid-cols-3 gap-3">
      {magasins.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => choisir(m.id)}
          aria-label={`Faire mes courses chez ${m.nom}`}
          className={`flex aspect-square flex-col items-center justify-center rounded-douce border bg-carte p-2 shadow-carte transition-all active:scale-[0.97] ${
            choisi === m.id ? "border-sapin ring-2 ring-sapin" : "border-trait"
          }`}
        >
          <span
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[0.9375rem] font-bold"
            style={{ backgroundColor: m.couleur, color: m.couleur_texte }}
          >
            {initiales(m.nom)}
          </span>
          <span className="mt-2 text-center text-[0.8125rem] font-semibold leading-tight text-texte">
            {m.nom}
          </span>
        </button>
      ))}
    </div>
  );
}

/** Le monogramme de l'enseigne, faute d'avoir le droit d'utiliser le vrai logo. */
function initiales(nom: string) {
  const mots = nom.replace(/[.]/g, " ").split(/\s+/).filter(Boolean);
  if (mots.length >= 2) return (mots[0][0] + mots[1][0]).toUpperCase();
  return nom.slice(0, 2).toUpperCase();
}
