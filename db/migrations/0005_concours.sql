-- Le statut exact de l'abonnement, et le concours Instagram.
--
-- `abonnement_actif` est un booléen : il dit « a accès », et ne distingue pas une
-- personne en essai de trois jours (carte enregistrée, rien débité) d'une personne qui
-- a payé. Le concours a besoin de cette différence — un ticket se gagne en payant, pas
-- en ouvrant un essai — et le reste du code aussi, pour savoir si l'essai a déjà été
-- consommé. On garde donc le statut tel que Stripe le donne.

alter table users
  add column if not exists abonnement_statut text;

comment on column users.abonnement_statut is
  'Statut Stripe : trialing, active, past_due, canceled… ou « paye » pour l''accès à vie.';

-- Les lignes existantes. L'accès à vie est payé par définition ; pour les abonnements,
-- le statut exact sera relu chez Stripe au premier besoin (`concours-serveur.ts`) —
-- on ne le devine pas ici.
update users set abonnement_statut = 'paye'
 where abonnement = 'vie' and abonnement_actif and abonnement_statut is null;

-- ---------------------------------------------------------------------------
-- Le concours
-- ---------------------------------------------------------------------------
--
-- Une ligne par personne inscrite. Le nombre de tickets n'est PAS stocké : il se
-- calcule au moment du tirage depuis l'abonnement réellement payé à cet instant
-- (mensuel 1, annuel 5). Le stocker à l'inscription aurait compté cinq tickets à
-- quelqu'un qui résilie le lendemain.
create table if not exists concours_participants (
  user_id               uuid not null references users(id) on delete cascade,
  concours              text not null,
  inscrit_le            timestamptz not null default now(),
  -- La case « j'ai 18 ans et j'accepte le règlement », horodatée : c'est la preuve du
  -- consentement en cas de contestation.
  reglement_accepte_le  timestamptz not null default now(),
  -- Facultatif : sert seulement à annoncer le gagnant sur Instagram.
  instagram             text,
  primary key (user_id, concours)
);

-- Le procès-verbal du tirage. On garde la graine et la liste exacte des participants
-- avec leurs tickets : n'importe qui peut ainsi refaire le calcul et retomber sur le
-- même gagnant. Un tirage qu'on ne peut pas rejouer est un tirage qu'on ne peut pas
-- défendre.
create table if not exists concours_tirages (
  id              bigserial primary key,
  concours        text not null,
  tire_le         timestamptz not null default now(),
  graine          text not null,
  tickets_total   integer not null,
  participants    jsonb not null,
  gagnants        jsonb not null
);
