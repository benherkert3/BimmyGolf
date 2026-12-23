import fs from 'node:fs';
import { Field, inflateGrid, SURF } from '../src/core/field.js';
import { Sim, launch } from '../src/core/physics.js';
import { CLUBS, makeShot, NEUTRAL, maxCarry } from '../src/core/clubs.js';
import { YD, rng } from '../src/core/rng.js';
export async function load(id) { const c = JSON.parse(fs.readFileSync(`public/courses/${id}.json`)); c.H = await inflateGrid(c.heights, c.grid); return c; }
if (process.argv[1]?.endsWith('core.mjs')) {
  const c = await load(process.argv[2] || 'rancho'); let t = performance.now(); const f = new Field(c, c.holes[0]);
  console.log('field ms', (performance.now() - t) | 0, 'grid', f.nx, f.nz, 'trees', f.trees.length, 'pin', f.pin, 'tee', f.teePos);
  // Flat test ground so club numbers are clean.
  const flat = { height: () => 0, slope: () => [0, 0], surface: () => flat.s, isWater: () => false, treesNear: () => null, pin: { x: 999, z: 999, y: 0 }, s: 'fairway' };
  const A = { ...NEUTRAL, power: 75.9 }, mid = () => .5;
  for (const k of CLUBS.slice(0, 13)) {
    const run = (surf, sw = {}, o = {}) => { flat.s = surf; const s = new Sim(flat, { random: mid }), b = makeShot({ x: 0, y: 0, z: 0 }, { power: 1, dev: 0, tempo: 0, ...sw }, { club: k, aim: 0, surf: 'fairway', attr: A, assist: 0, ...o }, mid); let apex = 0, carry = 0, land = 0; const sp = Math.hypot(b.vx, b.vy, b.vz);
      while (b.state === 'fly' || b.state === 'roll') { const e = s.step(b); apex = Math.max(apex, b.y); if (!carry && e?.startsWith?.('bounce')) { carry = -b.z; } if (!carry) land = Math.atan2(-b.vy, -b.vz) * 57.3; } return { sp, apex, carry: carry * YD, land, tot: -b.z * YD, side: b.x * YD, t: b.t }; };
    const a = run('fairway'), g = run('green'), r = run('fairway', { dev: .5 }), d = run('fairway', {}, { shape: -1 });
    console.log(k.id.padEnd(3), 'mph', (a.sp * 2.237).toFixed(0), 'apex ft', (a.apex * 3.28).toFixed(0), 'carry', a.carry.toFixed(0), 'land°', a.land.toFixed(0), 'total', a.tot.toFixed(0), 'green roll', (g.tot - g.carry).toFixed(1), '| dev .5 side', r.side.toFixed(0), '| draw side', d.side.toFixed(1), 't', a.t.toFixed(1));
  }
}
