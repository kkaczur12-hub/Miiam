"use client";

import { useState } from "react";
import { euros } from "@/lib/courses";
import { ecrireReponses, lireReponses } from "@/lib/reponses";

export interface LigneComparaison {
  id: string;
  nom: string;
  couleur: string;
  total: number;
}

/**
 * Le même panier, chiffré dans les neuf enseignes.
 *
 * C'est la fonction qui prolonge le mieux la promesse du produit : le menu dit
 * combien tu paieras, celle-ci dit où le payer le moins cher. L'écart réel entre
 * l'enseigne la moins chère et la plus chère dépasse souvent 25 € sur une semaine —
 * c'est plus que le prix de l'abonnement annuel.
 *
 * On ne compare pas des menus différents : on compare **ce panier-là**, ailleurs.
 * C'est la seule comparaison qui réponde à la question qu'on se pose vraiment.
 */
export function ComparateurMagasins({
  comparaison,
  magasinActuel,
  onChangement,
  compact = false,
}: {
  comparaison: LigneComparaison[];
  magasinActuel: string | null;
  onChangement: () => void | Promise<void>;
  compact?: boolean;
}) {
  const [ouvert, setOuvert] = useState(!compact);
  const [enCours, setEnCours] = useState<string | null>(null);

  if (comparaison.length === 0) return null;

  const actuel = comparaison.find((m) => m.id === magasinActuel);
  const moinsCher = comparaison[0];
  const economie = actuel ? actuel.total - moinsCher.total : 0;
  const dejaAuMoinsCher = actuel?.id === moinsCher.id;

  async function choisir(id: string) {
    if (id === magasinActuel || enCours !== null) return;
    setEnCours(id);
    try {
      ecrireReponses({ ...lireReponses(), magasin: id });
      try {
        document.cookie = `miam_magasin=${id}; path=/; max-age=31536000; samesite=lax`;
      } catch {
        // Le choix reste dans le stockage utilisé par le menu.
      }
      await onChangement();
    } finally {
      setEnCours(null);
    }
  }

  // En mode compact, on ne montre rien si la personne est déjà au moins cher ou si
  // l'écart est dérisoire : un bandeau qui propose d'économiser 40 centimes fatigue.
  if (compact && !ouvert && (dejaAuMoinsCher || economie < 3)) {
    return (
      <button
        type="button"
        onClick={() => setOuvert(true)}
        className="mt-3 w-full rounded-carte bg-carte p-4 text-left shadow-carte"
      >
        <span className="flex items-center gap-3">
          <Pastille id={moinsCher.id} couleur={moinsCher.couleur} nom={moinsCher.nom} />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-texte">
              {dejaAuMoinsCher ? "Estimation la plus basse ici" : "Comparer les enseignes"}
            </span>
            <span className="block text-[0.9375rem] text-texte-doux">
              Voir ce panier dans les {comparaison.length} enseignes
            </span>
          </span>
          <Chevron ouvert={false} />
        </span>
      </button>
    );
  }

  return (
    <div className="mt-3 rounded-carte bg-carte p-4 shadow-carte">
      <button
        type="button"
        onClick={() => compact && setOuvert(!ouvert)}
        className="flex w-full items-center gap-3 text-left"
      >
        <Pastille id={moinsCher.id} couleur={moinsCher.couleur} nom={moinsCher.nom} />
        <span className="min-w-0 flex-1">
          {economie >= 3 && !dejaAuMoinsCher ? (
            <>
              <span className="block font-semibold text-texte">
                {euros(economie, 0)} de moins estimés chez {moinsCher.nom}
              </span>
              <span className="block text-[0.9375rem] text-texte-doux">
                Même panier estimé à {euros(moinsCher.total)}
              </span>
            </>
          ) : (
            <>
              <span className="block font-semibold text-texte">Comparer les estimations</span>
              <span className="block text-[0.9375rem] text-texte-doux">
                Le même panier dans les {comparaison.length} enseignes
              </span>
            </>
          )}
        </span>
        {compact && <Chevron ouvert={ouvert} />}
      </button>

      {ouvert && (
        <ul className="mt-3 space-y-1 border-t border-trait pt-3">
          {comparaison.map((m, i) => {
            const estActuel = m.id === magasinActuel;
            const ecart = actuel ? m.total - actuel.total : 0;
            return (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => choisir(m.id)}
                  disabled={enCours !== null}
                  aria-current={estActuel ? "true" : undefined}
                  className={`flex w-full items-center gap-3 rounded-douce px-2 py-2.5 text-left transition-colors disabled:opacity-50 ${
                    estActuel ? "bg-menthe" : "active:bg-creme"
                  }`}
                >
                  <Pastille id={m.id} couleur={m.couleur} nom={m.nom} petite />

                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-[0.9375rem] ${
                        estActuel ? "font-semibold text-sapin" : "text-texte"
                      }`}
                    >
                      {m.nom}
                      {i === 0 && (
                        <span className="ml-2 rounded-full bg-sapin px-2 py-0.5 text-[0.625rem] font-bold uppercase tracking-wider text-creme">
                          estimation basse
                        </span>
                      )}
                    </span>
                  </span>

                  <span className="shrink-0 text-right">
                    <span className="chiffre block text-[0.9375rem] text-texte">
                      {euros(m.total)}
                    </span>
                    {!estActuel && Math.abs(ecart) >= 0.5 && (
                      <span
                        className={`block text-[0.75rem] ${
                          ecart < 0 ? "text-sapin" : "text-texte-doux"
                        }`}
                      >
                        {ecart < 0 ? "−" : "+"}
                        {euros(Math.abs(ecart), 0)}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {ouvert && (
        <p className="mt-3 border-t border-trait pt-3 text-[0.8125rem] leading-snug text-texte-doux">
          Touche une enseigne pour y adapter ton menu et ta liste.
        </p>
      )}
    </div>
  );
}

/**
 * Le logo de l'enseigne, avec repli sur une pastille de sa couleur. Les logos
 * ont des proportions incomparables : on leur donne une boîte, ils s'y inscrivent.
 */
function Pastille({
  id,
  couleur,
  nom,
  petite = false,
}: {
  id: string;
  couleur: string;
  nom: string;
  petite?: boolean;
}) {
  const [casse, setCasse] = useState(false);
  const taille = petite ? "h-7 w-9" : "h-10 w-12";

  if (casse) {
    return (
      <span
        className={`${taille} shrink-0 rounded-lg`}
        style={{ backgroundColor: couleur }}
        aria-label={nom}
      />
    );
  }

  return (
    <span className={`${taille} flex shrink-0 items-center justify-center`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/logos/${id}.svg`}
        alt={nom}
        className="max-h-full max-w-full object-contain"
        onError={() => setCasse(true)}
      />
    </span>
  );
}

function Chevron({ ouvert }: { ouvert: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-5 w-5 shrink-0 text-texte-doux transition-transform ${ouvert ? "rotate-90" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}
