"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import { Choix, EcranQuestion, NB_ETAPES } from "@/components/EcranQuestion";
import { bascule, useReponses } from "@/lib/reponses";
import {
  LIBELLE_AMBIANCE,
  LIBELLE_MATERIEL,
  LIBELLE_OBJECTIF,
  LIBELLE_REGIME,
  type Ambiance,
  type Creneau,
  type Materiel,
  type Objectif,
  type Regime,
} from "@/lib/types";

export default function Questionnaire({ params }: { params: Promise<{ etape: string }> }) {
  const { etape: brut } = use(params);
  const etape = Math.min(Math.max(parseInt(brut, 10) || 1, 1), NB_ETAPES);
  const router = useRouter();
  const { reponses, modifier, pret } = useReponses();

  // Tant que le localStorage n'est pas lu, on n'affiche rien : montrer les valeurs
  // par défaut puis les remplacer ferait clignoter les choix déjà faits.
  if (!pret) return <div className="min-h-dvh bg-creme" />;

  const suivant = () =>
    router.push(etape >= NB_ETAPES ? "/generation" : `/q/${etape + 1}`);

  switch (etape) {
    // -----------------------------------------------------------------------
    case 1: {
      const REPAS: { id: Creneau; titre: string; emoji: string; detail: string }[] = [
        { id: "petit_dejeuner", titre: "Petit-déjeuner", emoji: "🥣", detail: "Deux ou trois options, en rotation" },
        { id: "dejeuner", titre: "Déjeuner", emoji: "🥗", detail: "Les restes du dîner de la veille" },
        { id: "diner", titre: "Dîner", emoji: "🍽️", detail: "Cuisiné le soir, en double" },
      ];
      return (
        <EcranQuestion
          etape={1}
          question="Quels repas veux-tu ?"
          suivant={suivant}
          peutContinuer={reponses.repas.length > 0}
        >
          <div className="space-y-3">
            {REPAS.map((r) => (
              <Choix
                key={r.id}
                multiple
                emoji={r.emoji}
                titre={r.titre}
                detail={r.detail}
                actif={reponses.repas.includes(r.id)}
                onClick={() => modifier({ repas: bascule(reponses.repas, r.id) })}
              />
            ))}
          </div>
        </EcranQuestion>
      );
    }

    // -----------------------------------------------------------------------
    case 2:
      return (
        <EcranQuestion etape={2} question="Vous êtes combien ?" suivant={suivant}>
          <div className="flex items-center justify-center gap-8 rounded-carte bg-carte py-10 shadow-carte">
            <BoutonRond
              signe="−"
              label="Une personne de moins"
              disabled={reponses.foyer <= 1}
              onClick={() => modifier({ foyer: Math.max(1, reponses.foyer - 1) })}
            />
            <div className="w-24 text-center">
              <div className="chiffre text-[4.5rem] leading-none text-sapin">{reponses.foyer}</div>
              <div className="mt-1 text-sm text-texte-doux">
                {reponses.foyer > 1 ? "personnes" : "personne"}
              </div>
            </div>
            <BoutonRond
              signe="+"
              label="Une personne de plus"
              disabled={reponses.foyer >= 8}
              onClick={() => modifier({ foyer: Math.min(8, reponses.foyer + 1) })}
            />
          </div>
        </EcranQuestion>
      );

    // -----------------------------------------------------------------------
    case 3:
      return (
        <EcranQuestion
          etape={3}
          question="Quel est ton budget ?"
          aide="Par semaine et par personne."
          rassurance="Jusqu'à 25 % d'économies par rapport à tes courses habituelles."
          suivant={suivant}
        >
          <div className="rounded-carte bg-carte px-5 py-8 shadow-carte">
            <div className="text-center">
              <span className="chiffre text-[4rem] leading-none text-sapin">
                {reponses.budget}
              </span>
              <span className="chiffre ml-1 text-3xl text-sapin">€</span>
            </div>
            <input
              type="range"
              min={30}
              max={150}
              step={5}
              value={reponses.budget}
              onChange={(e) => modifier({ budget: Number(e.target.value) })}
              aria-label="Budget par semaine et par personne"
              className="mt-8 h-2 w-full cursor-pointer appearance-none rounded-full bg-menthe accent-sapin
                         [&::-webkit-slider-thumb]:h-8 [&::-webkit-slider-thumb]:w-8
                         [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full
                         [&::-webkit-slider-thumb]:border-4 [&::-webkit-slider-thumb]:border-carte
                         [&::-webkit-slider-thumb]:bg-sapin [&::-webkit-slider-thumb]:shadow-carte"
            />
            <div className="mt-2 flex justify-between text-sm text-texte-doux">
              <span>30 €</span>
              <span>150 €</span>
            </div>
          </div>
        </EcranQuestion>
      );

    // -----------------------------------------------------------------------
    case 4: {
      const MATERIELS: { id: Materiel; emoji: string }[] = [
        { id: "plaque", emoji: "🍳" },
        { id: "four", emoji: "🔥" },
        { id: "micro_ondes", emoji: "📻" },
        { id: "air_fryer", emoji: "🌀" },
        { id: "mijoteuse", emoji: "🍲" },
      ];
      return (
        <EcranQuestion
          etape={4}
          question="Qu'est-ce que tu as pour cuisiner ?"
          rassurance="On ne te proposera que des recettes faisables chez toi."
          suivant={suivant}
          peutContinuer={reponses.equipement.length > 0}
        >
          <div className="space-y-3">
            {MATERIELS.map((m) => (
              <Choix
                key={m.id}
                multiple
                emoji={m.emoji}
                titre={LIBELLE_MATERIEL[m.id]}
                actif={reponses.equipement.includes(m.id)}
                onClick={() => modifier({ equipement: bascule(reponses.equipement, m.id) })}
              />
            ))}
          </div>
        </EcranQuestion>
      );
    }

    // -----------------------------------------------------------------------
    case 5: {
      const OBJECTIFS: { id: Objectif; emoji: string; detail: string }[] = [
        { id: "manger_mieux", emoji: "🌿", detail: "Équilibré, sans se prendre la tête" },
        { id: "perdre_gras", emoji: "📉", detail: "Un peu moins de calories, autant de protéines" },
        { id: "prendre_muscle", emoji: "💪", detail: "Plus de calories, beaucoup de protéines" },
        { id: "petit_budget", emoji: "💸", detail: "Le moins cher possible, sans manger triste" },
      ];
      return (
        <EcranQuestion etape={5} question="Ton objectif ?" suivant={suivant}>
          <div className="space-y-3">
            {OBJECTIFS.map((o) => (
              <Choix
                key={o.id}
                emoji={o.emoji}
                titre={LIBELLE_OBJECTIF[o.id]}
                detail={o.detail}
                actif={reponses.objectif === o.id}
                onClick={() => modifier({ objectif: o.id })}
              />
            ))}
          </div>
        </EcranQuestion>
      );
    }

    // -----------------------------------------------------------------------
    case 6: {
      const REGIMES: { id: Regime; emoji: string }[] = [
        { id: "vegetarien", emoji: "🥦" },
        { id: "pescetarien", emoji: "🐟" },
        { id: "sans_gluten", emoji: "🌾" },
        { id: "sans_lactose", emoji: "🥛" },
      ];
      return (
        <EcranQuestion
          etape={6}
          question="Régime ou allergies ?"
          rassurance="Toujours respecté, sur les 21 repas de la semaine."
          suivant={suivant}
        >
          <div className="space-y-3">
            <Choix
              emoji="🙂"
              titre="Aucun"
              actif={reponses.regime.length === 0}
              onClick={() => modifier({ regime: [] })}
            />
            {REGIMES.map((r) => (
              <Choix
                key={r.id}
                multiple
                emoji={r.emoji}
                titre={LIBELLE_REGIME[r.id]}
                actif={reponses.regime.includes(r.id)}
                onClick={() => modifier({ regime: bascule(reponses.regime, r.id) })}
              />
            ))}
          </div>
        </EcranQuestion>
      );
    }

    // -----------------------------------------------------------------------
    default: {
      const AMBIANCES: { id: Ambiance; emoji: string }[] = [
        { id: "healthy", emoji: "🥬" },
        { id: "rapide", emoji: "⚡" },
        { id: "proteines", emoji: "🥩" },
        { id: "gourmand", emoji: "🧀" },
        { id: "famille", emoji: "👨‍👩‍👧" },
        { id: "monde", emoji: "🌍" },
      ];
      const plein = reponses.ambiances.length >= 3;
      return (
        <EcranQuestion
          etape={7}
          question="Quelle ambiance ?"
          aide="Jusqu'à trois."
          suivant={suivant}
          libelleSuivant="Voir mon menu"
        >
          <div className="grid grid-cols-2 gap-3">
            {AMBIANCES.map((a) => {
              const actif = reponses.ambiances.includes(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => modifier({ ambiances: bascule(reponses.ambiances, a.id, 3) })}
                  aria-pressed={actif}
                  disabled={!actif && plein}
                  className={`flex flex-col items-start gap-2 rounded-douce border px-4 py-4 text-left transition-all active:scale-[0.99] disabled:opacity-40 ${
                    actif ? "border-sapin bg-menthe" : "border-trait bg-carte"
                  }`}
                >
                  <span className="text-2xl leading-none">{a.emoji}</span>
                  <span className={`font-semibold ${actif ? "text-sapin" : "text-texte"}`}>
                    {LIBELLE_AMBIANCE[a.id]}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => modifier({ ambiances: [] })}
            className="mt-4 w-full py-2 text-center text-[0.9375rem] text-texte-doux underline underline-offset-4"
          >
            Peu importe
          </button>
        </EcranQuestion>
      );
    }
  }
}

function BoutonRond({
  signe,
  label,
  onClick,
  disabled,
}: {
  signe: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex h-14 w-14 items-center justify-center rounded-full border border-trait bg-creme text-2xl text-sapin transition-all active:scale-95 disabled:opacity-30"
    >
      {signe}
    </button>
  );
}
