// Service worker minimal.
//
// Son seul rôle aujourd'hui : rendre le site installable sur l'écran d'accueil.
// Sur Android, sans service worker, le navigateur ne propose jamais « Installer
// l'application » — et sans écran d'accueil, pas de notifications plus tard.
//
// Il ne met rien en cache agressivement : le menu et les prix doivent rester frais.
// Seules les photos de plats, immuables une fois générées, sont conservées.

const CACHE_PHOTOS = "miam-plats-v1";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((noms) =>
        Promise.all(noms.filter((n) => n !== CACHE_PHOTOS).map((n) => caches.delete(n)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);

  // Uniquement les photos de plats, et uniquement en GET même origine.
  if (
    e.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    !url.pathname.startsWith("/plats/")
  ) {
    return;
  }

  e.respondWith(
    caches.open(CACHE_PHOTOS).then(async (cache) => {
      const enCache = await cache.match(e.request);
      if (enCache) return enCache;
      const reponse = await fetch(e.request);
      if (reponse.ok) cache.put(e.request, reponse.clone());
      return reponse;
    })
  );
});
