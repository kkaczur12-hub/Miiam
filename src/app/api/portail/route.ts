import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { NOM_COOKIE, ouvrir } from "@/lib/comptes";
import { one } from "@/lib/db";
import { adresseSite } from "@/lib/site";
import { stripe } from "@/lib/stripe";

export const dynamic = "force-dynamic";

/**
 * L'espace client Stripe : résilier, changer de carte, télécharger ses factures.
 *
 * « Résilier mon abonnement » ne faisait qu'effacer des drapeaux du navigateur. Aucun
 * appel ne partait : l'abonnement Stripe continuait de prélever chaque mois, la base
 * gardait l'accès ouvert, et la personne lisait « résilié » à l'écran. C'est le
 * scénario exact d'un litige bancaire — et, depuis la loi de 2022, une infraction :
 * la résiliation doit pouvoir se faire en ligne, réellement.
 *
 * Le portail hébergé par Stripe fait le geste pour de vrai, et le webhook
 * `customer.subscription.updated` / `deleted` referme l'accès à la fin de la période
 * payée.
 *
 * À activer une fois dans le tableau de bord Stripe : Settings → Billing → Customer
 * portal, avec « Cancel subscriptions » autorisé.
 */
export async function POST(req: Request) {
  const compte = ouvrir((await cookies()).get(NOM_COOKIE)?.value);
  if (!compte) {
    return NextResponse.json({ erreur: "Connecte-toi pour gérer ton abonnement." }, { status: 401 });
  }

  const client = stripe();
  if (!client) {
    return NextResponse.json({ erreur: "Le paiement n'est pas configuré." }, { status: 503 });
  }

  try {
    const ligne = await one<{ stripe_customer_id: string | null }>(
      "select stripe_customer_id from users where id = $1",
      [compte.id]
    );
    if (!ligne?.stripe_customer_id) {
      return NextResponse.json({ erreur: "Aucun abonnement n'est rattaché à ce compte." }, { status: 404 });
    }

    const site = adresseSite() || new URL(req.url).origin.replace(/\/$/, "");
    const portail = await client.billingPortal.sessions.create({
      customer: ligne.stripe_customer_id,
      return_url: `${site}/compte`,
      locale: "fr",
    });
    return NextResponse.json({ url: portail.url });
  } catch (e) {
    console.error("[miiam] portail Stripe :", (e as Error).message);
    return NextResponse.json(
      { erreur: "L'espace d'abonnement n'a pas pu s'ouvrir. Réessaie dans un instant." },
      { status: 502 }
    );
  }
}
