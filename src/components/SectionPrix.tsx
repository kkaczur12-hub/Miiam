import { ApparitionScroll } from "@/components/ApparitionScroll";
import { Icone, type NomIcone } from "@/components/Icones";

/**
 * Les trois formules. Le montant réellement débité reste en gros, l'équivalent
 * hebdomadaire juste à côté dans la même taille — comme sur l'écran de
 * déverrouillage (`src/app/debloquer/page.tsx`), pour ne jamais dire deux
 * choses différentes du même prix à deux endroits du produit.
 */
export const FORMULES_PRIX = [
  {
    id: "annuel",
    prix: "39 €",
    periode: "/ an",
    semaine: "0,75 € par semaine",
    badge: "Le plus choisi",
  },
  { id: "mensuel", prix: "9,99 €", periode: "/ mois", semaine: "2,30 € par semaine" },
  { id: "vie", prix: "79 €", periode: "une fois", semaine: "payé une seule fois" },
] as const;

const PREUVES: { icone: NomIcone; texte: string }[] = [
  { icone: "horloge", texte: "Essai gratuit 3 jours" },
  { icone: "coche", texte: "Résiliation en un clic" },
  { icone: "cadenasOuvert", texte: "Sans engagement" },
];

/**
 * Purement informatif : aucun bouton de paiement ici. La landing ne
 * court-circuite jamais le tunnel (magasin → questionnaire → menu → mur) ;
 * les appels à l'action de cette page ramènent tous vers `/commencer`.
 */
export function SectionPrix() {
  return (
    <section id="tarifs" className="mx-auto w-full max-w-3xl scroll-mt-6 px-5 py-16 sm:px-8" aria-labelledby="prix-titre">
      <h2 id="prix-titre" className="text-center text-[1.875rem] text-sapin sm:text-[2.25rem]">
        Un menu semaine pas cher
      </h2>
      <p className="mt-2 text-center text-texte-doux">
        3 jours d&apos;essai gratuit, puis l&apos;une de ces trois formules. Résiliable en un clic.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {FORMULES_PRIX.map((f, i) => (
          <ApparitionScroll
            key={f.id}
            delai={i * 90}
            className={`rounded-carte border-2 px-5 py-5 text-center ${
              "badge" in f && f.badge ? "border-vert-vif bg-menthe" : "border-trait bg-carte"
            }`}
          >
            {"badge" in f && f.badge ? (
              <span className="rounded-full bg-corail px-2.5 py-0.5 text-[0.6875rem] font-bold text-white">
                {f.badge}
              </span>
            ) : (
              <span className="inline-block h-[1.375rem]" aria-hidden />
            )}
            <p className="mt-2 flex items-baseline justify-center gap-1.5">
              <span className="chiffre text-[1.75rem] leading-none text-sapin">{f.prix}</span>
              <span className="text-[0.9375rem] text-texte-doux">{f.periode}</span>
            </p>
            <p className="mt-1 text-[0.875rem] font-semibold text-vert-vif">{f.semaine}</p>
          </ApparitionScroll>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[0.75rem] text-texte-doux">
        {PREUVES.map((p) => (
          <span key={p.texte} className="flex items-center gap-1.5">
            <Icone nom={p.icone} className="h-3.5 w-3.5 text-vert-vif" />
            {p.texte}
          </span>
        ))}
      </div>
    </section>
  );
}
