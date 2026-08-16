import { ApparitionScroll } from "@/components/ApparitionScroll";
import { Icone, type NomIcone } from "@/components/Icones";

export const FORMULES_PRIX = [
  {
    id: "annuel",
    prix: "39 €",
    periode: "/ an",
    equivalent: "3,25 €/mois",
    badge: "Le plus choisi",
  },
  { id: "mensuel", prix: "9,99 €", periode: "/ mois", equivalent: "sans engagement" },
  { id: "vie", prix: "79 €", periode: "une fois", equivalent: "à vie, payé une seule fois" },
] as const;

const PREUVES: { icone: NomIcone; texte: string }[] = [
  { icone: "horloge", texte: "Essai gratuit 3 jours" },
  { icone: "coche", texte: "Résiliation en un clic" },
  { icone: "cadenasOuvert", texte: "Sans engagement" },
];

/**
 * Purement informatif : aucun bouton de paiement ici. La page d'accueil ne
 * doit jamais court-circuiter le tunnel (magasin → questionnaire → menu →
 * mur) ; le seul appel à l'action de cette page ramène à la grille du hero.
 */
export function SectionPrix() {
  return (
    <section className="px-5 py-14" aria-labelledby="prix-titre">
      <h2 id="prix-titre" className="text-[1.75rem] text-sapin">
        Un menu semaine pas cher
      </h2>
      <p className="mt-1.5 text-texte-doux">
        3 jours d&apos;essai gratuit, puis l&apos;une de ces trois formules. Résiliable en un clic.
      </p>

      <div className="mt-6 space-y-2.5">
        {FORMULES_PRIX.map((f, i) => (
          <ApparitionScroll
            key={f.id}
            delai={i * 80}
            className={`flex items-center gap-3 rounded-douce border-2 px-4 py-3.5 ${
              "badge" in f && f.badge ? "border-vert-vif bg-menthe" : "border-trait bg-carte"
            }`}
          >
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline gap-x-1.5">
                <span className="chiffre text-[1.375rem] leading-none text-sapin">{f.prix}</span>
                <span className="text-[0.9375rem] text-texte-doux">{f.periode}</span>
                {"badge" in f && f.badge && (
                  <span className="rounded-full bg-corail px-2 py-0.5 text-[0.6875rem] font-bold text-white">
                    {f.badge}
                  </span>
                )}
              </span>
              <span className="mt-0.5 block text-[0.8125rem] leading-tight text-texte-doux">
                {f.equivalent}
              </span>
            </span>
          </ApparitionScroll>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.75rem] text-texte-doux">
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
