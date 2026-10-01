import { ApparitionScroll } from "@/components/ApparitionScroll";

/**
 * Les six questions, exportées pour être réutilisées telles quelles dans le
 * JSON-LD `FAQPage` de la page d'accueil : le balisage et le texte affiché ne
 * doivent jamais diverger, sous peine d'un signalement Google Search Console.
 */
export const FAQ_ITEMS = [
  {
    question: "Est-ce que ça marche avec mon magasin ?",
    reponse:
      "Oui : Lidl, Carrefour, E.Leclerc, Auchan, Intermarché, Aldi, Super U, Grand Frais et Franprix. Le menu et les prix s'adaptent à celui que tu choisis, et tu peux en changer à tout moment.",
  },
  {
    question: "Et si je suis végétarien ?",
    reponse:
      "Le régime végétarien est respecté sur les 15 repas de la semaine, comme les autres régimes et allergies que tu indiques.",
  },
  {
    question: "Comment on résilie ?",
    reponse: "Un clic, depuis ton compte. Aucun appel à passer, aucun e-mail à envoyer.",
  },
  {
    question: "D'où viennent les prix ?",
    reponse:
      "D'un prix moyen au kilo par ingrédient, mis à jour chaque mois, et des valeurs nutritionnelles issues de la table CIQUAL de l'ANSES.",
  },
  {
    question: "Je peux essayer avant de payer ?",
    reponse:
      "Oui : ton menu de la semaine se génère gratuitement, sans carte, et tu vois les deux premiers jours en entier avec leurs prix. L'abonnement débloque le reste de la semaine, les recettes détaillées et la liste de courses. Sans engagement, résiliable en un clic.",
  },
  {
    question: "Est-ce que ça marche si je n'ai qu'une plaque ?",
    reponse:
      "Oui. La moitié des dîners sont conçus pour une plaque seule, sans four ni robot — utile pour un menu semaine étudiant en studio. Le menu ne propose que des recettes faisables chez toi.",
  },
] as const;

/** Questions en `<details>` natif : pas de JavaScript pour un simple accordéon. */
export function SectionFAQ() {
  return (
    <section className="bg-creme-profond px-5 py-16 sm:px-8" aria-labelledby="faq-titre">
      <div className="mx-auto w-full max-w-3xl">
      <h2 id="faq-titre" className="text-center text-[1.875rem] text-sapin sm:text-[2.25rem]">
        Questions fréquentes
      </h2>

      <ApparitionScroll className="mt-6 divide-y divide-trait overflow-hidden rounded-carte bg-carte shadow-carte">
        {FAQ_ITEMS.map((item) => (
          <details key={item.question} className="group px-4 py-3.5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-texte marker:content-none">
              {item.question}
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 shrink-0 text-texte-doux transition-transform group-open:rotate-180"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </summary>
            <p className="mt-2 text-[0.9375rem] leading-snug text-texte-doux">{item.reponse}</p>
          </details>
        ))}
      </ApparitionScroll>
      </div>
    </section>
  );
}
