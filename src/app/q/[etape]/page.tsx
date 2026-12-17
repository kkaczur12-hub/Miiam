"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useRef, useState, useTransition } from "react";
import { BarreProgression, Choix, EcranQuestion, NB_ETAPES, type NavigationQuestion } from "@/components/EcranQuestion";
import { Icone } from "@/components/Icones";
import { bascule, useReponses } from "@/lib/reponses";
import { useParcoursMenu, validerEtapeMenu } from "@/lib/parcours-menu";
import { suivre } from "@/lib/suivi";
import {
  NB_JOURS,
  REPONSES_DEFAUT,
  LIBELLE_ALLERGENE,
  LIBELLE_AMBIANCE,
  LIBELLE_MATERIEL,
  LIBELLE_OBJECTIF,
  LIBELLE_REGIME,
  type Ambiance,
  type Allergene,
  type Creneau,
  type Materiel,
  type Objectif,
  type Regime,
  type Reponses,
} from "@/lib/types";

export default function Questionnaire({ params }: { params: Promise<{ etape: string }> }) {
  const { etape: brut } = use(params);
  const etape = Math.min(Math.max(parseInt(brut, 10) || 1, 1), NB_ETAPES);
  const router = useRouter();
  const parcours = useParcoursMenu(etape);
  const { reponses: enregistrees, modifier, pret } = useReponses();
  const [transition, demarrerTransition] = useTransition();
  const [retourEnCours, setRetourEnCours] = useState(false);
  const verrouNavigation = useRef(false);
  const finDuRetour = useRef<number | null>(null);
  // Une ancienne réponse locale peut avoir un champ manquant ou nul.
  const reponses: Reponses = {
    ...enregistrees,
    repas: Array.isArray(enregistrees.repas) ? enregistrees.repas : REPONSES_DEFAUT.repas,
    equipement: Array.isArray(enregistrees.equipement) ? enregistrees.equipement : REPONSES_DEFAUT.equipement,
    regime: Array.isArray(enregistrees.regime) ? enregistrees.regime : REPONSES_DEFAUT.regime,
    allergies: Array.isArray(enregistrees.allergies) ? enregistrees.allergies : REPONSES_DEFAUT.allergies,
    ambiances: Array.isArray(enregistrees.ambiances) ? enregistrees.ambiances : REPONSES_DEFAUT.ambiances,
    foyer: Number.isFinite(enregistrees.foyer) ? Math.min(8, Math.max(1, Math.round(enregistrees.foyer))) : REPONSES_DEFAUT.foyer,
  };
  const pageCorrigee = !pret || !parcours.pret ? null
    : !parcours.commence ? "/commencer"
    : !parcours.existe && etape > Math.max(0, parcours.derniere) + 1 ? parcours.reprendre
    : etape > 1 && reponses.repas.length === 0 ? "/q/1"
    : etape > 4 && reponses.equipement.length === 0 ? "/q/4"
    : String(etape) !== brut ? `/q/${etape}`
    : null;

  useEffect(() => {
    if (pageCorrigee) router.replace(pageCorrigee);
  }, [pageCorrigee, router]);

  useEffect(() => {
    if (!transition && !retourEnCours) verrouNavigation.current = false;
  }, [etape, transition, retourEnCours]);

  useEffect(() => {
    function retourConfirme() {
      if (finDuRetour.current === null) return;
      window.clearTimeout(finDuRetour.current);
      finDuRetour.current = null;
      setRetourEnCours(false);
    }

    window.addEventListener("popstate", retourConfirme);
    return () => {
      window.removeEventListener("popstate", retourConfirme);
      if (finDuRetour.current !== null) window.clearTimeout(finDuRetour.current);
      finDuRetour.current = null;
      verrouNavigation.current = false;
    };
  }, []);

  // Ne pas faire clignoter les valeurs par défaut à la place des choix déjà faits.
  if (!pret || !parcours.pret || pageCorrigee) {
    return (
      <main className="min-h-dvh" aria-busy="true">
        <BarreProgression etape={etape} />
        <p role="status" className="mx-auto max-w-md px-5 pt-12 text-texte-doux">
          On retrouve tes réponses…
        </p>
      </main>
    );
  }

  const suivant = () => {
    if (verrouNavigation.current || !validerEtapeMenu(etape)) return;
    verrouNavigation.current = true;
    demarrerTransition(() => {
      if (etape >= NB_ETAPES) {
        suivre("questionnaire");
        router.push("/generation");
      } else {
        router.push(`/q/${etape + 1}`);
      }
    });
  };
  const revenir = () => {
    if (verrouNavigation.current) return;
    verrouNavigation.current = true;
    const precedent = etape === 1 ? "/commencer" : `/q/${etape - 1}`;
    if (estEntreePrecedente(precedent)) {
      setRetourEnCours(true);
      // Si le navigateur ne confirme pas le retour, le bouton redevient utilisable.
      finDuRetour.current = window.setTimeout(() => {
        finDuRetour.current = null;
        setRetourEnCours(false);
      }, 1200);
      router.back();
      return;
    }
    // Un lien d'entrée directe ne doit pas faire revenir sur un site externe.
    demarrerTransition(() => router.replace(precedent));
  };
  const navigation: NavigationQuestion = {
    suivant,
    revenir,
    navigationEnCours: transition || retourEnCours,
  };

  switch (etape) {
    // -----------------------------------------------------------------------
    case 1: {
      const REPAS: { id: Creneau; titre: string; emoji: string; detail: string }[] = [
        { id: "petit_dejeuner", titre: "Petit-déjeuner", emoji: "🥣", detail: "Deux ou trois options, en rotation" },
        { id: "dejeuner", titre: "Déjeuner", emoji: "🥗", detail: reponses.repas.includes("diner") ? "Un déjeuner frais ou les restes du dîner" : "Des déjeuners à préparer à l’avance" },
        { id: "diner", titre: "Dîner", emoji: "🍽️", detail: reponses.repas.includes("dejeuner") ? "En double quand il sert aussi le lendemain" : "Cuisiné le soir, juste les portions qu’il faut" },
      ];
      return (
        <EcranQuestion
          etape={1}
          question="Quels repas veux-tu ?"
          {...navigation}
          peutContinuer={reponses.repas.length > 0}
          pourquoiBloque="Choisis au moins un repas."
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
        <EcranQuestion etape={2} question="Vous êtes combien ?" aide="On ajuste les portions et le panier." {...navigation}>
          <div className="flex min-w-0 items-center justify-center gap-[clamp(0.75rem,6vw,2rem)] rounded-carte bg-carte px-3 py-8 shadow-carte">
            <BoutonRond
              signe="−"
              label="Une personne de moins"
              disabled={reponses.foyer <= 1}
              onClick={() => modifier({ foyer: Math.max(1, reponses.foyer - 1) })}
            />
            <div className="w-24 min-w-0 text-center" aria-live="polite" aria-atomic="true">
              <div className="chiffre text-[clamp(3rem,15vw,4.5rem)] leading-none text-sapin">{reponses.foyer}</div>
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
        <EcranBudget
          key={JSON.stringify([reponses.foyer, reponses.repas, reponses.magasin])}
          reponses={reponses}
          modifier={modifier}
          navigation={navigation}
        />
      );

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
          {...navigation}
          peutContinuer={reponses.equipement.length > 0}
          pourquoiBloque="Choisis au moins un équipement."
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
        <EcranQuestion etape={5} question="Ton objectif ?" {...navigation}>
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
          aide="Facultatif. Indique ce qui doit rester hors de ton menu."
          {...navigation}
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
          <details className="group mt-4 rounded-douce border border-trait bg-carte px-4">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 font-semibold text-sapin [&::-webkit-details-marker]:hidden">
              <span>Allergènes à écarter{reponses.allergies.length > 0 ? ` (${reponses.allergies.length})` : ""}</span>
              <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180">
                <path d="m3.5 6 4.5 4 4.5-4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>
            <div className="border-t border-trait pb-4 pt-3">
              <p className="mb-3 text-sm text-texte-doux">
                On filtre les recettes d’après les ingrédients renseignés. Vérifie aussi les étiquettes des produits.
              </p>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(LIBELLE_ALLERGENE) as Allergene[]).map((allergene) => {
                  const actif = reponses.allergies.includes(allergene);
                  return (
                    <button
                      key={allergene}
                      type="button"
                      aria-pressed={actif}
                      onClick={() => modifier({ allergies: bascule(reponses.allergies, allergene) })}
                      className={`min-h-11 rounded-douce border px-3 py-2 text-sm font-medium ${
                        actif ? "border-sapin bg-sapin text-creme" : "border-trait bg-creme text-sapin"
                      }`}
                    >
                      {LIBELLE_ALLERGENE[allergene]}
                    </button>
                  );
                })}
              </div>
            </div>
          </details>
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
          {...navigation}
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
                  className={`flex min-w-0 flex-col items-start gap-2 rounded-douce border px-3 py-4 text-left transition-[transform,background-color,border-color] active:scale-[0.99] disabled:opacity-40 sm:px-4 ${
                    actif ? "border-sapin bg-menthe" : "border-trait bg-carte"
                  }`}
                >
                  <span aria-hidden="true" className="text-2xl leading-none">{a.emoji}</span>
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
            aria-pressed={reponses.ambiances.length === 0}
            className="mt-4 min-h-11 w-full py-2 text-center text-[0.9375rem] text-texte-doux underline underline-offset-4 aria-pressed:font-semibold"
          >
            Peu importe
          </button>
        </EcranQuestion>
      );
    }
  }
}

/** Ne reculer dans l'historique que si l'entrée précédente est bien celle du tunnel. */
function estEntreePrecedente(chemin: string) {
  const navigateur = window as Window & {
    navigation?: {
      currentEntry: { index: number } | null;
      entries: () => { index: number; url: string | null }[];
    };
  };
  const navigation = navigateur.navigation;
  const index = navigation?.currentEntry?.index;
  if (index === undefined || index < 1) return false;
  const url = navigation?.entries().find((entree) => entree.index === index - 1)?.url;
  return !!url && new URL(url).pathname === chemin;
}

type EstimationBudget =
  | { etat: "attente" | "indisponible" }
  | { etat: "prete"; minimum: number };

function EcranBudget({
  reponses,
  modifier,
  navigation,
}: {
  reponses: Reponses;
  modifier: (patch: Partial<Reponses>) => void;
  navigation: NavigationQuestion;
}) {
  const [estimation, setEstimation] = useState<EstimationBudget>({ etat: "attente" });
  const [tentative, setTentative] = useState(0);
  const recherche = new URLSearchParams({
    foyer: String(reponses.foyer),
    repas: reponses.repas.join(","),
    magasin: reponses.magasin,
  }).toString();

  useEffect(() => {
    const controleur = new AbortController();
    const { signal } = controleur;
    setEstimation({ etat: "attente" });
    const delai = window.setTimeout(() => {
      setEstimation({ etat: "indisponible" });
      controleur.abort();
    }, 5000);

    fetch(`/api/budget?${recherche}`, { signal, cache: "no-store" })
      .then(async (reponse) => {
        if (!reponse.ok) throw new Error("Budget indisponible");
        const minimum: unknown = (await reponse.json())?.plancher;
        if (typeof minimum !== "number" || !Number.isSafeInteger(minimum) || minimum < 1) {
          throw new Error("Estimation invalide");
        }
        if (!signal.aborted) setEstimation({ etat: "prete", minimum: Math.ceil(minimum / 5) * 5 });
      })
      .catch(() => {
        if (!signal.aborted) setEstimation({ etat: "indisponible" });
      })
      .finally(() => window.clearTimeout(delai));

    return () => {
      window.clearTimeout(delai);
      controleur.abort();
    };
  }, [recherche, tentative]);

  const attente = estimation.etat === "attente";
  const plancher = estimation.etat === "prete" ? estimation.minimum : null;
  const budgetEnregistre = Number.isFinite(reponses.budget) ? reponses.budget : REPONSES_DEFAUT.budget;
  const min = plancher ?? Math.min(30, Math.max(5, Math.floor(budgetEnregistre / 5) * 5));
  const max = min >= 150 ? min + 25 : 150;
  const valeur = Math.min(max, Math.max(min, Math.round(budgetEnregistre / 5) * 5));
  const nbRepas = reponses.repas.length * NB_JOURS;

  function valider() {
    if (attente || navigation.navigationEnCours) return;
    // Une réponse tardive ne modifie jamais à elle seule le budget enregistré.
    // On n'enregistre le montant affiché qu'au moment où la personne le valide.
    if (valeur !== reponses.budget) modifier({ budget: valeur });
    navigation.suivant();
  }

  return (
    <EcranQuestion
      etape={3}
      question="Quel est ton budget ?"
      aide={`Par semaine et par personne · ${nbRepas} repas prévus.`}
      {...navigation}
      suivant={valider}
      peutContinuer={!attente}
    >
      <div className="rounded-carte bg-carte px-5 py-6 shadow-carte">
        <p className="text-center">
          <span className="chiffre text-[clamp(2.75rem,13vw,4rem)] leading-none text-sapin">{valeur}</span>
          <span className="chiffre ml-1 text-3xl text-sapin">€</span>
        </p>
        <p className="mt-2 text-center text-[0.9375rem] text-texte-doux">
          soit <span className="chiffre text-texte">{(valeur / nbRepas).toFixed(2).replace(".", ",")} €</span> par repas
        </p>
        <input
          type="range"
          min={min}
          max={max}
          step={5}
          value={valeur}
          disabled={attente}
          onChange={(e) => modifier({ budget: e.target.valueAsNumber })}
          aria-label="Budget par semaine et par personne"
          aria-valuetext={`${valeur} euros par semaine et par personne`}
          className="mt-4 block h-11 w-full cursor-pointer touch-pan-y appearance-none bg-transparent accent-sapin disabled:cursor-wait disabled:opacity-45
                     [&::-webkit-slider-runnable-track]:h-2 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-menthe
                     [&::-webkit-slider-thumb]:-mt-3 [&::-webkit-slider-thumb]:size-8
                     [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full
                     [&::-webkit-slider-thumb]:border-4 [&::-webkit-slider-thumb]:border-carte
                     [&::-webkit-slider-thumb]:bg-sapin [&::-webkit-slider-thumb]:shadow-carte
                     [&::-moz-range-track]:h-2 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-menthe
                     [&::-moz-range-thumb]:size-6 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-4
                     [&::-moz-range-thumb]:border-carte [&::-moz-range-thumb]:bg-sapin [&::-moz-range-thumb]:shadow-carte"
        />
        {attente ? (
          <p role="status" className="text-sm text-texte-doux">On estime le minimum pour ton foyer…</p>
        ) : (
          <div className="flex justify-between gap-2 text-sm text-texte-doux">
            <span>{plancher !== null ? "Minimum estimé : " : ""}{min} €</span>
            <span className="shrink-0">{max} €</span>
          </div>
        )}
      </div>
      {estimation.etat === "indisponible" && (
        <div className="mt-3 rounded-douce border border-trait bg-carte px-4 pt-3">
          <p role="status" className="text-sm text-texte-doux">
            Le minimum n’est pas disponible. Tu peux continuer avec un budget indicatif.
          </p>
          <button
            type="button"
            className="min-h-11 text-sm font-semibold text-sapin underline underline-offset-4"
            onClick={() => {
              setEstimation({ etat: "attente" });
              setTentative((n) => n + 1);
            }}
          >
            Réessayer
          </button>
        </div>
      )}
      <button
        type="button"
        disabled={attente}
        onClick={() =>
          modifier(
            reponses.etudiant
              ? { etudiant: false }
              : { etudiant: true, ...(plancher !== null ? { budget: plancher } : {}), objectif: "petit_budget" }
          )
        }
        aria-pressed={reponses.etudiant}
        className={`mt-4 flex min-w-0 w-full items-center gap-3 rounded-carte border px-4 py-3.5 text-left transition-colors ${
          reponses.etudiant
            ? "border-vert-vif bg-menthe"
            : "border-trait bg-carte shadow-carte"
        }`}
      >
        <span className="shrink-0 text-2xl" aria-hidden="true">🎓</span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-texte">Je suis étudiant</span>
          <span className="block text-[0.9375rem] leading-snug text-texte-doux">
            {reponses.etudiant || plancher === null
              ? "On privilégie les plats simples et économiques."
              : `Passe au minimum estimé (${plancher} €) et privilégie les plats économiques.`}
          </span>
        </span>
        {reponses.etudiant && (
          <Icone nom="coche" className="h-5 w-5 shrink-0 text-vert-vif" />
        )}
      </button>
      {plancher !== null && (
        <p className="mt-4 text-sm leading-snug text-texte-doux">
          Ce minimum est un repère. Le coût du panier est recalculé avec ton menu et le matériel dont tu disposes.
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
      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-trait bg-creme text-2xl text-sapin transition-transform active:scale-95 disabled:opacity-30"
    >
      {signe}
    </button>
  );
}
