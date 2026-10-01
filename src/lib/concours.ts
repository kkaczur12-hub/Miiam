/**
 * Le concours Instagram.
 *
 * **Le principe.** On s'inscrit au tirage depuis l'application, avec un compte. Un
 * ticket se gagne en payant un abonnement : le mensuel en donne un, l'annuel cinq —
 * cinq fois plus de chances. Le nombre de tickets n'est jamais stocké : il se calcule
 * au moment du tirage, sur l'abonnement réellement payé à cet instant. Le figer à
 * l'inscription aurait compté cinq tickets à quelqu'un qui résilie le lendemain.
 * L'accès à vie, payé 79 € d'un coup, en donne quinze.
 *
 * **Pourquoi l'essai ne donne pas de ticket.** L'essai de trois jours n'a rien coûté :
 * la promesse est « abonne-toi », pas « ouvre un essai ». Les tickets s'allument au
 * premier paiement — trois jours après l'inscription si on prend l'essai. On le dit
 * à l'écran, avec la date limite qui en découle, pour que personne ne le découvre le
 * jour du tirage.
 *
 * **Le cadre légal (France).** Depuis la loi Hamon de 2014, une loterie commerciale
 * peut être réservée aux clients (art. L121-20 du Code de la consommation), à
 * condition de ne pas être une pratique déloyale : règles claires, accessibles et
 * gratuites, lot décrit, modalités du tirage connues d'avance. D'où le règlement
 * complet sur `/concours`, la case « 18 ans et règlement accepté » horodatée en base,
 * et un tirage rejouable (`scripts/tirage-concours.ts`).
 *
 * Ce fichier ne contient que des données et des fonctions pures : il est lu par le
 * navigateur comme par le serveur.
 */

/** Renvoie `null` tant que la valeur n'est pas connue : mieux vaut un trou visible qu'une invention. */
type ARemplir = string | null;

export const CONCOURS = {
  /** Identifiant en base. Changer d'identifiant, c'est ouvrir un nouveau concours. */
  id: "instagram-2026-10",

  nom: "Le grand tirage Miiam",

  /**
   * Le tirage, en heure de Paris. Les inscriptions ferment à cet instant, et les
   * tickets sont comptés à cet instant.
   */
  tirage: "2026-10-15T18:00:00+02:00",

  // --- À remplir par l'organisateur -------------------------------------------------
  /**
   * Le lot, en une phrase, avec sa valeur. Exemple : « un an de courses Lidl, 1 200 € en
   * cartes cadeaux ». Tant qu'il est vide, l'interface parle du « lot du concours » et
   * `npm run verif:legal` refuse de laisser passer — un règlement sans lot n'en est pas un.
   */
  lot: "un iPhone 18 Pro 256 Go" as ARemplir,
  /**
   * Valeur commerciale du lot en euros TTC, obligatoire dans le règlement : le prix
   * public de l'Apple Store France, relevé le 1er octobre 2026.
   */
  valeurLot: "1 479" as ARemplir,
  /**
   * Le compte Instagram qui organise, avec l'arobase. Exemple : « @miiam.fr ».
   * Facultatif : sans lui, l'annonce du gagnant se fait par e-mail seulement.
   */
  instagram: null as ARemplir,

  /** Les tickets par formule payée. L'essai et le gratuit n'en donnent pas. */
  tickets: { mensuel: 1, annuel: 5, vie: 15 } as Record<string, number>,
} as const;

/** Ce qui manque encore au règlement, pour `scripts/verif-legal.ts`. */
export const CONCOURS_MANQUANT: string[] = [
  CONCOURS.lot ? null : "CONCOURS.lot (le lot, en une phrase)",
  CONCOURS.valeurLot ? null : "CONCOURS.valeurLot (sa valeur en euros TTC)",
].filter((x): x is string => x !== null);

export function dateTirage(): Date {
  return new Date(CONCOURS.tirage);
}

/** Les inscriptions sont-elles encore ouvertes ? */
export function concoursOuvert(maintenant = new Date()): boolean {
  return maintenant.getTime() < dateTirage().getTime();
}

/** « jeudi 15 octobre à 18 h » — la date telle qu'on la dit. */
export function libelleTirage(): string {
  const d = dateTirage();
  const jour = d.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Paris",
  });
  const heure = d.toLocaleTimeString("fr-FR", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  });
  return `${jour} à ${heure.replace(":00", " h").replace(":", " h ")}`;
}

/** « 15 octobre » — pour les étiquettes, où la date longue se cassait en deux lignes. */
export function libelleTirageCourt(): string {
  return dateTirage().toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Paris",
  });
}

/** Le lot tel qu'on l'écrit dans une phrase, même tant qu'il n'est pas encore fixé. */
export function libelleLot(): string {
  return CONCOURS.lot ?? "le lot du concours";
}

/**
 * Les tickets d'une personne, à l'instant présent.
 *
 * Un ticket demande un abonnement **payé** : actif, et sorti de l'essai. « vie » est
 * réglé en une fois, donc toujours payé tant qu'il est actif.
 */
export function ticketsPour(u: {
  abonnement: string | null;
  abonnement_actif: boolean;
  abonnement_statut: string | null;
}): number {
  if (!u.abonnement_actif || !u.abonnement) return 0;
  if (u.abonnement !== "vie" && u.abonnement_statut !== "active") return 0;
  return CONCOURS.tickets[u.abonnement] ?? 0;
}

/** Les tickets qu'une formule donnera une fois payée — pour l'affichage avant paiement. */
export function ticketsFormule(formule: string | null): number {
  return formule ? (CONCOURS.tickets[formule] ?? 0) : 0;
}
