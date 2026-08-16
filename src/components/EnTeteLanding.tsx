import Link from "next/link";
import { Logo } from "@/components/Logo";

/**
 * L'en-tête de la landing. Sobre : le logo, un seul lien. Aucun menu de
 * navigation avant le résultat n'est un invariant du produit — cette page n'y
 * déroge pas, elle ajoute seulement l'accès au compte pour qui revient.
 */
export function EnTeteLanding() {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4 sm:px-8 sm:py-5">
      <Link href="/" aria-label="Accueil Miiam">
        <Logo className="text-[2.125rem] text-sapin sm:text-[2.375rem]" />
      </Link>
      <Link
        href="/compte"
        className="text-[0.9375rem] font-semibold text-sapin underline-offset-4 hover:underline"
      >
        Se connecter
      </Link>
    </header>
  );
}
