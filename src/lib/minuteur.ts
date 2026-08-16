/**
 * Détection des durées dans le texte d'une étape.
 *
 * Les étapes sont écrites comme on parle : « laisse mijoter 8 minutes »,
 * « ne les touche plus pendant quatre minutes », « chauffe 30 secondes ».
 * Le mode cuisine en tire un bouton « Lancer le minuteur ». Aucun champ en base
 * ne porte cette durée — on la lit donc dans la phrase.
 *
 * Deux partis pris :
 *
 *  - **Les nombres en toutes lettres comptent.** Le corpus en contient autant que
 *    de chiffres (« cinq minutes » revient plus souvent que « 5 minutes »). Les
 *    ignorer reviendrait à priver de minuteur la moitié des étapes concernées.
 *  - **On retient la première durée de la phrase.** Quand une étape en cite deux
 *    (« saisis 2 minutes puis laisse mijoter 10 minutes »), c'est la première
 *    qu'on lance en arrivant sur l'étape ; la seconde se relance à la main.
 */

/**
 * Le vocabulaire réellement présent dans les 520 recettes, plus quelques dizaines
 * voisines par prudence. On s'arrête à soixante : au-delà, une recette écrit un
 * chiffre.
 */
const MOTS_NOMBRES: Record<string, number> = {
  un: 1,
  une: 1,
  deux: 2,
  trois: 3,
  quatre: 4,
  cinq: 5,
  six: 6,
  sept: 7,
  huit: 8,
  neuf: 9,
  dix: 10,
  onze: 11,
  douze: 12,
  treize: 13,
  quatorze: 14,
  quinze: 15,
  seize: 16,
  "dix-sept": 17,
  "dix-huit": 18,
  "dix-neuf": 19,
  vingt: 20,
  "vingt-cinq": 25,
  trente: 30,
  "trente-cinq": 35,
  quarante: 40,
  "quarante-cinq": 45,
  cinquante: 50,
  soixante: 60,
};

// L'ordre compte : « dix-huit » doit être tenté avant « dix », sinon l'alternative
// s'arrête sur « dix » et laisse « -huit minutes » derrière elle.
const ALTERNATIVE = Object.keys(MOTS_NOMBRES)
  .sort((a, b) => b.length - a.length)
  .join("|");

/**
 * Le motif, en trois morceaux :
 *
 *  1. une frontière capturée plutôt qu'un `(?<!…)` — Safari n'a le lookbehind que
 *     depuis la 16.4, et une expression régulière invalide ne rate pas : elle jette
 *     à la construction et emporte tout le module ;
 *  2. le nombre, chiffré ou en toutes lettres ;
 *  3. une fourchette facultative (« 4 à 5 minutes ») dont on garde la borne basse :
 *     on va voir la poêle à 4 minutes, pas à 5.
 *
 * `sec` n'est volontairement pas accepté comme abréviation : « fais griller à sec »
 * est une cuisson sans matière grasse, pas une durée.
 */
const MOTIF = new RegExp(
  `(?:^|[^\\p{L}\\d-])(\\d{1,3}|${ALTERNATIVE})` +
    `(?:\\s*(?:à|ou)\\s*(?:\\d{1,3}|${ALTERNATIVE}))?` +
    `\\s*(minutes?|min|secondes?)(?![\\p{L}])`,
  "giu"
);

export interface DureeDetectee {
  secondes: number;
  /** Ce qu'on écrit sur le bouton : « 4 min », « 30 s », « 1 min 30 s ». */
  libelle: string;
}

export function dureeDeLEtape(texte: string): DureeDetectee | null {
  MOTIF.lastIndex = 0;

  let m: RegExpExecArray | null;
  while ((m = MOTIF.exec(texte)) !== null) {
    const brut = m[1].toLowerCase();
    const valeur = /^\d+$/.test(brut) ? Number(brut) : MOTS_NOMBRES[brut];
    if (!valeur) continue;

    const secondes = m[2].toLowerCase().startsWith("s") ? valeur : valeur * 60;

    // Sous cinq secondes on n'a pas une cuisson mais une tournure de phrase
    // (« une seconde »). Au-delà de quatre heures c'est une marinade : personne
    // ne reste devant son téléphone, et le minuteur ne survivrait pas à la nuit.
    if (secondes < 5 || secondes > 4 * 3600) continue;

    return { secondes, libelle: formaterDuree(secondes) };
  }

  return null;
}

/** « 30 s », « 4 min », « 1 min 30 s ». */
export function formaterDuree(secondes: number): string {
  if (secondes < 60) return `${secondes} s`;
  const min = Math.floor(secondes / 60);
  const s = secondes % 60;
  return s === 0 ? `${min} min` : `${min} min ${s} s`;
}

/** Le compte à rebours, en chasse fixe : « 07:42 ». Jamais négatif. */
export function compteARebours(secondes: number): string {
  const restant = Math.max(0, Math.ceil(secondes));
  const min = Math.floor(restant / 60);
  const s = restant % 60;
  return `${String(min).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
