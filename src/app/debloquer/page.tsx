"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icone, type NomIcone } from "@/components/Icones";
import { euros } from "@/lib/courses";
import { demarrerEssai, JOURS_ESSAI, useAcces, useMenu } from "@/lib/menu-client";

/**
 * L'écran de déverrouillage — le seul endroit du produit où l'on tape quelque chose,
 * et il n'arrive qu'après avoir montré le résultat.
 *
 * Quatre principes, dans cet ordre :
 *
 *  1. **On montre avant de demander.** Le prix de la semaine, les articles, le temps
 *     épargné et de vraies photos du menu sont là, au-dessus du champ. Sur du trafic
 *     froid, c'est la différence entre un mur et une proposition.
 *  2. **On donne envie.** Un décor chaleureux, des chiffres qui claquent, des bénéfices
 *     écrits en langage de vraie vie. Quelqu'un qui scrollait TikTok il y a quarante
 *     secondes ne lit pas un tableau comparatif, il ressent ou il part.
 *  3. **On ne cache pas la facturation.** La date exacte du premier prélèvement, le
 *     montant, et la promesse d'un e-mail avant. Un client qui comprend ne conteste pas ;
 *     un litige bancaire coûte 15 € et abîme le compte.
 *  4. **On ne raconte rien de faux.** Pas de « +5 600 foyers nous font confiance »
 *     tant que ce n'est pas vrai. Les preuves affichées ici sont toutes vérifiables :
 *     le nombre de recettes, l'origine des macros, le nombre d'enseignes comparées.
 */

const FORMULES = [
  {
    id: "annuel",
    prix: "39 €",
    periode: "/ an",
    equivalent: "3,25 € par mois",
    badge: "Le plus choisi",
  },
  { id: "mensuel", prix: "9,99 €", periode: "/ mois", equivalent: "sans engagement" },
  { id: "vie", prix: "79 €", periode: "une fois", equivalent: "aucun abonnement" },
] as const;

const BENEFICES: { titre: string; detail: string; icone: NomIcone; fond: string }[] = [
  {
    titre: "Fini le casse-tête du soir",
    detail: "Cinq dîners choisis, expliqués pas à pas.",
    icone: "poele",
    fond: "bg-menthe text-sapin",
  },
  {
    titre: "Tes courses calées sur ton budget",
    detail: "Quantités justes, rien qui pourrit au frigo.",
    icone: "ticket",
    fond: "bg-ambre-pale text-ambre",
  },
  {
    titre: "Ta liste triée par rayon",
    detail: "Tu suis le chemin du magasin, tu coches, tu sors.",
    icone: "liste",
    fond: "bg-corail-pale text-corail",
  },
  {
    titre: "Jamais à court d'idées",
    detail: "Régénère ta semaine autant de fois que tu veux.",
    icone: "recharger",
    fond: "bg-lagune-pale text-lagune",
  },
];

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
  const economise = data?.menu.temps_economise_min ?? 0;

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
    <>
      <main className="mx-auto w-full max-w-md pb-44">
        {/* Le décor. Une photo d'ambiance sous un voile crème : elle réchauffe l'écran
            sans jamais disputer la lisibilité au titre, qui reste en vert sapin plein. */}
        <header className="relative overflow-hidden rounded-b-carte">
          <div
            className="absolute inset-0 bg-menthe bg-cover bg-center"
            style={{ backgroundImage: "url(/fonds/fond-hero.jpg)" }}
            aria-hidden
          />
          <div className="absolute inset-0 bg-creme/45" aria-hidden />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-creme to-transparent" aria-hidden />

          <div className="relative px-5 pb-8 pt-5">
            <Link
              href="/menu"
              aria-label="Revenir au menu"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-carte/90 text-sapin shadow-carte backdrop-blur"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </Link>

            <p className="mt-6 text-[0.75rem] font-bold uppercase tracking-[0.18em] text-vert-vif">
              Ta semaine est prête
            </p>
            <h1 className="mt-1.5 text-[2.375rem] leading-[1.05] text-sapin">
              Il ne reste plus
              <br />
              qu&apos;à cuisiner.
            </h1>

            {/* Une preuve, et elle est vraie : on ne s'invente pas des milliers de foyers. */}
            <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-carte/90 px-3.5 py-2 text-[0.875rem] text-sapin shadow-carte backdrop-blur">
              <Icone nom="feuille" className="h-4 w-4 shrink-0 text-vert-vif" />
              <span>
                <span className="font-semibold">520 recettes</span> · macros calculées sur la
                table CIQUAL de l&apos;ANSES
              </span>
            </div>
          </div>
        </header>

        <div className="px-5">
          {/* Les quatre chiffres de la semaine. Tous calculés, aucun décoratif. */}
          <div className="-mt-4 grid grid-cols-4 gap-1.5 rounded-carte bg-carte px-2 py-4 shadow-carte">
            <Stat icone="assiette" fond="bg-menthe text-sapin" valeur={String(nbRepas)} libelle="repas" />
            <Stat icone="panier" fond="bg-ambre-pale text-ambre" valeur={String(nbArticles)} libelle="articles" />
            <Stat icone="euro" fond="bg-corail-pale text-corail" valeur={euros(cout, 0)} libelle="de courses" />
            <Stat
              icone="horloge"
              fond="bg-lagune-pale text-lagune"
              valeur={formaterDuree(economise)}
              libelle="épargnées"
            />
          </div>

          {magasin && (
            <p className="mt-3 text-center text-[0.9375rem] text-texte-doux">
              Prévue pour <span className="font-semibold text-texte">{magasin}</span>
            </p>
          )}

          {photos.length > 0 && (
            <section className="mt-8">
              <h2 className="flex items-center gap-2 text-xl text-sapin">
                <Icone nom="feuille" className="h-5 w-5 text-vert-vif" />
                Les recettes de ta semaine
              </h2>
              <div className="mt-3 grid grid-cols-3 gap-2.5">
                {photos.map((r, i) => (
                  <figure key={r.id} className="min-w-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={r.image_url!}
                      alt={r.titre}
                      className="aspect-[3/4] w-full rounded-xl object-cover shadow-carte"
                    />
                    <figcaption
                      className={`mt-1.5 text-[0.8125rem] font-medium leading-tight text-texte ${
                        i === 2 ? "opacity-35" : ""
                      }`}
                    >
                      {r.titre}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}

          <section className="mt-8 grid grid-cols-2 gap-2.5">
            {BENEFICES.map((b) => (
              <div key={b.titre} className="rounded-carte bg-carte p-3.5 shadow-carte">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full ${b.fond}`}
                  aria-hidden
                >
                  <Icone nom={b.icone} className="h-[18px] w-[18px]" />
                </span>
                <p className="mt-2.5 font-semibold leading-tight text-texte">{b.titre}</p>
                <p className="mt-1 text-[0.8125rem] leading-snug text-texte-doux">{b.detail}</p>
              </div>
            ))}
          </section>

          <section className="mt-8">
            <label className="block">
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
                className="h-14 w-full rounded-full border border-trait bg-carte px-5 text-[1.0625rem] text-texte shadow-carte outline-none placeholder:text-texte-doux focus:border-sapin"
              />
            </label>

            <div className="mt-3 space-y-2.5">
              {FORMULES.map((f) => {
                const actif = formule === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFormule(f.id)}
                    aria-pressed={actif}
                    className={`flex w-full items-center gap-3 rounded-douce border-2 px-4 py-3.5 text-left transition-colors ${
                      actif ? "border-vert-vif bg-menthe" : "border-trait bg-carte"
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                        actif ? "border-vert-vif" : "border-trait"
                      }`}
                    >
                      {actif && <span className="h-2.5 w-2.5 rounded-full bg-vert-vif" />}
                    </span>
                    <span className="flex-1">
                      <span className="flex flex-wrap items-baseline gap-x-1.5">
                        <span className="chiffre text-[1.25rem] text-sapin">{f.prix}</span>
                        <span className="text-[0.9375rem] text-texte-doux">{f.periode}</span>
                        {"badge" in f && f.badge && (
                          <span className="rounded-full bg-ambre px-2 py-0.5 text-[0.625rem] font-bold uppercase tracking-wider text-white">
                            ⭐ {f.badge}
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
            <div className="mt-3 rounded-douce bg-menthe px-4 py-3.5 text-[0.9375rem] text-sapin">
              {essaiDisponible ? (
                <>
                  <p className="flex items-center gap-2 font-semibold">
                    <Icone nom="cadenas" className="h-4 w-4 shrink-0" />
                    Aucun débit aujourd&apos;hui.
                  </p>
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

            <div className="mt-5 grid grid-cols-3 gap-2 text-center text-[0.75rem] text-texte-doux">
              <Garantie icone="coche" titre="Annulation" detail="en un clic" />
              <Garantie icone="cadenasOuvert" titre="Sans engagement" detail="à tout moment" />
              <Garantie icone="cadenas" titre="Paiement" detail="sécurisé" />
            </div>

            {maquette && (
              <p className="mt-6 rounded-douce bg-creme-profond px-4 py-3 text-center text-[0.8125rem] text-texte-doux">
                Mode maquette : Stripe n&apos;est pas encore connecté. Aucune carte n&apos;est
                demandée et aucun paiement n&apos;est effectué.
              </p>
            )}
          </section>
        </div>
      </main>

      {/* Le bouton reste sous le pouce pendant tout le défilement : c'est l'action
          qui rapporte, elle ne doit jamais demander de remonter la page. */}
      <div className="fixed inset-x-0 bottom-0 z-40 zone-sure bg-gradient-to-t from-creme via-creme to-creme/0 px-5 pt-6">
        <div className="mx-auto w-full max-w-md">
          <button
            type="button"
            onClick={soumettre}
            disabled={enCours}
            className="action flex w-full flex-col items-center justify-center rounded-full py-3.5 text-creme transition-transform active:scale-[0.985] disabled:opacity-50"
          >
            <span className="text-[1.0625rem] font-semibold">
              {enCours ? "…" : `Débloquer mes ${nbRepas} repas`}
            </span>
            <span className="text-[0.8125rem] opacity-85">
              {essaiDisponible
                ? `Essai gratuit ${JOURS_ESSAI} jours · 0 € aujourd'hui`
                : `${choisie.prix} ${choisie.periode}`}
            </span>
          </button>
          <p className="mt-2 text-center text-[0.8125rem] text-texte-doux">
            {essaiDisponible
              ? `Puis ${choisie.prix} ${choisie.periode} · annulable à tout moment`
              : "Annulable à tout moment"}
          </p>
        </div>
      </div>
    </>
  );
}

function Stat({
  icone,
  fond,
  valeur,
  libelle,
}: {
  icone: NomIcone;
  fond: string;
  valeur: string;
  libelle: string;
}) {
  return (
    <div className="min-w-0 text-center">
      <span
        className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full ${fond}`}
        aria-hidden
      >
        <Icone nom={icone} className="h-[18px] w-[18px]" />
      </span>
      <div className="chiffre mt-1.5 truncate text-[1.125rem] leading-tight text-sapin">
        {valeur}
      </div>
      <div className="text-[0.6875rem] leading-tight text-texte-doux">{libelle}</div>
    </div>
  );
}

function Garantie({ icone, titre, detail }: { icone: NomIcone; titre: string; detail: string }) {
  return (
    <div>
      <span className="mx-auto flex h-6 w-6 items-center justify-center text-vert-vif" aria-hidden>
        <Icone nom={icone} className="h-[18px] w-[18px]" />
      </span>
      <div className="mt-0.5 font-semibold text-texte">{titre}</div>
      <div>{detail}</div>
    </div>
  );
}

/** « 2 h 47 » plutôt que « 167 min » : personne ne compte son temps en minutes. */
function formaterDuree(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}
