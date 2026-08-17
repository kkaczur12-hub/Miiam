// Service worker.
//
// Deux rôles, et deux seulement.
//
// 1. Rendre le site installable sur l'écran d'accueil. Sur Android, sans service
//    worker, le navigateur ne propose jamais « Installer l'application ».
//
// 2. **Que la liste de courses s'ouvre en magasin.** C'est le lieu d'usage réel du
//    produit : un sous-sol de supermarché, une 4G saturée, un samedi matin. Sans
//    cache de la page et de ses fichiers, `/courses` n'affiche rien du tout — le
//    produit tombe en panne exactement là où il devait servir. Le contenu du menu,
//    lui, est gardé à part dans le localStorage (voir `menu-client.ts`).
//
// Ce qui n'est jamais mis en cache : les appels à `/api/`. Les prix, le menu et la
// liste doivent rester frais, et une réponse d'API périmée servie en silence est
// pire qu'une erreur franche.

const CACHE_PHOTOS = "miam-plats-v1";
const CACHE_FICHIERS = "miam-fichiers-v1";
const CACHE_PAGES = "miam-pages-v1";
const ACTUELS = [CACHE_PHOTOS, CACHE_FICHIERS, CACHE_PAGES];

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((noms) =>
        Promise.all(noms.filter((n) => !ACTUELS.includes(n)).map((n) => caches.delete(n)))
      )
      .then(() => self.clients.claim())
  );
});

/** Cache d'abord : pour ce qui ne change jamais sans changer de nom. */
async function cacheDAbord(requete, nomCache) {
  const cache = await caches.open(nomCache);
  const enCache = await cache.match(requete);
  if (enCache) return enCache;
  const reponse = await fetch(requete);
  if (reponse.ok) cache.put(requete, reponse.clone());
  return reponse;
}

/**
 * Réseau d'abord, cache en secours : pour les pages.
 *
 * L'ordre compte. Les prix et le menu doivent être frais quand le réseau est là ;
 * le cache n'est qu'un filet, et il ne se déploie que si la requête échoue vraiment.
 */
async function reseauDAbord(requete, nomCache, repli) {
  const cache = await caches.open(nomCache);
  try {
    const reponse = await fetch(requete);
    if (reponse.ok) cache.put(requete, reponse.clone());
    return reponse;
  } catch (erreur) {
    const enCache = await cache.match(requete);
    if (enCache) return enCache;
    if (repli) {
      const secours = await cache.match(repli);
      if (secours) return secours;
    }
    throw erreur;
  }
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);

  // Jamais de cache hors GET même origine, et jamais sur l'API.
  if (
    e.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/")
  ) {
    return;
  }

  // Les photos de plats : immuables une fois générées.
  if (url.pathname.startsWith("/plats/")) {
    e.respondWith(cacheDAbord(e.request, CACHE_PHOTOS));
    return;
  }

  // Les fichiers de build de Next : le nom contient un condensat, donc un fichier
  // donné ne change jamais de contenu. Cache d'abord sans réserve.
  if (url.pathname.startsWith("/_next/static/")) {
    e.respondWith(cacheDAbord(e.request, CACHE_FICHIERS));
    return;
  }

  // Les images de marque, les logos d'enseignes et le manifeste.
  //
  // Le chemin était `/enseignes/`, qui n'existe pas : les logos sont servis depuis
  // `/logos/`. La règle ne mettait donc rien en cache, et les neuf logos d'enseignes
  // manquaient hors réseau — au sous-sol d'un supermarché, le comparateur et la grille de
  // magasins affichaient des cases vides. C'est précisément le lieu où cette application
  // doit fonctionner.
  if (
    url.pathname.startsWith("/marque/") ||
    url.pathname.startsWith("/logos/") ||
    url.pathname === "/manifest.webmanifest"
  ) {
    e.respondWith(cacheDAbord(e.request, CACHE_FICHIERS));
    return;
  }

  // Les pages. `/courses` se replie sur elle-même, et à défaut sur `/menu` :
  // les deux écrans lisent le même menu en localStorage.
  if (e.request.mode === "navigate") {
    e.respondWith(reseauDAbord(e.request, CACHE_PAGES, "/menu"));
    return;
  }
});
