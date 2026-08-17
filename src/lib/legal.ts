/**
 * Les informations légales, à un seul endroit.
 *
 * **Pourquoi ce fichier existe.** Ces informations étaient recopiées à la main dans cinq
 * pages : l'e-mail de contact apparaissait cinq fois, la raison sociale deux fois. Changer
 * l'un demandait cinq modifications, avec une chance sur cinq d'en oublier une — et des
 * mentions légales qui se contredisent d'une page à l'autre sont pires que des mentions
 * légales incomplètes.
 *
 * **Ce qui est obligatoire.** Pour un site marchand français, l'article 6 de la LCEN
 * impose l'identité de l'éditeur, son immatriculation, son adresse, le directeur de la
 * publication et l'identité de l'hébergeur. Ce ne sont pas des cases à cocher : leur
 * absence est sanctionnée, et un visiteur qui ne trouve pas qui vend ne paie pas.
 *
 * `MANQUANTES` plus bas liste ce qui reste à remplir, et `scripts/verif-legal.ts` refuse
 * de laisser passer un déploiement tant qu'il en reste — sans quoi on découvre
 * « édité par [À COMPLÉTER] » sur la page de paiement, après le lancement.
 */

/** Renvoie `null` tant que la valeur n'est pas connue : mieux vaut un trou visible qu'une invention. */
type ARemplir = string | null;

export const LEGAL = {
  /** Nom commercial, celui que voit le client. */
  marque: "Miiam",

  /** Le domaine, sans protocole. Sert aux mentions et aux courriers. */
  domaine: "miiam.fr",

  // --- À remplir par le propriétaire ------------------------------------------------
  /** Raison sociale exacte, telle qu'immatriculée. */
  raisonSociale: "Agence Praxi" as ARemplir,
  /** SAS, SASU, EURL, entreprise individuelle… */
  formeJuridique: "SAS" as ARemplir,
  /**
   * Neuf chiffres, sans espaces.
   *
   * Lu dans l'annuaire des entreprises de l'État, pas dicté. Trois éléments concordent
   * avec ce qui a été donné — la raison sociale, l'adresse du siège au 4 rue d'York à
   * Vernon, et la nature juridique 5710 qui désigne la SAS — donc la ligne est la bonne.
   * À confronter tout de même au Kbis : c'est une pièce légale, et je ne l'ai pas vue.
   */
  siren: "941384646" as ARemplir,
  /**
   * Adresse complète du siège, sur une ligne.
   *
   * Le code postal `27200` est celui de Vernon ; il n'a pas été dicté, il a été déduit
   * de la commune. À corriger si le siège est dans une autre commune de l'Eure.
   */
  adresse: "4 rue d'York, 27200 Vernon, France" as ARemplir,
  /**
   * Le directeur de la publication est une personne physique nommée.
   *
   * La LCEN demande un nom identifiable, donc le patronyme entier : « Mathis P. » ne
   * suffirait pas devant un litige. C'est la valeur qui a été donnée, gardée telle
   * quelle plutôt que devinée depuis une adresse électronique.
   */
  directeurPublication: "Mathis P." as ARemplir,
  /**
   * L'adresse à laquelle on répond vraiment.
   *
   * Un e-mail qui rebondit est pire qu'un marqueur : il donne l'apparence d'un canal de
   * réclamation là où il n'y en a pas, et c'est exactement ce qu'un litige bancaire
   * reproche. À ne remplir qu'une fois la boîte réellement en service.
   */
  email: null as ARemplir,

  // --- Connu, et vérifiable ---------------------------------------------------------
  /**
   * L'hébergeur. Vercel héberge le site ; sa mention est obligatoire au même titre que
   * celle de l'éditeur. Adresse du siège telle qu'elle figure dans ses conditions.
   */
  hebergeur: "Vercel Inc.",
  hebergeurAdresse: "440 N Barranca Ave #4133, Covina, CA 91723, États-Unis",
  /**
   * La base de données et les comptes sont chez Supabase, en Irlande (eu-west-1) — donc
   * dans l'Union européenne. Cela compte pour la page de confidentialité : aucun
   * transfert hors UE à déclarer pour les données de compte.
   */
  hebergeurDonnees: "Supabase, région Irlande (Union européenne)",
} as const;

/** Ce qui manque encore, par nom de champ. Vide quand tout est rempli. */
export const MANQUANTES: string[] = Object.entries(LEGAL)
  .filter(([, v]) => v === null)
  .map(([k]) => k);

/**
 * Le texte à afficher pour une valeur, ou un marqueur explicite.
 *
 * Le marqueur est volontairement laid et en majuscules : une information légale absente
 * doit sauter aux yeux en relecture, pas se fondre dans le paragraphe.
 */
export function ouManquant(valeur: ARemplir, quoi: string): string {
  return valeur ?? `[À COMPLÉTER : ${quoi}]`;
}

/** L'éditeur en une phrase, telle qu'exigée par la LCEN. */
export function phraseEditeur(): string {
  const raison = ouManquant(LEGAL.raisonSociale, "raison sociale");
  const forme = ouManquant(LEGAL.formeJuridique, "forme juridique");
  const siren = ouManquant(LEGAL.siren, "SIREN");
  const adresse = ouManquant(LEGAL.adresse, "adresse du siège");
  return `${LEGAL.marque} est édité par ${raison}, ${forme}, immatriculée sous le numéro SIREN ${siren}, dont le siège social est situé ${adresse}.`;
}

export function phraseHebergement(): string {
  return `Le site est hébergé par ${LEGAL.hebergeur}, ${LEGAL.hebergeurAdresse}. Les comptes et les données de profil sont stockés chez ${LEGAL.hebergeurDonnees}.`;
}

export function emailContact(): string {
  return ouManquant(LEGAL.email, "e-mail de contact");
}
