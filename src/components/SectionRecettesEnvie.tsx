import Link from "next/link";
import { ApparitionScroll } from "@/components/ApparitionScroll";
import { Icone } from "@/components/Icones";
import type { RepasMaquette } from "@/components/MaquetteTelephone";
import { COULEUR_AMBIANCE } from "@/lib/couleurs";
import { euros } from "@/lib/courses";
import { LIBELLE_AMBIANCE } from "@/lib/types";

/**
 * De vraies recettes, tirées de la bibliothèque en base — jamais un prix ou un
 * temps inventé. Chaque carte pointe vers sa fiche recette : c'est aussi ce qui
 * relie la landing aux 520 pages indexées du sitemap.
 */
export function SectionRecettesEnvie({ recettes }: { recettes: RepasMaquette[] }) {
  if (recettes.length === 0) return null;

  return (
    <section className="mx-auto w-full max-w-3xl px-5 py-16 sm:px-8" aria-labelledby="recettes-titre">
      <h2 id="recettes-titre" className="text-[1.875rem] leading-tight text-sapin sm:text-[2.25rem]">
        Des repas que tu auras
        <br className="hidden sm:block" /> vraiment envie de cuisiner.
      </h2>
      <p className="mt-2 text-texte-doux">
        Des idées de repas pour la semaine, avec le prix par personne affiché tout de suite.
      </p>

      <ul className="mt-8 space-y-3">
        {recettes.map((r, i) => {
          const temps = r.temps_prep_min + r.temps_cuisson_min;
          return (
            <li key={r.slug}>
              <ApparitionScroll delai={i * 60}>
                <Link
                  href={`/recette/${r.slug}`}
                  className="flex items-center gap-3.5 rounded-carte bg-carte p-3 shadow-carte transition-transform active:scale-[0.985]"
                >
                  <span className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-creme-profond">
                    {r.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={r.image_url}
                        alt={r.titre}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-texte">{r.titre}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[0.8125rem] text-texte-doux">
                      <span className="flex items-center gap-1">
                        <Icone nom="horloge" className="h-3.5 w-3.5" />
                        {temps} min
                      </span>
                      {r.tags[0] && (
                        <span className={`rounded-full px-2 py-0.5 text-[0.75rem] font-medium ${COULEUR_AMBIANCE[r.tags[0]]}`}>
                          {LIBELLE_AMBIANCE[r.tags[0]]}
                        </span>
                      )}
                    </span>
                  </span>

                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="chiffre text-[1.1875rem] leading-none text-sapin">
                      {euros(r.cout_portion)}
                    </span>
                    <svg
                      viewBox="0 0 24 24"
                      className="h-4 w-4 text-texte-doux"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                    >
                      <path d="M9 18l6-6-6-6" />
                    </svg>
                  </span>
                </Link>
              </ApparitionScroll>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
