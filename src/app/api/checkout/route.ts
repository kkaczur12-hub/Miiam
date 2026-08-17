import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { NOM_COOKIE, ouvrir } from "@/lib/comptes";
import { adresseSite } from "@/lib/site";
import { FORMULES, prixDe, stripe, type IdFormule } from "@/lib/stripe";

export const dynamic = "force-dynamic";

/**
 * Ouvre une session Stripe Checkout.
 *
 * Trois choses non négociables, et chacune a une raison d'argent :
 *
 *  - **Apple Pay et Google Pay.** Stripe les active tout seul sur Checkout dès
 *    que le domaine est vérifié dans le tableau de bord. Sans eux, on demande un
 *    numéro de carte à quelqu'un qui scrollait TikTok il y a quarante secondes,
 *    et on perd la moitié des gens.
 *  - **L'e-mail vient de Stripe.** On ne le redemande pas, on le pré-remplit et
 *    Stripe le confirme : c'est ainsi qu'on obtient une adresse sans jamais avoir
 *    fait taper un champ de plus qu'il n'en faut.
 *  - **Le libellé bancaire est explicite.** Un relevé où figure « MIIAM » plutôt
 *    qu'un nom de société inconnu, c'est un litige évité. Un litige coûte 15 €
 *    et abîme le compte ; une résiliation coûte zéro.
 */
export async function POST(req: Request) {
  const { formule, email, essai } = (await req.json()) as {
    formule?: string;
    email?: string;
    essai?: number;
  };

  // L'identité vient du cookie de session, pas du corps de la requête.
  //
  // Sans cela, le paiement ne se rattachait au compte que par l'e-mail renvoyé par
  // Stripe — et Stripe laisse le client modifier cet e-mail sur sa page. Quelqu'un qui
  // créait son compte avec une adresse puis payait avec une autre voyait son argent
  // débité et son compte rester verrouillé : la ligne créée par le webhook portait la
  // seconde adresse, celle du compte gardait `abonnement_actif` à faux.
  //
  // `client_reference_id` traverse Stripe intact, le client ne peut pas y toucher, et
  // c'est lui que le webhook et le retour de paiement utiliseront en priorité.
  const compte = ouvrir((await cookies()).get(NOM_COOKIE)?.value);

  const id = formule as IdFormule | undefined;
  if (!id || !(id in FORMULES)) {
    return NextResponse.json({ erreur: "Formule inconnue." }, { status: 400 });
  }

  const client = stripe();
  const prix = prixDe(id);

  if (!client || !prix) {
    return NextResponse.json(
      {
        erreur:
          "Le paiement n'est pas encore activé. Renseigne STRIPE_SECRET_KEY et les identifiants de prix.",
      },
      { status: 503 }
    );
  }

  // L'origine de la requête reste le dernier recours : sur Vercel, elle vaut l'URL du
  // déploiement en cours, qui change à chaque commit et ne doit pas finir dans une URL
  // de retour Stripe partagée.
  const site = adresseSite() || new URL(req.url).origin.replace(/\/$/, "");
  const config = FORMULES[id];

  try {
    const session = await client.checkout.sessions.create({
      mode: config.mode,
      line_items: [{ price: prix, quantity: 1 }],
      // L'e-mail du compte fait foi sur celui envoyé par le navigateur : c'est le
      // compte qu'on déverrouille, pas une adresse saisie à la volée.
      customer_email: compte?.email || email || undefined,
      client_reference_id: compte?.id ?? undefined,
      metadata: compte ? { compte_id: compte.id, compte_email: compte.email } : undefined,
      // Sans cela, un paiement unique ne crée pas de client et on perd le lien
      // entre l'e-mail et l'achat à vie.
      customer_creation: config.mode === "payment" ? "always" : undefined,
      // L'essai ne s'applique qu'aux abonnements, et seulement s'il reste dû :
      // quelqu'un qui l'a déjà consommé est facturé immédiatement.
      subscription_data:
        config.mode === "subscription" && essai && essai > 0
          ? {
              trial_period_days: essai,
              trial_settings: {
                end_behavior: { missing_payment_method: "cancel" },
              },
            }
          : undefined,
      // La carte est enregistrée pendant l'essai, mais rien n'est débité :
      // c'est exactement ce que promet l'écran de déverrouillage.
      payment_method_collection:
        config.mode === "subscription" && essai && essai > 0 ? "always" : undefined,
      allow_promotion_codes: true,
      automatic_tax: { enabled: true },
      locale: "fr",
      success_url: `${site}/menu?paiement=ok&session={CHECKOUT_SESSION_ID}`,
      cancel_url: `${site}/debloquer?paiement=annule`,
    });

    return NextResponse.json({ url: session.url });
  } catch (e) {
    console.error("[miiam] Stripe Checkout :", (e as Error).message);
    return NextResponse.json(
      { erreur: "Le paiement n'a pas pu démarrer. Réessaie dans un instant." },
      { status: 502 }
    );
  }
}
