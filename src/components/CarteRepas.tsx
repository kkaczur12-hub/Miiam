"use client";

import Link from "next/link";
import { COULEUR_AMBIANCE } from "@/lib/couleurs";
import { euros } from "@/lib/courses";
import { LIBELLE_AMBIANCE, LIBELLE_CRENEAU, type Creneau, type Recipe } from "@/lib/types";

/**
 * Un repas dans la journée : sa photo, son titre, ses étiquettes, son temps
 * et surtout **son prix par personne**. Le prix est sur chaque plat, c'est le
 * fil rouge de tout le produit.
 */
export function CarteRepas({
  recette,
  creneau,
  origine,
  onChanger,
}: {
  recette: Recipe;
  creneau: Creneau;
  origine: "cuisine" | "reste";
  onChanger?: () => void;
}) {
  const temps = recette.temps_prep_min + recette.temps_cuisson_min;

  return (
    <div className="flex gap-3.5 py-3.5">
      <Link href={`/recette/${recette.slug}`} className="shrink-0">
        <Vignette recette={recette} />
      </Link>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-wider text-texte-doux">
          <span>{LIBELLE_CRENEAU[creneau]}</span>
          {origine === "reste" && (
            <span className="rounded-full bg-menthe px-2 py-0.5 normal-case tracking-normal text-sapin">
              Reste de la veille
            </span>
          )}
        </div>

        <Link href={`/recette/${recette.slug}`} className="mt-0.5 block">
          <h3 className="text-[1.0625rem] font-semibold leading-snug text-texte">
            {recette.titre}
          </h3>
        </Link>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-texte-doux">
          <span className="chiffre text-[0.9375rem] text-sapin">
            {euros(recette.cout_portion)}
            <span className="ml-0.5 font-normal text-texte-doux">/ pers.</span>
          </span>
          <span>·</span>
          <span>{origine === "reste" ? "À réchauffer" : `${temps} min`}</span>
          {recette.tags.slice(0, 1).map((t) => (
            <span
              key={t}
              className={`rounded-full px-2 py-0.5 text-[0.75rem] font-medium ${COULEUR_AMBIANCE[t]}`}
            >
              {LIBELLE_AMBIANCE[t]}
            </span>
          ))}
        </div>

        {/* Un plat repris de la veille ne se change pas seul : on changerait le dîner d'hier. */}
        {onChanger && origine === "cuisine" && (
          <button
            type="button"
            onClick={onChanger}
            className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-trait bg-carte px-3 py-1.5 text-[0.8125rem] font-medium text-texte-doux transition-colors active:bg-creme-profond"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 0 1 15.5-6.2M21 12a9 9 0 0 1-15.5 6.2" />
              <path d="M19 3v5h-5M5 21v-5h5" />
            </svg>
            Changer
          </button>
        )}
      </div>
    </div>
  );
}

/** Format vertical, coins arrondis — une seule ligne visuelle pour les 500 photos. */
function Vignette({ recette }: { recette: Recipe }) {
  if (recette.image_url) {
    return (
      // Image locale servie depuis /public : pas d'optimisation Next nécessaire,
      // les fichiers sont déjà en 768x1024 et servis par le CDN.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={recette.image_url}
        alt={recette.titre}
        loading="lazy"
        className="h-[92px] w-[69px] rounded-xl object-cover"
      />
    );
  }
  return (
    <div className="flex h-[92px] w-[69px] items-center justify-center rounded-xl bg-creme-profond text-2xl">
      🍽️
    </div>
  );
}
