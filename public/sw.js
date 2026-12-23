// Offline support. The build fills in BUILD and FILES, so each version saves exactly the files it needs, all or nothing.
const BUILD = '__BUILD__', FILES = ['__FILES__'], V = 'bimmygolf-' + BUILD, COURSES = 'courses-1'; // courses outlive an update; rename this if their format ever changes
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil((async () => {
  const c = await caches.open(V); await c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' }))); const page = await (await c.match('./')).text(), main = FILES.find(f => /assets\/index-.*\.js$/.test(f));
  if (!main || !page.includes(main.slice(2))) { await caches.delete(V); throw new Error('The site is being updated'); } // the page and this file are from different versions: try again on the next visit
})()); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  const keep = await caches.open(COURSES); for (const n of await caches.keys()) { if (!/^(tour-card|bimmygolf)-/.test(n) || n === V) continue; const old = await caches.open(n); for (const q of await old.keys()) if (/\/courses\/(?!index)/.test(q.url) && !await keep.match(q)) await keep.put(q, await old.match(q)).catch(() => { }); await caches.delete(n); }
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin || /\/lan\//.test(u.pathname)) return;
  const page = q.mode === 'navigate', hashed = /\/assets\//.test(u.pathname), course = /\/courses\/(?!index)/.test(u.pathname), from = page ? './' : q, old = () => caches.match(from, { ignoreSearch: true });
  // Pages are only ever saved together with their files, above. A saved page without its script would never open.
  const get = async () => { const r = await fetch(page ? new Request(q.url, { cache: 'no-cache' }) : q); if (r.ok && r.status === 200 && (hashed || course)) { const w = r.clone(); e.waitUntil(caches.open(course ? COURSES : V).then(c => c.put(q, w)).catch(() => { })); } return r; };
  if (hashed) return e.respondWith(old().then(m => m || get()));
  // Everything else is fetched fresh, but a saved copy steps in when there is no signal, or one too weak to be useful.
  e.respondWith((async () => { const net = get(), slow = new Promise(r => setTimeout(r, page ? 4000 : 2500)).then(old), r = await Promise.race([net.catch(() => null), slow.then(m => m || net.catch(() => null))]); if (r && (r.ok || r.status < 500)) return r; return await old() || r || Response.error(); })());
});
