// A crew season: a round every so often that everybody plays when they have time, points for each, then a playoff for the trophy.
// Rules only. There is no server, so every phone works the season out for itself from the same two kinds of note:
// rules { w: 'sr', id, t: title, by, bn: who started it, n: rounds, d: days per round, h: holes, lv: level, c: [course ids], u: start, p, off }
// player { w: 'sp', s: season id, n: name, g: golfer, c: [[round, finished at, ...strokes]], p, u }
import { rng } from './rng.js';
const HOUR = 36e5, DAY = 24 * HOUR, GRACE = HOUR / 2;
export const ROUNDS = [[4, '4 rounds'], [6, '6 rounds'], [8, '8 rounds']], PACES = [[7, 'Every week'], [3, 'Every 3 days'], [1, 'Every day']], LENGTHS = [[3, '3 holes'], [6, '6 holes'], [9, '9 holes'], [18, '18 holes']], MIXES = [['real', 'Golf', 'Real courses only'], ['mix', 'Mixed', 'Every other round is mini golf'], ['mini', 'Mini golf', 'Windmills all season']];
export const POINTS = [10, 8, 6, 5, 4, 3, 2, 1], DROP = 3; // everyone who finishes gets at least one point; from the third settled round the lowest one is left out
const shuffle = (l, r) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
export function create(o, who, real, minis, t = Date.now(), r = Math.random) { // two more courses than rounds, for the playoff
  const deck = l => { let d = []; return () => (d.length ? d : d = shuffle(l, r)).pop(); }, a = deck(real), b = deck(minis); return { w: 'sr', id: 's' + t.toString(36) + Math.floor(r() * 1296).toString(36), t: o.title, by: who.id, bn: who.name, n: o.n, d: o.d, h: o.h, lv: o.lv, c: Array.from({ length: o.n + 2 }, (_, i) => o.mix === 'mini' || o.mix === 'mix' && i % 2 ? b() : a()), u: t, p: 0 };
}
export const opens = (S, i) => S.u + i * S.d * DAY, closes = (S, i) => opens(S, i + 1);
export const holesIn = (S, i, idx) => Math.min(S.h, idx[S.c[i]].mini ? 9 : 18);
export const nth = (n, of) => Array.from({ length: n }, (_, i) => (n === 9 ? 0 : of - n) + i);
export function setup(S, i, idx) { const id = S.c[i], q = rng(S.id + i), k = idx[id]; return { course: id, holes: holesIn(S, i, idx), level: S.lv, tod: k.tod || (k.mini ? 'midday' : q.pick(['morning', 'midday', 'evening', 'overcast', 'midday', 'rain'])), windNow: { mph: k.mini ? 0 : Math.round(k.wind * q.range(.5, 1.4)), angle: Math.round(q() * 628) / 100 }, seed: S.id + i, season: S.id, r: i }; }
export const parOf = (S, i, idx) => { const H = idx[S.c[i]].holes; return nth(holesIn(S, i, idx), H.length).reduce((a, h) => a + H[h].par, 0); };
// Everybody's card for round i, best first, level players sharing a place.
export function board(S, P, i, idx) {
  const n = holesIn(S, i, idx), par = parOf(S, i, idx), l = []; for (const [id, p] of Object.entries(P)) { if (p.s !== S.id) continue; const c = p.c.find(c => c[0] === i); if (!c || c.length !== n + 2 || c[1] < opens(S, i) - GRACE || c[1] > closes(S, i) + GRACE) continue; const s = c.slice(2).reduce((a, v) => a + v, 0); l.push({ id, n: p.n, g: p.g, s, p: s - par, u: c[1], card: c.slice(2) }); }
  l.sort((a, b) => a.p - b.p || a.u - b.u || (a.id < b.id ? -1 : 1)); l.forEach((e, k) => { e.pos = k && l[k - 1].p === e.p ? l[k - 1].pos : k + 1; e.pts = POINTS[e.pos - 1] || 1; }); return l;
}
const members = (S, P) => Object.entries(P).filter(([, p]) => p.s === S.id);
export const settled = (S, P, i, idx, t = Date.now()) => t >= closes(S, i) || t >= opens(S, i) && members(S, P).length > 1 && board(S, P, i, idx).length === members(S, P).length;
// The table after every settled round. r: points per round, null when the round was missed; drop: which one does not count.
export function table(S, P, idx, t = Date.now()) {
  const m = new Map(members(S, P).map(([id, p]) => [id, { id, n: p.n, g: p.g, r: [], pts: 0, wins: 0, best: 99, played: 0, drop: -1 }])); let k = 0;
  for (; k < S.n && settled(S, P, k, idx, t); k++) { const B = board(S, P, k, idx); for (const q of m.values()) { const e = B.find(e => e.id === q.id); q.r.push(e ? e.pts : null); if (e) { q.played++; q.best = Math.min(q.best, e.p); if (e.pos === 1 && B.length > 1) q.wins++; } } }
  const l = [...m.values()]; for (const q of l) { if (k >= DROP) q.drop = q.r.reduce((a, v, i) => (v || 0) < (q.r[a] || 0) ? i : a, 0); q.pts = q.r.reduce((a, v, i) => a + (i === q.drop ? 0 : v || 0), 0); }
  const cmp = (a, b) => b.pts - a.pts || b.wins - a.wins || b.played - a.played || a.best - b.best; l.sort((a, b) => cmp(a, b) || (a.id < b.id ? -1 : 1)); l.forEach((q, i) => q.pos = i && !cmp(l[i - 1], q) ? l[i - 1].pos : i + 1); return l;
}
// Where the season stands. at: the round being played, or -1; out: finished.
export function state(S, P, idx, t = Date.now()) {
  const i = Math.floor((t - S.u) / (S.d * DAY)), T = table(S, P, idx, t); if (i < 0) return { at: -1, T, total: S.n + 1 }; if (i < S.n) return { at: i, T, regular: true, total: S.n + 1 };
  const F = T.filter(q => q.played).slice(0, 4), semis = F.length === 4, total = S.n + (semis ? 2 : 1); if (F.length < 2) return { at: -1, T, total: S.n, out: true, champ: F[0] || null, ties: [] };
  const tie = (r, a, b, name) => { // the better seed goes through when it is level, or when neither has played
    if (!a || !b) return { r, name, a, b }; const B = board(S, P, r, idx), x = B.find(e => e.id === a.id), y = B.find(e => e.id === b.id), done = t >= closes(S, r) || x && y; const win = !done ? null : x && y ? x.p <= y.p ? a : b : y ? b : a; return { r, name, a, b, x, y, win, lose: win && (win === a ? b : a), level: !!(done && x && y && x.p === y.p) }; };
  const ties = semis ? [tie(S.n, F[0], F[3], 'Semifinal'), tie(S.n, F[1], F[2], 'Semifinal')] : [], better = (a, b) => a && b ? F.indexOf(a) < F.indexOf(b) ? [a, b] : [b, a] : [a, b]; ties.push(semis ? tie(S.n + 1, ...better(ties[0].win, ties[1].win), 'Final') : tie(S.n, F[0], F[1], 'Final')); if (semis) ties.push(tie(S.n + 1, ...better(ties[0].lose, ties[1].lose), 'Third place'));
  const fin = ties.find(q => q.name === 'Final'), out = i >= total || i === total - 1 && !!fin.win; return { at: out ? -1 : i, T, F, ties, total, out, champ: out ? fin.win : null, second: out ? fin.lose : null };
}
// May this player play now? What: the round number, or null and why not.
export function turn(S, P, id, idx, t = Date.now()) {
  const st = state(S, P, idx, t); if (st.out) return { why: 'over' }; if (!P[id] || P[id].s !== S.id) return { why: st.regular ? 'join' : 'closed' }; if (st.at < 0) return { why: 'soon' };
  if (P[id].c.some(c => c[0] === st.at)) return { why: 'done', r: st.at }; if (st.regular) return { r: st.at, go: true }; const q = st.ties.find(q => q.r === st.at && (q.a?.id === id || q.b?.id === id)); return q ? { r: st.at, go: true, tie: q } : { why: 'watch', r: st.at };
}
export const runs = (S, t = Date.now()) => !S.off && t < closes(S, S.n + 1);
// Which season a crew is in: the first one started among those still going, or else the last to finish.
export function pick(l, t = Date.now()) { const live = l.filter(S => runs(S, t)).sort((a, b) => a.u - b.u || (a.id < b.id ? -1 : 1)); return live[0] || l.filter(S => !S.off).sort((a, b) => b.u - a.u)[0] || null; }
export const left = (S, i, t = Date.now()) => { const h = Math.max(0, (closes(S, i) - t) / HOUR); return h >= 48 ? `${Math.floor(h / 24)} days left` : h >= 2 ? `${Math.floor(h)} hours left` : h > 0 ? 'Ends very soon' : 'Finished'; };
// One player's cards from two phones: every round either has, and for a round both have, the one finished first.
export function merge(a, b) { if (!a || !b || a.s !== b.s) return !a || b && b.u > a.u ? b : a; const m = new Map(); for (const c of [...a.c, ...b.c]) { const o = m.get(c[0]); if (!o || c[1] < o[1]) m.set(c[0], c); } const q = a.u >= b.u ? a : b, c = [...m.values()].sort((x, y) => x[0] - y[0]); return { ...q, c, p: c.length }; }
// ---- what another phone sent, or null if it makes no sense
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, has = (l, v) => l.some(x => x[0] === v);
export function cleanRules(e, idx, name, t = Date.now()) {
  if (!e || !/^s[a-z0-9]{6,14}$/.test(e.id) || !has(ROUNDS, e.n) || !has(PACES, e.d) || !has(LENGTHS, e.h) || !['relaxed', 'standard', 'tour'].includes(e.lv) || !Array.isArray(e.c) || e.c.length !== e.n + 2 || !e.c.every(k => typeof k === 'string' && Object.hasOwn(idx, k)) || !Number.isFinite(e.u) || e.u > t + DAY) return null;
  return { w: 'sr', id: e.id, t: name(e.t), by: String(e.by).slice(0, 16), bn: name(e.bn), n: e.n, d: e.d, h: e.h, lv: e.lv, c: e.c.slice(), u: e.u, p: e.off ? 1 : 0, ...(e.off ? { off: 1 } : {}) };
}
export function cleanPlayer(e, name, t = Date.now()) {
  if (!e || typeof e.s !== 'string' || !/^s[a-z0-9]{6,14}$/.test(e.s) || !Array.isArray(e.c) || e.c.length > 10 || !Number.isFinite(e.u)) return null; const seen = new Set(); for (const c of e.c) { if (!Array.isArray(c) || !int(c[0], 0, 9) || seen.has(c[0]) || !Number.isFinite(c[1]) || c.length < 5 || c.length > 20 || !c.slice(2).every(v => int(v, 1, 20))) return null; seen.add(c[0]); }
  return { w: 'sp', s: e.s, n: name(e.n), g: typeof e.g === 'string' ? e.g.slice(0, 16) : '', c: e.c.map(c => c.slice()), p: e.c.length, u: Math.min(e.u, t + DAY) };
}
