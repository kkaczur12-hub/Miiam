import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { JOURS_ESSAI, NOM_COOKIE, ouvrir, signatureDisponible } from "@/lib/comptes";
import { one } from "@/lib/db";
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
  // `essai` n'est plus lu dans le corps : c'est le serveur qui décide s'il reste dû.
  // Il venait du navigateur et filait tel quel dans `trial_period_days` — envoyer
  // `essai: 730` donnait deux ans gratuits, et vider le localStorage un nouvel essai
  // de trois jours à chaque fois.
  const { formule, sansEssai } = ((await req.json().catch(() => null)) ?? {}) as {
    formule?: string;
    /**
     * Renoncer à l'essai pour payer tout de suite. C'est la seule chose qu'on accepte du
     * navigateur à ce sujet, parce qu'elle ne peut que rapprocher le paiement : elle sert
     * à qui veut que ses tickets du concours comptent avant le tirage.
     */
    sansEssai?: boolean;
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
    // Le détail technique va dans les journaux, pas sous les yeux d'un client.
    console.error("[miiam] paiement non configuré : STRIPE_SECRET_KEY ou STRIPE_PRICE_* manquant.");
    return NextResponse.json(
      { erreur: "Le paiement est momentanément indisponible. Réessaie dans quelques minutes." },
      { status: 503 }
    );
  }

  // **Pas de paiement sans compte.**
  //
  // L'écran de déverrouillage continuait vers Stripe quand la création de compte
  // échouait (base injoignable, secret absent). La carte était débitée, puis le retour
  // ne pouvait ni écrire en base ni sceller de session : la personne avait payé et
  // restait devant le mur, la pire panne que ce produit puisse avoir. Le produit
  // gratuit marche toujours sans compte ; l'encaissement, lui, en exige un.
  if (!compte || !signatureDisponible()) {
    return NextResponse.json(
      {
        erreur: "Crée ton compte avant de payer : c'est lui qui débloque ta semaine.",
        code: "compte",
      },
      { status: 401 }
    );
  }

  let ligne: {
    stripe_customer_id: string | null;
    essai_debut: string | null;
    abonnement_actif: boolean;
    abonnement: string | null;
  } | null;
  try {
    ligne = await one(
      "select stripe_customer_id, essai_debut, abonnement_actif, abonnement from users where id = $1",
      [compte.id]
    );
  } catch {
    return NextResponse.json(
      { erreur: "Le paiement est momentanément indisponible. Réessaie dans un instant." },
      { status: 503 }
    );
  }
  if (!ligne) {
    return NextResponse.json(
      { erreur: "Ton compte est introuvable. Reconnecte-toi.", code: "compte" },
      { status: 401 }
    );
  }

  // Un second abonnement en parallèle du premier, c'est deux prélèvements par mois et
  // un litige garanti.
  if (ligne.abonnement_actif) {
    return NextResponse.json(
      { erreur: "Ton abonnement est déjà actif.", code: "deja" },
      { status: 409 }
    );
  }

  // L'essai n'est dû qu'une fois par compte et par carte : jamais si l'essai a déjà
  // commencé, jamais si ce compte a déjà un client Stripe (il a donc déjà payé ou
  // essayé). C'est le serveur qui le sait — le navigateur n'en a qu'un miroir.
  const essai =
    FORMULES[id].mode === "subscription" &&
    !ligne.essai_debut &&
    !ligne.stripe_customer_id &&
    sansEssai !== true
      ? JOURS_ESSAI
      : 0;

  // L'origine de la requête reste le dernier recours : sur Vercel, elle vaut l'URL du
  // déploiement en cours, qui change à chaque commit et ne doit pas finir dans une URL
  // de retour Stripe partagée.
  const site = adresseSite() || new URL(req.url).origin.replace(/\/$/, "");
  const config = FORMULES[id];

  try {
    const session = await client.checkout.sessions.create({
      mode: config.mode,
      line_items: [{ price: prix, quantity: 1 }],
      // Le client Stripe existant est réutilisé. En recréer un à chaque achat écrasait
      // `stripe_customer_id`, et les événements de l'ancien abonnement (résiliation,
      // impayé) ne retrouvaient plus personne : l'accès n'était jamais retiré.
      customer: ligne.stripe_customer_id ?? undefined,
      // L'e-mail du compte fait foi : c'est le compte qu'on déverrouille, pas une
      // adresse saisie à la volée.
      customer_email: ligne.stripe_customer_id ? undefined : compte.email,
      // Obligatoire avec un client existant et la TVA automatique : sans adresse à
      // jour, Stripe refuse de créer la session.
      customer_update: ligne.stripe_customer_id ? { address: "auto" } : undefined,
      client_reference_id: compte.id,
      // La formule voyage avec le paiement : le webhook en a besoin dès la première
      // seconde (le concours compte 1 ticket au mois, 5 à l'année), et
      // `customer.subscription.updated` n'arrive qu'au premier changement.
      metadata: { compte_id: compte.id, compte_email: compte.email, formule: id },
      subscription_data:
        config.mode === "subscription"
          ? {
              metadata: { compte_id: compte.id, formule: id },
              ...(essai > 0
                ? {
                    trial_period_days: essai,
                    trial_settings: { end_behavior: { missing_payment_method: "cancel" as const } },
                  }
                : {}),
            }
          : undefined,
      // Sans cela, un paiement unique ne crée pas de client et on perd le lien
      // entre l'e-mail et l'achat à vie.
      customer_creation:
        config.mode === "payment" && !ligne.stripe_customer_id ? "always" : undefined,
      // La carte est enregistrée pendant l'essai, mais rien n'est débité :
      // c'est exactement ce que promet l'écran de déverrouillage.
      payment_method_collection: config.mode === "subscription" && essai > 0 ? "always" : undefined,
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
