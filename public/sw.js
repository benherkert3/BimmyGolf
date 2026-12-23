// Offline support: the page comes from the network when possible; everything else is cached after first use.
const V = 'bimmygolf-0.3.3', CORE = ['./', './courses/index.json', './manifest.webmanifest', './icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil((async () => {
  // Include the built script and style files, whose names change with every build, so one visit is enough to play offline.
  const page = await (await fetch('./', { cache: 'no-cache' })).text(), built = [...page.matchAll(/"(\.\/assets\/[^"]+)"/g)].map(m => m[1]);
  await (await caches.open(V)).addAll([...CORE, ...built]);
})()); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => /^(tour-card|bimmygolf)-/.test(n) && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const put = r => { if (r.ok) { const q = r.clone(); caches.open(V).then(c => c.put(e.request, q)); } return r; }, hashed = /\/assets\//.test(u.pathname);
  // Hashed files never change; pages and course files refresh whenever there is a connection.
  e.respondWith(hashed ? caches.match(e.request).then(m => m || fetch(e.request).then(put)) : fetch(e.request.mode === 'navigate' ? new Request(e.request.url, { cache: 'no-cache' }) : e.request).then(put).catch(() => caches.match(e.request, { ignoreSearch: true }).then(m => m || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
