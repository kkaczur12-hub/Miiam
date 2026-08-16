"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BarreOnglets } from "@/components/BarreOnglets";
import { euros } from "@/lib/courses";
import { useFavoris } from "@/lib/favoris";
import { LIBELLE_AMBIANCE } from "@/lib/types";

interface RecetteFavorite {
  slug: string;
  titre: string;
  temps_prep_min: number;
  temps_cuisson_min: number;
  tags: (keyof typeof LIBELLE_AMBIANCE)[];
  kcal_portion: number;
  proteines_portion: number;
  cout_portion: number;
  image_url: string | null;
}

export default function Favoris() {
  const { favoris, basculer } = useFavoris();
  const [recettes, setRecettes] = useState<RecetteFavorite[] | null>(null);

  useEffect(() => {
    if (favoris.length === 0) {
      setRecettes([]);
      return;
    }
    fetch(`/api/recettes?slugs=${favoris.join(",")}`)
      .then((r) => r.json())
      .then((j) => setRecettes(j.recettes));
  }, [favoris]);

  return (
    <>
      <main className="mx-auto w-full max-w-md px-5 pb-32 pt-6">
        <h1 className="text-[2rem] leading-tight text-sapin">Favoris</h1>

        {recettes === null && <p className="mt-6 text-texte-doux">…</p>}

        {recettes?.length === 0 && (
          <div className="mt-10 text-center">
            <p className="text-texte-doux">
              Aucun favori pour l&apos;instant. Touche le cœur sur une recette pour la
              retrouver ici.
            </p>
            <Link
              href="/menu"
              className="mt-6 inline-flex h-12 items-center justify-center rounded-full bg-sapin px-6 font-semibold text-creme"
            >
              Voir mon menu
            </Link>
          </div>
        )}

        <div className="mt-6 space-y-3">
          {recettes?.map((r) => (
            <div key={r.slug} className="flex items-center gap-3.5 rounded-carte bg-carte p-3 shadow-carte">
              <Link href={`/recette/${r.slug}`} className="shrink-0">
                {r.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.image_url} alt={r.titre} className="h-[76px] w-[57px] rounded-lg object-cover" />
                ) : (
                  <div className="flex h-[76px] w-[57px] items-center justify-center rounded-lg bg-creme-profond text-xl">
                    🍽️
                  </div>
                )}
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/recette/${r.slug}`}>
                  <h2 className="font-semibold leading-snug text-texte">{r.titre}</h2>
                </Link>
                <p className="mt-1 text-sm text-texte-doux">
                  <span className="chiffre text-sapin">{euros(r.cout_portion)}</span> ·{" "}
                  {r.temps_prep_min + r.temps_cuisson_min} min ·{" "}
                  {Math.round(r.kcal_portion)} kcal
                </p>
                {r.tags[0] && (
                  <span className="mt-1 inline-block rounded-full bg-creme-profond px-2 py-0.5 text-[0.75rem] text-texte-doux">
                    {LIBELLE_AMBIANCE[r.tags[0]]}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => basculer(r.slug)}
                aria-label={`Retirer ${r.titre} des favoris`}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sapin"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                  <path d="M12 20s-7-4.6-7-9.4A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7 2.6C19 15.4 12 20 12 20z" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      </main>

      <BarreOnglets />
    </>
  );
}
