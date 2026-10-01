import { one, sql } from "./db";
import { schemaPret } from "./schema";
import { stripe } from "./stripe";
import { CONCOURS, ticketsPour } from "./concours";

/**
 * Le concours, côté serveur : qui participe, avec combien de tickets.
 */

export interface LigneAbonnement {
  id: string;
  email: string;
  stripe_customer_id: string | null;
  abonnement: string | null;
  abonnement_actif: boolean;
  abonnement_statut: string | null;
}

const CHAMPS =
  "id, email, stripe_customer_id, abonnement, abonnement_actif, abonnement_statut";

/**
 * Relit chez Stripe la formule et le statut d'un abonné, quand la base ne les connaît
 * pas.
 *
 * Avant la migration 0005, le statut n'était pas stocké, et un nouvel abonné restait
 * sans formule tant que Stripe n'envoyait pas de `customer.subscription.updated`. Sans
 * cette relecture, ces personnes — qui ont payé — verraient « 0 ticket ». On ne
 * demande à Stripe que dans ce cas précis, et on écrit la réponse pour ne plus jamais
 * redemander.
 */
export async function completerDepuisStripe(
  l: LigneAbonnement,
  { force = false }: { force?: boolean } = {}
): Promise<LigneAbonnement> {
  if (l.abonnement === "vie") return l;
  // `force` : le tirage relit **toujours** Stripe, même quand la base croit savoir. Un
  // webhook perdu laisserait sinon « active » quelqu'un qui a annulé son essai ou dont
  // la carte a été refusée — et ses tickets payants compteraient sans avoir été payés.
  if (!force && l.abonnement && l.abonnement_statut) return l;
  if (!l.stripe_customer_id) return l;
  const client = stripe();
  if (!client) return l;

  try {
    const { data } = await client.subscriptions.list({
      customer: l.stripe_customer_id,
      status: "all",
      limit: 5,
    });
    // L'abonnement le plus récent fait foi.
    const abo = data.sort((a, b) => b.created - a.created)[0];
    if (!abo) return l;
    const interval = abo.items?.data?.[0]?.price?.recurring?.interval;
    const formule = interval === "year" ? "annuel" : interval === "month" ? "mensuel" : l.abonnement;
    const actif = abo.status === "active" || abo.status === "trialing";
    await sql(
      `update users set abonnement = coalesce($2, abonnement), abonnement_statut = $3, abonnement_actif = $4
        where id = $1 and abonnement is distinct from 'vie'`,
      [l.id, formule, abo.status, actif]
    );
    return { ...l, abonnement: formule, abonnement_statut: abo.status, abonnement_actif: actif };
  } catch (e) {
    console.error("[miiam] concours, relecture Stripe :", (e as Error).message);
    return l;
  }
}

export interface EtatParticipation {
  participe: boolean;
  instagram: string | null;
  tickets: number;
  formule: string | null;
  statut: string | null;
}

export async function etatParticipation(userId: string): Promise<EtatParticipation | null> {
  await schemaPret();
  const brute = await one<LigneAbonnement>(`select ${CHAMPS} from users where id = $1`, [userId]);
  if (!brute) return null;
  const l = await completerDepuisStripe(brute);
  const p = await one<{ instagram: string | null }>(
    "select instagram from concours_participants where user_id = $1 and concours = $2",
    [userId, CONCOURS.id]
  );
  return {
    participe: Boolean(p),
    instagram: p?.instagram ?? null,
    tickets: ticketsPour(l),
    formule: l.abonnement,
    statut: l.abonnement_statut,
  };
}

/** Un pseudo Instagram propre, ou rien : on ne stocke pas n'importe quelle chaîne. */
export function nettoyerInstagram(brut: unknown): string | null {
  if (typeof brut !== "string") return null;
  const v = brut.trim().replace(/^@+/, "").toLowerCase();
  if (!v) return null;
  return /^[a-z0-9._]{1,30}$/.test(v) ? v : null;
}

export async function inscrireAuConcours(userId: string, instagram: string | null) {
  await schemaPret();
  await sql(
    `insert into concours_participants (user_id, concours, instagram)
     values ($1, $2, $3)
     on conflict (user_id, concours) do update set
       instagram = coalesce(excluded.instagram, concours_participants.instagram)`,
    [userId, CONCOURS.id, instagram]
  );
}

export async function quitterLeConcours(userId: string) {
  await sql("delete from concours_participants where user_id = $1 and concours = $2", [
    userId,
    CONCOURS.id,
  ]);
}

/** Les participants avec leurs lignes d'abonnement, pour le tirage. */
export async function participants(): Promise<(LigneAbonnement & { instagram: string | null; inscrit_le: string })[]> {
  await schemaPret();
  return sql(
    `select u.id, u.email, u.stripe_customer_id, u.abonnement, u.abonnement_actif,
            u.abonnement_statut, p.instagram, p.inscrit_le
       from concours_participants p
       join users u on u.id = p.user_id
      where p.concours = $1
      order by u.id`,
    [CONCOURS.id]
  );
}
