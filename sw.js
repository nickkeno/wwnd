// WWND offline support. Bump VERSION when you upload a new index.html.
const VERSION = 'wwnd-v4';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png',
  './data/matches.json', './data/current.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const fresh = (req, key) =>
  fetch(req)
    .then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(key || req, copy)); } return res; })
    .catch(() => caches.match(key || req, { ignoreSearch: true }));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Food lookups and live results: always ask the network (the app keeps its own copy of results).
  if (url.hostname.endsWith('openfoodfacts.org') || url.hostname === 'raw.githubusercontent.com') return;

  // The page itself and the results files: network first so updates show up, saved copy when offline.
  if (req.mode === 'navigate') { e.respondWith(fresh(req, './index.html')); return; }
  if (url.origin === location.origin && url.pathname.includes('/data/')) {
    e.respondWith(fresh(req, new URL('./data/' + url.pathname.split('/').pop(), self.registration.scope).href));
    return;
  }

  // Everything else (icons, fonts, scanner code): saved copy first, then the network, saving what comes back.
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }))
  );
});
