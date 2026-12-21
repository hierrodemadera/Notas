// Guarda la app en el dispositivo para que funcione sin internet.
const CACHE = 'notas-v24';
const FILES = ['./', './index.html', './data.json', './icon.png', './manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {})))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

// La página (index.html): primero internet, para tener siempre la última versión;
// si internet no responde en 3 s o no hay conexión, la copia guardada.
// Lo demás (icono, etc.): la copia guardada, y por detrás se actualiza.
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const page = r.mode === 'navigate' || /\/(index\.html)?$/.test(new URL(r.url).pathname);
  if (page) {
    e.respondWith(caches.open(CACHE).then(c => new Promise(done => {
      let ended = false;
      const fromCache = () => c.match(r, { ignoreSearch: true }).then(h => h || c.match('./index.html')).then(h => h || c.match('./'));
      const t = setTimeout(() => fromCache().then(h => { if (h && !ended) { ended = true; done(h); } }), 3000);
      fetch(r).then(res => {
        if (res.ok) c.put(r, res.clone());
        if (!ended) { ended = true; clearTimeout(t); done(res); }
      }).catch(() => fromCache().then(h => {
        if (!ended) { ended = true; clearTimeout(t); done(h || new Response('Sin conexión y sin copia guardada.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })); }
      }));
    })));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(r, { ignoreSearch: true });
    const net = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => hit || new Response('', { status: 504 }));
    return hit || net;
  }));
});
