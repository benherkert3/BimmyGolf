// Chaos mode: everybody holds a few pranks and plays them on the others. The prank travels inside the shot it spoils, so every screen shows the same thing.
import { SPECIAL, move } from './special.js';
// on: what it can hit, a full swing, a putt or either. drag: how far it still goes. wide: misses by this much more. cup: size of the hole. hop: how lively it bounces. gale: wind across, in mph.
export const PRANKS = {
  gust: { on: 'swing', name: 'Gust', text: 'A 30 mph crosswind on their next swing', tag: 'Hold on to your hat', gale: 30, tint: '#cfe6ff' },
  lead: { on: 'swing', name: 'Lead ball', text: 'Their next swing goes a quarter shorter', tag: '25% shorter', drag: .75, dye: '#59616b', tint: '#8c96a3' },
  hop: { on: 'swing', name: 'Super ball', text: 'Their next ball bounces like mad', tag: 'It will not stop', hop: 1.9, dye: '#ff4fa3', tint: '#ff7fbf' },
  cloud: { on: 'swing', name: 'Stink bomb', text: 'Their next swing misses by more', tag: 'Swings go wide', wide: 1.6, tint: '#c6d84a' },
  tiny: { on: 'putt', name: 'Tiny hole', text: 'The hole shrinks for their next putt', tag: 'Aim small', cup: .62 },
  sway: { on: 'any', name: 'Sea legs', text: 'Their aim rocks from side to side', tag: 'Time it', sway: 1, botch: 1.5 },
  horn: { on: 'any', name: 'Air horn', text: 'Goes off in the middle of their backswing', tag: 'Something is coming', wide: 1.2, horn: 1, hush: 'Watch out' },
  brolly: { on: 'self', name: 'Umbrella', text: 'Stops the next prank played on you', tag: '' },
};
export const LIST = Object.keys(PRANKS), HOLD = 3, BLOCK = 0;
export const codeOf = id => LIST.indexOf(id) + 1, prankOf = n => LIST[n - 1] || null; // 0 means none
export const suits = (id, putt) => PRANKS[id].on === 'any' || PRANKS[id].on === (putt ? 'putt' : 'swing');
// Mini golf is all putting, so only those that work on a putt are dealt there.
export const pool = mini => LIST.filter(k => !mini || PRANKS[k].on !== 'swing');
export function deal(hand, n, mini, r = Math.random) { for (; n > 0 && hand.length < HOLD; n--) { const l = pool(mini).filter(k => !hand.includes(k)); hand.push(l[Math.floor(r() * l.length)]); } return hand; }
// How many a player picks up on the way to a hole: two to start, then one, and two for whoever did worst.
export function due(k, i, cards) { if (!k) return 2; const v = cards.map(c => c[k - 1] ?? 0), m = Math.max(...v); return v[i] === m && v.filter(q => q === m).length === 1 ? 2 : 1; }
// The gust always blows straight across the line to the hole, and from which side depends only on where the ball lies.
export function gale(id, from, pin) { const q = PRANKS[id]; if (!q?.gale) return null; const a = Math.atan2(pin.x - from.x, -(pin.z - from.z)), side = Math.abs(Math.round((from.x + from.z) * 10)) % 2 ? 1 : -1, s = q.gale * .447 * side; return { x: Math.cos(a) * s, z: Math.sin(a) * s, mph: q.gale }; }
// What the ball does in the air and on the ground: the special and the prank together.
export function forces(r, look) { const a = r.flags & SPECIAL ? move(look) : null, p = PRANKS[r.hex]; return p?.hop ? { ...a, hop: p.hop, trail: a?.trail || p.tint } : a || (p?.tint ? { trail: p.tint } : null); }
// The computer's choice: who to pick on. Whoever is winning, more often than not.
export function victim(l, r = Math.random) { const s = [...l].sort((a, b) => a.score - b.score); return s.length ? r() < .6 ? s[0] : s[Math.floor(r() * s.length)] : null; }
// Others send short lists; anything odd is dropped.
export function cleanPranks(l) { return (Array.isArray(l) ? l : []).slice(-10).filter(e => Array.isArray(e) && Number.isInteger(e[0]) && e[0] > 0 && Number.isInteger(e[1]) && e[1] >= 0 && e[1] <= LIST.length && typeof e[2] === 'string' && typeof e[3] === 'string').map(([n, i, to, by]) => ({ n, i, to: to.slice(0, 16), by: by.slice(0, 16) })); }
