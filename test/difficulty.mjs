// Turns balance.mjs output (stdin) into the DIFF table in src/core/season.js.
import fs from 'node:fs'; const idx = JSON.parse(fs.readFileSync('public/courses/index.json')), m = {};
for (const l of fs.readFileSync(0, 'utf8').split('\n')) { const id = l.split(' ')[0]; if (!idx[id]) continue; for (const x of l.matchAll(/(Rookie|Pro)\/(good|avg) ([+-]?\d+) .*?blowups (\d+)/g)) (m[id] ||= []).push(+x[3] - x[4] * 2); }
const avg = a => a.reduce((x, y) => x + y, 0) / a.length, M = avg(Object.values(m).map(avg)), out = {};
for (const id in idx) { const c = idx[id], par70 = (c.yards / c.par - 100) * .09; out[id] = +Math.max(2.6, Math.min(8, 5.6 + (avg(m[id]) - M) * .34 + par70 * .5)).toFixed(1); }
console.error('mean', M.toFixed(2)); console.log(JSON.stringify(out).replaceAll('"', '').replaceAll(',', ', ').replaceAll(':', ': '));
