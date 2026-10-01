"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { BarreBas, Bouton } from "./Bouton";

export const NB_ETAPES = 7;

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
  peutContinuer = true,
  libelleSuivant = "Continuer",
}: {
  etape: number;
  question: string;
  aide?: string;
  rassurance?: string;
  children: ReactNode;
  suivant: () => void;
  peutContinuer?: boolean;
  libelleSuivant?: string;
}) {
  // Avant la première question, il y a le choix du magasin — sur `/commencer`,
  // pas sur `/`, qui est devenu la page de présentation. Renvoyer vers `/` ferait
  // sortir du tunnel quelqu'un qui voulait juste corriger son enseigne.
  const precedent = etape === 1 ? "/commencer" : `/q/${etape - 1}`;

  return (
    <div className="flex min-h-dvh flex-col">
      <BarreProgression etape={etape} />

      <div className="mx-auto w-full max-w-md flex-1 px-5 pb-32">
        <div className="flex h-12 items-center">
          {/* `replace` : revenir en arrière ne doit pas empiler une page de plus, sinon
              le bouton retour du téléphone, juste après, ramène… en avant. */}
          <Link
            href={precedent}
            replace
            aria-label="Revenir à la question précédente"
            className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-texte-doux transition-colors hover:bg-creme-profond"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </Link>
          <span className="ml-1 text-sm text-texte-doux tabular-nums">
            {etape} / {NB_ETAPES}
          </span>
        </div>

        <div key={etape} className="animate-monte">
          <h1 className="mt-3 text-[2rem] leading-[1.1] text-sapin">{question}</h1>
          {aide && <p className="mt-2 text-texte-doux">{aide}</p>}

          <div className="mt-7">{children}</div>

          {rassurance && <BlocRassurant>{rassurance}</BlocRassurant>}
        </div>
      </div>

      <BarreBas>
        <Bouton onClick={suivant} disabled={!peutContinuer}>
          {libelleSuivant}
        </Bouton>
      </BarreBas>
    </div>
  );
}

export function BarreProgression({ etape }: { etape: number }) {
  const pourcent = Math.round((etape / NB_ETAPES) * 100);
  return (
    <div className="sticky top-0 z-20 h-1 w-full bg-trait">
      <div
        className="h-full bg-sapin transition-[width] duration-500 ease-out"
        style={{ width: `${pourcent}%` }}
        role="progressbar"
        aria-valuenow={etape}
        aria-valuemin={1}
        aria-valuemax={NB_ETAPES}
        aria-label="Progression du questionnaire"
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
      <span>{children}</span>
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
      className={`flex w-full items-center gap-3.5 rounded-douce border px-4 py-4 text-left transition-all active:scale-[0.99] ${
        actif
          ? "border-sapin bg-menthe"
          : "border-trait bg-carte hover:border-menthe-trait"
      }`}
    >
      {emoji && <span className="text-2xl leading-none">{emoji}</span>}
      <span className="flex-1">
        <span className={`block font-semibold ${actif ? "text-sapin" : "text-texte"}`}>{titre}</span>
        {detail && <span className="block text-sm text-texte-doux">{detail}</span>}
      </span>
      <span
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
