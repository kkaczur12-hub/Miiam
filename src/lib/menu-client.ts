"use client";

import { useCallback, useEffect, useState } from "react";
import { lireFavoris } from "./favoris";
import { noterSemaine } from "./historique";
import { stockComplet } from "./placard";
import { lirePlatsBannis } from "./refus";
import { lireReponses } from "./reponses";
import type { LigneCourses, Magasin, Menu, Recipe } from "./types";

/** Un équivalent moins cher proposé sous un plat. `economie` est en euros sur la liste. */
export interface PropositionEchange {
  recette_id: string;
  titre: string;
  slug: string;
  kcal_portion: number;
  cout_portion: number;
  /** Ce que le passage en caisse perd vraiment si on accepte — pas un écart au portion. */
  economie: number;
}

/** Ce que valent les dîners de la semaine, mesuré : sert à dire ce que le mode fin de mois coûte. */
export interface ProfilAssiette {
  familles: number;
  viande_poisson: number;
  legumineuses: number;
}

export interface ReponseMenu {
  menu: Menu;
  recettes: Record<string, Recipe>;
  courses: {
    lignes: LigneCourses[];
    total: number;
    resteAAcheter: number;
    nbArticles: number;
    /** Ce que le placard et le vide-frigo font économiser sur cette liste. */
    economiePlacard: number;
    /** Grammes nécessaires par ingrédient — sert à ranger les restes après les courses. */
    besoins: Record<string, number>;
    /** Grammes pris dans le stock par ingrédient. */
    prisAuStock: Record<string, number>;
  };
  magasin: Magasin | null;
  /** Le même panier chiffré dans les neuf enseignes, de la moins chère à la plus chère. */
  comparaison: { id: string; nom: string; couleur: string; total: number }[];
  echanges: {
    /** recipe_id du plat à l'écran → l'équivalent moins cher proposé. */
    propositions: Record<string, PropositionEchange>;
    nb: number;
    /** Le total si l'on accepte tout, calculé en appliquant les échanges ensemble. */
    total_apres: number;
    gain_total: number;
  };
  economie:
    | { actif: false }
    | {
        actif: true;
        habituel: number;
        ecart: number;
        habituelle: ProfilAssiette;
        actuelle: ProfilAssiette;
      };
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
const CLE_ECONOMIE = "miam.economie";
const CLE_ABONNE = "miam.abonne";
const CLE_EMAIL = "miam.email";
const CLE_ESSAI = "miam.essai_debut";

/** Trois jours, pas sept : assez pour cuisiner deux dîners et faire une vraie course. */
export const JOURS_ESSAI = 3;
const CLE_COCHES = "miam.coches";
const CLE_SEMAINE = "miam.semaine";

/**
 * Un remplacement demandé sur un plat. Deux gestes, deux formes :
 *  - `clics` : le bouton « Changer », qui décale d'un cran dans les équivalents ;
 *  - `cible` : l'échange « pour économiser », qui vise une recette **précise** —
 *    c'est celle qu'on a annoncée à l'écran, pas le cran suivant d'une liste.
 */
export type Remplacement = { clics: number } | { cible: string };

/**
 * Les remplacements demandés, par recette.
 *
 * Le format a changé : c'était `recipe_id → nombre de clics`. Le vieux contenu est
 * simplement ignoré à la lecture — c'est du localStorage, la migration se résume à
 * ne pas le comprendre, et l'écran se recharge sur un menu propre.
 */
export function lireRemplacements(): Record<string, Remplacement> {
  if (typeof window === "undefined") return {};
  let brut: unknown;
  try {
    brut = JSON.parse(window.localStorage.getItem(CLE_REMPLACEMENTS) ?? "{}");
  } catch {
    return {};
  }
  if (!brut || typeof brut !== "object") return {};

  const propres: Record<string, Remplacement> = {};
  for (const [id, v] of Object.entries(brut as Record<string, unknown>)) {
    if (!v || typeof v !== "object") continue;
    const o = v as { clics?: unknown; cible?: unknown };
    if (typeof o.cible === "string") propres[id] = { cible: o.cible };
    else if (typeof o.clics === "number" && o.clics > 0) propres[id] = { clics: o.clics };
  }
  return propres;
}

function ecrireRemplacements(r: Record<string, Remplacement>) {
  window.localStorage.setItem(CLE_REMPLACEMENTS, JSON.stringify(r));
}

/**
 * Remet les remplacements dans l'état où ils étaient. Sert à l'annulation : on
 * photographie la réserve avant « tout échanger », et le bouton « annuler » repose
 * la photo. C'est la seule façon honnête d'annuler un geste qui a touché cinq plats
 * d'un coup — revenir en arrière plat par plat serait faux.
 */
export function restaurerRemplacements(r: Record<string, Remplacement>) {
  ecrireRemplacements(r);
}

export function ajouterRemplacement(recipeId: string) {
  const actuels = lireRemplacements();
  const courant = actuels[recipeId];
  const clics = courant && "clics" in courant ? courant.clics : 0;
  actuels[recipeId] = { clics: clics + 1 };
  ecrireRemplacements(actuels);
}

/** L'échange « pour économiser » : on vise la recette proposée, et elle seule. */
export function echangerContre(recipeId: string, cibleId: string) {
  const actuels = lireRemplacements();
  actuels[recipeId] = { cible: cibleId };
  ecrireRemplacements(actuels);
}

export function echangerPlusieurs(paires: [string, string][]) {
  const actuels = lireRemplacements();
  for (const [id, cible] of paires) actuels[id] = { cible };
  ecrireRemplacements(actuels);
}

/**
 * Le mode « fin de mois ». Il vit dans le localStorage pour survivre au rechargement,
 * et il ne touche jamais aux réglages enregistrés : c'est un drapeau passé à l'API,
 * pas un budget réécrit dans le dos de la personne.
 *
 * Basculer vide les remplacements : le menu change entièrement, et des échanges
 * accrochés à des plats qui ont disparu n'auraient plus de sens.
 */
export function modeEconomie(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(CLE_ECONOMIE) === "1";
}

export function definirModeEconomie(actif: boolean) {
  if (actif) window.localStorage.setItem(CLE_ECONOMIE, "1");
  else window.localStorage.removeItem(CLE_ECONOMIE);
  window.localStorage.removeItem(CLE_REMPLACEMENTS);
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

const CLE_CACHE = "miam.menu_cache";

/** Ce qu'on envoie à l'API. Extrait pour servir aussi de signature du cache. */
function entreesMenu() {
  return {
    // Les favoris et les refus vivent dans leurs propres réserves, pas dans le
    // questionnaire : ils se collectent au fil de l'usage, pas à l'inscription.
    // On les fond ici plutôt que de les dupliquer dans les réponses.
    reponses: { ...lireReponses(), favoris: lireFavoris(), plats_bannis: lirePlatsBannis() },
    semaine: lireSemaine(),
    stock: stockComplet(),
    remplacements: lireRemplacements(),
    economie: modeEconomie(),
  };
}

interface CacheMenu {
  signature: string;
  quand: number;
  reponse: ReponseMenu;
}

/**
 * Le dernier menu obtenu, gardé en clair dans le navigateur.
 *
 * C'est la pièce qui rend la liste de courses utilisable **là où on l'utilise** :
 * au sous-sol d'un supermarché, sur une 4G saturée, un samedi matin. Sans ce
 * cache, `/courses` refait un appel réseau à chaque ouverture et n'affiche qu'un
 * écran crème vide — le produit tombe en panne précisément à l'endroit qui
 * justifie son prix.
 *
 * La signature est l'ensemble des entrées du calcul. Si elle correspond, le
 * contenu est exact et on peut peindre l'écran immédiatement, sans attendre le
 * réseau. Si elle diffère, le cache est périmé : on ne l'affiche que si le réseau
 * est vraiment tombé, et l'écran le dit alors franchement.
 */
function lireCacheMenu(): CacheMenu | null {
  if (typeof window === "undefined") return null;
  try {
    const brut = window.localStorage.getItem(CLE_CACHE);
    if (!brut) return null;
    const c = JSON.parse(brut) as CacheMenu;
    return c?.reponse?.menu ? c : null;
  } catch {
    return null;
  }
}

function ecrireCacheMenu(signature: string, reponse: ReponseMenu) {
  try {
    window.localStorage.setItem(
      CLE_CACHE,
      JSON.stringify({ signature, quand: Date.now(), reponse } satisfies CacheMenu)
    );
  } catch {
    // Quota dépassé : le cache est un confort, jamais une condition. On continue.
  }
}

export function useMenu() {
  const [data, setData] = useState<ReponseMenu | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);
  /**
   * Une requête est en vol, premier chargement compris. Les écrans s'en servent
   * pour désactiver les boutons et montrer que quelque chose se passe : sans ce
   * drapeau, « changer » ou « plus jamais » ne produisaient aucun retour visuel
   * pendant la regénération, et le bouton restait cliquable — donc cliqué deux fois.
   */
  const [occupe, setOccupe] = useState(true);
  /** On affiche un menu de cache faute de réseau. L'écran doit le dire. */
  const [horsLigne, setHorsLigne] = useState(false);

  const charger = useCallback(async (silencieux = false) => {
    const entrees = entreesMenu();
    const corps = JSON.stringify(entrees);
    // La signature du cache inclut l'état d'accès, la requête non.
    //
    // Sans cela, le cache gardait la version VERROUILLÉE du menu après un paiement : le
    // serveur retient les vingt-cinq lignes de la liste de courses pour un visiteur qui
    // n'a pas payé, et cette réponse-là restait en cache. L'écran des courses peignait
    // donc une liste vide instantanément, puis la vraie arrivait du réseau quelques
    // instants plus tard — ce qui se voyait, et se lisait comme une lenteur alors que
    // c'était une donnée périmée.
    const signature = `${corps}|${estDebloque() ? "debloque" : "verrouille"}`;
    setOccupe(true);
    if (!silencieux) setChargement(true);
    try {
      const r = await fetch("/api/menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: corps,
      });
      const json = await r.json();
      if (!r.ok) throw new Error(json.erreur ?? "Génération impossible");
      const reponse = json as ReponseMenu;
      setData(reponse);
      setErreur(null);
      setHorsLigne(false);
      ecrireCacheMenu(signature, reponse);

      // On note la semaine au passage : l'historique n'a besoin que de sa date,
      // le moteur étant déterministe.
      noterSemaine(
        lireSemaine(),
        reponse.menu,
        reponse.courses.resteAAcheter,
        reponse.magasin?.nom ?? null,
        Object.values(reponse.recettes).map((r) => r.titre)
      );
    } catch (e) {
      // Réseau tombé. Un menu de la veille vaut infiniment mieux qu'un écran vide
      // quand on est devant le rayon : on le montre, et on le signale.
      const cache = lireCacheMenu();
      if (cache) {
        setData(cache.reponse);
        setHorsLigne(true);
        setErreur(null);
      } else {
        setErreur((e as Error).message);
      }
    } finally {
      setChargement(false);
      setOccupe(false);
    }
  }, []);

  useEffect(() => {
    // Le cache d'abord, s'il correspond exactement : l'écran est peint avant même
    // que la requête ne parte, et le réseau ne fait plus que confirmer.
    const cache = lireCacheMenu();
    const exact =
      cache?.signature ===
      `${JSON.stringify(entreesMenu())}|${estDebloque() ? "debloque" : "verrouille"}`;
    if (cache && exact) {
      setData(cache.reponse);
      setChargement(false);
    }
    charger(Boolean(cache && exact));
  }, [charger]);

  return { data, erreur, chargement, occupe, horsLigne, recharger: () => charger(true) };
}

export { NOMS_JOURS as JOURS } from "./types";
