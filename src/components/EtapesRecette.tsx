"use client";

import Link from "next/link";
import { Icone } from "@/components/Icones";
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
  slug,
}: {
  etapes: Etape[];
  nbEtapes: number;
  astuce: string | null;
  titre: string;
  slug: string;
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
          href="/debloquer"
          className="action mt-3 flex h-14 w-full items-center justify-center rounded-full font-semibold text-creme"
        >
          Débloquer la recette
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

      {/* L'entrée du mode mains libres. Elle n'apparaît qu'une fois la recette
          déverrouillée — la page /cuisine refait le contrôle côté serveur, mais
          proposer un bouton qui redirige vers le mur serait une fausse promesse. */}
      <Link
        href={`/recette/${slug}/cuisine`}
        className="action mt-3 flex items-center gap-3 rounded-full py-3 pl-5 pr-4 text-creme transition-transform active:scale-[0.985]"
      >
        <Icone nom="poele" className="h-6 w-6 shrink-0" />
        <span className="flex-1 text-left">
          <span className="block font-semibold">Cuisiner</span>
          <span className="block text-[0.8125rem] opacity-85">
            Une étape à la fois, l&apos;écran reste allumé
          </span>
        </span>
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </Link>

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
