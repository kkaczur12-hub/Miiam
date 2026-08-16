"use client";

import type { Recipe } from "@/lib/types";

/**
 * Les plats de la semaine qui défilent.
 *
 * Trois photos figées montraient trois plats ; un bandeau qui défile montre que
 * la semaine entière existe. Sur un écran dont le seul travail est de convaincre,
 * c'est la différence entre un échantillon et une preuve.
 *
 * Le défilement est en CSS pur, sans bibliothèque : la bande est dupliquée et
 * translatée de la moitié de sa largeur, ce qui donne une boucle sans couture et
 * sans une ligne de JavaScript. La règle `prefers-reduced-motion` de globals.css
 * l'arrête pour qui a demandé moins d'animations — la bande reste alors
 * simplement défilable au doigt.
 */
export function BandeauRecettes({ recettes }: { recettes: Recipe[] }) {
  const avecPhoto = recettes.filter((r) => r.image_url);
  if (avecPhoto.length === 0) return null;

  // En dessous de six plats la boucle se voit ; on répète la liste jusqu'à
  // remplir la bande avant de la dupliquer pour le défilement.
  const base =
    avecPhoto.length >= 6
      ? avecPhoto
      : Array.from({ length: Math.ceil(6 / avecPhoto.length) }, () => avecPhoto).flat();

  return (
    <div
      className="relative overflow-hidden"
      // Le masque évite la coupe nette sur les bords : les plats entrent et
      // sortent en fondu, ce qui fait lire la bande comme continue.
      style={{
        maskImage: "linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent)",
        WebkitMaskImage: "linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent)",
      }}
    >
      <div className="defile flex w-max gap-2">
        {[...base, ...base].map((r, i) => (
          <figure key={`${r.id}-${i}`} className="w-[96px] shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={r.image_url!}
              alt={r.titre}
              loading="lazy"
              className="aspect-[4/5] w-full rounded-xl object-cover"
              // La seconde moitié n'est qu'une copie pour la boucle : les lecteurs
              // d'écran ne doivent pas annoncer chaque plat deux fois.
              aria-hidden={i >= base.length}
            />
          </figure>
        ))}
      </div>
    </div>
  );
}
