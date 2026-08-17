import { cookies } from "next/headers";
import { accesServeur, NOM_COOKIE } from "@/lib/comptes";
import { notFound, redirect } from "next/navigation";
import { formaterQuantite } from "@/lib/courses";
import { recetteParSlug } from "@/lib/requetes";
import type { Etape } from "@/lib/types";
import { ModeCuisine } from "./ModeCuisine";

export const dynamic = "force-dynamic";

/**
 * Le mode cuisine — mains libres, une étape à la fois.
 *
 * Cette page est un composant serveur pour une seule raison, et c'est la bonne :
 * elle contient la recette **entière**, étapes et quantités comprises, c'est-à-dire
 * exactement ce qu'on vend. Le contrôle se fait donc ici, avant le rendu, avec le
 * même cookie que la fiche recette (`src/app/recette/[slug]/page.tsx`). Rien ne part
 * dans le HTML avant que l'accès ne soit vérifié : pas de filtre CSS, pas d'étapes
 * envoyées puis masquées.
 */
export default async function PageCuisine({ params }: PageProps<"/recette/[slug]/cuisine">) {
  const { slug } = await params;

  // Le contrôle d'abord, la base ensuite : inutile de charger la bibliothèque
  // pour quelqu'un qu'on va rediriger.
  // Même règle qu'ailleurs : la session signée, pas le cookie falsifiable.
  const { debloque } = accesServeur((await cookies()).get(NOM_COOKIE)?.value);
  if (!debloque) redirect("/debloquer");

  const r = await recetteParSlug(slug);
  if (!r) notFound();

  const etapes = (r.etapes ?? []) as Etape[];
  // Une recette sans étapes n'a pas de mode cuisine : on renvoie sur sa fiche
  // plutôt que d'afficher un écran vide avec une barre « Étape 1 sur 0 ».
  if (etapes.length === 0) redirect(`/recette/${slug}`);

  // Les quantités sont mises en forme ici : le composant client n'a pas besoin
  // des 25 champs d'un ingrédient pour afficher « 320 g ».
  const ingredients = r.ingredients.map(({ ingredient, quantite_g }) => ({
    emoji: ingredient.emoji,
    nom: ingredient.nom,
    quantite: formaterQuantite(ingredient, quantite_g),
  }));

  return (
    <ModeCuisine
      slug={r.slug}
      titre={r.titre}
      etapes={etapes}
      astuce={r.astuce}
      ingredients={ingredients}
      portions={r.portions_base}
    />
  );
}
