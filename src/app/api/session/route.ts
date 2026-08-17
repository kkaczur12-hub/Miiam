import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { stripe } from "@/lib/stripe";

export const dynamic = "force-dynamic";

/**
 * Vérifie une session Stripe Checkout au retour du paiement, et ouvre l'accès.
 *
 * Sans cette route, le chemin réel était cassé : Stripe redirige vers
 * `/menu?paiement=ok&session=…`, mais rien ne posait le cookie d'accès. La
 * personne payait et restait devant le mur. Le webhook, lui, arrive quelques
 * secondes plus tard et n'a aucun moyen de toucher CE navigateur.
 *
 * On ne fait jamais confiance au seul paramètre d'URL : c'est Stripe qu'on
 * interroge sur l'identifiant de session, et on n'ouvre l'accès que si la session
 * est réellement payée ou en essai.
 */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ ouvert: false }, { status: 400 });

  const client = stripe();
  if (!client) return NextResponse.json({ ouvert: false }, { status: 503 });

  try {
    const session = await client.checkout.sessions.retrieve(id, {
      expand: ["subscription"],
    });

    const abo = session.subscription;
    const statutAbo = abo && typeof abo !== "string" ? abo.status : null;

    const ouvert =
      session.payment_status === "paid" ||
      statutAbo === "active" ||
      statutAbo === "trialing";

    if (!ouvert) return NextResponse.json({ ouvert: false });

    const email = session.customer_details?.email ?? session.customer_email ?? null;
    const clientId =
      typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;

    // Le webhook fait foi sur la durée, mais il peut arriver après ce retour :
    // on écrit ici aussi pour que le compte existe dès la première seconde.
    //
    // **L'identifiant de compte passe avant l'e-mail.** Stripe laisse le client modifier
    // son adresse sur la page de paiement ; s'y fier faisait débiter quelqu'un et laisser
    // son compte verrouillé, parce que l'abonnement atterrissait sur une autre ligne.
    // `client_reference_id` est posé par nous et le client ne peut pas y toucher.
    const compteId = session.client_reference_id ?? session.metadata?.compte_id ?? null;

    if (compteId) {
      await sql(
        `update users
         set stripe_customer_id = coalesce($2, stripe_customer_id),
             abonnement_actif = true,
             -- C'est ici que l'essai commence, pas à l'inscription : la carte vient
             -- d'être enregistrée. Le coalesce protège un essai déjà entamé.
             essai_debut = coalesce(essai_debut, now())
         where id = $1`,
        [compteId, clientId]
      );
    } else if (email) {
      // Pas de compte : quelqu'un a payé sans en créer un. On rattache par l'e-mail,
      // comme avant, plutôt que de perdre le paiement.
      await sql(
        `insert into users (email, stripe_customer_id, abonnement_actif, essai_debut)
         values ($1, $2, true, now())
         on conflict (email) do update set
           stripe_customer_id = coalesce(excluded.stripe_customer_id, users.stripe_customer_id),
           abonnement_actif = true,
           essai_debut = coalesce(users.essai_debut, excluded.essai_debut)`,
        [email, clientId]
      );
    }

    const reponse = NextResponse.json({
      ouvert: true,
      email,
      formule: session.mode === "payment" ? "vie" : null,
    });

    // Le cookie que lit le rendu serveur pour envoyer les étapes et les
    // ingrédients. `httpOnly` est volontairement absent : l'interface le lit
    // aussi. Il ne protège rien de sensible, il ouvre du contenu payant.
    reponse.cookies.set("miam_abonne", "1", {
      path: "/",
      maxAge: 31_536_000,
      sameSite: "lax",
    });

    return reponse;
  } catch (e) {
    console.error("[miiam] vérification de session :", (e as Error).message);
    return NextResponse.json({ ouvert: false }, { status: 502 });
  }
}
