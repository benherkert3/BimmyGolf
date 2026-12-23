// The "Lipped out" message must show only when the ball stays out of the hole.
import fs from 'node:fs';
import { Sim } from '../src/core/physics.js';
const src = fs.readFileSync('src/play.js', 'utf8'), body = src.match(/\n  lipped\(b, pin\) \{ return (.*); \}/)[1], lipped = new Function('b', 'pin', `return ${body}`);
const pin = { x: 0, z: 0, y: 0 }, flat = { height: () => 0, slope: () => [0, 0], surface: () => 'green', isWater: () => false, inBounds: () => true, treesNear: () => null, pin };
let n = 0, touched = 0, dropped = 0, said = 0, wrong = 0, missed = 0, old = 0;
for (let v = .6; v < 3.6; v += .05) for (let off = -.075; off <= .075; off += .0025) {
  const s = new Sim(flat, { random: () => .5 }), b = { x: off, z: 1.2, y: .0214, vx: 0, vy: 0, vz: -v, wx: 0, wy: 0, wz: 0, state: 'roll', t: 0 }; let rim = null, msg = false, lip = false;
  for (let i = 0; i < 60000 && b.state === 'roll'; i++) { const e = s.step(b); if (e === 'lip') { rim = b; lip = true; } if (rim === b && lipped(b, pin)) { rim = null; msg = true; } }
  n++; if (lip) { touched++; if (b.state === 'holed') { dropped++; old++; } } if (msg) { said++; if (b.state === 'holed') wrong++; } if (lip && b.state !== 'holed' && !msg) missed++;
}
console.log({ putts: n, touchedRim: touched, touchedThenDropped: dropped, messageShown: said, messageOnHoledPutt: wrong, lipOutWithoutMessage: missed, oldCodeWouldHaveBeenWrong: old });
if (wrong || missed || !dropped || !said) { console.error('FAIL'); process.exit(1); } console.log('ok');
