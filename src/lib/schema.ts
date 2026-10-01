import { sql } from "./db";

/**
 * Les ajouts de schéma dont le code a besoin, appliqués par l'application elle-même.
 *
 * Le webhook Stripe écrit `abonnement_statut`, que la migration 0005 crée. Déployé
 * avant que quelqu'un ait lancé `npm run migrate` sur la production, il aurait
 * répondu 500 à chaque paiement — et Stripe finit par abandonner un webhook qui
 * échoue : des clients débités, des comptes restés verrouillés. On ne fait pas
 * dépendre l'encaissement d'une commande qu'un humain doit penser à taper.
 *
 * Tout est idempotent (`if not exists`) et rejoue exactement la migration 0005, qui
 * reste la référence : `npm run migrate` passe ensuite dessus sans rien changer. Une
 * instance ne le fait qu'une fois ; un échec est journalisé et retenté au prochain appel,
 * jamais remonté à l'utilisateur.
 *
 * Une instruction par appel : le pooler de transaction de Supabase les accepte une à une.
 */
const INSTRUCTIONS = [
  "alter table users add column if not exists abonnement_statut text",
  `create table if not exists concours_participants (
     user_id uuid not null references users(id) on delete cascade,
     concours text not null,
     inscrit_le timestamptz not null default now(),
     reglement_accepte_le timestamptz not null default now(),
     instagram text,
     primary key (user_id, concours)
   )`,
  `create table if not exists concours_tirages (
     id bigserial primary key,
     concours text not null,
     tire_le timestamptz not null default now(),
     graine text not null,
     tickets_total integer not null,
     participants jsonb not null,
     gagnants jsonb not null
   )`,
];

let pret: Promise<void> | null = null;

export function schemaPret(): Promise<void> {
  pret ??= (async () => {
    for (const q of INSTRUCTIONS) {
      try {
        await sql(q);
      } catch (e) {
        // Deux instances qui créent la même table au même instant : la seconde
        // échoue sur une contrainte de catalogue, et la table existe bien. Pour toute
        // autre erreur, on retentera au prochain appel.
        const code = (e as { code?: string }).code;
        if (code !== "23505" && code !== "42P07") {
          console.error("[miiam] schéma, ajout impossible :", (e as Error).message);
          pret = null;
          return;
        }
      }
    }
  })();
  return pret;
}
