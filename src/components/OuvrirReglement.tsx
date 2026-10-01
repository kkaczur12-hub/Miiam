"use client";

import { useEffect, useRef } from "react";

/**
 * Ouvre le règlement replié quand on arrive par un lien « règlement »
 * (`/concours#reglement`) : un lien qui mène à un bloc fermé laisse croire qu'il
 * n'y a rien derrière. Tous les navigateurs ne l'ouvrent pas d'eux-mêmes.
 */
export function OuvrirReglement() {
  const repere = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const ouvrir = () => {
      if (window.location.hash !== "#reglement") return;
      const details = repere.current?.closest("details");
      if (details) {
        details.open = true;
        details.scrollIntoView({ block: "start" });
      }
    };
    ouvrir();
    window.addEventListener("hashchange", ouvrir);
    return () => window.removeEventListener("hashchange", ouvrir);
  }, []);
  return <span ref={repere} hidden />;
}
