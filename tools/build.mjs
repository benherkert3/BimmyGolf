// Turn cached OSM + elevation data into compact game course files in public/courses.
// Usage: node tools/build.mjs [id ...]
import fs from 'node:fs';
import zlib from 'node:zlib';
import { PNG } from 'pngjs';
import { SITES } from './courses.mjs';
import { INFO } from './course-info.mjs';

const Z = 15, N = 2 ** Z, STEP = 6, MARGIN = 650;
const tileX = lon => (lon + 180) / 360 * N;
const tileY = lat => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * N;
const tiles = new Map();
function pixel(px, py) { // global pixel coordinates -> metres
  const k = `${px >> 8}_${py >> 8}`;
  if (!tiles.has(k)) { const f = `tools/cache/dem/${k}.png`; tiles.set(k, fs.existsSync(f) ? PNG.sync.read(fs.readFileSync(f)).data : null); }
  const d = tiles.get(k); if (!d) return null;
  const i = ((py & 255) * 256 + (px & 255)) * 4;
  return d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768;
}
function elevation(lat, lon) {
  const x = tileX(lon) * 256 - .5, y = tileY(lat) * 256 - .5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const v = [pixel(x0, y0), pixel(x0 + 1, y0), pixel(x0, y0 + 1), pixel(x0 + 1, y0 + 1)];
  if (v.some(a => a === null)) return null;
  return (v[0] * (1 - fx) + v[1] * fx) * (1 - fy) + (v[2] * (1 - fx) + v[3] * fx) * fy;
}

// Join relation member ways into closed rings.
function rings(ways) {
  const segs = ways.map(w => w.slice()), out = [];
  const eq = (a, b) => a.lat === b.lat && a.lon === b.lon;
  while (segs.length) {
    const r = segs.pop();
    for (let again = true; again && !eq(r[0], r.at(-1));) {
      again = false;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i], e = r.at(-1);
        if (eq(s[0], e)) r.push(...s.slice(1)); else if (eq(s.at(-1), e)) r.push(...s.slice(0, -1).reverse()); else continue;
        segs.splice(i, 1); again = true; break;
      }
    }
    if (r.length > 3 && eq(r[0], r.at(-1))) out.push(r);
  }
  return out;
}
function simplify(p, tol) { // Douglas-Peucker
  if (p.length < 3) return p;
  let m = 0, k = 0; const [a, b] = [p[0], p.at(-1)], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  for (let i = 1; i < p.length - 1; i++) {
    const t = L ? Math.max(0, Math.min(1, ((p[i][0] - a[0]) * dx + (p[i][1] - a[1]) * dy) / L)) : 0;
    const d = Math.hypot(p[i][0] - a[0] - t * dx, p[i][1] - a[1] - t * dy); if (d > m) { m = d; k = i; }
  }
  return m > tol ? [...simplify(p.slice(0, k + 1), tol).slice(0, -1), ...simplify(p.slice(k), tol)] : [a, b];
}
const num = h => +(h.tags.ref.match(/\d+/)?.[0]);
const r1 = v => Math.round(v * 10) / 10;

function build(id) {
  const info = INFO[id], src = info.site || id, els = JSON.parse(fs.readFileSync(`tools/cache/${src}.osm.json`)).elements, site = SITES[src];
  let hw = els.filter(e => e.type === 'way' && e.tags?.golf === 'hole' && info.pick(e));
  const by = new Map(); for (const h of hw) { const n = num(h); if (by.has(n)) console.log('  duplicate hole', n, h.id, by.get(n).id); else by.set(n, h); }
  hw = [...by.values()].sort((a, b) => num(a) - num(b));
  const lat0 = site.lat, lon0 = site.lon, kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110950;
  const P = g => [(g.lon - lon0) * kx, (g.lat - lat0) * ky]; // x east, y north
  const holes = hw.map(h => ({ n: num(h), par: info.par?.[num(h) - 1] ?? +h.tags.par, hcp: +(h.tags.handicap || h.tags['handicap:men'] || 0), line: h.geometry.map(P) }));
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const h of holes) for (const [x, y] of h.line) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  x0 -= MARGIN; y0 -= MARGIN; x1 += MARGIN; y1 += MARGIN;
  const near = (p, m) => p.some(([x, y]) => x > x0 + m && x < x1 - m && y > y0 + m && y < y1 - m);

  const polys = { fairway: [], green: [], tee: [], bunker: [], water: [], wood: [], sand: [], scrub: [], building: [] };
  const trees = [], paths = [], roads = [];
  const cls = t => {
    const g = t.golf;
    if (g === 'fairway' || g === 'green' || g === 'tee' || g === 'bunker') return g;
    if (g === 'water_hazard' || g === 'lateral_water_hazard' || t.natural === 'water') return 'water';
    if (t.natural === 'wood' || t.landuse === 'forest') return 'wood';
    if (t.natural === 'sand' || t.natural === 'beach') return 'sand';
    if (t.natural === 'scrub') return 'scrub';
    if (t.building) return 'building';
  };
  for (const e of els) {
    const t = e.tags || {};
    if (e.type === 'node') { if (t.natural === 'tree') { const p = P(e); if (near([p], 100)) trees.push(r1(p[0]), r1(p[1])); } continue; }
    const c = cls(t), tol = { green: .15, tee: .15, bunker: .15, fairway: .3, building: .3 }[c] ?? .8;
    let outer = [], inner = [];
    if (e.type === 'way' && e.geometry) outer = [e.geometry];
    else if (e.type === 'relation') {
      outer = rings(e.members.filter(m => m.geometry && m.role !== 'inner').map(m => m.geometry));
      inner = rings(e.members.filter(m => m.geometry && m.role === 'inner').map(m => m.geometry));
    }
    const conv = g => simplify(g.map(P), tol).map(([x, y]) => [r1(x), r1(y)]);
    if (c) {
      const isClosed = g => g.length > 3 && g[0].lat === g.at(-1).lat && g[0].lon === g.at(-1).lon;
      const rs = outer.filter(isClosed).map(conv).filter(p => p.length > 3 && near(p, c === 'building' ? 250 : 0));
      if (!rs.length) continue;
      const rec = [...rs, ...inner.map(conv).filter(p => p.length > 3)].map(p => p.slice(0, -1).flat());
      polys[c].push(rec);
    } else if (e.type === 'way' && (t.golf === 'cartpath' || t.golf === 'path' || t.highway)) {
      const p = simplify(e.geometry.map(P), .5).map(([x, y]) => [r1(x), r1(y)]);
      if (near(p, 250)) (t.golf || /path|track|service/.test(t.highway) ? paths : roads).push(p.flat());
    } else if (e.type === 'way' && t.natural === 'tree_row') {
      const p = e.geometry.map(P);
      for (let i = 1; i < p.length; i++) { const L = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); for (let s = 0; s < L; s += 7) trees.push(r1(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * s / L), r1(p[i - 1][1] + (p[i][1] - p[i - 1][1]) * s / L)); }
    }
  }
  // Elevation grid, 2 cm steps, delta-coded and deflated.
  const w = Math.ceil((x1 - x0) / STEP) + 1, h = Math.ceil((y1 - y0) / STEP) + 1, H = new Float64Array(w * h);
  let lo = 1e9, hi = -1e9, miss = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let v = elevation(lat0 + (y0 + j * STEP) / ky, lon0 + (x0 + i * STEP) / kx);
    if (v === null) { miss++; v = i ? H[j * w + i - 1] : 0; }
    H[j * w + i] = v; lo = Math.min(lo, v); hi = Math.max(hi, v);
  }
  if (info.despike) { // flat coastal sites where the survey mixes in treetops and pond returns
    const [min, max] = info.despike; let A = H.map(v => Math.min(max, Math.max(min, v)));
    const med = new Float64Array(A.length); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const l = []; for (let q = -4; q <= 4; q++) for (let p = -4; p <= 4; p++) l.push(A[Math.min(h - 1, Math.max(0, j + q)) * w + Math.min(w - 1, Math.max(0, i + p))]); l.sort((a, b) => a - b); med[j * w + i] = l[40]; }
    A = med; for (let pass = 0; pass < 3; pass++) for (const d of [1, w]) { const B = A.slice(); for (let k = 2 * d; k < A.length - 2 * d; k++) B[k] = (A[k - 2 * d] + A[k - d] + A[k] + A[k + d] + A[k + 2 * d]) / 5; A = B; }
    lo = 1e9; for (let k = 0; k < A.length; k++) { H[k] = A[k]; lo = Math.min(lo, A[k]); } console.log('  despiked to', lo.toFixed(1), '-', A.reduce((a, b) => Math.max(a, b)).toFixed(1));
  }
  { // single bad survey points
    const A = H.slice(); let fixed = 0; for (let j = 2; j < h - 2; j++) for (let i = 2; i < w - 2; i++) { const l = []; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) l.push(A[(j + q) * w + i + p]); l.sort((a, b) => a - b); if (Math.abs(A[j * w + i] - l[12]) > 22) { H[j * w + i] = l[12]; fixed++; } } if (fixed) { console.log('  fixed', fixed, 'bad heights'); lo = 1e9; for (const v of H) lo = Math.min(lo, v); }
  }
  if (info.sea !== undefined) { // survey tiles over open water filled with one made-up height
    const A = Float64Array.from(H, v => Math.round(v * 50)), bad = new Uint8Array(w * h), segs = holes.flatMap(o => o.line); let n = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let same = 0; const v = A[j * w + i]; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) same += A[Math.min(h - 1, Math.max(0, j + q)) * w + Math.min(w - 1, Math.max(0, i + p))] === v; bad[j * w + i] = same > 13 ? 1 : 0; }
    const B = H.slice(), seen = new Uint8Array(w * h); for (let s = 0; s < w * h; s++) if (bad[s] && !seen[s]) { const c = [s]; seen[s] = 1; for (let q = 0; q < c.length; q++) for (const d of [1, -1, w, -w]) { const k = c[q] + d; if (k >= 0 && k < w * h && !seen[k] && bad[k]) { seen[k] = 1; c.push(k); } } if (c.length < 500 || !c.some(k => k % w < 3 || k % w > w - 4 || k < 3 * w || k > (h - 3) * w)) continue; let near = 1e9; for (const k of c) { const x = x0 + k % w * STEP, y = y0 + (k / w | 0) * STEP; for (const [a, b] of segs) near = Math.min(near, Math.hypot(x - a, y - b)); } if (near < 40) continue; for (const k of c) for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const m = k + q * w + p; if (m >= 0 && m < w * h) { B[m] = info.sea - 4; n++; } } }
    H.set(B); if (n) console.log('  cleared made-up heights');
  }
  if (info.lift !== undefined) { // marshy sites where the survey dips below sea level on the course itself
    const segs = holes.flatMap(o => o.line.slice(1).map((q, i) => [o.line[i], q]));
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i, x = x0 + i * STEP, y = y0 + j * STEP; if (H[k] >= info.lift) continue; let d = 1e9; for (const [a, b] of segs) { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); d = Math.min(d, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)); } const u = Math.max(0, Math.min(1, (95 - d) / 45)); H[k] += (info.lift - H[k]) * u * u * (3 - 2 * u); }
  }
  if (info.sea !== undefined) { // open sea drops to a clean floor; small low spots inland are survey noise, so lift them
    const seen = new Uint8Array(w * h);
    for (let s = 0; s < w * h; s++) if (!seen[s] && H[s] < info.sea) {
      const c = [s]; seen[s] = 1;
      for (let q = 0; q < c.length; q++) for (const d of [1, -1, w, -w]) { const k = c[q] + d; if (k >= 0 && k < w * h && !seen[k] && H[k] < info.sea) { seen[k] = 1; c.push(k); } }
      const v = c.length > 1500 ? info.sea - 4 : info.sea + .35; for (const k of c) H[k] = v;
    }
    lo = info.sea - 4;
  }
  const D = new Int16Array(w * h);
  for (let j = 0; j < h; j++) { let p = 0; for (let i = 0; i < w; i++) { const q = Math.round((H[j * w + i] - lo) / .02) - 32000; D[j * w + i] = q - p; p = q; } }
  const bin = zlib.deflateSync(Buffer.from(D.buffer), { level: 9 });
  const len = l => l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0);
  { const inside = (p, r) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > p[1]) !== (r[j + 1] > p[1]) && p[0] < (r[j] - r[i]) * (p[1] - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; }, on = p => polys.green.some(g => inside(p, g[0])); for (const o of holes) if (on(o.line[0]) && !on(o.line.at(-1))) { o.line.reverse(); console.log('  turned hole', o.n, 'round'); } }
  { const inside = (p, r) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > p[1]) !== (r[j + 1] > p[1]) && p[0] < (r[j] - r[i]) * (p[1] - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
    for (const o of holes) { const [x, y] = o.line.at(-1); if (polys.green.some(g => { let m = 1e9; for (let i = 0; i < g[0].length; i += 2) m = Math.min(m, Math.hypot(g[0][i] - x, g[0][i + 1] - y)); return m < 12 || inside([x, y], g[0]); })) continue; polys.green.push([Array.from({ length: 18 }, (_, i) => { const a = i / 18 * 6.2832, q = 12.5 + 1.6 * Math.sin(a * 2 + 1) + Math.sin(a * 3); return [r1(x + Math.cos(a) * q), r1(y + Math.sin(a) * q)]; }).flat()]); console.log('  laid a green on hole', o.n); } }
  const { pick, par, despike, site: _, lift, ...pub } = info;
  const out = { id, ...pub, grid: { x0, y0, w, h, step: STEP, base: r1(lo) }, polys, trees, paths, roads,
    holes: holes.map(o => ({ ...o, yards: Math.round(len(o.line) * 1.09361), line: o.line.map(p => p.map(r1)) })) };
  out.grid.base = lo;
  fs.mkdirSync('public/courses', { recursive: true });
  out.heights = bin.toString('base64'); const js = JSON.stringify(out); fs.writeFileSync(`public/courses/${id}.json`, js);
  const tp = holes.reduce((s, o) => s + o.par, 0), ty = out.holes.reduce((s, o) => s + o.yards, 0);
  // Every hole must have a green at the end of its line.
  const inside = (p, r) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > p[1]) !== (r[j + 1] > p[1]) && p[0] < (r[j] - r[i]) * (p[1] - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  const bad = holes.filter(o => !polys.green.some(g => inside(o.line.at(-1), g[0]))).map(o => o.n);
  const offFw = holes.filter(o => o.par > 3 && !polys.fairway.some(g => g.some(r => o.line.slice(1, -1).some(p => inside(p, r))))).map(o => o.n);
  console.log(id.padEnd(11), 'holes', holes.length, 'par', tp, 'yds', ty, 'elev', lo.toFixed(0) + '-' + hi.toFixed(0), 'missing', miss, 'json', (js.length / 1e3 | 0) + 'k', 'bin', (bin.length / 1e3 | 0) + 'k',
    'trees', trees.length / 2, 'wood', polys.wood.length, 'no-green', bad.join(',') || '-', 'no-fairway', offFw.join(',') || '-');
  const mx = Math.min(...holes.flatMap(o => o.line.map(p => p[0]))), my = Math.max(...holes.flatMap(o => o.line.map(p => p[1])));
  return { id, ...pub, par: tp, yards: ty, map: holes.map(o => o.line.map(p => [Math.round(p[0] - mx), Math.round(my - p[1])])), holes: out.holes.map(({ n, par, hcp, yards }) => ({ n, par, hcp, yards })) };
}
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(INFO);
const idxFile = 'public/courses/index.json';
const idx = fs.existsSync(idxFile) ? JSON.parse(fs.readFileSync(idxFile)) : {};
for (const id of ids) { if (!fs.existsSync(`tools/cache/${INFO[id].site || id}.osm.json`)) { console.log(id, 'not fetched yet'); continue; } idx[id] = build(id); }
fs.writeFileSync(idxFile, JSON.stringify(idx));
