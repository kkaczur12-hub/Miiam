"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { lireReponses, ecrireReponses } from "@/lib/reponses";
import { suivre } from "@/lib/suivi";
import type { Magasin } from "@/lib/types";

/**
 * Extension du fichier logo, par enseigne. Le défaut est le SVG ; on ne liste
 * ici que les enseignes pour lesquelles on n'a pas trouvé de vecteur propre.
 */
const EXTENSION: Record<string, string> = {};

/**
 * Écran 1. La page d'accueil EST le choix du magasin : pas de présentation,
 * pas de navigation. On touche un logo et on est parti.
 *
 * Les enseignes gardent leur vraie couleur sur une carte blanche. C'est le seul
 * endroit du produit où la palette est brisée, et c'est voulu : ce sont les
 * repères de la vraie vie.
 */
export function GrilleMagasins({
  magasins,
  retour,
}: {
  magasins: Magasin[];
  /**
   * Où revenir après le choix. Changer d'enseigne depuis le compte ou les préférences
   * relançait tout le questionnaire, alors qu'on voulait juste changer de magasin.
   */
  retour?: string;
}) {
  const router = useRouter();
  const [choisi, setChoisi] = useState<string | null>(null);
  // Les enseignes dont le logo n'a pas pu être chargé : on retombe alors sur le
  // monogramme, jamais sur une icône d'image cassée.
  const [sansLogo, setSansLogo] = useState<Record<string, true>>({});

  function choisir(id: string) {
    setChoisi(id);
    try {
      ecrireReponses({ ...lireReponses(), magasin: id });
    } catch {
      // Stockage bloqué (navigation privée stricte) : le cookie ci-dessous porte
      // quand même le choix, et le tunnel ne doit pas mourir sur son premier écran.
    }
    // Doublé en cookie : les pages rendues côté serveur (la fiche recette) doivent
    // pouvoir appliquer le coefficient de l'enseigne. Sans ça, un plat affiché à
    // 2,20 € dans le menu apparaît à 2,59 € sur sa fiche, et le prix perd toute crédibilité.
    document.cookie = `miam_magasin=${id}; path=/; max-age=31536000; samesite=lax`;
    if (!retour) suivre("magasin");
    // Un battement pour que la sélection soit visible avant la transition.
    setTimeout(() => router.push(retour ?? "/q/1"), 160);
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
          {sansLogo[m.id] ? (
            <span
              className="flex h-11 w-11 items-center justify-center rounded-xl text-[0.9375rem] font-bold"
              style={{ backgroundColor: m.couleur, color: m.couleur_texte }}
            >
              {initiales(m.nom)}
            </span>
          ) : (
            /* Les neuf logos ont des proportions incomparables : Lidl est un carré,
               Intermarché fait cinq fois plus large que haut. Contraindre la largeur
               les met tous à 44 px de large, donc les logotypes tombent à 8 px de haut
               et paraissent maigres à côté des carrés. On donne donc une BOÎTE commune
               et on laisse chacun s'y inscrire : les carrés sont limités par la hauteur,
               les larges par la largeur, et l'ensemble retrouve un poids visuel comparable. */
            <span className="flex h-10 w-full items-center justify-center px-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/logos/${m.id}.${EXTENSION[m.id] ?? "svg"}`}
                alt={m.nom}
                className="max-h-full max-w-full object-contain"
                onError={() => setSansLogo((s) => ({ ...s, [m.id]: true }))}
              />
            </span>
          )}
          <span className="mt-2 text-center text-[0.8125rem] font-semibold leading-tight text-texte">
            {m.nom}
          </span>
        </button>
      ))}
    </div>
  );
}

/** Le monogramme de l'enseigne, en repli si le logo ne se charge pas. */
function initiales(nom: string) {
  const mots = nom.replace(/[.]/g, " ").split(/\s+/).filter(Boolean);
  if (mots.length >= 2) return (mots[0][0] + mots[1][0]).toUpperCase();
  return nom.slice(0, 2).toUpperCase();
}
