"use client";

import { useEffect } from "react";
import { Mascotte } from "@/components/Mascotte";

/**
 * L'écran d'erreur. Sans lui, Next affiche sa page technique en anglais — sur du
 * trafic venu de TikTok, c'est un onglet fermé et un visiteur perdu pour de bon.
 */
export default function Erreur({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Le digest est le seul lien entre ce que voit la personne et les journaux
    // du serveur. On le trace côté navigateur pour pouvoir le recouper.
    console.error("[miiam]", error.digest ?? error.message);
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-8 text-center">
      {/* La mascotte endormie plutôt qu'un emoji de poêle : un emoji est rendu
          différemment sur chaque système, et celui-ci parlait de cuisine brûlée quand
          l'écran parle d'une panne. Un personnage qui dort dit « ça reviendra ». */}
      <Mascotte pose="dort" taille="grande" />
      <h1 className="mt-6 text-[1.75rem] leading-tight text-sapin">
        Quelque chose a brûlé
      </h1>
      <p className="mt-2 max-w-xs text-texte-doux">
        Ce n&apos;est pas de ta faute. Réessaie, ça repart en général du premier coup.
      </p>

      <button
        type="button"
        onClick={reset}
        className="action mt-8 flex h-14 w-full max-w-xs items-center justify-center rounded-full font-semibold text-creme"
      >
        Réessayer
      </button>
      <a
        href="/"
        className="mt-3 py-2 text-[0.9375rem] text-texte-doux underline underline-offset-4"
      >
        Repartir de zéro
      </a>
    </main>
  );
}
