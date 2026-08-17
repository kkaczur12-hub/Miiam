import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { emailContact } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Remboursements — Miiam",
  description: "La politique de remboursement et de résiliation de Miiam, en clair.",
  robots: { index: false, follow: true },
};

export default function Remboursements() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-8 lecture">
      <Link href="/" aria-label="Retour à l'accueil">
        <Logo className="h-7 w-auto text-sapin" />
      </Link>

      <h1 className="mt-8 text-[1.75rem] text-sapin">Remboursements</h1>

      <div className="mt-6 space-y-6 text-[0.9375rem] leading-relaxed text-texte">
        <section>
          <h2 className="text-lg text-sapin">L&apos;essai gratuit</h2>
          <p className="mt-1 text-texte-doux">
            Les 3 premiers jours sont gratuits. Tant que l&apos;essai n&apos;est pas terminé,
            aucun montant n&apos;a été débité : il n&apos;y a donc rien à rembourser, seulement à
            résilier avant la fin des 3 jours si tu ne veux pas continuer.
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Le droit de rétractation</h2>
          <p className="mt-1 text-texte-doux">
            Conformément au code de la consommation, tu disposes de 14 jours après un premier
            paiement pour demander un remboursement intégral, sauf si tu as expressément demandé
            l&apos;accès immédiat au service et renoncé à ce délai au moment de payer.
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Après ce délai</h2>
          <p className="mt-1 text-texte-doux">
            Passé les 14 jours, un abonnement déjà entamé n&apos;est pas remboursé au prorata,
            mais il se résilie en un clic à tout moment : la résiliation prend simplement effet à
            la fin de la période déjà payée, sans reconduction.
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Comment demander un remboursement</h2>
          <p className="mt-1 text-texte-doux">
            Écris à {emailContact()} avec l&apos;e-mail utilisé pour ton
            abonnement. Réponse et traitement sous quelques jours ouvrés.
          </p>
        </section>
      </div>
    </main>
  );
}
