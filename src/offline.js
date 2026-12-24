// Playing without a signal, and living on the home screen. Only the website can do this; Claude's own page blocks it.
export const SITE = 'https://benherkert3.github.io/BimmyGolf/';
const CACHE = 'courses-1', has = 'serviceWorker' in navigator && 'caches' in self && !self.claude; let prompt = null, busy = null;
export const can = has && import.meta.env.PROD, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1, installed = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; dispatchEvent(new Event('installable')); }); addEventListener('appinstalled', () => { prompt = null; dispatchEvent(new Event('installable')); });
// A phone or tablet that has not got the game on its home screen yet. app: opened inside some other app, which cannot add it.
export const phone = ios || /Android/i.test(navigator.userAgent), app = ios ? !/Safari\//.test(navigator.userAgent) : /; wv\)/.test(navigator.userAgent), claude = !!self.claude || /claude/.test(location.hostname);
export const askable = () => !!prompt; export async function install() { const p = prompt; if (!p) return false; prompt = null; await p.prompt(); return (await p.userChoice)?.outcome === 'accepted'; }
export async function start() {
  if (!can) return; try { (await navigator.serviceWorker.register('./sw.js')).update().catch(() => { }); await navigator.serviceWorker.ready; const c = await caches.open(CACHE); // the first visit loads a course before the helper is running: keep that one too
    for (const e of performance.getEntriesByType('resource')) if (/\/courses\/(?!index)[\w-]+\.json$/.test(e.name) && !await c.match(e.name)) { const r = await fetch(e.name); if (r.ok) await c.put(e.name, r); } } catch { }
}
export const url = id => new URL(`courses/${id}.json`, document.baseURI).href;
export async function saved(ids) { if (!can) return 0; try { const k = new Set((await (await caches.open(CACHE)).keys()).map(r => r.url)); return ids.filter(id => k.has(url(id))).length; } catch { return 0; } }
export const saving = () => !!busy; export const stop = () => { if (busy) busy.off = true; };
// Every course, a few at a time. Can be stopped and carried on later.
export async function saveAll(ids, step) {
  if (busy) return; const me = busy = { off: false }; navigator.storage?.persist?.().catch(() => { }); try { const c = await caches.open(CACHE), k = new Set((await c.keys()).map(r => r.url)), left = ids.filter(id => !k.has(url(id))); let n = ids.length - left.length, bad = 0; step(n);
    await Promise.all(Array.from({ length: 4 }, async () => { for (let id; !me.off && bad < 3 && (id = left.shift());) { try { const r = await fetch(url(id)); if (!r.ok) throw 0; await c.put(url(id), r); step(++n); } catch { bad++; } } })); return n === ids.length ? 'done' : me.off ? 'stopped' : 'failed'; } catch { return 'failed'; } finally { busy = null; }
}
