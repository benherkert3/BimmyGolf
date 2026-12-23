// Repairs survey errors in finished course files: blocks, pits and dead strips with near-vertical sides are refilled
// smoothly from the ground around them. Run after tools/build.mjs: node tools/repair-heights.mjs [course...]
import fs from 'node:fs'; import zlib from 'node:zlib'; import { load } from '../test/core.mjs';
const span = (q, f) => { let a = 1e9, b = -1; for (const k of q) { a = Math.min(a, f(k)); b = Math.max(b, f(k)); } return b - a + 1; };
const only = process.argv.slice(2), idx = JSON.parse(fs.readFileSync('public/courses/index.json'));
for (const id of only.length ? only : Object.keys(idx)) {
  const c = await load(id), { w, h, step, base, x0, y0 } = c.grid, H = Float64Array.from(c.H), T = step * 1.15, comp = new Int32Array(w * h), bad = new Uint8Array(w * h), notes = []; let n = 0;
  for (let s = 0; s < w * h; s++) { if (comp[s]) continue; n++; const q = [s]; comp[s] = n; let sum = 0, rim = 0, rn = 0;
    for (let a = 0; a < q.length; a++) { const k = q[a], i = k % w, j = k / w | 0; sum += H[k]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + dx, y = j + dy; if (x < 0 || y < 0 || x >= w || y >= h) continue; const m = y * w + x; if (Math.abs(H[m] - H[k]) > T) { rim += H[m] - H[k]; rn++; } else if (!comp[m]) { comp[m] = n; q.push(m); } } }
    if (q.length > w * h * .02 || !rn || Math.abs(rim / rn) < 8 || (c.sea !== undefined && sum / q.length < c.sea + .5 && Math.min(span(q, k => k % w), span(q, k => k / w | 0)) > 4)) continue; const near = Math.min(...c.holes.flatMap(o => o.line.map(p => Math.min(...q.filter((_, i) => i % 5 === 0).map(k => Math.hypot(x0 + k % w * step - p[0], y0 + (k / w | 0) * step - p[1]))))));
    notes.push(`${q.length} cells ${(rim / rn).toFixed(0)} m at ${s % w},${s / w | 0}, ${near | 0} m from a hole`); for (const k of q) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = k % w + dx, y = (k / w | 0) + dy; if (x >= 0 && y >= 0 && x < w && y < h) bad[y * w + x] = 1; } }
  if (!notes.length) continue; console.log(id, notes.join(' | '));
  // Grow good ground into the gap, then relax it until it is smooth.
  const B = []; for (let k = 0; k < w * h; k++) if (bad[k]) B.push(k); let open = new Set(B); const nb = k => { const i = k % w, j = k / w | 0, l = []; if (i) l.push(k - 1); if (i < w - 1) l.push(k + 1); if (j) l.push(k - w); if (j < h - 1) l.push(k + w); return l; };
  while (open.size) { const set = []; for (const k of open) { const g = nb(k).filter(m => !open.has(m)); if (g.length) set.push([k, g.reduce((a, m) => a + H[m], 0) / g.length]); } for (const [k, v] of set) { H[k] = v; open.delete(k); } }
  for (let t = 0; t < 400; t++) for (const k of B) { const g = nb(k); H[k] = g.reduce((a, m) => a + H[m], 0) / g.length; }
  const f = `public/courses/${id}.json`, o = JSON.parse(fs.readFileSync(f)), D = new Int16Array(w * h); for (let j = 0; j < h; j++) { let p = 0; for (let i = 0; i < w; i++) { const q = Math.round((H[j * w + i] - base) / .02) - 32000; if (q < -32768 || q > 32767) throw new Error('range'); D[j * w + i] = q - p; p = q; } }
  o.heights = zlib.deflateSync(Buffer.from(D.buffer), { level: 9 }).toString('base64'); fs.writeFileSync(f, JSON.stringify(o));
}
