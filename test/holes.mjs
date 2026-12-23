// Every hole on every course must build a sane playing field: tee, pin, dry line of play.
import fs from 'node:fs'; import { load } from './core.mjs'; import { Field } from '../src/core/field.js';
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(JSON.parse(fs.readFileSync('public/courses/index.json')));
let bad = 0;
for (const id of ids) { const c = await load(id); let t = performance.now(), msg = [], tr = [];
  for (const h of c.holes) { const f = new Field(c, h), p = f.surface(f.pin.x, f.pin.z), t = f.surface(f.teePos.x, f.teePos.z), mid = h.par > 3 ? f.surface(...f.line[1]) : 'fairway'; tr.push(f.trees.length);
    const [sx, sz] = f.slope(f.pin.x, f.pin.z), s = Math.hypot(sx, sz); let nan = f.H.some(v => !isFinite(v));
    if (p !== 'green' || !['tee', 'fairway'].includes(t) || ['water', 'ob', 'deep'].includes(mid) || s > .05 || nan) { bad++; msg.push(`${h.n}: pin ${p} tee ${t} turn ${mid} slope ${(s * 100).toFixed(1)}% ${nan ? 'NaN' : ''}`); } }
  console.log(id.padEnd(11), ((performance.now() - t) / 18 | 0) + 'ms/hole', 'trees', Math.min(...tr) + '-' + Math.max(...tr), msg.join(' | ') || 'ok'); }
console.log(bad, 'holes to look at');
