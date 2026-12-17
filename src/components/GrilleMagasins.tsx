"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { lireReponses, ecrireReponses } from "@/lib/reponses";
import { commencerParcoursMenu } from "@/lib/parcours-menu";
import { suivre } from "@/lib/suivi";
import type { Magasin } from "@/lib/types";

/**
 * Extension du fichier logo, par enseigne. Le défaut est le SVG ; on ne liste
 * ici que les enseignes pour lesquelles on n'a pas trouvé de vecteur propre.
 */
const EXTENSION: Record<string, string> = {};

/**
 * Premier écran du questionnaire. Un tap sur un logo suffit pour continuer.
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
  const [navigationEnCours, naviguer] = useTransition();
  const choixEnCours = useRef(false);
  const [choisi, setChoisi] = useState<string | null>(null);
  // Les enseignes dont le logo n'a pas pu être chargé : on retombe alors sur le
  // monogramme, jamais sur une icône d'image cassée.
  const [sansLogo, setSansLogo] = useState<Record<string, true>>({});

  useEffect(() => {
    // En cas de retour ou de transition interrompue, la grille redevient cliquable.
    if (navigationEnCours || choisi === null) return;
    choixEnCours.current = false;
    setChoisi(null);
  }, [choisi, navigationEnCours]);

  function choisir(id: string) {
    // Le ref agit dès le premier tap, même avant le rendu qui désactive les boutons.
    if (choixEnCours.current) return;
    choixEnCours.current = true;
    setChoisi(id);
    try {
      ecrireReponses({ ...lireReponses(), magasin: id });
    } catch {
      // Si le navigateur refuse les cookies, le choix reste dans le stockage client.
    }
    // Doublé en cookie : les pages rendues côté serveur (la fiche recette) doivent
    // pouvoir appliquer le coefficient de l'enseigne. Sans ça, un plat affiché à
    // 2,20 € dans le menu apparaît à 2,59 € sur sa fiche, et le prix perd toute crédibilité.
    try {
      document.cookie = `miam_magasin=${id}; path=/; max-age=31536000; samesite=lax`;
    } catch {
      // Les cookies ne doivent pas empêcher d'ouvrir la question suivante.
    }
    if (!retour) {
      commencerParcoursMenu();
      suivre("magasin");
    }
    naviguer(() => router.push(retour ?? "/q/1"));
  }

  return (
    <div className="grid grid-cols-3 gap-3" aria-busy={choisi !== null}>
      {magasins.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => choisir(m.id)}
          aria-label={`Faire mes courses chez ${m.nom}`}
          disabled={choisi !== null}
          className={`flex aspect-square flex-col items-center justify-center rounded-douce border bg-carte p-2 shadow-carte transition-all enabled:active:scale-[0.97] ${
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
