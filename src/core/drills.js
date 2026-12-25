// Range challenges: five small games on the practice range, with medals, bests kept on this device, and a dare to send to a friend.
// Everything that changes from try to try comes from the seed, so a friend who is dared gets the same balls.
import { rng, YD } from './rng.js';
import { TARGETS, CHIP, PUTT, SPOTS, FROM } from './range.js';
export const DRILLS = {
  flags: { name: 'Round the flags', about: 'Land a ball on all six greens, nearest first, in as few balls as you can', mode: 'full', low: true, unit: 'ball', most: 20, medals: [14, 11, 8] },
  calls: { name: 'Called shots', about: 'Eight balls, each with a new flag, lie and wind. Closer is worth more, up to 10 a ball', mode: 'full', unit: 'point', most: 80, balls: 8, medals: [24, 36, 48] },
  sand: { name: 'Up and down', about: 'Six spots around the green. Chip it, hole the putt, and take as few shots as you can', mode: 'chip', low: true, unit: 'shot', most: 36, balls: 6, medals: [14, 12, 11] },
  putt: { name: 'Putting streak', about: 'Hole one and the next is longer. One miss and it is over', mode: 'putt', unit: 'putt', most: 99, medals: [3, 5, 8] },
  cart: { name: 'Hit the cart', about: 'Ten balls at the ball picker as it drives round. 10 points for a hit, 3 for within 5 yards, 1 for within 10', mode: 'full', unit: 'point', most: 100, balls: 10, medals: [12, 25, 42] },
};
export const isDrill = k => Object.hasOwn(DRILLS, k), MEDALS = ['', 'Bronze', 'Silver', 'Gold'];
export const fresh = (k, seed = Math.random().toString(36).slice(2, 8) || 'a') => ({ k, seed, n: 0, at: 0, score: 0, shots: 0, over: false, r: rng('drill' + k + seed) });
const LIES = ['tee', 'fairway', 'rough', 'bunker', 'tee', 'fairway', 'rough', 'fairway'], mix = (r, l) => { for (let i = l.length - 1; i > 0; i--) { const j = r.int(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
// Where the next ball goes: { x, z, pin, mph, turn }, with the wind only when it changes.
export function deal(g, f) {
  const r = g.r; if (g.k === 'flags') return { x: 0, z: 0, pin: TARGETS[g.at], flag: g.at, ...(g.n ? {} : { mph: 6, turn: (r() - .5) * 1.4 }) }; // a little help, or the last flag is out of reach
  if (g.k === 'cart') return { x: 0, z: 0, pin: TARGETS[2], flag: 2, ...(g.n ? {} : { mph: 0, turn: 0 }) };
  if (g.k === 'calls') { g.order ??= [...mix(r, [0, 1, 2, 3, 4, 5]), ...mix(r, [1, 2, 3, 4])]; const lie = LIES[(g.n + (g.off ??= r.int(8))) % 8], flag = g.order[g.n] > 3 && lie !== 'tee' ? r.int(4) : g.order[g.n], [x, z] = FROM[lie]; return { x, z, pin: TARGETS[flag], flag, mph: r.int(15), turn: r() * 6.283 }; }
  if (g.k === 'sand') { const [x, z] = SPOTS[g.at]; return { x, z, pin: CHIP, ...(g.n ? {} : { mph: 0, turn: 0 }) }; }
  const d = Math.min(9.5, .8 + g.at * .45); for (let i = 0; i < 80; i++) { const a = r() * 6.283, x = PUTT.x + Math.cos(a) * d, z = PUTT.z + Math.sin(a) * d; if (f.dist('green', x, z) > .8) return { x, z, pin: PUTT, mph: 0, turn: 0 }; } return { x: PUTT.x - 3, z: PUTT.z, pin: PUTT, mph: 0, turn: 0 };
}
// One ball has stopped. s: { holed, wet, on (the surface), left (metres from its flag), tap (close enough to count as holed next), hit, near (metres from the cart) }.
// Returns what it was worth and whether the same ball is played on.
export function mark(g, s) {
  const D = DRILLS[g.k]; g.n++; let pts = 0, ok = false, on = false;
  if (g.k === 'flags') { ok = s.holed || s.on === 'green' && s.left < TARGETS[g.at].r * 1.3; g.score = g.n; if (ok) g.at++; g.done = g.at >= TARGETS.length; g.over = g.done || g.n >= D.most; }
  else if (g.k === 'calls') { const ft = s.left * 3.281; pts = s.holed ? 10 : s.wet ? 0 : ft <= 6 ? 9 : ft <= 12 ? 7 : ft <= 20 ? 5 : ft <= 35 ? 3 : s.on === 'green' ? 2 : ft <= 60 ? 1 : 0; ok = pts > 2; }
  else if (g.k === 'cart') { pts = s.hit ? 10 : s.near * YD <= 5 ? 3 : s.near * YD <= 10 ? 1 : 0; ok = pts > 0; }
  else if (g.k === 'putt') { ok = s.holed; pts = ok ? 1 : 0; g.at++; g.over = !ok; }
  else { g.shots++; g.score++; ok = s.holed; if (!ok && s.tap) { g.shots++; g.score++; ok = true; } if (ok || g.shots >= 6) { g.last = g.shots; g.shots = 0; g.at++; g.over = g.at >= D.balls; } else on = true; }
  g.score += pts; if (D.balls && g.k !== 'sand') g.over = g.n >= D.balls; return { pts, ok, on };
}
// The result, or null when there is none: the flags only count if all six were reached.
export const result = g => !g.over || g.k === 'flags' && !g.done ? null : g.score;
export const medal = (k, v) => v === null || v === undefined ? 0 : DRILLS[k].medals.filter(m => DRILLS[k].low ? v <= m : v >= m).length;
export const better = (k, a, b) => b === null || b === undefined || (DRILLS[k].low ? a < b : a > b);
export const say = (k, v) => `${v} ${DRILLS[k].unit}${v === 1 ? '' : 's'}`;
// What the next medal takes.
export const next = (k, v) => { const m = medal(k, v); return m > 2 ? '' : `${MEDALS[m + 1]} is ${say(k, DRILLS[k].medals[m])}${DRILLS[k].low ? ' or fewer' : k === 'putt' ? ' in a row' : ''}`; };
// The best five of each, kept on this device. Returns true for a new best.
export function keep(all, k, e) { const was = all[k]?.[0]?.v, l = [...(Array.isArray(all[k]) ? all[k] : []), e].sort((a, b) => (DRILLS[k].low ? a.v - b.v : b.v - a.v) || a.t - b.t); all[k] = l.slice(0, 5); return better(k, e.v, was); }
export const tally = all => { const l = Object.keys(DRILLS).map(k => medal(k, Array.isArray(all?.[k]) ? all[k][0]?.v ?? null : null)); return { medals: l.filter(Boolean).length, golds: l.filter(m => m > 2).length }; };
// ---- a dare, short enough for a link: which one, how hard, which balls, the score to beat and whose it is
const LV = { r: 'relaxed', s: 'standard', t: 'tour' };
export const dare = d => `${d.k}.${d.level[0]}.${d.seed}.${d.score}.${encodeURIComponent(d.name).replace(/[.!'()*]/g, c => '%' + c.charCodeAt(0).toString(16))}`;
export function readDare(t, clean) {
  const m = /dare-([a-z]{1,8})\.([rst])\.([a-z0-9]{1,10})\.(\d{1,3})\.([\w%~-]{1,220})/.exec(String(t).slice(0, 4000)); if (!m || !isDrill(m[1])) return null; const v = +m[4], D = DRILLS[m[1]]; if (v > D.most || v < (D.low ? 6 : 0)) return null; let name; try { name = clean(decodeURIComponent(m[5])); } catch { return null; } return { k: m[1], level: LV[m[2]], seed: m[3], score: v, name };
}
