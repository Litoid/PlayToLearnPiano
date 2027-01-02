// made by alienGraphs | Offline-first PWA Service Worker caching Pianator shell and 37+ song bundle

// ===== CACHE CONFIG =====
const CACHE_NAME = 'pianator-offline-v10';
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/assets/main.js',
  '/assets/main.css',
];

// ===== INSTALL & PRECACHE =====
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

// ===== ACTIVATE & CLEANUP =====
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// ===== FETCH STRATEGY =====
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Bypass cross-origin cloud sync / Firebase APIs and local health checks
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return;
  }

  // Navigation and app bundles: network-first with instant offline cache fallback
  if (req.mode === 'navigate' || url.pathname.startsWith('/assets/')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            const cacheKey = req.mode === 'navigate' ? '/index.html' : req;
            caches.open(CACHE_NAME).then((c) => c.put(cacheKey, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(req.mode === 'navigate' ? '/index.html' : req).then((cached) => cached || caches.match('/'))
        )
    );
    return;
  }

  // Static icons & manifest: cache-first with background refresh
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
