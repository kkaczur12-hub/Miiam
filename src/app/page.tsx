import type { Metadata } from "next";
import { EnTeteLanding } from "@/components/EnTeteLanding";
import { PiedDePage } from "@/components/PiedDePage";
import { SectionCommentCaMarche } from "@/components/SectionCommentCaMarche";
import { SectionCTAFinal } from "@/components/SectionCTAFinal";
import { FAQ_ITEMS, SectionFAQ } from "@/components/SectionFAQ";
import { SectionHero } from "@/components/SectionHero";
import { FORMULES_PRIX, SectionPrix } from "@/components/SectionPrix";
import { SectionRecettesEnvie } from "@/components/SectionRecettesEnvie";
import { bibliotheque } from "@/lib/requetes";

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
 * Écran 1 — la landing marketing.
 *
 * Le choix du magasin (l'ancien écran 1, exigé sans scroll par le PRD) vit
 * maintenant sur `/commencer` : c'est là qu'atterrissent tous les boutons
 * « Commencer gratuitement » de cette page. Cette page-ci est le nouveau point
 * d'entrée demandé par le propriétaire, dans l'esprit de tryromi.com — mais son
 * contenu reste celui du produit réel : aucun chiffre d'utilisateurs inventé,
 * de vraies recettes et de vrais prix chargés en base pour l'aperçu du menu et
 * la maquette de téléphone.
 */
export default async function Accueil() {
  // Un seul chargement de la bibliothèque, partagé entre la maquette de
  // téléphone du hero et la bande « des repas que tu auras envie de cuisiner » :
  // pas de doublons entre les deux, pour montrer plus de variété.
  const biblio = await bibliotheque();
  const avecPhoto = biblio.filter((r) => r.image_url && r.type_repas === "diner");

  const pourMaquette = avecPhoto.slice(0, 4);
  const pourEnvie = avecPhoto.slice(4, 10);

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
          name:
            f.id === "annuel" ? "Formule annuelle" : f.id === "mensuel" ? "Formule mensuelle" : "Formule à vie",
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

      <div className="flex-1">
        <EnTeteLanding />
        <SectionHero repas={pourMaquette} />
        <SectionCommentCaMarche />
        <SectionRecettesEnvie recettes={pourEnvie} />
        <SectionPrix />
        <SectionFAQ />
        <SectionCTAFinal />
        <PiedDePage />
      </div>
    </>
  );
}
