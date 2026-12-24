// Long jobs are written as generators that pause often. In the background they run a little every frame; when the result is needed at
// once, all() runs what is left in one go. Either way the result is the same.
export const all = g => { let q; do q = g.next(); while (!q.done); return q.value; };
