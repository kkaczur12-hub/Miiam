"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { BarreOnglets } from "@/components/BarreOnglets";
import { BlocConcours } from "@/components/Concours";
import { Icone, type NomIcone } from "@/components/Icones";
import { Logo } from "@/components/Logo";
import { LogoMagasin } from "@/components/LogoMagasin";
import { connecter, inscrire, LONGUEUR_MOT_DE_PASSE_MIN, useCompte, type EtatCompte } from "@/lib/compte-client";
import { euros } from "@/lib/courses";
import { libelleSemaine, lireHistorique, type SemainePassee } from "@/lib/historique";
import { avancerSemaine, choisirSemaine, resilier, useAcces } from "@/lib/menu-client";
import { lireReponses } from "@/lib/reponses";
import { NOM_MAGASIN } from "@/lib/types";

const CARTE = "rounded-[1.15rem] border border-[#dfdfd1] bg-[#fffdf8] p-4 shadow-[0_8px_24px_-20px_#133a2b35] sm:p-5";
const PRINCIPAL = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-sapin px-4 py-2.5 text-center text-sm font-bold text-creme transition-colors hover:bg-sapin-clair disabled:opacity-55";
const SECONDAIRE = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-sapin/20 px-3.5 py-2 text-center text-sm font-semibold text-sapin transition-colors hover:bg-menthe disabled:opacity-55";
const CHAMP = "mt-1.5 min-h-12 w-full min-w-0 rounded-xl border border-[#cbd3c8] bg-white px-3.5 py-2.5 text-base text-sapin outline-offset-2";
const FORMULES: Record<string, { nom: string; detail: string }> = {
  annuel: { nom: "Abonnement annuel", detail: "39 € par an" },
  mensuel: { nom: "Abonnement mensuel", detail: "4,99 € par mois" },
  vie: { nom: "Accès à vie", detail: "79 € en un seul paiement. Aucun renouvellement." },
};
const DOCUMENTS = [
  { href: "/cgv", titre: "Conditions de vente" },
  { href: "/confidentialite", titre: "Confidentialité" },
  { href: "/remboursements", titre: "Remboursements" },
  { href: "/mentions-legales", titre: "Mentions légales" },
] as const;

export default function Compte() {
  const router = useRouter();
  const serveur = useCompte();
  const accesLocal = useAcces();
  const [compteRecu, setCompteRecu] = useState<EtatCompte | null>(null);
  const compte = compteRecu ?? serveur;
  const [magasin, setMagasin] = useState("");
  const [historique, setHistorique] = useState<SemainePassee[]>([]);
  const [action, setAction] = useState<"portail" | "deconnexion" | "menu" | null>(null);
  const [erreur, setErreur] = useState<{ cible: "portail" | "deconnexion"; texte: string } | null>(null);
  const actionEnCours = useRef(false);
  const [navigationEnCours, naviguer] = useTransition();

  useEffect(() => {
    const choisi = lireReponses().magasin;
    if (typeof choisi === "string") setMagasin(choisi);
    // Une ancienne valeur locale mal formée ne doit pas faire tomber tout le compte.
    const semaines = lireHistorique();
    if (Array.isArray(semaines)) setHistorique(semaines.filter(semaineValide));
  }, []);

  useEffect(() => {
    if (action !== "menu" || navigationEnCours) return;
    actionEnCours.current = false;
    setAction(null);
  }, [action, navigationEnCours]);

  const chargement = !serveur.pret && !compteRecu;
  const maquette = process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_PAYWALL_MOCK === "1";
  const apercuLocal = !compte.connecte && maquette && accesLocal.debloque;
  // En production, seul le serveur donne le statut de facturation de cet écran.
  const accesComplet = compte.debloque || apercuLocal;
  const formule = compte.abonnement ? FORMULES[compte.abonnement] : undefined;
  const essaiExistant = compte.debloque && !compte.abonnementActif && Boolean(compte.essaiDebut);
  const statut = chargement ? "Vérification…" : apercuLocal ? "Aperçu local" : accesComplet ? "Accès complet" : compte.connecte ? "Accès gratuit" : "Non connecté";
  const nomMagasin = Object.hasOwn(NOM_MAGASIN, magasin) ? NOM_MAGASIN[magasin] : undefined;

  function commencer(cible: typeof action) {
    if (actionEnCours.current) return false;
    actionEnCours.current = true;
    setAction(cible);
    setErreur(null);
    return true;
  }

  function terminer() {
    actionEnCours.current = false;
    setAction(null);
  }

  async function ouvrirPortail() {
    if (!compte.connecte || !commencer("portail")) return;
    try {
      const reponse = await fetch("/api/portail", { method: "POST" });
      const data = (await reponse.json()) as { url?: string; erreur?: string };
      if (!reponse.ok || !data.url) {
        setErreur({ cible: "portail", texte: data.erreur ?? "Impossible d’ouvrir l’espace de facturation pour le moment." });
        return;
      }
      const destination = new URL(data.url);
      if (destination.protocol !== "https:") throw new Error("Adresse de facturation inattendue");
      window.location.assign(destination.href);
    } catch {
      setErreur({ cible: "portail", texte: "L’espace de facturation n’a pas pu s’ouvrir. Réessaie dans un instant." });
    } finally {
      terminer();
    }
  }

  async function quitterCompte() {
    if (!commencer("deconnexion")) return;
    try {
      // On ne dit pas que la session est fermée si le serveur n'a pas effacé le cookie.
      const reponse = await fetch("/api/compte", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "deconnexion" }),
      });
      const etat = (await reponse.json()) as { connecte?: boolean };
      if (!reponse.ok || etat.connecte !== false) throw new Error("Session non effacée");
      try { resilier(); } catch { /* Le navigateur peut refuser le cookie miroir. */ }
      setCompteRecu({ connecte: false, email: "", debloque: false, abonnement: null, abonnementActif: false, essaiDebut: null });
      router.replace("/");
    } catch {
      setErreur({ cible: "deconnexion", texte: "La déconnexion n’a pas été confirmée. Réessaie quand tu as du réseau." });
    } finally {
      terminer();
    }
  }

  function ouvrirSemaine(semaine?: string) {
    if (!commencer("menu")) return;
    if (semaine) choisirSemaine(semaine);
    else avancerSemaine();
    naviguer(() => router.push("/menu"));
  }

  return (
    <>
      <main className="miiam-home mx-auto w-full max-w-[64rem] px-4 pb-32 sm:px-7">
        <header className="flex min-h-16 items-center justify-between gap-3 sm:min-h-[4.5rem]">
          <Link href="/" aria-label="Accueil Miiam" className="inline-flex min-h-11 items-center rounded">
            <Logo />
          </Link>
          <Link href="/contact" className="inline-flex min-h-11 items-center gap-1.5 rounded px-2 text-sm font-semibold text-sapin hover:underline">
            Aide <Fleche diagonale />
          </Link>
        </header>

        <section className="relative isolate flex min-h-40 flex-col justify-center overflow-hidden rounded-[1.15rem] bg-[#12392c] px-5 py-5 text-[#fffdf4] sm:min-h-48 sm:px-8 sm:py-7" aria-labelledby="compte-titre">
          <svg aria-hidden="true" viewBox="0 0 270 186" fill="none" className="pointer-events-none absolute -right-7 -top-5 -z-10 h-[125%] w-auto text-[#dceba0]/35 sm:right-6">
            <ellipse cx="190" cy="75" rx="103" ry="61" transform="rotate(-22 190 75)" stroke="currentColor" />
            <ellipse cx="190" cy="75" rx="82" ry="49" transform="rotate(-22 190 75)" stroke="currentColor" />
            <ellipse cx="190" cy="75" rx="61" ry="37" transform="rotate(-22 190 75)" stroke="currentColor" />
            <path d="M213 21c-15-17-26-18-43-13 9 10 23 14 43 13Zm1 1c5-17 14-24 29-29-1 14-13 23-29 29Z" stroke="currentColor" />
            <path d="m155 114 37-62 28 17-37 62-4-8-9 .7-4-8-9 .7Z" stroke="currentColor" />
            <path d="m192 70 15 9m-19-2 15 9m-19-2 10 6" stroke="currentColor" />
          </svg>
          <p className="text-[0.6875rem] font-bold tracking-[0.16em] text-[#e2ee97] uppercase">Ton espace Miiam</p>
          <h1 id="compte-titre" className="mt-1 text-[clamp(2.6rem,7vw,4.2rem)] leading-[1.05] font-[family-name:var(--font-miiam-editorial)] font-semibold tracking-[-0.06em]">
            Mon compte<span className="text-[#e2ee97]">.</span>
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="rounded bg-[#e2ee97] px-2 py-1 text-[0.6875rem] font-bold text-[#103829]" aria-live="polite">{statut}</span>
            <p className="text-sm text-[#fffdf4]/90">Ton accès, tes habitudes et tes semaines.</p>
          </div>
        </section>

        <div className="mt-4 grid items-start gap-4 lg:grid-cols-[1.15fr_1fr]">
          <div className="min-w-0 space-y-4">
            {chargement ? (
              <section className={CARTE} aria-label="Connexion">
                <p className="text-sm text-texte-doux" role="status">Vérification de ta connexion…</p>
                <Link href="/commencer" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-sapin underline underline-offset-4">Créer un menu sans attendre</Link>
              </section>
            ) : compte.connecte ? (
              <section className={CARTE} aria-labelledby="identite-titre">
                <Titre id="identite-titre" icone="cadenasOuvert">Connexion</Titre>
                <p className="mt-3 text-sm text-texte-doux">Adresse du compte</p>
                <p className="font-semibold text-sapin [overflow-wrap:anywhere]">{compte.email}</p>
                <button type="button" className={`${SECONDAIRE} mt-3`} disabled={action !== null} onClick={quitterCompte}>
                  {action === "deconnexion" ? "Déconnexion…" : "Se déconnecter"}
                </button>
                {erreur?.cible === "deconnexion" && <p className="mt-2 text-sm text-[#9b351d]" role="alert">{erreur.texte}</p>}
              </section>
            ) : (
              <FormulaireCompte onConnecte={setCompteRecu} />
            )}

            {!chargement && (
              <section className={CARTE} aria-labelledby="abonnement-titre">
                <Titre id="abonnement-titre" icone="ticket">Abonnement</Titre>
                {accesComplet ? (
                  <>
                    <p className="mt-3 text-lg leading-tight font-bold text-sapin">
                      {apercuLocal ? "Aperçu de l’accès complet" : essaiExistant ? "Accès temporaire en cours" : formule?.nom ?? "Abonnement actif"}
                    </p>
                    <p className="mt-1.5 text-[0.9375rem] leading-snug text-texte-doux">
                      {apercuLocal ? "Mode de développement. Aucun paiement n’a été effectué." : essaiExistant ? "Cet accès correspond à un essai ouvert auparavant." : formule?.detail ?? "Tes menus complets, recettes et listes de courses sont disponibles."}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link href="/menu" className={PRINCIPAL}>Voir mon menu <Fleche /></Link>
                      {compte.connecte && compte.abonnement !== "vie" && (
                        <button type="button" className={SECONDAIRE} onClick={ouvrirPortail} disabled={action !== null}>
                          {action === "portail" ? "Ouverture du portail…" : "Gérer mon abonnement"}
                        </button>
                      )}
                    </div>
                    {compte.connecte && compte.abonnement !== "vie" && (
                      <p className="mt-2.5 text-xs leading-snug text-texte-doux">Factures, carte et résiliation dans l’espace Stripe. Ouvrir cet espace ne change rien à ta formule.</p>
                    )}
                    {erreur?.cible === "portail" && <p className="mt-2 text-sm text-[#9b351d]" role="alert">{erreur.texte} <Link href="/contact" className="font-semibold underline">Contacter l’aide</Link></p>}
                  </>
                ) : (
                  <>
                    <p className="mt-3 text-lg leading-tight font-bold text-sapin">
                      {compte.connecte && compte.abonnement ? "Pas d’abonnement actif" : "Ton aperçu gratuit"}
                    </p>
                    <p className="mt-1.5 text-[0.9375rem] leading-snug text-texte-doux">
                      Les deux premiers jours sont visibles sans carte. Une formule payante débloque la semaine complète, les recettes détaillées et ta liste de courses.
                    </p>
                    <Link href={compte.connecte ? "/debloquer" : "/#tarifs"} className={`${SECONDAIRE} mt-3`}>Voir les formules <Fleche /></Link>
                  </>
                )}
              </section>
            )}

            {(historique.length > 0 || accesComplet) && (
              <section className={CARTE} aria-labelledby="semaines-titre">
                <Titre id="semaines-titre" icone="horloge">Mes semaines</Titre>
                <p className="mt-2 text-[0.8125rem] leading-snug text-texte-doux">
                  Historique de cet appareil. Si tes préférences ont changé, le menu est recalculé avec tes réglages actuels.
                </p>
                {historique.length > 0 && (
                  <ul className="mt-3 divide-y divide-[#e1e2d5]">
                    {historique.slice(0, 3).map((s) => <LigneSemaine key={s.semaine} semaine={s} onChoisir={ouvrirSemaine} bloque={action !== null} />)}
                  </ul>
                )}
                {historique.length > 3 && (
                  <details className="mt-2 border-t border-[#e1e2d5]">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded py-2 text-sm font-semibold text-sapin marker:content-none [&::-webkit-details-marker]:hidden">
                      Afficher les autres semaines <Fleche />
                    </summary>
                    <ul className="divide-y divide-[#e1e2d5]">
                      {historique.slice(3).map((s) => <LigneSemaine key={s.semaine} semaine={s} onChoisir={ouvrirSemaine} bloque={action !== null} />)}
                    </ul>
                  </details>
                )}
                {accesComplet && (
                  <button type="button" className={`${SECONDAIRE} mt-3`} onClick={() => ouvrirSemaine()} disabled={action !== null}>
                    Générer la semaine suivante <Fleche />
                  </button>
                )}
              </section>
            )}
          </div>

          <aside className="min-w-0 space-y-4" aria-label="Réglages et aide">
            <section className={CARTE} aria-labelledby="habitudes-titre">
              <Titre id="habitudes-titre" icone="feuille">Mes habitudes</Titre>
              <div className="mt-3 divide-y divide-[#e1e2d5] rounded-xl border border-[#e1e2d5]">
                <LigneLien href="/commencer?retour=/compte" titre="Mon magasin" detail={nomMagasin ?? "Choisir une enseigne"}>
                  {nomMagasin ? <LogoMagasin key={magasin} id={magasin} nom={nomMagasin} className="h-7 w-7" /> : <Icone nom="panier" />}
                </LigneLien>
                <LigneLien href="/preferences" titre="Préférences" detail="Repas, budget, équipement et régime">
                  <Icone nom="liste" />
                </LigneLien>
              </div>
            </section>

            <section className={CARTE} aria-labelledby="aide-titre">
              <Titre id="aide-titre" icone="liste">Aide et documents</Titre>
              <Link href="/contact" className={`${SECONDAIRE} mt-3`}>Contacter l’aide <Fleche diagonale /></Link>
              <ul className="mt-2 grid grid-cols-1 gap-x-3 min-[365px]:grid-cols-2">
                {DOCUMENTS.map((d) => (
                  <li key={d.href}>
                    <Link href={d.href} className="inline-flex min-h-11 items-center rounded text-sm text-sapin underline decoration-[#9aaa9c] underline-offset-4 hover:decoration-sapin">{d.titre}</Link>
                  </li>
                ))}
              </ul>
            </section>

            {compte.connecte && <BlocConcours />}
          </aside>
        </div>
      </main>
      {(compte.connecte || historique.length > 0 || apercuLocal) && <BarreOnglets />}
    </>
  );
}

function FormulaireCompte({ onConnecte }: { onConnecte: (compte: EtatCompte) => void }) {
  const [inscription, setInscription] = useState(false);
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [visible, setVisible] = useState(false);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const requete = useRef(false);

  function mode(nouveau: boolean) {
    setInscription(nouveau);
    setMotDePasse("");
    setVisible(false);
    setErreur("");
  }

  async function soumettre(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (requete.current) return;
    requete.current = true;
    setEnCours(true);
    setErreur("");
    try {
      const resultat = await (inscription ? inscrire : connecter)(email.trim(), motDePasse);
      if (resultat.ok && resultat.etat.connecte) {
        setMotDePasse("");
        onConnecte(resultat.etat);
      } else if (!resultat.ok) {
        if (inscription && resultat.code === "existe") {
          mode(false);
          setErreur("Cette adresse a déjà un compte. Connecte-toi avec ton mot de passe.");
        } else {
          setErreur(resultat.message);
        }
      } else {
        setErreur("La connexion n’a pas été confirmée. Réessaie dans un instant.");
      }
    } finally {
      requete.current = false;
      setEnCours(false);
    }
  }

  return (
    <section className={CARTE} aria-labelledby="connexion-titre">
      <Titre id="connexion-titre" icone="cadenasOuvert">{inscription ? "Créer un compte" : "Se connecter"}</Titre>
      <p className="mt-2 text-[0.9375rem] leading-snug text-texte-doux">
        {inscription ? "Retrouve ton accès sur un autre appareil. Créer un compte ne déclenche aucun paiement." : "Retrouve ton accès Miiam avec l’adresse liée à ton compte."}
      </p>
      <div role="group" aria-label="Mode d’accès" className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-[#eff0e5] p-1">
        {[{ titre: "Connexion", nouveau: false }, { titre: "Inscription", nouveau: true }].map(({ titre, nouveau }) => (
          <button key={titre} type="button" aria-pressed={inscription === nouveau} disabled={enCours} onClick={() => { if (inscription !== nouveau) mode(nouveau); }}
            className={`min-h-11 rounded-lg px-2 text-[0.8125rem] font-bold ${inscription === nouveau ? "bg-white text-sapin shadow-sm" : "text-texte-doux hover:text-sapin"}`}>
            {titre}
          </button>
        ))}
      </div>
      <form className="mt-4" onSubmit={soumettre} aria-busy={enCours}>
        <fieldset className="min-w-0" disabled={enCours}>
          <label htmlFor="compte-email" className="block text-sm font-semibold text-sapin">Adresse e-mail</label>
          <input id="compte-email" name="email" type="email" autoComplete="username" autoCapitalize="none" inputMode="email" required className={CHAMP}
            value={email} onChange={(e) => { setEmail(e.target.value); setErreur(""); }} />
          <label htmlFor="compte-mdp" className="mt-3.5 block text-sm font-semibold text-sapin">Mot de passe</label>
          <div className="relative">
            <input id="compte-mdp" name="password" type={visible ? "text" : "password"} required
              minLength={inscription ? LONGUEUR_MOT_DE_PASSE_MIN : undefined}
              aria-describedby={inscription ? "compte-mdp-aide" : undefined}
              autoComplete={inscription ? "new-password" : "current-password"}
              className={`${CHAMP} pr-[5.7rem]`} value={motDePasse}
              onChange={(e) => { setMotDePasse(e.target.value); setErreur(""); }} />
            <button type="button" className="absolute right-1 bottom-0.5 min-h-11 rounded-lg px-2 text-xs font-semibold text-sapin underline underline-offset-4"
              onClick={() => setVisible((v) => !v)} aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}>
              {visible ? "Masquer" : "Afficher"}
            </button>
          </div>
          {inscription && <p id="compte-mdp-aide" className="mt-1.5 text-xs text-texte-doux">Au moins {LONGUEUR_MOT_DE_PASSE_MIN} caractères.</p>}
          {erreur && <p className="mt-3 rounded-lg bg-[#fae8df] px-3 py-2 text-sm leading-snug text-[#8b301a]" role="alert">{erreur}</p>}
          <button type="submit" className={`${PRINCIPAL} mt-4 w-full`} disabled={enCours}>
            {enCours ? (inscription ? "Création du compte…" : "Connexion…") : inscription ? "Créer mon compte" : "Se connecter"}
          </button>
        </fieldset>
      </form>
      <Link href="/commencer" className="mt-1 inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-sapin underline underline-offset-4">
        Créer un menu sans compte <Fleche />
      </Link>
    </section>
  );
}

function Titre({ id, icone, children }: { id: string; icone: NomIcone; children: ReactNode }) {
  return (
    <h2 id={id} className="flex items-center gap-2.5 text-lg font-bold text-sapin">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[#dbe1ba] bg-[#eef2d5]" aria-hidden="true"><Icone nom={icone} /></span>
      {children}
    </h2>
  );
}

function LigneLien({ href, titre, detail, children }: { href: string; titre: string; detail: string; children: ReactNode }) {
  return (
    <Link href={href} className="flex min-h-16 items-center gap-2.5 rounded-lg px-3 py-2.5 text-sapin transition-colors hover:bg-[#eff3e9]">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[#e2e4d7] bg-[#f7f6ec]" aria-hidden="true">{children}</span>
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block text-sm font-bold">{titre}</span>
        <span className="block text-[0.8125rem] text-texte-doux">{detail}</span>
      </span>
      <Fleche />
    </Link>
  );
}

function LigneSemaine({ semaine, onChoisir, bloque }: { semaine: SemainePassee; onChoisir: (iso: string) => void; bloque: boolean }) {
  const libelle = libelleSemaine(semaine.semaine);
  return (
    <li>
      <button type="button" onClick={() => onChoisir(semaine.semaine)} disabled={bloque} aria-label={`Revoir la semaine du ${libelle}`}
        className="flex min-h-14 w-full items-center gap-2 rounded-lg px-1 py-2.5 text-left text-sapin hover:bg-[#eff3e9] disabled:opacity-55">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">{libelle}</span>
          <span className="block truncate text-xs text-texte-doux">{semaine.plats.join(" · ") || `${semaine.nbRepas} repas`}</span>
        </span>
        <span className="shrink-0 text-right text-sm tabular-nums">{euros(semaine.cout)}</span>
        <Fleche />
      </button>
    </li>
  );
}

function semaineValide(semaine: SemainePassee): boolean {
  if (!semaine || typeof semaine.semaine !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(semaine.semaine)) return false;
  const date = new Date(`${semaine.semaine}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === semaine.semaine
    && Array.isArray(semaine.plats) && Number.isFinite(semaine.cout) && Number.isFinite(semaine.nbRepas);
}

function Fleche({ diagonale = false }: { diagonale?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0" aria-hidden="true">
      <path d={diagonale ? "M6 18 18 6M7 6h11v11" : "m9 6 6 6-6 6"} />
    </svg>
  );
}
