"use client";

import { stockage } from "./stockage";

const CLE_VISITEUR = "miam.visiteur";
const CLE_SOURCE = "miam.source";
const CLE_ENVOYEES = "miam.etapes";

export type Etape =
  | "visite"
  | "magasin"
  | "questionnaire"
  | "menu"
  | "mur"
  | "essai"
  | "paiement";

/**
 * Le suivi du tunnel, côté navigateur.
 *
 * Un identifiant anonyme tiré au premier passage, le lien du clippeur s'il y en a
 * un, et une étape envoyée une seule fois. Rien de plus : ni cookie tiers, ni
 * empreinte de navigateur, ni donnée personnelle — donc aucune bannière à afficher.
 *
 * Le `?s=` de l'URL est le lien tracké du créateur (PRD section 7). Il est capturé
 * dès la première page et conservé : c'est lui qui dira quel clippeur a amené un
 * payeur, et donc combien lui verser.
 */
function identifiant(): string {
  let id = stockage.getItem(CLE_VISITEUR);
  if (!id) {
    id = crypto.randomUUID();
    stockage.setItem(CLE_VISITEUR, id);
  }
  return id;
}

export function capterSource() {
  if (typeof window === "undefined") return;
  const s = new URLSearchParams(window.location.search).get("s");
  // Le premier lien gagne : si quelqu'un revient par un autre créateur, c'est
  // celui qui l'a fait découvrir le produit qui doit être crédité.
  if (s && !stockage.getItem(CLE_SOURCE)) {
    stockage.setItem(CLE_SOURCE, s.slice(0, 64));
  }
}

export function suivre(etape: Etape) {
  if (typeof window === "undefined") return;

  try {
    const deja: string[] = JSON.parse(stockage.getItem(CLE_ENVOYEES) ?? "[]");
    if (deja.includes(etape)) return;
    stockage.setItem(CLE_ENVOYEES, JSON.stringify([...deja, etape]));

    const corps = JSON.stringify({
      etape,
      visiteur: identifiant(),
      source: stockage.getItem(CLE_SOURCE) ?? undefined,
      magasin: JSON.parse(stockage.getItem("miam.reponses") ?? "{}")?.magasin,
    });

    // `sendBeacon` survit à une navigation immédiate — c'est exactement le cas
    // du questionnaire, où l'on change d'écran dans la foulée du clic.
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/evenement", new Blob([corps], { type: "application/json" }));
    } else {
      fetch("/api/evenement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: corps,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Le suivi ne doit jamais casser le produit.
  }
}
