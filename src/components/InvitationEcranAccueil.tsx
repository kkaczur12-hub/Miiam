"use client";

import { useEffect, useState } from "react";
import { stockage } from "@/lib/stockage";

const CLE = "miam.invitation-accueil";

/**
 * L'ajout à l'écran d'accueil, proposé JUSTE APRÈS le premier menu, jamais avant.
 * L'argument est vrai et immédiat — retrouver sa liste au magasin — c'est pour ça
 * qu'il fonctionne. C'est aussi l'étape qui débloquera les notifications plus tard :
 * sur iPhone il faut passer par l'écran d'accueil.
 */
export function InvitationEcranAccueil() {
  const [visible, setVisible] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    if (stockage.getItem(CLE) === "vu") return;

    // Déjà installé : inutile de le demander.
    const installe =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (installe) return;

    const surMobile = window.matchMedia("(max-width: 820px)").matches;
    if (!surMobile) return;

    setIos(/iPhone|iPad|iPod/.test(window.navigator.userAgent));
    setVisible(true);
  }, []);

  if (!visible) return null;

  function fermer() {
    stockage.setItem(CLE, "vu");
    setVisible(false);
  }

  return (
    <div className="mt-6 flex items-start gap-3 rounded-carte bg-menthe px-4 py-4 animate-monte">
      <span className="text-2xl leading-none">📲</span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-sapin">Ajoute Miiam à ton écran d&apos;accueil</p>
        <p className="mt-0.5 text-[0.9375rem] leading-snug text-sapin/80">
          {ios
            ? "Touche Partager, puis « Sur l'écran d'accueil ». Tu retrouveras ta liste au magasin en une seconde."
            : "Menu du navigateur, puis « Installer l'application ». Tu retrouveras ta liste au magasin en une seconde."}
        </p>
      </div>
      <button
        type="button"
        onClick={fermer}
        aria-label="Masquer cette invitation"
        className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sapin/50"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
