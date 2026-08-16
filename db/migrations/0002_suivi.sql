-- Le suivi du tunnel (PRD section 8).
--
-- Le seul chiffre qui compte est le revenu net pour 1000 vues, mais il ne se
-- lit que si on sait où les gens s'arrêtent. Quatre étapes, quatre nombres :
--   1. visiteurs pour 1000 vues            (vise > 5)
--   2. questionnaires terminés / visiteurs  (vise > 50 %)
--   3. mur atteint / questionnaires         (vise > 60 %)
--   4. payeurs / mur atteint                (vise > 3 %)
--
-- Une table maison plutôt qu'un outil externe : c'est une écriture par visiteur
-- et par étape, soit quelques milliers de lignes par jour au lancement, et
-- aucune dépendance, aucun consentement cookie à gérer, aucune donnée qui part
-- chez un tiers.

create type etape_tunnel as enum (
  'visite',        -- arrivée sur l'écran du magasin
  'magasin',       -- enseigne choisie
  'questionnaire', -- questionnaire terminé
  'menu',          -- menu affiché
  'mur',           -- écran de déverrouillage atteint
  'essai',         -- essai démarré
  'paiement'       -- abonnement encaissé
);

create table evenements (
  id         bigserial primary key,
  etape      etape_tunnel not null,
  -- Identifiant anonyme tiré côté navigateur. Aucune donnée personnelle : il ne
  -- sert qu'à ne pas compter la même personne deux fois dans une même étape.
  visiteur   text not null,
  -- Le lien tracké du clippeur (PRD section 7) : « un lien tracké par créateur,
  -- sans exception ». C'est lui qui permet de payer au bon RPM.
  source     text,
  magasin_id text,
  cree_le    timestamptz not null default now()
);

create index on evenements (etape, cree_le);
create index on evenements (source, etape);
-- Une personne ne compte qu'une fois par étape : c'est ce qui rend les quatre
-- ratios lisibles, et ça empêche un rechargement de page de gonfler le tunnel.
create unique index on evenements (visiteur, etape);

/**
 * Le tunnel du jour, prêt à lire. Une seule requête à retenir :
 *   select * from tunnel_du_jour;
 */
create view tunnel_du_jour as
select
  count(*) filter (where etape = 'visite')        as visites,
  count(*) filter (where etape = 'magasin')       as magasins_choisis,
  count(*) filter (where etape = 'questionnaire') as questionnaires,
  count(*) filter (where etape = 'menu')          as menus,
  count(*) filter (where etape = 'mur')           as murs_atteints,
  count(*) filter (where etape = 'essai')         as essais,
  count(*) filter (where etape = 'paiement')      as paiements
from evenements
where cree_le >= current_date;
