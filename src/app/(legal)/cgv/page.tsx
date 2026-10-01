import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { LEGAL, emailContact, ouManquant } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Conditions générales de vente — Miiam",
  description: "Conditions générales de vente de Miiam : formules, paiement, rétractation et résiliation.",
  robots: { index: false, follow: true },
};

/**
 * Ce qui relève du produit (prix, essai, résiliation, rétractation) est écrit
 * correctement — ce sont des faits du produit, pas des inconnues d'entreprise.
 * Seuls les identifiants d'entreprise restent en marqueurs à compléter.
 */
export default function CGV() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-8 lecture">
      <Link href="/" aria-label="Retour à l'accueil">
        <Logo className="h-7 w-auto text-sapin" />
      </Link>

      <h1 className="mt-8 text-[1.75rem] text-sapin">Conditions générales de vente</h1>

      <div className="mt-6 space-y-6 text-[0.9375rem] leading-relaxed text-texte">
        <section>
          <h2 className="text-lg text-sapin">Objet</h2>
          <p className="mt-1 text-texte-doux">
            Miiam génère un menu de la semaine (petit-déjeuner, déjeuner et dîner), une liste de
            courses automatique triée par rayon, et compare le coût du panier dans 9 enseignes.
            Le questionnaire et le premier menu sont gratuits ; l&apos;abonnement débloque les
            jours suivants, les recettes détaillées et la liste de courses.
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Vendeur</h2>
          <p className="mt-1 text-texte-doux">
            {ouManquant(LEGAL.raisonSociale, "raison sociale")}, SIREN{" "}
            {ouManquant(LEGAL.siren, "SIREN")}, {ouManquant(LEGAL.adresse, "adresse du siège")}. Voir
            les{" "}
            <Link href="/mentions-legales" className="underline underline-offset-4">
              mentions légales
            </Link>
            .
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Formules et prix</h2>
          <p className="mt-1 text-texte-doux">
            Trois formules au choix : 39 € par an (soit environ 0,75 € par semaine), 4,99 € par
            mois (soit environ 1,15 € par semaine), ou 79 € en paiement unique à vie. Les prix
            sont exprimés en euros, toutes taxes comprises.
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Paiement</h2>
          <p className="mt-1 text-texte-doux">
            Le paiement est débité à la souscription, puis à chaque échéance pour les formules
            mensuelle et annuelle. Il n&apos;y a pas de période d&apos;essai : le premier menu de la
            semaine, avec ses deux premiers jours en entier, peut être consulté gratuitement et
            sans moyen de paiement avant toute souscription. Tu disposes de 14 jours après le
            premier paiement pour exercer ton droit de rétractation (voir la page{" "}
            <Link href="/remboursements" className="underline underline-offset-4">
              remboursements
            </Link>
            ).
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Résiliation</h2>
          <p className="mt-1 text-texte-doux">
            L&apos;abonnement se résilie en un clic, à tout moment, depuis le compte. La
            résiliation prend effet à la fin de la période déjà payée ; aucun engagement de durée
            n&apos;est imposé au-delà de la formule choisie.
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Droit de rétractation</h2>
          <p className="mt-1 text-texte-doux">
            Conformément au code de la consommation, tu disposes d&apos;un délai de 14 jours pour
            exercer ton droit de rétractation, sauf si tu as expressément demandé l&apos;accès
            immédiat au service et renoncé à ce délai. Voir la{" "}
            <Link href="/remboursements" className="underline underline-offset-4">
              page remboursements
            </Link>
            .
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Responsabilité</h2>
          <p className="mt-1 text-texte-doux">
            Les prix des courses sont des estimations et peuvent différer des prix réellement
            constatés en magasin. Les informations nutritionnelles sont calculées à partir de la
            table CIQUAL de l&apos;ANSES et des quantités indiquées dans chaque recette.
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Contact</h2>
          <p className="mt-1 text-texte-doux">
            Pour toute question relative à ces conditions, écris à {emailContact()}.
          </p>
        </section>
      </div>
    </main>
  );
}
