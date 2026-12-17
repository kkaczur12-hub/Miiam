import Link from "next/link";

/** Les montants débités restent visibles. Les équivalents ne sont pas un rythme de facturation. */
export const FORMULES_PRIX = [
  {
    id: "annuel",
    nom: "Annuel",
    prix: "39 €",
    periode: "/ an",
    semaine: "0,75 € par semaine",
    cadence: "Facturé une fois par an.",
  },
  {
    id: "mensuel",
    nom: "Mensuel",
    prix: "4,99 €",
    periode: "/ mois",
    semaine: "1,15 € par semaine",
    cadence: "Facturé chaque mois.",
  },
  {
    id: "vie",
    nom: "À vie",
    prix: "79 €",
    periode: "une fois",
    semaine: "Payé une seule fois",
    cadence: "Pas de renouvellement.",
  },
] as const;

export function SectionPrix() {
  return (
    <section
      id="tarifs"
      className="scroll-mt-24 border-y border-[#d9dfd0] bg-[#edf0e3] px-5 py-16 sm:px-8 lg:py-24"
      aria-labelledby="prix-titre"
    >
      <div className="mx-auto w-full max-w-6xl">
        <p className="flex items-center gap-2 text-[0.75rem] font-bold tracking-[0.14em] text-sapin uppercase">
          <span className="h-px w-5 bg-current" aria-hidden />
          Les formules
        </p>

        <div className="mt-4 grid items-end gap-4 lg:grid-cols-[1.4fr_1fr] lg:gap-10">
          <h2
            id="prix-titre"
            className="max-w-[16ch] text-[clamp(2.15rem,4.7vw,3.8rem)] leading-[1.02] tracking-[-0.055em] text-sapin"
          >
            D&apos;abord ton menu.
            <br className="max-sm:hidden" /> Ensuite, à toi de voir.
          </h2>
          <p className="max-w-[39ch] text-[1rem] leading-relaxed text-texte-doux lg:justify-self-end">
            La formule payante débloque la semaine complète, les recettes détaillées et ta
            liste de courses triée par rayon.
          </p>
        </div>

        <div className="mt-8 grid gap-3 md:grid-cols-3 lg:mt-10 lg:gap-4">
          {FORMULES_PRIX.map((f) => {
            const annuel = f.id === "annuel";
            return (
              <article
                key={f.id}
                className={[
                  "flex min-w-0 flex-col rounded-[0.875rem] border px-5 py-5 sm:px-6 sm:py-6 lg:px-7",
                  annuel
                    ? "border-sapin bg-sapin text-creme"
                    : "border-[#d7dfd1] bg-[#fbf8ef] text-sapin",
                ].join(" ")}
              >
                <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[1.125rem] tracking-[-0.025em]">{f.nom}</h3>
                  {annuel && (
                    <span className="rounded-[0.3rem] bg-[#e2ee97] px-2 py-1 text-[0.6875rem] font-bold whitespace-nowrap text-sapin">
                      −20,88 €*
                    </span>
                  )}
                </div>
                <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
                  <span className="chiffre text-[clamp(2.3rem,4.45vw,3.75rem)] leading-none whitespace-nowrap">
                    {f.prix}
                  </span>
                  <span className={annuel ? "text-sm text-creme/85" : "text-sm text-texte-doux"}>
                    {f.periode}
                  </span>
                </p>
                <p className={annuel ? "mt-2 text-sm text-creme/85" : "mt-2 text-sm text-texte-doux"}>
                  {f.id === "vie" ? f.semaine : `Soit environ ${f.semaine}`}
                </p>
                <p
                  className={[
                    "mt-5 border-t border-dashed pt-3 text-[0.8125rem] font-semibold",
                    annuel ? "border-creme/30 text-creme" : "border-[#cfd8cb] text-sapin",
                  ].join(" ")}
                >
                  {f.cadence}
                </p>
              </article>
            );
          })}
        </div>

        <p className="mt-3 text-[0.8125rem] leading-relaxed text-texte-doux">
          * 39 € par an contre 59,88 € pour 12 mois à 4,99 €. Les formules payantes sont débitées à la souscription, sans période d&apos;essai.
        </p>

        <div className="mt-6 grid items-center gap-4 rounded-[0.875rem] border border-[#d7dfd1] bg-[#fbf8ef] p-5 sm:grid-cols-[1fr_auto] sm:px-6">
          <div className="flex items-start gap-3">
            <svg
              viewBox="0 0 24 24"
              className="mt-0.5 h-5 w-5 shrink-0 text-sapin"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="8.5" />
              <path d="m8 12 2.7 2.7L16 9.5" />
            </svg>
            <div>
              <p className="text-[1rem] font-bold text-sapin">Fais ton premier menu gratuitement.</p>
              <p className="mt-0.5 text-sm text-texte-doux">Deux jours en entier, avec les prix. Pas de carte à sortir.</p>
            </div>
          </div>
          <Link
            href="/commencer"
            className="inline-flex min-h-12 items-center justify-center gap-3 rounded-[0.625rem] bg-[#133a2b] px-5 py-2.5 text-center text-sm font-bold text-creme transition-colors hover:bg-[#1d5440]"
          >
            Créer mon menu gratuit
            <svg
              viewBox="0 0 24 24"
              className="h-[1.125rem] w-[1.125rem] shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </Link>
        </div>
      </div>
    </section>
  );
}
