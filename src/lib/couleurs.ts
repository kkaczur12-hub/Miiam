import type { Ambiance } from "./types";

/**
 * Une couleur par ambiance.
 *
 * Les étiquettes étaient toutes du même beige : elles se lisaient comme du
 * décor, pas comme une information. Six ambiances, six familles de couleur —
 * l'œil apprend le code en deux écrans et repère ensuite « rapide » ou
 * « protéines » sans lire. C'est la seule couleur du produit qui porte du sens,
 * et c'est pour ça qu'elle a le droit d'exister.
 */
export const COULEUR_AMBIANCE: Record<Ambiance, string> = {
  healthy: "bg-menthe text-sapin",
  rapide: "bg-ambre-pale text-ambre",
  proteines: "bg-corail-pale text-corail",
  gourmand: "bg-prune-pale text-prune",
  famille: "bg-lagune-pale text-lagune",
  monde: "bg-ambre-pale text-prune",
};
