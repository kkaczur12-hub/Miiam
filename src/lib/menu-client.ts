"use client";

import { useCallback, useEffect, useState } from "react";
import { lireReponses } from "./reponses";
import type { LigneCourses, Magasin, Menu, Recipe } from "./types";

export interface ReponseMenu {
  menu: Menu;
  recettes: Record<string, Recipe>;
  courses: { lignes: LigneCourses[]; total: number; resteAAcheter: number; nbArticles: number };
  magasin: Magasin | null;
  budget: {
    cible: number;
    reel: number;
    tenu: boolean;
    plancher: number;
    message?: string;
  };
  alerte?: string;
}

const CLE_REMPLACEMENTS = "miam.remplacements";
const CLE_ABONNE = "miam.abonne";
const CLE_COCHES = "miam.coches";
const CLE_SEMAINE = "miam.semaine";

/** Les remplacements demandés via le bouton « Changer », par recette. */
export function lireRemplacements(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(CLE_REMPLACEMENTS) ?? "{}");
  } catch {
    return {};
  }
}

export function ajouterRemplacement(recipeId: string) {
  const actuels = lireRemplacements();
  actuels[recipeId] = (actuels[recipeId] ?? 0) + 1;
  window.localStorage.setItem(CLE_REMPLACEMENTS, JSON.stringify(actuels));
}

/**
 * L'abonnement, côté navigateur. En attendant Stripe, c'est un simple drapeau :
 * il déverrouille exactement ce que le vrai paiement déverrouillera, ni plus ni moins,
 * pour qu'on puisse brancher Stripe sans toucher au reste du produit.
 */
export function estAbonne(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(CLE_ABONNE) === "1";
}

export function activerAbonnement(formule: string) {
  window.localStorage.setItem(CLE_ABONNE, "1");
  window.localStorage.setItem("miam.formule", formule);
  // Doublé en cookie pour que le serveur puisse verrouiller le contenu payant
  // AVANT de l'envoyer. Aujourd'hui ce cookie est falsifiable ; quand Stripe sera
  // branché il deviendra une session signée, et la barrière sera réelle sans qu'une
  // seule ligne d'interface ne bouge.
  document.cookie = "miam_abonne=1; path=/; max-age=31536000; samesite=lax";
}

export function resilier() {
  window.localStorage.removeItem(CLE_ABONNE);
  window.localStorage.removeItem("miam.formule");
  document.cookie = "miam_abonne=; path=/; max-age=0; samesite=lax";
}

export function useAbonne() {
  const [abonne, setAbonne] = useState(false);
  useEffect(() => setAbonne(estAbonne()), []);
  return abonne;
}

/**
 * Cases cochées de la liste de courses — c'est la fonction qu'on utilise vraiment,
 * une main sur le caddie, l'autre sur le téléphone. L'état est donc sauvegardé à
 * chaque geste, et il est rangé **par semaine** : la liste de la semaine prochaine
 * ne doit pas s'ouvrir à moitié cochée avec les achats de la semaine dernière.
 */
export function lireCoches(semaine: string): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(`${CLE_COCHES}.${semaine}`) ?? "{}");
  } catch {
    return {};
  }
}

export function ecrireCoches(semaine: string, c: Record<string, boolean>) {
  window.localStorage.setItem(`${CLE_COCHES}.${semaine}`, JSON.stringify(c));
}

export function viderCoches(semaine: string) {
  window.localStorage.removeItem(`${CLE_COCHES}.${semaine}`);
}

/** Le lundi de la semaine affichée, au format ISO. C'est la graine du tirage. */
export function lireSemaine(): string {
  if (typeof window === "undefined") return lundiCourant();
  return window.localStorage.getItem(CLE_SEMAINE) ?? lundiCourant();
}

/**
 * « Générer la semaine suivante » : on avance d'une semaine et on repart d'une
 * liste de courses vierge. Le tirage étant indexé sur la semaine, le menu change
 * réellement — sans quoi le bouton ne ferait que recharger le même écran.
 */
export function avancerSemaine() {
  const d = new Date(`${lireSemaine()}T00:00:00`);
  d.setDate(d.getDate() + 7);
  window.localStorage.setItem(CLE_SEMAINE, d.toISOString().slice(0, 10));
  window.localStorage.removeItem(CLE_REMPLACEMENTS);
}

function lundiCourant(): string {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function useMenu() {
  const [data, setData] = useState<ReponseMenu | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const r = await fetch("/api/menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reponses: lireReponses(),
          semaine: lireSemaine(),
          remplacements: lireRemplacements(),
        }),
      });
      const json = await r.json();
      if (!r.ok) throw new Error(json.erreur ?? "Génération impossible");
      setData(json as ReponseMenu);
      setErreur(null);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  return { data, erreur, chargement, recharger: charger };
}

export const JOURS = [
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
  "Dimanche",
];
