// Every finished round, career rounds too, and the bests that fall out of them.
export const FORMATS = [[18, 'Full 18'], [9, 'Front 9'], [6, 'Closing 6'], [3, 'Closing 3']];
export const toRound = (card, o) => ({ t: Date.now(), g: o.look.id, n: o.look.name, c: o.course, f: card.length, h0: card[0].i, s: card.reduce((a, h) => a + h.strokes, 0), p: card.reduce((a, h) => a + h.strokes - h.par, 0), lv: o.level, card: card.map(h => [h.par, h.strokes, h.putts]), dr: Math.max(0, ...card.map(h => h.drive || 0)), fw: card.filter(h => h.fw).length, fn: card.filter(h => h.fw !== null).length, gr: card.filter(h => h.gir).length, ...(o.career ? { m: 1 } : {}) });
// A career round can be any stretch of the course. It only competes with the full, front, or closing holes when it is exactly those.
export const whole = (r, of = 18) => !r.m || r.h0 === (r.f === 9 ? 0 : of - r.f);
export const better = (a, b) => !b || a.p < b.p || (a.p === b.p && a.s < b.s);
export const bestOf = (rs, c, f) => rs.filter(r => r.c === c && r.f === f && whole(r)).reduce((m, r) => better(r, m) ? r : m, null);
export function holeBests(rs, c) { const out = Array(18).fill(null); for (const r of rs) if (r.c === c) r.card.forEach(([par, s], i) => { const k = r.h0 + i; if (!out[k] || s < out[k].s) out[k] = { s, par, n: r.n }; }); return out; }
// Adds a round. When the list is full, the oldest one that holds no record makes room.
export function add(rs, r, max = 600) { rs.push(r); while (rs.length > max) { const keep = new Set(), top = {}, far = rs.reduce((m, q) => !m || q.dr > m.dr ? q : m, null); keep.add(far); keep.add(r); for (const q of rs) { const k = q.c + '/' + q.f; if (whole(q) && better(q, top[k])) top[k] = q; q.card.forEach(([, s], i) => { const h = q.c + '#' + (q.h0 + i); if (!top[h] || s < top[h].s) top[h] = { s, q }; }); } for (const t of Object.values(top)) keep.add(t.q || t); const i = rs.findIndex(q => !keep.has(q)); rs.splice(Math.max(0, i), 1); } return rs; }
export function totals(rs) {
  const t = { rounds: rs.length, holes: 0, over: 0, birdies: 0, eagles: 0, aces: 0, pars: 0, putts: 0, drive: 0, fw: 0, fn: 0, gr: 0, best: null }; for (const r of rs) { t.drive = Math.max(t.drive, r.dr); t.fw += r.fw; t.fn += r.fn; t.gr += r.gr; if (r.f === 18 && better(r, t.best)) t.best = r; for (const [par, s, pu] of r.card) { t.holes++; t.putts += pu; const d = s - par; t.over += d; if (s === 1) t.aces++; if (d === 0) t.pars++; if (d === -1) t.birdies++; if (d <= -2) t.eagles++; } }
  t.avg = t.holes ? t.over / t.holes * 18 : null; return t;
}
