const CACHE_NAME = 'trika-v3';
const URLS_TO_CACHE = [
  '/',
  '/index.html',
  '/numbers.html',
  '/blitz.html',
  '/precision.html',
  '/survival.html',
  '/privacy.html',
  '/stats.js'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(URLS_TO_CACHE))
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
});

self.addEventListener('fetch', e => {
  // Other sites' files (fonts, statistics) go straight to the network.
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});
