// Guarda la app para que funcione sin conexión. Con conexión, siempre la última versión.
const CAJA = 'sin-humo-10';
const TODO = ['./', 'calculo.js', 'app.js', 'estilo.css', 'figtree.woff2', 'fondo.webp', 'pulmon-0.webp', 'pulmon-1.webp', 'pulmon-2.webp', 'pulmon-3.webp', 'pulmon-4.webp', 'entrada.js', 'manifest.webmanifest', 'icono-180.png', 'icono-192.png', 'icono-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CAJA).then(c => c.addAll(TODO)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CAJA).then(c => c.put(e.request, copia))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
