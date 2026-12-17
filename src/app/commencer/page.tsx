import Link from "next/link";
import { GrilleMagasins } from "@/components/GrilleMagasins";
import { Logo } from "@/components/Logo";
import { magasins as lireMagasins } from "@/lib/requetes";

export const dynamic = "force-dynamic";

/** Seuls les chemins internes sont acceptés : un `?retour=https://…` serait une redirection ouverte. */
const RETOURS = new Map([
  ["/menu", "Retour au menu"],
  ["/compte", "Retour au compte"],
  ["/preferences", "Retour aux préférences"],
  ["/courses", "Retour à la liste de courses"],
]);

export default async function Commencer({
  searchParams,
}: {
  searchParams: Promise<{ retour?: string | string[] }>;
}) {
  const [magasins, { retour: brut }] = await Promise.all([lireMagasins(), searchParams]);
  const retour = typeof brut === "string" && RETOURS.has(brut) ? brut : undefined;
  const libelleRetour = retour ? RETOURS.get(retour) : "Retour à l’accueil";

  return (
    <main className="miiam-home mx-auto w-full max-w-[69rem] flex-1 px-4 pb-8 text-sapin sm:px-7 lg:pb-16">
      <header className="mx-auto grid min-h-[4rem] max-w-lg grid-cols-[1fr_auto_1fr] items-center border-b border-trait lg:max-w-none">
        <Link
          href={retour ?? "/"}
          aria-label={libelleRetour}
          className="-ml-2 inline-flex min-h-11 w-fit items-center gap-1 rounded-lg px-2 text-sm font-semibold text-sapin transition-colors hover:bg-creme-profond"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0">
            <path d="M12.5 4.5 7 10l5.5 5.5" />
          </svg>
          Retour
        </Link>
        <Logo className="text-[1.6rem]" />
        <span className="hidden justify-self-end text-xs font-medium text-texte-doux lg:block">
          {retour ? "Tes réglages" : "Ton menu de la semaine"}
        </span>
      </header>

      <div className="mx-auto grid max-w-lg gap-5 pt-6 sm:gap-6 sm:pt-8 lg:max-w-none lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:items-center lg:gap-16 lg:pt-14">
        <div className="min-w-0">
          <p className="mb-2 inline-flex items-center gap-2 text-[0.6875rem] font-bold uppercase tracking-[0.14em]">
            <span className="size-2 rounded-full bg-[#a7d052]" aria-hidden="true" />
            {retour ? "Tes réglages" : "Pour commencer"}
          </p>
          <h1 className="max-w-[13ch] text-balance font-[family-name:var(--font-miiam-editorial)] text-[clamp(2.15rem,7.9vw,4.4rem)] leading-[0.98] font-[650] tracking-[-0.06em]">
            {retour ? "Choisis ton nouveau magasin." : "Où fais-tu tes courses ?"}
          </h1>
          <p className="mt-3 max-w-[32ch] text-sm leading-snug text-texte-doux sm:text-base">
            {retour
              ? "On ajuste l’estimation de ton panier sans te faire reprendre le questionnaire."
              : "Ton magasin nous aide à estimer le coût du panier de la semaine."}
          </p>
          <div className="mt-7 hidden lg:block">
            <IllustrationPanier />
          </div>
        </div>

        <section
          aria-labelledby="titre-enseignes"
          className="min-w-0 lg:rounded-[1.375rem] lg:border lg:border-trait lg:bg-[#f5efe3] lg:p-5"
        >
          <h2 id="titre-enseignes" className="mb-2 flex items-center justify-between gap-2 text-sm font-bold tracking-normal">
            {magasins.length > 0 ? "Choisis une enseigne" : "Enseignes indisponibles"}
            {magasins.length > 0 && (
              <span className="text-right text-xs font-medium text-texte-doux">
                Un clic suffit
              </span>
            )}
          </h2>
          {magasins.length > 0 ? (
            <GrilleMagasins magasins={magasins} retour={retour} />
          ) : (
            <p className="rounded-douce border border-trait bg-carte p-4 text-sm text-texte-doux">
              La liste des magasins n’a pas pu être affichée.{" "}
              <a
                href={retour ? `/commencer?retour=${encodeURIComponent(retour)}` : "/commencer"}
                className="font-semibold text-sapin underline underline-offset-4"
              >
                Réessayer
              </a>
            </p>
          )}
          <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-texte-doux" aria-label="À propos de l’estimation">
            <svg aria-hidden="true" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" className="mt-0.5 size-3.5 shrink-0">
              <circle cx="9" cy="9" r="7" />
              <path d="M9 8.2v4.4m0-7.4h.01" />
            </svg>
            <span>Le prix en rayon peut varier. Tu peux changer d’enseigne plus tard.</span>
          </p>
        </section>
      </div>
    </main>
  );
}

function IllustrationPanier() {
  return (
    <svg aria-hidden="true" viewBox="0 0 306 156" fill="none" className="h-auto w-full max-w-[17rem]" pointerEvents="none">
      <path d="M15 111c10-20 38-41 64-43 32-3 65 8 87 27 9 8 21 21 6 32-18 12-128 24-152 6-7-5-9-13-5-22Z" fill="#e3edcc" />
      <path d="M84 94c-2-26 7-42 29-51 9-4 23-5 24-9 5 17-11 38-29 41-8 2-17 10-19 18" fill="#c6de9b" />
      <path d="M75 95c-6-25-24-40-45-41 10 5 11 19 18 27 6 7 16 11 27 14Z" fill="#98b66a" />
      <path d="M35 55c21 10 30 21 41 39M128 46C114 53 99 68 86 96" stroke="#326147" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M16 95h131l-9 40a6 6 0 0 1-6 4H31a6 6 0 0 1-6-4l-9-40Z" fill="#fcf7e9" stroke="#28503a" strokeWidth="2" strokeLinejoin="round" />
      <path d="M14 95h135M41 113h81m-77 11h74M48 98l4 40m28-40v40m32-40-3 40" stroke="#28503a" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M173 45c-6-1-9 1-10 7l-14 66 8-2 4 5 8-3 4 5 8-2 4 5 8-3 3 5 9-2 3 5 10-3 4 5 16-75c1-5-1-9-6-10l-59-3Z" fill="#fffdf3" stroke="#28503a" strokeWidth="2" strokeLinejoin="round" transform="rotate(-8 197 84)" />
      <path d="m177 64 28 1m-31 13 40 2m-43 12 35 1" stroke="#28503a" strokeWidth="1.7" strokeLinecap="round" transform="rotate(-8 197 84)" />
      <path d="M255 73c13-6 21-16 27-29m-19 37 22-4m-28 15c7 3 13 6 17 10" stroke="#d9552f" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
