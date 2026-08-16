"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { activerAbonnement } from "@/lib/menu-client";

/**
 * Écran 12 — le mur de paiement.
 *
 * Il ne se déclenche que sur trois actions : la liste de courses, les étapes d'une
 * recette, la semaine suivante. Jamais avant, jamais ailleurs.
 *
 * Le gros chiffre est le prix par semaine ; la ligne du dessous donne le vrai montant,
 * lisible, pas grise sur crème en corps 9. On garde l'effet psychologique sans prendre
 * le moindre risque sur la clarté — c'est ce qui évite les litiges bancaires.
 */

const FORMULES = [
  {
    id: "annuel",
    parSemaine: "0,75 €",
    detail: "Facturé 39 € par an · Résiliable en un clic",
    vedette: true,
  },
  {
    id: "mensuel",
    parSemaine: "2,30 €",
    detail: "Facturé 9,99 € par mois · Résiliable en un clic",
    vedette: false,
  },
];

const MESSAGES: Record<string, { titre: string; detail: (n: string) => string }> = {
  courses: {
    titre: "Ta liste de courses est prête.",
    detail: (n) => n,
  },
  recette: {
    titre: "Les étapes de cette recette t'attendent.",
    detail: (n) => `${n} — écrite pas à pas, pour quelqu'un qui cuisine mal.`,
  },
  semaine: {
    titre: "Ta semaine suivante est prête.",
    detail: () => "Un nouveau menu, un nouveau budget, une nouvelle liste.",
  },
};

export default function Paywall() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-creme" />}>
      <Contenu />
    </Suspense>
  );
}

function Contenu() {
  const params = useSearchParams();
  const router = useRouter();
  const [enCours, setEnCours] = useState<string | null>(null);

  const de = params.get("de") ?? "courses";
  const info = params.get("info") ?? params.get("titre") ?? "";
  const message = MESSAGES[de] ?? MESSAGES.courses;

  const retour = de === "recette" ? "/menu" : "/menu";
  const maquette = process.env.NEXT_PUBLIC_PAYWALL_MOCK === "1";

  async function payer(formule: string) {
    setEnCours(formule);

    if (maquette) {
      // Stripe n'est pas encore branché. On déverrouille exactement ce que le vrai
      // paiement déverrouillera, pour que le reste du produit soit testable de bout en bout.
      activerAbonnement(formule);
      router.replace(de === "courses" ? "/courses" : "/menu");
      return;
    }

    const r = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ formule, retour: de }),
    });
    const json = await r.json();
    if (json.url) window.location.href = json.url;
    else setEnCours(null);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-10 pt-6">
      <div className="flex justify-end">
        <Link href={retour} aria-label="Fermer" className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-texte-doux">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </Link>
      </div>

      <div className="animate-monte">
        <h1 className="text-[2rem] leading-tight text-sapin">{message.titre}</h1>
        {info && <p className="mt-2 text-texte-doux">{message.detail(info)}</p>}
        <p className="mt-2 text-texte-doux">
          Débloque-la et reçois un nouveau menu chaque vendredi.
        </p>

        <div className="mt-7 rounded-douce bg-menthe px-4 py-3.5 text-center text-[0.9375rem] text-sapin">
          Tu économises environ <span className="font-semibold">40 € par mois</span> sur tes courses.
        </div>

        <div className="mt-6 space-y-3">
          {FORMULES.map((f) => (
            <div
              key={f.id}
              className={`rounded-carte bg-carte p-5 shadow-carte ${
                f.vedette ? "border-2 border-sapin" : "border border-trait"
              }`}
            >
              {f.vedette && (
                <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-sapin px-3 py-1 text-[0.6875rem] font-bold uppercase tracking-wider text-creme">
                  ⭐ Le plus choisi
                </div>
              )}
              <div className="chiffre text-[2rem] leading-none text-sapin">
                {f.parSemaine}
                <span className="ml-1 text-base font-normal text-texte-doux">par semaine</span>
              </div>
              <p className="mt-2 text-[0.9375rem] text-texte">{f.detail}</p>
              <button
                type="button"
                onClick={() => payer(f.id)}
                disabled={enCours !== null}
                className={`mt-4 flex h-13 w-full items-center justify-center rounded-full py-3.5 font-semibold transition-colors disabled:opacity-50 ${
                  f.vedette ? "bg-sapin text-creme" : "bg-creme-profond text-sapin"
                }`}
              >
                {enCours === f.id ? "…" : "Continuer"}
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => payer("vie")}
          disabled={enCours !== null}
          className="mt-4 w-full py-3 text-center text-[0.9375rem] text-texte-doux underline underline-offset-4 disabled:opacity-50"
        >
          Payer une fois, 79 € à vie
        </button>

        {/* Apple Pay et Google Pay dès le premier écran : sans ça on demande un numéro
            de carte à quelqu'un qui scrollait TikTok il y a quarante secondes. */}
        <div className="mt-6 flex items-center justify-center gap-2 text-sm text-texte-doux">
          <span className="rounded-lg border border-trait bg-carte px-3 py-1.5 font-medium text-texte">
            Apple&nbsp;Pay
          </span>
          <span className="rounded-lg border border-trait bg-carte px-3 py-1.5 font-medium text-texte">
            Google&nbsp;Pay
          </span>
          <span>acceptés</span>
        </div>

        <p className="mt-5 text-center text-sm text-texte-doux">
          Résiliation en un clic, à tout moment.
        </p>

        {maquette && (
          <p className="mt-6 rounded-douce bg-creme-profond px-4 py-3 text-center text-[0.8125rem] text-texte-doux">
            Mode maquette : Stripe n&apos;est pas encore connecté, aucun paiement n&apos;est
            réellement effectué.
          </p>
        )}
      </div>
    </main>
  );
}
