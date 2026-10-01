"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { Choix, EcranQuestion, NB_ETAPES } from "@/components/EcranQuestion";
import { Icone } from "@/components/Icones";
import { bascule, useReponses } from "@/lib/reponses";
import { suivre } from "@/lib/suivi";
import {
  NB_JOURS,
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

  // L'URL doit dire la vérité sur ce qu'elle montre.
  //
  // Le numéro d'étape était borné en silence : `/q/99` affichait la septième question et
  // `/q/abc` la première, en gardant leur adresse. La barre de progression indiquait donc
  // « 7 / 7 » sous une URL qui promet autre chose, et un lien partagé ou un doigt qui
  // ripe menaient à un état incohérent. On corrige l'adresse plutôt que de la subir.
  useEffect(() => {
    if (String(etape) !== brut) router.replace(`/q/${etape}`);
  }, [etape, brut, router]);

  // Tant que le localStorage n'est pas lu, on n'affiche rien : montrer les valeurs
  // par défaut puis les remplacer ferait clignoter les choix déjà faits.
  if (!pret) return <div className="min-h-dvh bg-creme" />;

  const suivant = () => {
    if (etape >= NB_ETAPES) {
      suivre("questionnaire");
      router.push("/generation");
      return;
    }
    router.push(`/q/${etape + 1}`);
  };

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
      return <EcranBudget />;

    // -----------------------------------------------------------------------
    case 4: {
      const MATERIELS: { id: Materiel; emoji: string }[] = [
        { id: "plaque", emoji: "🍳" },
        { id: "four", emoji: "🔥" },
        // Il n'existe pas d'emoji « micro-ondes » : 📻 est une radio, et c'est ce qu'on lisait.
        { id: "micro_ondes", emoji: "♨️" },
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
          // Le nombre est calculé, pas écrit : il valait « 21 » — un reste de l'époque
          // où la semaine faisait sept jours — alors qu'elle en fait cinq, et que le
          // total dépend en plus des repas choisis à la première question. Trois repas
          // par jour font 15, deux en font 10.
          rassurance={`Toujours respecté, sur les ${reponses.repas.length * NB_JOURS} repas de la semaine.`}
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
        // Avec le sélecteur VS16, sinon certains Android le rendent en glyphe texte, gris et fin.
        { id: "rapide", emoji: "⚡️" },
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

/**
 * Écran 3 — le budget.
 *
 * Le curseur ne descend pas sous le minimum réellement atteignable pour ce foyer.
 * Avant, il allait jusqu'à 30 € quelle que soit la configuration : quelqu'un de seul
 * qui voulait ses trois repas choisissait 30 € et recevait un menu à 75 €. Promettre
 * un prix au premier écran pour le démentir au dixième, c'est casser la seule chose
 * que ce produit vend.
 *
 * Le minimum vient du serveur, qui compose vraiment le menu le moins cher possible
 * pour ce profil. Ce n'est pas une estimation : c'est le résultat de l'algorithme.
 */
function EcranBudget() {
  const router = useRouter();
  const { reponses, modifier, pret } = useReponses();
  const [plancher, setPlancher] = useState<number | null>(null);

  useEffect(() => {
    if (!pret) return;
    const params = new URLSearchParams({
      foyer: String(reponses.foyer),
      repas: reponses.repas.join(","),
      magasin: reponses.magasin,
    });
    fetch(`/api/budget?${params}`)
      .then((r) => r.json())
      .then((j) => {
        const p = Number(j.plancher) || 30;
        setPlancher(p);
        // On remonte le curseur si la valeur retenue n'est plus atteignable —
        // typiquement quand la personne revient en arrière et réduit le foyer.
        if (reponses.budget < p) modifier({ budget: Math.min(150, p + 10) });
      })
      .catch(() => setPlancher(30));
    // On ne veut relancer que si le foyer ou les repas changent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pret, reponses.foyer, reponses.repas.join(",")]);

  const min = plancher ?? 30;
  const valeur = Math.max(reponses.budget, min);
  const nbRepas = reponses.repas.length;

  return (
    <EcranQuestion
      etape={3}
      question="Quel est ton budget ?"
      aide="Par semaine et par personne."
      rassurance="Jusqu'à 25 % d'économies par rapport à tes courses habituelles."
      suivant={() => router.push("/q/4")}
    >
      <div className="rounded-carte bg-carte px-5 py-8 shadow-carte">
        <div className="text-center">
          <span className="chiffre text-[4rem] leading-none text-sapin">{valeur}</span>
          <span className="chiffre ml-1 text-3xl text-sapin">€</span>
        </div>

        <div className="mt-2 text-center text-[0.9375rem] text-texte-doux">
          soit <span className="chiffre text-texte">{(valeur / (nbRepas * NB_JOURS)).toFixed(2).replace(".", ",")} €</span> le repas
        </div>

        <input
          type="range"
          min={min}
          max={150}
          step={5}
          value={valeur}
          onChange={(e) => modifier({ budget: Number(e.target.value) })}
          aria-label="Budget par semaine et par personne"
          className="mt-7 h-2 w-full cursor-pointer appearance-none rounded-full bg-menthe accent-sapin
                     [&::-webkit-slider-thumb]:h-8 [&::-webkit-slider-thumb]:w-8
                     [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full
                     [&::-webkit-slider-thumb]:border-4 [&::-webkit-slider-thumb]:border-carte
                     [&::-webkit-slider-thumb]:bg-sapin [&::-webkit-slider-thumb]:shadow-carte"
        />
        <div className="mt-2 flex justify-between text-sm text-texte-doux">
          <span>{min} €</span>
          <span>150 €</span>
        </div>
      </div>

      {/* Le raccourci étudiant.
          Pas une question de plus — le tunnel en compte sept, et la huitième
          coûterait plus d'abandons qu'elle ne rapporterait. La puce règle d'un geste
          le budget au plancher et le prix comme objectif, et elle autorise les plats
          ordinaires : pâtes au steak haché, jambon-purée.

          Elle ne touche **pas** au matériel, et c'était une erreur de le faire.
          Présumer « plaque et micro-ondes » supprimait d'un coup les 110 dîners au
          four : mesuré, le panier montait de 53,96 € à 58,18 €. Le raccourci censé
          faire baisser le prix le faisait monter. Le matériel se demande à l'écran
          suivant, et c'est à la personne de répondre. */}
      <button
        type="button"
        onClick={() =>
          modifier(
            reponses.etudiant
              ? { etudiant: false }
              : { etudiant: true, budget: min, objectif: "petit_budget" }
          )
        }
        aria-pressed={reponses.etudiant}
        className={`mt-4 flex w-full items-center gap-3 rounded-carte border px-4 py-3.5 text-left transition-colors ${
          reponses.etudiant
            ? "border-vert-vif bg-menthe"
            : "border-trait bg-carte shadow-carte"
        }`}
      >
        <span className="text-2xl" aria-hidden>
          🎓
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-texte">Je suis étudiant</span>
          <span className="block text-[0.9375rem] leading-snug text-texte-doux">
            {reponses.etudiant
              ? `Budget au minimum (${min} €) et plats simples et pas chers.`
              : "On descend au prix le plus bas qu'on sache faire."}
          </span>
        </span>
        {reponses.etudiant && (
          <Icone nom="coche" className="h-5 w-5 shrink-0 text-vert-vif" />
        )}
      </button>

      {plancher !== null && plancher > 30 && (
        <p className="mt-4 text-[0.9375rem] leading-snug text-texte-doux">
          En dessous de <span className="font-semibold text-texte">{plancher} €</span>, on ne
          peut pas tenir {nbRepas === 3 ? "trois repas par jour" : `${nbRepas} repas par jour`} pour{" "}
          {reponses.foyer === 1 ? "une personne" : `${reponses.foyer} personnes`} sans mentir sur
          le contenu du panier
          {reponses.foyer === 1
            ? " — seul, on achète des paquets entiers pour des portions uniques."
            : "."}
        </p>
      )}
    </EcranQuestion>
  );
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
