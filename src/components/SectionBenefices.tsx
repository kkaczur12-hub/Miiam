import { ApparitionScroll } from "@/components/ApparitionScroll";
import { Icone, type NomIcone } from "@/components/Icones";

const BENEFICES: { icone: NomIcone; fond: string; titre: string; texte: string }[] = [
  {
    icone: "assiette",
    fond: "bg-menthe text-sapin",
    titre: "15 repas, du lundi au vendredi",
    texte: "Petit-déjeuner, déjeuner et dîner, cinq jours sur cinq : le menu couvre toute ta semaine.",
  },
  {
    icone: "euro",
    fond: "bg-corail-pale text-corail",
    titre: "Des repas équilibrés pas chers",
    texte: "Le prix des courses s'affiche avant d'acheter, et le menu s'adapte au budget que tu choisis.",
  },
  {
    icone: "panier",
    fond: "bg-ambre-pale text-ambre",
    titre: "Des courses moins chères",
    texte: "Le même panier comparé dans 9 enseignes, souvent plus de 20 € d'écart entre la moins chère et la plus chère.",
  },
  {
    icone: "recharger",
    fond: "bg-lagune-pale text-lagune",
    titre: "Le batch cooking, sans y penser",
    texte: "Le déjeuner est le dîner de la veille, cuisiné en double : moins de temps en cuisine, moins de gaspillage.",
  },
  {
    icone: "feuille",
    fond: "bg-prune-pale text-prune",
    titre: "Régimes et allergies respectés",
    texte: "Végétarien, sans gluten, sans lactose : tes 15 repas s'adaptent, sans jamais y déroger.",
  },
  {
    icone: "poele",
    fond: "bg-menthe text-sapin",
    titre: "Adapté à ton équipement",
    texte: "Plaque seule, four, micro-ondes, air fryer ou mijoteuse : les recettes correspondent à ce que tu as vraiment.",
  },
];

/**
 * Six blocs, chacun un fait vérifiable du produit — jamais un chiffre inventé
 * d'utilisateurs ou d'avis. Manger équilibré avec un petit budget est la promesse
 * centrale : elle porte le titre de section plutôt qu'un bloc parmi d'autres.
 */
export function SectionBenefices() {
  return (
    <section className="bg-creme-profond px-5 py-14" aria-labelledby="benefices-titre">
      <h2 id="benefices-titre" className="text-[1.75rem] text-sapin">
        Manger équilibré avec un petit budget
      </h2>
      <p className="mt-1.5 text-texte-doux">
        Ce que Miiam fait vraiment, chaque semaine, sans rien inventer.
      </p>

      <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {BENEFICES.map((b, i) => (
          <ApparitionScroll
            key={b.titre}
            delai={(i % 2) * 90}
            className="rounded-carte bg-carte p-4 shadow-carte"
          >
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-full ${b.fond}`}
              aria-hidden
            >
              <Icone nom={b.icone} className="h-5 w-5" />
            </span>
            <p className="mt-3 font-semibold text-texte">{b.titre}</p>
            <p className="mt-1 text-[0.9375rem] leading-snug text-texte-doux">{b.texte}</p>
          </ApparitionScroll>
        ))}
      </div>
    </section>
  );
}
