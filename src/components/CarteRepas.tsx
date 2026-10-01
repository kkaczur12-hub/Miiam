"use client";

import Link from "next/link";
import { Icone } from "@/components/Icones";
import { COULEUR_AMBIANCE } from "@/lib/couleurs";
import { euros } from "@/lib/courses";
import { ABREGE_CRENEAU, LIBELLE_AMBIANCE, LIBELLE_CRENEAU, type Creneau, type Recipe } from "@/lib/types";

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
  proposition,
  onEchanger,
  onRefuser,
  occupe = false,
}: {
  recette: Recipe;
  creneau: Creneau;
  origine: "cuisine" | "reste";
  foyer?: number;
  onChanger?: () => void;
  /** L'équivalent moins cher, quand il en existe un qui vaille le geste. */
  proposition?: { titre: string; economie: number };
  onEchanger?: () => void;
  onRefuser?: () => void;
  /**
   * Un menu est en train de se recalculer. Les trois boutons de la carte se
   * désactivent : sans cela, le geste ne donne aucun signe et se fait deux fois —
   * deux plats bannis au lieu d'un, deux crans d'un coup dans les équivalents.
   */
  occupe?: boolean;
}) {
  const temps = recette.temps_prep_min + recette.temps_cuisson_min;
  // Un plat repris de la veille ne s'échange pas seul : on toucherait au dîner d'hier.
  const echangeable = proposition && onEchanger && origine === "cuisine";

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

          {/* Chaque élément de cette ligne reste d'un bloc, quitte à passer à la ligne
              entier : sur un téléphone, « à réchauffer », « 2 pers. » et le prix se
              cassaient chacun en deux, et « 1,55 » se retrouvait sans son « € ». */}
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1 whitespace-nowrap text-[0.8125rem] text-texte-doux">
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

      {/* L'échange qui fait baisser la note. Le montant annoncé est celui que la
          liste de courses perd vraiment — pas un écart de prix au portion. */}
      {echangeable && (
        <button
          type="button"
          onClick={onEchanger}
          disabled={occupe}
          className="flex min-h-11 w-full items-center gap-2 border-t border-menthe-trait bg-menthe/70 px-3.5 py-2.5 text-left transition-colors active:bg-menthe"
        >
          <Icone nom="flecheBas" className="h-4 w-4 shrink-0 text-vert-vif" />
          <span className="min-w-0 flex-1 text-[0.8125rem] leading-snug text-texte">
            <span className="font-semibold text-vert-vif">
              {euros(proposition!.economie)} de moins
            </span>{" "}
            avec «&nbsp;{proposition!.titre}&nbsp;»
          </span>
          <span className="shrink-0 rounded-full bg-vert-vif px-3 py-1 text-[0.75rem] font-semibold text-creme">
            Échanger
          </span>
        </button>
      )}

      {/* Un plat repris de la veille ne se change pas seul : on changerait le dîner d'hier. */}
      {onChanger && origine === "cuisine" && (
        <div className="flex border-t border-trait">
          <button
            type="button"
            onClick={onChanger}
            disabled={occupe}
            className="flex flex-1 min-h-11 items-center justify-center gap-1.5 py-2.5 text-[0.8125rem] font-medium text-texte-doux transition-colors active:bg-creme"
          >
            <Icone nom="recharger" className="h-3.5 w-3.5" />
            Changer
          </button>
          {onRefuser && (
            <button
              type="button"
              onClick={onRefuser}
              disabled={occupe}
              // Un refus est définitif : on le dit au survol comme au lecteur d'écran,
              // pour que personne ne le découvre après coup.
              title="Ce plat ne te sera plus jamais proposé"
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 border-l border-trait py-2.5 text-[0.8125rem] font-medium text-texte-doux transition-colors active:bg-creme"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
              Plus jamais
            </button>
          )}
        </div>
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
        // Les dimensions réelles du fichier : sans elles, le navigateur réserve
        // zéro pixel et toute la liste sursaute à mesure que les photos arrivent.
        width={768}
        height={1024}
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
