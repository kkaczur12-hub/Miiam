import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = {
  title: "Mentions légales — Miiam",
  description: "Mentions légales du site Miiam : éditeur, hébergement et propriété intellectuelle.",
  robots: { index: false, follow: true },
};

/**
 * Page minimale mais honnête, comme demandé. Les identifiants d'entreprise
 * (raison sociale, SIREN, adresse, hébergeur) sont laissés en marqueurs
 * explicites : les inventer serait publier une fausse information légale, ce
 * que ce projet ne fait jamais. Le propriétaire les complète avant mise en ligne.
 */
export default function MentionsLegales() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-8 lecture">
      <Link href="/" aria-label="Retour à l'accueil">
        <Logo className="h-7 w-auto text-sapin" />
      </Link>

      <h1 className="mt-8 text-[1.75rem] text-sapin">Mentions légales</h1>

      <div className="mt-6 space-y-6 text-[0.9375rem] leading-relaxed text-texte">
        <section>
          <h2 className="text-lg text-sapin">Éditeur du site</h2>
          <p className="mt-1 text-texte-doux">
            Miiam est édité par [À COMPLÉTER : raison sociale], [À COMPLÉTER : forme juridique],
            immatriculée sous le numéro SIREN [À COMPLÉTER : SIREN], dont le siège social est
            situé [À COMPLÉTER : adresse].
          </p>
          <p className="mt-1 text-texte-doux">
            Directeur de la publication : [À COMPLÉTER : nom]. Contact :{" "}
            [À COMPLÉTER : e-mail de contact].
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Hébergement</h2>
          <p className="mt-1 text-texte-doux">
            Le site est hébergé par [À COMPLÉTER : hébergeur], [À COMPLÉTER : adresse de
            l&apos;hébergeur].
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Propriété intellectuelle</h2>
          <p className="mt-1 text-texte-doux">
            Les recettes, textes, photographies, logos et éléments graphiques présents sur Miiam
            sont la propriété de l&apos;éditeur ou de ses partenaires. Toute reproduction sans
            autorisation préalable est interdite.
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Données nutritionnelles et prix</h2>
          <p className="mt-1 text-texte-doux">
            Les calories, protéines, glucides et lipides affichés sont calculés à partir de la
            table CIQUAL de l&apos;ANSES et des quantités de chaque recette. Les prix des courses
            sont des estimations fondées sur un prix moyen au kilo par ingrédient, mis à jour
            chaque mois, et non un relevé en temps réel des prix en magasin.
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Contact</h2>
          <p className="mt-1 text-texte-doux">
            Pour toute question, écris à [À COMPLÉTER : e-mail de contact] ou consulte la{" "}
            <Link href="/contact" className="underline underline-offset-4">
              page contact
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
