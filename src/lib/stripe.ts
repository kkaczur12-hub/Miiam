import Stripe from "stripe";

/**
 * Stripe, chargé paresseusement.
 *
 * Tant que `STRIPE_SECRET_KEY` est absente, le produit tourne en mode maquette :
 * l'écran de déverrouillage démarre l'essai localement et débloque exactement ce
 * que le vrai paiement débloquera. Le jour où la clé arrive, rien d'autre ne bouge.
 */
let client: Stripe | null = null;

export function stripe(): Stripe | null {
  const cle = process.env.STRIPE_SECRET_KEY;
  if (!cle) return null;
  // On ne fixe pas la version d'API : le SDK utilise celle qu'il connaît, et
  // épingler une version périmée casse la compilation à chaque montée de version.
  if (!client) client = new Stripe(cle);
  return client;
}

export const FORMULES = {
  annuel: { env: "STRIPE_PRICE_ANNUEL", mode: "subscription" as const, libelle: "39 € par an" },
  mensuel: { env: "STRIPE_PRICE_MENSUEL", mode: "subscription" as const, libelle: "9,99 € par mois" },
  vie: { env: "STRIPE_PRICE_VIE", mode: "payment" as const, libelle: "79 € une fois" },
} as const;

export type IdFormule = keyof typeof FORMULES;

export function prixDe(formule: IdFormule): string | undefined {
  return process.env[FORMULES[formule].env];
}

/** Le produit est-il en mesure d'encaisser ? Utilisé pour basculer hors maquette. */
export function paiementActif(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY &&
      (Object.keys(FORMULES) as IdFormule[]).every((f) => prixDe(f))
  );
}
