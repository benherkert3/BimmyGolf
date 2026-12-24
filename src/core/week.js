// The weekly challenge: one course, one wind, the same pins for everybody, new every Monday at 00:00 UTC. Worked out from the date alone.
import { rng } from './rng.js';
const DAY = 864e5, START = Date.UTC(2026, 0, 5);
export const weekOf = (t = Date.now()) => Math.floor((t - START) / (7 * DAY)), endOf = n => START + (n + 1) * 7 * DAY;
export const left = (n, t = Date.now()) => { const h = Math.max(0, (endOf(n) - t) / 36e5); return h >= 48 ? `${Math.floor(h / 24)} days left` : h >= 2 ? `${Math.floor(h)} hours left` : 'Ends very soon'; };
export function challenge(n, idx) { // every course comes up once before any comes back
  const all = Object.keys(idx).filter(k => !idx[k].fantasy).sort(), r = rng('order' + Math.floor(n / all.length)); for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  const course = all[n % all.length], q = rng('week' + n); return { course, holes: 6, level: 'standard', tod: q.pick(n < 52 ? ['morning', 'midday', 'evening', 'overcast'] : ['morning', 'midday', 'evening', 'overcast', 'morning', 'midday', 'rain', 'fog']) /* rain and fog from January 2027, so a week never changes halfway */, windNow: { mph: Math.round(idx[course].wind * q.range(.5, 1.5)), angle: Math.round(q() * 628) / 100 }, seed: 'w' + n, weekly: n };
}
export const better = (a, b) => !b || a.p < b.p;
// What another phone sent, or null if it makes no sense.
export function cleanEntry(e, idx, name) {
  const n = (v, a, b) => Number.isInteger(v) && v >= a && v <= b; if (!e || !n(e.w, 0, 9999) || !Object.hasOwn(idx, e.c) || !Array.isArray(e.card) || e.card.length !== 6 || !e.card.every(s => n(s, 1, 20)) || !Number.isFinite(e.u)) return null;
  const par = idx[e.c].holes.slice(12).reduce((a, h) => a + h.par, 0), s = e.card.reduce((a, v) => a + v, 0); return { w: e.w, c: e.c, n: name(e.n), g: typeof e.g === 'string' ? e.g.slice(0, 16) : '', card: e.card.slice(), s, p: s - par, u: Math.min(e.u, Date.now() + DAY), a: n(e.a, 1, 9999) ? e.a : 1 };
}
export const newer = (a, b) => !b || a.p < b.p || a.p === b.p && a.u > b.u;
export const rank = l => { const o = l.slice().sort((a, b) => a.p - b.p || a.u - b.u); let pos = 0; return o.map((e, i) => { if (!i || o[i - 1].p !== e.p) pos = i + 1; return { ...e, pos }; }); };
