import bibliothequeFigee from "../../data/bibliotheque.json";
import prixInsee from "../../data/prix/referentiel-insee.json";
import { appliquerPrixReference } from "./prix-reference";
import type { RecetteAvecIngredients } from "./courses";
import type { Magasin } from "./types";

/**
 * La bibliothèque, lue depuis un fichier et non depuis la base.
 *
 * **Pourquoi.** En production, la bibliothèque est une donnée statique lue seule :
 * 890 recettes et 207 ingrédients qui ne changent qu'au prochain import. Ce module la
 * chargeait déjà entièrement en mémoire au premier appel, précisément pour ne pas
 * requêter à chaque menu généré. La base ne servait donc qu'à la transporter — et elle
 * le faisait mal :
 *
 *  - Sans base joignable, **toutes** les pages du produit rendaient un 500. C'est arrivé
 *    au premier déploiement : Postgres tournait en local dans Docker, l'hébergeur n'avait
 *    aucune `DATABASE_URL`, et le produit était entièrement à l'arrêt pour une donnée qui
 *    ne change jamais.
 *  - Chaque démarrage à froid payait une connexion TLS et deux jointures sur 3 000 lignes
 *    avant de pouvoir répondre.
 *
 * Le fichier est importé à la construction, côté serveur uniquement : 3,7 Mo sur le
 * serveur, rien dans le navigateur. Générer un menu ne touche donc plus aucun réseau —
 * c'est ce qui permet d'encaisser des dizaines de milliers de visiteurs.
 *
 * **Postgres reste la source de vérité et le lieu du calcul.** Les macros, le coût, les
 * allergènes et les régimes compatibles sont recalculés par `scripts/seed-recettes.ts`,
 * qui écrit en base ; `scripts/export-bibliotheque.ts` ne fait que figer le résultat. Il
 * faut donc le relancer après tout import de recettes ou toute génération d'images —
 * `AGENTS.md` le rappelle dans la séquence de démarrage.
 *
 * La base reste nécessaire pour ce qui s'écrit vraiment en production : les événements du
 * tunnel, les utilisateurs et les abonnements Stripe. Aucun des trois n'empêche le
 * produit de fonctionner s'il manque.
 */
interface BibliothequeFigee {
  recettes: RecetteAvecIngredients[];
  magasins: Magasin[];
}

const donnees = bibliothequeFigee as unknown as BibliothequeFigee;
const recettesAuPrixDeReference = appliquerPrixReference(donnees.recettes, prixInsee.releves);

/**
 * Indexé une seule fois par process, à la première demande.
 *
 * L'ordre du tableau est celui du fichier, trié par slug à l'export. Ce n'est pas
 * cosmétique : le tirage départage les recettes de score voisin avec un aléa indexé sur
 * leur position, donc un ordre instable donnerait deux menus différents au même profil.
 */
const parSlug: Map<string, RecetteAvecIngredients> = new Map(
  recettesAuPrixDeReference.map((r) => [r.slug, r])
);

/**
 * Les fonctions restent `async` alors qu'elles n'attendent plus rien.
 *
 * C'est délibéré : une trentaine d'appelants les attendent, et les rendre synchrones
 * n'apporterait rien qu'une diffusion du changement dans tout le code. Le jour où la
 * bibliothèque redeviendrait distante, la signature n'aurait pas à rebouger.
 */
export async function bibliotheque(): Promise<RecetteAvecIngredients[]> {
  return recettesAuPrixDeReference;
}

export async function recetteParSlug(slug: string): Promise<RecetteAvecIngredients | null> {
  return parSlug.get(slug) ?? null;
}

export async function magasins(): Promise<Magasin[]> {
  return donnees.magasins;
}

export async function magasinParId(id: string): Promise<Magasin | null> {
  return donnees.magasins.find((m) => m.id === id) ?? null;
}
