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
import { EcranSansMenu } from "@/components/EcranSansMenu";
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

const JOURS_APERCU = 2;

function revenirEnHaut() {
  const reduire = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduire ? "auto" : "smooth" });
}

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
  const { data, erreur, chargement, occupe, horsLigne, recharger, parcours } = useMenu();
  const acces = useAcces();
  // Relit le compte au serveur et recopie l'accès dans le navigateur : c'est ce qui
  // remet d'aplomb un abonné connecté sur un nouvel appareil, ou une résiliation.
  const compte = useCompte();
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
    if (chargement || !acces.pret || !data?.menu.nb_recettes || erreur || horsLigne) return;
    suivre("menu");
    if (!acces.debloque) suivre("mur");
  }, [chargement, acces.pret, acces.debloque, data, erreur, horsLigne]);

  if (!parcours.pret || (params.get("paiement") === "ok" && params.get("session") && !parcours.existe)) {
    return <Squelette />;
  }
  if (!parcours.existe) return <EcranSansMenu {...parcours} abonne={compte.debloque} />;
  if (!acces.pret || (chargement && !data)) return <Squelette />;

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
  if (menu.nb_recettes === 0) {
    return (
      <>
        <BandeauHorsLigne actif={horsLigne} />
        <main className="mx-auto w-full max-w-[30rem] px-5 pb-32 pt-8 text-sapin">
          <h1 className="text-[clamp(2rem,7.8vw,3rem)] leading-tight">Aucun repas trouvé.</h1>
          <p className="mt-3 text-texte-doux">
            {data.alerte ?? "Aucune recette ne correspond à ces préférences. Essaie un autre équipement ou modifie les repas à planifier."}
          </p>
          <Link
            href="/preferences"
            className="mt-5 inline-flex min-h-12 items-center rounded-[0.75rem] bg-sapin px-4 py-2 font-semibold text-creme"
          >
            Revoir mes préférences
          </Link>
        </main>
        {acces.debloque && <BarreOnglets />}
      </>
    );
  }

  const verrouille = !acces.debloque;
  const foyer = lireReponses().foyer;
  const echanges = data.echanges;
  const eco = data.economie;

  // Le montant concerne bien la semaine entière, même si seuls les deux premiers
  // jours sont consultables gratuitement. Le contenu réservé garde ses liens d'origine.
  const joursVisibles = verrouille ? menu.jours.slice(0, JOURS_APERCU) : menu.jours;
  const joursCaches = verrouille ? menu.jours.slice(JOURS_APERCU) : [];
  const premiereJournee = JOURS[joursVisibles[0]?.jour ?? 0];
  const derniereJournee = JOURS[joursVisibles.at(-1)?.jour ?? 0];
  const periodeVisible =
    joursVisibles.length <= 1 ? premiereJournee : `${premiereJournee} et ${derniereJournee.toLowerCase()}`;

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
    revenirEnHaut();
    setAnnulable({
      message: `${nb} plat${nb > 1 ? "s" : ""} échangé${nb > 1 ? "s" : ""}.`,
      annuler: async () => {
        restaurerRemplacements(avant);
        await recharger();
        revenirEnHaut();
      },
    });
  }

  async function basculerEconomie(actif: boolean) {
    definirModeEconomie(actif);
    await recharger();
    revenirEnHaut();
  }

  async function semaineSuivante() {
    if (!estDebloque()) {
      router.push("/debloquer");
      return;
    }
    avancerSemaine();
    await recharger();
    revenirEnHaut();
  }

  return (
    <>
      <Confettis actif={feter} />
      <BarreActivite actif={occupe} />
      <BandeauHorsLigne actif={horsLigne} />
      <Annulation action={annulable} onFini={() => setAnnulable(null)} />
      <main
        className={`mx-auto w-full max-w-[30rem] px-5 pt-4 sm:pt-8 ${
          verrouille ? "pb-[calc(11rem+env(safe-area-inset-bottom))] [&_a]:scroll-mb-36 [&_button]:scroll-mb-36" : "pb-32"
        }`}
      >
        <header className="mb-5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="text-[0.6875rem] font-bold tracking-[0.14em] text-sapin uppercase">
              Ton menu de la semaine
            </p>
            <Link
              href="/preferences"
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-[0.625rem] border border-sapin/15 px-2.5 text-sm font-semibold text-sapin transition-colors hover:bg-menthe"
            >
              <span aria-hidden="true"><Icone nom="liste" className="h-4 w-4" /></span>
              Préférences
            </Link>
          </div>
          <h1 className="mt-2 text-[clamp(2rem,7.8vw,3rem)] leading-[1.05] tracking-[-0.06em] text-sapin">
            Ta semaine à table.
          </h1>
          <p className="mt-2 text-sm leading-snug text-texte-doux">
            {menu.nb_recettes} {menu.nb_recettes === 1 ? "repas prévu" : "repas prévus"} du lundi au vendredi.
          </p>
          {acces.essai && (
            <p className="mt-3 inline-block rounded-[0.625rem] bg-menthe px-2.5 py-1 text-[0.8125rem] font-medium text-sapin">
              Essai en cours · {acces.joursRestants}{" "}
              {acces.joursRestants > 1 ? "jours restants" : "jour restant"} sur {JOURS_ESSAI}
            </p>
          )}
        </header>

        <ResumePanier courses={courses} budget={budget} magasin={magasin} foyer={foyer} jours={menu.jours.length} />

        <div className="mt-3 grid grid-cols-2 gap-2">
          <a
            href="#tes-repas"
            className="flex min-h-14 items-center justify-center gap-1.5 rounded-[0.75rem] bg-sapin px-2 py-2.5 text-center text-sm font-semibold leading-tight text-creme transition-colors hover:bg-sapin-clair"
          >
            {verrouille ? `Voir les ${joursVisibles.length} jours gratuits` : "Voir mes repas"}
            <span aria-hidden="true"><Icone nom="flecheBas" className="h-4 w-4 text-[#d5fa79]" /></span>
          </a>
          <Link
            href={verrouille ? "/debloquer" : "/courses"}
            className="flex min-h-14 items-center justify-center gap-1.5 rounded-[0.75rem] border border-sapin/20 bg-carte px-2 py-2.5 text-center text-sm font-semibold leading-tight text-sapin transition-colors hover:bg-menthe"
          >
            <span aria-hidden="true"><Icone nom={verrouille ? "cadenas" : "panier"} className="h-4 w-4" /></span>
            <span>
              <span className="block">Liste de courses</span>
              <span className="mt-0.5 block text-[0.6875rem] font-medium text-texte-doux">
                {verrouille ? "Avec une formule" : `${courses.nbArticles} ${courses.nbArticles === 1 ? "article" : "articles"}`}
              </span>
            </span>
          </Link>
        </div>

        <details className="group mt-3 rounded-[0.875rem] border border-trait bg-carte [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-3 py-2.5 text-[0.875rem] font-semibold text-sapin">
            <span aria-hidden="true"><Icone nom="ticket" className="h-5 w-5" /></span>
            <span className="flex-1">
              Chercher un panier moins cher
              {eco?.actif && <span className="block text-xs font-medium text-texte-doux">Mode fin de mois actif</span>}
            </span>
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 group-open:rotate-180" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </summary>
          <div className="border-t border-trait px-3 pb-3">
            {echanges && echanges.nb > 0 && echanges.gain_total > 0 && (
              <div className="mt-3 rounded-carte border border-menthe-trait bg-menthe/70 p-4">
                <p className="flex items-start gap-2 text-[0.9375rem] leading-snug text-sapin">
                  <Icone nom="flecheBas" className="mt-0.5 h-4 w-4 shrink-0 text-vert-vif" />
                  <span>
                    <span className="font-semibold">Panier estimé à {euros(echanges.total_apres)}</span>{" "}
                    en échangeant {echanges.nb} {echanges.nb > 1 ? "plats" : "plat"}.
                  </span>
                </p>
                <button
                  type="button"
                  onClick={toutEchanger}
                  disabled={occupe}
                  className="mt-2.5 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-sapin px-2 py-2.5 text-[0.875rem] font-semibold leading-tight text-creme"
                >
                  Tout échanger — {euros(echanges.gain_total)} de moins
                </button>
              </div>
            )}

            {eco?.actif ? (
              <div className="mt-3 rounded-carte border border-corail/25 bg-corail-pale/60 p-4">
                <p className="flex items-center gap-2 font-semibold text-[#8b3c23]">
                  <Icone nom="ticket" className="h-4 w-4 shrink-0" />
                  Mode fin de mois actif
                </p>
                <p className="mt-1.5 text-[0.875rem] leading-snug text-texte-doux">
                  {eco.ecart === 0
                    ? "Le montant estimé est identique à celui de ta semaine habituelle."
                    : `${euros(Math.abs(eco.ecart))} ${eco.ecart > 0 ? "de moins" : "de plus"} que ta semaine habituelle sur l’estimation.`}
                  {" "}{phraseCompromis(eco)}
                </p>
                <button
                  type="button"
                  onClick={() => basculerEconomie(false)}
                  disabled={occupe}
                  className="mt-2.5 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[#8b3c23]/35 px-2 py-2.5 text-[0.875rem] font-semibold leading-tight text-[#8b3c23]"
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
                  <span className="block font-semibold text-sapin">Mode fin de mois</span>
                  <span className="mt-0.5 block text-sm text-texte-doux">
                    Privilégier le prix plutôt que tes goûts.
                  </span>
                </span>
                <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-texte-doux" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
            )}

            <ComparateurMagasins
              comparaison={data.comparaison ?? []}
              magasinActuel={magasin?.id ?? null}
              onChangement={recharger}
              compact
            />
          </div>
        </details>

        {data.alerte && (
          <p className="mt-3 rounded-douce bg-creme-profond px-4 py-3 text-sm text-texte-doux">
            {data.alerte}
          </p>
        )}

        {!verrouille && <InvitationEcranAccueil />}

        <section aria-labelledby="tes-repas" className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="tes-repas" className="scroll-mt-5 text-2xl tracking-[-0.035em] text-sapin">Tes repas</h2>
            {verrouille && (
              <span className="rounded-full bg-[#d5fa79] px-2.5 py-1 text-[0.6875rem] font-bold text-sapin">
                Aperçu gratuit
              </span>
            )}
          </div>
          {verrouille && (
            <p className="mt-1 text-sm leading-snug text-texte-doux">
              {periodeVisible} : plats, photos et prix par portion.
            </p>
          )}
          <div className="mt-5 space-y-6">
            {joursVisibles.map((jour) => (
              <section key={jour.jour}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 border-b border-trait pb-2">
                  <h3 className="text-lg text-sapin">{JOURS[jour.jour]}</h3>
                  <p className="text-[0.8125rem] text-texte-doux">
                    <span className="chiffre text-texte">{jour.kcal}</span> kcal ·{" "}
                    <span className="chiffre text-texte">{jour.proteines} g</span> de protéines
                  </p>
                </div>

                <div className="mt-2.5 space-y-2.5">
                  {jour.repas.length === 0 && (
                    <p className="rounded-xl bg-creme-profond px-3 py-2 text-sm text-texte-doux">
                      Aucun repas prévu ce jour.
                    </p>
                  )}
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
        </section>

        {verrouille && joursCaches.length > 0 && (
          <section aria-labelledby="suite-menu" className="mt-6 rounded-[0.875rem] border border-sapin/15 bg-menthe/60 p-4">
            <h2 id="suite-menu" className="text-xl text-sapin">La suite avec une formule</h2>
            <p className="mt-1.5 text-sm leading-snug text-texte-doux">
              Les {joursCaches.length} derniers jours, tous les ingrédients avec les quantités,
              les recettes pas à pas et la liste de courses par rayon.
            </p>
            <ul className="mt-3 divide-y divide-sapin/15">
              {joursCaches.map((jour) => (
                <li key={jour.jour}>
                  <Link
                    href="/debloquer"
                    className="flex min-h-11 items-center gap-2 px-1 py-2 text-sm text-sapin transition-colors hover:bg-menthe"
                  >
                    <span className="min-w-0 flex-1 font-semibold">{JOURS[jour.jour]}</span>
                    <span className="text-[0.8125rem] text-texte-doux">
                      {jour.repas.length === 0
                        ? "Aucun repas prévu"
                        : `${jour.repas.length} ${jour.repas.length === 1 ? "repas prévu" : "repas prévus"}`}
                    </span>
                    <span aria-hidden="true"><Icone nom="cadenas" className="h-4 w-4" /></span>
                    <span className="sr-only">Avec une formule payante</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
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
      </main>

      {verrouille && (
        <aside
          aria-label="Accès à la semaine complète"
          className="zone-sure fixed inset-x-0 bottom-0 z-40 border-t border-trait bg-creme px-5 pt-2 shadow-flottant"
        >
          <div className="mx-auto w-full max-w-[27.5rem]">
            {acces.termine && (
              <p className="mb-1.5 text-center text-xs font-medium text-sapin">Ton essai est terminé.</p>
            )}
            <Link
              href="/debloquer"
              className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-[0.75rem] bg-[#d5fa79] px-3 py-2.5 text-center text-[0.9375rem] font-bold leading-tight text-sapin transition-colors hover:bg-[#e1ffa0]"
            >
              <span aria-hidden="true"><Icone nom="cadenas" className="h-4 w-4" /></span>
              {acces.termine ? "Reprendre mon abonnement" : "Voir les formules payantes"}
            </Link>
            <p className="mt-1.5 text-center text-[0.75rem] leading-tight text-texte-doux">
              4,99 € par mois ou 39 € par an
            </p>
          </div>
        </aside>
      )}

      {!verrouille && <BarreOnglets />}
      {!verrouille && acces.pret && <InvitationConcours />}
    </>
  );
}

function ResumePanier({
  courses,
  budget,
  magasin,
  foyer,
  jours,
}: Pick<ReponseMenu, "courses" | "budget" | "magasin"> & { foyer: number; jours: number }) {
  // Le montant et l’écart sont comparés au centime : pas de « 0 € au-dessus »
  // pour un écart de quelques centimes, ni de prix par portion pris pour le panier.
  const estimation = courses.resteAAcheter;
  const ecart = Math.round((estimation - budget.cible) * 100) / 100;
  const depasse = ecart > 0;
  const remplissage = Math.max(0, Math.min(100, (estimation / Math.max(budget.cible, 1)) * 100));

  return (
    <section
      aria-labelledby="titre-panier-menu"
      className="rounded-[1.125rem] border border-sapin/15 bg-carte shadow-carte"
    >
      <div className="rounded-t-[1.0625rem] bg-sapin p-4 text-creme sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="titre-panier-menu" className="text-xs font-bold tracking-[0.11em] text-creme uppercase">
              Courses estimées · {jours} jours
            </h2>
            <p className="chiffre mt-1.5 text-[clamp(2.2rem,8vw,3rem)] leading-none text-[#d5fa79]">
              {euros(estimation)}
            </p>
          </div>
          {magasin && (
            <span aria-hidden="true" className="flex h-9 w-12 shrink-0 items-center justify-center rounded-lg bg-carte">
              <LogoMagasin key={magasin.id} id={magasin.id} nom={magasin.nom} couleur={magasin.couleur} className="h-5 w-9" />
            </span>
          )}
        </div>
        <p className="mt-2 text-sm font-medium leading-snug text-creme">
          Pour {foyer} {foyer === 1 ? "personne" : "personnes"}{magasin && ` chez ${magasin.nom}`}
        </p>
        <p className="mt-1 text-xs leading-snug text-creme/80">
          Hors fonds de placard. Le prix réel peut varier en caisse.
        </p>
      </div>
      <div className="px-4 pt-3 sm:px-5">
        <dl className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
          <dt className="font-medium text-texte-doux">Budget fixé pour le foyer</dt>
          <dd className="chiffre text-sapin">{euros(budget.cible, Number.isInteger(budget.cible) ? 0 : 2)}</dd>
        </dl>
        <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-creme-profond">
          <div
            className={`h-full rounded-full motion-safe:transition-[width] motion-safe:duration-300 ${
              depasse ? "bg-corail" : "bg-vert-vif"
            }`}
            style={{ width: `${remplissage}%` }}
          />
        </div>
        <p
          role="status"
          className={`mt-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[0.8125rem] font-semibold leading-snug ${
            depasse ? "bg-corail-pale text-[#8b3c23]" : "bg-menthe text-sapin"
          }`}
        >
          {!depasse && <span aria-hidden="true"><Icone nom="coche" className="h-4 w-4" /></span>}
          {depasse
            ? `Budget dépassé de ${euros(ecart)}`
            : ecart < 0
              ? `${euros(-ecart)} sous le budget`
              : "Montant égal au budget"}
        </p>
      </div>
      <div className="px-4 sm:px-5 [&>details]:mt-0 [&>details]:bg-transparent [&>details]:p-0 [&_summary]:py-2.5 [&_summary]:text-xs [&_summary]:font-medium">
        <NotePrix compact />
      </div>
    </section>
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

  const base = "Le prix passe en priorité : tes goûts ne pèsent plus dans le choix.";
  return pertes.length ? `${base} Concrètement : ${pertes.join(", ")}.` : base;
}

function Squelette() {
  return (
    <main aria-label="Chargement du menu" aria-busy="true" className="mx-auto w-full max-w-[30rem] px-5 pt-6 motion-safe:animate-pulse">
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
