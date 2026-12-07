// Offline-Cache für die installierte App (GitHub-Seite). Wird von scripts/build.mjs erzeugt:
// Die Version ändert sich mit jedem Build, dadurch lädt der Browser Updates automatisch nach.
const VERSION = 'b305c205d629';
const CACHE = `schiesstagebuch-${VERSION}`;
const ASSETS = [
  './',
  './index.html',
  './Schiesstagebuch.html',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('schiesstagebuch-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Zuerst aus dem Cache (sofort, auch ohne Netz); Seitenaufrufe ohne Treffer -> Netz, sonst App-Seite.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).catch(() =>
      req.mode === 'navigate' ? caches.match('./Schiesstagebuch.html') : Response.error()
    ))
  );
});
