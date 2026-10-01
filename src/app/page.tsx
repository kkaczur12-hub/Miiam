import type { Metadata } from "next";
import { EnTeteLanding } from "@/components/EnTeteLanding";
import { PiedDePage } from "@/components/PiedDePage";
import { SectionCommentCaMarche } from "@/components/SectionCommentCaMarche";
import { SectionCTAFinal } from "@/components/SectionCTAFinal";
import { SectionEnseignes } from "@/components/SectionEnseignes";
import { FAQ_ITEMS, SectionFAQ } from "@/components/SectionFAQ";
import { SectionHero } from "@/components/SectionHero";
import { FORMULES_PRIX, SectionPrix } from "@/components/SectionPrix";
import { SectionRecettesEnvie } from "@/components/SectionRecettesEnvie";
import { coutPortion } from "@/lib/courses";
import { planifier } from "@/lib/planifier";
import { bibliotheque, magasins } from "@/lib/requetes";
import { adresseSite } from "@/lib/site";
import { REPONSES_DEFAUT } from "@/lib/types";

export const dynamic = "force-dynamic";

const SITE = adresseSite();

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
/** Le lundi de la semaine en cours : la graine du menu d'exemple. */
function lundiProchain(): string {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** Le menu d'exemple du hero, calculé une fois par semaine et par instance. */
let VITRINE: { lundi: string; exemple: ReturnType<typeof planifier> | null } | null = null;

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

    // Le chiffre du hero est CALCULÉ, pas écrit à la main.
    //
    // C'est le prix réel d'une semaine complète pour une personne, dans l'enseigne la
    // moins chère : on compose vraiment le menu, on monte la vraie liste de courses avec
    // ses paquets entiers, et on affiche ce qu'elle coûte. Un chiffre d'accroche saisi en
    // dur vieillirait au premier changement de prix, et surtout il serait démenti par le
    // premier menu généré — c'est-à-dire trente secondes plus tard, sur la seule promesse
    // que ce produit vend.
    moinsChere = [...listeMagasins].sort((a, b) => a.coef_prix - b.coef_prix)[0];
    const coef = moinsChere?.coef_prix ?? 1;
    const catalogue = biblio.map((r) => ({ ...r, cout_portion: coutPortion(r, coef) }));
    const lundi = lundiProchain();

    // On cherche la semaine la moins chère, on ne prend pas la première venue.
    //
    // Le budget demandé était 200 € : le moteur n'avait donc **aucune raison
    // d'économiser** et rendait son optimum libre, autour de 50 €. L'accroche annonçait
    // ainsi vingt pour cent de plus que ce que le produit sait faire — la seule promesse
    // qu'il vend, sous-vendue par le réglage de sa propre vitrine.
    //
    // On balaie plusieurs paliers et on garde le panier le plus bas. Le balayage n'est
    // pas de la coquetterie : la recherche n'est pas monotone. Mesuré sur cette
    // bibliothèque, demander 25 € rend un panier à 42,70 € là où demander 30 € le rend à
    // 39,04 € — parce qu'une contrainte intenable fait renoncer le moteur à des paliers
    // intermédiaires qu'il aurait acceptés. Un seul budget écrit en dur tomberait juste
    // aujourd'hui et faux au prochain lot de recettes.
    //
    // Le chiffre obtenu reste une semaine réelle : quinze repas, la vraie liste avec ses
    // paquets entiers, et le plancher calorique de `planifier` toujours en vigueur. Rien
    // n'est arrondi vers le bas, rien n'est promis qu'un visiteur ne puisse obtenir en
    // posant son curseur au minimum.
    //
    // Le résultat est gardé en mémoire pour la semaine : la bibliothèque est figée dans
    // le déploiement, donc cinq menus recomposés à chaque visite donnaient cinq fois le
    // même chiffre — environ 200 ms de calcul par affichage de la seule page que voit
    // un pic de trafic TikTok.
    if (VITRINE?.lundi === lundi) {
      exemple = VITRINE.exemple;
    } else {
      for (const budget of [30, 35, 40, 45, 50]) {
        const essai = planifier(
          catalogue,
          { ...REPONSES_DEFAUT, magasin: moinsChere?.id ?? "", foyer: 1, objectif: "petit_budget", budget },
          lundi,
          coef
        );
        if (!exemple || essai.courses.resteAAcheter < exemple.courses.resteAAcheter) {
          exemple = essai;
        }
      }
      VITRINE = { lundi, exemple };
    }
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
        <SectionHero
          repas={pourMaquette}
          prixExemple={exemple?.courses.resteAAcheter ?? null}
          nbRepas={exemple?.resultat.menu.nb_recettes ?? 15}
          nbRecettes={biblio.length}
          enseigne={moinsChere?.nom ?? ""}
        />
        {listeMagasins.length > 0 && <SectionEnseignes magasins={listeMagasins} />}
        <SectionCommentCaMarche />
        {pourEnvie.length > 0 && <SectionRecettesEnvie recettes={pourEnvie} />}
        <SectionPrix />
        <SectionFAQ />
        <SectionCTAFinal />
        <PiedDePage />
      </div>
    </>
  );
}
