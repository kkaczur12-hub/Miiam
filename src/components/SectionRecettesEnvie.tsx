import Link from "next/link";
import type { RepasMaquette } from "@/components/MaquetteTelephone";
import { euros } from "@/lib/courses";

export function SectionRecettesEnvie({ recettes }: { recettes: RepasMaquette[] }) {
  if (recettes.length === 0) return null;
  return (
    <section className="border-y border-sapin/10 bg-[#f7ecdb] py-14 sm:py-22" aria-labelledby="recettes-titre">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="mb-3 text-xs font-bold tracking-[0.15em] text-sapin uppercase">Dans l’assiette</p>
        <div className="mb-7 grid gap-3 md:grid-cols-[1.4fr_1fr] md:items-end">
          <h2 id="recettes-titre" className="scroll-mt-6 text-[clamp(2.4rem,6.1vw,4.7rem)] leading-[0.99] font-semibold text-sapin" style={{ fontFamily: "var(--font-miiam-editorial, Georgia)" }}>Petit budget.<br />Vrai bon dîner.</h2>
          <p className="max-w-[33ch] text-base text-texte-doux md:justify-self-end">Des idées tirées de la bibliothèque Miiam. Le prix à la portion est indicatif, pas le total du panier.</p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {recettes.slice(0, 6).map((r) => (
            <li key={r.slug} className="min-w-0">
              <Link href={`/recette/${r.slug}?depuis=accueil`} className="group flex h-full min-h-28 gap-3 overflow-hidden rounded-xl border border-sapin/10 bg-creme p-2 text-sapin transition-colors hover:bg-[#fffaf2]">
                <span className="relative block w-[31%] max-w-25 min-w-16 shrink-0 self-stretch overflow-hidden rounded-lg bg-creme-profond">
                  {r.image_url && <img src={r.image_url} alt="" width={100} height={100} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-105" />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col self-center py-1">
                  <span className="text-[0.95rem] leading-tight font-bold">{r.titre}</span>
                  <span className="mt-1 text-[0.8rem] leading-snug text-texte-doux">{r.temps_prep_min + r.temps_cuisson_min} min · {euros(r.cout_portion)} / portion</span>
                </span>
                <span aria-hidden className="mr-1 self-center text-lg">↗</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
