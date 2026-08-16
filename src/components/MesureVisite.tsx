"use client";

import { useEffect } from "react";
import { capterSource, suivre } from "@/lib/suivi";

/**
 * La première mesure du tunnel, montée dans la mise en page racine.
 *
 * Elle vivait dans la grille des magasins, ce qui marchait tant que la grille
 * était la page d'accueil. Dès que la landing s'est intercalée devant, ce
 * placement serait devenu faux : seules les personnes ayant déjà cliqué auraient
 * compté comme « visite », et le ratio « questionnaires terminés sur visiteurs »
 * — le deuxième des quatre chiffres du PRD — aurait été gonflé artificiellement.
 *
 * Ici, elle compte tout le monde, y compris quelqu'un qui arrive directement sur
 * une fiche recette depuis une recherche Google. C'est aussi le bon endroit pour
 * capter le lien tracké du clippeur : il peut être collé sur n'importe quelle page.
 */
export function MesureVisite() {
  useEffect(() => {
    capterSource();
    suivre("visite");
  }, []);

  return null;
}
