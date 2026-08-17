/**
 * La mascotte de Miiam — un petit panier de marché en osier.
 *
 * **Pourquoi un panier plutôt qu'un légume ou une casserole.** Le chiffre que ce produit
 * vend est le montant du panier : la mascotte illustre donc la promesse, pas la cuisine.
 * Sa forme se lit aussi à 32 px — une base large et une anse arquée — là où un poireau ou
 * un œuf deviennent une tache. Et son anse fait une tête qui dépasse d'une carte, ce qui
 * lui donne une pose naturelle sur l'écran des formules.
 *
 * **Un seul composant pour huit poses.** Sans lui, chaque écran choisirait sa taille, son
 * texte alternatif et sa marge à la main, et la mascotte finirait à huit échelles
 * différentes. Les tailles sont donc nommées et fermées.
 *
 * Chaque image est un PNG à fond transparent d'une quinzaine de kilo-octets — quantifié à
 * 64 couleurs, ce qui est très au-delà du nécessaire pour six aplats, et réduit à 640 px
 * de côté au plus. Voir `scripts/gen-mascotte.ts` et `scripts/optimise-mascotte.ts`.
 */

/** Les huit poses, et l'écran pour lequel chacune a été dessinée. */
export type PoseMascotte =
  /** Debout, saluant. Accueil et écrans vides. */
  | "neutre"
  /** Le haut du corps seulement, mains agrippées à un bord. Pour dépasser d'une carte. */
  | "cache"
  /** Tenant un ticket de caisse. Les écrans de prix. */
  | "ticket"
  /** Endormi. Hors réseau et page d'erreur. */
  | "dort"
  /** Bras levés. La semaine qui vient d'être générée. */
  | "content"
  /** Poussant un chariot. La liste de courses. */
  | "caddie"
  /**
   * Couleurs inversées, contour crème.
   *
   * Indispensable sur les fonds sombres : la pose normale s'y noie, seul le corps crème
   * surnage et l'anse disparaît. À utiliser dès que le fond est vert sapin.
   */
  | "neutre-clair"
  /**
   * Gros plan sur l'anse et les yeux.
   *
   * Le corps entier devient illisible sous 40 px ; ce cadrage tient à partir de 32.
   */
  | "tete";

/**
 * Les dimensions natives, pour que le navigateur réserve la place avant le chargement.
 * Sans elles, la mise en page sursaute quand l'image arrive.
 */
const DIMENSIONS: Record<PoseMascotte, { l: number; h: number }> = {
  neutre: { l: 553, h: 640 },
  cache: { l: 640, h: 598 },
  ticket: { l: 430, h: 640 },
  dort: { l: 553, h: 605 },
  content: { l: 627, h: 640 },
  caddie: { l: 640, h: 549 },
  "neutre-clair": { l: 542, h: 640 },
  tete: { l: 579, h: 579 },
};

/** Quatre tailles nommées, pour que la mascotte garde la même échelle d'un écran à l'autre. */
const HAUTEURS = {
  minuscule: 28,
  petite: 44,
  moyenne: 88,
  grande: 132,
} as const;

export function Mascotte({
  pose = "neutre",
  taille = "moyenne",
  className = "",
}: {
  pose?: PoseMascotte;
  taille?: keyof typeof HAUTEURS;
  className?: string;
}) {
  const { l, h } = DIMENSIONS[pose];
  const hauteur = HAUTEURS[taille];

  return (
    // Image locale déjà réduite : l'optimiseur de Next n'a rien à y gagner.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/marque/mascotte-${pose}.png`}
      // Décorative, et toujours accompagnée d'un texte qui dit la même chose. Un texte
      // alternatif ici ferait répéter l'information au lecteur d'écran.
      alt=""
      aria-hidden
      width={Math.round((l / h) * hauteur)}
      height={hauteur}
      style={{ height: hauteur, width: "auto" }}
      className={`select-none ${className}`}
      draggable={false}
    />
  );
}
