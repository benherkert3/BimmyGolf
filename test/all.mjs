// Runs every rules test, several at a time, longest first. node test/all.mjs [how many at once]
import { spawn } from 'node:child_process'; import os from 'node:os';
const LIST = 'career feet mini smooth swing idle music mouth lip weather tees size net match teams cup contest unlocks bets calls'.split(' '), at = Math.max(2, +process.argv[2] || Math.min(6, os.cpus().length >> 1)), t0 = Date.now(), bad = []; let next = 0;
const one = n => new Promise(ok => { const t = Date.now(), p = spawn(process.execPath, [`test/${n}.mjs`]); let out = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('close', code => { const s = ((Date.now() - t) / 1000).toFixed(1); if (code) { bad.push(n); console.log(`FAILED ${n} (${s} s, exit ${code})\n${out.slice(-3000)}`); } else console.log(`ok ${n} (${s} s) ${out.trim().split('\n').at(-1).slice(0, 140)}`); ok(); }); });
await Promise.all(Array.from({ length: at }, async () => { while (next < LIST.length) await one(LIST[next++]); }));
console.log(bad.length ? `FAILED: ${bad.join(', ')}` : `all ${LIST.length} passed in ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(bad.length ? 1 : 0);
