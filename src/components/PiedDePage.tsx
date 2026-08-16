import Link from "next/link";
import { Logo } from "@/components/Logo";

/**
 * Le pied de page. Sobre : deux liens légaux et le rappel de résiliation, rien
 * qui concurrence la grille du hero pour l'attention.
 */
export function PiedDePage() {
  return (
    <footer className="border-t border-trait px-5 py-10 text-center">
      <Logo className="mx-auto h-6 w-auto text-sapin/70" />
      <p className="mx-auto mt-3 max-w-xs text-[0.8125rem] leading-snug text-texte-doux">
        Résiliation en un clic, à tout moment.
      </p>
      <nav className="mt-4 flex items-center justify-center gap-4 text-[0.8125rem] text-texte-doux">
        <Link href="/mentions-legales" className="underline underline-offset-4">
          Mentions légales
        </Link>
        <Link href="/cgv" className="underline underline-offset-4">
          CGV
        </Link>
      </nav>
    </footer>
  );
}
