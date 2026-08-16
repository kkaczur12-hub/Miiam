"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarreOnglets } from "@/components/BarreOnglets";
import { CarteRepas } from "@/components/CarteRepas";
import { ComparateurMagasins } from "@/components/ComparateurMagasins";
import { InvitationEcranAccueil } from "@/components/InvitationEcranAccueil";
import { NotePrix } from "@/components/NotePrix";
import { Logo } from "@/components/Logo";
import { euros } from "@/lib/courses";
import {
  ajouterRemplacement,
  avancerSemaine,
  estDebloque,
  JOURS,
  JOURS_ESSAI,
  useAcces,
  useMenu,
} from "@/lib/menu-client";

const ABREGE = ["LUN", "MAR", "MER", "JEU", "VEN"];

/**
 * Écran 10 — le résultat.
 *
 * Le menu est visible, le détail est verrouillé. On montre le prix de la semaine,
 * le budget tenu, les photos et les titres des plats ; on garde derrière le mur les
 * jours suivants, les ingrédients, la préparation pas à pas et la liste de courses.
 *
 * C'est le compromis entre les deux thèses. Le PRD a raison de dire qu'on ne vend
 * rien à du trafic froid sans montrer le résultat — d'où les deux journées entières,
 * photos comprises. Il a tort de renoncer au compte, qui est le seul canal de retour
 * du produit et sa seule réponse au problème de rétention qu'il identifie lui-même.
 * On montre, puis on demande.
 */
export default function EcranMenu() {
  const { data, erreur, chargement, recharger } = useMenu();
  const acces = useAcces();
  const router = useRouter();

  if (chargement && !data) return <Squelette />;

  if (erreur || !data) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center px-8 text-center">
        <p className="text-texte-doux">{erreur ?? "Une erreur est survenue."}</p>
        <button
          onClick={() => router.push("/")}
          className="mt-6 rounded-full bg-sapin px-6 py-3 font-semibold text-creme"
        >
          Recommencer
        </button>
      </main>
    );
  }

  const { menu, recettes, magasin, courses, budget } = data;
  const verrouille = acces.pret && !acces.debloque;

  // Deux journées entières visibles : assez pour juger la variété et la qualité
  // des plats, pas assez pour se passer de l'abonnement.
  const joursVisibles = verrouille ? menu.jours.slice(0, 2) : menu.jours;
  const joursCaches = menu.jours.length - joursVisibles.length;

  async function changer(recipeId: string) {
    ajouterRemplacement(recipeId);
    await recharger();
  }

  async function semaineSuivante() {
    if (!estDebloque()) {
      router.push("/debloquer");
      return;
    }
    avancerSemaine();
    await recharger();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const economie = budget.cible - budget.reel;
  const remplissage = Math.min(100, (budget.reel / Math.max(budget.cible, 1)) * 100);

  return (
    <>
      <main className={`mx-auto w-full max-w-md px-5 pt-6 ${verrouille ? "pb-72" : "pb-40"}`}>
        <div className="flex items-center justify-between gap-3">
          <Logo className="h-8 w-auto text-sapin" />
          <Link
            href="/preferences"
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-trait bg-carte px-3.5 py-1.5 text-sm text-texte-doux"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 6h14M5 12h14M5 18h14" />
              <circle cx="9" cy="6" r="2" />
              <circle cx="15" cy="12" r="2" />
              <circle cx="8" cy="18" r="2" />
            </svg>
            Préférences
          </Link>
        </div>

        {acces.essai && (
          <p className="mt-4 rounded-douce bg-menthe px-4 py-2.5 text-[0.9375rem] text-sapin">
            Essai en cours — {acces.joursRestants}{" "}
            {acces.joursRestants > 1 ? "jours restants" : "jour restant"} sur {JOURS_ESSAI}.
          </p>
        )}

        {/* Le prix, avant tout le reste. C'est le montant des courses, pas celui de
            la nourriture consommée : c'est ce qu'on paiera en caisse. */}
        <div className="mt-6 animate-monte">
          <div className="chiffre text-[3.5rem] leading-none text-sapin">
            {euros(courses.resteAAcheter)}
          </div>
          <p className="mt-1 text-lg text-texte">pour ta semaine, du lundi au vendredi</p>

          {/* La barre de budget transforme un chiffre isolé en preuve.
              « 16 € sous ton budget » se comprend d'un coup d'œil ; « 73,78 € » non. */}
          <div className="mt-4 rounded-carte bg-carte p-4 shadow-carte">
            <div className="h-2 w-full overflow-hidden rounded-full bg-creme-profond">
              <div
                className={`h-full rounded-full transition-[width] duration-700 ease-out ${
                  budget.tenu ? "bg-sapin" : "bg-corail"
                }`}
                style={{ width: `${remplissage}%` }}
              />
            </div>
            {budget.tenu ? (
              <p className="mt-2.5 flex items-center gap-1.5 text-[0.9375rem] font-semibold text-sapin">
                <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
                {economie >= 1
                  ? `${euros(economie, 0)} sous ton budget de ${euros(budget.cible, 0)}`
                  : `Pile dans ton budget de ${euros(budget.cible, 0)}`}
              </p>
            ) : (
              <div className="mt-2.5">
                <p className="text-[0.9375rem] font-semibold text-texte">
                  Au-dessus de ton budget de {euros(budget.cible, 0)}
                </p>
                <p className="mt-1 text-[0.9375rem] leading-snug text-texte-doux">
                  {budget.message}
                </p>
                <Link
                  href="/preferences"
                  className="mt-2 inline-block text-[0.9375rem] font-medium text-sapin underline underline-offset-4"
                >
                  Ajuster mes réglages
                </Link>
              </div>
            )}

            {/* Le chiffre est une estimation haute, et le dire vaut mieux que le taire :
                une bonne surprise en caisse construit la confiance, l'inverse la détruit. */}
            <NotePrix compact />
          </div>

          {/* Raccourci vers la liste : c'est la deuxième chose qu'on cherche après le prix. */}
          <Link
            href={verrouille ? "/debloquer" : "/courses"}
            className="mt-3 flex items-center gap-3 rounded-carte bg-carte p-4 shadow-carte"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-menthe text-sapin">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 8h16l-1.4 10.2a2 2 0 0 1-2 1.8H7.4a2 2 0 0 1-2-1.8L4 8z" />
                <path d="M8.5 8V6a3.5 3.5 0 0 1 7 0v2" />
              </svg>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-texte">Liste de courses</span>
              <span className="block text-[0.9375rem] text-texte-doux">
                {courses.nbArticles} articles
                {magasin ? ` · prévue pour ${magasin.nom}` : ""}
              </span>
            </span>
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-texte-doux" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </Link>

          {/* Où faire ces courses au moins cher. C'est le prolongement direct de la
              promesse : le menu dit combien tu paieras, ceci dit où le payer le moins. */}
          <ComparateurMagasins
            comparaison={data.comparaison ?? []}
            magasinActuel={magasin?.id ?? null}
            onChangement={recharger}
            compact
          />

          <p className="mt-3 text-[0.9375rem] text-texte-doux">
            {menu.nb_recettes} repas · {menu.nb_sessions_cuisine}{" "}
            {menu.nb_sessions_cuisine > 1 ? "sessions de cuisine" : "session de cuisine"}
          </p>
        </div>

        {data.alerte && (
          <p className="mt-4 rounded-douce bg-creme-profond px-4 py-3 text-sm text-texte-doux">
            {data.alerte}
          </p>
        )}

        {!verrouille && <InvitationEcranAccueil />}

        <div className="mt-8 space-y-4">
          {joursVisibles.map((jour) => (
            <section
              key={jour.jour}
              className="rounded-carte bg-carte px-4 pb-3 pt-4 shadow-carte"
            >
              <div className="flex items-baseline gap-2.5">
                <span className="rounded-full bg-menthe px-2.5 py-1 text-[0.625rem] font-bold tracking-wider text-sapin">
                  {ABREGE[jour.jour]}
                </span>
                <h2 className="text-xl text-sapin">{JOURS[jour.jour]}</h2>
              </div>

              <div className="mt-1 divide-y divide-trait">
                {jour.repas.map((p) => {
                  const rec = recettes[p.recipe_id];
                  if (!rec) return null;
                  return (
                    <CarteRepas
                      key={`${p.creneau}-${p.recipe_id}`}
                      recette={rec}
                      creneau={p.creneau}
                      origine={p.origine}
                      onChanger={verrouille ? undefined : () => changer(p.recipe_id)}
                    />
                  );
                })}
              </div>

              {/* Les totaux du jour : c'est ce chiffre qui rend le produit crédible
                  sur la muscu. Volontairement pas de prix ici — le prix vit sur
                  chaque plat et en tête d'écran. */}
              <div className="mt-1 flex items-center gap-4 border-t border-trait pt-3 text-[0.9375rem]">
                <span className="text-texte-doux">
                  <span className="chiffre text-texte">{jour.kcal}</span> kcal
                </span>
                <span className="text-texte-doux">
                  <span className="chiffre text-texte">{jour.proteines} g</span> de protéines
                </span>
              </div>
            </section>
          ))}
        </div>

        {verrouille && joursCaches > 0 && (
          <div className="relative mt-4">
            {/* Un aperçu volontairement tronqué : on prouve que la suite existe. */}
            <div className="rounded-carte bg-carte px-4 py-5 shadow-carte" aria-hidden>
              {menu.jours.slice(2).map((jour) => (
                <div key={jour.jour} className="flex items-center gap-3 py-2.5">
                  <span className="rounded-full bg-menthe px-2.5 py-1 text-[0.625rem] font-bold tracking-wider text-sapin">
                    {ABREGE[jour.jour]}
                  </span>
                  <span className="h-3 flex-1 rounded-full bg-creme-profond" />
                </div>
              ))}
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 rounded-b-carte bg-gradient-to-t from-creme to-transparent" />
          </div>
        )}

        {!verrouille && (
          <div className="mt-8">
            <Link
              href="/courses"
              className="flex h-14 w-full items-center justify-center rounded-full bg-sapin font-semibold text-creme"
            >
              Voir la liste de courses
            </Link>
            <button
              type="button"
              onClick={semaineSuivante}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-trait bg-carte py-3.5 font-semibold text-sapin"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12a9 9 0 0 1 15.5-6.2M21 12a9 9 0 0 1-15.5 6.2" />
                <path d="M19 3v5h-5M5 21v-5h5" />
              </svg>
              Régénérer la semaine
            </button>
          </div>
        )}
      </main>

      {/* Le mur, posé en surcouche plutôt qu'à la place du menu. */}
      {verrouille && (
        <div className="fixed inset-x-0 bottom-0 z-40 zone-sure border-t border-trait bg-creme/95 px-5 pt-5 shadow-flottant backdrop-blur-md">
          <div className="mx-auto w-full max-w-md">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-menthe text-sapin">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4.5" y="10.5" width="15" height="9.5" rx="2.5" />
                  <path d="M8 10.5V7a4 4 0 0 1 8 0v3.5" />
                </svg>
              </span>
              <div className="min-w-0 flex-1">
                {/* On ne dit pas la même chose à quelqu'un qui découvre le produit et à
                    quelqu'un dont l'essai vient d'expirer. Sans cette distinction, la
                    seconde personne voit son menu se refermer sans un mot, ce qui se lit
                    comme une panne plutôt que comme une fin d'essai. */}
                <p className="font-semibold text-texte">
                  {acces.termine
                    ? "Ton essai est terminé"
                    : `Tes ${menu.nb_recettes} repas sont prêts`}
                </p>
                <p className="mt-0.5 text-[0.9375rem] leading-snug text-texte-doux">
                  {acces.termine
                    ? "Ton menu continue d'être généré chaque semaine. Reprends là où tu t'étais arrêté."
                    : `Débloque les ${joursCaches} derniers jours, les ingrédients, la préparation pas à pas et ta liste de courses.`}
                </p>
              </div>
            </div>

            <Link
              href="/debloquer"
              className="mt-4 flex w-full flex-col items-center justify-center rounded-full bg-sapin py-3.5 text-creme"
            >
              <span className="text-[1.0625rem] font-semibold">
                {acces.termine ? "Reprendre mon abonnement" : "Débloquer ma semaine"}
              </span>
              <span className="text-[0.8125rem] opacity-80">
                {acces.termine
                  ? "À partir de 3,25 € par mois"
                  : `Essai gratuit ${JOURS_ESSAI} jours · 0 € aujourd'hui`}
              </span>
            </Link>
            <p className="mt-2.5 text-center text-[0.8125rem] text-texte-doux">
              Résiliation en un clic, à tout moment.
            </p>
          </div>
        </div>
      )}

      {!verrouille && <BarreOnglets />}
    </>
  );
}

function Squelette() {
  return (
    <main className="mx-auto w-full max-w-md animate-pulse px-5 pt-6">
      <div className="h-6 w-20 rounded bg-creme-profond" />
      <div className="mt-7 h-14 w-52 rounded bg-creme-profond" />
      <div className="mt-3 h-4 w-64 rounded bg-creme-profond" />
      <div className="mt-8 space-y-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-52 rounded-carte bg-carte shadow-carte" />
        ))}
      </div>
    </main>
  );
}
