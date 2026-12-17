import prixInsee from "../../data/prix/referentiel-insee.json";

const moisReference = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
}).format(new Date(`${prixInsee.mois}-01T00:00:00Z`));

export function NotePrix({ compact = false }: { compact?: boolean }) {
  return (
    <details open={compact ? undefined : true} className="mt-3 rounded-douce bg-creme-profond px-4 py-1 text-[0.8125rem] leading-relaxed text-texte-doux">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold text-sapin">
        Comment le prix du panier est calculé
      </summary>
      <p className="pb-2">
        Miiam part de prix de référence et compte les paquets entiers à acheter, pas
        seulement les grammes utilisés. Les enseignes sont estimées avec des
        coefficients : ni le prix de ton magasin ni ses promotions ne sont relevés en direct.
      </p>
      <p className="pb-3">
        {prixInsee.releves.length} fruits et légumes s’appuient sur les{" "}
        <a href={prixInsee.url} className="font-semibold text-sapin underline underline-offset-2">prix moyens Insee</a>
        {" "}de {moisReference} en France métropolitaine. Pour les autres aliments,
        Miiam conserve ses prix de référence.
      </p>
    </details>
  );
}
