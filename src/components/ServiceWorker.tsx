"use client";

import { useEffect } from "react";

/**
 * Enregistre le service worker. Sans lui, Android ne propose jamais
 * « Installer l'application », et l'ajout à l'écran d'accueil — la brique
 * de rétention du produit — ne peut pas exister.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Un échec d'enregistrement ne doit jamais casser la page.
    });
  }, []);

  return null;
}
