import { Icone } from "@/components/Icones";
import { COULEUR_AMBIANCE } from "@/lib/couleurs";
import { euros } from "@/lib/courses";
import { LIBELLE_AMBIANCE, type Ambiance } from "@/lib/types";

export interface RepasMaquette {
  slug: string;
  titre: string;
  image_url: string | null;
  cout_portion: number;
  temps_prep_min: number;
  temps_cuisson_min: number;
  tags: Ambiance[];
}

/**
 * L'écran du menu, reconstruit en vrai balisage plutôt qu'en capture d'écran :
 * net à toute résolution, aucune image supplémentaire à charger. Le cadre est
 * dessiné en CSS pur (bordure épaisse, coins très arrondis, encoche) ; le
 * contenu à l'intérieur reprend fidèlement `CarteRepas` et l'en-tête de
 * `src/app/menu/page.tsx` — même hiérarchie, mêmes couleurs, prix réels.
 */
export function MaquetteTelephone({
  repas,
  cout,
}: {
  repas: RepasMaquette[];
  /** Le montant réel des courses de la semaine — celui de l'accroche, pas un autre. */
  cout: number;
}) {
  return (
    <div className="relative mx-auto w-[264px] shrink-0 sm:w-[288px]" aria-hidden>
      {/* Le cadre : bordure sombre épaisse, coins très arrondis, encoche haute. */}
      <div className="relative overflow-hidden rounded-[2.5rem] border-[10px] border-sapin-encre bg-creme shadow-[0_30px_60px_-20px_rgb(19_58_43/0.45)]">
        <div className="absolute left-1/2 top-0 z-10 h-5 w-28 -translate-x-1/2 rounded-b-2xl bg-sapin-encre" />

        {/* La barre d'état, factice : elle ancre l'illustration comme un vrai téléphone. */}
        <div className="flex items-center justify-between px-5 pb-1 pt-3 text-[0.6875rem] font-semibold text-sapin">
          <span>9:41</span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-sapin" />
            <span className="h-1.5 w-1.5 rounded-full bg-sapin" />
            <span className="h-2.5 w-4 rounded-[3px] border border-sapin" />
          </span>
        </div>

        <div className="max-h-[540px] overflow-hidden px-3.5 pb-4 pt-2">
          <p className="text-[0.5625rem] font-bold uppercase tracking-[0.18em] text-corail">
            Ta semaine est prête
          </p>
          <h2 className="mt-0.5 text-[1.375rem] leading-none text-sapin">bon appétit&nbsp;!</h2>

          {/* La carte de coût, comme sur l'écran du menu : le prix avant les plats.
              Le montant est celui de la semaine entière, le même que l'accroche du
              hero. Il était calculé ici comme la somme des quatre plats visibles, ce
              qui ne voulait rien dire et affichait 11 € à côté d'un titre annonçant
              53 € : deux chiffres qui se contredisent sur la même page valent moins
              que pas de chiffre du tout. La barre de progression, elle, a été retirée
              plutôt que corrigée — elle était remplie à 72 % en dur, sans budget de
              référence, donc elle donnait à un chiffre inventé l'apparence d'une mesure. */}
          <div className="mt-2.5 rounded-2xl bg-carte p-3 shadow-carte">
            <p className="text-[0.5625rem] font-bold uppercase tracking-wider text-texte-doux">
              Courses de la semaine
            </p>
            <p className="chiffre mt-0.5 text-[1.375rem] leading-none text-sapin">
              {euros(cout, 0)}
            </p>
          </div>

          <div className="mt-2.5 space-y-2">
            {repas.map((r) => (
              <div key={r.slug} className="flex items-center gap-2 rounded-2xl bg-carte p-1.5 shadow-carte">
                <span className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-creme-profond">
                  {r.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={r.image_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.75rem] font-semibold leading-tight text-texte">
                    {r.titre}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[0.625rem] text-texte-doux">
                    <Icone nom="horloge" className="h-2.5 w-2.5" />
                    {r.temps_prep_min + r.temps_cuisson_min} min
                    {r.tags[0] && (
                      <span className={`rounded-full px-1.5 py-[1px] font-medium ${COULEUR_AMBIANCE[r.tags[0]]}`}>
                        {LIBELLE_AMBIANCE[r.tags[0]]}
                      </span>
                    )}
                  </span>
                </span>
                <span className="chiffre shrink-0 text-[0.8125rem] text-sapin">
                  {euros(r.cout_portion)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
