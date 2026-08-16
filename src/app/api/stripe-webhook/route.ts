import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { sql } from "@/lib/db";
import { stripe } from "@/lib/stripe";

export const dynamic = "force-dynamic";

/**
 * Le webhook Stripe — la seule source de vérité sur qui a payé.
 *
 * L'écran de succès ne prouve rien : quelqu'un peut fermer l'onglet avant, ou
 * ouvrir l'URL de succès à la main. C'est Stripe qui dit, ici, ce qui a été
 * encaissé. C'est aussi ici qu'on récupère l'e-mail — le produit ne l'a jamais
 * demandé dans le tunnel, conformément au PRD.
 *
 * À configurer dans le tableau de bord Stripe, sur `/api/stripe-webhook`, avec
 * ces événements :
 *   checkout.session.completed
 *   customer.subscription.updated
 *   customer.subscription.deleted
 *   invoice.payment_failed
 */
export async function POST(req: Request) {
  const client = stripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!client || !secret) {
    return NextResponse.json({ erreur: "Webhook non configuré." }, { status: 503 });
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ erreur: "Signature absente." }, { status: 400 });

  // Le corps brut est indispensable : la signature porte sur les octets reçus,
  // pas sur l'objet reconstruit. Le parser en JSON d'abord invaliderait tout.
  const brut = await req.text();

  let evenement: Stripe.Event;
  try {
    evenement = client.webhooks.constructEvent(brut, signature, secret);
  } catch (e) {
    console.error("[miiam] webhook refusé :", (e as Error).message);
    return NextResponse.json({ erreur: "Signature invalide." }, { status: 400 });
  }

  try {
    switch (evenement.type) {
      case "checkout.session.completed": {
        const s = evenement.data.object;
        const email = s.customer_details?.email ?? s.customer_email;
        const clientId = typeof s.customer === "string" ? s.customer : s.customer?.id;
        if (!email) break;

        const formule = s.mode === "payment" ? "vie" : null;

        await sql(
          `insert into users (email, stripe_customer_id, abonnement, abonnement_actif)
           values ($1, $2, $3, true)
           on conflict (email) do update set
             stripe_customer_id = coalesce(excluded.stripe_customer_id, users.stripe_customer_id),
             abonnement = coalesce(excluded.abonnement, users.abonnement),
             abonnement_actif = true`,
          [email, clientId ?? null, formule]
        );

        // Le tunnel se referme ici : c'est le seul « paiement » qui compte.
        await sql(
          `insert into evenements (etape, visiteur)
           values ('paiement', $1)
           on conflict (visiteur, etape) do nothing`,
          [clientId ?? email]
        );
        break;
      }

      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const abo = evenement.data.object;
        const clientId = typeof abo.customer === "string" ? abo.customer : abo.customer.id;
        // « trialing » et « active » donnent accès ; tout le reste le retire.
        const actif = abo.status === "active" || abo.status === "trialing";
        const interval = abo.items.data[0]?.price?.recurring?.interval;
        await sql(
          `update users
              set abonnement_actif = $2,
                  abonnement = coalesce($3, abonnement)
            where stripe_customer_id = $1`,
          [clientId, actif, interval === "year" ? "annuel" : interval === "month" ? "mensuel" : null]
        );
        break;
      }

      case "invoice.payment_failed": {
        const f = evenement.data.object as Stripe.Invoice & { customer?: string | Stripe.Customer };
        const clientId = typeof f.customer === "string" ? f.customer : f.customer?.id;
        if (clientId) {
          await sql("update users set abonnement_actif = false where stripe_customer_id = $1", [
            clientId,
          ]);
        }
        break;
      }
    }
  } catch (e) {
    // On répond 500 pour que Stripe rejoue l'événement : perdre un paiement en
    // base parce que la connexion a hoqueté serait bien pire qu'un doublon,
    // que les `on conflict` absorbent de toute façon.
    console.error("[miiam] webhook, traitement :", (e as Error).message);
    return NextResponse.json({ erreur: "Traitement impossible." }, { status: 500 });
  }

  return NextResponse.json({ recu: true });
}
