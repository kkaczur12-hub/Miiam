import { LogoMagasin } from "@/components/LogoMagasin";
import type { Magasin } from "@/lib/types";

/**
 * La bande de confiance sous le hero : les 9 enseignes comparées, pas un
 * chiffre d'utilisateurs. Le produit n'a pas encore d'utilisateurs — écrire
 * « +2000 personnes nous font confiance » serait un mensonge aux
 * consommateurs, exactement ce que le PRD interdit explicitement. Le fait
 * vérifiable existe déjà : neuf enseignes, comparées chaque semaine.
 */
export function SectionEnseignes({ magasins }: { magasins: Magasin[] }) {
  if (magasins.length === 0) return null;

  return (
    <section className="mx-auto w-full max-w-6xl px-5 pb-14 sm:px-8" aria-labelledby="enseignes-titre">
      <p
        id="enseignes-titre"
        className="text-center text-[0.8125rem] font-semibold uppercase tracking-[0.14em] text-texte-doux"
      >
        Le même panier estimé dans ces {magasins.length} enseignes
      </p>
      <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-7 gap-y-6 sm:gap-x-10">
        {magasins.map((m) => (
          <li key={m.id}>
            <LogoMagasin id={m.id} nom={m.nom} couleur={m.couleur} className="h-11 w-24 sm:h-14 sm:w-32" />
          </li>
        ))}
      </ul>
    </section>
  );
}
