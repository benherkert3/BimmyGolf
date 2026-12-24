// The labels in the score circles: short, and never the same for two people.  node test/initials.mjs
import { initials } from '../src/core/initials.js';
let bad = 0; const is = (l, want) => { const g = initials(l).join(' '); if (g !== want) { bad++; console.log(`FAIL ${l.join(', ')}: ${g}, not ${want}`); } };
is(['Bimmy', 'Herk'], 'B H'); is(['Bimmy', 'Bimmy 2'], 'B B2'); is(['Bimmy', 'Bob'], 'Bi Bo'); is(['Bimmy', 'Bimmy 2', 'Bill Craps', 'Bill Craps 2'], 'Bm Bm2 Bl Bl2'); is(['Ben', 'Ben', 'Ben 2'], 'B B3 B2'); is(['Bob', 'Bio', 'Bix'], 'Bo Bo2 Bx'); is(['', 'ann', 'Anna'], '? A Aa');
const bits = ['B', 'b', 'Bi', 'Bim', 'Bimmy', 'Bill Craps', 'Bob', 'Ann', 'Anna', 'ann', '', ' ', 'É', '7', '7 2', '😀 Al', '😀 Bo', 'Player 123', 'O 12'], pool = bits.flatMap(n => [n, n + ' 2', n + ' 3']); let n = 0, long = 0;
for (let i = 0; i < 40000; i++) { const l = Array.from({ length: 2 + i % 3 }, () => pool[Math.random() * pool.length | 0]), r = initials(l); n++; long = Math.max(long, ...r.map(x => [...x].length)); if (new Set(r).size !== l.length || r.some(x => !x.trim())) { bad++; if (bad < 6) console.log('FAIL', JSON.stringify(l), r); } }
if (long > 4) { bad++; console.log('FAIL a label of', long); } console.log(bad ? bad + ' FAIL' : `initials: ${n} line-ups, every label different, ${long} characters at most`); process.exit(bad ? 1 : 0);
