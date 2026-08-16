"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { euros } from "@/lib/courses";
import { demarrerEssai, JOURS_ESSAI, useAcces, useMenu } from "@/lib/menu-client";

/**
 * L'écran de déverrouillage — le seul endroit du produit où l'on tape quelque chose,
 * et il n'arrive qu'après avoir montré le résultat.
 *
 * Trois principes, dans cet ordre :
 *
 *  1. **On montre avant de demander.** Le prix de la semaine, le nombre d'articles,
 *     l'enseigne et trois vraies photos du menu sont là, au-dessus du champ. Sur du
 *     trafic froid, c'est ce qui fait la différence entre un mur et une proposition.
 *  2. **On ne cache pas la facturation.** La date exacte du premier prélèvement, le
 *     montant, et la promesse d'un e-mail avant. Un client qui comprend ne conteste pas ;
 *     un litige bancaire coûte 15 € et abîme le compte.
 *  3. **Résiliable en un clic, et c'est vrai.** Écrit ici, tenu dans l'écran Compte.
 */

const FORMULES = [
  {
    id: "annuel",
    titre: "Annuel",
    prix: "39 €",
    periode: "/ an",
    equivalent: "3,25 € par mois",
    vedette: true,
    badge: "Le plus choisi",
  },
  {
    id: "mensuel",
    titre: "Mensuel",
    prix: "9,99 €",
    periode: "/ mois",
    equivalent: "sans engagement",
    vedette: false,
  },
  {
    id: "vie",
    titre: "À vie",
    prix: "79 €",
    periode: "une fois",
    equivalent: "aucun abonnement",
    vedette: false,
  },
] as const;

export default function Debloquer() {
  const { data } = useMenu();
  const acces = useAcces();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [formule, setFormule] = useState<string>("annuel");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const maquette = process.env.NEXT_PUBLIC_PAYWALL_MOCK === "1";
  const emailValide = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());

  const nbRepas = data?.menu.nb_recettes ?? 15;
  const nbArticles = data?.courses.nbArticles ?? 0;
  const cout = data?.courses.resteAAcheter ?? 0;
  const magasin = data?.magasin?.nom;

  const photos = Object.values(data?.recettes ?? {})
    .filter((r) => r.image_url)
    .slice(0, 3);

  // Un essai déjà consommé ne se represente pas : promettre « gratuit 3 jours » à
  // quelqu'un qui vient de les épuiser serait un mensonge, et Stripe facturerait
  // immédiatement. On bascule le discours sans changer l'écran.
  const essaiDisponible = !acces.termine && !acces.abonne;

  const finEssai = new Date();
  finEssai.setDate(finEssai.getDate() + (essaiDisponible ? JOURS_ESSAI : 0));
  const dateFin = finEssai.toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  const choisie = FORMULES.find((f) => f.id === formule)!;

  async function soumettre() {
    if (!emailValide) {
      setErreur("Il manque une adresse valide.");
      return;
    }
    setEnCours(true);
    setErreur(null);

    if (maquette) {
      // Stripe n'est pas encore branché. On démarre l'essai localement : ça débloque
      // exactement ce que le vrai paiement débloquera, pour que le reste du produit
      // soit testable de bout en bout.
      demarrerEssai(email.trim());
      router.replace("/menu");
      return;
    }

    const r = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        formule,
        email: email.trim(),
        essai: essaiDisponible ? JOURS_ESSAI : 0,
      }),
    });
    const json = await r.json();
    if (json.url) window.location.href = json.url;
    else {
      setErreur(json.erreur ?? "Le paiement n'a pas pu démarrer.");
      setEnCours(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-10 pt-5">
      <Link
        href="/menu"
        aria-label="Revenir au menu"
        className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-texte-doux"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </Link>

      <div className="animate-monte">
        <h1 className="mt-3 text-[2.125rem] leading-[1.08] text-sapin">
          Ta semaine est prête&nbsp;!
        </h1>
        <p className="mt-2 text-texte-doux">
          {essaiDisponible
            ? `Entre ton e-mail pour débloquer tes ${nbRepas} repas.`
            : "Ton essai est terminé. Choisis ta formule pour retrouver tes menus."}
        </p>

        {/* Ce qu'on a déjà fabriqué pour la personne. On le montre avant de demander. */}
        <div className="mt-5 rounded-carte bg-carte p-4 shadow-carte">
          {photos.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {photos.map((r) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={r.id}
                  src={r.image_url!}
                  alt={r.titre}
                  className="aspect-[3/4] w-full rounded-xl object-cover"
                />
              ))}
            </div>
          )}

          <div className="mt-4 grid grid-cols-3 divide-x divide-trait">
            <Stat valeur={String(nbRepas)} libelle="repas" />
            <Stat valeur={String(nbArticles)} libelle="articles" />
            <Stat valeur={euros(cout)} libelle="de courses" />
          </div>

          {magasin && (
            <p className="mt-3 border-t border-trait pt-3 text-center text-[0.9375rem] text-texte-doux">
              Prévue pour <span className="font-semibold text-texte">{magasin}</span>
            </p>
          )}
        </div>

        <label className="mt-6 block">
          <span className="sr-only">Ton e-mail</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="Ton e-mail"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErreur(null);
            }}
            className="h-14 w-full rounded-full border border-trait bg-carte px-5 text-[1.0625rem] text-texte outline-none placeholder:text-texte-doux focus:border-sapin"
          />
        </label>

        <div className="mt-4 space-y-2.5">
          {FORMULES.map((f) => {
            const actif = formule === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFormule(f.id)}
                aria-pressed={actif}
                className={`flex w-full items-center gap-3 rounded-douce border px-4 py-3.5 text-left transition-colors ${
                  actif ? "border-sapin bg-menthe" : "border-trait bg-carte"
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                    actif ? "border-sapin" : "border-trait"
                  }`}
                >
                  {actif && <span className="h-2.5 w-2.5 rounded-full bg-sapin" />}
                </span>
                <span className="flex-1">
                  <span className="flex items-baseline gap-1.5">
                    <span className="chiffre text-[1.25rem] text-sapin">{f.prix}</span>
                    <span className="text-[0.9375rem] text-texte-doux">{f.periode}</span>
                    {"badge" in f && f.badge && (
                      <span className="ml-1 rounded-full bg-sapin px-2 py-0.5 text-[0.625rem] font-bold uppercase tracking-wider text-creme">
                        {f.badge}
                      </span>
                    )}
                  </span>
                  <span className="block text-[0.8125rem] text-texte-doux">{f.equivalent}</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* La facturation, écrite en clair. C'est ce qui évite les litiges bancaires. */}
        <div className="mt-4 rounded-douce bg-menthe px-4 py-3.5 text-[0.9375rem] text-sapin">
          {essaiDisponible ? (
            <>
              <p className="font-semibold">Aucun débit aujourd&apos;hui.</p>
              <p className="mt-0.5 opacity-90">
                Ta carte ne sert qu&apos;à activer l&apos;essai.
              </p>
              <dl className="mt-2.5 space-y-1 border-t border-menthe-trait pt-2.5">
                <div className="flex gap-2">
                  <dt className="w-24 shrink-0 font-semibold">Avant la fin</dt>
                  <dd className="opacity-90">un e-mail avant toute facturation.</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-24 shrink-0 font-semibold">Le {dateFin}</dt>
                  <dd className="opacity-90">
                    {choisie.prix} {choisie.periode}. Annulable en un clic.
                  </dd>
                </div>
              </dl>
            </>
          ) : (
            <>
              <p className="font-semibold">
                {choisie.prix} {choisie.periode}, débité aujourd&apos;hui.
              </p>
              <p className="mt-0.5 opacity-90">
                Tu as déjà utilisé ton essai gratuit. Résiliation en un clic, à tout moment.
              </p>
            </>
          )}
        </div>

        {erreur && <p className="mt-3 text-center text-[0.9375rem] text-corail">{erreur}</p>}

        <button
          type="button"
          onClick={soumettre}
          disabled={enCours}
          className="mt-4 flex w-full flex-col items-center justify-center rounded-full bg-sapin py-3.5 text-creme transition-transform active:scale-[0.985] disabled:opacity-50"
        >
          <span className="text-[1.0625rem] font-semibold">
            {enCours ? "…" : `Débloquer mes ${nbRepas} repas`}
          </span>
          <span className="text-[0.8125rem] opacity-80">
            {essaiDisponible
              ? `Essai gratuit ${JOURS_ESSAI} jours · 0 € aujourd'hui`
              : `${choisie.prix} ${choisie.periode}`}
          </span>
        </button>

        <div className="mt-5 grid grid-cols-3 gap-2 text-center text-[0.75rem] text-texte-doux">
          <Garantie titre="Annulation" detail="en un clic" />
          <Garantie titre="Sans engagement" detail="à tout moment" />
          <Garantie titre="Paiement" detail="sécurisé" />
        </div>

        {maquette && (
          <p className="mt-6 rounded-douce bg-creme-profond px-4 py-3 text-center text-[0.8125rem] text-texte-doux">
            Mode maquette : Stripe n&apos;est pas encore connecté. Aucune carte n&apos;est
            demandée et aucun paiement n&apos;est effectué.
          </p>
        )}
      </div>
    </main>
  );
}

function Stat({ valeur, libelle }: { valeur: string; libelle: string }) {
  return (
    <div className="px-1 text-center">
      <div className="chiffre text-[1.375rem] leading-tight text-sapin">{valeur}</div>
      <div className="text-[0.75rem] text-texte-doux">{libelle}</div>
    </div>
  );
}

function Garantie({ titre, detail }: { titre: string; detail: string }) {
  return (
    <div>
      <div className="font-semibold text-texte">{titre}</div>
      <div>{detail}</div>
    </div>
  );
}
