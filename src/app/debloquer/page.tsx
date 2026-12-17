"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CarteConcours } from "@/components/Concours";
import { Icone, type NomIcone } from "@/components/Icones";
import { Logo } from "@/components/Logo";
import { SectionFormulesVisuel } from "@/components/SectionFormulesVisuel";
import {
  connecter,
  inscrire,
  LONGUEUR_MOT_DE_PASSE_MIN,
  useCompte,
  type EtatCompte,
} from "@/lib/compte-client";
import { concoursOuvert } from "@/lib/concours";
import { lireIntention, oublierIntention, participer } from "@/lib/concours-client";
import { euros } from "@/lib/courses";
import { activerAbonnement, useMenu } from "@/lib/menu-client";
import { suivre } from "@/lib/suivi";

const FORMULES = [
  {
    id: "mensuel",
    nom: "Mensuel",
    prix: "4,99 €",
    periode: "/ mois",
    suite: "Puis 4,99 € chaque mois, sauf résiliation.",
  },
  {
    id: "annuel",
    nom: "Annuel",
    prix: "39 €",
    periode: "/ an",
    suite: "Puis 39 € chaque année, sauf résiliation.",
  },
  {
    id: "vie",
    nom: "À vie",
    prix: "79 €",
    periode: "une fois",
    suite: "Paiement unique, sans renouvellement.",
  },
] as const;

type Formule = (typeof FORMULES)[number]["id"];
type Retour = "paiement-a-retrouver" | "paiement-annule" | null;
type Incident = { message: string; cible?: "formule" | "email" | "mot-de-passe" };
type Etape = "compte" | "paiement" | "ouverture" | null;

const INCLUS: { icone: NomIcone; texte: string }[] = [
  { icone: "assiette", texte: "Le menu complet du lundi au vendredi" },
  { icone: "poele", texte: "Les recettes avec ingrédients et étapes" },
  { icone: "liste", texte: "La liste de courses à cocher, triée par rayon" },
];

const CHAMP =
  "mt-1.5 min-h-12 w-full rounded-[0.625rem] border border-[#d6ded1] bg-[#fffcf4] px-3.5 py-2.5 text-base font-normal text-sapin transition-colors focus:border-vert-vif aria-invalid:border-[#972f20]";
const MESSAGE_ERREUR =
  "rounded-[0.625rem] border border-[#e3b3a5] bg-[#fbebe5] px-3 py-2.5 text-[0.8125rem] leading-relaxed font-semibold text-[#792e21]";

export default function Debloquer() {
  const { data } = useMenu();
  const router = useRouter();
  const compte = useCompte();

  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [connexion, setConnexion] = useState(false);
  const [formule, setFormule] = useState<Formule | null>(null);
  const [etatLocal, setEtatLocal] = useState<EtatCompte | null>(null);
  const [identifier, setIdentifier] = useState(false);
  const [retour, setRetour] = useState<Retour>(null);
  const [etape, setEtape] = useState<Etape>(null);
  const [incident, setIncident] = useState<Incident | null>(null);
  const [concours, setConcours] = useState(false);
  const [intentionConcours, setIntentionConcours] = useState(false);

  const champEmail = useRef<HTMLInputElement>(null);
  const champMotDePasse = useRef<HTMLInputElement>(null);
  const champFormule = useRef<HTMLInputElement>(null);
  const zoneErreur = useRef<HTMLParagraphElement>(null);
  const enVol = useRef(false);

  useEffect(() => {
    const intention = lireIntention();
    if (intention) {
      setConcours(true);
      setIntentionConcours(true);
    }
    const p = new URLSearchParams(window.location.search);
    if (p.get("connexion")) setConnexion(true);
    if (p.get("connexion") === "paiement") {
      // Un aller-retour Stripe n’est pas à lui seul une confirmation de paiement.
      setRetour("paiement-a-retrouver");
    } else if (p.get("paiement") === "annule") {
      setRetour("paiement-annule");
    }
  }, []);

  useEffect(() => {
    if (!incident) return;
    if (incident.cible === "email") champEmail.current?.focus();
    else if (incident.cible === "mot-de-passe") champMotDePasse.current?.focus();
    else if (incident.cible === "formule") champFormule.current?.focus();
    else zoneErreur.current?.focus();
  }, [incident]);

  // La maquette ne doit jamais pouvoir être active dans un build de production.
  const maquette =
    process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_PAYWALL_MOCK === "1";
  const reprise = retour === "paiement-a-retrouver";
  const compteVu = etatLocal ?? compte;
  const autorise = compteVu.connecte && compteVu.debloque && compteVu.abonnementActif;
  const compteConfirme =
    compteVu.connecte && Boolean(compteVu.email) && !identifier && (!reprise || autorise)
      ? compteVu
      : null;
  const dejaActif = Boolean(compteConfirme && autorise);
  const doitPayer = !reprise && !dejaActif;
  const connexionEnCours = reprise || connexion;
  const choisie = FORMULES.find((f) => f.id === formule);
  const enCours = etape !== null;
  const proposerConcours = !reprise && concoursOuvert() && Boolean(choisie || dejaActif);

  const nbRepas = data?.menu.nb_recettes ?? 0;
  const montantPanier = data?.courses.resteAAcheter;
  const magasin = data?.magasin?.nom;
  const photos = Object.values(data?.recettes ?? {})
    .filter((r) => r.image_url?.startsWith("/plats/"))
    .slice(0, 3);

  function changerCompte() {
    setIdentifier(true);
    setConnexion(true);
    setEmail("");
    setMotDePasse("");
    setIncident(null);
  }

  async function soumettre(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!compte.pret || enVol.current) return;

    if (doitPayer && !choisie) {
      setIncident({ message: "Choisis une formule pour continuer.", cible: "formule" });
      return;
    }

    if (!compteConfirme) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
        setIncident({ message: "Entre une adresse e-mail valide.", cible: "email" });
        return;
      }
      if (motDePasse.length < LONGUEUR_MOT_DE_PASSE_MIN) {
        setIncident({
          message: `Entre un mot de passe d’au moins ${LONGUEUR_MOT_DE_PASSE_MIN} caractères.`,
          cible: "mot-de-passe",
        });
        return;
      }
    }

    enVol.current = true;
    setEtape(dejaActif ? "ouverture" : compteConfirme ? "paiement" : "compte");
    setIncident(null);
    let navigation = false;

    try {
      // Le compte (identité vérifiée par le cookie côté serveur) précède toujours Stripe.
      let identite: EtatCompte | null = compteConfirme;
      if (!identite) {
        const issue = connexionEnCours
          ? await connecter(email.trim(), motDePasse)
          : await inscrire(email.trim(), motDePasse);

        if (issue.ok) {
          identite = issue.etat;
          setEtatLocal(identite);
          setIdentifier(false);
          setMotDePasse("");
        } else if (!(maquette && !reprise && issue.code === "indisponible")) {
          if (issue.code === "existe" && !connexionEnCours) {
            setConnexion(true);
            setMotDePasse("");
            setIncident({
              message: "Cette adresse a déjà un compte. Connecte-toi avec ton mot de passe.",
              cible: "mot-de-passe",
            });
          } else {
            setIncident({ message: issue.message });
          }
          return;
        }
      }

      const accesActif = identite?.debloque && identite.abonnementActif;
      if (reprise && !accesActif) {
        setIncident({
          message:
            "L’accès n’est pas actif sur ce compte. Vérifie l’adresse associée au paiement ou réessaie dans un instant. Aucun nouveau paiement n’a été lancé.",
        });
        return;
      }

      if (proposerConcours && concours && identite) {
        const r = await participer();
        if (r.ok) oublierIntention();
      }

      if (accesActif) {
        setEtape("ouverture");
        suivre("essai");
        router.replace("/menu");
        navigation = true;
        return;
      }

      if (!choisie) return;

      if (maquette) {
        activerAbonnement(choisie.id);
        suivre("essai");
        router.replace("/menu");
        navigation = true;
        return;
      }

      setEtape("paiement");
      const r = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formule: choisie.id }),
      });
      const json = (await r.json()) as { url?: string; code?: string; erreur?: string };
      if (r.ok && json.url) {
        window.location.href = json.url;
        navigation = true;
        return;
      }
      if (json.code === "deja") {
        router.replace("/menu");
        navigation = true;
        return;
      }
      if (json.code === "compte") {
        setIdentifier(true);
        setConnexion(true);
        setIncident({
          message: "Ta session n’a pas pu être confirmée. Reconnecte-toi pour continuer.",
          cible: "email",
        });
        return;
      }
      setIncident({ message: json.erreur ?? "Le paiement n’a pas pu démarrer. Réessaie dans un instant." });
    } catch {
      setIncident({ message: "La connexion a été interrompue. Vérifie ton réseau puis réessaie." });
    } finally {
      if (!navigation) {
        enVol.current = false;
        setEtape(null);
      }
    }
  }

  const libelleBouton = etape === "compte" ? "Vérification du compte…"
    : etape === "paiement" ? "Ouverture de Stripe…"
    : etape === "ouverture" ? "Ouverture du menu…"
    : !compte.pret ? "Vérification de ta connexion…"
    : dejaActif ? "Ouvrir mon menu complet"
    : reprise ? "Me connecter"
    : maquette ? "Tester sans payer"
    : "Continuer vers le paiement";

  return (
    <main className="miiam-home mx-auto w-full max-w-[66rem] px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-3 text-sapin sm:px-7 lg:pt-5">
      <header className="flex items-center justify-between gap-3 border-b border-[#d9dfd0] pb-2.5">
        <Link
          href="/menu"
          className="inline-flex min-h-11 items-center gap-2 rounded-md pr-2 text-sm font-bold"
        >
          <Fleche retour /> Mon menu
        </Link>
        <Logo className="text-sapin" />
      </header>

      <div className="mt-3 grid items-start gap-3 lg:mt-8 lg:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)] lg:gap-8">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[0.6875rem] font-bold tracking-[0.12em] uppercase">
            <span className="h-2 w-2 rounded-full border border-sapin bg-[#d5fa79]" aria-hidden="true" />
            {reprise ? "Accès au menu" : "La semaine complète"}
          </p>
          <h1 className="mt-1 text-[clamp(1.95rem,7.3vw,4.2rem)] leading-[1.01] font-semibold tracking-[-0.056em] text-balance lg:mt-2" style={{ fontFamily: "var(--font-miiam-editorial, Georgia)" }}>
            {reprise ? "Retrouve ton accès." : nbRepas > 0 ? "Ta semaine est prête." : "Ton menu entier."}
          </h1>

          {reprise ? (
            <p className="mt-2 max-w-[44ch] text-[0.9375rem] leading-relaxed text-texte-doux">
              Connecte-toi avec l’adresse du compte utilisé pour le paiement. Ce formulaire ne lance pas de nouveau paiement.
            </p>
          ) : doitPayer ? (
            <>
              <p className="mt-1.5 text-[0.8125rem] leading-snug text-texte-doux sm:text-sm">
                Deux jours de menus et leurs prix, sans carte.
              </p>
              <div className="mt-2.5 lg:mt-5" data-paywall-hero>
                <SectionFormulesVisuel />
              </div>
            </>
          ) : null}
        </div>

        <form className="min-w-0 space-y-3 rounded-[1rem] border border-[#d9dfd0] bg-[#fffcf4] p-3 sm:space-y-4 sm:p-5" noValidate onSubmit={(e) => void soumettre(e)}>
          {retour === "paiement-annule" && !dejaActif && (
            <p role="status" className="rounded-lg border border-[#e4d7b6] bg-[#fbf1db] px-3 py-2.5 text-[0.8125rem] leading-relaxed text-sapin">
              De retour de Stripe. Tu peux reprendre le paiement ou retourner à ton menu gratuit.
            </p>
          )}

          {doitPayer && (
            <fieldset
              className="min-w-0"
              disabled={enCours}
              aria-describedby={incident?.cible === "formule" ? "debloquer-erreur" : "formule-info"}
            >
              <legend className="flex items-center gap-2 text-base font-extrabold tracking-[-0.025em]">
                <Numero n="1" /> Choisis ta formule
              </legend>
              <p id="formule-info" className="mt-1 text-[0.75rem] leading-snug text-texte-doux sm:text-[0.8125rem]">
                Même accès pour les trois formules. Sans période d’essai.
              </p>
              <div data-paywall-prices className="mt-2 grid grid-cols-3 gap-1.5 sm:gap-2">
                {FORMULES.map((f, index) => (
                  <label
                    key={f.id}
                    data-paywall-plan={f.id}
                    className={[
                      "flex min-h-[5.375rem] min-w-0 cursor-pointer flex-col justify-center rounded-[0.625rem] border border-[#d6ded1] px-1.5 py-2 text-sapin transition-colors hover:border-vert-vif has-checked:border-[#2f7d4f] has-checked:bg-[#e6f4ce] sm:min-h-24 sm:px-3",
                      f.id === "mensuel" ? "bg-[#faf3e6]" : f.id === "annuel" ? "bg-[#f2f3e5]" : "bg-[#faeee6]",
                    ].join(" ")}
                  >
                    <span className="flex min-w-0 flex-wrap items-center justify-between gap-0.5 sm:gap-1">
                      <span className="text-[0.6875rem] font-bold leading-tight sm:text-sm">{f.nom}</span>
                      <input
                        type="radio"
                        name="formule"
                        ref={index === 0 ? champFormule : undefined}
                        value={f.id}
                        checked={formule === f.id}
                        aria-invalid={incident?.cible === "formule" || undefined}
                        onChange={() => { setFormule(f.id); setIncident(null); }}
                        className="h-3.5 w-3.5 shrink-0 accent-[#2f7d4f] sm:h-4 sm:w-4"
                      />
                    </span>
                    <strong className="chiffre mt-1.5 block text-[clamp(1.09rem,5.25vw,1.7rem)] leading-none whitespace-nowrap">
                      {f.prix}
                    </strong>
                    <span className="mt-0.5 block text-[0.6875rem] leading-tight text-texte-doux sm:text-[0.75rem]">{f.periode}</span>
                  </label>
                ))}
              </div>
              {incident?.cible === "formule" && (
                <p id="debloquer-erreur" role="alert" className={`mt-2 ${MESSAGE_ERREUR}`}>{incident.message}</p>
              )}
            </fieldset>
          )}

          {!reprise && (
            <div className="grid gap-2.5 rounded-[0.75rem] border border-[#d9dfd0] bg-[#f7f5eb] p-3 sm:px-4">
              <div>
                <h2 className="text-[0.8125rem] tracking-normal">{dejaActif ? "Inclus dans ton accès" : "Ce que tu débloques"}</h2>
                <ul className="mt-1.5 grid gap-1.5" role="list">
                  {INCLUS.map(({ icone, texte }) => (
                    <li key={texte} className="flex items-start gap-1.5 text-[0.75rem] leading-snug sm:text-[0.8125rem]">
                      <span className="mt-[0.04rem] shrink-0 text-vert-vif" aria-hidden="true">
                        <Icone nom={icone} className="h-3.5 w-3.5" />
                      </span>
                      {texte}
                    </li>
                  ))}
                </ul>
              </div>

              {nbRepas > 0 && montantPanier !== undefined && Number.isFinite(montantPanier) && (
                <div className="flex min-w-0 items-center justify-between gap-2 border-t border-[#d9dfd0] pt-2">
                  <div className="min-w-0">
                    <p className="text-[0.75rem] font-bold">{nbRepas} repas dans ton plan</p>
                    <p className="mt-0.5 text-[0.75rem] leading-snug text-texte-doux">
                      Panier de courses estimé {magasin ? `chez ${magasin}` : "pour la semaine"}{" "}
                      <b className="whitespace-nowrap text-sapin">{euros(montantPanier)}</b>
                    </p>
                  </div>
                  {photos.length > 0 && (
                    <div className="hidden shrink-0 gap-1 min-[360px]:flex" aria-hidden="true">
                      {photos.slice(0, 2).map((r) => (
                        <Image
                          key={r.id || r.slug}
                          src={r.image_url!}
                          alt=""
                          width={36}
                          height={36}
                          className="h-7 w-7 rounded-md object-cover min-[410px]:h-8 min-[410px]:w-8"
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <fieldset disabled={enCours} className="min-w-0">
            <legend className="flex items-center gap-2 text-base font-extrabold tracking-[-0.025em]">
              {doitPayer && <Numero n="2" />}
              {compteConfirme ? "Ton compte" : connexionEnCours ? "Connecte-toi" : "Crée ton compte"}
            </legend>
            {compteConfirme ? (
              <div className="mt-2 rounded-[0.625rem] border border-[#d6ded1] bg-[#f7f5eb] px-3 py-2.5">
                <p className="text-sm leading-snug">
                  Connecté avec <b className="break-all">{compteConfirme.email}</b>.
                </p>
                <button type="button" onClick={changerCompte} className="inline-flex min-h-11 items-center text-[0.8125rem] font-semibold underline underline-offset-2">
                  Utiliser un autre compte
                </button>
              </div>
            ) : (
              <>
                {!reprise && (
                  <p className="mt-1 text-[0.8125rem] leading-snug text-texte-doux">
                    Ta formule sera rattachée à cette adresse, pas à l’appareil.
                  </p>
                )}
                <div className="mt-2.5 grid gap-2.5">
                  <label className="block text-[0.8125rem] font-bold" htmlFor="debloquer-email">
                    Adresse e-mail
                    <input
                      ref={champEmail}
                      id="debloquer-email"
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete={connexionEnCours ? "username" : "email"}
                      autoCapitalize="none"
                      value={email}
                      required
                      aria-invalid={incident?.cible === "email" || undefined}
                      aria-describedby={incident?.cible === "email" ? "debloquer-erreur" : undefined}
                      onChange={(e) => { setEmail(e.target.value); setIncident(null); }}
                      className={CHAMP}
                    />
                    {incident?.cible === "email" && (
                      <span id="debloquer-erreur" role="alert" className={`mt-1.5 block ${MESSAGE_ERREUR}`}>{incident.message}</span>
                    )}
                  </label>

                  <label className="block text-[0.8125rem] font-bold" htmlFor="debloquer-mot-de-passe">
                    Mot de passe
                    <input
                      ref={champMotDePasse}
                      id="debloquer-mot-de-passe"
                      name="motDePasse"
                      type="password"
                      autoComplete={connexionEnCours ? "current-password" : "new-password"}
                      value={motDePasse}
                      required
                      minLength={LONGUEUR_MOT_DE_PASSE_MIN}
                      aria-invalid={incident?.cible === "mot-de-passe" || undefined}
                      aria-describedby={incident?.cible === "mot-de-passe" ? "debloquer-erreur" : !connexionEnCours ? "debloquer-indice-mdp" : undefined}
                      onChange={(e) => { setMotDePasse(e.target.value); setIncident(null); }}
                      className={CHAMP}
                    />
                    {incident?.cible === "mot-de-passe" && (
                      <span id="debloquer-erreur" role="alert" className={`mt-1.5 block ${MESSAGE_ERREUR}`}>{incident.message}</span>
                    )}
                  </label>
                </div>

                {!connexionEnCours && (
                  <p id="debloquer-indice-mdp" className="mt-1 text-xs text-texte-doux">
                    {LONGUEUR_MOT_DE_PASSE_MIN} caractères minimum.
                  </p>
                )}
                {!reprise && (
                  <button
                    type="button"
                    onClick={() => { setConnexion((valeur) => !valeur); setMotDePasse(""); setIncident(null); }}
                    className="inline-flex min-h-11 items-center text-[0.8125rem] font-semibold underline underline-offset-2"
                  >
                    {connexionEnCours ? "Créer un compte plutôt" : "J’ai déjà un compte"}
                  </button>
                )}
              </>
            )}
          </fieldset>

          {proposerConcours && (
            <details open={intentionConcours || undefined} className="rounded-[0.625rem] border border-[#e0decb] px-3 pb-2">
              <summary className="min-h-11 cursor-pointer py-3 text-[0.8125rem] leading-snug font-semibold">
                Concours (facultatif)
              </summary>
              <fieldset disabled={enCours}>
                <CarteConcours formule={choisie?.id ?? compteVu.abonnement ?? ""} coche={concours} onChange={setConcours} />
              </fieldset>
            </details>
          )}

          {incident && !incident.cible && (
            <p
              id="debloquer-erreur"
              ref={zoneErreur}
              tabIndex={-1}
              role="alert"
              className={MESSAGE_ERREUR}
            >
              {incident.message}
            </p>
          )}

          <div className="rounded-[0.875rem] border border-[#d6ded1] bg-[#edf0e3] p-3 sm:p-4">
            <div aria-live="polite" aria-atomic="true">
              {dejaActif ? (
                <p className="mb-2 text-sm font-bold">Ton accès est actif. Rien à payer.</p>
              ) : doitPayer && choisie && maquette ? (
                <p className="mb-2 text-sm font-bold">Mode démonstration. Aucun débit.</p>
              ) : doitPayer && choisie ? (
                <>
                  <dl className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                    <dt className="text-sm font-bold">À payer aujourd’hui</dt>
                    <dd className="chiffre text-[1.45rem] leading-tight whitespace-nowrap">
                      {choisie.prix} <span className="text-[0.6875rem] font-semibold tracking-normal text-texte-doux">TTC</span>
                    </dd>
                  </dl>
                  <p className="mt-0.5 mb-2 text-[0.8125rem] leading-snug text-texte-doux">{choisie.suite}</p>
                </>
              ) : doitPayer ? (
                <p className="mb-2 text-[0.8125rem] leading-snug text-texte-doux">
                  Le total s’affiche dès que tu choisis une formule.
                </p>
              ) : null}
            </div>

            {doitPayer && (
              <p className="mb-2 text-[0.75rem] leading-relaxed text-texte-doux">
                En continuant, tu acceptes les{" "}
                <Link href="/cgv" className="font-semibold text-sapin underline underline-offset-2">conditions de vente</Link>
                {" "}et la{" "}
                <Link href="/confidentialite" className="font-semibold text-sapin underline underline-offset-2">politique de confidentialité</Link>.
              </p>
            )}

            <button
              type="submit"
              disabled={enCours || !compte.pret}
              aria-busy={enCours || undefined}
              className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-[0.625rem] border border-[#9fcd52] bg-[#d5fa79] px-2.5 py-2 text-[0.9375rem] font-extrabold text-sapin transition-colors hover:bg-[#e2ffa3]"
            >
              {libelleBouton}
              {!enCours && <Fleche />}
            </button>

            {doitPayer && !maquette && (
              <p className="mt-2 text-[0.75rem] leading-relaxed text-texte-doux">
                Le débit a lieu uniquement après ta confirmation sur Stripe. Vérifie le montant et la fréquence avant de payer.
              </p>
            )}
          </div>

          {doitPayer && (
            <div className="flex flex-col gap-1 text-[0.75rem] leading-relaxed text-texte-doux">
              <p>
                Résiliation du renouvellement depuis ton compte.{" "}
                <Link href="/remboursements" className="font-semibold text-sapin underline underline-offset-2">Rétractation et remboursements</Link>.
              </p>
              <Link href="/menu" className="inline-flex min-h-11 items-center self-start font-semibold text-sapin underline underline-offset-2">
                Revenir à mon menu gratuit
              </Link>
            </div>
          )}
        </form>
      </div>
    </main>
  );
}

function Numero({ n }: { n: string }) {
  return (
    <span className="inline-grid h-6 w-6 shrink-0 place-items-center rounded-md bg-[#e5eddb] text-xs font-extrabold" aria-hidden="true">
      {n}
    </span>
  );
}

function Fleche({ retour = false }: { retour?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[1.125rem] w-[1.125rem] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={retour ? "M19 12H5m6-6-6 6 6 6" : "M5 12h14m-6-6 6 6-6 6"} />
    </svg>
  );
}
