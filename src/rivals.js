// Head-to-head records against the people you play online. Each browser has its own lasting tag, shared only inside a game, so
// a friend who changes name or golfer is still the same friend.
export const PHRASES = ['Nice shot', 'Good good?', 'Get in the hole!', 'Lucky bounce', 'My grandma hits it further', 'You still in the trees?', 'That\'s a snowman', 'Don\'t choke', 'Pay up', 'Rent free', 'Six seven!', 'Fore!', 'Double or nothing!'];
export const MOVES = [['griddy', 'Griddy'], ['sixseven', 'Six seven'], ['justice', 'Orange justice'], ['floss', 'Floss'], ['carlton', 'Carlton'], ['cabbage', 'Cabbage patch'], ['flex', 'Flex'], ['laugh', 'Laugh'], ['clap', 'Slow clap'], ['kiss', 'Blow a kiss'], ['shrug', 'Shrug'], ['tongue', 'Tongue out']];
export const myTag = store => { let t = store.get('rid', null); if (typeof t !== 'string' || t.length < 8) { t = 'r' + Array.from(crypto.getRandomValues(new Uint8Array(11)), b => (b % 36).toString(36)).join(''); store.set('rid', t); } return t; };
// One finished round between two players. d: by how much I won (negative: lost). unit: what it was counted in.
export function note(all, rid, name, d, unit, go, o = {}, t = Date.now()) { // o: { c: course, f: holes, me, you } scores to par
  const r = all[rid] ??= { n: name, w: 0, l: 0, t: 0, s: 0, log: [] }; if (r.go === go) return r; r.go = go; r.n = name; r.at = t; r[d > 0 ? 'w' : d < 0 ? 'l' : 't']++; r.s = d > 0 ? Math.max(0, r.s) + 1 : d < 0 ? Math.min(0, r.s) - 1 : 0; r.log = [{ t, d, unit, ...o }, ...(r.log || [])].slice(0, 20);
  if (unit !== 'contest') { if (d > (r.b?.d || 0)) r.b = { d, unit }; if (-d > (r.x?.d || 0)) r.x = { d: -d, unit }; } const keys = Object.keys(all); if (keys.length > 40) delete all[keys.sort((a, b) => (all[a].at || 0) - (all[b].at || 0))[0]]; return r;
}
// A finished cup night between two players: d above 0 when I came out ahead.
export function cupNote(all, rid, name, d, id) { const r = all[rid] ??= { n: name, w: 0, l: 0, t: 0, s: 0, log: [], at: Date.now() }; if (r.cup === id) return r; r.cup = id; r.cups ??= [0, 0]; if (d) r.cups[d > 0 ? 0 : 1]++; return r; }
// Play money won from (or lost to) one player, over every game.
export function purse(all, rid, name, v, go) { const r = all[rid] ??= { n: name, w: 0, l: 0, t: 0, s: 0, log: [], at: Date.now() }; if (r.paid === go) return r; r.paid = go; r.cash = (r.cash || 0) + v; return r; }
export const wallet = r => r.cash ? `You are $${Math.abs(r.cash)} ${r.cash > 0 ? 'up' : 'down'}` : '';
export const cups = r => r.cups?.some(Boolean) ? `Cup nights ${r.cups[0]}\u2013${r.cups[1]}` : '';
const many = (n, u) => `${n} ${u}${n === 1 ? '' : u === 'hole' || u === 'skin' || u === 'shot' ? 's' : ''}`;
export const tally = r => `${r.w}\u2013${r.l}${r.t ? `\u2013${r.t}` : ''}`;
export const streak = r => r.s > 1 ? `You won the last ${r.s}` : r.s < -1 ? `${r.n} won the last ${-r.s}` : r.s === 1 ? 'You won last time' : r.s === -1 ? `${r.n} won last time` : 'Tied last time';
export const lead = r => r.w === r.l ? `Level with ${r.n}, ${r.w}\u2013${r.l}` : r.w > r.l ? `You lead ${r.n} ${r.w}\u2013${r.l}` : `${r.n} leads you ${r.l}\u2013${r.w}`;
export const best = r => r.b ? `by ${many(r.b.d, r.b.unit)}` : '\u2013';
// How a pair finished: positive when the first one won. Null when either did not finish and the match was not settled.
export function margin(game, rows, a, b, n) { const A = rows.find(r => r.i === a), B = rows.find(r => r.i === b); if (!A || !B) return null; if (game === 'match' && rows.length === 2) return A.thru && A.thru === B.thru && (A.thru === n || Math.abs(A.pts) > n - A.thru) ? { d: A.pts, unit: 'hole' } : null; if (A.thru < n || B.thru < n) return null; if (game === 'pin' || game === 'drive') return { d: Math.sign(B.pos - A.pos), unit: 'contest' }; return game === 'skins' ? { d: A.pts - B.pts, unit: 'skin' } : { d: B.par - A.par, unit: 'shot' }; }
