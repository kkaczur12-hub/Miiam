-- Les comptes : e-mail et mot de passe.
--
-- Jusqu'ici le produit ne demandait qu'un e-mail, et tout l'état vivait dans le
-- localStorage du navigateur : réponses, favoris, refus, placard, historique. Cela
-- marche pour une personne sur un téléphone, et cela perd tout au changement d'appareil
-- ou au nettoyage du navigateur — c'est-à-dire précisément le jour où quelqu'un revient.
--
-- Trois colonnes et une table suffisent. On ne stocke pas le mot de passe mais son
-- empreinte bcrypt, et jamais rien qui permette de le retrouver.

alter table users
  add column if not exists mot_de_passe_hash text,
  -- Le début de l'essai passe côté serveur. Dans le navigateur, il suffisait de vider
  -- le localStorage pour s'offrir un nouvel essai de trois jours, indéfiniment.
  add column if not exists essai_debut timestamptz,
  add column if not exists derniere_connexion timestamptz;

comment on column users.mot_de_passe_hash is
  'Empreinte bcrypt, coût 12. Jamais le mot de passe lui-même.';
comment on column users.essai_debut is
  'Début de l''essai de 3 jours, côté serveur : dans le navigateur, on le remettait à zéro en vidant le localStorage.';

-- Les tentatives de connexion échouées, pour ralentir le bourrinage.
--
-- On compte par e-mail plutôt que par adresse IP : une IP est partagée par tout un
-- réseau mobile, la bloquer punirait des inconnus. Après dix échecs en un quart
-- d'heure, on refuse — le temps que ça décourage un script, pas un humain distrait.
create table if not exists tentatives_connexion (
  id       bigserial primary key,
  email    text not null,
  quand    timestamptz not null default now()
);

create index if not exists tentatives_email_quand on tentatives_connexion (email, quand desc);

-- On garde le profil du questionnaire, pour qu'un compte retrouve ses réponses sur un
-- autre appareil. `profiles` existe depuis la première migration ; il lui manquait
-- seulement de quoi accueillir ce que le navigateur a appris au fil de l'usage.
alter table profiles
  add column if not exists appetit text,
  add column if not exists etudiant boolean not null default false,
  add column if not exists favoris text[] not null default '{}',
  add column if not exists plats_bannis text[] not null default '{}';

comment on table tentatives_connexion is
  'Échecs de connexion récents. Purgeable sans conséquence : sert seulement à limiter le débit.';
