// Two quick contests: closest to the pin and long drive. Three balls each on one real hole, and only the best one counts.
// A ball's result is one whole number, lower is better, so contests can use the same cards as a round.
import { YD } from './rng.js';
import { WET, OUT } from './shots.js';
export const BALLS = 3, MISS = 9999, CONTESTS = { pin: { name: 'Closest to the pin', blurb: 'One par 3, three balls each. The nearest ball wins', rule: 'On the green or off it, the nearest ball wins. Water and out of bounds do not count.' }, drive: { name: 'Long drive', blurb: 'One big hole, three drives each. The longest wins', rule: 'The longest drive wins, but the ball has to finish on the fairway.' } };
export const isContest = k => Object.hasOwn(CONTESTS, k), SHORT = ['fairway', 'semi', 'fringe', 'green'], TOP = 9000;
let m = false; export const metric = v => { m = v; };
// ball: where it finished. flags: how the shot ended. pin: distance in inches, at least 1. drive: tenths of a yard, counted down from the top.
export function mark(kind, f, ball, flags = 0) {
  if (flags & (WET | OUT)) return MISS; if (kind === 'pin') return Math.min(MISS - 1, Math.max(1, Math.round(Math.hypot(ball.x - f.pin.x, ball.z - f.pin.z) * 39.37)));
  return SHORT.includes(f.surface(ball.x, ball.z)) ? Math.max(1, TOP - Math.round(yards(f, ball) * 10)) : MISS;
}
export const yards = (f, ball) => Math.hypot(ball.x - f.teePos.x, ball.z - f.teePos.z) * YD;
export function text(kind, v) {
  if (v == null || v >= MISS) return 'No mark'; if (kind === 'drive') { const y = (TOP - v) / 10; return m ? `${(y / YD).toFixed(1)} m` : `${y.toFixed(1)} yd`; }
  if (v <= 1) return 'Hole in one'; if (m) return `${(v / 39.37).toFixed(2)} m`; const ft = Math.floor(v / 12); return ft > 99 ? `${Math.round(v / 36)} yd` : ft ? `${ft} ft ${v % 12} in` : `${v} in`;
}
export const best = card => card.reduce((a, v) => v != null && v < a ? v : a, MISS);
const sorted = c => c.filter(v => v != null).sort((a, b) => a - b), versus = (a, b) => { for (let i = 0; i < BALLS; i++) { const d = (a[i] ?? MISS) - (b[i] ?? MISS); if (d) return d; } return 0; }; // level on the best ball: the next best decides
export function rank(players, cards) { const S = cards.map(sorted), l = players.map((p, i) => ({ i, name: p.name, thru: S[i].length, par: S[i][0] ?? MISS, total: S[i][0] ?? MISS })).sort((a, b) => versus(S[a.i], S[b.i])); let pos = 1; l.forEach((r, k) => { if (k && versus(S[l[k - 1].i], S[r.i])) pos = k + 1; r.pos = pos; }); return l; }
export function news(kind, players, cards, final) {
  const t = rank(players, cards), a = t[0], lead = t.filter(r => r.pos === 1), v = text(kind, a.par), who = lead.map(r => r.name), all = who.length > 2 ? `${who.slice(0, -1).join(', ')} and ${who.at(-1)}` : who.join(' and ');
  if (a.par >= MISS) return final ? 'Nobody got one to count' : kind === 'drive' ? 'No drive on the fairway yet' : 'No ball counts yet'; if (players.length === 1) return kind === 'drive' ? `${final ? 'Your longest' : 'Longest so far'}: ${v}` : v === 'Hole in one' ? 'Hole in one!' : `${final ? 'Your closest' : 'Closest so far'}: ${v}`;
  if (lead.length > 1) return `${all} ${final ? 'tie' : 'are level'}`; return v === 'Hole in one' ? `${a.name} ${final ? 'wins' : 'leads'} with a hole in one` : `${a.name} ${final ? 'wins' : 'leads'} with ${v}`;
}
// Which holes suit each contest, from the course index. Left out of long drive: holes where good drives still miss the fairway.
const HARSH = {rancho: [5], medinah: [3,6,10,12], countydown: [13], standrews: [15], whistling: [18], kiawah: [6,15,16], kapalua: [5,15,17], georges: [5], chambers: [14], merion: [12,15], erinhills: [7,12], carnoustie: [17], lahinch: [6,18], emirates: [13,14,18], pinehurst: [7], muirfieldv: [7,17], bayhill: [6,10,12], hillside: [9], valderrama: [18], bethpage: [5], baltusrol: [11], valhalla: [9], riviera: [5], hoylake: [3], national: [13], pebble: [8], quail: [1,2,15], lacc: [14], melbourne: [4,11], balboa: [7]};
export const fits = (kind, c, i) => { const h = c?.holes?.[i]; return !!h && !c.mini && (kind === 'pin' ? h.par === 3 && h.yards >= 95 && h.yards <= 235 : h.par > 3 && h.yards >= 400 && !HARSH[c.id]?.includes(i + 1)); };
export function draw(kind, idx, course, not) { const l = []; for (const c of course ? [idx[course]] : Object.values(idx).filter(c => !c.fantasy)) c?.holes?.forEach((_, i) => { if (fits(kind, c, i) && !(not && not.course === c.id && not.hole === i)) l.push({ course: c.id, hole: i }); }); return l.length ? l[Math.floor(Math.random() * l.length)] : course && not?.course === course ? not : draw(kind, idx); }
// The best five of each, kept on this device.
export function keep(all, kind, e) { const l = [...(all[kind] || []), e].sort((a, b) => a.v - b.v), first = l[0] === e; all[kind] = l.slice(0, 5); return first; }
