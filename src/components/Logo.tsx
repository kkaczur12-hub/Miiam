/**
 * Le mot-symbole Miiam, dessiné en typographie du produit plutôt qu'en image :
 * il reste net à toutes les tailles et ne coûte aucune requête.
 * Le point corail après le mot est le seul ornement de la marque.
 *
 * **La taille se règle avec une classe de TEXTE** — `text-3xl`, `text-[2rem]`… —
 * et non de hauteur. Le composant fixait auparavant `fontSize: 1em`, si bien que
 * les `h-6`, `h-7`, `h-8` passés par les écrans ne réglaient que la hauteur de la
 * boîte : le mot gardait la taille du texte courant et le logo ne grandissait
 * jamais, quelle que soit la classe. Les classes de hauteur restent sans effet
 * mais sans dégât — c'est alors la taille par défaut ci-dessous qui s'applique.
 */
export function Logo({ className = "text-sapin" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-baseline text-[1.75rem] leading-none ${className}`}
      aria-label="Miiam"
    >
      <span className="font-[family-name:var(--font-titre)] font-extrabold leading-none tracking-[-0.06em]">
        miiam
      </span>
      <span className="ml-[0.1em] block h-[0.15em] w-[0.15em] rounded-full bg-corail" />
    </span>
  );
}
