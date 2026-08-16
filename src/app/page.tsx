import type { Metadata } from "next";
import { DefilerVers } from "@/components/DefilerVers";
import { GrilleMagasins } from "@/components/GrilleMagasins";
import { Logo } from "@/components/Logo";
import { PiedDePage } from "@/components/PiedDePage";
import { SectionApercuRecettes, type RecetteApercu } from "@/components/SectionApercuRecettes";
import { SectionBenefices } from "@/components/SectionBenefices";
import { SectionCommentCaMarche } from "@/components/SectionCommentCaMarche";
import { FAQ_ITEMS, SectionFAQ } from "@/components/SectionFAQ";
import { FORMULES_PRIX, SectionPrix } from "@/components/SectionPrix";
import { SectionRappelAction } from "@/components/SectionRappelAction";
import { sql } from "@/lib/db";
import type { Magasin } from "@/lib/types";

export const dynamic = "force-dynamic";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://miiam.fr";

export const metadata: Metadata = {
  title: "Miiam — menu de la semaine et liste de courses automatique",
  description:
    "Ton menu de la semaine, le prix des courses avant d'achat et une liste de courses automatique triée par rayon. Comparé dans 9 enseignes. Essai gratuit 3 jours.",
  alternates: { canonical: SITE },
  openGraph: {
    title: "Miiam — menu de la semaine et liste de courses automatique",
    description:
      "15 repas pour la semaine, le prix des courses avant d'acheter, une liste de courses automatique triée par rayon, comparée dans 9 enseignes.",
    type: "website",
    url: SITE,
  },
};

/**
 * Écran 1 — la landing page.
 *
 * Le PRD interdit toute page de présentation : « le visiteur arrive de TikTok et
 * il touche un logo dans la seconde ». Le propriétaire veut maintenant une vraie
 * page de vente. La seule façon de tenir les deux : le hero reste identique en
 * coût d'interaction — logo, titre, grille des 9 magasins, sans scroll — et tout
 * le contenu de vente vient EN DESSOUS, pour qui scrolle et pour le référencement.
 * `GrilleMagasins` n'est pas dupliquée : elle gère déjà le cookie, le localStorage
 * et la mesure du tunnel, donc toucher un magasin mène toujours à `/q/1`.
 */
export default async function Accueil() {
  const magasins = await sql<Magasin>(
    "select id, nom, couleur, couleur_texte, coef_prix, ordre from magasins order by ordre"
  );

  // Un échantillon de vraies photos pour la bande « Aperçu des recettes ». On ne
  // passe pas par `bibliotheque()` : cette page n'a besoin que de quatre colonnes,
  // pas des 520 recettes et de leurs ingrédients en mémoire.
  const recettesApercu = await sql<RecetteApercu>(
    `select slug, titre, image_url, cout_portion::float
     from recipes
     where image_url is not null and type_repas in ('diner', 'petit_dejeuner')
     order by random()
     limit 8`
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: "Miiam",
        url: SITE,
        applicationCategory: "LifestyleApplication",
        operatingSystem: "Web",
        description:
          "Générateur de menu de la semaine : 15 repas, prix des courses avant d'achat, liste de courses automatique triée par rayon, comparée dans 9 enseignes.",
        offers: FORMULES_PRIX.map((f) => ({
          "@type": "Offer",
          name: f.id === "annuel" ? "Formule annuelle" : f.id === "mensuel" ? "Formule mensuelle" : "Formule à vie",
          price: f.prix.replace("€", "").replace(",", ".").trim(),
          priceCurrency: "EUR",
          category: f.periode.includes("mois") ? "subscription" : "one time purchase",
        })),
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQ_ITEMS.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.reponse },
        })),
      },
    ],
  };

  return (
    <>
      {/* eslint-disable-next-line react/no-danger */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <main className="flex-1">
        {/* --------------------------------------------------------------
            LE HERO — identique en coût d'interaction à l'ancien écran 1.
            `min-h-dvh` + `mt-auto` sur l'indicateur de bas de page : le
            contenu utile reste groupé en haut, l'espace superflu (sur les
            écrans plus hauts qu'un iPhone SE) va dans la marge du bas, pas
            entre le titre et la grille. Sur 375 × 667, tout tient sans
            scroll — c'est le critère d'acceptation n°1 du brief. --------------------------------------------------------------- */}
        <section className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-3 pt-5">
          <Logo className="h-7 w-auto text-sapin" />

          <h1 className="mt-4 text-[1.75rem] leading-[1.1] text-sapin">
            Ton menu de la semaine, prêt en 30 secondes
          </h1>
          <p className="mt-1.5 text-[0.9375rem] leading-snug text-texte-doux">
            Prix affiché avant d&apos;acheter, liste de courses automatique triée par rayon.
          </p>

          <div id="magasins" className="mt-4 scroll-mt-6">
            <GrilleMagasins magasins={magasins} />
          </div>

          <p className="mt-3 text-center text-sm text-texte-doux">
            Tu pourras changer à tout moment.
          </p>

          <div className="mt-auto flex justify-center pt-2">
            <DefilerVers
              cible="comment-ca-marche"
              ariaLabel="Découvrir comment ça marche"
              className="flex flex-col items-center gap-1 text-texte-doux/70"
            >
              <span className="text-[0.6875rem]">Découvrir</span>
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </DefilerVers>
          </div>
        </section>

        {/* -------------------------------------------------------------
            LE CONTENU DE VENTE — pour qui scrolle, et pour le référencement.
           -------------------------------------------------------------- */}
        <div id="comment-ca-marche" className="scroll-mt-4">
          <SectionCommentCaMarche />
        </div>
        <SectionBenefices />
        <SectionApercuRecettes recettes={recettesApercu} />
        <SectionPrix />
        <SectionFAQ />
        <SectionRappelAction />
        <PiedDePage />
      </main>
    </>
  );
}
