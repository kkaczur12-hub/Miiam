"use client";

import { useState } from "react";

/**
 * D'où vient le prix affiché, et pourquoi il peut être plus bas.
 *
 * Tout le produit repose sur un chiffre. Un chiffre sans provenance, c'est une
 * affirmation ; avec sa provenance, c'est une estimation qu'on peut vérifier —
 * et la différence se joue au passage en caisse, c'est-à-dire exactement là où
 * la confiance se gagne ou se perd.
 *
 * Le fond du message est volontairement dans ce sens-là : nos prix sont des
 * moyennes sur de l'entrée et du milieu de gamme, donc **l'estimation est haute**.
 * En premier prix, en marque distributeur ou en promotion, la note réelle descend
 * nettement. Mieux vaut être bon en caisse que brillant à l'écran.
 */
export function NotePrix({ compact = false }: { compact?: boolean }) {
  const [ouvert, setOuvert] = useState(false);

  if (compact && !ouvert) {
    return (
      <button
        type="button"
        onClick={() => setOuvert(true)}
        className="mt-2 flex items-center gap-1.5 text-left text-[0.8125rem] text-texte-doux underline underline-offset-4"
      >
        Ce prix peut descendre selon ce que tu achètes
      </button>
    );
  }

  return (
    <div className="mt-3 rounded-douce bg-creme-profond px-4 py-3.5 text-[0.8125rem] leading-relaxed text-texte-doux">
      <p className="font-semibold text-texte">D&apos;où vient ce prix</p>
      <p className="mt-1">
        Ce sont des prix moyens constatés en France, sur des produits d&apos;entrée et de
        milieu de gamme, appliqués aux quantités exactes de tes recettes.
      </p>
      <p className="mt-2">
        <span className="font-semibold text-texte">C&apos;est une estimation haute.</span>{" "}
        En marque distributeur, en premier prix ou en promotion, la même liste revient
        souvent bien moins cher. À l&apos;inverse, du bio ou des marques nationales la
        feront monter.
      </p>
      {ouvert && compact && (
        <button
          type="button"
          onClick={() => setOuvert(false)}
          className="mt-2 underline underline-offset-4"
        >
          Masquer
        </button>
      )}
    </div>
  );
}
