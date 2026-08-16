"use client";

import { useState } from "react";

/**
 * Le logo d'une enseigne, avec repli sur une pastille de sa couleur.
 *
 * Les neuf logos ont des proportions incomparables — Lidl est un carré, Intermarché
 * fait cinq fois plus large que haut. On leur donne donc une boîte et chacun s'y
 * inscrit : les carrés sont limités par la hauteur, les larges par la largeur.
 * Contraindre la largeur mettrait les logotypes à 8 px de haut à côté des carrés.
 *
 * Les enseignes gardent leurs vraies couleurs. C'est le seul endroit du produit où
 * la palette est brisée, et c'est voulu : ce sont les repères de la vraie vie.
 */
export function LogoMagasin({
  id,
  nom,
  couleur,
  className = "h-5 w-8",
}: {
  id: string;
  nom: string;
  couleur?: string;
  className?: string;
}) {
  const [casse, setCasse] = useState(false);

  if (casse) {
    return (
      <span
        className={`${className} shrink-0 rounded`}
        style={{ backgroundColor: couleur ?? "var(--color-trait)" }}
        aria-label={nom}
      />
    );
  }

  return (
    <span className={`${className} flex shrink-0 items-center justify-center`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/logos/${id}.svg`}
        alt={nom}
        className="max-h-full max-w-full object-contain"
        onError={() => setCasse(true)}
      />
    </span>
  );
}
