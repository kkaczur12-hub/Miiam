"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarreOnglets } from "@/components/BarreOnglets";
import { CarteRepas } from "@/components/CarteRepas";
import { InvitationEcranAccueil } from "@/components/InvitationEcranAccueil";
import { Logo } from "@/components/Logo";
import { euros } from "@/lib/courses";
import { ajouterRemplacement, avancerSemaine, estAbonne, JOURS, useMenu } from "@/lib/menu-client";

/**
 * Écran 10 — le résultat, entièrement gratuit.
 *
 * Le prix en premier, les plats ensuite. On montre TOUT : pas de flou, pas de photo
 * cachée. Sur du trafic froid, montrer le résultat complet avant de demander l'argent
 * double le taux de paiement.
 */
export default function EcranMenu() {
  const { data, erreur, chargement, recharger } = useMenu();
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

  async function changer(recipeId: string) {
    ajouterRemplacement(recipeId);
    await recharger();
  }

  async function semaineSuivante() {
    if (!estAbonne()) {
      router.push("/paywall?de=semaine");
      return;
    }
    avancerSemaine();
    await recharger();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      <main className="mx-auto w-full max-w-md px-5 pb-40 pt-6">
        <div className="flex items-center justify-between">
          <Logo className="h-6 w-auto text-sapin" />
          {/* Préférences n'a plus d'onglet — sa place est ici, à côté du plan
              qu'elle règle, et dans l'écran Compte. */}
          <Link
            href="/preferences"
            className="flex items-center gap-1.5 rounded-full border border-trait bg-carte px-3.5 py-1.5 text-sm text-texte-doux"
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

        {/* Le prix, avant tout le reste.
            On affiche le montant des COURSES, pas celui de la nourriture consommée :
            c'est ce qu'on paiera en caisse. Annoncer le coût consommé (plus bas, parce
            qu'un paquet de riz sert plusieurs semaines) ferait une promesse démentie
            au passage en caisse — et c'est exactement la promesse qui porte le produit. */}
        <div className="mt-7 animate-monte">
          <div className="chiffre text-[3.5rem] leading-none text-sapin">
            {euros(courses.resteAAcheter)}
          </div>
          <p className="mt-1 text-lg text-texte">pour ta semaine</p>

          <p className="mt-3 text-[0.9375rem] leading-relaxed text-texte-doux">
            {menu.nb_recettes} repas · {menu.nb_sessions_cuisine}{" "}
            {menu.nb_sessions_cuisine > 1 ? "sessions de cuisine" : "session de cuisine"}
            {magasin && ` · Prévu pour ${magasin.nom}`} · {courses.nbArticles} articles
          </p>

          {/* Le verdict du budget, dit franchement.
              Tenu : on le montre, c'est la preuve que la promesse est réelle.
              Pas tenu : on l'annonce et on explique quoi changer, plutôt que
              d'afficher un gros chiffre à côté d'un budget qu'on a ignoré. */}
          {budget.tenu ? (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-menthe px-3 py-1.5 text-[0.875rem] text-sapin">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6L9 17l-5-5" />
              </svg>
              Dans ton budget de {euros(budget.cible, 0)}
            </p>
          ) : (
            <div className="mt-4 rounded-douce border border-trait bg-carte px-4 py-3.5">
              <p className="text-[0.9375rem] font-semibold text-texte">
                On n&apos;a pas pu tenir ton budget.
              </p>
              <p className="mt-1 text-[0.9375rem] leading-snug text-texte-doux">
                {budget.message}
              </p>
              <Link
                href="/preferences"
                className="mt-2.5 inline-block text-[0.9375rem] font-medium text-sapin underline underline-offset-4"
              >
                Ajuster mes réglages
              </Link>
            </div>
          )}
        </div>

        {data.alerte && (
          <p className="mt-4 rounded-douce bg-creme-profond px-4 py-3 text-sm text-texte-doux">
            {data.alerte}
          </p>
        )}

        <InvitationEcranAccueil />

        <div className="mt-8 space-y-4">
          {menu.jours.map((jour) => (
            <section
              key={jour.jour}
              className="rounded-carte bg-carte px-4 pb-3 pt-4 shadow-carte"
            >
              <h2 className="text-xl text-sapin">{JOURS[jour.jour]}</h2>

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
                      onChanger={() => changer(p.recipe_id)}
                    />
                  );
                })}
              </div>

              {/* Le total de la journée : c'est ce chiffre qui rend le produit crédible sur la muscu.
                  Volontairement pas de prix ici : le prix vit sur chaque plat et en tête d'écran.
                  Un troisième total, calculé sur une autre base, ne ferait que semer le doute. */}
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

        <div className="mt-8">
          <Link
            href="/courses"
            className="flex h-14 w-full items-center justify-center rounded-full bg-sapin font-semibold text-creme"
          >
            Voir la liste de courses
          </Link>
          <p className="mt-3 text-center text-sm text-texte-doux">
            {courses.nbArticles} produits, triés par rayon
            {magasin ? `, pour ${euros(courses.resteAAcheter)} chez ${magasin.nom}` : ""}.
          </p>

          {/* Troisième et dernier déclencheur du mur de paiement. */}
          <button
            type="button"
            onClick={semaineSuivante}
            className="mt-4 flex w-full items-center justify-center rounded-full border border-trait bg-carte py-3.5 font-semibold text-sapin"
          >
            Générer la semaine suivante
          </button>
        </div>
      </main>

      <BarreOnglets />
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
