import Link from "next/link";
import { Logo } from "@/components/Logo";

/**
 * La page 404. Sans elle, Next sert son écran noir en anglais — sur un produit
 * dont le trafic vient de liens partagés dans des conversations, c'est le genre
 * de détail qui fait fermer l'onglet.
 */
export default function Introuvable() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-8 text-center">
      <Logo className="h-6 w-auto text-sapin opacity-60" />

      <p className="mt-10 text-5xl" aria-hidden>
        🍽️
      </p>
      <h1 className="mt-6 text-[1.75rem] leading-tight text-sapin">
        Cette page n&apos;existe pas
      </h1>
      <p className="mt-2 max-w-xs text-texte-doux">
        Le lien est peut-être ancien, ou la recette a changé de nom.
      </p>

      <Link
        href="/menu"
        className="mt-8 flex h-14 w-full max-w-xs items-center justify-center rounded-full bg-sapin font-semibold text-creme"
      >
        Retour à mon menu
      </Link>
      <Link
        href="/"
        className="mt-3 py-2 text-[0.9375rem] text-texte-doux underline underline-offset-4"
      >
        Repartir de zéro
      </Link>
    </main>
  );
}
