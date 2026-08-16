"use client";

import { useFavoris } from "@/lib/favoris";

export function BoutonFavori({ slug, titre }: { slug: string; titre: string }) {
  const { favoris, basculer } = useFavoris();
  const actif = favoris.includes(slug);

  return (
    <button
      type="button"
      onClick={() => basculer(slug)}
      aria-pressed={actif}
      aria-label={actif ? `Retirer ${titre} des favoris` : `Ajouter ${titre} aux favoris`}
      className="flex h-10 w-10 items-center justify-center rounded-full bg-creme/90 text-sapin backdrop-blur transition-transform active:scale-90"
    >
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill={actif ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 20s-7-4.6-7-9.4A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7 2.6C19 15.4 12 20 12 20z" />
      </svg>
    </button>
  );
}
