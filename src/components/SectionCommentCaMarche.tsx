import { ApparitionScroll } from "@/components/ApparitionScroll";
import { Icone, type NomIcone } from "@/components/Icones";
import { Mascotte } from "@/components/Mascotte";

const ETAPES: { icone: NomIcone; titre: string; texte: string }[] = [
  {
    icone: "coche",
    titre: "Tu réponds à 7 questions",
    texte: "Budget, magasin, goûts et équipement — sans clavier, rien à taper.",
  },
  {
    icone: "assiette",
    titre: "Miiam prépare ta semaine",
    texte: "15 repas du lundi au vendredi, pile dans le budget que tu as choisi.",
  },
  {
    icone: "liste",
    titre: "Ta liste est prête",
    texte: "Triée par rayon du magasin, à cocher directement pendant tes courses.",
  },
];

/** Trois étapes, du questionnaire au planning des repas complet. */
export function SectionCommentCaMarche() {
  return (
    <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8" aria-labelledby="comment-titre">
      <Mascotte pose="ticket" taille="moyenne" className="mx-auto mb-3" />
      <h2 id="comment-titre" className="text-center text-[1.875rem] text-sapin sm:text-[2.25rem]">
        Comment ça marche&nbsp;?
      </h2>

      <ol className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-3 sm:gap-6">
        {ETAPES.map((e, i) => (
          <li key={e.titre}>
            <ApparitionScroll delai={i * 100} className="flex flex-col items-center text-center">
              <div className="relative">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-menthe text-sapin">
                  <Icone nom={e.icone} className="h-7 w-7" />
                </span>
                <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-sapin text-[0.75rem] font-bold text-creme">
                  {i + 1}
                </span>
              </div>
              <p className="mt-4 font-semibold text-texte">{e.titre}</p>
              <p className="mt-1.5 max-w-[220px] text-[0.9375rem] leading-snug text-texte-doux">
                {e.texte}
              </p>
            </ApparitionScroll>
          </li>
        ))}
      </ol>
    </section>
  );
}
