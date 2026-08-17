import { sql } from "./db";
import type { RecetteAvecIngredients } from "./courses";
import type { Ingredient, Magasin, Recipe } from "./types";

/**
 * Toute la bibliothèque tient en mémoire : quelques centaines de recettes et 200 ingrédients,
 * quelques centaines de kilo-octets. On la charge une fois par process plutôt
 * que de refaire une jointure à chaque menu généré.
 *
 * C'est ce qui rend la génération d'un menu instantanée : aucun appel à un modèle,
 * une lecture en mémoire, et le coût par utilisateur reste proche de zéro.
 */

interface Cache {
  recettes: RecetteAvecIngredients[];
  parSlug: Map<string, RecetteAvecIngredients>;
  chargeLe: number;
}

const globalForCache = globalThis as unknown as { miamCache?: Cache };

/** En dev on veut voir les nouvelles recettes sans redémarrer ; en prod, une minute suffit. */
const DUREE_CACHE = process.env.NODE_ENV === "production" ? 300_000 : 5_000;

export async function bibliotheque(): Promise<RecetteAvecIngredients[]> {
  const cache = globalForCache.miamCache;
  if (cache && Date.now() - cache.chargeLe < DUREE_CACHE) return cache.recettes;

  const recettes = await sql<Recipe & { portions_base: number }>(
    `select id, slug, titre, type_repas, temps_prep_min, temps_cuisson_min, portions_base,
            materiel::text[] as materiel, tags::text[] as tags, regime::text[] as regime,
            allergenes::text[] as allergenes, famille_proteine,
            kcal_portion::float, proteines_portion::float, glucides_portion::float,
            lipides_portion::float, cout_portion::float, image_url, etapes, astuce, ordinaire
     from recipes
     -- L'ordre doit être stable : le tirage départage les recettes à score voisin
     -- avec un aléa indexé sur leur position. Sans ORDER BY, Postgres renvoie les
     -- lignes dans l'ordre physique, qui change à chaque écriture (la génération
     -- d'images, par exemple) — et le même profil obtiendrait deux menus différents.
     order by slug`
  );

  const liens = await sql<{ recipe_id: string; quantite_g: number } & Ingredient>(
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

  const parRecette = new Map<string, { ingredient: Ingredient; quantite_g: number }[]>();
  for (const l of liens) {
    const { recipe_id, quantite_g, ...ing } = l;
    const liste = parRecette.get(recipe_id) ?? [];
    liste.push({ ingredient: ing as Ingredient, quantite_g });
    parRecette.set(recipe_id, liste);
  }

  const complet: RecetteAvecIngredients[] = recettes.map((r) => ({
    ...r,
    ingredients: parRecette.get(r.id) ?? [],
  }));

  globalForCache.miamCache = {
    recettes: complet,
    parSlug: new Map(complet.map((r) => [r.slug, r])),
    chargeLe: Date.now(),
  };
  return complet;
}

export async function recetteParSlug(slug: string): Promise<RecetteAvecIngredients | null> {
  await bibliotheque();
  return globalForCache.miamCache?.parSlug.get(slug) ?? null;
}

export async function magasins(): Promise<Magasin[]> {
  return sql<Magasin>(
    "select id, nom, couleur, couleur_texte, coef_prix::float, ordre from magasins order by ordre"
  );
}

export async function magasinParId(id: string): Promise<Magasin | null> {
  const liste = await magasins();
  return liste.find((m) => m.id === id) ?? null;
}
