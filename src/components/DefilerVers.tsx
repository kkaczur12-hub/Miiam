"use client";

import type { MouseEvent, ReactNode } from "react";

/**
 * Un lien d'ancrage qui fait défiler la page en douceur — vers le bas pour
 * découvrir la suite depuis le hero, vers le haut pour revenir à la grille des
 * magasins depuis le rappel d'action final.
 *
 * On garde un vrai `href="#id"` : sans JavaScript, le lien saute quand même à
 * l'ancre, il perd juste le fondu. Si la personne a demandé moins de mouvement,
 * on saute directement plutôt que d'imposer un défilement animé.
 */
export function DefilerVers({
  cible,
  className,
  children,
  ariaLabel,
}: {
  cible: string;
  className?: string;
  children: ReactNode;
  ariaLabel?: string;
}) {
  function aller(e: MouseEvent<HTMLAnchorElement>) {
    const element = document.getElementById(cible);
    if (!element) return;
    e.preventDefault();
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollIntoView({ behavior: reduit ? "auto" : "smooth", block: "start" });
  }

  return (
    <a href={`#${cible}`} onClick={aller} className={className} aria-label={ariaLabel}>
      {children}
    </a>
  );
}
