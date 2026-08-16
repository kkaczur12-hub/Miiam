import { ApparitionScroll } from "@/components/ApparitionScroll";
import { DefilerVers } from "@/components/DefilerVers";
import { Icone } from "@/components/Icones";

/**
 * Le dernier écran avant le pied de page : un seul bouton, qui remonte vers la
 * grille du hero plutôt que de dupliquer le tunnel ici. C'est aussi le seul autre
 * endroit de la page à porter la phrase manuscrite — une par écran, jamais deux.
 */
export function SectionRappelAction() {
  return (
    <section className="px-5 py-14 text-center" aria-labelledby="rappel-titre">
      <ApparitionScroll>
        <h2 id="rappel-titre" className="text-[1.75rem] text-sapin">
          Prêt à manger mieux cette semaine ?
        </h2>
        <p className="manuscrit mt-1 text-[1.5rem] text-sapin/75">
          On s&apos;occupe du menu, tu t&apos;occupes de cuisiner.
        </p>

        <DefilerVers
          cible="magasins"
          ariaLabel="Remonter choisir mon magasin"
          className="action mx-auto mt-6 flex h-14 w-full max-w-xs items-center justify-center gap-2 rounded-full font-semibold text-creme"
        >
          <Icone nom="panier" className="h-5 w-5" />
          Choisir mon magasin
        </DefilerVers>
      </ApparitionScroll>
    </section>
  );
}
