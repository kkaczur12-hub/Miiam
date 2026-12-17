/** Le texte visible alimente aussi le JSON-LD FAQPage de l’accueil. */
export const FAQ_ITEMS = [
  {
    question: "Qu’est-ce qui est gratuit ?",
    reponse:
      "Tu peux générer ton premier menu sans compte ni carte. Les deux premiers jours s’affichent en entier avec leurs prix. Une formule payante débloque le reste, les recettes détaillées et la liste de courses.",
  },
  {
    question: "Le prix affiché est-il celui que je paie en caisse ?",
    reponse:
      "C’est une estimation du panier. Miiam part de prix de référence et compte les paquets entiers à acheter. Un coefficient permet d’estimer le même panier dans chaque enseigne. Ce ne sont ni les prix en direct ni les promotions de ton magasin.",
  },
  {
    question: "Est-ce que ça marche avec mon magasin ?",
    reponse:
      "Oui si tu fais tes courses chez Lidl, Carrefour, E.Leclerc, Auchan, Intermarché, Aldi, Super U, Grand Frais ou Franprix. Tu peux changer d’enseigne à tout moment.",
  },
  {
    question: "Et si je suis végétarien ou que j’évite certains ingrédients ?",
    reponse:
      "Le menu tient compte du régime et des exclusions que tu indiques. Tu peux choisir végétarien, pescétarien, sans gluten ou sans lactose. En cas d’allergie, vérifie aussi les étiquettes des produits que tu achètes.",
  },
  {
    question: "Je n’ai qu’une plaque. Ça marche quand même ?",
    reponse:
      "Oui. Une partie du catalogue est conçue pour la plaque seule, et Miiam ne te propose que des recettes compatibles avec le matériel que tu as sélectionné.",
  },
  {
    question: "Quels repas sont inclus dans la semaine ?",
    reponse:
      "Le menu va du lundi au vendredi. Tu choisis si tu veux planifier les petits-déjeuners, les déjeuners et les dîners. Les calories, protéines, glucides et lipides sont calculés à partir des quantités et de la table Ciqual de l’Anses.",
  },
  {
    question: "Comment j’arrête mon abonnement ?",
    reponse:
      "Passe par l’onglet Compte pour gérer ton abonnement et arrêter le renouvellement. Tu n’as pas besoin d’appeler ni d’écrire au support. La formule à vie ne se renouvelle pas.",
  },
] as const;

/** Un accordéon natif reste lisible et utilisable même sans JavaScript. */
export function SectionFAQ() {
  return (
    <section id="faq" className="scroll-mt-24 bg-creme px-5 py-16 sm:px-8 lg:py-24" aria-labelledby="faq-titre">
      <div className="mx-auto grid w-full max-w-6xl gap-7 lg:grid-cols-[0.85fr_1.35fr] lg:gap-16">
        <div className="self-start">
          <p className="flex items-center gap-2 text-[0.75rem] font-bold tracking-[0.14em] text-sapin uppercase">
            <span className="h-px w-5 bg-current" aria-hidden />
            En pratique
          </p>
          <h2
            id="faq-titre"
            className="mt-4 max-w-[13ch] text-[clamp(2.15rem,4.7vw,3.8rem)] leading-[1.02] tracking-[-0.055em] text-sapin"
          >
            Avant de faire tes courses.
          </h2>
          <p className="mt-4 max-w-[31ch] text-[1rem] leading-relaxed text-texte-doux">
            Prix en magasin, recettes et abonnement : les réponses avant de te lancer.
          </p>
        </div>

        <div className="min-w-0 divide-y divide-[#d8dcd1] border-y border-[#d8dcd1]">
          {FAQ_ITEMS.map(({ question, reponse }, i) => (
            <details key={question} className="group" open={i === 0 || undefined}>
              <summary className="grid min-h-14 cursor-pointer list-none grid-cols-[1fr_auto] items-center gap-3 rounded-sm py-3.5 text-[0.9375rem] font-bold leading-snug text-sapin transition-colors marker:content-none focus-visible:outline-offset-[-2px] sm:text-[1rem] [&::-webkit-details-marker]:hidden">
                {question}
                <span
                  className="relative grid h-8 w-8 shrink-0 place-items-center rounded-[0.4rem] border border-[#d3dbcd] text-sapin transition-colors group-open:border-sapin/15 group-open:bg-[#e2ee97] group-hover:bg-[#e7ecdc]"
                  aria-hidden="true"
                >
                  <span className="h-[1.5px] w-3 bg-current" />
                  <span className="absolute h-3 w-[1.5px] bg-current transition-transform group-open:scale-y-0" />
                </span>
              </summary>
              <p className="max-w-[62ch] pr-8 pb-4 text-[0.9375rem] leading-relaxed text-texte-doux">
                {reponse}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
