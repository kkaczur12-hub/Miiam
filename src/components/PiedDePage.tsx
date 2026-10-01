import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Mascotte } from "@/components/Mascotte";

const LIENS = [
  { href: "#tarifs", label: "Tarifs" },
  { href: "/concours", label: "Concours" },
  { href: "/mentions-legales", label: "Mentions légales" },
  { href: "/cgv", label: "CGV" },
  { href: "/confidentialite", label: "Confidentialité" },
  { href: "/remboursements", label: "Remboursements" },
  { href: "/contact", label: "Contact" },
] as const;

/** Le pied de page. Sobre, aucun lien ne concurrence les boutons d'action de la page. */
export function PiedDePage() {
  return (
    <footer className="border-t border-trait px-5 py-10 text-center sm:px-8">
      {/* Pose normale et non la variante claire : ce pied de page est sur fond crème.
          La variante à contour crème est réservée aux blocs vert sapin, où la pose
          normale se noierait. */}
      <Mascotte pose="neutre" taille="petite" className="mx-auto" />
      <Logo className="mx-auto mt-3 text-[1.5rem] text-sapin/70" />
      <p className="mx-auto mt-3 max-w-xs text-[0.8125rem] leading-snug text-texte-doux">
        Résiliation en un clic, à tout moment.
      </p>
      <nav className="mx-auto mt-4 flex max-w-md flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[0.8125rem] text-texte-doux">
        {LIENS.map((l) => (
          <Link key={l.href} href={l.href} className="underline underline-offset-4">
            {l.label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
