"use client";

import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Le bouton du produit : pleine largeur, en bas de l'écran, atteignable au pouce.
 * Il n'existe pas de variante « petit bouton en haut à droite » — c'est voulu.
 */

const BASE =
  "w-full h-14 rounded-full font-semibold text-[1.0625rem] flex items-center justify-center gap-2 " +
  "transition-[transform,background-color,opacity] active:scale-[0.985] disabled:opacity-40 disabled:pointer-events-none";

const VARIANTES = {
  principal: "bg-sapin text-creme hover:bg-sapin-clair",
  secondaire: "bg-carte text-sapin border border-trait hover:bg-creme-profond",
  fantome: "text-texte-doux hover:text-texte",
} as const;

type Variante = keyof typeof VARIANTES;

export function Bouton({
  children,
  onClick,
  disabled,
  variante = "principal",
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variante?: Variante;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${BASE} ${VARIANTES[variante]}`}
    >
      {children}
    </button>
  );
}

export function BoutonLien({
  children,
  href,
  variante = "principal",
}: {
  children: ReactNode;
  href: string;
  variante?: Variante;
}) {
  return (
    <Link href={href} className={`${BASE} ${VARIANTES[variante]}`}>
      {children}
    </Link>
  );
}

/**
 * La barre du bas, fixée à l'écran. Le contenu de la page doit prévoir
 * `pb-28` pour ne pas passer dessous.
 */
export function BarreBas({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 zone-sure px-5 pt-3 bg-creme/85 backdrop-blur-md shadow-flottant">
      <div className="mx-auto w-full max-w-md">{children}</div>
    </div>
  );
}
