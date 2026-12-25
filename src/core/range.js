// The practice range: made-up ground with a flag every 50 yards, a short game corner and a putting green. Course coordinates: metres, +n is down the range.
import { YD, clamp, smooth } from './rng.js';
export const INFO = { id: 'range', name: 'Practice range', place: 'As many balls as you like, and nothing counts' };
// yards from the tee, metres to the side, size of the green
const FLAGS = [[50, -11, 8], [100, 13, 10], [150, -16, 12], [200, 15, 13], [250, -9, 14], [300, 8, 15]];
export const TARGETS = FLAGS.map(([yd, x, r]) => ({ yd, x, z: -Math.sqrt((yd / YD) ** 2 - x * x), r })), CHIP = { x: 66, z: -29 }, PUTT = { x: -58, z: -4 };
export const MODES = [['full', 'Full swing'], ['chip', 'Short game'], ['putt', 'Putting']], LIES = [['tee', 'Tee'], ['fairway', 'Fairway'], ['rough', 'Rough'], ['bunker', 'Bunker']];
export const FROM = { tee: [0, 0], fairway: [2, -15], rough: [31, -12], bunker: [-31, -11] }, SPOTS = [[66, -56], [48, -32], [84, -35], [70, -13.5], [58, 1], [40, -46]]; // chips: long rough, sand, close cut, sand, long rough
// The ball picker's way round, in world metres, and where it is after so many metres.
const ROUTE = [[-31, -113], [30, -113], [35, -118], [35, -153], [30, -160], [-31, -160], [-36, -154], [-36, -119]], LONG = ROUTE.reduce((l, a, i) => { const b = ROUTE[(i + 1) % ROUTE.length]; l.push(l[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); return l; }, [0]);
export const cartAt = d => { const all = LONG.at(-1); d = (d % all + all) % all; let i = 1; while (LONG[i] < d) i++; const a = ROUTE[i - 1], b = ROUTE[i % ROUTE.length], u = (d - LONG[i - 1]) / (LONG[i] - LONG[i - 1]); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
const blob = (e, n, a, b, s = 1) => { const o = []; for (let i = 0; i < 30; i++) { const t = i / 30 * 6.2832, k = 1 + .09 * Math.sin(t * 2 + s) + .06 * Math.sin(t * 3 + s * 2.3); o.push(e + Math.cos(t) * a * k, n + Math.sin(t) * b * k); } return [o]; };
const curve = p => { const o = [], n = p.length; for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => p[(i + k + n) % n]); for (let q = 0; q < 1; q += .2) o.push(...[0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * q + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * q * q + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * q ** 3))); } return [o]; }, box = (a, b, c, d) => [[a, b, c, b, c, d, a, d]];
let made;
export function rangeCourse() {
  if (made) return made; const grid = { x0: -720, y0: -420, w: 241, h: 241, step: 6, base: 0 }, H = new Float32Array(grid.w * grid.h);
  for (let j = 0; j < grid.h; j++) for (let i = 0; i < grid.w; i++) { const e = grid.x0 + i * 6, n = grid.y0 + j * 6, out = Math.max(Math.abs(e) - 74, -n - 44, n - 325, 0); H[j * grid.w + i] = 30 + 1.8 * (1 - smooth(10, 46, n)) + 5 * smooth(110, 340, n) + .45 * Math.sin(e * .05 + 1) * Math.sin(n * .034) * smooth(30, 70, n) + smooth(0, 300, out) * (24 + 9 * Math.sin(e * .011 + 2) * Math.cos(n * .009) + 5 * Math.sin(e * .027 + n * .019)); }
  const polys = { fairway: [curve([[-20, 9], [-21, 28], [-34, 52], [-40, 110], [-42, 180], [-40, 250], [-29, 296], [0, 309], [30, 296], [40, 250], [42, 190], [39, 120], [34, 52], [23, 28], [22, 9]]), blob(66, 30, 21, 19, 2), blob(-62, 2, 21, 17, 4)], green: [...TARGETS.map((t, i) => blob(t.x, -t.z, t.r, t.r * .9, i * 1.7)), blob(64, 30, 11, 10, 3), blob(-62, 2, 15, 11, 5)], tee: [box(-17, -6, 17, 5)], water: [blob(62, 168, 14, 27, 1)], path: [], sand: [], building: [box(-34, -66, -6, -54), box(-2, -64, 9, -55)],
    bunker: [blob(6, 74, 5, 3.6, 1), blob(-1, 86, 3.6, 5, 3), blob(-1, 129, 4.5, 6, 2), blob(-20, 121, 6, 3, 5), blob(0, 176, 5, 5, 4), blob(31, 190, 3.6, 7, 2), blob(9, 219, 5, 4.4, 6), blob(-27, 233, 3.6, 7, 1), blob(-31, 11, 5.6, 4.6, 2), blob(48, 32, 3.8, 5.6, 3), blob(70, 13.5, 5.4, 3.2, 1)], wood: [box(-170, 36, -78, 360), box(88, 64, 170, 360), box(-170, 338, 170, 460), box(-170, -140, 170, -84)] };
  const row = []; for (let n = 40; n < 330; n += 17) for (const s of [-1, 1]) if (s < 0 || n > 70) row.push(s * (66 + (n * 7.3 % 9)) + (s > 0 && n > 130 && n < 205 ? 18 : 0), n + (n * 3.1 % 7)); row.push(-90, 20, -88, -14, -84, -30, 92, -8, 90, 2, 40, -34, -40, -38, 22, -40, -72, -40, 66, -30);
  return made = { ...INFO, region: 'Practice', biome: 'parkland', wind: 5, green: 11, fantasy: true, grid, H, polys, trees: row, paths: [[-95, -16, -40, -14, 40, -14, 95, -18]], roads: [[-720, -160, -200, -152, 200, -158, 720, -150]], holes: [{ n: 1, par: 3, hcp: 1, yards: 317, line: [[0, 0], [0, 290]] }] };
}
// Where the next ball goes, and which flag it is for. n counts the balls, so chips move around the green.
export function spot(f, c, n, rnd = Math.random) {
  if (c.mode === 'chip') { const [x, z] = SPOTS[n % SPOTS.length]; return { x, z, pin: CHIP }; }
  if (c.mode === 'putt') { for (let i = 0; i < 60; i++) { const r = 1.4 + 8.6 * rnd() ** 1.3, a = rnd() * 6.2832, x = PUTT.x + Math.cos(a) * r, z = PUTT.z + Math.sin(a) * r; if (f.dist('green', x, z) > .8) return { x, z, pin: PUTT }; } return { x: PUTT.x - 3, z: PUTT.z, pin: PUTT }; }
  const [x, z] = FROM[c.lie] || FROM.tee; return { x, z, pin: TARGETS[clamp(c.flag | 0, 0, TARGETS.length - 1)] };
}
export const label = c => c.mode === 'chip' ? 'Short game' : c.mode === 'putt' ? 'Putting' : `${TARGETS[c.flag]?.yd ?? 150} yd flag`;
// How the last ball did, measured against its flag.
export function measure(from, end, pin) { const dx = pin.x - from.x, dz = pin.z - from.z, d = Math.hypot(dx, dz) || 1, ex = end.x - from.x, ez = end.z - from.z; return { total: Math.hypot(ex, ez), left: Math.hypot(end.x - pin.x, end.z - pin.z), long: (ex * dx + ez * dz) / d - d, side: (ez * dx - ex * dz) / d }; }
// Average carry with each club, from full swings only.
export function note(log, club, carry) { const l = log[club] ??= { n: 0, avg: 0, best: 0 }; l.n = Math.min(l.n + 1, 30); l.avg += (carry - l.avg) / l.n; l.best = Math.max(l.best, carry); return l; }
