-- MIAM — schéma initial
-- Postgres 16. Compatible Supabase : aucun type propriétaire, aucune extension exotique.
-- Rayons, matériel, régimes et types de repas sont des enums pour empêcher les fautes de frappe
-- côté scripts de génération (le pire bug possible ici : une recette invisible pour tous les filtres).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Référentiels
-- ---------------------------------------------------------------------------

-- Ordre de circulation d'un supermarché : la liste de courses est triée là-dessus.
create type rayon as enum (
  'fruits_legumes',
  'boucherie',
  'poissonnerie',
  'cremerie',
  'epicerie_salee',
  'epicerie_sucree',
  'surgeles',
  'boissons'
);

create type materiel as enum ('plaque', 'four', 'micro_ondes', 'air_fryer', 'mijoteuse');

create type regime as enum ('vegetarien', 'pescetarien', 'sans_gluten', 'sans_lactose');

create type allergene as enum (
  'gluten', 'lactose', 'oeuf', 'poisson', 'crustaces', 'mollusques',
  'arachide', 'fruits_a_coque', 'soja', 'sesame', 'moutarde', 'celeri', 'sulfites', 'lupin'
);

create type type_repas as enum ('petit_dejeuner', 'boite_froide', 'diner');

create type objectif as enum ('manger_mieux', 'perdre_gras', 'prendre_muscle', 'petit_budget');

create type ambiance as enum ('healthy', 'rapide', 'proteines', 'gourmand', 'famille', 'monde');

create type image_statut as enum ('attente', 'ok', 'echec');

-- Les enseignes. Les prix sont nationaux (cf. PRD 4.1) et modulés par un coefficient
-- par enseigne : c'est ce qui rend crédible « prévu pour Lidl » sans scraper personne.
create table magasins (
  id           text primary key,
  nom          text not null,
  couleur      text not null,
  couleur_texte text not null default '#ffffff',
  coef_prix    numeric(4,3) not null default 1.000,
  ordre        smallint not null
);

-- ---------------------------------------------------------------------------
-- Ingrédients (source : table CIQUAL de l'ANSES + prix saisis à la main)
-- ---------------------------------------------------------------------------

create table ingredients (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique,
  nom             text not null,
  nom_pluriel     text not null,
  emoji           text not null default '🥄',
  rayon           rayon not null,

  -- Format d'achat réel : on n'écrit jamais « 3 œufs et demi » sur la liste.
  unite_achat     text not null,              -- 'g', 'piece', 'ml'
  pas_achat_g     numeric(10,2) not null,     -- taille du conditionnement, en g (ou ml)
  poids_piece_g   numeric(10,2),              -- si unite_achat = 'piece'

  prix_kg         numeric(10,2) not null,     -- € / kg (ou € / L), prix moyen France

  ciqual_code     text,
  kcal_100g       numeric(8,2) not null,
  proteines_100g  numeric(8,2) not null,
  glucides_100g   numeric(8,2) not null,
  lipides_100g    numeric(8,2) not null,

  allergenes      allergene[] not null default '{}',
  regimes_exclus  regime[] not null default '{}',  -- régimes que cet ingrédient rend impossible
  -- Protéine principale pour la règle de variété (jamais deux fois de suite le même animal).
  famille_proteine text,                           -- 'poulet','boeuf','porc','poisson','oeuf','legumineuse',...
  placard         boolean not null default false,  -- huile, sel, poivre : on ne compte pas dans « reste à acheter »

  cree_le         timestamptz not null default now()
);

create index on ingredients (rayon);
create index on ingredients (famille_proteine);

-- ---------------------------------------------------------------------------
-- Recettes
-- ---------------------------------------------------------------------------

create table recipes (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique,
  titre              text not null,
  type_repas         type_repas not null,

  temps_prep_min     smallint not null,
  temps_cuisson_min  smallint not null,
  portions_base      smallint not null default 2,

  materiel           materiel[] not null,
  tags               ambiance[] not null default '{}',
  regime             regime[] not null default '{}',   -- régimes COMPATIBLES avec la recette
  allergenes         allergene[] not null default '{}',
  famille_proteine   text,

  -- Calculés en code depuis recipe_ingredients × CIQUAL. Jamais depuis le modèle.
  kcal_portion       numeric(8,2) not null default 0,
  proteines_portion  numeric(8,2) not null default 0,
  glucides_portion   numeric(8,2) not null default 0,
  lipides_portion    numeric(8,2) not null default 0,
  cout_portion       numeric(8,2) not null default 0,

  image_url          text,
  image_statut       image_statut not null default 'attente',
  image_erreur       text,

  etapes             jsonb not null default '[]'::jsonb,
  astuce             text,

  cree_le            timestamptz not null default now()
);

create index on recipes (type_repas);
create index on recipes (famille_proteine);
create index on recipes (image_statut);
create index on recipes using gin (materiel);
create index on recipes using gin (regime);
create index on recipes using gin (allergenes);
create index on recipes using gin (tags);

create table recipe_ingredients (
  recipe_id     uuid not null references recipes(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id) on delete restrict,
  quantite_g    numeric(10,2) not null,
  mention_libre text,
  primary key (recipe_id, ingredient_id)
);

create index on recipe_ingredients (ingredient_id);

-- ---------------------------------------------------------------------------
-- Utilisateurs, profils, menus
-- Avant paiement il n'y a pas de compte : le menu vit dans le navigateur.
-- Ces tables ne se remplissent qu'au moment du paiement (l'e-mail vient de Stripe).
-- ---------------------------------------------------------------------------

create table users (
  id                 uuid primary key default gen_random_uuid(),
  email              text unique,
  stripe_customer_id text unique,
  abonnement         text,                   -- 'annuel' | 'mensuel' | 'vie' | null
  abonnement_actif   boolean not null default false,
  cree_le            timestamptz not null default now()
);

create table profiles (
  user_id        uuid primary key references users(id) on delete cascade,
  magasin_id     text references magasins(id),
  repas          type_repas[] not null default '{petit_dejeuner,boite_froide,diner}',
  foyer          smallint not null default 2,
  budget         numeric(8,2) not null default 60,
  equipement     materiel[] not null default '{plaque,four}',
  objectif       objectif not null default 'manger_mieux',
  regime         regime[] not null default '{}',
  allergies      allergene[] not null default '{}',
  ambiances      ambiance[] not null default '{}',
  ingredients_bannis uuid[] not null default '{}',
  kcal_cible     integer,
  proteines_cible integer,
  maj_le         timestamptz not null default now()
);

create table menus (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references users(id) on delete cascade,
  semaine      date not null,
  magasin_id   text references magasins(id),
  foyer        smallint not null default 2,
  -- 7 jours × { petit_dejeuner, dejeuner, diner } : recipe_id + portions + origine
  jours        jsonb not null,
  cout_total   numeric(10,2) not null,
  kcal_jour    integer,
  proteines_jour integer,
  cree_le      timestamptz not null default now()
);

create index on menus (user_id, semaine);

create table shopping_lists (
  menu_id  uuid primary key references menus(id) on delete cascade,
  lignes   jsonb not null,   -- [{ingredient_id, nom, emoji, rayon, quantite_g, quantite_affichee, prix, recettes[], coche}]
  total    numeric(10,2) not null,
  maj_le   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Suivi de génération (PRD 4.4) : un batch relançable a besoin d'un journal.
-- ---------------------------------------------------------------------------

create table generation_log (
  id       bigserial primary key,
  etape    text not null,          -- 'recettes' | 'images' | 'macros'
  cible    text,                   -- slug de recette, nom de lot
  statut   text not null,          -- 'ok' | 'echec'
  message  text,
  cree_le  timestamptz not null default now()
);
