// Clubs and how a swing becomes a launch.
import { launch, speedFor } from './physics.js';
import { SURF } from './field.js';
import { clamp, lerp, YD } from './rng.js';
const D = Math.PI / 180;
// carry in yards for a tour-average player, launch in degrees, spin in rpm
export const CLUBS = [
  { id: 'D',  name: 'Driver',         carry: 282, la: 11.5, rpm: 2600, err: 1.12, lie: 1.9 },
  { id: '3W', name: '3 wood',         carry: 252, la: 11.5, rpm: 3500, err: 1.05, lie: 1.45 },
  { id: '5W', name: '5 wood',         carry: 234, la: 13,   rpm: 4100, err: 1.02, lie: 1.3 },
  { id: '4H', name: '4 hybrid',       carry: 219, la: 13.5, rpm: 4500, err: 1,    lie: 1.12 },
  { id: '5i', name: '5 iron',         carry: 201, la: 14,   rpm: 5200, err: .98,  lie: 1.15 },
  { id: '6i', name: '6 iron',         carry: 188, la: 15.5, rpm: 6000, err: .95,  lie: 1.1 },
  { id: '7i', name: '7 iron',         carry: 175, la: 17.5, rpm: 6900, err: .92,  lie: 1.05 },
  { id: '8i', name: '8 iron',         carry: 162, la: 19.5, rpm: 7700, err: .9,   lie: 1 },
  { id: '9i', name: '9 iron',         carry: 149, la: 22,   rpm: 8400, err: .87,  lie: 1 },
  { id: 'PW', name: 'Pitching wedge', carry: 136, la: 25,   rpm: 9100, err: .85,  lie: .95 },
  { id: 'GW', name: 'Gap wedge',      carry: 119, la: 28,   rpm: 9500, err: .82,  lie: .92 },
  { id: 'SW', name: 'Sand wedge',     carry: 101, la: 31,   rpm: 9800, err: .8,   lie: .8 },
  { id: 'LW', name: 'Lob wedge',      carry: 82,  la: 35,   rpm: 9900, err: .8,   lie: .8 },
  { id: 'P',  name: 'Putter',         carry: 0,   la: 0,    rpm: 0,    err: .5,   lie: 1 },
];
export const SHOTS = {
  full:  { name: 'Full',  la: 0,   rpm: 1,   carry: 1 },
  punch: { name: 'Punch', la: -6,  rpm: .7,  carry: .78 },
  chip:  { name: 'Chip',  la: -7,  rpm: .8,  carry: .34, wedge: true },
  flop:  { name: 'Flop',  la: 17,  rpm: .95, carry: .42, wedge: true },
};
export const clubById = id => CLUBS.find(c => c.id === id);
export const NEUTRAL = { power: 70, accuracy: 70, irons: 70, short: 70, putting: 70, recovery: 70 };
export const powerScale = a => lerp(.78, 1.07, clamp(a.power / 100)) * (a.boost?.far ?? 1) * (a.drag ?? 1); // 74 = table distance
const cache = new Map();
export function speedForCarry(carryM, la, rpm, full) {
  const k = `${carryM.toFixed(1)}|${la.toFixed(3)}|${rpm | 0}`; if (cache.has(k)) return cache.get(k);
  if (cache.size > 800) cache.clear();
  const s = speedFor(carryM, la, v => rpm * clamp(v / full, .42, 1.1)); cache.set(k, s); return s;
}
const fullSpeed = new Map();
const speedOf = c => { if (!fullSpeed.has(c.id)) fullSpeed.set(c.id, speedFor(c.carry / YD, c.la * D, () => c.rpm)); return fullSpeed.get(c.id); };
export const allowedShots = (club, surf) => club.id === 'P' ? ['putt'] : /W$/.test(club.id) && club.id !== '3W' && club.id !== '5W' ? ['full', 'punch', 'chip', 'flop'] : surf === 'tee' && club.id === 'D' ? ['full', 'punch'] : ['full', 'punch'];
// Yards this player carries at 100% from this lie.
// At peace with it: any lie but a tee or a green plays like fairway.
const eased = (attr, surf) => attr.boost?.lie && !['tee', 'green', 'fringe'].includes(surf) ? 'fairway' : surf;
export function maxCarry(club, attr, surf = 'fairway', shot = 'full') {
  surf = eased(attr, surf);
  const S = SURF[surf] || SURF.fairway, rec = attr.recovery / 100;
  let pow = S.pow; if (pow < 1) pow = 1 - (1 - pow) * (club.lie > 1 ? club.lie : 1) * lerp(1.35, .7, rec);
  return club.carry * powerScale(attr) * SHOTS[shot].carry * clamp(pow, .3, 1);
}
// swing: { power 0..1.1, dev -1..1 (path error, + = right), tempo -1..1 }
// opts: { club, shot, aim (radians), shape -1..1 (+ = fade right), surf, slope [right, forward], attr, assist 0..1, putt max metres }
export function makeShot(pos, swing, o, random = Math.random) {
  const { club, attr } = o, up = attr.boost, calm = (up?.true ?? 1) * (attr.stink || 1), surf = eased(attr, o.surf), S = SURF[surf] || SURF.fairway, g = () => (random() + random() + random() - 1.5) / 1.5;
  if (club.id === 'P') {
    const skill = attr.putting / 100, off = calm * (swing.dev * lerp(4.6, 1.15, skill) + g() * lerp(1.5, .2, skill)) * D * (1 - .45 * o.assist);
    const dist = o.puttMax * swing.power * (1 + calm * (swing.tempo * .05 * (1 - .5 * skill) + g() * lerp(.16, .03, skill))), v = Math.sqrt(2 * o.puttDecel * Math.max(dist, .02));
    const b = launch(pos, v, 0, o.aim + off, 0, 0); b.state = 'roll'; b.vy = 0; return b;
  }
  const sh = SHOTS[o.shot || 'full'], wedge = o.shot === 'chip' || o.shot === 'flop' || club.carry < 125, rough = S.err > 1.05;
  const skill = (club.carry > 210 ? attr.accuracy : wedge ? attr.short : attr.irons) / 100, rec = attr.recovery / 100;
  let err = club.err * lerp(2.45, .5, skill) * (rough ? 1 + (S.err * Math.max(1, club.lie) - 1) * lerp(1.2, .5, rec) : club.lie > 1.5 && surf !== 'tee' ? 1.25 : 1) * (1 - .4 * o.assist) * calm;
  if (swing.power > 1) err *= 1 + (swing.power - 1) * 7;
  const dev = swing.dev * (1 + .35 * Math.abs(swing.tempo)), [sr, sf] = !up?.lie && o.slope || [0, 0];
  const yards = maxCarry(club, attr, o.surf, o.shot) * swing.power * (1 + swing.tempo * .045 - Math.abs(dev) * .05 + g() * .024 * err);
  const la = clamp(club.la + sh.la + (up?.high || 0) + Math.atan(sf) / D * .6 + (o.loft || 0) * 3 + g() * .5 * err, 3, 62) * D;
  const rpm = club.rpm * sh.rpm * S.spin * (1 - (o.loft || 0) * .12) * (o.spin ?? 1) * (up?.spin || 1);
  const start = (dev * 3.1 * err + g() * .75 * err) * D - (o.shape || 0) * 4.9 * D; // shaped shots start the other way
  const tilt = (dev * 13 * err + g() * 1.6 * err + (o.shape || 0) * 7.5 - Math.atan(sr) / D * .55) * D;
  const v = speedForCarry(Math.max(2, yards / YD), la, rpm, speedOf(club));
  return launch(pos, v, la, o.aim + start, rpm * clamp(v / speedOf(club), .42, 1.1), tilt);
}
export function suggestClub(distYd, surf, attr, onGreen) {
  if (onGreen) return clubById('P');
  if (surf === 'fringe' && distYd < 14) return clubById('P');
  const ok = CLUBS.filter(c => c.id !== 'P' && !(c.id === 'D' && surf !== 'tee') && !(SURF[surf].err > 1.3 && c.carry > 225) && !(surf === 'bunker' && distYd < 40 && c.carry > 105));
  let best = ok[0]; for (const c of ok) if (maxCarry(c, attr, surf) >= distYd * .97) best = c; return best;
}
