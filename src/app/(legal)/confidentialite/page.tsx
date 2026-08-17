import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { emailContact } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Confidentialité — Miiam",
  description: "Quelles données Miiam collecte, pourquoi, et comment les demander ou les supprimer.",
  robots: { index: false, follow: true },
};

/**
 * Le produit ne demande volontairement presque rien : pas de compte avant le
 * paiement, pas de champ à remplir dans le questionnaire. Cette page le dit
 * précisément plutôt que de renvoyer vers une politique générique.
 */
export default function Confidentialite() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-8 lecture">
      <Link href="/" aria-label="Retour à l'accueil">
        <Logo className="h-7 w-auto text-sapin" />
      </Link>

      <h1 className="mt-8 text-[1.75rem] text-sapin">Confidentialité</h1>

      <div className="mt-6 space-y-6 text-[0.9375rem] leading-relaxed text-texte">
        <section>
          <h2 className="text-lg text-sapin">Ce qu&apos;on collecte</h2>
          <p className="mt-1 text-texte-doux">
            Le questionnaire ne demande ni nom ni mot de passe. Il enregistre tes réponses
            (magasin, foyer, budget, équipement, régime et allergies, ambiances) dans ton
            navigateur, pour construire ton menu. Ton e-mail n&apos;est demandé qu&apos;au moment
            de démarrer l&apos;essai gratuit ou de t&apos;abonner.
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Pourquoi</h2>
          <p className="mt-1 text-texte-doux">
            Tes préférences servent uniquement à choisir tes recettes et calculer le prix de ton
            panier. Ton e-mail sert à retrouver ton compte et à t&apos;informer avant tout
            prélèvement.
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Ce qu&apos;on ne fait pas</h2>
          <p className="mt-1 text-texte-doux">
            Pas de revente de données, pas de publicité ciblée par un tiers, pas de traçage
            au-delà de ce qui est nécessaire pour faire fonctionner le service.
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Tes droits</h2>
          <p className="mt-1 text-texte-doux">
            Tu peux demander l&apos;accès, la correction ou la suppression de tes données à tout
            moment en écrivant à {emailContact()}.
          </p>
        </section>
      </div>
    </main>
  );
}
