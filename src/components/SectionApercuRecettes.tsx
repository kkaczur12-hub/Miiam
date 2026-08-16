import Link from "next/link";
import { ApparitionScroll } from "@/components/ApparitionScroll";
import { euros } from "@/lib/courses";

export interface RecetteApercu {
  slug: string;
  titre: string;
  image_url: string;
  cout_portion: number;
}

/**
 * Une bande de vraies photos de plats, tirées de la bibliothèque en base — jamais
 * d'illustration. Chaque carte pointe vers sa fiche recette : c'est aussi ce qui
 * relie la page d'accueil aux 520 pages indexées du sitemap.
 */
export function SectionApercuRecettes({ recettes }: { recettes: RecetteApercu[] }) {
  if (recettes.length === 0) return null;

  return (
    <section className="py-14" aria-labelledby="apercu-titre">
      <div className="px-5">
        <h2 id="apercu-titre" className="text-[1.75rem] text-sapin">
          Des idées de repas pour la semaine
        </h2>
        <p className="mt-1.5 text-texte-doux">
          520 recettes, calories et protéines calculées sur la table CIQUAL de l&apos;ANSES.
        </p>
      </div>

      <ul className="mt-7 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {recettes.map((r, i) => (
          <li key={r.slug} className="w-[42vw] max-w-[168px] shrink-0 snap-start">
            <ApparitionScroll delai={i * 70}>
              <Link
                href={`/recette/${r.slug}`}
                className="block overflow-hidden rounded-carte bg-carte shadow-carte transition-transform active:scale-[0.97]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={r.image_url}
                  alt={r.titre}
                  loading="lazy"
                  className="aspect-[4/5] w-full object-cover"
                />
                <div className="p-2.5">
                  <p className="line-clamp-2 text-[0.8125rem] font-semibold leading-tight text-texte">
                    {r.titre}
                  </p>
                  <p className="mt-1 flex items-baseline gap-1 text-[0.8125rem]">
                    <span className="chiffre text-sapin">{euros(r.cout_portion)}</span>
                    <span className="text-texte-doux">/ pers.</span>
                  </p>
                </div>
              </Link>
            </ApparitionScroll>
          </li>
        ))}
      </ul>
    </section>
  );
}
