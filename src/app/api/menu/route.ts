import { NextResponse } from "next/server";
import { construireListe, coutPortion, type RecetteAvecIngredients, type RepasPourCourses } from "@/lib/courses";
import { remplacer } from "@/lib/moteur";
import { planifier } from "@/lib/planifier";
import { bibliotheque, magasinParId, magasins } from "@/lib/requetes";
import { REPONSES_DEFAUT, type Reponses } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Génère le menu de la semaine. Aucune IA, aucune écriture : une lecture en mémoire
 * et quelques centaines de lignes de calcul. Ça prend quelques millisecondes —
 * l'attente visible de quatre secondes est ajoutée côté écran, volontairement.
 */
export async function POST(req: Request) {
  const corps = (await req.json()) as {
    reponses?: Partial<Reponses>;
    semaine?: string;
    /** Remplacements demandés depuis le bouton « Changer » : recipe_id → nombre de clics. */
    remplacements?: Record<string, number>;
  };

  const reponses: Reponses = { ...REPONSES_DEFAUT, ...corps.reponses };
  const semaine = corps.semaine ?? semaineCourante();

  const toutes = await bibliotheque();
  if (toutes.length === 0) {
    return NextResponse.json({ erreur: "La bibliothèque de recettes est vide." }, { status: 503 });
  }

  const magasin = await magasinParId(reponses.magasin);
  const coef = magasin?.coef_prix ?? 1;

  // Les coûts en base sont des prix nationaux : on les module par l'enseigne choisie.
  // Les ingrédients bannis s'appliquent ici, et pas dans le moteur : c'est le seul
  // endroit qui connaît la composition des recettes. Volontairement repoussé après
  // le résultat — dans le tunnel, cette question fait abandonner.
  const bannis = new Set(reponses.ingredients_bannis ?? []);
  const ajustees = toutes
    .filter((r) => !r.ingredients.some((i) => bannis.has(i.ingredient.slug)))
    .map((r) => ({ ...r, cout_portion: coutPortion(r, coef) }));

  const plan = planifier(ajustees, reponses, semaine, coef);
  const { menu, recettes, alerte } = plan.resultat;

  // Le bouton « Changer » : chaque clic décale d'un cran dans la liste des équivalents.
  const substitutions = new Map<string, RecetteAvecIngredients>();
  const utilisees = [...recettes.keys()];
  for (const [id, clics] of Object.entries(corps.remplacements ?? {})) {
    const actuelle = recettes.get(id);
    if (!actuelle || clics <= 0) continue;
    const autre = remplacer(ajustees, reponses, actuelle, utilisees, clics - 1);
    if (autre) substitutions.set(id, autre);
  }

  const finales = new Map(recettes);
  for (const [, autre] of substitutions) finales.set(autre.id, autre);

  const joursFinaux = menu.jours.map((j) => ({
    ...j,
    repas: j.repas.map((p) => {
      const sub = substitutions.get(p.recipe_id);
      return sub ? { ...p, recipe_id: sub.id } : p;
    }),
  }));

  // Recalcul des totaux après remplacement — sinon le prix affiché ment.
  // On compte ce qui est mangé ce jour-là, pour le foyer, et jamais les portions
  // cuisinées : sinon le reste de la veille serait payé deux fois.
  for (const j of joursFinaux) {
    let kcal = 0, prot = 0, cout = 0;
    for (const p of j.repas) {
      const rec = finales.get(p.recipe_id);
      if (!rec) continue;
      kcal += rec.kcal_portion;
      prot += rec.proteines_portion;
      cout += rec.cout_portion * reponses.foyer;
    }
    j.kcal = Math.round(kcal);
    j.proteines = Math.round(prot);
    j.cout = Math.round(cout * 100) / 100;
  }

  // La liste de courses est recalculée après les remplacements, sinon elle
  // décrirait un menu que la personne ne voit plus à l'écran.
  const pourCourses: RepasPourCourses[] = [];
  for (const j of joursFinaux)
    for (const p of j.repas) {
      if (p.origine !== "cuisine") continue;
      const rec = finales.get(p.recipe_id);
      if (rec) pourCourses.push({ recette: rec, portions: p.portions });
    }
  const courses = substitutions.size ? construireListe(pourCourses, coef) : plan.courses;

  // Le temps. Deux chiffres honnêtes, calculés et non estimés :
  //  - ce qu'on passe vraiment aux fourneaux, la somme des plats qu'on cuisine ;
  //  - ce qu'on ne passe pas, la somme des plats qu'on mange sans les cuisiner,
  //    parce que le dîner de la veille a été fait en double.
  // Le second est l'argument central du système des restes ; il mérite d'être dit.
  let tempsCuisine = 0;
  let tempsEconomise = 0;
  for (const j of joursFinaux)
    for (const p of j.repas) {
      const rec = finales.get(p.recipe_id);
      if (!rec) continue;
      const duree = rec.temps_prep_min + rec.temps_cuisson_min;
      if (p.origine === "cuisine") tempsCuisine += duree;
      else tempsEconomise += duree;
    }

  // Le même panier, chiffré dans les neuf enseignes.
  //
  // Le calcul est exact, pas approché : le coefficient d'enseigne s'applique au prix
  // au kilo, jamais aux quantités, et les quantités sont déjà arrondies au format
  // d'achat. Le total est donc rigoureusement proportionnel au coefficient.
  //
  // On compare bien le MÊME panier — « ces courses-là, ailleurs » — et pas un autre
  // menu qu'on aurait composé pour une autre enseigne. C'est la seule comparaison
  // qui réponde à la question que se pose la personne devant son écran.
  const toutesEnseignes = await magasins();
  const baseNationale = courses.resteAAcheter / coef;
  const comparaison = toutesEnseignes
    .map((m) => ({
      id: m.id,
      nom: m.nom,
      couleur: m.couleur,
      total: Math.round(baseNationale * m.coef_prix * 100) / 100,
    }))
    .sort((a, b) => a.total - b.total);

  return NextResponse.json({
    comparaison,
    menu: {
      ...menu,
      jours: joursFinaux,
      cout_total: Math.round(joursFinaux.reduce((s, j) => s + j.cout, 0) * 100) / 100,
      nb_articles: courses.nbArticles,
      temps_cuisine_min: tempsCuisine,
      temps_economise_min: tempsEconomise,
    },
    recettes: Object.fromEntries(
      [...finales.values()].map((r) => [
        r.id,
        {
          id: r.id,
          slug: r.slug,
          titre: r.titre,
          type_repas: r.type_repas,
          temps_prep_min: r.temps_prep_min,
          temps_cuisson_min: r.temps_cuisson_min,
          tags: r.tags,
          famille_proteine: r.famille_proteine,
          kcal_portion: r.kcal_portion,
          proteines_portion: r.proteines_portion,
          glucides_portion: r.glucides_portion,
          lipides_portion: r.lipides_portion,
          cout_portion: r.cout_portion,
          image_url: r.image_url,
        },
      ])
    ),
    courses,
    // Un remplacement peut faire sortir du budget : on recalcule le verdict plutôt
    // que de garder celui du plan initial, qui deviendrait un mensonge.
    budget: {
      ...plan.budget,
      reel: courses.resteAAcheter,
      tenu: courses.resteAAcheter <= plan.budget.cible,
    },
    magasin,
    alerte,
  });
}

/** Le lundi de la semaine en cours, au format ISO — la graine du tirage. */
function semaineCourante(): string {
  const d = new Date();
  const jour = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - jour);
  return d.toISOString().slice(0, 10);
}
