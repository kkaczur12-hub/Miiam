"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

/**
 * Fait apparaître son contenu en fondu et légère montée à l'entrée dans l'écran,
 * via `IntersectionObserver` — aucune bibliothèque d'animation.
 *
 * Le contenu est bien présent dans le HTML avant le déclenchement, seulement
 * transparent : un moteur de recherche le lit normalement.
 *
 * **Trois garde-fous, et chacun répare une façon de laisser un écran blanc.**
 * C'est le risque propre à ce motif : ce qui rend le contenu visible est du
 * JavaScript, donc tout ce qui empêche ce JavaScript de conclure laisse la page
 * vide — et une page vide, c'est un visiteur perdu, pas une animation ratée.
 *
 * 1. `threshold: 0` et non 0,15. Le seuil est une fraction de la CIBLE visible :
 *    une section plus haute que l'écran ne peut jamais atteindre 15 % — le ratio
 *    plafonne à hauteur d'écran divisée par hauteur de section. Avec 0,15, toute
 *    section dépassant ~6,7 fois la hauteur de l'écran restait invisible pour
 *    toujours. Avec 0, l'apparition se déclenche au premier pixel visible.
 * 2. Repli si `IntersectionObserver` n'existe pas : on affiche immédiatement.
 * 3. Minuterie de sécurité à 1,2 s : si rien ne s'est déclenché — onglet en
 *    arrière-plan au chargement, arrivée directe sur une ancre en milieu de page,
 *    observateur qui ne rend jamais la main — on affiche quand même.
 */
export function ApparitionScroll({
  children,
  className = "",
  delai = 0,
}: {
  children: ReactNode;
  className?: string;
  delai?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const observateur = new IntersectionObserver(
      ([entree]) => {
        if (entree.isIntersecting) {
          setVisible(true);
          observateur.disconnect();
        }
      },
      { threshold: 0, rootMargin: "0px 0px -8% 0px" }
    );
    observateur.observe(el);

    const secours = setTimeout(() => {
      setVisible(true);
      observateur.disconnect();
    }, 1200);

    return () => {
      clearTimeout(secours);
      observateur.disconnect();
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`${visible ? "animate-monte" : "opacity-0"} ${className}`}
      style={delai ? { animationDelay: `${delai}ms` } : undefined}
    >
      {children}
    </div>
  );
}
