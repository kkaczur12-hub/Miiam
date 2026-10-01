import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { normaliserEmail } from "@/lib/comptes";
import { sql } from "@/lib/db";
import { schemaPret } from "@/lib/schema";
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
    await schemaPret();
    switch (evenement.type) {
      case "checkout.session.completed": {
        const s = evenement.data.object;

        // Un moyen de paiement différé (SEPA…) termine la session avant d'avoir
        // encaissé : « unpaid » n'ouvre rien. L'essai, lui, est « no_payment_required ».
        if (s.payment_status === "unpaid") break;

        const emailBrut = s.customer_details?.email ?? s.customer_email;
        // Toujours en minuscules, comme à l'inscription : sinon « Paul@x.fr » payé
        // chez Stripe et « paul@x.fr » inscrit font deux lignes, dont une verrouillée.
        const email = emailBrut ? normaliserEmail(emailBrut) : null;
        const clientId = typeof s.customer === "string" ? s.customer : s.customer?.id;

        // La formule et le statut se lisent ici, dès le premier événement : on attendait
        // `customer.subscription.updated` pour savoir « mensuel » ou « annuel », qui
        // n'arrive qu'au premier changement. Le concours en a besoin tout de suite.
        let formule: string | null = s.mode === "payment" ? "vie" : (s.metadata?.formule ?? null);
        let statut: string | null = s.mode === "payment" ? "paye" : null;
        if (s.mode === "subscription" && s.subscription) {
          const abo =
            typeof s.subscription === "string"
              ? await client.subscriptions.retrieve(s.subscription)
              : s.subscription;
          statut = abo.status;
          const interval = abo.items?.data?.[0]?.price?.recurring?.interval;
          formule = formule ?? (interval === "year" ? "annuel" : interval === "month" ? "mensuel" : null);
          // Un événement rejoué en retard, après une résiliation, ne doit pas rouvrir.
          if (abo.status !== "active" && abo.status !== "trialing") break;
        }

        // **L'identifiant de compte passe avant l'e-mail.** Stripe laisse le client
        // modifier son adresse sur la page de paiement ; s'y fier faisait débiter
        // quelqu'un et laisser son compte verrouillé, l'abonnement atterrissant sur une
        // ligne portant la seconde adresse.
        const compteId = s.client_reference_id ?? s.metadata?.compte_id ?? null;

        let rattache = false;
        if (compteId) {
          const r = await sql(
            `update users
             set stripe_customer_id = coalesce($2, stripe_customer_id),
                 abonnement = coalesce($3, abonnement),
                 abonnement_statut = coalesce($4, abonnement_statut),
                 abonnement_actif = true,
                 -- L'essai démarre à la confirmation du paiement, jamais à l'inscription.
                 essai_debut = coalesce(essai_debut, now())
             where id = $1
             returning id`,
            [compteId, clientId ?? null, formule, statut]
          );
          rattache = r.length > 0;
        }

        // Payé sans compte, ou compte introuvable : on rattache par l'e-mail plutôt que
        // de perdre le paiement. La ligne reste sans mot de passe, et l'inscription
        // refuse de la réclamer sans preuve — voir `inscrire()`.
        if (!rattache && email) {
          await sql(
            `insert into users (email, stripe_customer_id, abonnement, abonnement_statut, abonnement_actif, essai_debut)
             values ($1, $2, $3, $4, true, now())
             on conflict (email) do update set
               stripe_customer_id = coalesce(excluded.stripe_customer_id, users.stripe_customer_id),
               abonnement = coalesce(excluded.abonnement, users.abonnement),
               abonnement_statut = coalesce(excluded.abonnement_statut, users.abonnement_statut),
               abonnement_actif = true,
               essai_debut = coalesce(users.essai_debut, excluded.essai_debut)`,
            [email, clientId ?? null, formule, statut]
          );
        } else if (!rattache) {
          break;
        }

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

        // L'intervalle est lu défensivement, et ce n'est pas de la prudence gratuite.
        //
        // `abo.items.data[0]` faisait planter le traitement dès que `items` manquait, et
        // ce plantage tombait sur le **chemin de résiliation** : on répond alors 500,
        // Stripe rejoue quelques fois puis abandonne, et l'accès reste ouvert
        // indéfiniment pour quelqu'un qui a résilié. L'intervalle n'est qu'une étiquette
        // d'affichage — « annuel » ou « mensuel » — il ne doit jamais empêcher
        // d'enregistrer un changement de statut, qui est la seule chose qui compte ici.
        const interval = abo.items?.data?.[0]?.price?.recurring?.interval;

        // `abonnement_actif` est un seul booléen pour tous les produits : sans la
        // condition sur « vie », la fin d'un ancien abonnement retirait l'accès à
        // quelqu'un qui avait acheté l'accès à vie depuis.
        await sql(
          `update users
              set abonnement_actif = $2,
                  abonnement = coalesce($3, abonnement),
                  abonnement_statut = $4
            where stripe_customer_id = $1
              and abonnement is distinct from 'vie'`,
          [
            clientId,
            actif,
            interval === "year" ? "annuel" : interval === "month" ? "mensuel" : null,
            abo.status,
          ]
        );
        break;
      }

      case "invoice.payment_failed": {
        const f = evenement.data.object as Stripe.Invoice & { customer?: string | Stripe.Customer };
        const clientId = typeof f.customer === "string" ? f.customer : f.customer?.id;
        if (clientId) {
          await sql(
            `update users set abonnement_actif = false, abonnement_statut = 'past_due'
              where stripe_customer_id = $1 and abonnement is distinct from 'vie'`,
            [clientId]
          );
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
