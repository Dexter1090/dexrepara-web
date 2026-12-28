/* Primero internet; si no hay, lo último guardado. Los videos nunca pasan por aquí. */
const CAJA = 'dexrepara-0.2.0';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CAJA).then(c => c.addAll(['./', 'estilo.css', 'app.js', 'admin.js', 'guias.json', 'logo.svg', 'logo-oscuro.svg', 'letra/Regular.woff2', 'letra/Bold.woff2']))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('dexrepara-') && x !== CAJA).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !(u.href.startsWith(registration.scope) || u.origin === 'https://guias.dexrepara.workers.dev' && /^\/a\/\w+\.jpg$/.test(u.pathname)) || /\.(mp4|webm|mov)$/i.test(u.pathname) || e.request.headers.has('range')) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CAJA).then(c => c.put(e.request, copia))); }
    return r;
  }).catch(async () => (await caches.match(e.request)) || (e.request.mode === 'navigate' && await caches.match('./')) || Response.error()));
});
