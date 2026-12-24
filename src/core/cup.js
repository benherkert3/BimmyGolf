// Cup nights: a few rounds in a row with the same people, points after each one, and a trophy at the end. Rules only.
// cup: { id, mix, size, courses: [course ids], rounds: [{ c: course, r: [[player id, name, points, score to par]] }] }
export const COUNTS = [[3, '3 rounds'], [4, '4 rounds'], [5, '5 rounds']], MIXES = [['mix', 'Mixed', 'Golf and mini golf in turn'], ['real', 'Golf', 'Real courses only'], ['mini', 'Mini golf', 'Mini golf only']];
export const SIZES = [['short', 'Short', '3 holes a round'], ['mid', 'Medium', '3 holes of golf, 9 of mini golf'], ['long', 'Long', '9 holes a round']], PLACES = [5, 3, 2, 1];
export const holesFor = (size, mini) => size === 'long' || size === 'mid' && mini ? 9 : 3;
const shuffle = (l, r) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
// The courses for a cup. Nothing comes up twice until every course of its kind has been used.
export function drawCourses(mix, n, real, minis, r = Math.random) { const deck = l => { let d = []; return () => (d.length ? d : d = shuffle(l, r)).pop(); }, a = deck(real), b = deck(minis); return Array.from({ length: n }, (_, i) => mix === 'real' || mix === 'mix' && i % 2 === 0 ? a() : b()); }
export const newCup = (o, real, minis, r = Math.random) => ({ id: 'c' + Date.now().toString(36) + Math.floor(r() * 1296).toString(36), mix: o.mix, size: o.size, courses: drawCourses(o.mix, o.n, real, minis, r), rounds: [], ...(o.pairs ? { pairs: true } : {}) });
export const over = c => c.rounds.length >= c.courses.length, last = c => c.rounds.length === c.courses.length - 1, upNext = c => c.courses[c.rounds.length];
// Points for one round. rows: [{ id, name, par, thru }]. Level players each get the better place. Unfinished rounds score nothing.
export function points(rows, holes, double) { const done = rows.filter(r => r.thru >= holes); return rows.map(r => [r.id, r.name, r.thru >= holes ? (PLACES[done.filter(q => q.par < r.par).length] || 0) * (double ? 2 : 1) : 0, r.thru ? r.par : null]); }
export const award = (cup, course, rows, holes) => ({ ...cup, rounds: [...cup.rounds, { c: course, r: points(rows, holes, last(cup)) }] });
// The running table: points, then rounds won, then total score.
export function standings(cup) {
  const m = new Map(); for (const g of cup.rounds) { const top = Math.max(...g.r.map(q => q[2])); for (const [id, name, pts, par] of g.r) { const t = m.get(id) || m.set(id, { id, name, pts: 0, wins: 0, par: 0, played: 0 }).get(id); t.name = name; t.pts += pts; t.par += par || 0; if (par !== null) t.played++; if (pts && pts === top) t.wins++; } }
  const level = !over(cup), cmp = (a, b) => b.pts - a.pts || b.wins - a.wins || b.played - a.played || a.par - b.par, l = [...m.values()].sort(cmp); l.forEach((r, i) => r.pos = i && (level ? l[i - 1].pts === r.pts : !cmp(l[i - 1], r)) ? l[i - 1].pos : i + 1); return l;
}
const and = l => l.length > 2 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l.join(' and ');
export function news(cup) { const t = standings(cup); if (!t.length) return 'Cup night'; const top = t.filter(r => r.pos === 1), who = and(top.map(r => r.name)); if (over(cup)) return top.length > 1 ? `${who} ${cup.pairs && top.length === 2 ? 'win the cup together' : 'share the cup'}` : `${who} wins the cup`; const d = t[0].pts - (t[1]?.pts ?? 0); return t.length > 1 && !d ? `${and(t.filter(r => r.pts === t[0].pts).map(r => r.name))} are level at the top` : `${t[0].name} leads by ${d} point${d === 1 ? '' : 's'}`; }
// Level on points but not level: say what settled it.
export function why(cup) { if (!over(cup)) return ''; const t = standings(cup), a = t[0], b = t.find(r => r.pos > 1); if (!a || !b || a.pts !== b.pts) return ''; return `Level on points, decided by ${a.wins !== b.wins ? 'rounds won' : a.played !== b.played ? 'rounds played' : 'total score'}.`; }
// What another player sends is checked before use.
export function cleanCup(c, idx, name) {
  if (!c || typeof c !== 'object' || !Array.isArray(c.courses) || !Array.isArray(c.rounds)) return null; const has = k => typeof k === 'string' && Object.hasOwn(idx, k), courses = c.courses.slice(0, 5); if (!courses.length || !courses.every(has) || c.rounds.length > courses.length) return null; const num = (v, a, b) => Number.isInteger(v) ? Math.min(b, Math.max(a, v)) : 0;
  const rounds = c.rounds.map(g => g && has(g.c) && Array.isArray(g.r) ? { c: g.c, r: g.r.slice(0, 8).filter(Array.isArray).map(q => [String(q[0]).slice(0, 16), name(q[1]), num(q[2], 0, 10), q[3] === null ? null : num(q[3], -60, 200)]) } : null); if (rounds.includes(null)) return null;
  return { id: String(c.id).slice(0, 16), mix: MIXES.some(m => m[0] === c.mix) ? c.mix : 'mix', size: SIZES.some(m => m[0] === c.size) ? c.size : 'mid', courses, rounds, ...(c.pairs ? { pairs: true } : {}) };
}
