const CACHE_PREFIX = 'wakachi-offline-';

self.addEventListener('install', () => {
  // Opt-in offline: do not auto-precache anything during install.
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // Always check cache-manifest.json over the network so updates are detected accurately.
  if (url.pathname.endsWith('/cache-manifest.json')) {
    return;
  }

  event.respondWith(
    (async () => {
      const cacheNames = await caches.keys();
      const activeCaches = cacheNames.filter((name) => name.startsWith(CACHE_PREFIX));
      if (activeCaches.length === 0) {
        return fetch(request);
      }

      for (const name of activeCaches) {
        const cache = await caches.open(name);
        const directMatch = await cache.match(request);
        if (directMatch) {
          return directMatch;
        }
        if (request.mode === 'navigate') {
          const scopeMatch =
            (await cache.match(self.registration.scope)) ??
            (await cache.match(new URL('./', self.registration.scope).href));
          if (scopeMatch) {
            return scopeMatch;
          }
        }
      }

      return fetch(request);
    })()
  );
});
