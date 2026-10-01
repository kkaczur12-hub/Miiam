"use client";

import { useCallback, useEffect, useState } from "react";
import { resilier, synchroniserAcces } from "./menu-client";

/**
 * Le compte, côté navigateur.
 *
 * **Pourquoi un compte plutôt qu'un e-mail seul.** Tout l'état du produit vivait dans le
 * localStorage — réponses, favoris, plats refusés, placard, historique. Cela marche pour
 * une personne sur un téléphone, et cela perd tout au changement d'appareil ou au
 * nettoyage du navigateur, c'est-à-dire précisément le jour où quelqu'un revient. Le
 * début de l'essai était dans le même panier : il suffisait de vider le localStorage pour
 * s'offrir trois jours de plus, indéfiniment.
 *
 * **Le serveur devient l'autorité, le local reste le miroir.** Une inscription ou une
 * connexion réussie recopie l'accès dans le localStorage et le cookie, parce que c'est ce
 * que lisent tous les écrans existants. Ce n'est pas une duplication de complaisance :
 * c'est ce qui permet au produit de rester utilisable hors réseau, sans que le miroir
 * puisse jamais accorder plus que ce que le serveur a accordé.
 */

export interface EtatCompte {
  connecte: boolean;
  email: string;
  debloque: boolean;
  abonnement: string | null;
  abonnementActif: boolean;
  essaiDebut: string | null;
}

const ABSENT: EtatCompte = {
  connecte: false,
  email: "",
  debloque: false,
  abonnement: null,
  abonnementActif: false,
  essaiDebut: null,
};

interface ReponseCompte {
  connecte: boolean;
  email?: string;
  debloque?: boolean;
  abonnement?: string | null;
  abonnement_actif?: boolean;
  essai_debut?: string | null;
  erreur?: string;
  code?: string;
}

function versEtat(j: ReponseCompte): EtatCompte {
  if (!j.connecte) return ABSENT;
  return {
    connecte: true,
    email: j.email ?? "",
    debloque: Boolean(j.debloque),
    abonnement: j.abonnement ?? null,
    abonnementActif: Boolean(j.abonnement_actif),
    essaiDebut: j.essai_debut ?? null,
  };
}

export type Issue = { ok: true; etat: EtatCompte } | { ok: false; message: string; code?: string };

async function appeler(corps: Record<string, unknown>): Promise<Issue> {
  try {
    const r = await fetch("/api/compte", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corps),
    });
    const j = (await r.json()) as ReponseCompte;
    if (!r.ok) return { ok: false, message: j.erreur ?? "Quelque chose n'a pas marché.", code: j.code };
    const etat = versEtat(j);

    // Le miroir local : c'est lui que lisent les écrans, et il ne peut accorder que ce
    // que le serveur vient d'accorder — ni plus, ni moins.
    synchroniserAcces(etat);

    return { ok: true, etat };
  } catch {
    return {
      ok: false,
      message: "Pas de réseau. Vérifie ta connexion et réessaie.",
      code: "reseau",
    };
  }
}

export function inscrire(email: string, motDePasse: string) {
  return appeler({ action: "inscription", email, motDePasse });
}

export function connecter(email: string, motDePasse: string) {
  return appeler({ action: "connexion", email, motDePasse });
}

export async function deconnecter(): Promise<void> {
  try {
    await fetch("/api/compte", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "deconnexion" }),
    });
  } catch {
    // Même si l'appel échoue, on efface le miroir local : rester « connecté » à l'écran
    // après avoir cliqué sur « se déconnecter » est la pire des deux issues.
  }
  resilier();
}

/** L'état du compte, lu une fois au montage. `pret` distingue « pas connecté » de « on ne sait pas encore ». */
export function useCompte() {
  const [etat, setEtat] = useState<EtatCompte>(ABSENT);
  const [pret, setPret] = useState(false);

  const relire = useCallback(async () => {
    try {
      const r = await fetch("/api/compte");
      const e = versEtat((await r.json()) as ReponseCompte);
      synchroniserAcces(e);
      setEtat(e);
    } catch {
      setEtat(ABSENT);
    } finally {
      setPret(true);
    }
  }, []);

  useEffect(() => {
    relire();
  }, [relire]);

  return { ...etat, pret, relire };
}

export const LONGUEUR_MOT_DE_PASSE_MIN = 8;
