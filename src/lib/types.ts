// Types partagés — miroir exact des enums SQL de db/migrations/0001_init.sql.
// Si tu ajoutes une valeur ici, ajoute-la aussi en base, et l'inverse.

/**
 * La semaine planifiée s'arrête le vendredi.
 *
 * Deux raisons, et la première est financière : cinq jours au lieu de sept, c'est
 * près de 30 % de courses en moins, et c'est ce qui fait entrer un foyer d'une
 * personne dans un budget crédible. La seconde est vraie : le week-end, personne
 * ne suit un planning. On ne planifie donc pas ce qu'on sait ne pas être suivi.
 */
export const NB_JOURS = 5;
export const NB_ETAPES = 7;

export const NOMS_JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"] as const;

export type Rayon =
  | "fruits_legumes"
  | "boucherie"
  | "poissonnerie"
  | "cremerie"
  | "epicerie_salee"
  | "epicerie_sucree"
  | "surgeles"
  | "boissons";

/** Ordre de circulation d'un supermarché. La liste de courses suit cet ordre, pas un autre. */
export const ORDRE_RAYONS: Rayon[] = [
  "fruits_legumes",
  "boucherie",
  "poissonnerie",
  "cremerie",
  "epicerie_salee",
  "epicerie_sucree",
  "surgeles",
  "boissons",
];

export const LIBELLE_RAYON: Record<Rayon, string> = {
  fruits_legumes: "Fruits et légumes",
  boucherie: "Boucherie",
  poissonnerie: "Poissonnerie",
  cremerie: "Crèmerie",
  epicerie_salee: "Épicerie salée",
  epicerie_sucree: "Épicerie sucrée",
  surgeles: "Surgelés",
  boissons: "Boissons",
};

export type Materiel = "plaque" | "four" | "micro_ondes" | "air_fryer" | "mijoteuse";

export const LIBELLE_MATERIEL: Record<Materiel, string> = {
  plaque: "Plaque",
  four: "Four",
  micro_ondes: "Micro-ondes",
  air_fryer: "Air fryer",
  mijoteuse: "Mijoteuse",
};

export type Regime = "vegetarien" | "pescetarien" | "sans_gluten" | "sans_lactose";

export const LIBELLE_REGIME: Record<Regime, string> = {
  vegetarien: "Végétarien",
  pescetarien: "Pescétarien",
  sans_gluten: "Sans gluten",
  sans_lactose: "Sans lactose",
};

export type Allergene =
  | "gluten"
  | "lactose"
  | "oeuf"
  | "poisson"
  | "crustaces"
  | "mollusques"
  | "arachide"
  | "fruits_a_coque"
  | "soja"
  | "sesame"
  | "moutarde"
  | "celeri"
  | "sulfites"
  | "lupin";

export const LIBELLE_ALLERGENE: Record<Allergene, string> = {
  gluten: "Gluten",
  lactose: "Lactose",
  oeuf: "Œuf",
  poisson: "Poisson",
  crustaces: "Crustacés",
  mollusques: "Mollusques",
  arachide: "Arachide",
  fruits_a_coque: "Fruits à coque",
  soja: "Soja",
  sesame: "Sésame",
  moutarde: "Moutarde",
  celeri: "Céleri",
  sulfites: "Sulfites",
  lupin: "Lupin",
};

export type TypeRepas = "petit_dejeuner" | "boite_froide" | "diner";

/** Les trois créneaux affichés à l'utilisateur — distincts du type de recette. */
export type Creneau = "petit_dejeuner" | "dejeuner" | "diner";

/**
 * Le créneau où l'on sert un type de recette.
 *
 * `boite_froide` est un nom de production, pas un mot d'utilisateur : personne ne mange
 * une « boîte froide », on déjeune. La correspondance vit ici plutôt que recopiée dans
 * chaque écran, parce qu'une traduction dupliquée finit par diverger.
 */
export const CRENEAU_DU_TYPE: Record<TypeRepas, Creneau> = {
  petit_dejeuner: "petit_dejeuner",
  boite_froide: "dejeuner",
  diner: "diner",
};

/** Abrégé, pour les étiquettes qui n'ont pas la place du libellé complet. */
export const ABREGE_CRENEAU: Record<Creneau, string> = {
  petit_dejeuner: "PETIT-DÉJ",
  dejeuner: "DÉJEUNER",
  diner: "DÎNER",
};

export const LIBELLE_CRENEAU: Record<Creneau, string> = {
  petit_dejeuner: "Petit-déjeuner",
  dejeuner: "Déjeuner",
  diner: "Dîner",
};

/**
 * L'appétit. Trois boutons, aucun clavier — le PRD interdit de taper quoi que ce soit,
 * pas de choisir. Il remplace avantageusement les questions de poids et de taille que
 * la cible n'aurait de toute façon pas remplies : « grosse faim » dit la même chose
 * qu'un formulaire de trois champs, et se répond en une seconde.
 */
export type Appetit = "petite" | "normale" | "grosse";

export const LIBELLE_APPETIT: Record<Appetit, string> = {
  petite: "Petite faim",
  normale: "Normale",
  grosse: "Grosse faim",
};

/** Le facteur appliqué aux calories visées et aux quantités achetées. */
export const COEF_APPETIT: Record<Appetit, number> = {
  petite: 0.85,
  normale: 1,
  grosse: 1.15,
};

export type Objectif = "manger_mieux" | "perdre_gras" | "prendre_muscle" | "petit_budget";

export const LIBELLE_OBJECTIF: Record<Objectif, string> = {
  manger_mieux: "Manger mieux",
  perdre_gras: "Perdre du gras",
  prendre_muscle: "Prendre du muscle",
  petit_budget: "Petit budget",
};

export type Ambiance = "healthy" | "rapide" | "proteines" | "gourmand" | "famille" | "monde";

export const LIBELLE_AMBIANCE: Record<Ambiance, string> = {
  healthy: "Healthy",
  rapide: "Rapide",
  proteines: "Riche en protéines",
  gourmand: "Gourmand",
  famille: "En famille",
  monde: "Saveurs du monde",
};

export type FamilleProteine =
  | "poulet"
  | "dinde"
  | "boeuf"
  | "porc"
  | "agneau"
  | "poisson_blanc"
  | "poisson_gras"
  | "fruits_de_mer"
  | "oeuf"
  | "legumineuse"
  | "fromage"
  | "tofu"
  /**
   * Trois familles ajoutées après mesure, et c'est le correctif qui débloque
   * réellement les profils végétariens.
   *
   * Le moteur interdit deux fois la même famille d'affilée et deux par semaine au
   * maximum. Or l'énumération n'offrait que quatre familles sans viande ni poisson —
   * `oeuf`, `legumineuse`, `fromage`, `tofu` — ce qui plafonne mécaniquement une
   * semaine végétarienne à huit dîners possibles, quel que soit le nombre de recettes
   * en base. Ajouter des recettes ne pouvait donc pas résoudre le problème ; ajouter
   * des familles, oui.
   *
   * Au passage, les fromages à pâte dure, les laitages, les céréales et les graines
   * n'avaient aucune famille du tout : parmesan, comté, emmental, skyr, quinoa,
   * amandes tombaient tous dans le même panier indifférencié.
   */
  | "laitier"
  | "cereale"
  | "graines";

export interface Magasin {
  id: string;
  nom: string;
  couleur: string;
  couleur_texte: string;
  coef_prix: number;
  ordre: number;
}

export interface Ingredient {
  id: string;
  slug: string;
  nom: string;
  nom_pluriel: string;
  emoji: string;
  rayon: Rayon;
  unite_achat: "g" | "piece" | "ml";
  pas_achat_g: number;
  poids_piece_g: number | null;
  prix_kg: number;
  ciqual_code: string | null;
  kcal_100g: number;
  proteines_100g: number;
  glucides_100g: number;
  lipides_100g: number;
  allergenes: Allergene[];
  regimes_exclus: Regime[];
  famille_proteine: FamilleProteine | null;
  placard: boolean;
}

export interface Etape {
  n: number;
  texte: string;
}

export interface Recipe {
  id: string;
  slug: string;
  titre: string;
  type_repas: TypeRepas;
  temps_prep_min: number;
  temps_cuisson_min: number;
  portions_base: number;
  materiel: Materiel[];
  tags: Ambiance[];
  regime: Regime[];
  allergenes: Allergene[];
  famille_proteine: FamilleProteine | null;
  kcal_portion: number;
  proteines_portion: number;
  glucides_portion: number;
  lipides_portion: number;
  cout_portion: number;
  image_url: string | null;
  etapes: Etape[];
  astuce: string | null;
  /**
   * Plat du registre ordinaire et très bon marché — pâtes au steak haché,
   * jambon-purée. Combiné à l'absence de légume, réserve la recette aux profils
   * « petit budget » et « étudiant ». Voir `src/lib/ordinaire.ts`.
   */
  ordinaire: boolean;
}

export interface RecipeIngredient {
  ingredient: Ingredient;
  quantite_g: number;
  mention_libre: string | null;
}

/** Ce que le questionnaire produit. Vit dans le localStorage tant qu'il n'y a pas de compte. */
export interface Reponses {
  magasin: string;
  repas: Creneau[];
  foyer: number;
  budget: number;
  equipement: Materiel[];
  objectif: Objectif;
  regime: Regime[];
  allergies: Allergene[];
  ambiances: Ambiance[];
  ingredients_bannis: string[];
  appetit: Appetit;
  /** Plats écartés définitivement, par identifiant de recette. */
  plats_bannis: string[];
  /** Slugs mis en favori : ils reviennent plus souvent. */
  favoris: string[];
  /**
   * Le raccourci « je suis étudiant ».
   *
   * Ce n'est pas une huitième question — le PRD en plafonne le tunnel à sept, et
   * une question de plus coûterait plus d'abandons qu'elle ne rapporte. C'est une
   * puce sur l'écran du budget qui règle d'un geste les trois réponses qu'un
   * étudiant donnerait de toute façon : le budget au plancher, une plaque et un
   * micro-ondes pour tout matériel, et le prix comme objectif.
   *
   * Il sert aussi de clé au moteur : les plats ordinaires sans légume — pâtes au
   * steak haché, jambon-purée — ne sont proposés qu'ici et au profil « petit
   * budget ». Ailleurs, ils feraient passer le produit pour négligent.
   */
  etudiant: boolean;
}

export const REPONSES_DEFAUT: Reponses = {
  magasin: "",
  repas: ["petit_dejeuner", "dejeuner", "diner"],
  foyer: 2,
  budget: 60,
  equipement: ["plaque", "four"],
  objectif: "manger_mieux",
  regime: [],
  allergies: [],
  ambiances: [],
  ingredients_bannis: [],
  appetit: "normale",
  plats_bannis: [],
  favoris: [],
  etudiant: false,
};

/** Un repas placé dans la semaine. `origine` explique d'où il vient (reste de la veille ou non). */
export interface RepasPlanifie {
  recipe_id: string;
  creneau: Creneau;
  portions: number;
  origine: "cuisine" | "reste";
}

export interface JourPlanifie {
  jour: number; // 0 = lundi
  repas: RepasPlanifie[];
  kcal: number;
  proteines: number;
  cout: number;
}

export interface Menu {
  jours: JourPlanifie[];
  cout_total: number;
  nb_recettes: number;
  nb_sessions_cuisine: number;
  magasin: string;
  nb_articles: number;
  /** Minutes réellement passées aux fourneaux sur la semaine. */
  temps_cuisine_min?: number;
  /** Minutes de cuisine évitées grâce aux restes du dîner de la veille. */
  temps_economise_min?: number;
}

export interface LigneCourses {
  ingredient_id: string;
  nom: string;
  emoji: string;
  rayon: Rayon;
  quantite_g: number;
  quantite_affichee: string;
  prix: number;
  recettes: string[];
  placard: boolean;
  coche: boolean;
  /** Entièrement couvert par ce qu'on a déjà : rien à acheter. */
  dejaPossede?: boolean;
  /** Grammes pris dans le placard ou déclarés au vide-frigo. */
  prisAuPlacard?: number;
}

/** Les identifiants d'enseigne ne sont pas des noms : « superu » s'affichait « Superu ». */
export const NOM_MAGASIN: Record<string, string> = {
  lidl: "Lidl",
  carrefour: "Carrefour",
  leclerc: "E.Leclerc",
  auchan: "Auchan",
  intermarche: "Intermarché",
  aldi: "Aldi",
  superu: "Super U",
  grandfrais: "Grand Frais",
  franprix: "Franprix",
};
