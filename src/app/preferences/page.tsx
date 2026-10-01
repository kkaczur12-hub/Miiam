"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BarreOnglets } from "@/components/BarreOnglets";
import { Choix } from "@/components/EcranQuestion";
import { VideFrigo } from "@/components/VideFrigo";
import { usePlatsBannis } from "@/lib/refus";
import { lirePlacard, viderPlacard } from "@/lib/placard";
import { bascule, useReponses } from "@/lib/reponses";
import {
  LIBELLE_ALLERGENE,
  LIBELLE_APPETIT,
  LIBELLE_AMBIANCE,
  LIBELLE_CRENEAU,
  LIBELLE_MATERIEL,
  LIBELLE_OBJECTIF,
  LIBELLE_REGIME,
  NOM_MAGASIN,
  type Allergene,
  type Ambiance,
  type Appetit,
  type Creneau,
  type Materiel,
  type Objectif,
  type Regime,
} from "@/lib/types";

/**
 * Les préférences reprennent les mêmes réglages que le questionnaire, mais cette fois
 * sur une seule page : la règle « une question par écran » sert à ne pas faire abandonner
 * quelqu'un qui découvre le produit, elle n'a plus de raison d'être une fois qu'il est client.
 *
 * C'est aussi ici qu'on trouve les ingrédients détestés, volontairement repoussés
 * après le résultat : c'est une contrainte molle qui aurait fait abandonner dans le tunnel.
 */
interface IngredientBannissable {
  /** Présent depuis l'ajout du vide-frigo, qui raisonne en identifiants et non en slugs. */
  id: string;
  slug: string;
  nom: string;
  emoji: string;
}

export default function Preferences() {
  const { reponses, modifier, pret } = useReponses();
  const router = useRouter();
  const [ingredients, setIngredients] = useState<IngredientBannissable[]>([]);
  const [articlesFrigo, setArticlesFrigo] = useState<IngredientBannissable[]>([]);
  const [nbPlacard, setNbPlacard] = useState(0);
  const [plancher, setPlancher] = useState(30);
  const { bannis, reautoriser } = usePlatsBannis();

  useEffect(() => {
    fetch("/api/ingredients")
      .then((r) => r.json())
      .then((j) => setIngredients(j.ingredients ?? []))
      .catch(() => setIngredients([]));
    fetch("/api/ingredients?pour=videfrigo")
      .then((r) => r.json())
      .then((j) => setArticlesFrigo(j.ingredients ?? []))
      .catch(() => setArticlesFrigo([]));
    setNbPlacard(Object.keys(lirePlacard()).length);
  }, []);

  // Le même plancher que l'écran 3 du questionnaire. Borné à 30 € ici, le curseur
  // laissait choisir un budget que le foyer ne peut pas atteindre, et que le
  // questionnaire, lui, refusait.
  useEffect(() => {
    if (!pret) return;
    const params = new URLSearchParams({
      foyer: String(reponses.foyer),
      repas: reponses.repas.join(","),
      magasin: reponses.magasin,
    });
    fetch(`/api/budget?${params}`)
      .then((r) => r.json())
      .then((j) => setPlancher(Number(j.plancher) || 30))
      .catch(() => setPlancher(30));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pret, reponses.foyer, reponses.repas.join(","), reponses.magasin]);

  if (!pret) return <main className="min-h-dvh bg-creme" />;

  return (
    <>
      <main className="mx-auto w-full max-w-md px-5 pb-32 pt-6">
        <Link
          href="/menu"
          className="-ml-2 mb-2 inline-flex h-10 w-10 items-center justify-center rounded-full text-texte-doux transition-colors hover:bg-creme-profond"
          aria-label="Revenir au plan"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
        <h1 className="text-[2rem] leading-tight text-sapin">Préférences</h1>
        <p className="mt-2 text-texte-doux">
          Chaque changement est pris en compte au prochain menu.
        </p>

        <Section titre="Magasin">
          <Link
            href="/commencer?retour=/preferences"
            className="flex items-center justify-between rounded-carte bg-carte px-5 py-4 shadow-carte"
          >
            <span className="font-medium text-texte">
              {NOM_MAGASIN[reponses.magasin] ?? (reponses.magasin || "Non choisi")}
            </span>
            <span className="text-[0.9375rem] text-sapin underline underline-offset-4">
              Changer
            </span>
          </Link>
        </Section>

        <Section titre="Repas">
          <div className="space-y-3">
            {(["petit_dejeuner", "dejeuner", "diner"] as Creneau[]).map((c) => (
              <Choix
                key={c}
                multiple
                titre={LIBELLE_CRENEAU[c]}
                actif={reponses.repas.includes(c)}
                // Jamais zéro repas : une semaine vide s'affichait « 0 € · pile dans ton budget ».
                onClick={() => {
                  const suivant = bascule(reponses.repas, c);
                  if (suivant.length > 0) modifier({ repas: suivant });
                }}
              />
            ))}
          </div>
        </Section>

        <Section titre="Foyer">
          <div className="flex items-center justify-between rounded-carte bg-carte px-6 py-5 shadow-carte">
            <button
              type="button"
              onClick={() => modifier({ foyer: Math.max(1, reponses.foyer - 1) })}
              aria-label="Une personne de moins"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-trait text-xl text-sapin"
            >
              −
            </button>
            <span className="chiffre text-3xl text-sapin">
              {reponses.foyer} {reponses.foyer > 1 ? "personnes" : "personne"}
            </span>
            <button
              type="button"
              onClick={() => modifier({ foyer: Math.min(8, reponses.foyer + 1) })}
              aria-label="Une personne de plus"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-trait text-xl text-sapin"
            >
              +
            </button>
          </div>
        </Section>

        <Section titre="Appétit">
          <p className="-mt-2 mb-3 text-sm text-texte-doux">
            Ajuste les portions de tout le monde dans le foyer. Ça change les quantités
            achetées, donc le prix.
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(["petite", "normale", "grosse"] as Appetit[]).map((a) => {
              const actif = reponses.appetit === a;
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => modifier({ appetit: a })}
                  aria-pressed={actif}
                  className={`rounded-douce border-2 px-2 py-3 text-[0.9375rem] font-medium transition-colors ${
                    actif ? "border-vert-vif bg-menthe text-sapin" : "border-trait bg-carte text-texte"
                  }`}
                >
                  {LIBELLE_APPETIT[a]}
                </button>
              );
            })}
          </div>
        </Section>

        <Section titre="Budget par semaine et par personne">
          <div className="rounded-carte bg-carte px-5 py-6 shadow-carte">
            <div className="chiffre text-center text-3xl text-sapin">
              {Math.max(reponses.budget, plancher)} €
            </div>
            <input
              type="range"
              min={plancher}
              max={150}
              step={5}
              value={Math.max(reponses.budget, plancher)}
              onChange={(e) => modifier({ budget: Number(e.target.value) })}
              aria-label="Budget par semaine et par personne"
              className="mt-5 h-2 w-full appearance-none rounded-full bg-menthe accent-sapin
                         [&::-webkit-slider-thumb]:h-7 [&::-webkit-slider-thumb]:w-7
                         [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full
                         [&::-webkit-slider-thumb]:border-4 [&::-webkit-slider-thumb]:border-carte
                         [&::-webkit-slider-thumb]:bg-sapin"
            />
            <div className="mt-2 flex justify-between text-[0.8125rem] text-texte-doux">
              <span>{plancher} €</span>
              <span>150 €</span>
            </div>
          </div>
        </Section>

        <Section titre="Équipement">
          <div className="space-y-3">
            {(["plaque", "four", "micro_ondes", "air_fryer", "mijoteuse"] as Materiel[]).map((m) => (
              <Choix
                key={m}
                multiple
                titre={LIBELLE_MATERIEL[m]}
                actif={reponses.equipement.includes(m)}
                // Jamais zéro appareil : le matériel est un filtre dur, sans lui aucun dîner ne passe.
                onClick={() => {
                  const suivant = bascule(reponses.equipement, m);
                  if (suivant.length > 0) modifier({ equipement: suivant });
                }}
              />
            ))}
          </div>
        </Section>

        <Section titre="Objectif">
          <div className="space-y-3">
            {(["manger_mieux", "perdre_gras", "prendre_muscle", "petit_budget"] as Objectif[]).map((o) => (
              <Choix
                key={o}
                titre={LIBELLE_OBJECTIF[o]}
                actif={reponses.objectif === o}
                onClick={() => modifier({ objectif: o })}
              />
            ))}
          </div>
        </Section>

        <Section titre="Régime">
          <div className="space-y-3">
            {(["vegetarien", "pescetarien", "sans_gluten", "sans_lactose"] as Regime[]).map((r) => (
              <Choix
                key={r}
                multiple
                titre={LIBELLE_REGIME[r]}
                actif={reponses.regime.includes(r)}
                onClick={() => modifier({ regime: bascule(reponses.regime, r) })}
              />
            ))}
          </div>
        </Section>

        <Section titre="Allergies">
          <p className="-mt-2 mb-3 text-sm text-texte-doux">
            Toute recette qui contient l&apos;un de ces allergènes est écartée, sans exception.
          </p>
          <div className="flex flex-wrap gap-2">
            {(
              ["gluten", "lactose", "oeuf", "poisson", "crustaces", "mollusques", "arachide", "fruits_a_coque", "soja", "sesame", "moutarde", "celeri", "sulfites"] as Allergene[]
            ).map((a) => {
              const actif = reponses.allergies.includes(a);
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => modifier({ allergies: bascule(reponses.allergies, a) })}
                  aria-pressed={actif}
                  className={`rounded-full border px-4 py-2 text-[0.9375rem] transition-colors ${
                    actif ? "border-sapin bg-sapin text-creme" : "border-trait bg-carte text-texte"
                  }`}
                >
                  {LIBELLE_ALLERGENE[a]}
                </button>
              );
            })}
          </div>
        </Section>

        <Section titre="Ambiances">
          <div className="flex flex-wrap gap-2">
            {(["healthy", "rapide", "proteines", "gourmand", "famille", "monde"] as Ambiance[]).map((a) => {
              const actif = reponses.ambiances.includes(a);
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => modifier({ ambiances: bascule(reponses.ambiances, a, 3) })}
                  aria-pressed={actif}
                  className={`rounded-full border px-4 py-2 text-[0.9375rem] transition-colors ${
                    actif ? "border-sapin bg-sapin text-creme" : "border-trait bg-carte text-texte"
                  }`}
                >
                  {LIBELLE_AMBIANCE[a]}
                </button>
              );
            })}
          </div>
        </Section>

        <Section titre="Ce que tu as déjà">
          <VideFrigo articles={articlesFrigo} />

          {/* Le placard se remplit tout seul en rangeant les courses. On l'expose
              quand même : quelqu'un qui a déménagé, vidé ses placards ou changé de
              vie doit pouvoir remettre le compteur à zéro sans nous écrire. */}
          {nbPlacard > 0 && (
            <div className="mt-3 flex items-center gap-3 rounded-carte bg-carte p-4 shadow-carte">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-texte">
                  {nbPlacard} produit{nbPlacard > 1 ? "s" : ""} entamé
                  {nbPlacard > 1 ? "s" : ""} en mémoire
                </span>
                <span className="block text-[0.9375rem] leading-snug text-texte-doux">
                  Les restes de tes dernières courses, déduits automatiquement.
                </span>
              </span>
              <button
                type="button"
                onClick={() => {
                  viderPlacard();
                  setNbPlacard(0);
                }}
                className="shrink-0 rounded-full border border-trait px-3.5 py-2 text-[0.875rem] text-texte-doux"
              >
                Vider
              </button>
            </div>
          )}
        </Section>

        <Section titre="Ingrédients que tu ne veux pas">
          <p className="-mt-2 mb-3 text-sm text-texte-doux">
            Aucune recette qui en contient ne te sera proposée.
          </p>
          <div className="flex flex-wrap gap-2">
            {ingredients.map((i) => {
              const banni = reponses.ingredients_bannis.includes(i.slug);
              return (
                <button
                  key={i.slug}
                  type="button"
                  onClick={() =>
                    modifier({ ingredients_bannis: bascule(reponses.ingredients_bannis, i.slug) })
                  }
                  aria-pressed={banni}
                  className={`flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[0.9375rem] transition-colors ${
                    banni
                      ? "border-corail bg-corail text-white line-through"
                      : "border-trait bg-carte text-texte"
                  }`}
                >
                  <span aria-hidden>{i.emoji}</span>
                  {i.nom}
                </button>
              );
            })}
          </div>
        </Section>

        {bannis.length > 0 && (
          <Section titre="Plats refusés">
            <p className="-mt-2 mb-3 text-sm text-texte-doux">
              Ces plats ne te sont plus proposés. Touche-en un pour l&apos;autoriser à
              nouveau — un refus donné par erreur ne doit pas être irrémédiable.
            </p>
            <div className="flex flex-wrap gap-2">
              {bannis.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => reautoriser(p.id)}
                  className="flex items-center gap-2 rounded-full border border-trait bg-carte py-2 pl-3.5 pr-3 text-[0.875rem] text-texte"
                >
                  <span className="max-w-[190px] truncate line-through opacity-60">{p.titre}</span>
                  <span className="font-semibold text-sapin">Annuler</span>
                </button>
              ))}
            </div>
          </Section>
        )}

        <button
          type="button"
          onClick={() => router.push("/menu")}
          className="mt-9 flex h-14 w-full items-center justify-center rounded-full bg-sapin font-semibold text-creme"
        >
          Regénérer mon menu
        </button>
      </main>

      <BarreOnglets />
    </>
  );
}

function Section({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="mt-9">
      <h2 className="mb-3 px-1 text-[0.75rem] font-bold uppercase tracking-wider text-texte-doux">
        {titre}
      </h2>
      {children}
    </section>
  );
}
