import Link from "next/link";
import { MaquetteTelephone, type RepasMaquette } from "@/components/MaquetteTelephone";

/**
 * Le hero. Deux colonnes sur ordinateur, empilé sur téléphone — la maquette
 * de téléphone passe alors sous le texte plutôt qu'à côté, pour ne pas pousser
 * le bouton d'action hors du premier écran sur mobile.
 *
 * La ligne de preuve ne contient aucun chiffre d'utilisateurs : le produit n'en
 * a pas encore, et « +5 600 foyers nous font confiance » serait un mensonge.
 * On ne montre que ce qui est vérifiable — le nombre de recettes, le nombre
 * d'enseignes comparées.
 */
export function SectionHero({ repas }: { repas: RepasMaquette[] }) {
  return (
    <section className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-5 pb-16 pt-4 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:pb-24 lg:pt-10">
      <div>
        <h1 className="text-[2.5rem] leading-[1.05] text-sapin sm:text-[3.25rem]">
          Qu&apos;est-ce qu&apos;on
          <br />
          mange ce soir&nbsp;?
        </h1>
        <p className="manuscrit mt-2 text-[1.5rem] text-vert-vif">
          Ton menu de la semaine, prêt en 30 secondes.
        </p>
        <p className="mt-4 max-w-md text-[1.0625rem] leading-snug text-texte-doux">
          15 repas du lundi au vendredi, le prix des courses affiché avant d&apos;acheter, et une
          liste de courses automatique triée par rayon.
        </p>

        <Link
          href="/commencer"
          className="action mt-7 flex h-14 w-full max-w-xs items-center justify-center gap-2 rounded-full font-semibold text-creme"
        >
          Commencer gratuitement
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </Link>

        <p className="mt-4 text-[0.875rem] text-texte-doux">
          520 recettes · prix comparés dans 9 enseignes · essai gratuit 3 jours
        </p>
      </div>

      <MaquetteTelephone repas={repas} />
    </section>
  );
}
