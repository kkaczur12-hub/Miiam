"use client";

import Link from "next/link";
import { useAbonne } from "@/lib/menu-client";
import type { Etape } from "@/lib/types";

/**
 * La préparation. C'est l'un des trois déclencheurs du mur de paiement —
 * mais on ne cache rien d'autre : la photo, les macros, le prix et les ingrédients
 * restent visibles. On montre la valeur avant de demander l'argent.
 *
 * Le serveur n'envoie que la première étape à un visiteur non abonné : ce composant
 * ne peut donc pas révéler les suivantes, même en trafiquant l'état local.
 */
export function EtapesRecette({
  etapes,
  nbEtapes,
  astuce,
  titre,
}: {
  etapes: Etape[];
  nbEtapes: number;
  astuce: string | null;
  titre: string;
}) {
  const abonne = useAbonne();
  const complet = abonne && etapes.length === nbEtapes;

  if (!complet) {
    const manquantes = Math.max(0, nbEtapes - 1);
    return (
      <div className="mt-9">
        <h2 className="text-xl text-sapin">Préparation</h2>

        {/* Un aperçu réel de la première étape : on prouve que le contenu existe. */}
        <div className="mt-3 rounded-carte bg-carte px-4 py-5 shadow-carte">
          <div className="flex gap-3">
            <span className="chiffre flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-menthe text-sm text-sapin">
              1
            </span>
            <p className="text-texte">{etapes[0]?.texte ?? ""}</p>
          </div>

          <div className="mt-5 space-y-3" aria-hidden>
            {Array.from({ length: Math.min(3, manquantes) }, (_, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="h-7 w-7 shrink-0 rounded-full bg-menthe" />
                <span
                  className="h-3 rounded-full bg-creme-profond"
                  style={{ width: `${72 - i * 14}%` }}
                />
              </div>
            ))}
          </div>
        </div>

        <p className="mt-3 text-center text-sm text-texte-doux">
          {manquantes} étape{manquantes > 1 ? "s" : ""} restante
          {manquantes > 1 ? "s" : ""}, plus l&apos;astuce du chef.
        </p>

        <Link
          href={`/paywall?de=recette&titre=${encodeURIComponent(titre)}`}
          className="mt-3 flex h-14 w-full items-center justify-center rounded-full bg-sapin font-semibold text-creme"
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
