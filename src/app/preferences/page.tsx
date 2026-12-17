"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { BarreOnglets } from "@/components/BarreOnglets";
import { Icone } from "@/components/Icones";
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

interface IngredientBannissable {
  id: string;
  slug: string;
  nom: string;
  emoji: string;
}

const RUBRIQUES = [
  { id: "panier", numero: "01", onglet: "Panier et foyer", titre: "Ton panier", aide: "L’enseigne, le nombre de personnes et le budget de la semaine." },
  { id: "repas", numero: "02", onglet: "Repas et goûts", titre: "À table", aide: "Ce que tu veux prévoir et comment tu aimes cuisiner." },
  { id: "restrictions", numero: "03", onglet: "À exclure", titre: "À écarter", aide: "Régimes, allergènes et recettes que tu ne veux pas retrouver." },
  { id: "placard", numero: "04", onglet: "Ton placard", titre: "Déjà chez toi", aide: "Retire de la liste de courses ce que tu as déjà." },
] as const;

const REPAS: Creneau[] = ["petit_dejeuner", "dejeuner", "diner"];
const APPETITS: Appetit[] = ["petite", "normale", "grosse"];
const MATERIELS: Materiel[] = ["plaque", "four", "micro_ondes", "air_fryer", "mijoteuse"];
const OBJECTIFS: Objectif[] = ["manger_mieux", "perdre_gras", "prendre_muscle", "petit_budget"];
const REGIMES: Regime[] = ["vegetarien", "pescetarien", "sans_gluten", "sans_lactose"];
const AMBIANCES: Ambiance[] = ["healthy", "rapide", "proteines", "gourmand", "famille", "monde"];
const ALLERGENES = Object.keys(LIBELLE_ALLERGENE) as Allergene[];

const LIEN_MENU =
  "inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl bg-sapin px-4 py-2.5 text-center text-sm font-bold text-creme transition-colors hover:bg-sapin-clair";

function normaliser(texte: string) {
  return texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").trim();
}

export default function Preferences() {
  const { reponses, modifier, pret } = useReponses();
  const [ingredients, setIngredients] = useState<IngredientBannissable[] | null>(null);
  const [articlesFrigo, setArticlesFrigo] = useState<IngredientBannissable[] | null>(null);
  const [nbPlacard, setNbPlacard] = useState(0);
  const [recherche, setRecherche] = useState("");
  const [estimation, setEstimation] = useState<{ requete: string; plancher: number | null } | null>(null);
  const { bannis, reautoriser } = usePlatsBannis();

  useEffect(() => {
    const controleur = new AbortController();
    const options = { signal: controleur.signal };
    fetch("/api/ingredients", options)
      .then((r) => {
        if (!r.ok) throw new Error("Liste indisponible");
        return r.json();
      })
      .then((j) => setIngredients(j.ingredients ?? []))
      .catch(() => { if (!controleur.signal.aborted) setIngredients([]); });
    fetch("/api/ingredients?pour=videfrigo", options)
      .then((r) => {
        if (!r.ok) throw new Error("Liste indisponible");
        return r.json();
      })
      .then((j) => setArticlesFrigo(j.ingredients ?? []))
      .catch(() => { if (!controleur.signal.aborted) setArticlesFrigo([]); });
    setNbPlacard(Object.keys(lirePlacard()).length);
    return () => controleur.abort();
  }, []);

  const requeteBudget = new URLSearchParams({
    foyer: String(reponses.foyer),
    repas: reponses.repas.join(","),
    magasin: reponses.magasin,
  }).toString();

  useEffect(() => {
    if (!pret) return;
    const controleur = new AbortController();
    fetch("/api/budget?" + requeteBudget, { signal: controleur.signal })
      .then((r) => {
        if (!r.ok) throw new Error("Estimation indisponible");
        return r.json();
      })
      .then((j) => {
        const plancher = Number(j.plancher) || null;
        if (!controleur.signal.aborted) setEstimation({ requete: requeteBudget, plancher });
      })
      .catch(() => {
        if (!controleur.signal.aborted) setEstimation({ requete: requeteBudget, plancher: null });
      });
    return () => controleur.abort();
  }, [pret, requeteBudget]);

  const estimationActuelle = estimation?.requete === requeteBudget ? estimation : null;
  const plancher = estimationActuelle?.plancher ?? 30;
  const positionBudget = Math.max(reponses.budget, plancher);
  // Conserver l'affichage des budgets hauts déjà enregistrés dans le questionnaire.
  const maximumBudget = Math.max(150, plancher >= 150 ? plancher + 25 : 150, positionBudget);
  const filtre = normaliser(recherche);
  const ingredientsVisibles = ingredients?.filter((i) => normaliser(i.nom).includes(filtre));
  const magasin = NOM_MAGASIN[reponses.magasin] ?? (reponses.magasin || "Magasin non choisi");

  return (
    <>
      <main className="miiam-home mx-auto w-full max-w-[72rem] px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-3 text-sapin sm:px-7 sm:pt-5">
        <Link
          href="/menu"
          className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-bold transition-colors hover:bg-creme-profond"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0">
            <path d="M12.5 4.5 7 10l5.5 5.5" />
          </svg>
          Retour au plan
        </Link>

        <header className="mt-1 grid min-w-0 items-end gap-5 rounded-[1.375rem] border border-[#d7dfc8] bg-[#edf1df] px-5 py-5 sm:gap-6 sm:px-8 sm:py-7 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <p className="mb-1.5 flex items-center gap-2 text-[0.6875rem] font-bold uppercase tracking-[0.14em]">
              <span className="size-2 rounded-full bg-[#a7d052]" aria-hidden="true" />
              Le plan à ta façon
            </p>
            <h1 className="font-[family-name:var(--font-miiam-editorial)] text-[clamp(2.35rem,8vw,4.2rem)] leading-[0.99] font-[650] tracking-[-0.06em]">
              Tes préférences
            </h1>
            <p className="mt-2 max-w-[43ch] text-sm leading-snug text-texte-doux sm:text-base">
              Tes changements sont pris en compte au prochain menu.
            </p>
          </div>
          {pret && <LienMenu />}
        </header>

        {!pret ? (
          <p role="status" className="px-1 pt-6 text-sm text-texte-doux">On retrouve tes réglages…</p>
        ) : (
          <div className="mt-5 grid min-w-0 gap-6 lg:mt-8 lg:grid-cols-[12.5rem_minmax(0,1fr)] lg:gap-9">
            <nav aria-label="Aller à un réglage" className="min-w-0 self-start lg:sticky lg:top-5">
              <p className="mb-2 hidden text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-texte-doux lg:block">
                Aller à
              </p>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-1">
                {RUBRIQUES.map(({ id, numero, onglet }) => (
                  <li key={id} className="min-w-0">
                    <a
                      href={"#" + id}
                      className="flex min-h-11 items-center gap-1.5 rounded-xl border border-trait bg-[#fffcf5] px-2.5 py-2 text-xs font-bold leading-tight transition-colors hover:border-sapin hover:bg-[#edf1df] sm:gap-2 sm:px-3 sm:text-sm"
                    >
                      <span className="shrink-0 text-[0.6875rem] font-semibold tabular-nums text-texte-doux" aria-hidden="true">{numero}</span>
                      <span>{onglet}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="min-w-0 space-y-8 sm:space-y-10">
              <Rubrique info={RUBRIQUES[0]}>
                <div className="grid min-w-0 gap-3 md:grid-cols-2">
                  <Bloc titre="Magasin">
                    <Link
                      href="/commencer?retour=/preferences"
                      className="mt-2 flex min-h-11 min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-trait bg-creme px-3 py-2 text-sm hover:border-sapin"
                    >
                      <span className="min-w-0 font-semibold">{magasin}</span>
                      <span className="font-bold underline underline-offset-4">Changer</span>
                    </Link>
                  </Bloc>
                  <Bloc titre="Foyer">
                    <div className="mt-2 flex min-w-0 items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => modifier({ foyer: Math.max(1, reponses.foyer - 1) })}
                        disabled={reponses.foyer <= 1}
                        aria-label="Une personne de moins"
                        className="flex size-11 shrink-0 items-center justify-center rounded-full border border-trait bg-creme text-xl font-bold"
                      >
                        −
                      </button>
                      <div aria-live="polite" aria-atomic="true" className="min-w-0 text-center">
                        <span className="chiffre text-2xl">{reponses.foyer}</span>{" "}
                        <span className="text-sm">{reponses.foyer > 1 ? "personnes" : "personne"}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => modifier({ foyer: Math.min(8, reponses.foyer + 1) })}
                        disabled={reponses.foyer >= 8}
                        aria-label="Une personne de plus"
                        className="flex size-11 shrink-0 items-center justify-center rounded-full border border-trait bg-creme text-xl font-bold"
                      >
                        +
                      </button>
                    </div>
                  </Bloc>
                </div>

                <Bloc titre="Budget" aide="Par semaine et par personne.">
                  <p className="mt-2">
                    <strong className="chiffre text-3xl">{reponses.budget} €</strong>
                    <span className="ml-2 text-xs text-texte-doux">budget enregistré</span>
                  </p>
                  <input
                    type="range"
                    min={plancher}
                    max={maximumBudget}
                    step={5}
                    value={positionBudget}
                    onChange={(e) => modifier({ budget: Number(e.target.value) })}
                    aria-label="Budget par semaine et par personne"
                    aria-valuetext={positionBudget + " euros par semaine et par personne"}
                    className="mt-1 block h-11 w-full cursor-pointer touch-pan-y accent-sapin"
                  />
                  <div className="flex flex-wrap justify-between gap-x-4 text-xs leading-snug text-texte-doux">
                    <span>
                      {estimationActuelle?.plancher != null
                        ? "Minimum estimé : " + plancher + " €"
                        : estimationActuelle
                          ? "Estimation indisponible"
                          : "Estimation en cours…"}
                    </span>
                    <span>{maximumBudget} €</span>
                  </div>
                  {estimationActuelle?.plancher != null && reponses.budget < plancher && (
                    <button
                      type="button"
                      onClick={() => modifier({ budget: plancher })}
                      className="mt-1 min-h-11 rounded-lg text-left text-sm font-semibold text-sapin underline underline-offset-4"
                    >
                      Choisir le minimum estimé ({plancher} €)
                    </button>
                  )}
                </Bloc>
              </Rubrique>

              <Rubrique info={RUBRIQUES[1]}>
                <div className="grid min-w-0 gap-3 md:grid-cols-2">
                  <Bloc titre="Repas à prévoir" aide="Garde au moins un repas.">
                    <div className="mt-3 flex flex-wrap gap-2">
                      {REPAS.map((c) => (
                        <Puce
                          key={c}
                          active={reponses.repas.includes(c)}
                          onClick={() => {
                            const suivant = bascule(reponses.repas, c);
                            if (suivant.length > 0) modifier({ repas: suivant });
                          }}
                        >
                          {LIBELLE_CRENEAU[c]}
                        </Puce>
                      ))}
                    </div>
                  </Bloc>
                  <Bloc titre="Appétit du foyer" aide="Ajuste les portions et les quantités à acheter.">
                    <div className="mt-3 flex flex-wrap gap-2">
                      {APPETITS.map((a) => (
                        <Puce key={a} active={reponses.appetit === a} onClick={() => modifier({ appetit: a })}>
                          {LIBELLE_APPETIT[a]}
                        </Puce>
                      ))}
                    </div>
                  </Bloc>
                  <Bloc titre="Objectif">
                    <div className="mt-3 flex flex-wrap gap-2">
                      {OBJECTIFS.map((o) => (
                        <Puce key={o} active={reponses.objectif === o} onClick={() => modifier({ objectif: o })}>
                          {LIBELLE_OBJECTIF[o]}
                        </Puce>
                      ))}
                    </div>
                  </Bloc>
                  <Bloc titre="Matériel" aide="Garde au moins un équipement.">
                    <div className="mt-3 flex flex-wrap gap-2">
                      {MATERIELS.map((m) => (
                        <Puce
                          key={m}
                          active={reponses.equipement.includes(m)}
                          onClick={() => {
                            const suivant = bascule(reponses.equipement, m);
                            if (suivant.length > 0) modifier({ equipement: suivant });
                          }}
                        >
                          {LIBELLE_MATERIEL[m]}
                        </Puce>
                      ))}
                    </div>
                  </Bloc>
                </div>
                <Bloc titre="Ambiances" aide="Jusqu’à trois envies à la fois.">
                  <div className="mt-3 flex flex-wrap gap-2">
                    {AMBIANCES.map((a) => {
                      const actif = reponses.ambiances.includes(a);
                      return (
                        <Puce
                          key={a}
                          active={actif}
                          disabled={!actif && reponses.ambiances.length >= 3}
                          onClick={() => modifier({ ambiances: bascule(reponses.ambiances, a, 3) })}
                        >
                          {LIBELLE_AMBIANCE[a]}
                        </Puce>
                      );
                    })}
                  </div>
                </Bloc>
              </Rubrique>

              <Rubrique info={RUBRIQUES[2]}>
                <Bloc titre="Régimes">
                  <div className="mt-3 flex flex-wrap gap-2">
                    {REGIMES.map((r) => (
                      <Puce key={r} active={reponses.regime.includes(r)} onClick={() => modifier({ regime: bascule(reponses.regime, r) })}>
                        {LIBELLE_REGIME[r]}
                      </Puce>
                    ))}
                  </div>
                </Bloc>

                <Disclosure titre="Allergènes à écarter" nombre={reponses.allergies.length}>
                  <p className="text-sm leading-snug text-texte-doux">
                    Le filtre se base sur les ingrédients renseignés dans les recettes.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {ALLERGENES.map((a) => (
                      <Puce key={a} active={reponses.allergies.includes(a)} onClick={() => modifier({ allergies: bascule(reponses.allergies, a) })}>
                        {LIBELLE_ALLERGENE[a]}
                      </Puce>
                    ))}
                  </div>
                </Disclosure>

                <Disclosure titre="Ingrédients exclus" nombre={reponses.ingredients_bannis.length}>
                  {ingredients === null ? (
                    <p role="status" className="text-sm text-texte-doux">Chargement des ingrédients…</p>
                  ) : ingredients.length === 0 ? (
                    <p role="status" className="text-sm text-texte-doux">La liste d’ingrédients n’est pas disponible pour le moment.</p>
                  ) : (
                    <>
                      <label className="block text-sm font-semibold" htmlFor="recherche-ingredients">Rechercher un ingrédient</label>
                      <input
                        id="recherche-ingredients"
                        type="search"
                        value={recherche}
                        onChange={(e) => setRecherche(e.target.value)}
                        placeholder="Par exemple : poireau"
                        className="mt-1.5 min-h-11 w-full min-w-0 rounded-xl border border-trait bg-creme px-3 py-2 text-base"
                      />
                      <div className="mt-3 flex flex-wrap gap-2">
                        {ingredientsVisibles?.map((i) => (
                          <Puce
                            key={i.slug}
                            active={reponses.ingredients_bannis.includes(i.slug)}
                            onClick={() => modifier({ ingredients_bannis: bascule(reponses.ingredients_bannis, i.slug) })}
                          >
                            <span aria-hidden="true">{i.emoji}</span>
                            {i.nom}
                          </Puce>
                        ))}
                      </div>
                      {ingredientsVisibles?.length === 0 && (
                        <p role="status" className="text-sm text-texte-doux">Aucun ingrédient ne correspond.</p>
                      )}
                    </>
                  )}
                </Disclosure>

                <Disclosure titre="Plats masqués" nombre={bannis.length}>
                  {bannis.length === 0 ? (
                    <p className="text-sm text-texte-doux">Aucun plat masqué pour le moment.</p>
                  ) : (
                    <ul className="divide-y divide-trait">
                      {bannis.map((p) => (
                        <li key={p.id} className="flex min-w-0 items-center justify-between gap-2 py-1.5 text-sm">
                          <span className="min-w-0 wrap-anywhere text-texte-doux">{p.titre}</span>
                          <button
                            type="button"
                            onClick={() => reautoriser(p.id)}
                            aria-label={"Réautoriser " + p.titre}
                            className="min-h-11 shrink-0 rounded-lg px-2 font-semibold underline underline-offset-4 hover:bg-creme-profond"
                          >
                            Réautoriser
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </Disclosure>
              </Rubrique>

              <Rubrique info={RUBRIQUES[3]}>
                <Disclosure titre="Produits déjà chez toi">
                  {articlesFrigo === null ? (
                    <p role="status" className="text-sm text-texte-doux">Chargement des produits…</p>
                  ) : articlesFrigo.length === 0 ? (
                    <p role="status" className="text-sm text-texte-doux">La liste des produits n’est pas disponible pour le moment.</p>
                  ) : (
                    <VideFrigo articles={articlesFrigo} />
                  )}
                </Disclosure>
                <Bloc titre="Stock gardé en mémoire">
                  <div className="mt-1 flex min-w-0 flex-wrap items-center justify-between gap-2 text-sm text-texte-doux">
                    <p>{nbPlacard > 0 ? nbPlacard + " produit" + (nbPlacard > 1 ? "s" : "") + " entamé" + (nbPlacard > 1 ? "s" : "") + " enregistré" + (nbPlacard > 1 ? "s" : "") + "." : "Pas de reste de courses enregistré."}</p>
                    {nbPlacard > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          viderPlacard();
                          setNbPlacard(0);
                        }}
                        className="min-h-11 shrink-0 rounded-lg px-2 font-semibold text-sapin underline underline-offset-4 hover:bg-creme-profond"
                      >
                        Vider le stock
                      </button>
                    )}
                  </div>
                </Bloc>
              </Rubrique>

              <LienMenu />
            </div>
          </div>
        )}
      </main>

      <BarreOnglets />
    </>
  );
}

function Rubrique({ info, children }: { info: (typeof RUBRIQUES)[number]; children: ReactNode }) {
  return (
    <section id={info.id} aria-labelledby={info.id + "-titre"} className="min-w-0 scroll-mt-5 border-t border-trait pt-4 sm:pt-5">
      <div className="mb-3.5 flex min-w-0 items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#dff2ae] text-sm font-bold tabular-nums" aria-hidden="true">
          {info.numero}
        </span>
        <div className="min-w-0">
          <h2 id={info.id + "-titre"} className="font-[family-name:var(--font-miiam-editorial)] text-[1.85rem] leading-none font-[650] tracking-[-0.045em]">
            {info.titre}
          </h2>
          <p className="mt-1 text-sm leading-snug text-texte-doux">{info.aide}</p>
        </div>
      </div>
      <div className="min-w-0 space-y-3">{children}</div>
    </section>
  );
}

function Bloc({ titre, aide, children }: { titre: string; aide?: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl border border-trait bg-[#fffcf5] p-3.5 sm:p-4">
      <h3 className="text-base leading-snug">{titre}</h3>
      {aide && <p className="mt-1 text-sm leading-snug text-texte-doux">{aide}</p>}
      {children}
    </div>
  );
}

function Disclosure({ titre, nombre, children }: { titre: string; nombre?: number; children: ReactNode }) {
  return (
    <details className="group min-w-0 rounded-xl border border-trait bg-[#fffcf5] px-3.5 sm:px-4">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 py-2.5 text-sm font-bold [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">{titre}</span>
        {nombre !== undefined && (
          <span className="min-w-7 shrink-0 rounded-md bg-[#edf1df] px-1.5 py-0.5 text-center text-xs tabular-nums" aria-label={nombre + " sélectionné" + (nombre > 1 ? "s" : "")}>
            {nombre}
          </span>
        )}
        <svg aria-hidden="true" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0 transition-transform group-open:rotate-180">
          <path d="m4 7 5 4.5L14 7" />
        </svg>
      </summary>
      <div className="min-w-0 border-t border-trait pb-3.5 pt-3">{children}</div>
    </details>
  );
}

function Puce({ active, onClick, disabled, children }: { active: boolean; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={"inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-lg border px-3 py-2 text-left text-sm font-semibold leading-snug transition-colors " + (
        active ? "border-sapin bg-[#dff2ae] text-sapin" : "border-trait bg-carte text-texte hover:border-sapin"
      )}
    >
      {children}
      {active && <Icone nom="coche" className="size-3.5 shrink-0" />}
    </button>
  );
}

function LienMenu() {
  return (
    <Link href="/menu" className={LIEN_MENU}>
      Voir mon menu
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0 text-[#dff2ae]">
        <path d="M3.5 10h12M11 5.5l4.5 4.5-4.5 4.5" />
      </svg>
    </Link>
  );
}
