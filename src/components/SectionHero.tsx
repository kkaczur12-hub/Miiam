import Link from "next/link";
import { MaquetteTelephone, type RepasMaquette } from "@/components/MaquetteTelephone";
import { euros } from "@/lib/courses";

/**
 * Le hero.
 *
 * **L'accroche est le prix, pas la question du soir.** Le PRD est catégorique :
 * « La promesse, c'est l'argent, pas le menu. Le crochet n'est pas je ne sais pas
 * quoi manger, c'est je mange bien toute la semaine pour 12 €. C'est ce chiffre
 * qui fait la vidéo, qui fait le commentaire, qui fait le partage. » Le
 * concurrent ouvre sur « Qu'est-ce qu'on mange ce soir ? » ; reprendre sa
 * formulation nous rendrait comparables au lieu de différents, et nous ferait
 * abandonner le seul angle que le produit sait tenir mieux que lui.
 *
 * Le chiffre affiché est calculé en base à chaque rendu — vrai menu, vraie liste
 * de courses avec ses paquets entiers. Il est donc démontrable trente secondes
 * plus tard, quand la personne génère le sien.
 *
 * Deux colonnes sur ordinateur, empilé sur téléphone : la maquette passe sous le
 * texte pour ne jamais pousser le bouton hors du premier écran.
 */
export function SectionHero({
  repas,
  prixExemple,
  nbRepas,
  nbRecettes,
  enseigne,
}: {
  repas: RepasMaquette[];
  /**
   * Le prix réel d'une semaine, ou `null` si la base est injoignable.
   *
   * `null` n'est pas un cas théorique : c'est ce qui arrive quand la base tombe, et la
   * landing est la seule page que voit le trafic froid. On préfère alors une accroche
   * sans chiffre à une page en erreur — mais **jamais un chiffre de repli**, qui serait
   * un prix inventé sur la seule promesse que ce produit vend.
   */
  prixExemple: number | null;
  nbRepas: number;
  /**
   * Compté en base, pas écrit à la main. Le chiffre était figé à « 520 recettes » et
   * la bibliothèque en comptait 765 : une preuve vérifiable devenue fausse est pire
   * qu'une preuve absente, puisque c'est justement celle qu'on peut aller compter.
   */
  nbRecettes: number;
  enseigne: string;
}) {
  return (
    <section className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-5 pb-16 pt-4 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:pb-24 lg:pt-6">
      <div>
        {/* Deux tailles, pas une.
            
            Les deux phrases avaient la même, 44 px sur mobile. « 15 repas pour la
            semaine. » fait vingt-cinq caractères : à cette taille, il lui faut plus de
            500 px et l'écran en offre 350 — la phrase passait donc sur deux lignes, et
            le prix se retrouvait relégué en troisième position dans un pavé de texte
            tout aussi gros.

            Le PRD est catégorique sur ce point : l'accroche est le prix. On lui donne
            donc la taille, et on remet le décompte des repas au rang de ce qu'il est,
            une précision qui qualifie le prix. Le retour à la ligne disparaît parce que
            la phrase n'a plus besoin de la place, pas parce qu'on l'a raccourcie. */}
        <h1 className="text-sapin">
          {prixExemple === null ? (
            <>
              <span className="block text-[1.375rem] leading-tight sm:text-[1.75rem]">
                15 repas pour la semaine.
              </span>
              <span className="mt-1 block text-[2rem] leading-[1.05] text-vert-vif sm:text-[2.75rem]">
                Le prix des courses avant d&apos;acheter.
              </span>
            </>
          ) : (
            <>
              <span className="block text-[1.375rem] leading-tight sm:text-[1.75rem]">
                {nbRepas} repas pour la semaine.
              </span>
              {/* Le nombre porte tout le poids, et « de courses » le qualifie sans lui
                  disputer la place.

                  Écrire « 39 € de courses. » en un seul bloc à 52 px demandait seize
                  caractères, soit plus de 400 px là où le téléphone en offre 350 : on
                  avait déplacé le retour à la ligne du décompte des repas vers le prix,
                  ce qui était pire — c'est la ligne que les gens viennent lire. */}
              <span className="mt-1 flex flex-wrap items-baseline gap-x-2 text-vert-vif">
                <span className="chiffre text-[3.5rem] leading-none sm:text-[4.5rem]">
                  {euros(prixExemple, 0)}
                </span>
                <span className="text-[1.5rem] leading-none sm:text-[2rem]">de courses.</span>
              </span>
            </>
          )}
        </h1>

        <p className="mt-3 max-w-md text-[1.0625rem] leading-snug text-texte-doux">
          Tu sais ce que tu manges et ce que tu paies, avant d&apos;aller au magasin.
          {prixExemple !== null && enseigne && (
            <span className="block text-[0.9375rem]">
              Exemple pour une personne, du lundi au vendredi, chez {enseigne}.
            </span>
          )}
        </p>

        <Link
          href="/commencer"
          className="action mt-7 flex h-14 w-full max-w-xs items-center justify-center gap-2 rounded-full text-[1.0625rem] font-semibold text-creme"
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

        {/* Aucun chiffre d'utilisateurs : le produit n'en a pas encore, et
            « +5 600 foyers nous font confiance » serait un mensonge. On ne montre
            que du vérifiable. */}
        <p className="mt-4 text-[0.875rem] text-texte-doux">
          {nbRecettes > 0 && `${nbRecettes} recettes · `}essai gratuit 3 jours · résiliation
          en un clic
        </p>
      </div>

      {repas.length > 0 && prixExemple !== null && (
        <MaquetteTelephone repas={repas} cout={prixExemple} />
      )}
    </section>
  );
}
