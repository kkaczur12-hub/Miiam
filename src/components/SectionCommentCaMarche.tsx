import { ApparitionScroll } from "@/components/ApparitionScroll";
import { Icone, type NomIcone } from "@/components/Icones";

const ETAPES: { icone: NomIcone; fond: string; titre: string; texte: string }[] = [
  {
    icone: "coche",
    fond: "bg-menthe text-sapin",
    titre: "7 questions, aucun clavier",
    texte: "Repas, budget, équipement, régime : sept écrans à toucher, rien à taper.",
  },
  {
    icone: "assiette",
    fond: "bg-ambre-pale text-ambre",
    titre: "Ton menu et son prix",
    texte: "15 repas pour la semaine, calories et protéines calculées, prix affiché avant d'acheter.",
  },
  {
    icone: "liste",
    fond: "bg-lagune-pale text-lagune",
    titre: "La liste triée par rayon",
    texte: "Une liste de courses automatique, dans l'ordre du magasin, à cocher pendant tes courses.",
  },
];

/**
 * Trois étapes, de la question au planning des repas complet. Le nombre est
 * volontairement bas : c'est un rappel visuel du tunnel, pas une explication.
 */
export function SectionCommentCaMarche() {
  return (
    <section className="px-5 py-14" aria-labelledby="comment-titre">
      <h2 id="comment-titre" className="text-[1.75rem] text-sapin">
        Comment ça marche
      </h2>
      <p className="mt-1.5 text-texte-doux">
        De 7 questions à ton planning des repas complet, en moins d&apos;une minute.
      </p>

      <ol className="mt-7 space-y-5">
        {ETAPES.map((e, i) => (
          <li key={e.titre}>
            <ApparitionScroll delai={i * 90} className="flex gap-4 rounded-carte bg-carte p-4 shadow-carte">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${e.fond}`}
                aria-hidden
              >
                <Icone nom={e.icone} className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-semibold text-texte">
                  <span className="text-[0.75rem] font-bold text-texte-doux">{i + 1}.</span>
                  {e.titre}
                </p>
                <p className="mt-1 text-[0.9375rem] leading-snug text-texte-doux">{e.texte}</p>
              </div>
            </ApparitionScroll>
          </li>
        ))}
      </ol>
    </section>
  );
}
