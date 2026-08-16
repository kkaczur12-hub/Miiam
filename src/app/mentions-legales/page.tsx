import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = {
  title: "Mentions légales — Miiam",
  description: "Mentions légales du site Miiam : éditeur, hébergement et propriété intellectuelle.",
  robots: { index: false, follow: true },
};

/**
 * Page minimale, comme demandé. Les identifiants d'entreprise (raison sociale,
 * SIRET, adresse, hébergeur) sont laissés en repère explicite : les inventer
 * serait publier une fausse information légale, ce que ce projet ne fait jamais.
 * À compléter avant la mise en ligne réelle.
 */
export default function MentionsLegales() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 pb-16 pt-8 lecture">
      <Link href="/" aria-label="Retour à l'accueil">
        <Logo className="h-7 w-auto text-sapin" />
      </Link>

      <h1 className="mt-8 text-[1.75rem] text-sapin">Mentions légales</h1>

      <div className="mt-6 space-y-6 text-[0.9375rem] leading-relaxed text-texte">
        <section>
          <h2 className="text-lg text-sapin">Éditeur du site</h2>
          <p className="mt-1 text-texte-doux">
            Miiam est édité par [raison sociale à compléter], [forme juridique], au capital de
            [montant] €, immatriculée au RCS de [ville] sous le numéro [SIRET], dont le siège
            social est situé [adresse à compléter].
          </p>
          <p className="mt-1 text-texte-doux">
            Directeur de la publication : [nom à compléter]. Contact : [adresse e-mail à
            compléter].
          </p>
        </section>

        <section>
          <h2 className="text-lg text-sapin">Hébergement</h2>
          <p className="mt-1 text-texte-doux">
            Le site est hébergé par [hébergeur à compléter], [adresse de l&apos;hébergeur à
            compléter].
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
          <h2 className="text-lg text-sapin">Données nutritionnelles</h2>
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
            Pour toute question, écris à [adresse e-mail à compléter].
          </p>
        </section>
      </div>
    </main>
  );
}
