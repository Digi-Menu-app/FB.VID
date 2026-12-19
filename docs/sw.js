// FB.VID: app installabile. Prima la rete (così è sempre aggiornata), la copia salvata solo se sei offline.
const CACHE = 'fbvid-v33';
const BASE = ['./', 'index.html', 'classica.html', 'sede/', 'sede/index.html', 'sede/sede.css?v=2', 'sede/app.js?v=2', 'sede/mondo.js?v=2', 'sede/lib/three.module.min.js', 'sede/m/Persona.glb', 'app.css?v=32', 'app.js?v=32', 'sala.js?v=32', 'banco.js?v=32', 'sede.js?v=32', 'manifest.webmanifest', 'icone/icona-192.png', 'icone/icona-512.png'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || /\.(mp4|mp3)$/.test(u.pathname)) return;
  // la pagina si scarica sempre fresca (niente copie vecchie del browser): gli aggiornamenti arrivano subito
  const fresca = r.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('.html');
  e.respondWith(fetch(fresca ? new Request(r, { cache: 'no-store' }) : r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then((x) => x.put(r, c)); } return res; }).catch(() => caches.match(r).then((m) => m || caches.match(u.pathname.includes('/sede/') ? 'sede/index.html' : 'classica.html'))));
});

// notifiche dagli agenti
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch { d = { titolo: 'FB.VID', testo: e.data?.text() || '' }; }
  e.waitUntil(self.registration.showNotification(d.titolo || 'FB.VID', { body: d.testo || '', icon: 'icone/icona-192.png', badge: 'icone/icona-192.png', data: { pagina: d.pagina || 'produzioni' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL('./sede/', self.registration.scope).href; // le notifiche aprono la Sede
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => { const c = l.find((x) => x.url.startsWith(self.registration.scope)); return c ? c.focus().then(() => c.navigate(url)) : clients.openWindow(url); }));
});
