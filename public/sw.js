// Lightweight Service Worker for 3D Anatomy Studio
// - Cache-first for heavy immutable 3D models (.glb) & Draco decoders (/draco/*)
// - Network-first for HTML/JS/CSS/JSON so Vercel deployments always appear fresh
// - Never intercepts Firebase / Firestore API calls
const CACHE_NAME = 'anatomy3d-assets-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isHeavyStatic =
    url.pathname.endsWith('.glb') ||
    url.pathname.startsWith('/draco/') ||
    url.pathname.endsWith('.wasm');

  if (isHeavyStatic) {
    // Cache-first for instant repeat loads of 3D anatomy models (~0s second visit!)
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const fresh = await fetch(req);
        if (fresh && fresh.ok) {
          cache.put(req, fresh.clone());
        }
        return fresh;
      })
    );
    return;
  }

  // Network-first for app shell so updates deploy cleanly
  if (url.pathname === '/' || url.pathname.endsWith('.html') || url.pathname.endsWith('.json')) {
    event.respondWith(
      fetch(req).catch(() => caches.match(req))
    );
  }
});
