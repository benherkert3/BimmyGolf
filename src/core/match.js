// Rules for rounds with more than one player: whose turn it is, and who is winning.
export const ORDERS = [['shot', 'Shot by shot', 'Furthest from the hole plays next'], ['hole', 'Hole by hole', 'Finish the hole, then swap']];
export const GAMES = [['stroke', 'Stroke play', 'Lowest total wins'], ['match', 'Match play', 'Win the most holes. Two players'], ['skins', 'Skins', 'Win a hole outright to take the skin. Ties carry over'], ...TEAMS];
import { isContest, rank, news } from './contest.js';
import { TEAMS } from './teams.js';
const add = l => l.reduce((a, b) => a + b, 0);
// cards: one list of strokes per player. The best score on the last hole that was not tied goes first.
export function honours(cards, k) { return cards.map((_, i) => i).sort((a, b) => { for (let h = k - 1; h >= 0; h--) { const d = (cards[a][h] ?? 99) - (cards[b][h] ?? 99); if (d) return d; } return a - b; }); }
// st: [{ strokes, done, dist, out }]. Returns the player to play, or -1 when everyone has finished.
export function nextUp(st, order, first) {
  const l = first.filter(i => !st[i].done && !st[i].out); if (!l.length) return -1; if (order === 'hole') return l[0];
  const tee = l.find(i => !st[i].strokes); if (tee !== undefined) return tee; return l.reduce((m, i) => st[i].dist > st[m].dist + .01 ? i : m, l[0]);
}
export function matchPlay(cards, n) { // two players: holes up for the first, and whether it is decided
  let up = 0, k = 0; for (; k < n; k++) { const a = cards[0][k], b = cards[1][k]; if (a == null || b == null) break; up += Math.sign(b - a); if (Math.abs(up) > n - k - 1) return { up, thru: k + 1, left: n - k - 1, over: true }; } return { up, thru: k, left: n - k, over: k === n };
}
export function skins(cards, n) { const won = cards.map(() => 0); let pot = 1, last = null; for (let k = 0; k < n; k++) { const l = cards.map(c => c[k]); if (l.some(v => v == null)) break; const m = Math.min(...l), w = l.filter(v => v === m).length === 1 ? l.indexOf(m) : -1; if (w >= 0) { won[w] += pot; last = { k, w, pot }; pot = 1; } else { pot++; last = { k, w: -1, pot }; } }
  // Skins still open after the last hole go to the lowest total, if one player has it alone.
  if (last?.k === n - 1 && last.w < 0) { const t = cards.map(add), m = Math.min(...t); pot = last.pot = pot - 1; last.end = true; if (t.filter(v => v === m).length === 1) { last.w = t.indexOf(m); won[last.w] += pot; } } return { won, pot, last }; }
// Somebody who left loses every hole they missed, so they cannot win by not playing.
const whole = (players, cards) => cards.map((c, i) => players[i]?.gone ? Array.from({ length: Math.max(...cards.map(q => q.length)) }, (_, k) => c[k] ?? (cards.some(q => q[k] != null) ? 99 : null)) : c);
export function table(game, players, cards, pars) { // rows for the scoreboard, best first
  if (isContest(game)) return rank(players, cards); const full = whole(players, cards), done = cards.some((c, i) => !players[i].gone && pars.every((_, k) => c[k] != null)), n = pars.length, rows = players.map((p, i) => { const c = cards[i].filter(v => v != null), par = add(pars.filter((_, k) => cards[i][k] != null)); return { i, name: p.name, thru: c.length, total: add(c), par: add(c) - par, out: !!players[i].gone && c.length < n || done && c.length < n }; });
  if (game === 'skins') { const s = skins(full, n); rows.forEach(r => r.pts = s.won[r.i]); rows.sort((a, b) => b.pts - a.pts || a.par - b.par); } else if (game === 'match' && players.length === 2) { const m = matchPlay(full, n); rows.forEach(r => r.pts = r.i ? -m.up : m.up); rows.sort((a, b) => b.pts - a.pts); } else rows.sort((a, b) => a.out - b.out || (a.out ? b.thru - a.thru : 0) || a.par - b.par);
  let pos = 1; rows.forEach((r, k) => { const same = k && (game === 'stroke' ? rows[k - 1].par === r.par && rows[k - 1].out === r.out : rows[k - 1].pts === r.pts); if (!same) pos = k + 1; r.pos = pos; }); return rows;
}
const v = (p, one, many) => p?.many ? many : one, all = l => l.length > 2 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l.join(' and '), s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export function headline(game, players, cards, pars, final) { // the state of play in one sentence
  if (isContest(game)) return news(game, players, cards, final); const n = pars.length, t = table(game, players, cards, pars), a = players[t[0].i].name, A = players[t[0].i], lead = t.filter(r => r.pos === 1);
  if (game === 'match' && players.length === 2) { const m = matchPlay(whole(players, cards), n), u = Math.abs(m.up); if (!m.up) return m.over ? 'The match is halved' : m.thru ? 'All square' : 'Match play'; if (m.over) return m.left ? `${a} ${v(A, 'wins', 'win')} ${u} and ${m.left}` : `${a} ${v(A, 'wins', 'win')} ${u} up`; return `${a} ${v(A, 'is', 'are')} ${u} up with ${m.left} to play`; }
  if (game === 'skins') { const k = skins(whole(players, cards), n), who = all(lead.map(r => players[r.i].name)); if (final) return !t[0].pts ? 'Nobody won a skin' : lead.length > 1 ? `${who} share it with ${s(t[0].pts, 'skin')} each` : `${a} wins with ${s(t[0].pts, 'skin')}`; return k.last ? k.last.w >= 0 ? `${players[k.last.w].name} takes ${s(k.last.pot, 'skin')}${k.last.end ? ' for the lowest total' : ''}` : k.last.end ? `Tied. ${s(k.pot, 'skin')} left over` : `Tied. ${s(k.pot, 'skin')} on the next hole` : 'Skins'; }
  if (lead.length > 1 && A.many) return final ? 'The teams tie' : 'The teams are level'; if (lead.length > 1) return `${all(lead.map(r => players[r.i].name))} ${final ? 'tie' : 'are level'}`; if (!t[1] || t[1].out) return `${a} ${final ? v(A, 'wins', 'win') : v(A, 'leads', 'lead')}`; const d = t[1].par - t[0].par; return final ? `${a} ${v(A, 'wins', 'win')} by ${s(d, 'shot')}` : `${a} ${v(A, 'leads', 'lead')} by ${s(d, 'shot')}`;
}
export const decided = (game, cards, n) => game === 'match' && cards.length === 2 && matchPlay(cards, n).over;
