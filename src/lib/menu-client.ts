"use client";

import { useCallback, useEffect, useState } from "react";
import { lireReponses } from "./reponses";
import type { LigneCourses, Magasin, Menu, Recipe } from "./types";

export interface ReponseMenu {
  menu: Menu;
  recettes: Record<string, Recipe>;
  courses: { lignes: LigneCourses[]; total: number; resteAAcheter: number; nbArticles: number };
  magasin: Magasin | null;
  /** Le même panier chiffré dans les neuf enseignes, de la moins chère à la plus chère. */
  comparaison: { id: string; nom: string; couleur: string; total: number }[];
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
const CLE_EMAIL = "miam.email";
const CLE_ESSAI = "miam.essai_debut";

/** Trois jours, pas sept : assez pour cuisiner deux dîners et faire une vraie course. */
export const JOURS_ESSAI = 3;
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
 * L'accès, côté navigateur.
 *
 * Le produit est verrouillé : le menu se voit, mais les ingrédients, les étapes et
 * la liste de courses demandent un compte et un essai. On distingue deux états :
 *
 *  - **l'essai** : trois jours, démarré une seule fois, carte enregistrée mais
 *    non débitée. Assez pour cuisiner deux dîners et faire une vraie course —
 *    c'est-à-dire assez pour juger le produit sur ce qu'il promet.
 *  - **l'abonnement** : après conversion, ou souscrit directement.
 *
 * En attendant Stripe, ce sont des drapeaux locaux. Ils déverrouillent exactement
 * ce que le vrai paiement déverrouillera, pour qu'on branche Stripe sans toucher
 * une ligne d'interface.
 */
export function estAbonne(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(CLE_ABONNE) === "1";
}

export function debutEssai(): Date | null {
  if (typeof window === "undefined") return null;
  const brut = window.localStorage.getItem(CLE_ESSAI);
  return brut ? new Date(brut) : null;
}

export function finEssai(): Date | null {
  const debut = debutEssai();
  if (!debut) return null;
  const fin = new Date(debut);
  fin.setDate(fin.getDate() + JOURS_ESSAI);
  return fin;
}

export function essaiActif(): boolean {
  const fin = finEssai();
  return fin !== null && fin.getTime() > Date.now();
}

/**
 * L'essai a existé et il est fini. À distinguer de « pas encore d'essai » : les deux
 * mènent au même écran verrouillé, mais on ne dit pas la même chose à quelqu'un qui
 * découvre le produit et à quelqu'un dont l'essai vient d'expirer. Sans ce test, la
 * seconde personne voit son menu se refermer sans explication, ce qui se lit comme
 * une panne plutôt que comme une fin d'essai.
 */
export function essaiTermine(): boolean {
  const fin = finEssai();
  return fin !== null && fin.getTime() <= Date.now() && !estAbonne();
}

/** Le seul test qui compte pour l'affichage : a-t-on le droit de voir le contenu payant ? */
export function estDebloque(): boolean {
  return estAbonne() || essaiActif();
}

export function lireEmail(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(CLE_EMAIL) ?? "";
}

/**
 * Démarre l'essai. `email` vient de l'écran de déverrouillage — c'est le seul
 * champ à taper de tout le produit, et il n'arrive qu'après le résultat.
 */
export function demarrerEssai(email: string) {
  window.localStorage.setItem(CLE_EMAIL, email);
  if (!window.localStorage.getItem(CLE_ESSAI)) {
    window.localStorage.setItem(CLE_ESSAI, new Date().toISOString());
  }
  poserCookieAcces();
}

/**
 * Au retour de Stripe. On ne se fie pas au paramètre d'URL — le serveur
 * interroge Stripe sur l'identifiant de session, et n'ouvre que si c'est payé.
 * Sans cela, quelqu'un ouvrirait l'URL de succès à la main et débloquerait tout.
 */
export async function verifierRetourPaiement(idSession: string): Promise<boolean> {
  try {
    const r = await fetch(`/api/session?id=${encodeURIComponent(idSession)}`);
    const j = await r.json();
    if (!j.ouvert) return false;
    if (j.email) window.localStorage.setItem(CLE_EMAIL, j.email);
    window.localStorage.setItem(CLE_ABONNE, "1");
    if (j.formule) window.localStorage.setItem("miam.formule", j.formule);
    poserCookieAcces();
    return true;
  } catch {
    return false;
  }
}

export function activerAbonnement(formule: string) {
  window.localStorage.setItem(CLE_ABONNE, "1");
  window.localStorage.setItem("miam.formule", formule);
  poserCookieAcces();
}

export function resilier() {
  window.localStorage.removeItem(CLE_ABONNE);
  window.localStorage.removeItem(CLE_ESSAI);
  window.localStorage.removeItem("miam.formule");
  document.cookie = "miam_abonne=; path=/; max-age=0; samesite=lax";
}

/**
 * Doublé en cookie pour que le serveur puisse verrouiller le contenu payant AVANT
 * de l'envoyer. Aujourd'hui ce cookie est falsifiable ; quand Stripe sera branché
 * il deviendra une session signée, et la barrière deviendra réelle sans qu'une
 * seule ligne d'interface ne bouge.
 */
function poserCookieAcces() {
  document.cookie = "miam_abonne=1; path=/; max-age=31536000; samesite=lax";
}

export function useAbonne() {
  const [debloque, setDebloque] = useState(false);
  useEffect(() => setDebloque(estDebloque()), []);
  return debloque;
}

/** L'état d'accès complet, pour les écrans qui doivent expliquer où on en est. */
export function useAcces() {
  const [etat, setEtat] = useState<{
    debloque: boolean;
    abonne: boolean;
    essai: boolean;
    termine: boolean;
    joursRestants: number;
    email: string;
    fin: Date | null;
  }>({
    debloque: false,
    abonne: false,
    essai: false,
    termine: false,
    joursRestants: 0,
    email: "",
    fin: null,
  });
  const [pret, setPret] = useState(false);

  useEffect(() => {
    const fin = finEssai();
    const restants = fin
      ? Math.max(0, Math.ceil((fin.getTime() - Date.now()) / 86_400_000))
      : 0;
    setEtat({
      debloque: estDebloque(),
      abonne: estAbonne(),
      essai: essaiActif(),
      termine: essaiTermine(),
      joursRestants: restants,
      email: lireEmail(),
      fin,
    });
    setPret(true);
  }, []);

  return { ...etat, pret };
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

export { NOMS_JOURS as JOURS } from "./types";
