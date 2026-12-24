// Makes golfers away from the main thread. A finished one is looked for first: on this device, then ready-made with the game. One that
// has to be modelled here is kept on the device afterwards, so the next visit does not wait for it.
import { assemble } from './figure.js';
import { pack, unpack, squeeze, unsqueeze } from './pack.js';
const KEEP = 24; let open; const db = () => open ??= new Promise(ok => { try { const q = indexedDB.open('bimmygolf-golfers', 1); q.onupgradeneeded = () => q.result.createObjectStore('g'); q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => ok(null); } catch { ok(null); } setTimeout(ok, 1500, null); }), done = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const shelf = async mode => (await db())?.transaction('g', mode).objectStore('g');
async function find({ key, ready }) {
  try { const s = await shelf('readonly'), v = s && await done(s.get(key)); if (v?.b) return unpack(await unsqueeze(v.b)); } catch (e) { console.warn('kept golfer', e); }
  if (ready) try { const r = await fetch(ready, { signal: AbortSignal.timeout(9000) }); if (r.ok) return unpack(await unsqueeze(new Uint8Array(await r.arrayBuffer()))); } catch (e) { console.warn('ready golfer', e); } return null;
}
async function keep(key, b) { try { const z = await squeeze(b), s = await shelf('readwrite'); if (!s) return; await done(s.put({ b: z, t: Date.now() }, key)); const l = await done((await shelf('readonly')).getAllKeys()); if (l.length > KEEP) { const t = await done((await shelf('readonly')).getAll()), old = l.map((k, i) => [k, t[i].t]).sort((x, y) => x[1] - y[1]).slice(0, l.length - KEEP), w = await shelf('readwrite'); for (const [k] of old) w.delete(k); } } catch (e) { console.warn('keeping a golfer', e); } }
const can = typeof DecompressionStream === 'function' && typeof CompressionStream === 'function';
self.onmessage = async e => { const { id, look, fine, key } = e.data; try { let parts = key && can ? await find(e.data) : null, b = null; const from = parts ? 'kept' : 'made'; if (!parts) { parts = assemble(look, fine); if (key && can) b = pack(parts); } const t = []; for (const p of parts) for (const k in p) if (p[k]?.buffer) t.push(p[k].buffer); self.postMessage({ id, parts, from }, [...new Set(t)]); if (b) keep(key, b); } catch (x) { self.postMessage({ id, error: String(x.stack || x) }); } };
