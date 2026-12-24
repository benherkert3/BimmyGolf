// Short labels for the circles in the scores, never the same for two people. One letter each; a second letter when two names share the first ("Bm", "Bl");
// a number for the second of the same name ("B", "B2"). Everyone's device works from the same list, so everyone sees the same labels.
export function initials(names) {
  const all = names.map(v => { const n = String(v).trim(), m = n.match(/^(.*\S) (\d{1,2})$/); return m ? { s: m[1], num: m[2] } : { s: n, num: '' }; });
  const first = q => ([...q.s][0] || '?').toUpperCase(), want = all.map(q => {
    const near = [...new Set(all.filter(o => first(o) === first(q)).map(o => o.s))], twin = all.filter(o => o.s === q.s).length > 1; let l = first(q);
    if (near.length > 1) { const c = [...q.s]; for (let k = 1; k < c.length; k++) if (/\S/.test(c[k]) && !near.some(s => s !== q.s && [...s][k]?.toLowerCase() === c[k].toLowerCase())) { l += c[k].toLowerCase(); break; } }
    return { l, t: l + (twin ? q.num : '') };
  });
  const used = new Set(want.map(w => w.t)), out = new Set(); // whoever is first keeps a label that two would get, and the next one takes the first free number
  return want.map(({ l, t }) => { if (out.has(t)) { let n = 2; while (used.has(l + n) || out.has(l + n)) n++; t = l + n; } out.add(t); return t; });
}
