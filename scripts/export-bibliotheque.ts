/**
 * Exporte toute la bibliothèque de Postgres vers `data/bibliotheque.json`.
 *
 * **Pourquoi ce fichier existe.**
 *
 * En production, la bibliothèque est une donnée statique lue seule : 890 recettes et
 * 207 ingrédients qui ne changent qu'au prochain import. Le code la chargeait déjà
 * entièrement en mémoire au premier appel, précisément pour ne pas requêter à chaque
 * menu. La base ne servait donc qu'à la transporter — et elle le faisait mal :
 *
 *  - Sans base joignable, **toutes** les pages du produit rendent un 500. C'est ce qui
 *    est arrivé au premier déploiement : Postgres tournait en local dans Docker, et
 *    l'hébergeur n'avait aucune `DATABASE_URL`. Le produit était entièrement à l'arrêt
 *    pour une donnée qui ne change jamais.
 *  - Chaque démarrage à froid payait une connexion TLS et deux jointures sur
 *    3 000 lignes avant de pouvoir répondre.
 *
 * Le fichier pèse 3,7 Mo, 0,5 Mo une fois compressé. Il est importé au moment de la
 * construction, côté serveur uniquement : il ne part jamais dans le navigateur.
 *
 * Postgres reste la source de vérité et le lieu du calcul — les macros, le coût, les
 * allergènes et les régimes sont recalculés par `seed-recettes.ts`, qui écrit en base.
 * Ce script ne fait que figer le résultat. Après tout import ou toute génération
 * d'images, il faut le relancer :
 *
 *     npx tsx scripts/export-bibliotheque.ts
 *
 * La base reste nécessaire pour ce qui s'écrit vraiment en production : les événements
 * du tunnel, les utilisateurs et les abonnements Stripe. Aucun des trois n'empêche le
 * produit de fonctionner s'il manque.
 */
import "./_env";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

const SORTIE = join(process.cwd(), "data", "bibliotheque.json");

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  // L'ordre par slug est indispensable, et pas cosmétique : le tirage départage les
  // recettes de score voisin avec un aléa indexé sur leur position. Un ordre instable
  // donnerait deux menus différents au même profil.
  const { rows: recettes } = await client.query(
    `select id, slug, titre, type_repas, temps_prep_min, temps_cuisson_min, portions_base,
            materiel::text[] as materiel, tags::text[] as tags, regime::text[] as regime,
            allergenes::text[] as allergenes, famille_proteine,
            kcal_portion::float, proteines_portion::float, glucides_portion::float,
            lipides_portion::float, cout_portion::float, image_url, etapes, astuce, ordinaire
     from recipes
     order by slug`
  );

  const { rows: liens } = await client.query(
    `select ri.recipe_id, ri.quantite_g::float,
            i.id, i.slug, i.nom, i.nom_pluriel, i.emoji, i.rayon, i.unite_achat,
            i.pas_achat_g::float, i.poids_piece_g::float, i.prix_kg::float, i.ciqual_code,
            i.kcal_100g::float, i.proteines_100g::float, i.glucides_100g::float,
            i.lipides_100g::float, i.allergenes::text[] as allergenes,
            i.regimes_exclus::text[] as regimes_exclus, i.famille_proteine, i.placard
     from recipe_ingredients ri
     join ingredients i on i.id = ri.ingredient_id
     order by ri.recipe_id, i.slug`
  );

  const { rows: magasins } = await client.query(
    "select id, nom, couleur, couleur_texte, coef_prix::float, ordre from magasins order by ordre"
  );

  const parRecette = new Map<string, { ingredient: unknown; quantite_g: number }[]>();
  for (const l of liens) {
    const { recipe_id, quantite_g, ...ing } = l;
    const liste = parRecette.get(recipe_id) ?? [];
    liste.push({ ingredient: ing, quantite_g });
    parRecette.set(recipe_id, liste);
  }

  const completes = recettes.map((r) => ({ ...r, ingredients: parRecette.get(r.id) ?? [] }));

  const sansIngredients = completes.filter((r) => r.ingredients.length === 0);
  const sansPhoto = completes.filter((r) => !r.image_url);

  if (recettes.length === 0 || magasins.length === 0) {
    console.error("Base vide : rien à exporter. Lance les seeds d'abord.");
    process.exit(1);
  }
  if (sansIngredients.length) {
    console.error(`${sansIngredients.length} recette(s) sans ingrédient — export refusé.`);
    for (const r of sansIngredients.slice(0, 5)) console.error(`  - ${r.slug}`);
    process.exit(1);
  }

  const json = JSON.stringify({ recettes: completes, magasins });
  writeFileSync(SORTIE, json + "\n");

  console.log(`✓ ${completes.length} recette(s) et ${magasins.length} enseigne(s) → data/bibliotheque.json`);
  console.log(`  ${(json.length / 1024 / 1024).toFixed(2)} Mo`);
  if (sansPhoto.length) {
    console.log(`  ⚠ ${sansPhoto.length} recette(s) sans photo — lance gen-images.ts avant de déployer.`);
  }

  await client.end();
}

main();
