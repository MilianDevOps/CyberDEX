const CACHE_NAME = 'cyberdex-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/TemplateData/style.css',
  '/TemplateData/favicon.ico',
  '/manifest.webmanifest',
];

self.addEventListener('install', (e) => {
  console.log('[CyberDEX SW] Install');
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  console.log('[CyberDEX SW] Activate');
  e.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  // Network-first for game data files (they're large and may update)
  if (e.request.url.includes('/Build/')) {
    e.respondWith(
      fetch(e.request)
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
          return response;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }

  // Cache-first for static assets
  e.respondWith(
    caches.match(e.request).then((cached) => {
      return cached || fetch(e.request).then((response) => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
        return response;
      });
    })
  );
});
