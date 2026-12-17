"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { BarreBas, Bouton } from "./Bouton";

import { NB_ETAPES } from "@/lib/types";

export { NB_ETAPES };

export type NavigationQuestion = {
  suivant: () => void;
  revenir: () => void;
  navigationEnCours: boolean;
};

/**
 * Le gabarit de tout le questionnaire : une barre de progression fine en haut,
 * UNE question, les choix, et le bouton en bas. Rien d'autre n'a le droit d'exister
 * sur ces écrans — pas de navigation, pas de logo cliquable, pas de pied de page.
 */
export function EcranQuestion({
  etape,
  question,
  aide,
  rassurance,
  children,
  suivant,
  revenir,
  navigationEnCours,
  peutContinuer = true,
  libelleSuivant = "Continuer",
  pourquoiBloque,
}: {
  etape: number;
  question: string;
  aide?: string;
  rassurance?: string;
  children: ReactNode;
  peutContinuer?: boolean;
  libelleSuivant?: string;
  pourquoiBloque?: string;
} & NavigationQuestion) {
  // Avant la première question, il y a le choix du magasin — sur `/commencer`,
  // pas sur `/`, qui est devenu la page de présentation. Renvoyer vers `/` ferait
  // sortir du tunnel quelqu'un qui voulait juste corriger son enseigne.
  const precedent = etape === 1 ? "/commencer" : `/q/${etape - 1}`;
  const titre = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    titre.current?.focus({ preventScroll: true });
  }, [etape]);

  return (
    <main className="flex min-h-dvh min-w-0 flex-col" aria-busy={navigationEnCours}>
      <BarreProgression etape={etape} />

      <div className="mx-auto w-full min-w-0 max-w-md flex-1 px-5 pb-[calc(9rem+env(safe-area-inset-bottom))]">
        <div className="flex h-12 items-center">
          <Link
            href={precedent}
            onNavigate={(event) => {
              event.preventDefault();
              revenir();
            }}
            aria-disabled={navigationEnCours || undefined}
            aria-label={etape === 1 ? "Revenir au choix du magasin" : "Revenir à la question précédente"}
            className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-texte-doux transition-colors hover:bg-creme-profond aria-disabled:opacity-50"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </Link>
          <span className="ml-1 text-sm text-texte-doux tabular-nums" aria-hidden="true">
            Étape {etape} sur {NB_ETAPES}
          </span>
        </div>

        <div key={etape} className="animate-monte">
          <h1 ref={titre} tabIndex={-1} className="mt-3 text-[2rem] leading-[1.1] text-sapin focus:outline-none">
            {question}
          </h1>
          {aide && <p className="mt-2 text-texte-doux">{aide}</p>}

          <div className="mt-7">{children}</div>

          {rassurance && <BlocRassurant>{rassurance}</BlocRassurant>}
        </div>
      </div>

      <BarreBas>
        {!peutContinuer && pourquoiBloque && (
          <p className="mb-1.5 text-center text-sm text-texte-doux">{pourquoiBloque}</p>
        )}
        <Bouton onClick={suivant} disabled={!peutContinuer || navigationEnCours}>
          {navigationEnCours ? "Un instant…" : libelleSuivant}
        </Bouton>
      </BarreBas>
    </main>
  );
}

export function BarreProgression({ etape }: { etape: number }) {
  const pourcent = Math.round((etape / NB_ETAPES) * 100);
  return (
    <div
      className="sticky top-0 z-20 h-1 w-full shrink-0 bg-trait"
      role="progressbar"
      aria-valuenow={etape}
      aria-valuemin={0}
      aria-valuemax={NB_ETAPES}
      aria-valuetext={`Étape ${etape} sur ${NB_ETAPES}`}
      aria-label="Progression du questionnaire"
    >
      <div
        className="h-full bg-sapin transition-[width] duration-500 ease-out"
        style={{ width: `${pourcent}%` }}
      />
    </div>
  );
}

/** Le bloc vert pâle sous les questions qui inquiètent. Un seul accent dans tout le produit. */
export function BlocRassurant({ children }: { children: ReactNode }) {
  return (
    <div className="mt-6 flex items-start gap-2.5 rounded-douce bg-menthe px-4 py-3.5 text-[0.9375rem] text-sapin">
      <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 6L9 17l-5-5" />
      </svg>
      <span className="min-w-0">{children}</span>
    </div>
  );
}

/**
 * La carte de choix : grosse, tactile, avec une pastille de sélection à droite.
 * Carrée pour un choix unique, arrondie pour un choix multiple — la forme dit la règle.
 */
export function Choix({
  actif,
  onClick,
  titre,
  detail,
  emoji,
  multiple = false,
}: {
  actif: boolean;
  onClick: () => void;
  titre: string;
  detail?: string;
  emoji?: string;
  multiple?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={actif}
      className={`flex min-h-14 w-full min-w-0 items-center gap-3.5 rounded-douce border px-4 py-3.5 text-left transition-[transform,background-color,border-color] active:scale-[0.99] ${
        actif
          ? "border-sapin bg-menthe"
          : "border-trait bg-carte hover:border-menthe-trait"
      }`}
    >
      {emoji && <span aria-hidden="true" className="w-7 shrink-0 text-center text-2xl leading-none">{emoji}</span>}
      <span className="min-w-0 flex-1">
        <span className={`block font-semibold ${actif ? "text-sapin" : "text-texte"}`}>{titre}</span>
        {detail && <span className="block text-sm text-texte-doux">{detail}</span>}
      </span>
      <span
        aria-hidden="true"
        className={`flex h-6 w-6 shrink-0 items-center justify-center border-2 transition-colors ${
          multiple ? "rounded-md" : "rounded-full"
        } ${actif ? "border-sapin bg-sapin text-creme" : "border-trait"}`}
      >
        {actif && (
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        )}
      </span>
    </button>
  );
}
