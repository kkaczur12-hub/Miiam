import { NextResponse } from "next/server";

/**
 * Stripe Checkout — pas encore branché : il n'y a pas de compte Stripe à ce stade.
 *
 * Ce fichier fixe le contrat pour que le branchement ne demande que d'ajouter les clés
 * et de créer les trois prix. Le reste du produit n'aura pas à bouger d'une ligne.
 *
 * À faire quand le compte existe :
 *   1. `npm i stripe`
 *   2. créer les trois prix (39 €/an, 9,99 €/mois, 79 € une fois) et mettre leurs id ici
 *   3. renseigner STRIPE_SECRET_KEY et retirer NEXT_PUBLIC_PAYWALL_MOCK de .env.local
 *   4. activer Apple Pay et Google Pay dans le tableau de bord Stripe — c'est une case
 *      à cocher, et sans elle on perd la moitié des gens venus de TikTok
 *   5. brancher le webhook `checkout.session.completed` pour créer l'utilisateur :
 *      c'est Stripe qui apporte l'e-mail, on ne le demande jamais nous-mêmes
 */

const PRIX: Record<string, { env: string; mode: "subscription" | "payment" }> = {
  annuel: { env: "STRIPE_PRICE_ANNUEL", mode: "subscription" },
  mensuel: { env: "STRIPE_PRICE_MENSUEL", mode: "subscription" },
  vie: { env: "STRIPE_PRICE_VIE", mode: "payment" },
};

export async function POST(req: Request) {
  const { formule } = (await req.json()) as { formule?: string };
  const config = formule ? PRIX[formule] : undefined;

  if (!config) {
    return NextResponse.json({ erreur: "Formule inconnue." }, { status: 400 });
  }

  if (!process.env.STRIPE_SECRET_KEY || !process.env[config.env]) {
    return NextResponse.json(
      {
        erreur:
          "Le paiement n'est pas encore activé. Renseigne STRIPE_SECRET_KEY et les identifiants de prix.",
      },
      { status: 503 }
    );
  }

  // Implémentation à venir : stripe.checkout.sessions.create({
  //   mode: config.mode,
  //   line_items: [{ price: process.env[config.env]!, quantity: 1 }],
  //   success_url: `${origine}/courses?paiement=ok`,
  //   cancel_url: `${origine}/paywall?de=${retour}`,
  //   automatic_tax: { enabled: true },
  //   customer_creation: "always",
  // })
  return NextResponse.json({ erreur: "Non implémenté." }, { status: 501 });
}
