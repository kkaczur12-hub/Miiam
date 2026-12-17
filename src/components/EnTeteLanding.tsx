import Link from "next/link";
import { Logo } from "@/components/Logo";

/**
 * L'en-tête de la landing. Sobre : le logo, un seul lien. Aucun menu de
 * navigation avant le résultat n'est un invariant du produit — cette page n'y
 * déroge pas, elle ajoute seulement l'accès au compte pour qui revient.
 */
export function EnTeteLanding() {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-3 sm:px-8 sm:py-4">
      <a href="#contenu" className="sr-only z-50 focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-lg focus:bg-creme focus:p-3">Aller au contenu</a>
      <Link href="/" aria-label="Accueil Miiam">
        <Logo className="text-[2.125rem] text-sapin sm:text-[2.375rem]" />
      </Link>
      <Link
        href="/compte"
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-sapin/20 px-4 text-sm font-semibold text-sapin transition-colors hover:bg-menthe"
      >
        Se connecter <span aria-hidden>↗</span>
      </Link>
    </header>
  );
}
