"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

/**
 * Fait apparaître son contenu en fondu + légère montée quand il entre dans le
 * viewport, via `IntersectionObserver` — aucune bibliothèque d'animation.
 *
 * Le contenu existe déjà dans le HTML avant le déclenchement (juste à `opacity-0`) :
 * un moteur de recherche ou un navigateur sans JavaScript le lit quand même.
 *
 * `prefers-reduced-motion` n'a rien à faire ici : la règle globale de `globals.css`
 * ramène déjà `animation-duration` à 0.01ms, donc l'apparition devient instantanée
 * sans qu'on ait besoin de dupliquer la logique.
 */
export function ApparitionScroll({
  children,
  className = "",
  delai = 0,
}: {
  children: ReactNode;
  className?: string;
  delai?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observateur = new IntersectionObserver(
      ([entree]) => {
        if (entree.isIntersecting) {
          setVisible(true);
          observateur.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -10% 0px" }
    );
    observateur.observe(el);
    return () => observateur.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`${visible ? "animate-monte" : "opacity-0"} ${className}`}
      style={delai ? { animationDelay: `${delai}ms` } : undefined}
    >
      {children}
    </div>
  );
}
