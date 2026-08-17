import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { emailContact } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Contact — Miiam",
  description: "Comment joindre l'équipe Miiam.",
  robots: { index: false, follow: true },
};

export default function Contact() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-8 lecture">
      <Link href="/" aria-label="Retour à l'accueil">
        <Logo className="h-7 w-auto text-sapin" />
      </Link>

      <h1 className="mt-8 text-[1.75rem] text-sapin">Contact</h1>

      <div className="mt-6 space-y-4 text-[0.9375rem] leading-relaxed text-texte">
        <p className="text-texte-doux">
          Une question sur ton menu, ta liste de courses ou ton abonnement ? Écris-nous à{" "}
          {emailContact()}. On répond sous quelques jours ouvrés.
        </p>
        <p className="text-texte-doux">
          Pour résilier, un clic depuis ton compte suffit — pas besoin de nous écrire, mais on
          reste là si quelque chose ne va pas.
        </p>
      </div>
    </main>
  );
}
