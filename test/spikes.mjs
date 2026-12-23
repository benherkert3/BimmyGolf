// Finds plateaus and pits with near-vertical sides in the elevation data (survey errors). node test/spikes.mjs
import fs from 'node:fs'; import { load } from './core.mjs';
const only = process.argv.slice(2), idx = JSON.parse(fs.readFileSync('public/courses/index.json'));
for (const id of only.length ? only : Object.keys(idx)) { const c = await load(id), { w, h, step } = c.grid, H = c.H, T = step * 1.15, comp = new Int32Array(w * h), out = []; let n = 0;
  // Split the ground wherever neighbours differ by more than a 49 degree slope; small islands are suspect.
  for (let s = 0; s < w * h; s++) { if (comp[s]) continue; n++; const q = [s]; comp[s] = n; let edge = false, sum = 0, rim = 0, rn = 0; for (let a = 0; a < q.length; a++) { const k = q[a], i = k % w, j = k / w | 0; sum += H[k]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + dx, y = j + dy; if (x < 0 || y < 0 || x >= w || y >= h) { edge = true; continue; } const m = y * w + x; if (Math.abs(H[m] - H[k]) > T) { rim += H[m] - H[k]; rn++; continue; } if (!comp[m]) { comp[m] = n; q.push(m); } } }
    if (q.length < w * h * .2 && rn) out.push([q.length, (rim / rn).toFixed(0) + 'm', [s % w, s / w | 0].join()]); }
  if (out.length) console.log(id, 'step', step, w + 'x' + h, out.sort((a, b) => b[0] - a[0]).slice(0, 6).map(o => o.join(' ')).join(' | '), out.length); }
