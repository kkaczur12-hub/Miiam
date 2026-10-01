import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { accesServeur, cookieEffacement, NOM_COOKIE, renouveler } from "@/lib/comptes";
import { construireListe, coutPortion, type RecetteAvecIngredients, type RepasPourCourses } from "@/lib/courses";
import { ECHANGE_GAIN_MIN, filtresDurs, remplacer, remplacerMoinsCher, remplacerPar } from "@/lib/moteur";
import { kcalCible, partJournee } from "@/lib/nutrition";
import { planifier } from "@/lib/planifier";
import { profilServe, reserveAuxPetitsBudgets } from "@/lib/ordinaire";
import { bibliotheque, magasinParId, magasins } from "@/lib/requetes";
import { COEF_APPETIT, NB_JOURS, REPONSES_DEFAUT, type JourPlanifie, type Reponses } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Une demande de remplacement, telle qu'elle vit dans le localStorage.
 *  - `clics`  : le bouton « Changer », qui décale d'un cran dans les équivalents ;
 *  - `cible`  : l'échange « pour économiser », qui vise une recette précise.
 * L'ancien format (recipe_id → nombre) est simplement ignoré côté client.
 */
type Remplacement = { clics?: number; cible?: string };

/**
 * Génère le menu de la semaine. Aucune IA, aucune écriture : une lecture en mémoire
 * et quelques centaines de lignes de calcul. Ça prend quelques millisecondes —
 * l'attente visible de quatre secondes est ajoutée côté écran, volontairement.
 */
export async function POST(req: Request) {
  // L'accès se lit sur la session signée : c'est elle qui décide si le détail de la
  // liste de courses peut quitter le serveur.
  const cookie = (await cookies()).get(NOM_COOKIE)?.value;
  const acces = accesServeur(cookie);

  // Un corps illisible est une erreur de l'appelant, pas une panne du serveur.
  const corps = (await req.json().catch(() => null)) as {
    reponses?: Partial<Reponses>;
    semaine?: string;
    remplacements?: Record<string, Remplacement>;
    /** Mode « fin de mois » : le menu le moins cher possible, sans toucher aux réglages. */
    economie?: boolean;
    /**
     * Ce qu'on a déjà chez soi, en grammes par identifiant d'ingrédient : les restes
     * de la semaine passée et le vide-frigo déclaré, fusionnés côté navigateur.
     * Le serveur ne le stocke pas — tant qu'il n'y a pas de compte, le placard vit
     * dans le navigateur, comme le reste des réponses.
     */
    stock?: Record<string, number>;
  } | null;
  if (!corps || typeof corps !== "object") {
    return NextResponse.json({ erreur: "Requête illisible." }, { status: 400 });
  }

  const reponses: Reponses = { ...REPONSES_DEFAUT, ...corps.reponses };

  // L'appétit multiplie les portions : « petite faim » achète 15 % de moins et paie
  // 15 % de moins. Il s'applique ici, au moment où les portions deviennent des
  // quantités, et nulle part ailleurs — pour que le prix, les grammes et les
  // calories affichées racontent tous la même histoire.
  const coefAppetit = COEF_APPETIT[reponses.appetit] ?? 1;
  const semaine = corps.semaine ?? semaineCourante();
  const modeEconomie = corps.economie === true;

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

  // Les plats ordinaires sans aucun légume — pâtes au ketchup, spaghetti au beurre —
  // ne sortent que pour « petit budget » et pour le raccourci « étudiant ». Ils sont
  // les moins chers de la bibliothèque et ce sont ceux que la cible cuisine vraiment,
  // mais les servir à quelqu'un qui a répondu « manger mieux » serait lui donner
  // autre chose que ce qu'il a demandé.
  const serrePourLePrix = profilServe(reponses);

  const ajustees = toutes
    .filter((r) => !r.ingredients.some((i) => bannis.has(i.ingredient.slug)))
    .filter((r) => serrePourLePrix || !reserveAuxPetitsBudgets(r))
    .map((r) => ({ ...r, cout_portion: coutPortion(r, coef) }));

  // En mode fin de mois, la même planification rend aussi la semaine habituelle :
  // c'est la référence de l'écart annoncé (« 21 € de moins que ta semaine habituelle »).
  // On assainit le stock reçu : des valeurs négatives ou absurdes fausseraient les
  // quantités de toute la liste, et il vient du navigateur.
  const stock: Record<string, number> = {};
  for (const [id, g] of Object.entries(corps.stock ?? {}))
    if (typeof g === "number" && g > 0 && Number.isFinite(g)) stock[id] = Math.min(g, 50_000);

  const plan = planifier(ajustees, reponses, semaine, coef, {
    moinsCher: modeEconomie,
    stock,
    coefPortion: coefAppetit,
  });
  const { menu, recettes, alerte } = plan.resultat;

  // Les remplacements demandés, résolus **en chaîne** : après un échange, la carte à
  // l'écran porte l'identifiant du nouveau plat, et c'est lui qu'un second échange
  // désigne. Sans cette boucle, le deuxième geste sur un même plat ne ferait rien.
  const substitutions = new Map<string, RecetteAvecIngredients>();
  const utilisees = [...recettes.keys()];
  const demandes = corps.remplacements ?? {};
  for (const [idOrigine, depart] of recettes) {
    let courante = depart;
    const vus = new Set<string>([courante.id]);
    for (let garde = 0; garde < 10; garde++) {
      const dem = demandes[courante.id];
      if (!dem || typeof dem !== "object") break;
      // Une cible déjà servie ailleurs dans la semaine est refusée : sans ce contrôle,
      // deux « Changer » sur deux dîners pouvaient tomber sur le même plat.
      const suivante =
        typeof dem.cible === "string"
          ? utilisees.includes(dem.cible)
            ? null
            : remplacerPar(ajustees, reponses, courante, dem.cible)
          : typeof dem.clics === "number" && dem.clics > 0
            ? remplacer(ajustees, reponses, courante, utilisees, dem.clics - 1)
            : null;
      if (!suivante || vus.has(suivante.id)) break;
      vus.add(suivante.id);
      courante = suivante;
    }
    if (courante.id !== idOrigine) {
      substitutions.set(idOrigine, courante);
      // Le remplaçant est désormais dans la semaine : il ne peut plus en remplacer un autre.
      utilisees.push(courante.id);
    }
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
      kcal += rec.kcal_portion * coefAppetit;
      prot += rec.proteines_portion * coefAppetit;
      cout += rec.cout_portion * coefAppetit * reponses.foyer;
    }
    j.kcal = Math.round(kcal);
    j.proteines = Math.round(prot);
    j.cout = Math.round(cout * 100) / 100;
  }

  // La liste de courses est recalculée après les remplacements, sinon elle
  // décrirait un menu que la personne ne voit plus à l'écran.
  const listeDe = (essais: Map<string, RecetteAvecIngredients> = new Map()) => {
    const pourCourses: RepasPourCourses[] = [];
    for (const j of joursFinaux)
      for (const p of j.repas) {
        if (p.origine !== "cuisine") continue;
        const rec = essais.get(p.recipe_id) ?? finales.get(p.recipe_id);
        // L'appétit s'applique ici comme dans `planifier` : sans lui, un seul échange
        // faisait acheter 15 % de moins à une « grosse faim », et les économies
        // annoncées comparaient deux listes qui ne mesuraient pas la même chose.
        if (rec) pourCourses.push({ recette: rec, portions: p.portions * coefAppetit });
      }
    return construireListe(pourCourses, coef, stock);
  };
  const courses = substitutions.size ? listeDe() : plan.courses;

  // ---------------------------------------------------------------------------
  // « Échanger pour économiser »
  //
  // Le chiffre annoncé sous un plat n'est PAS l'écart de prix par portion : c'est la
  // vraie différence sur la liste de courses, celle qu'on paie en caisse, une fois
  // les paquets entiers arrondis et les ingrédients mutualisés. Un écart affiché qui
  // ne se réalise pas est pire que pas d'écart du tout — et un plat 60 centimes moins
  // cher à la portion peut très bien faire monter le panier s'il ajoute un ingrédient
  // qu'on n'achetait pas encore.
  //
  // Les propositions s'excluent mutuellement au fur et à mesure : sans ça, deux dîners
  // se verraient proposer la même poêlée de pois chiches, et « tout échanger » la
  // servirait deux fois dans la semaine.
  // ---------------------------------------------------------------------------
  const dispoEchange = filtresDurs(ajustees, reponses);
  const presents: string[] = [];
  const aExaminer: string[] = [];
  for (const j of joursFinaux)
    for (const p of j.repas) {
      if (!presents.includes(p.recipe_id)) presents.push(p.recipe_id);
      if (p.origine === "cuisine" && !aExaminer.includes(p.recipe_id)) aExaminer.push(p.recipe_id);
    }

  // Deux garde-fous que la version initiale n'avait pas, et qui répondent chacun
  // à un vrai défaut de produit.
  //
  // **La dérive calorique.** Le plafond de 25 % s'applique au plat remplacé, donc
  // il se compose : trois tours d'échanges successifs peuvent emmener la semaine
  // très bas sans qu'aucune étape n'ait l'air abusive. On borne donc la SEMAINE,
  // pas l'assiette : dès qu'elle descend sous 92 % de la cible calorique, plus
  // aucune proposition n'apparaît. La chaîne s'arrête d'elle-même.
  // La cible porte sur les repas planifiés et sur l'appétit, comme le plancher de
  // `planifier`. Comptée sur la journée entière, elle n'était jamais atteinte dès qu'on
  // ne prenait pas les trois repas — et aucune proposition n'apparaissait jamais.
  const cibleSemaine =
    kcalCible(reponses.objectif, reponses.appetit) * partJournee(reponses.repas) * NB_JOURS;
  let kcalCourante = joursFinaux.reduce((s, j) => s + j.kcal, 0);
  const planchersKcal = cibleSemaine * 0.92;

  // Combien de repas de la semaine chaque recette occupe : un dîner doublé nourrit
  // aussi le déjeuner du lendemain, l'échanger déplace donc deux fois ses calories.
  const occurrences = new Map<string, number>();
  for (const j of joursFinaux)
    for (const p of j.repas) occurrences.set(p.recipe_id, (occurrences.get(p.recipe_id) ?? 0) + 1);

  const exclus = [...presents];
  const propositions: Record<string, { recette_id: string; titre: string; slug: string; kcal_portion: number; cout_portion: number; economie: number }> = {};
  const toutesPropositions = new Map<string, RecetteAvecIngredients>();

  for (const id of aExaminer) {
    const actuelle = finales.get(id);
    if (!actuelle) continue;
    const candidate = remplacerMoinsCher(dispoEchange, reponses, actuelle, exclus);
    if (!candidate) continue;

    const gain = arrondi(courses.resteAAcheter - listeDe(new Map([[id, candidate]])).resteAAcheter);
    if (gain < ECHANGE_GAIN_MIN) continue;

    const parts = occurrences.get(id) ?? 1;
    const apres = kcalCourante + (candidate.kcal_portion - actuelle.kcal_portion) * parts;
    if (apres < planchersKcal) continue;
    kcalCourante = apres;

    exclus.push(candidate.id);
    toutesPropositions.set(id, candidate);
    propositions[id] = {
      recette_id: candidate.id,
      titre: candidate.titre,
      slug: candidate.slug,
      kcal_portion: candidate.kcal_portion,
      cout_portion: candidate.cout_portion,
      economie: gain,
    };
  }

  // **La densité.** Sans plafond, plus de la moitié des plats portaient une ligne
  // « tu paies trop cher ». C'est vrai, et c'est contre-productif : un écran où la
  // majorité des cartes se dédisent démolit le menu qu'on vient de promettre. On ne
  // garde donc que les trois plus gros gains — ceux qui valent le geste — et le
  // total annoncé ne porte que sur eux, pour que « tout échanger » fasse exactement
  // ce que l'écran montre. Les suivants réapparaîtront au tour d'après.
  const MAX_PROPOSITIONS = 3;
  const retenues = Object.entries(propositions)
    .sort((a, b) => b[1].economie - a[1].economie)
    .slice(0, MAX_PROPOSITIONS);

  for (const id of Object.keys(propositions))
    if (!retenues.some(([garde]) => garde === id)) {
      delete propositions[id];
      toutesPropositions.delete(id);
    }

  // Le total économisable si l'on accepte tout. Il se calcule en appliquant les
  // échanges **ensemble**, jamais en additionnant les gains individuels : deux plats
  // remplacés peuvent partager un ingrédient, et la somme serait alors fausse.
  const listeToutEchange = toutesPropositions.size ? listeDe(toutesPropositions) : null;
  const echanges = {
    propositions,
    nb: Object.keys(propositions).length,
    total_apres: listeToutEchange?.resteAAcheter ?? courses.resteAAcheter,
    gain_total: arrondi(courses.resteAAcheter - (listeToutEchange?.resteAAcheter ?? courses.resteAAcheter)),
  };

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

  // Le mode fin de mois se raconte avec des chiffres calculés, pas avec des adjectifs :
  // ce qu'on gagne (l'écart avec la semaine habituelle) et ce qu'on perd (des familles
  // de protéines, des dîners de viande ou de poisson). Une personne qui découvre le
  // second point toute seule dans son assiette se sent flouée.
  const economie =
    modeEconomie && plan.habituel
      ? {
          actif: true as const,
          habituel: plan.habituel.courses.resteAAcheter,
          ecart: arrondi(plan.habituel.courses.resteAAcheter - courses.resteAAcheter),
          habituelle: profilAssiette(
            plan.habituel.resultat.menu.jours,
            plan.habituel.resultat.recettes
          ),
          actuelle: profilAssiette(joursFinaux, finales),
        }
      : { actif: false as const };

  const reponse = NextResponse.json({
    comparaison,
    echanges,
    economie,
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
          // Le prix affiché sur un plat suit la portion réellement servie : à grosse
          // faim on met 15 % de plus dans l'assiette, et ça se paie.
          cout_portion: Math.round(r.cout_portion * coefAppetit * 100) / 100,
          image_url: r.image_url,
        },
      ])
    ),
    // **La liste de courses détaillée ne quitte pas le serveur pour un visiteur
    // verrouillé.** Elle partait entièrement — vingt-cinq lignes avec quantités,
    // rayons et prix — alors que c'est la fonction que l'abonnement vend. Le mur
    // n'était donc pas un mur : il suffisait de lire la réponse de l'API.
    //
    // On garde le total, le nombre d'articles et l'économie de placard : ce sont les
    // chiffres affichés sur l'écran de déverrouillage, et c'est précisément ce qui
    // donne envie de payer. On retire le détail, qui est ce qu'on paie.
    courses: acces.debloque
      ? courses
      : {
          total: courses.total,
          resteAAcheter: courses.resteAAcheter,
          nbArticles: courses.nbArticles,
          economiePlacard: courses.economiePlacard,
          lignes: [],
          besoins: {},
          prisAuStock: {},
        },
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

  // Le menu est l'écran qu'un abonné ouvre le plus : c'est ici que sa session se
  // prolonge, et pas seulement sur l'écran du compte qu'il ne revisite jamais.
  const renouvele = await renouveler(cookie);
  if (renouvele === "effacer") {
    const c = cookieEffacement();
    reponse.cookies.set(c.name, c.value, c.options);
  } else if (renouvele) {
    reponse.cookies.set(renouvele.name, renouvele.value, renouvele.options);
  }
  return reponse;
}

/** Les familles de protéines qu'on achète au rayon frais, celles qui font la note. */
const VIANDE_POISSON = new Set([
  "poulet",
  "dinde",
  "boeuf",
  "porc",
  "agneau",
  "poisson_blanc",
  "poisson_gras",
  "fruits_de_mer",
]);

/** De quoi sont faits les dîners de la semaine — mesuré, jamais supposé. */
function profilAssiette(
  jours: JourPlanifie[],
  recettes: Map<string, RecetteAvecIngredients>
): { familles: number; viande_poisson: number; legumineuses: number } {
  const familles = new Set<string>();
  let viande = 0;
  let legumineuses = 0;
  for (const j of jours)
    for (const p of j.repas) {
      if (p.creneau !== "diner") continue;
      const rec = recettes.get(p.recipe_id);
      if (!rec) continue;
      const f = rec.famille_proteine ?? "autre";
      familles.add(f);
      if (VIANDE_POISSON.has(f)) viande++;
      if (f === "legumineuse") legumineuses++;
    }
  return { familles: familles.size, viande_poisson: viande, legumineuses };
}

function arrondi(n: number) {
  return Math.round(n * 100) / 100;
}

/** Le lundi de la semaine en cours, au format ISO — la graine du tirage. */
function semaineCourante(): string {
  const d = new Date();
  const jour = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - jour);
  return d.toISOString().slice(0, 10);
}
