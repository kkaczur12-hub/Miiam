"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icone } from "@/components/Icones";
import { compteARebours, dureeDeLEtape } from "@/lib/minuteur";
import type { Etape } from "@/lib/types";
import styles from "./cuisine.module.css";

export interface IngredientCuisine {
  emoji: string;
  nom: string;
  quantite: string;
}

/** Un minuteur lancé. Il appartient à une étape mais ne meurt pas avec elle. */
interface MinuteurActif {
  /** Index (0-based) de l'étape qui l'a lancé. */
  etape: number;
  libelle: string;
  finA: number;
  duree: number;
  /** L'alarme a déjà retenti : on ne la rejoue pas à chaque tick. */
  sonne: boolean;
}

/**
 * Le mode cuisine mains libres.
 *
 * Une étape à la fois, en très gros, l'écran qui reste allumé, un minuteur par
 * étape et les ingrédients à un pouce. Tout tient dans un seul composant client
 * parce que tout y est lié : le minuteur d'une étape doit survivre au passage à
 * la suivante, et le découper en morceaux obligerait à remonter l'état plus haut
 * pour rien.
 */
export function ModeCuisine({
  fiche,
  baseSiAjuste,
  titre,
  etapes,
  astuce,
  ingredients,
  portions,
}: {
  fiche: string;
  baseSiAjuste?: number;
  titre: string;
  etapes: Etape[];
  astuce: string | null;
  ingredients: IngredientCuisine[];
  portions: number;
}) {
  const [index, setIndex] = useState(0);
  const [fini, setFini] = useState(false);
  const [panneau, setPanneau] = useState(false);
  const [minuteurs, setMinuteurs] = useState<MinuteurActif[]>([]);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const [debut] = useState(() => Date.now());
  const [dureeReelle, setDureeReelle] = useState(0);

  const audio = useRef<AudioContext | null>(null);
  const zoneTexte = useRef<HTMLDivElement>(null);

  const total = etapes.length;
  const etape = etapes[index];
  const derniere = index === total - 1;

  // Les durées ne dépendent que du texte : on les lit une fois, pas à chaque tick
  // du compte à rebours (il y en a quatre par seconde).
  const durees = useMemo(() => etapes.map((e) => dureeDeLEtape(e.texte)), [etapes]);
  const duree = durees[index];

  useVerrouEcran(!fini);

  /* ------------------------------------------------------------------ audio */

  /**
   * iOS ne laisse un contexte audio produire du son que s'il a été créé ou repris
   * pendant un geste de l'utilisateur. On le prépare donc au moment où l'on appuie
   * sur « Lancer le minuteur » : huit minutes plus tard, à la sonnerie, il n'y a
   * plus de geste et le contexte resterait suspendu, muet.
   */
  const preparerAudio = useCallback(() => {
    try {
      const Ctx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      audio.current ??= new Ctx();
      void audio.current.resume();
    } catch {
      // Pas d'audio disponible : la vibration et le signal visuel font le travail.
    }
  }, []);

  const alerter = useCallback(() => {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate([200, 100, 200, 100, 400]);
    }
    jouerSonnerie(audio.current);
  }, []);

  /* --------------------------------------------------------------- minuteurs */

  const enCours = minuteurs.some((m) => !m.sonne);

  useEffect(() => {
    if (!enCours) return;
    // 250 ms plutôt que 1 000 : à une seconde pile, l'affichage saute parfois deux
    // chiffres d'un coup quand le navigateur décale le rappel.
    const id = window.setInterval(() => setMaintenant(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [enCours]);

  useEffect(() => {
    if (!minuteurs.some((m) => !m.sonne && m.finA <= maintenant)) return;
    alerter();
    setMinuteurs((prev) => prev.map((m) => (m.finA <= Date.now() ? { ...m, sonne: true } : m)));
  }, [maintenant, minuteurs, alerter]);

  function lancerMinuteur() {
    if (!duree) return;
    preparerAudio();
    setMaintenant(Date.now());
    setMinuteurs((prev) => [
      ...prev.filter((m) => m.etape !== index),
      {
        etape: index,
        libelle: duree.libelle,
        duree: duree.secondes,
        finA: Date.now() + duree.secondes * 1000,
        sonne: false,
      },
    ]);
  }

  function arreterMinuteur(etapeCible: number) {
    setMinuteurs((prev) => prev.filter((m) => m.etape !== etapeCible));
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(0);
    }
  }

  const monMinuteur = minuteurs.find((m) => m.etape === index);
  const ailleurs = minuteurs.filter((m) => m.etape !== index);

  /* -------------------------------------------------------------- navigation */

  function aller(suivant: number) {
    setIndex(suivant);
    setPanneau(false);
    // On revient en haut du texte : une étape longue laisserait sinon la suivante
    // à mi-hauteur, et on croirait avoir raté une phrase.
    zoneTexte.current?.scrollTo({ top: 0 });
  }

  function suivante() {
    if (derniere) {
      // Une alarme invisible ne doit pas retentir sur l’écran de fin.
      setMinuteurs([]);
      setDureeReelle(Date.now() - debut);
      setFini(true);
      return;
    }
    aller(index + 1);
  }

  if (fini) {
    return <EcranFin fiche={fiche} millisecondes={dureeReelle} />;
  }

  return (
    <main className={styles.mode}>
      <header className={styles.entete}>
        <div className={styles.outils}>
          <Link href={fiche} aria-label="Quitter le mode cuisine">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M20 12H4m7-7-7 7 7 7" />
            </svg>
          </Link>
          <h1>{titre}</h1>
          <button type="button" onClick={() => setPanneau(true)} aria-expanded={panneau} aria-haspopup="dialog" aria-label="Voir les ingrédients">
            <Icone nom="panier" className="h-4 w-4" />
            Ingrédients
          </button>
        </div>
        <div className={styles.progression} aria-hidden>
          {etapes.map((e, i) => <span key={e.n} data-passe={i <= index} />)}
        </div>
      </header>

      <div ref={zoneTexte} className={`lecture ${styles.lecture}`}>
        <div key={index} className="animate-monte">
          <div className={styles.etape}>
            <h2>Étape {index + 1} sur {total}</h2>
            <span>{portions} {portions === 1 ? "part" : "parts"}</span>
          </div>

          {/* Le texte est la seule chose qu'on lit à cinquante centimètres, debout,
              les mains occupées : il prend toute la place qu'il veut. */}
          <p className={styles.instruction} aria-live="polite" aria-atomic="true">
            <span className="sr-only">Étape {index + 1} sur {total}. </span>
            {etape.texte}
          </p>
          {baseSiAjuste && (
            <p className={styles.rappel}>
              Texte pour {baseSiAjuste} parts. Retrouve les quantités ajustées dans « Ingrédients ».
            </p>
          )}

          {duree && (
            <div className="mt-6">
              {monMinuteur ? (
                <CarteMinuteur
                  minuteur={monMinuteur}
                  maintenant={maintenant}
                  onArreter={() => arreterMinuteur(index)}
                  onRelancer={lancerMinuteur}
                />
              ) : (
                <button
                  type="button"
                  onClick={lancerMinuteur}
                  className={styles.lancer}
                >
                  <Icone nom="horloge" className="h-5 w-5" />
                  Lancer le minuteur <span>{duree.libelle}</span>
                </button>
              )}
            </div>
          )}

          {derniere && astuce && (
            <div className="mt-6 flex items-start gap-3 rounded-xl bg-menthe px-4 py-4 text-[1.0625rem] leading-snug text-sapin">
              <Icone nom="feuille" className="h-5 w-5 shrink-0" />
              <span>
                <span className="block font-semibold">Le petit conseil</span>
                {astuce}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ------------------------------- les minuteurs des autres étapes */}
      {ailleurs.length > 0 && (
        <div className={styles.autres}>
          <div className="flex gap-2">
            {ailleurs.map((m) => {
              const restant = (m.finA - maintenant) / 1000;
              const termine = restant <= 0;
              return (
                <button
                  key={m.etape}
                  type="button"
                  onClick={() => (termine ? arreterMinuteur(m.etape) : aller(m.etape))}
                  aria-label={termine ? `Arrêter le minuteur terminé de l’étape ${m.etape + 1}` : `Revenir au minuteur de l’étape ${m.etape + 1}`}
                  className={`flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-[0.875rem] font-semibold ${
                    termine
                      ? "bg-[#9d3e1e] text-white"
                      : "bg-carte text-sapin shadow-carte"
                  }`}
                >
                  <Icone nom="horloge" className="h-4 w-4" />
                  Étape {m.etape + 1}
                  <span className="chiffre">
                    {termine ? "terminé ×" : compteARebours(restant)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------ le pied */}
      <footer className={styles.pied}>
        {derniere && enCours && (
          <p>En terminant, tu arrêtes aussi les minuteurs en cours.</p>
        )}
        <div>
          <button
            type="button"
            onClick={() => aller(index - 1)}
            disabled={index === 0}
            className={styles.precedente}
            aria-label="Étape précédente"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M20 12H4m7-7-7 7 7 7" />
            </svg>
          </button>
          <button type="button" onClick={suivante} className={styles.suivante}>
            {derniere ? (
              <>
                <Icone nom="coche" className="h-6 w-6" />
                C&apos;est prêt
              </>
            ) : (
              <>
                Étape suivante
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </>
            )}
          </button>
        </div>
      </footer>

      {/* ------------------------------------------------- panneau ingrédients */}
      {panneau && (
        <PanneauIngredients
          ingredients={ingredients}
          portions={portions}
          onFermer={() => setPanneau(false)}
        />
      )}
    </main>
  );
}

/* ========================================================================== */

function CarteMinuteur({
  minuteur,
  maintenant,
  onArreter,
  onRelancer,
}: {
  minuteur: MinuteurActif;
  maintenant: number;
  onArreter: () => void;
  onRelancer: () => void;
}) {
  const restant = (minuteur.finA - maintenant) / 1000;
  const termine = restant <= 0;
  const part = Math.min(1, Math.max(0, 1 - restant / minuteur.duree));

  if (termine) {
    return (
      <div className="animate-monte rounded-xl bg-[#9d3e1e] p-4 text-center text-white" role="status">
        <p className="text-[1.375rem] font-bold">C&apos;est l&apos;heure&nbsp;!</p>
        <p className="mt-0.5 text-[0.9375rem] opacity-90">
          Minuteur terminé : {minuteur.libelle}.
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onArreter}
            // Blanc plein plutôt que blanc à 20 % : c'est le seul bouton du produit
            // qu'on cherche avec les mains sales, alerte sonore en cours. Un contraste
            // « fonctionnel mais limite » n'a rien à faire là.
            className="h-12 flex-1 rounded-xl bg-white font-semibold text-[#9d3e1e]"
          >
            J&apos;ai vu
          </button>
          <button
            type="button"
            onClick={onRelancer}
            aria-label="Relancer le minuteur"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/25 text-white"
          >
            <Icone nom="recharger" className="h-5 w-5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-carte p-4 shadow-carte">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span role="timer" className="chiffre text-[clamp(2rem,10vw,2.75rem)] leading-none text-sapin">
          {compteARebours(restant)}
        </span>
        <button
          type="button"
          onClick={onArreter}
          className="h-11 rounded-xl border border-trait px-3 text-[0.9375rem] text-sapin"
        >
          Arrêter
        </button>
      </div>
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-creme-profond">
        <div className="h-full rounded-full bg-vert-vif" style={{ width: `${part * 100}%` }} />
      </div>
      <p className="mt-2 text-[0.8125rem] text-texte-doux">
        Il continue de tourner si tu passes à l&apos;étape suivante.
      </p>
    </div>
  );
}

function PanneauIngredients({
  ingredients,
  portions,
  onFermer,
}: {
  ingredients: IngredientCuisine[];
  portions: number;
  onFermer: () => void;
}) {
  const dialogue = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const modale = dialogue.current;
    modale?.showModal();
    return () => modale?.close();
  }, []);

  return (
    <dialog
      ref={dialogue}
      className={styles.dialogue}
      aria-labelledby="titre-ingredients"
      onCancel={onFermer}
      onClick={(event) => {
        if (event.target === event.currentTarget) onFermer();
      }}
    >
      <div className={styles.panneau}>
        <header>
          <h2 id="titre-ingredients">Ingrédients</h2>
          <span>{portions} {portions === 1 ? "part" : "parts"}</span>
        </header>
        <ul className="divide-y divide-trait">
          {ingredients.map((i) => (
            <li key={i.nom} className="flex items-center gap-3 py-3">
              <span className="text-xl leading-none" aria-hidden>{i.emoji}</span>
              <span className="min-w-0 flex-1 text-[1rem] text-texte [overflow-wrap:anywhere]">{i.nom}</span>
              <span className="chiffre whitespace-nowrap text-[1rem] text-sapin">{i.quantite}</span>
            </li>
          ))}
        </ul>
        <button type="button" onClick={onFermer} className={styles.suivante}>
          Fermer
        </button>
      </div>
    </dialog>
  );
}

function EcranFin({ fiche, millisecondes }: { fiche: string; millisecondes: number }) {
  return (
    <div className={styles.fin}>
      <div className="animate-monte w-full max-w-md">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-menthe text-sapin">
          <Icone nom="coche" className="h-10 w-10" />
        </span>

        <h1 className="mt-6 text-[2.5rem] leading-[1.05] text-sapin">C&apos;est prêt.</h1>
        <p className="manuscrit mt-1 text-[1.75rem] text-sapin/75">Bon appétit&nbsp;!</p>

        <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-carte px-4 py-2.5 text-[0.9375rem] text-texte-doux shadow-carte">
          <Icone nom="horloge" className="h-4 w-4 text-vert-vif" />
          <span className="chiffre text-texte">{tempsPasse(millisecondes)}</span>
          aux fourneaux
        </p>

        <div className="mt-9 space-y-2.5">
          <Link
            href="/menu"
            className={styles.suivante}
          >
            Revenir au menu
          </Link>
          <Link
            href={fiche}
            className="flex h-14 w-full items-center justify-center rounded-xl border border-trait bg-carte font-semibold text-sapin"
          >
            Revoir la recette
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Le temps vraiment passé. « 48 s », « 23 min », « 1 h 12 » — jamais « 72 min ». */
function tempsPasse(millisecondes: number): string {
  const secondes = Math.round(millisecondes / 1000);
  if (secondes < 60) return `${secondes} s`;
  const minutes = Math.round(secondes / 60);
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

/* ========================================================================== */

/**
 * Garder l'écran allumé pendant la préparation.
 *
 * Trois pièges, dans l'ordre où ils se présentent :
 *
 *  1. **L'API n'existe pas partout** (Firefox, Safari avant 16.4, tout navigateur
 *     sur un onglet non sécurisé). On sort en silence : afficher un avertissement
 *     à quelqu'un qui a les mains dans la farine ne l'aiderait pas.
 *  2. **Le verrou est perdu dès que l'onglet passe en arrière-plan**, et le
 *     navigateur ne le rend pas au retour. Sans le `visibilitychange`, il suffit de
 *     répondre à un message pour que l'écran recommence à s'éteindre toutes les
 *     trente secondes — c'est-à-dire exactement le problème qu'on venait résoudre.
 *  3. **La demande est asynchrone.** Si le composant se démonte pendant qu'elle
 *     est en vol, on récupère un verrou orphelin que plus personne ne relâchera :
 *     l'écran d'un téléphone posé sur le plan de travail resterait allumé jusqu'à
 *     la batterie vide. D'où le drapeau `annule`.
 */
function useVerrouEcran(actif: boolean) {
  useEffect(() => {
    if (!actif || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;

    let verrou: WakeLockSentinel | null = null;
    let annule = false;

    const demander = async () => {
      if (annule || document.visibilityState !== "visible") return;
      try {
        const obtenu = await navigator.wakeLock.request("screen");
        if (annule) void obtenu.release();
        else verrou = obtenu;
      } catch {
        // Refus possible : batterie faible, mode économie d'énergie, onglet caché.
        // Ce n'est pas une erreur, c'est un repli.
      }
    };

    const surVisibilite = () => {
      if (document.visibilityState === "visible") void demander();
    };

    void demander();
    document.addEventListener("visibilitychange", surVisibilite);

    return () => {
      annule = true;
      document.removeEventListener("visibilitychange", surVisibilite);
      void verrou?.release().catch(() => {});
    };
  }, [actif]);
}

/**
 * La sonnerie, synthétisée à la volée : trois notes brèves et montantes.
 *
 * Pas de fichier audio — il faudrait le télécharger, et il arriverait en retard
 * précisément le jour où le réseau de la cuisine est mauvais. Trois notes plutôt
 * qu'un bip long : ça ne se confond pas avec une notification et ça passe par-dessus
 * le bruit d'une hotte.
 */
function jouerSonnerie(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime;
    for (const [i, frequence] of [880, 1108.7, 1318.5].entries()) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = frequence;

      // Une enveloppe, sinon l'onde coupée net produit un « clac » désagréable.
      const debut = t0 + i * 0.19;
      gain.gain.setValueAtTime(0.0001, debut);
      gain.gain.exponentialRampToValueAtTime(0.3, debut + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, debut + 0.17);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(debut);
      osc.stop(debut + 0.2);
    }
  } catch {
    // Contexte fermé ou suspendu par le système : la vibration reste.
  }
}
