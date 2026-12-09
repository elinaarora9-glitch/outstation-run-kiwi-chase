// Self-cleaning Service Worker: purges stale caches (e.g. outstation-run-kiwi-chase-v1)
// so redeployments on Vercel never serve stale index.html or mismatched hashed JS chunks!
const CACHE_NAME = 'outstation-run-kiwi-chase-v4';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Always use network-first for navigation and assets so new Vercel deploys load immediately
self.addEventListener('fetch', () => {
  // Pass through directly to network
});
