// FB.VID: app installabile. Prima la rete (così è sempre aggiornata), la copia salvata solo se sei offline.
const CACHE = 'fbvid-v10';
const BASE = ['./', 'index.html', 'app.css?v=10', 'app.js?v=10', 'sala.js?v=10', 'banco.js?v=10', 'manifest.webmanifest', 'icone/icona-192.png', 'icone/icona-512.png'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || /\.(mp4|mp3)$/.test(u.pathname)) return;
  e.respondWith(fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then((x) => x.put(r, c)); } return res; }).catch(() => caches.match(r).then((m) => m || caches.match('index.html'))));
});
