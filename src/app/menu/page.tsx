"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Annulation, type Annulable } from "@/components/Annulation";
import { BandeauHorsLigne, BarreActivite } from "@/components/BarreActivite";
import { BarreOnglets } from "@/components/BarreOnglets";
import { CarteRepas } from "@/components/CarteRepas";
import { ComparateurMagasins } from "@/components/ComparateurMagasins";
import { InvitationConcours } from "@/components/Concours";
import { Confettis, consommerConfettis } from "@/components/Confettis";
import { Icone } from "@/components/Icones";
import { LogoMagasin } from "@/components/LogoMagasin";
import { InvitationEcranAccueil } from "@/components/InvitationEcranAccueil";
import { NotePrix } from "@/components/NotePrix";
import { euros } from "@/lib/courses";
import {
  ajouterRemplacement,
  avancerSemaine,
  definirModeEconomie,
  echangerContre,
  echangerPlusieurs,
  estDebloque,
  JOURS,
  JOURS_ESSAI,
  lireRemplacements,
  restaurerRemplacements,
  useAcces,
  useMenu,
  verifierRetourPaiement,
  type ReponseMenu,
} from "@/lib/menu-client";
import { bannirPlat, reautoriserPlat } from "@/lib/refus";
import { useCompte } from "@/lib/compte-client";
import { lireReponses } from "@/lib/reponses";
import { suivre } from "@/lib/suivi";

const ABREGE = ["LUN", "MAR", "MER", "JEU", "VEN"];

/**
 * Écran 10 — le résultat.
 *
 * Le menu se voit, le détail se déverrouille. On montre le prix de la semaine, le
 * budget tenu, les photos et les titres des plats ; on garde derrière le mur les
 * jours suivants, les ingrédients, la préparation et la liste de courses.
 *
 * C'est le compromis entre les deux thèses. Le PRD a raison de dire qu'on ne vend
 * rien à du trafic froid sans montrer le résultat — d'où les deux journées entières,
 * photos comprises. Il a tort de renoncer au compte, qui est le seul canal de retour
 * du produit et sa seule réponse au problème de rétention qu'il identifie lui-même.
 */
/**
 * `useSearchParams` force le rendu côté client : il faut donc une frontière de
 * suspense, sinon Next refuse de pré-rendre la page. Le squelette sert de
 * repli — il est de toute façon ce qu'on affiche pendant le chargement du menu.
 */
export default function PageMenu() {
  return (
    <Suspense fallback={<Squelette />}>
      <EcranMenu />
    </Suspense>
  );
}

function EcranMenu() {
  const { data, erreur, chargement, occupe, horsLigne, recharger } = useMenu();
  const acces = useAcces();
  // Relit le compte au serveur et recopie l'accès dans le navigateur : c'est ce qui
  // remet d'aplomb un abonné connecté sur un nouvel appareil, ou une résiliation.
  useCompte();
  const router = useRouter();
  const params = useSearchParams();
  const [feter, setFeter] = useState(false);
  const [annulable, setAnnulable] = useState<Annulable | null>(null);

  // On ne consomme la demande qu'une fois le menu réellement à l'écran : des
  // confettis qui tombent sur un squelette de chargement fêtent le vide.
  useEffect(() => {
    if (!chargement && data && !erreur && consommerConfettis()) setFeter(true);
  }, [chargement, data, erreur]);

  // Le retour de Stripe. Sans ce contrôle, quelqu'un qui vient de payer revient
  // sur un écran encore verrouillé : le webhook confirme le paiement côté serveur
  // quelques secondes plus tard, mais il ne peut pas toucher CE navigateur.
  //
  // Déverrouiller ne suffit pas : il faut aussi **jeter ce qui a été mis en cache
  // pendant que c'était verrouillé**, à deux endroits.
  //
  //  - `recharger()` redemande le menu. Le serveur retient les lignes de la liste
  //    de courses pour qui n'a pas payé, donc la réponse gardée en mémoire n'en
  //    contient aucune : sans ce rappel, l'onglet Courses s'ouvrait vide juste
  //    après le paiement, puis se remplissait tout seul un instant plus tard.
  //  - `router.refresh()` vide le cache du routeur. Les fiches recette sont
  //    rendues côté serveur et gardées côté client ; une fiche ouverte avant de
  //    payer restait affichée dans sa version verrouillée, sans ingrédients.
  //
  // Le drapeau évite de refaire tout cela deux fois : `recharger` change d'identité
  // à chaque rendu, et il est dans les dépendances.
  const paiementTraite = useRef(false);
  useEffect(() => {
    const idSession = params.get("session");
    if (params.get("paiement") !== "ok" || !idSession || paiementTraite.current) return;
    paiementTraite.current = true;
    verifierRetourPaiement(idSession).then(async (issue) => {
      // Payé depuis un autre navigateur, ou cookie perdu dans un aller-retour
      // d'application : le paiement est en base, il suffit de se reconnecter.
      if (issue === "connexion") {
        router.replace("/debloquer?connexion=paiement");
        return;
      }
      router.replace("/menu");
      if (issue !== "ouvert") return;
      // Le paiement lui-même est compté par le webhook Stripe, seule source fiable.
      setFeter(true);
      router.refresh();
      await recharger();
    });
  }, [params, router, recharger]);

  // Les deux dernières mesures du tunnel. « mur » ne se déclenche que si la
  // personne voit vraiment le verrou : c'est le dénominateur du taux de paiement.
  useEffect(() => {
    if (chargement || !acces.pret || !data || erreur || horsLigne) return;
    suivre("menu");
    if (!acces.debloque) suivre("mur");
  }, [chargement, acces.pret, acces.debloque, data, erreur, horsLigne]);

  if (chargement && !data) return <Squelette />;

  if (erreur || !data) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center px-8 text-center">
        <p className="text-texte-doux">{erreur ?? "Une erreur est survenue."}</p>
        <button
          onClick={() => void recharger()}
          disabled={occupe}
          className="action mt-6 rounded-full px-6 py-3 font-semibold text-creme disabled:opacity-60"
        >
          {occupe ? "Nouvelle tentative…" : "Réessayer"}
        </button>
      </main>
    );
  }

  const { menu, recettes, magasin, courses, budget } = data;
  const verrouille = acces.pret && !acces.debloque;
  const foyer = lireReponses().foyer;
  const echanges = data.echanges;
  const eco = data.economie;

  // Deux journées entières visibles : assez pour juger la variété et la qualité
  // des plats, pas assez pour se passer de l'abonnement.
  const joursVisibles = verrouille ? menu.jours.slice(0, 2) : menu.jours;
  const joursCaches = menu.jours.length - joursVisibles.length;

  async function refuser(recipeId: string) {
    const titre = recettes[recipeId]?.titre ?? "Plat refusé";
    bannirPlat(recipeId, titre);
    await recharger();
    // Un filtre dur posé sur un pouce qui glisse : on laisse huit secondes pour
    // revenir en arrière, sinon il faut aller le repêcher dans les préférences.
    setAnnulable({
      message: `« ${titre} » ne te sera plus proposé.`,
      annuler: async () => {
        reautoriserPlat(recipeId);
        await recharger();
      },
    });
  }

  async function changer(recipeId: string) {
    ajouterRemplacement(recipeId);
    await recharger();
  }

  async function echanger(recipeId: string, cibleId: string) {
    echangerContre(recipeId, cibleId);
    await recharger();
  }

  async function toutEchanger() {
    // La photo d'avant, prise avant d'écrire : c'est la seule façon d'annuler un
    // geste qui touche cinq plats d'un coup.
    const avant = lireRemplacements();
    const nb = Object.keys(echanges?.propositions ?? {}).length;
    echangerPlusieurs(
      Object.entries(echanges?.propositions ?? {}).map(([id, p]) => [id, p.recette_id])
    );
    await recharger();
    window.scrollTo({ top: 0, behavior: "smooth" });
    setAnnulable({
      message: `${nb} plat${nb > 1 ? "s" : ""} échangé${nb > 1 ? "s" : ""}.`,
      annuler: async () => {
        restaurerRemplacements(avant);
        await recharger();
        window.scrollTo({ top: 0, behavior: "smooth" });
      },
    });
  }

  async function basculerEconomie(actif: boolean) {
    definirModeEconomie(actif);
    await recharger();
    window.scrollTo({ top: 0, behavior: "smooth" });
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
      <Confettis actif={feter} />
      <BarreActivite actif={occupe} />
      <BandeauHorsLigne actif={horsLigne} />
      <Annulation action={annulable} onFini={() => setAnnulable(null)} />
      <main className={`mx-auto w-full max-w-md ${verrouille ? "pb-80" : "pb-32"}`}>
        {/* Le bandeau. Une photo d'ambiance sous un voile crème : elle réchauffe
            l'écran sans jamais disputer la lisibilité au titre. Le texte reste dans
            la moitié gauche, là où le fond est le plus calme. */}
        <header className="relative">
          <div
            className="absolute inset-0 bg-creme-profond bg-cover bg-center"
            style={{ backgroundImage: "url(/fonds/fond-menu.jpg)" }}
            aria-hidden
          />
          <div className="absolute inset-0 bg-creme/40" aria-hidden />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-creme to-transparent" aria-hidden />

          <div className="relative px-5 pb-8 pt-7">
            <div className="flex items-start justify-between gap-3">
              <p className="text-[0.75rem] font-bold uppercase tracking-[0.18em] text-corail">
                Ta semaine est prête
              </p>
              <Link
                href="/preferences"
                className="-mt-1 flex shrink-0 items-center gap-1.5 rounded-full bg-carte/90 px-3.5 py-1.5 text-sm text-sapin shadow-carte backdrop-blur"
              >
                <Icone nom="liste" className="h-4 w-4" />
                Préférences
              </Link>
            </div>

            <h1 className="mt-1 text-[2.75rem] leading-[1] text-sapin">bon appétit&nbsp;!</h1>
            <p className="manuscrit mt-1.5 text-[1.5rem] text-sapin/75">
              {/* Une phrase qui informe, pas qui rassure. « On a tout prévu pour toi »
                  ne disait rien de vérifiable et sonnait comme une promesse de marque ;
                  celle-ci énonce ce que l'écran contient réellement. */}
              Cinq jours de repas, une seule course.
            </p>

            {acces.essai && (
              <p className="mt-3 inline-block rounded-full bg-carte/90 px-3.5 py-1.5 text-[0.875rem] text-sapin shadow-carte backdrop-blur">
                Essai en cours — {acces.joursRestants}{" "}
                {acces.joursRestants > 1 ? "jours restants" : "jour restant"} sur {JOURS_ESSAI}
              </p>
            )}
          </div>
        </header>

        <div className="px-5">
          {/* Le prix et la liste, côte à côte. Ce sont les deux seules choses qu'on
              cherche en arrivant : combien, et qu'est-ce que j'achète. */}
          <div className="-mt-3 flex overflow-hidden rounded-carte bg-carte shadow-carte">
            <div className="min-w-0 flex-1 p-4">
              <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-texte-doux">
                Coût estimé
              </p>
              <p className="chiffre mt-0.5 text-[2rem] leading-none text-sapin">
                {euros(courses.resteAAcheter)}
              </p>

              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-creme-profond">
                <div
                  className={`h-full rounded-full transition-[width] duration-700 ease-out ${
                    budget.tenu ? "bg-vert-vif" : "bg-corail"
                  }`}
                  style={{ width: `${remplissage}%` }}
                />
              </div>

              {budget.tenu ? (
                <p className="mt-2 flex items-center gap-1.5 text-[0.875rem] font-semibold text-vert-vif">
                  <Icone nom="coche" className="h-4 w-4 shrink-0" />
                  {economie >= 1
                    ? `${euros(economie, 0)} sous ton budget`
                    : "Pile dans ton budget"}
                </p>
              ) : (
                <p className="mt-2 text-[0.875rem] font-semibold text-corail">
                  {euros(-economie, 0)} au-dessus de ton budget
                </p>
              )}
            </div>

            {/* Le raccourci vers la liste, en ambre : c'est le seul bloc de l'écran
                qui n'est pas vert, donc le seul qui attire l'œil sans le disputer. */}
            <Link
              href={verrouille ? "/debloquer" : "/courses"}
              className="flex w-[47%] shrink-0 flex-col justify-center gap-1 bg-ambre-pale p-4"
            >
              <span className="flex items-center gap-1.5 text-[0.8125rem] leading-tight text-ambre">
                {magasin ? (
                  <>
                    <LogoMagasin
                      id={magasin.id}
                      nom={magasin.nom}
                      couleur={magasin.couleur}
                      className="h-4 w-7"
                    />
                    Prévu pour {magasin.nom}
                  </>
                ) : (
                  <>
                    <Icone nom="panier" className="h-3.5 w-3.5 shrink-0" />
                    Prévu pour ton magasin
                  </>
                )}
              </span>
              <span className="flex items-center gap-1 font-semibold leading-tight text-texte">
                Liste de courses
                <svg viewBox="0 0 24 24" className="ml-auto h-4 w-4 shrink-0 text-ambre" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </span>
              <span className="text-[0.8125rem] leading-tight text-texte-doux">
                {courses.nbArticles} articles
              </span>
            </Link>
          </div>

          {/* Le total économisable. On annonce le prix d'arrivée, pas un pourcentage :
              « descendre à 52 € » se vérifie en caisse, « −18 % » ne se vérifie nulle part. */}
          {echanges && echanges.nb > 0 && echanges.gain_total > 0 && (
            <div className="mt-3 rounded-carte border border-menthe-trait bg-menthe/70 p-4">
              <p className="flex items-start gap-2 text-[0.9375rem] leading-snug text-sapin">
                <Icone nom="flecheBas" className="mt-0.5 h-4 w-4 shrink-0 text-vert-vif" />
                <span>
                  Tu peux descendre à{" "}
                  <span className="chiffre font-semibold">{euros(echanges.total_apres, 0)}</span> en
                  échangeant {echanges.nb} {echanges.nb > 1 ? "plats" : "plat"}.
                </span>
              </p>
              <button
                type="button"
                onClick={toutEchanger}
                disabled={occupe}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-full bg-vert-vif py-2.5 text-[0.9375rem] font-semibold text-creme"
              >
                Tout échanger — {euros(echanges.gain_total)} de moins
              </button>
            </div>
          )}

          {/* Le mode fin de mois. Actif, il se voit et il s'explique ; inactif, il est
              une proposition discrète — ce n'est pas le mode par défaut du produit. */}
          {eco?.actif ? (
            <div className="mt-3 rounded-carte border border-corail/25 bg-corail-pale/60 p-4">
              <p className="flex items-center gap-2 font-semibold text-corail">
                <Icone nom="ticket" className="h-4 w-4 shrink-0" />
                Mode fin de mois
                {eco.ecart >= 1 && ` — ${euros(eco.ecart, 0)} de moins que ta semaine habituelle.`}
              </p>
              <p className="mt-1.5 text-[0.875rem] leading-snug text-texte-doux">
                {/* Le mode ne peut rien retirer à une semaine déjà au plancher : on le
                    dit, plutôt que de laisser croire à une baisse qui n'a pas eu lieu. */}
                {eco.ecart < 1
                  ? "Ta semaine habituelle était déjà au prix le plus bas qu'on sache faire pour ton profil : il n'y a rien de plus à gratter ici."
                  : phraseCompromis(eco)}
              </p>
              <button
                type="button"
                onClick={() => basculerEconomie(false)}
                disabled={occupe}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-full border border-corail/40 py-2.5 text-[0.9375rem] font-semibold text-corail"
              >
                <Icone nom="recharger" className="h-4 w-4" />
                Revenir à ma semaine habituelle
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => basculerEconomie(true)}
              disabled={occupe}
              className="mt-3 flex w-full items-center gap-2 rounded-douce border border-trait bg-carte px-4 py-3 text-left text-[0.9375rem] text-texte shadow-carte"
            >
              <Icone nom="ticket" className="h-4 w-4 shrink-0 text-corail" />
              <span className="flex-1 leading-snug">
                <span className="font-semibold">Mode fin de mois</span> — la même semaine, au
                prix le plus bas qu'on sache faire.
              </span>
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-texte-doux" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
          )}

          <NotePrix compact />

          <ComparateurMagasins
            comparaison={data.comparaison ?? []}
            magasinActuel={magasin?.id ?? null}
            onChangement={recharger}
            compact
          />

          {data.alerte && (
            <p className="mt-3 rounded-douce bg-creme-profond px-4 py-3 text-sm text-texte-doux">
              {data.alerte}
            </p>
          )}

          {!verrouille && <InvitationEcranAccueil />}

          {/* Les jours. Un en-tête par jour, une carte par repas : la photo porte
              l'envie, et une vignette noyée dans une ligne de texte n'en donne aucune. */}
          <div className="mt-7 space-y-6">
            {joursVisibles.map((jour) => (
              <section key={jour.jour}>
                <div className="flex items-baseline gap-2.5 px-1">
                  <span className="rounded-full bg-corail px-2.5 py-1 text-[0.625rem] font-bold tracking-wider text-white">
                    {ABREGE[jour.jour]}
                  </span>
                  <h2 className="text-xl text-sapin">{JOURS[jour.jour]}</h2>
                  <span className="ml-auto text-[0.8125rem] text-texte-doux">
                    <span className="chiffre text-texte">{jour.kcal}</span> kcal ·{" "}
                    <span className="chiffre text-texte">{jour.proteines} g</span>
                  </span>
                </div>

                <div className="mt-2.5 space-y-2.5">
                  {jour.repas.map((p) => {
                    const rec = recettes[p.recipe_id];
                    if (!rec) return null;
                    // L'échange reste ouvert même derrière le mur : il ne révèle aucun
                    // contenu payant, et la promesse du produit, c'est l'argent.
                    const prop = echanges?.propositions?.[p.recipe_id];
                    return (
                      <CarteRepas
                        key={`${p.creneau}-${p.recipe_id}`}
                        recette={rec}
                        creneau={p.creneau}
                        origine={p.origine}
                        foyer={foyer}
                        onChanger={verrouille ? undefined : () => changer(p.recipe_id)}
                        onRefuser={verrouille ? undefined : () => refuser(p.recipe_id)}
                        proposition={prop}
                        onEchanger={prop ? () => echanger(p.recipe_id, prop.recette_id) : undefined}
                        occupe={occupe}
                      />
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          {verrouille && joursCaches > 0 && (
            <div className="mt-6 space-y-2.5">
              {/* Les jours cachés se nomment, avec leur cadenas.
                  C'était trois cartes grises vides, identiques au squelette de
                  chargement : on lisait une page qui n'avait pas fini de charger, pas un
                  contenu réservé. Le nom du jour et le nombre de repas ne révèlent rien
                  de payant, et ils prouvent que la suite existe. */}
              {menu.jours.slice(2).map((jour) => (
                <Link
                  key={jour.jour}
                  href="/debloquer"
                  className="flex items-center gap-3 rounded-carte border border-dashed border-trait bg-carte/70 px-4 py-3.5"
                >
                  <span className="rounded-full bg-creme-profond px-2.5 py-1 text-[0.625rem] font-bold tracking-wider text-texte-doux">
                    {ABREGE[jour.jour]}
                  </span>
                  <span className="flex-1">
                    <span className="block font-semibold text-sapin">{JOURS[jour.jour]}</span>
                    <span className="block text-[0.8125rem] text-texte-doux">
                      {jour.repas.length} repas prêts
                    </span>
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-menthe text-sapin">
                    <Icone nom="cadenas" className="h-4 w-4" />
                  </span>
                </Link>
              ))}
            </div>
          )}

          {!verrouille && (
            <div className="mt-8">
              <Link
                href="/courses"
                className="action flex h-14 w-full items-center justify-center gap-2 rounded-full font-semibold text-creme"
              >
                <Icone nom="panier" className="h-5 w-5" />
                Voir la liste de courses
              </Link>
              <button
                type="button"
                onClick={semaineSuivante}
                disabled={occupe}
                className="mt-3 flex w-full items-center justify-center gap-2 py-3 font-semibold text-vert-vif"
              >
                <Icone nom="recharger" className="h-4 w-4" />
                Régénérer la semaine
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Le mur, posé en surcouche plutôt qu'à la place du menu. */}
      {verrouille && (
        <div className="fixed inset-x-0 bottom-0 z-40 zone-sure rounded-t-carte border-t border-trait bg-carte px-5 pt-5 shadow-flottant">
          <div className="mx-auto w-full max-w-md">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-menthe text-sapin">
                <Icone nom="assiette" className="h-5 w-5" />
              </span>
              {/* On ne dit pas la même chose à quelqu'un qui découvre le produit et à
                  quelqu'un dont l'essai vient d'expirer. Sans cette distinction, la
                  seconde personne voit son menu se refermer sans un mot, ce qui se lit
                  comme une panne plutôt que comme une fin d'essai. */}
              <p className="text-lg font-semibold leading-tight text-sapin">
                {acces.termine ? "Ton essai est terminé" : "Débloque toute ta semaine"}
              </p>
            </div>

            <p className="mt-2.5 text-[0.9375rem] leading-snug text-texte-doux">
              {acces.termine ? (
                "Ton menu continue d'être généré chaque semaine. Reprends là où tu t'étais arrêté."
              ) : (
                <>
                  Tes <span className="font-semibold text-texte">{menu.nb_recettes} repas</span>{" "}
                  sont prêts. Débloque les {joursCaches} derniers jours, les ingrédients, la
                  prépa pas à pas et ta liste de courses.
                </>
              )}
            </p>

            {/* Plus de « Régénérer la semaine » ici : verrouillé, il menait tout droit à
                l'écran de paiement. Un bouton qui ne fait pas ce qu'il dit coûte plus de
                confiance qu'il ne rapporte de clics, et il grandissait d'autant un
                panneau qui cache déjà la moitié du menu. */}
            <Link
              href="/debloquer"
              className="action mt-3.5 flex w-full items-center gap-3 rounded-full py-3.5 pl-5 pr-3 text-creme"
            >
              <Icone nom="cadenas" className="h-5 w-5 shrink-0" />
              <span className="min-w-0 flex-1 text-center">
                <span className="block text-[clamp(0.9375rem,4.3vw,1.0625rem)] font-semibold">
                  {acces.termine ? "Reprendre mon abonnement" : "Débloquer recettes & liste"}
                </span>
                <span className="block text-[clamp(0.75rem,3.4vw,0.8125rem)] opacity-85">
                  39 € / an ou 4,99 € / mois
                </span>
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-creme/20">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </Link>
          </div>
        </div>
      )}

      {!verrouille && <BarreOnglets />}
      {!verrouille && acces.pret && <InvitationConcours />}
    </>
  );
}

/**
 * Ce que le mode fin de mois coûte vraiment, dit avant de le découvrir dans son
 * assiette. Les chiffres sont mesurés sur les deux menus, jamais supposés : selon
 * la bibliothèque et le profil, le mode peut très bien ne rien retirer du tout, et
 * annoncer une perte imaginaire serait le même mensonge à l'envers.
 *
 * Le premier constat, lui, est toujours vrai : à pression maximale le moteur ne
 * regarde plus que le prix, et plus du tout les goûts déclarés.
 */
function phraseCompromis(eco: Extract<ReponseMenu["economie"], { actif: true }>): string {
  const av = eco.habituelle;
  const ap = eco.actuelle;
  const pertes: string[] = [];

  if (ap.familles < av.familles)
    pertes.push(`moins de variété (${ap.familles} familles de protéines au lieu de ${av.familles})`);
  if (ap.viande_poisson < av.viande_poisson)
    pertes.push(
      `moins de viande et de poisson (${ap.viande_poisson} dîners sur 5 au lieu de ${av.viande_poisson})`
    );
  if (ap.legumineuses > av.legumineuses)
    pertes.push(
      `plus de légumineuses (${ap.legumineuses} dîners au lieu de ${av.legumineuses})`
    );

  const base = "On ne choisit plus que sur le prix : tes goûts ne pèsent plus dans le tirage.";
  return pertes.length ? `${base} Concrètement : ${pertes.join(", ")}.` : base;
}

function Squelette() {
  return (
    <main className="mx-auto w-full max-w-md animate-pulse px-5 pt-6">
      <div className="h-6 w-20 rounded bg-creme-profond" />
      <div className="mt-7 h-14 w-52 rounded bg-creme-profond" />
      <div className="mt-3 h-4 w-64 rounded bg-creme-profond" />
      <div className="mt-8 space-y-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 rounded-carte bg-carte shadow-carte" />
        ))}
      </div>
    </main>
  );
}
