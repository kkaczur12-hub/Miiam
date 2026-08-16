"use client";

import Link from "next/link";
import { Icone } from "@/components/Icones";
import { COULEUR_AMBIANCE } from "@/lib/couleurs";
import { euros } from "@/lib/courses";
import { LIBELLE_AMBIANCE, LIBELLE_CRENEAU, type Creneau, type Recipe } from "@/lib/types";

const ABREGE_CRENEAU: Record<Creneau, string> = {
  petit_dejeuner: "PETIT-DÉJ",
  dejeuner: "DÉJEUNER",
  diner: "DÎNER",
};

/**
 * Un repas de la semaine, en carte pleine.
 *
 * La photo prend toute la hauteur à gauche et porte l'étiquette du créneau : c'est
 * elle qu'on voit en premier en faisant défiler, et une image de 69 px perdue dans
 * une ligne de texte ne donne envie de rien. À droite, dans l'ordre où on les
 * cherche : le titre, les étiquettes colorées, le temps, puis **le prix par
 * personne en gros**. Le prix est sur chaque plat — c'est le fil rouge du produit.
 */
export function CarteRepas({
  recette,
  creneau,
  origine,
  foyer = 1,
  onChanger,
}: {
  recette: Recipe;
  creneau: Creneau;
  origine: "cuisine" | "reste";
  foyer?: number;
  onChanger?: () => void;
}) {
  const temps = recette.temps_prep_min + recette.temps_cuisson_min;

  return (
    <article className="overflow-hidden rounded-carte bg-carte shadow-carte">
      <div className="flex">
        <Link href={`/recette/${recette.slug}`} className="relative shrink-0">
          <Vignette recette={recette} />
          <span className="absolute left-2 top-2 rounded-full bg-sapin/85 px-2 py-0.5 text-[0.5625rem] font-bold tracking-wider text-creme backdrop-blur">
            {ABREGE_CRENEAU[creneau]}
          </span>
        </Link>

        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 px-3.5 py-3">
          <Link href={`/recette/${recette.slug}`}>
            <h3 className="text-[1.0625rem] font-semibold leading-tight text-texte">
              {recette.titre}
            </h3>
          </Link>

          <div className="flex flex-wrap items-center gap-1.5">
            {origine === "reste" && (
              <span className="rounded-full bg-menthe px-2 py-0.5 text-[0.75rem] font-medium text-sapin">
                Reste de la veille
              </span>
            )}
            {recette.tags.slice(0, 2).map((t) => (
              <span
                key={t}
                className={`rounded-full px-2 py-0.5 text-[0.75rem] font-medium ${COULEUR_AMBIANCE[t]}`}
              >
                {LIBELLE_AMBIANCE[t]}
              </span>
            ))}
          </div>

          <div className="flex items-end gap-3 text-[0.8125rem] text-texte-doux">
            <span className="flex items-center gap-1">
              <Icone nom="horloge" className="h-3.5 w-3.5" />
              {origine === "reste" ? "à réchauffer" : `${temps} min`}
            </span>
            <span className="flex items-center gap-1">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="8.5" r="3.5" />
                <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
              </svg>
              {foyer} pers.
            </span>
            <span className="chiffre ml-auto text-[1.125rem] leading-none text-sapin">
              {euros(recette.cout_portion)}
            </span>
          </div>
        </div>
      </div>

      {/* Un plat repris de la veille ne se change pas seul : on changerait le dîner d'hier. */}
      {onChanger && origine === "cuisine" && (
        <button
          type="button"
          onClick={onChanger}
          className="flex w-full items-center justify-center gap-1.5 border-t border-trait py-2.5 text-[0.8125rem] font-medium text-texte-doux transition-colors active:bg-creme"
        >
          <Icone nom="recharger" className="h-3.5 w-3.5" />
          Changer ce plat
        </button>
      )}
    </article>
  );
}

/** Format vertical, coins arrondis — une seule ligne visuelle pour les 520 photos. */
function Vignette({ recette }: { recette: Recipe }) {
  if (recette.image_url) {
    return (
      // Image locale servie depuis /public : déjà en 768×1024, pas d'optimisation nécessaire.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={recette.image_url}
        alt={recette.titre}
        loading="lazy"
        className="h-full min-h-[112px] w-[104px] object-cover"
      />
    );
  }
  return (
    <div className="flex h-full min-h-[112px] w-[104px] items-center justify-center bg-creme-profond text-2xl">
      🍽️
    </div>
  );
}
