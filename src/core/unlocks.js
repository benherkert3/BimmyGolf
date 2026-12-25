// Things you earn: outfits, club finishes and putters. What counts is worked out from the saved records, so older saves get credit too,
// and anything earned stays earned.
import { tally } from './drills.js';
const plural = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;
export const FITS = {
  champ: { name: 'Champion’s jacket', how: 'Win a cup night', need: f => [f.cupWins, 1], o: { top: 'suit', topc: '#17573a', top2: '#f5f4ef', tie: '#c9a24b', vest: false, legs: 'pants', legc: '#c9b28a', shoes: 'oxford', shoec: '#4a2f1c', square: '#c9a24b' } },
  league: { name: 'Season blazer', how: 'Win a crew season', need: f => [f.seasons, 1], o: { top: 'suit', topc: '#1b2947', top2: '#f5f4ef', tie: '#17573a', vest: false, legs: 'pants', legc: '#e8e2d2', shoes: 'court', shoec: '#1b2947', square: '#17573a', chain: 'thin' } },
  dinner: { name: 'White dinner jacket', how: 'Win a career event', need: f => [f.wins, 1], o: { top: 'suit', topc: '#f1eee6', top2: '#fdfdfb', tie: '#17181b', vest: false, legs: 'pants', legc: '#17181b', shoes: 'oxford', shoec: '#17181b', square: '#a92b2b' } },
  major: { name: 'Major pinstripes', how: 'Win a major in your career', need: f => [f.majors, 1], o: { top: 'suit', topc: '#3a1f4d', top2: '#17181b', stripe: true, vest: true, chain: 'big', legs: 'pants', legc: '#3a1f4d', shoes: 'oxford', shoec: '#17181b', square: '#c9a24b' } },
  ace: { name: 'All white', how: 'Make a hole in one on a real course', need: f => [f.aces, 1], o: { top: 'polo', topc: '#fbfaf6', top2: '#fbfaf6', logo: 'BG', legs: 'pants', legc: '#fbfaf6', belt: '#f1eee6', shoes: 'court', shoec: '#d9dbdd', hat: 'cap', hatc: '#fbfaf6', hatl: 'BG', specs: 'shades' } },
  night: { name: 'After dark', how: 'Make 5 holes in one at mini golf', need: f => [f.miniAces, 5], o: { top: 'hoodie', topc: '#0e0f12', top2: '#3be08f', hood: true, logo: 'BG', legs: 'pants', legc: '#0e0f12', shoes: 'knit', shoec: '#17181b', hat: 'mask', hatc: '#0e0f12', chain: 'big' } },
  regular: { name: 'Club regular', how: 'Finish 20 rounds', need: f => [f.rounds, 20], o: { top: 'sweater', topc: '#1f6b43', top2: '#f5f4ef', logo: 'BG', legs: 'shorts', legc: '#e8e2d2', shoes: 'golf', shoec: '#f5f4ef', hat: 'bucket', hatc: '#1f6b43' } },
  range: { name: 'Range master', how: 'Win gold in all five range challenges', need: f => [f.golds, 5], o: { top: 'quarter', topc: '#b3342a', top2: '#f5f4ef', logo: 'BG', legs: 'slim', legc: '#17181b', belt: '#f5f4ef', shoes: 'golf', shoec: '#f5f4ef', hat: 'visor', hatc: '#b3342a', hatl: 'BG' } },
};
// Colours, roughness and shine of the wood heads, the irons and putter, and the shaft; then the grip.
export const CLUBS = {
  steel: { name: 'Steel' },
  black: { name: 'Blackout', how: 'Make 10 birdies', need: f => [f.birdies, 10], m: ['#08090b', .42, .3, '#24272c', .34, .9, '#15171a', '#08090b'] },
  copper: { name: 'Copper', how: 'Make an eagle', need: f => [f.eagles, 1], m: ['#6b2f17', .22, .8, '#d08050', .24, 1, '#b9bec4', '#3a2116'] },
  ice: { name: 'Ice blue', how: 'Hit a 320 yard drive', need: f => [f.drive, 320], unit: 'yd', m: ['#1d6fb8', .16, .6, '#9fc9e8', .18, 1, '#dfeaf2', '#f1f3f5'] },
  leaf: { name: 'Leaf green', how: 'Beat friends online 5 times', need: f => [f.beat, 5], m: ['#0f7a43', .18, .55, '#48b27c', .24, 1, '#17191d', '#0f7a43'] },
  red: { name: 'Picker red', how: 'Win a medal in all five range challenges', need: f => [f.medals, 5], m: ['#8e1f18', .2, .6, '#d9dcdf', .22, 1, '#e9ebec', '#8e1f18'] },
  gold: { name: 'Gold', how: 'Win 3 career events', need: f => [f.wins, 3], m: ['#c8922a', .18, 1, '#e4b64c', .18, 1, '#1b1c1f', '#17181b'] },
};
export const PUTTS = {
  mallet: { name: 'Mallet' },
  blade: { name: 'Blade', how: 'Finish a round of mini golf under par', need: f => [f.miniUnder, 1] },
  croquet: { name: 'Croquet mallet', how: 'Play 3 cup nights to the end', need: f => [f.cups, 3] },
  leaf: { name: 'Leaf putter', how: 'Finish within 3 feet in closest to the pin', need: f => [f.close, 1] },
};
export const KINDS = [['fit', FITS, 'outfit'], ['club', CLUBS, 'clubs'], ['putt', PUTTS, 'putter']];
const sum = (l, f) => (Array.isArray(l) ? l : []).reduce((a, x) => a + (f(x) || 0), 0);
export function facts(s, mini) { // s: rounds, career, cups, rivals, duels, marks, drills as saved
  const f = { rounds: 0, aces: 0, miniAces: 0, miniUnder: 0, birdies: 0, eagles: 0, drive: 0, wins: 0, majors: 0, cups: 0, cupWins: 0, beat: 0, close: 0, seasons: 0, ...tally(s.drills) }, c = s.career?.stats || {}, cr = { aces: 0, birdies: 0, eagles: 0, miniAces: 0 };
  for (const r of Array.isArray(s.rounds) ? s.rounds : []) { if (!Array.isArray(r.card)) continue; const m = mini(r.c); f.rounds++; const t = r.m ? cr : f; /* a career counts its own shots: whichever tally is ahead */ if (m && r.p < 0) f.miniUnder++; if (!m) f.drive = Math.max(f.drive, r.dr || 0); for (const [par, n] of r.card) { if (n === 1) t[m ? 'miniAces' : 'aces']++; if (!m) { if (n - par === -1) t.birdies++; if (n - par <= -2) t.eagles++; } } }
  for (const k of ['aces', 'birdies', 'eagles']) f[k] += Math.max(c[k] || 0, cr[k]); f.drive = Math.max(f.drive, c.drive || 0); f.wins = c.wins || 0; f.majors = c.majors?.length || 0;
  const M = s.marks || {}; f.close = sum(M.pin, e => e.v <= 36); f.aces += sum(M.pin, e => e.v <= 0); f.drive = Math.floor(Math.max(f.drive, ...(M.drive || []).map(e => (9000 - e.v) / 10)));
  f.seasons = sum(s.seasons, q => q.me ? 1 : 0); f.cups = sum(s.cups, () => 1); f.cupWins = sum(s.cups, q => q.me !== false); f.beat = sum(Object.values(s.rivals || {}), r => r.w) + sum(s.duels, d => d.w); return f;
}
// Adds what has been earned to have = { 'fit.champ': time }, and returns the new ones.
export function earn(have, f, t = Date.now()) { const out = []; for (const [k, l] of KINDS) for (const id in l) { const q = l[id], key = `${k}.${id}`; if (!q.need || have[key]) continue; const [a, b] = q.need(f); if (a >= b) { have[key] = t; out.push({ kind: k, id, name: q.name }); } } return out; }
export const owned = (have, k, id) => { const q = KINDS.find(x => x[0] === k)?.[1]; return !!q && Object.hasOwn(q, id) && (!q[id].need || !!have[`${k}.${id}`]); };
export const goal = (q, f) => { const [a, b] = q.need(f); return b > 1 ? `${q.how}. ${q.unit ? `Best so far: ${a} ${q.unit}` : `${Math.min(a, b)} of ${b} so far`}` : q.how; };
// The golfer as they step out: kit = { fit, club, putt }, only what has been earned.
export function dress(l, kit, have) { const k = kit || {}, on = (t, d) => k[t] && owned(have, t, k[t]) ? k[t] : d, fit = on('fit', ''), g = { ...l, gear: { club: on('club', 'steel'), putt: on('putt', 'mallet') } }; if (fit) { g.outfits = [...l.outfits, { ...FITS[fit].o, glove: false, label: FITS[fit].name }]; g.wearing = l.outfits.length; } return g; }
export const cleanGear = g => ({ club: Object.hasOwn(CLUBS, g?.club) ? g.club : 'steel', putt: Object.hasOwn(PUTTS, g?.putt) ? g.putt : 'mallet' });
export const news = l => l.length === 1 ? `Unlocked: ${l[0].name}` : `Unlocked ${plural(l.length, 'new thing')}: ${l.slice(0, 3).map(q => q.name).join(', ')}${l.length > 3 ? ' and more' : ''}`;
