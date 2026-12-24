// Play money between friends. The low score on a hole takes the stake from everyone else, a tie carries it over, and a player can
// call double or nothing on a putt. Everything is worked out from the scorecards, so every phone in a game gets the same sums.
import { MISS } from './contest.js';
export const STAKES = [0, 5, 20, 100], cash = n => '$' + Math.abs(n), signed = n => n > 0 ? '+' + cash(n) : n < 0 ? '\u2212' + cash(n) : '$0';
export const ROWS = [[0, 'Off'], [5, '$5'], [20, '$20'], [100, '$100']];
// cards[i][k]: scores, null for someone who has left. sides[i][k]: 1 a double or nothing holed, -1 missed. n: holes finished by everyone.
// owe[i][j]: what j owes i, less what i owes j. log[k]: { win, each, carry } with win -1 for a tie.
export function settle(cards, sides, stake, n) {
  const P = cards.length, owe = cards.map(() => Array(P).fill(0)), log = [];
  const pay = (to, from, v) => { owe[to][from] += v; owe[from][to] -= v; };
  let carry = 0;
  for (let k = 0; k < n; k++) {
    const inn = cards.map((c, i) => c[k] == null ? -1 : i).filter(i => i >= 0);
    if (inn.length < 2) { log.push(null); continue; }
    const low = Math.min(...inn.map(i => cards[i][k])), top = low < MISS ? inn.filter(i => cards[i][k] === low) : [], each = stake * (1 + carry);
    if (top.length === 1) { for (const i of inn) if (i !== top[0]) pay(top[0], i, each); carry = 0; } else carry++;
    log.push({ win: top.length === 1 ? top[0] : -1, each, carry });
    for (const i of inn) { const s = sides[i]?.[k]; if (s) for (const j of inn) if (j !== i) pay(i, j, stake * Math.sign(s)); }
  }
  return { owe, log, carry, total: owe.map(r => r.reduce((a, b) => a + b, 0)) };
}
export const debts = (s, names, team) => s.owe.flatMap((r, i) => r.map((v, j) => v > 0 ? `${names[j]} ${team ? 'owe' : 'owes'} ${names[i]} ${cash(v)}${team ? ' each' : ''}` : null)).filter(Boolean);
export function holeNews(s, k, names, stake, last, team) {
  const h = s.log[k]; if (!h) return '';
  if (h.win >= 0) return `${names[h.win]} ${team ? 'take' : 'takes'} ${cash(h.each)}${team ? ' each' : names.length > 2 ? ' from everyone' : ''}`;
  return last ? 'Tied, so nobody takes the last hole' : `Tied. The next hole is worth ${cash(stake * (1 + h.carry))}`;
}
