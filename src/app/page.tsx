import type { Metadata } from "next";
import { BandeauConcours } from "@/components/BandeauConcours";
import { EnTeteLanding } from "@/components/EnTeteLanding";
import { PiedDePage } from "@/components/PiedDePage";
import { SectionCommentCaMarche } from "@/components/SectionCommentCaMarche";
import { SectionCTAFinal } from "@/components/SectionCTAFinal";
import { SectionEnseignes } from "@/components/SectionEnseignes";
import { FAQ_ITEMS, SectionFAQ } from "@/components/SectionFAQ";
import { SectionHero } from "@/components/SectionHero";
import { SectionPanierPreuve } from "@/components/SectionPanierPreuve";
import { FORMULES_PRIX, SectionPrix } from "@/components/SectionPrix";
import { SectionRecettesEnvie } from "@/components/SectionRecettesEnvie";
import type { planifier } from "@/lib/planifier";
import { bibliotheque, magasins } from "@/lib/requetes";
import { adresseSite } from "@/lib/site";
import { semaineVitrine } from "@/lib/vitrine";

export const dynamic = "force-dynamic";

const SITE = adresseSite();

export const metadata: Metadata = {
  title: "Miiam — menu de la semaine et liste de courses automatique",
  description:
    "Ton menu de la semaine, une estimation du panier avant de faire les courses et une liste de courses automatique triée par rayon. Comparé dans 9 enseignes. Deux jours à découvrir gratuitement, sans carte.",
  alternates: { canonical: SITE },
  openGraph: {
    title: "Miiam — menu de la semaine et liste de courses automatique",
    description:
      "Jusqu’à 15 repas pour la semaine, le prix des courses avant d'acheter, une liste de courses automatique triée par rayon, comparée dans 9 enseignes.",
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
  // La landing doit survivre à une base injoignable.
  //
  // C'est la seule page que voit le trafic froid, et elle n'a aucune raison de tomber
  // avec la base : le récit, les tarifs, la FAQ et le bouton « commencer » n'ont besoin
  // de rien. Sans ce filet, une base indisponible rend un 500 sur la page d'acquisition
  // — c'est exactement ce qui est arrivé au premier déploiement, faute de `DATABASE_URL`.
  //
  // **Aucun chiffre de repli.** Quand la base manque, on retire l'accroche chiffrée et
  // la maquette au lieu d'inventer un prix : le prix est la seule promesse que ce
  // produit vend, et un prix faux la détruirait plus sûrement qu'une page dégradée.
  let biblio: Awaited<ReturnType<typeof bibliotheque>> = [];
  let listeMagasins: Awaited<ReturnType<typeof magasins>> = [];
  let exemple: ReturnType<typeof planifier> | null = null;
  let moinsChere: (typeof listeMagasins)[number] | undefined;

  try {
    biblio = await bibliotheque();
    listeMagasins = await magasins();

    // Le chiffre du hero est calculé, jamais écrit à la main : voir `src/lib/vitrine.ts`.
    const v = semaineVitrine(biblio, listeMagasins);
    exemple = v.exemple;
    moinsChere = v.magasin;
  } catch (e) {
    console.error(
      "[miiam] la landing s'affiche sans les chiffres : la base est injoignable —",
      (e as Error).message
    );
  }

  const avecPhoto = biblio.filter((r) => r.image_url && r.type_repas === "diner");

  // On échantillonne au lieu de prendre les premiers.
  //
  // `bibliotheque()` trie par slug — ce qui est indispensable au déterminisme du
  // tirage — et les dix premières recettes commençaient donc toutes par `airfryer-`.
  // La maquette du hero montrait quatre plats à l'air fryer d'affilée : la vitrine
  // du produit donnait l'impression d'un catalogue d'un seul appareil.
  //
  // On répartit donc les prises sur toute la bibliothèque, en écartant deux plats de
  // la même protéine, et sans aléa : la page se rend côté serveur, et un tirage
  // instable rendrait la vitrine impossible à relire deux fois de suite.
  const pourVitrine: typeof avecPhoto = [];
  const famillesVues = new Set<string>();
  const pas = Math.max(1, Math.floor(avecPhoto.length / 10));
  for (let tour = 0; tour < 2 && pourVitrine.length < 10; tour++) {
    for (let i = 0; i < avecPhoto.length && pourVitrine.length < 10; i += pas) {
      const r = avecPhoto[i];
      if (pourVitrine.includes(r)) continue;
      const fam = r.famille_proteine ?? "—";
      // Au second tour on accepte les familles déjà vues : mieux vaut dix plats dont
      // deux se ressemblent qu'une vitrine à moitié vide.
      if (tour === 0 && famillesVues.has(fam)) continue;
      famillesVues.add(fam);
      pourVitrine.push(r);
    }
  }

  const pourMaquette = pourVitrine.slice(0, 4);
  const pourEnvie = pourVitrine.slice(4, 10);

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
          "Générateur de menu de la semaine : jusqu’à 15 repas, prix des courses avant d'achat, liste de courses automatique triée par rayon, comparée dans 9 enseignes.",
        offers: FORMULES_PRIX.map((f) => ({
          "@type": "Offer",
          name:
            f.id === "annuel" ? "Formule annuelle" : f.id === "mensuel" ? "Formule mensuelle" : "Formule à vie",
          price: f.prix.replace("€", "").replace(",", ".").trim(),
          priceCurrency: "EUR",
          category: f.id === "vie" ? "one time purchase" : "subscription",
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

      <div className="miiam-home flex-1">
        <EnTeteLanding />
        <main id="contenu">
        <SectionHero
          repas={pourMaquette}
          prixExemple={exemple?.courses.resteAAcheter ?? null}
          nbRepas={exemple?.resultat.menu.nb_recettes ?? 15}
          nbRecettes={biblio.length}
          enseigne={moinsChere?.nom ?? ""}
        />
        {listeMagasins.length > 0 && <SectionEnseignes magasins={listeMagasins} />}
        <SectionCommentCaMarche />
        <SectionPanierPreuve exemple={exemple} enseigne={moinsChere?.nom ?? ""} />
        {pourEnvie.length > 0 && <SectionRecettesEnvie recettes={pourEnvie} />}
        <SectionPrix />
        <SectionFAQ />
        <SectionCTAFinal />
        <BandeauConcours />
        </main>
        <PiedDePage />
      </div>
    </>
  );
}
