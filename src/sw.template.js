// Offline-Cache für die installierte App (GitHub-Seite). Wird von scripts/build.mjs erzeugt:
// Die Version ändert sich mit jedem Build; die App-Seite kommt bei Netz immer frisch vom Server.
const VERSION = '__VERSION__';
const CACHE = `schiesstagebuch-${VERSION}`;
const ASSETS = [
  './',
  './index.html',
  './Schiesstagebuch.html',
  './manifest.webmanifest',
  './icons/icon.svg',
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

// App-Seite: zuerst aus dem Netz (Updates sofort sichtbar), offline aus dem Cache.
// Übrige Dateien (Icons, Manifest): zuerst aus dem Cache.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // Update-Prüfung der App: immer direkt vom Server, nie aus dem Cache
  if (url.pathname.endsWith('/version.json')) return;
  // Stammdaten-Vorlage: nur online, immer der aktuelle Stand (nicht im Offline-Cache)
  if (url.pathname.includes('/vorlagen/')) return;
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');
  if (isPage) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('./Schiesstagebuch.html')))
    );
    return;
  }
  event.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
});
