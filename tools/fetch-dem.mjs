// Fetch public terrarium elevation tiles (zoom 15) covering each site, 12 at a time.
import fs from 'node:fs';
import { SITES } from './courses.mjs';
const Z = 15, N = 2 ** Z;
export const tx = lon => (lon + 180) / 360 * N;
export const ty = lat => { const s = Math.asinh(Math.tan(lat * Math.PI / 180)); return (1 - s / Math.PI) / 2 * N; };
const want = new Set();
for (const { lat, lon, r } of Object.values(SITES)) {
  const R = r + 1000, dla = R / 111320, dlo = dla / Math.cos(lat * Math.PI / 180);
  for (let x = Math.floor(tx(lon - dlo)); x <= Math.floor(tx(lon + dlo)); x++)
    for (let y = Math.floor(ty(lat + dla)); y <= Math.floor(ty(lat - dla)); y++) want.add(`${x}_${y}`);
}
const todo = [...want].filter(k => !fs.existsSync(`tools/cache/dem/${k}.png`));
console.log('tiles', want.size, 'to fetch', todo.length);
let bytes = 0, fail = 0;
await Promise.all(Array.from({ length: 12 }, async () => {
  for (let k; (k = todo.pop());) {
    const [x, y] = k.split('_');
    try {
      const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`, { signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error(r.status);
      const b = Buffer.from(await r.arrayBuffer()); bytes += b.length; fs.writeFileSync(`tools/cache/dem/${k}.png`, b);
    } catch (e) { fail++; console.log('fail', k, e.message); }
  }
}));
console.log('done MB', (bytes / 1e6).toFixed(1), 'failed', fail);
