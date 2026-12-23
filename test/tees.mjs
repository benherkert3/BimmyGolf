// Every tee on every course must have a clear first 80 yards. Prints any tee that had to move, and any still blocked.
import fs from 'node:fs'; import { load } from './core.mjs'; import { Field } from '../src/core/field.js';
const only = process.argv.slice(2), idx = JSON.parse(fs.readFileSync('public/courses/index.json')); let bad = 0;
for (const id of only.length ? only : Object.keys(idx)) { const c = await load(id); for (const h of c.holes) { const f = new Field(c, h), t = f.teePos, m = Math.hypot(t.x - f.line[0][0], t.z - f.line[0][1]), b = f.blind(t.x, t.z), s = f.surface(t.x, t.z); if (b) bad++; if (b || m > 28 || s === 'water') console.log(id, h.n, 'par', h.par, h.yards + ' yd', b ? 'STILL BLOCKED' : `moved ${m.toFixed(0)} m`, 'on', s); } }
console.log(bad ? `${bad} blocked` : 'all tees clear'); process.exit(bad ? 1 : 0);
