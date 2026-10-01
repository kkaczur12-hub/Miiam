"use client";

import { useEffect, useState } from "react";
import { Icone } from "@/components/Icones";

/**
 * Le bandeau d'annulation.
 *
 * Deux gestes du menu sont difficiles à défaire à la main, et ce sont justement les
 * deux qu'on fait par erreur :
 *
 *  - **« plus jamais ce plat »** est un filtre dur, définitif par construction. Sans
 *    annulation, un pouce qui glisse coûte une recette pour toujours, et il faut
 *    aller la repêcher dans l'écran des préférences — en supposant qu'on sache
 *    qu'il existe.
 *  - **« tout échanger »** remplace cinq plats d'un coup. Le défaire plat par plat
 *    est impossible ; on repose donc la réserve entière telle qu'elle était.
 *
 * Le bandeau s'efface au bout de huit secondes. Assez pour lire et réagir, assez
 * peu pour ne pas encombrer l'écran — et l'action reste réversible ailleurs, dans
 * les préférences, pour qui s'en aperçoit plus tard.
 */
const DUREE_MS = 8000;

export interface Annulable {
  message: string;
  annuler: () => void;
}

export function Annulation({
  action,
  onFini,
}: {
  action: Annulable | null;
  onFini: () => void;
}) {
  const [sortie, setSortie] = useState(false);

  useEffect(() => {
    if (!action) return;
    setSortie(false);
    const t = window.setTimeout(() => {
      setSortie(true);
      window.setTimeout(onFini, 250);
    }, DUREE_MS);
    return () => window.clearTimeout(t);
  }, [action, onFini]);

  if (!action) return null;

  return (
    <div
      role="status"
      className={`fixed inset-x-0 bottom-24 z-40 mx-auto flex w-[min(26rem,calc(100%-2rem))] items-center gap-3 rounded-full bg-sapin px-4 py-3 text-creme shadow-action transition-opacity duration-200 ${
        sortie ? "opacity-0" : "opacity-100"
      }`}
    >
      <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug">{action.message}</span>
      <button
        type="button"
        onClick={() => {
          action.annuler();
          onFini();
        }}
        className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-creme/15 px-4 py-2 text-[0.875rem] font-semibold"
      >
        <Icone nom="recharger" className="h-3.5 w-3.5" />
        Annuler
      </button>
    </div>
  );
}
