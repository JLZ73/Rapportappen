// Rapportappen – Service Worker
// Enda uppgift: se till att index.html (och de f\u00e5 sm\u00e5 st\u00f6dfilerna) alltid
// finns tillg\u00e4ngliga offline efter f\u00f6rsta bes\u00f6ket, oavsett n\u00e4tverksl\u00e4ge.
// R\u00f6r INTE anrop till andra dom\u00e4ner (kartrutor, s\u00f6kning m.m.) \u2013 de ska
// fortsätta bete sig precis som vanligt (funka online, misslyckas tydligt offline).

const CACHE_NAME = 'rapportappen-shell-v1';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon.png',
  './icon-192.png',
  './icon-180.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Bara hantera GET-anrop till v\u00e5rt eget ursprung (appskalet). Allt annat
  // (OpenStreetMap, Esri, Nominatim, ev. framtida tj\u00e4nster) l\u00e4mnas helt
  // or\u00f6rt och g\u00e5r direkt till n\u00e4tverket som vanligt.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return resp;
        })
        .catch(() => cached); // offline och inget i cache \u2013 ger tillbaka det vi hade (kan vara undefined)

      // Cache-f\u00f6rst f\u00f6r direkt offline-svar, men uppdaterar cachen i
      // bakgrunden n\u00e4r n\u00e4t finns s\u00e5 appen h\u00e5lls f\u00e4rsk vid n\u00e4sta bes\u00f6k.
      return cached || networkFetch;
    })
  );
});
