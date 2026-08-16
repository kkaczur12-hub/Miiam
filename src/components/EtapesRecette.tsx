"use client";

import Link from "next/link";
import { useAbonne } from "@/lib/menu-client";
import type { Etape } from "@/lib/types";

/**
 * La préparation. C'est l'un des trois déclencheurs du mur de paiement —
 * mais on ne cache rien d'autre : la photo, les macros, le prix et les ingrédients
 * restent visibles. On montre la valeur avant de demander l'argent.
 */
export function EtapesRecette({
  etapes,
  astuce,
  titre,
}: {
  etapes: Etape[];
  astuce: string | null;
  titre: string;
}) {
  const abonne = useAbonne();

  if (!abonne) {
    return (
      <div className="mt-9">
        <h2 className="text-xl text-sapin">Préparation</h2>
        <div className="relative mt-3 overflow-hidden rounded-carte">
          {/* Un aperçu réel de la première étape : on prouve que le contenu existe. */}
          <div className="rounded-carte bg-carte px-4 py-5 shadow-carte">
            <div className="flex gap-3">
              <span className="chiffre flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-menthe text-sm text-sapin">
                1
              </span>
              <p className="text-texte">{etapes[0]?.texte ?? ""}</p>
            </div>
            <div className="mt-4 space-y-3 blur-[5px]" aria-hidden>
              {etapes.slice(1, 4).map((e) => (
                <div key={e.n} className="flex gap-3">
                  <span className="h-7 w-7 shrink-0 rounded-full bg-menthe" />
                  <p className="text-texte">{e.texte}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-creme to-transparent" />
        </div>

        <Link
          href={`/paywall?de=recette&titre=${encodeURIComponent(titre)}`}
          className="mt-4 flex h-14 w-full items-center justify-center rounded-full bg-sapin font-semibold text-creme"
        >
          Voir les étapes de la recette
        </Link>
        <p className="mt-3 text-center text-sm text-texte-doux">
          Résiliation en un clic, à tout moment.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-9">
      <h2 className="text-xl text-sapin">Préparation</h2>
      <ol className="mt-3 space-y-4 rounded-carte bg-carte px-4 py-5 shadow-carte">
        {etapes.map((e) => (
          <li key={e.n} className="flex gap-3">
            <span className="chiffre flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-menthe text-sm text-sapin">
              {e.n}
            </span>
            <p className="text-texte">{e.texte}</p>
          </li>
        ))}
      </ol>

      {astuce && (
        <div className="mt-4 flex items-start gap-2.5 rounded-douce bg-menthe px-4 py-3.5 text-[0.9375rem] text-sapin">
          <span className="text-lg leading-none">💡</span>
          <span>{astuce}</span>
        </div>
      )}
    </div>
  );
}
