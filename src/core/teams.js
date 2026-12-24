// Two against two. Best ball: everyone plays their own ball and the better score counts. Scramble: both hit, then both play
// from the better ball. Everything is worked out from the shots themselves, so every phone in a game agrees without asking.
export const TEAMS = [['best', '2v2 best ball', 'Your own ball each. The better score counts for the team'], ['scramble', '2v2 scramble', 'Both hit, then both play from the better ball']];
export const isTeam = g => g === 'best' || g === 'scramble', BY = [['match', 'Holes won', 'The better team score takes the hole'], ['stroke', 'Total strokes', 'Lowest team total wins']];
// Who plays with whom. pair: which of the other three partners the first player.
export const sides = (pair = 0) => [0, 1, 2, 3].map(i => i === 0 || i === pair + 1 ? 0 : 1);
export const duo = l => l.join(' and ');
// Four players and their cards become two teams and theirs, so the ordinary scoring rules can be used.
export function fold(players, cards) {
  const two = [0, 1].map(t => players.filter(p => p.team === t)), n = Math.max(0, ...cards.map(c => c.length));
  return { players: two.map(l => ({ name: duo(l.map(p => p.name)), many: true, l })), cards: two.map(l => Array.from({ length: n }, (_, k) => { const v = l.map(p => cards[players.indexOf(p)][k]).filter(x => x != null); return v.length ? Math.min(...v) : null; })) };
}
export const foldSides = (players, list) => [0, 1].map(t => Array.from({ length: 18 }, (_, k) => Math.sign(players.reduce((a, p, i) => p.team === t ? a + (list[i]?.[k] || 0) : a, 0))));
// About how many more strokes a ball needs, from how far away it is (metres) and what it is sitting on.
export function toGo(d, lie, mini) {
  if (mini) return 1 + Math.min(2.4, d * .17); const y = d * 1.0936, putt = 1 + .95 * (1 - Math.exp(-d / 4.5)) + d * .012; if (lie === 'green') return putt; if (lie === 'fringe') return putt + .16;
  return 2.32 + y * .0042 + ({ tee: 0, fairway: 0, semi: .07, path: .1, rough: .19, deep: .38, bunker: .36, sand: .3 }[lie] ?? .3);
}
// One team's hole so far. l: for each partner, { shots: [{ s: strokes, done, left, ball }], out }. start: the tee.
// n: shots chosen. wait: who still has to hit this one. half: one partner has already hit. from: whose ball is in use.
export function scramble(l, start) {
  let n = 0, strokes = 0, ball = start, from = -1;
  for (; n < 40;) {
    const have = l.map(p => p.shots[n]), wait = l.map((p, i) => !have[i] && !p.out ? i : -1).filter(i => i >= 0), got = have.filter(Boolean), base = { n, strokes, ball, from, done: false, wait, half: got.length > 0 };
    if (wait.length && !have.some(h => h?.done && h.s === strokes + 1)) return base; if (!got.length) return base; // holed with this very shot: nobody can better it
    let best = -1, v = 1e9; have.forEach((h, i) => { if (!h) return; const q = h.done ? h.s : h.s + h.left; if (q < v - 1e-6) { v = q; best = i; } });
    ({ s: strokes, ball } = have[best]); from = best; n++; if (have[best].done) return { n, strokes, ball, from, done: true, wait: [], half: false };
  }
  return { n, strokes, ball, from, done: true, wait: [], half: false };
}
// Computer golfers for the empty places: friends who are not already playing.
export function fill(ids, taken, n, seed) { let h = 7; for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const free = ids.filter(i => !taken.includes(i)), out = []; while (out.length < n && free.length) out.push(free.splice(h % free.length, 1)[0]), h = (h * 1103515245 + 12345) >>> 0; return out; }
