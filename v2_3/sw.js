// Rapportappen – service worker
// Nätverk först (så nya versioner alltid slår igenom när du har uppkoppling),
// med cache som reserv när du är offline eller har dålig täckning.
// Höj VERSION vid behov för att tvinga fram en ren cache.
const VERSION = '2026-12-19-1';
const CACHE = 'rapportappen-' + VERSION;
const PRECACHE = ['./', './index.html', './manifest.json', './icon-180.png'];
const NETWORK_TIMEOUT_MS = 4000;

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then(cache =>
      Promise.all(PRECACHE.map(url =>
        fetch(url, {cache: 'no-store'})
          .then(res => { if (res.ok) return cache.put(url, res); })
          .catch(() => {})
      ))
    )
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // kartrutor, sökning m.m. hanteras som vanligt

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await Promise.race([
        fetch(req, {cache: 'no-store'}),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), NETWORK_TIMEOUT_MS))
      ]);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const cached = await cache.match(req, {ignoreSearch: true});
      if (cached) return cached;
      if (req.mode === 'navigate') {
        const home = await cache.match('./index.html') || await cache.match('./');
        if (home) return home;
      }
      return new Response('Offline', {status: 503, statusText: 'Offline'});
    }
  })());
});
