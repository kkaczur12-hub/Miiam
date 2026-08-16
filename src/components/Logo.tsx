/**
 * Le mot-symbole Miiam, dessiné en typographie du produit plutôt qu'en image :
 * il reste net à toutes les tailles et ne coûte aucune requête.
 * Le point corail après le mot est le seul ornement de la marque.
 */
export function Logo({ className = "h-7 w-auto text-sapin" }: { className?: string }) {
  return (
    <span className={`inline-flex items-baseline ${className}`} aria-label="Miiam">
      <span
        className="font-[family-name:var(--font-titre)] font-extrabold leading-none tracking-[-0.06em]"
        style={{ fontSize: "1em" }}
      >
        miiam
      </span>
      <span className="ml-[0.12em] block h-[0.16em] w-[0.16em] rounded-full bg-corail" />
    </span>
  );
}
