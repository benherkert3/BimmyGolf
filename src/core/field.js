// The playable hole: converts course data to a hole-local frame and answers
// "what surface is here" and "how high is it" for both physics and rendering.
// Local frame: metres, +x right, -z from tee towards the green, +y up.
import { rng, clamp, smooth, lerp } from './rng.js'; import { all } from './steps.js';

export const CELL = 1.6;      // terrain grid spacing
export const BAND = 12;       // signed distances are kept within +-12 m
const CLASSES = ['fairway', 'green', 'bunker', 'water', 'tee', 'path', 'sand', 'wood'];

export const SURF = {
  //            name            roll friction, bounce, grip, speed kept, spin kept, extra scatter
  tee:     { label: 'Tee',        mu: .16, soak: 0.95, e: 1,   grip: 0.45,  pow: 1,   spin: 1,   err: 1 },
  fairway: { label: 'Fairway',    mu: .17, soak: 0.72, e: 1,   grip: 0.45,  pow: 1,   spin: 1,   err: 1 },
  fringe:  { label: 'Fringe',     mu: .10, soak: 1.25, e: .9,  grip: 0.55, pow: 1,   spin: .95, err: 1 },
  green:   { label: 'Green',      mu: .055,soak: 1.5, e: .8,  grip: 0.62, pow: 1,   spin: 1,   err: 1 },
  semi:    { label: 'First cut',  mu: .28, soak: 0.85, e: .8,  grip: .45, pow: .97, spin: .85, err: 1.12 },
  rough:   { label: 'Rough',      mu: .5,  soak: 1.0, e: .55, grip: .5,  pow: .9,  spin: .6,  err: 1.35 },
  deep:    { label: 'Deep rough', mu: .8,  soak: 1.2, e: .35, grip: .6,  pow: .78, spin: .4,  err: 1.7 },
  bunker:  { label: 'Bunker',     mu: 1.1, soak: 1.35, e: .18, grip: .7,  pow: .84, spin: .8,  err: 1.45 },
  sand:    { label: 'Sandy waste',mu: .7,  soak: 1.0, e: .35, grip: .6,  pow: .9,  spin: .8,  err: 1.35 },
  path:    { label: 'Cart path',  mu: .07, soak: 0.0, e: 1.5, grip: .3,  pow: 1,   spin: .9,  err: 1.1 },
  water:   { label: 'Water',      mu: 1,   soak: 1, e: .1,  grip: 1,   pow: 0,   spin: 0,   err: 1 },
  ob:      { label: 'Out of bounds', mu: .5, soak: 0.8, e: .5, grip: .5, pow: .9,  spin: .6,  err: 1.3 },
};

// Heights are base64 text (deflated row deltas): some hosts will not serve unknown binary files.
export async function inflateGrid(text, g) {
  const buf = Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const s = new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate')));
  const d = new Int16Array(await s.arrayBuffer()), H = new Float32Array(g.w * g.h);
  for (let j = 0, k = 0; j < g.h; j++) for (let i = 0, p = 0; i < g.w; i++, k++) { p = (p + d[k]) << 16 >> 16; H[k] = (p + 32000) * .02 + g.base; }
  return H;
}

// Smooth (B-spline) elevation lookup in course coordinates.
export function demAt(c, e, n) {
  const g = c.grid, u = clamp((e - g.x0) / g.step, 1, g.w - 3), v = clamp((n - g.y0) / g.step, 1, g.h - 3);
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  const w = t => [(1 - t) ** 3 / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, t * t * t / 6];
  const wa = w(a), wb = w(b); let s = 0;
  for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) s += wa[p] * wb[q] * c.H[(j - 1 + q) * g.w + i - 1 + p];
  return s;
}

const bbox = r => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); b = Math.max(b, r[i]); c = Math.min(c, r[i + 1]); d = Math.max(d, r[i + 1]); } return [a, b, c, d]; };

export class Field {
  // later: leave the slow part in .work, to be done bit by bit.
  constructor(course, hole, seed = 'r1', later) {
    this.course = course; this.hole = hole;
    const L = hole.line, tee = L[0], pin = L.at(-1), len = Math.hypot(pin[0] - tee[0], pin[1] - tee[1]);
    const f = [(pin[0] - tee[0]) / len, (pin[1] - tee[1]) / len];
    this.fwd = f; this.org = tee; this.heading = Math.atan2(f[0], f[1]); // compass bearing of -z
    this.line = L.map(p => this.toLocal(p[0], p[1]));
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [x, z] of this.line) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    this.x0 = x0 - 95; this.z0 = z0 - 65; // z0 is beyond the green
    this.nx = Math.ceil((x1 + 95 - this.x0) / CELL); this.nz = Math.ceil((z1 + 45 - this.z0) / CELL);
    this.x1 = this.x0 + this.nx * CELL; this.z1 = this.z0 + this.nz * CELL;
    this.sw = Math.ceil(this.x1 - this.x0) + 1; this.sh = Math.ceil(this.z1 - this.z0) + 1; // 1 m distance grid
    this.r = rng(course.id + hole.n + 'terrain');
    this.sea = course.sea;
    this.work = this.survey(seed); if (!later) all(this.work);
  }
  *survey(seed) { yield* this.buildDistances(); yield* this.buildHeights(); this.placePin(seed); yield; yield* this.placeTrees(); this.teePos = this.findTee(); this.work = null; }
  toLocal(e, n) { const a = e - this.org[0], b = n - this.org[1], [fe, fn] = this.fwd; return [a * fn - b * fe, -(a * fe + b * fn)]; }
  toCourse(x, z) { const [fe, fn] = this.fwd; return [this.org[0] + x * fn - z * fe, this.org[1] - x * fe - z * fn]; }
  ring(r) { const o = new Float64Array(r.length); for (let i = 0; i < r.length; i += 2) { const p = this.toLocal(r[i], r[i + 1]); o[i] = p[0]; o[i + 1] = p[1]; } return o; }
  localPolys(cls, pad = BAND) {
    const out = [];
    for (const rec of this.course.polys[cls] || []) {
      const rs = rec.map(r => this.ring(r)), b = bbox(rs[0]);
      if (rs.some(r => { const b = bbox(r); return b[1] > this.x0 - pad && b[0] < this.x1 + pad && b[3] > this.z0 - pad && b[2] < this.z1 + pad; })) out.push({ rings: rs, b });
    }
    return out;
  }
  stamp(D, rings, open) { // union a polygon's signed distance into D
    const { sw, sh, x0, z0 } = this, n = open || BAND;
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    for (const r of rings) { const q = bbox(r); a = Math.min(a, q[0]); b = Math.max(b, q[1]); c = Math.min(c, q[2]); d = Math.max(d, q[3]); }
    const i0 = clamp(Math.floor(a - n - x0), 0, sw), i1 = clamp(Math.ceil(b + n - x0) + 1, 0, sw), j0 = clamp(Math.floor(c - n - z0), 0, sh), j1 = clamp(Math.ceil(d + n - z0) + 1, 0, sh);
    const w = i1 - i0, h = j1 - j0; if (w <= 0 || h <= 0) return;
    const dist = new Float32Array(w * h).fill(BAND), ins = new Uint8Array(w * h);
    for (const r of rings) {
      const m = r.length / 2, last = open ? m - 1 : m;
      for (let k = 0; k < last; k++) {
        const q = (k + 1) % m, ax = r[2 * k], az = r[2 * k + 1], bx = r[2 * q], bz = r[2 * q + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9;
        const p0 = Math.max(i0, Math.floor(Math.min(ax, bx) - BAND - x0)), p1 = Math.min(i1, Math.ceil(Math.max(ax, bx) + BAND - x0) + 1), s0 = Math.max(j0, Math.floor(Math.min(az, bz) - BAND - z0)), s1 = Math.min(j1, Math.ceil(Math.max(az, bz) + BAND - z0) + 1);
        for (let j = s0; j < s1; j++) for (let i = p0; i < p1; i++) {
          const x = x0 + i - ax, z = z0 + j - az, t = clamp((x * dx + z * dz) / l2), e = Math.hypot(x - t * dx, z - t * dz), o = (j - j0) * w + i - i0;
          if (e < dist[o]) dist[o] = e;
        }
      }
    }
    if (!open) for (let j = 0; j < h; j++) { // even-odd fill
      const z = z0 + j0 + j, xs = [];
      for (const r of rings) for (let k = 0, q = r.length - 2; k < r.length; q = k, k += 2) if ((r[k + 1] > z) !== (r[q + 1] > z)) xs.push((r[q] - r[k]) * (z - r[k + 1]) / (r[q + 1] - r[k + 1]) + r[k]);
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil(xs[k] - x0 - i0)); i < w && x0 + i0 + i < xs[k + 1]; i++) ins[j * w + i] = 1;
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i, v = ins[o] ? dist[o] : -dist[o], k = (j + j0) * sw + i + i0; if (v > D[k]) D[k] = v; }
  }
  *buildDistances() {
    this.sd = {}; const n = this.sw * this.sh;
    this.waters = [];
    for (const c of CLASSES) this.sd[c] = new Float32Array(n).fill(-BAND);
    for (const c of ['fairway', 'green', 'bunker', 'tee', 'sand', 'wood']) { yield; for (const p of this.localPolys(c)) { this.stamp(this.sd[c], p.rings); yield; } }
    for (const p of this.localPolys('water')) { this.stamp(this.sd.water, p.rings); this.waters.push(p); yield; }
    for (const l of this.course.paths) { // paths are lines: distance to centre minus half width
      const r = this.ring(l), b = bbox(r); if (b[1] < this.x0 || b[0] > this.x1 || b[3] < this.z0 || b[2] > this.z1) continue;
      this.stamp(this.sd.path, [r], 4); yield;
    }
    { const [tx, tz] = this.line[0]; let near = -99; for (let a = -24; a <= 24; a += 2) for (let b = -24; b <= 24; b += 2) near = Math.max(near, this.dist('tee', tx + a, tz + b)); if (near < 1.4) { const r = new Float64Array([tx - 5, tz - 5, tx + 5, tz - 5, tx + 5, tz + 7, tx - 5, tz + 7]); this.made = { rings: [r], b: bbox(r) }; this.stamp(this.sd.tee, [r]); } } // no mapped tee: lay one
    const P = this.sd.path; for (let i = 0; i < n; i++) P[i] += 1.25;
    // Greens, tees and bunkers win over water drawn straight through them.
    for (let i = 0; i < n; i++) this.sd.water[i] = Math.min(this.sd.water[i], -this.sd.green[i] - 1.2, -this.sd.tee[i] - 1);
  }
  dist(c, x, z) {
    const D = this.sd[c], u = clamp(x - this.x0, 0, this.sw - 1.001), v = clamp(z - this.z0, 0, this.sh - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * this.sw + i;
    return (D[k] * (1 - a) + D[k + 1] * a) * (1 - b) + (D[k + this.sw] * (1 - a) + D[k + this.sw + 1] * a) * b;
  }
  natural(x, z) { const p = this.toCourse(x, z); return demAt(this.course, p[0], p[1]); }
  *buildHeights() {
    // Water surface levels: low side of the bank.
    for (const w of this.waters) {
      const hs = []; for (const r of w.rings) for (let i = 0; i < r.length; i += 2) hs.push(this.natural(r[i], r[i + 1]));
      hs.sort((a, b) => a - b); w.level = hs[Math.floor(hs.length * .2)] - .35;
    }
    // Greens: real overall tilt (capped) plus gentle contours finer than the survey data.
    const greens = this.localPolys('green').map(g => {
      const [a, b, c, d] = bbox(g.rings[0]), cx = (a + b) / 2, cz = (c + d) / 2; let s = 0, sx = 0, sz = 0, xx = 0, zz = 0, n = 0;
      for (let x = a; x <= b; x += 3) for (let z = c; z <= d; z += 3) { const h = this.natural(x, z); s += h; sx += h * (x - cx); sz += h * (z - cz); xx += (x - cx) ** 2; zz += (z - cz) ** 2; n++; }
      let gx = xx ? sx / xx : 0, gz = zz ? sz / zz : 0; const sl = Math.hypot(gx, gz), cap = .022; if (sl > cap) { gx *= cap / sl; gz *= cap / sl; }
      const r = rng(this.course.id + Math.round(this.toCourse(cx, cz)[0])), R = Math.max(b - a, d - c) / 2, bumps = [];
      for (let k = 0; k < 4; k++) { const w = r.range(.35, .6) * R; bumps.push([cx + r.range(-.7, .7) * (b - a) / 2, cz + r.range(-.7, .7) * (d - c) / 2, w, r.range(-1, 1) * w * .017]); }
      return { a, b, c, d, cx, cz, h: s / n + .12, gx, gz, bumps };
    });
    const tees = [...this.localPolys('tee'), ...(this.made ? [this.made] : [])].map(t => { const [a, b, c, d] = bbox(t.rings[0]); return { a, b, c, d, h: this.natural((a + b) / 2, (c + d) / 2) + .15 }; });
    this.greens = greens; const home = tees.find(q => 0 > q.a - 1 && 0 < q.b + 1 && 0 > q.c - 1 && 0 < q.d + 1)?.h ?? this.natural(0, 0), pad = this.sea !== undefined && home < this.sea + 1.6 ? this.sea + 1.6 : home;
    const nx = this.nx + 1, nz = this.nz + 1, H = this.H = new Float32Array(nx * nz), pot = this.course.pot ? 1.5 : .8, sea = this.sea ?? -1e9;
    for (let j = 0; j < nz; j++) { if (j % 3 === 0) yield; for (let i = 0; i < nx; i++) {
      const x = this.x0 + i * CELL, z = this.z0 + j * CELL; let h = this.natural(x, z);
      const g = this.dist('green', x, z), t = this.dist('tee', x, z), b = this.dist('bunker', x, z), w = this.dist('water', x, z);
      if (g < -3 && h > sea) h += .07 * Math.sin(x * .19 + 2 * Math.sin(z * .06)) * Math.sin(z * .16 + x * .05); // fine ground movement
      if (w > -11) for (const p of this.waters) if (x > p.b[0] - 12 && x < p.b[1] + 12 && z > p.b[2] - 12 && z < p.b[3] + 12) { h = w > 0 ? Math.min(h, p.level) - 1.6 * smooth(0, 5, w) - .1 : lerp(h, Math.max(p.level + .05, Math.min(h, p.level + .6)), smooth(-11, 0, w)); break; }
      if (g > -9) { let bg = null, bd = 1e9; for (const q of greens) { const dx = Math.max(q.a - x, 0, x - q.b), dz = Math.max(q.c - z, 0, z - q.d), e = dx * dx + dz * dz; if (e < bd) { bd = e; bg = q; } }
        if (bg) { let y = bg.h + bg.gx * (x - bg.cx) + bg.gz * (z - bg.cz); for (const [bx, bz, s, amp] of bg.bumps) y += amp * Math.exp(-((x - bx) ** 2 + (z - bz) ** 2) / (s * s)); h = lerp(h, y, smooth(-9, -.5, g) * (g > -.5 ? 1 : 1 - smooth(0, 1.5, w))); } }
      else if (t > -4) for (const q of tees) if (x > q.a - 5 && x < q.b + 5 && z > q.c - 5 && z < q.d + 5) { h = lerp(h, q.h, smooth(-4, -.3, t)); break; }
      if (b > -2) h += -pot * smooth(.1, 2.6, b) + .14 * smooth(-2, -.2, b) * (1 - smooth(-.2, .6, b));
      // The survey puts a few seaside tees and fairways almost at the waterline. Lift what is played on clear of the waves.
      if (h < sea + 1.6 && w < 0) { const p = Math.max(this.dist('fairway', x, z), g, t); if (p > -8) h = lerp(h, sea + 1.6 + (h - sea - 1.6) * .2, smooth(-8, -1, p)); }
      // A tee cut into a bank keeps level ground around it, so nobody stands with a wall of grass at their back.
      { const d = Math.hypot(x, z); if (d < 24 && g < -9 && b < -2 && w < -11) h = Math.min(h, pad + .15 + Math.max(0, d - 6.5) * .4); }
      H[j * nx + i] = h;
    } }
  }
  height(x, z) { // exact triangle interpolation, matching the rendered mesh
    const nx = this.nx + 1, u = clamp((x - this.x0) / CELL, 0, this.nx - .001), v = clamp((z - this.z0) / CELL, 0, this.nz - .001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i, H = this.H;
    return a + b <= 1 ? H[k] + a * (H[k + 1] - H[k]) + b * (H[k + nx] - H[k]) : H[k + nx + 1] + (1 - a) * (H[k + nx] - H[k + nx + 1]) + (1 - b) * (H[k + 1] - H[k + nx + 1]);
  }
  slope(x, z, d = 1) { return [(this.height(x + d, z) - this.height(x - d, z)) / (2 * d), (this.height(x, z + d) - this.height(x, z - d)) / (2 * d)]; }
  inBounds(x, z) { return x > this.x0 + 3 && x < this.x1 - 3 && z > this.z0 + 3 && z < this.z1 - 3; }
  // How high the water stands here, as drawn. Null on land.
  waterTop(x, z) { if (!this.isWater(x, z)) return null; if (this.dist('water', x, z) > 0) for (const p of this.waters) if (x > p.b[0] && x < p.b[1] && z > p.b[2] && z < p.b[3]) return p.level - .12; return this.sea ?? null; }
  isWater(x, z) { return (this.dist('water', x, z) > .15 && this.dist('green', x, z) < 0) || (this.sea !== undefined && this.height(x, z) < this.sea); }
  surface(x, z) {
    if (!this.inBounds(x, z)) return 'ob';
    if (this.isWater(x, z)) return 'water';
    const g = this.dist('green', x, z);
    if (g > 0) return 'green';
    if (this.dist('bunker', x, z) > 0) return 'bunker';
    if (g > -1.6) return 'fringe';
    if (this.dist('tee', x, z) > 0) return 'tee';
    if (this.dist('path', x, z) > 0) return 'path';
    const f = this.dist('fairway', x, z);
    if (f > 0) return 'fairway';
    if (this.dist('sand', x, z) > 0) return 'sand';
    if (f > -2.2) return 'semi';
    return f > -BAND + .5 && this.dist('wood', x, z) < 0 ? 'rough' : 'deep';
  }
  placePin(seed) {
    const [gx, gz] = this.line.at(-1), r = rng(this.course.id + this.hole.n + seed), opts = [];
    const main = this.greens.reduce((a, b) => { const q = p => Math.hypot(Math.max(p.a - gx, 0, gx - p.b), Math.max(p.c - gz, 0, gz - p.d)) + .01 * Math.hypot(p.cx - gx, p.cz - gz); return q(b) < q(a) ? b : a; });
    this.green = main;
    for (let k = 0; k < 400; k++) {
      const x = r.range(main.a, main.b), z = r.range(main.c, main.d), d = this.dist('green', x, z); if (d < 2.5) continue;
      const [sx, sz] = this.slope(x, z, 1.5); opts.push([Math.hypot(sx, sz) * 60 - Math.min(d, 5) * .25 + r() * 1.2, x, z]);
    }
    opts.sort((a, b) => a[0] - b[0]);
    const p = opts[0] || [0, gx, gz]; this.pin = { x: p[1], z: p[2], y: this.height(p[1], p[2]) };
  }
  blind(x, z) { // would a low drive run into the ground straight away?
    const [ex, ez] = this.line[1], l = Math.hypot(ex - x, ez - z), h = this.height(x, z); for (let d = 4; d < Math.min(80, l); d += 3) if (this.height(x + (ex - x) / l * d, z + (ez - z) / l * d) - h > d * .125 + .15) return true; return false;
  }
  findTee() { // on the mapped tee box closest to the start of the hole line
    let [x, z] = this.line[0];
    if (this.dist('tee', x, z) < 1) { let best = 1e9, bx = x, bz = z; for (let a = -25; a <= 25; a++) for (let b = -25; b <= 25; b++) { const d = Math.hypot(a, b); if (d < best && this.dist('tee', x + a, z + b) > 1.4) { best = d; bx = x + a; bz = z + b; } } x = bx; z = bz; }
    if (this.blind(x, z)) { // a bank right in front of the tee: move up to the nearest tee box, or spot, that clears it
      const [ex, ez] = this.line[1], l = Math.hypot(ex - x, ez - z), ux = (ex - x) / l, uz = (ez - z) / l; let best = null;
      for (let d = 3; d < 85 && !best; d += 3) for (const o of [0, -5, 5, -10, 10]) { const a = x + ux * d - uz * o, b = z + uz * d + ux * o; if (this.dist('tee', a, b) > 1 && !this.blind(a, b)) { best = [a, b]; break; } }
      for (let d = 3; d < 85 && !best; d += 3) if (!this.blind(x + ux * d, z + uz * d) && !this.isWater(x + ux * d, z + uz * d)) best = [x + ux * d, z + uz * d];
      if (best) [x, z] = best;
    }
    return { x, z, y: this.height(x, z) };
  }
  lineDist(x, z) { let m = 1e9; const L = this.line; for (let i = 1; i < L.length; i++) { const [ax, az] = L[i - 1], dx = L[i][0] - ax, dz = L[i][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); m = Math.min(m, Math.hypot(x - ax - t * dx, z - az - t * dz)); } return m; }
  clearForTree(x, z) {
    return this.dist('fairway', x, z) < -5 && this.dist('green', x, z) < -9 && this.dist('tee', x, z) < -4 && this.dist('bunker', x, z) < -2.5 && !this.isWater(x, z) && this.dist('water', x, z) < -2 && this.dist('path', x, z) < -1 && this.lineDist(x, z) > 13;
  }
  *placeTrees() {
    const T = this.trees = [], r = rng(this.course.id + this.hole.n + 'trees'), kinds = TREES[this.course.biome] || TREES.parkland;
    const add = (x, z, bushy) => { const k = bushy ? kinds.bush : pickW(r, kinds.trees), s = SPEC[k], h = r.range(s.h[0], s.h[1]); T.push({ x, z, y: this.height(x, z) - .1, k, h, r: h * s.r * r.range(.88, 1.12), rot: r() * 6.28, tint: r() }); };
    const t = this.course.trees;
    for (let i = 0; i < t.length; i += 2) { const [x, z] = this.toLocal(t[i], t[i + 1]); if (this.inBounds(x, z) && this.dist('green', x, z) < -2 && this.dist('tee', x, z) < -1 && !this.isWater(x, z)) add(x, z); }
    const built = this.localPolys('building'), inB = (x, z) => built.some(p => x > p.b[0] - 3 && x < p.b[1] + 3 && z > p.b[2] - 3 && z < p.b[3] + 3), real = T.length;
    const area = (this.x1 - this.x0) * (this.z1 - this.z0), sparse = real < area / 2600, fill = this.course.fill ?? kinds.fill;
    const S = 6.5;
    for (let gx = this.x0 + 5; gx < this.x1 - 5; gx += S, yield) for (let gz = this.z0 + 5; gz < this.z1 - 5; gz += S) {
      const x = gx + r() * S, z = gz + r() * S, q = r(); if (!this.inBounds(x, z) || !this.clearForTree(x, z)) continue;
      const wood = this.dist('wood', x, z) > 0, p = wood ? .62 : sparse ? fill * smooth(-7, -BAND, this.dist('fairway', x, z)) : 0;
      if (q < p && !inB(x, z)) { if (!wood || !T.slice(0, real).some(o => Math.hypot(o.x - x, o.z - z) < 4)) add(x, z); }
      else if (q > 1 - kinds.scrub && this.dist('fairway', x, z) < -8 && !inB(x, z)) add(x, z, true);
    }
    this.treeGrid = new Map();
    for (const o of T) { const R = Math.max(o.r, 1); for (let i = Math.floor((o.x - R) / 8); i <= Math.floor((o.x + R) / 8); i++) for (let j = Math.floor((o.z - R) / 8); j <= Math.floor((o.z + R) / 8); j++) { const k = i * 4096 + j; let l = this.treeGrid.get(k); if (!l) this.treeGrid.set(k, l = []); l.push(o); } }
  }
  treesNear(x, z) { return this.treeGrid.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)); }
}
const pickW = (r, l) => { let s = l.reduce((a, b) => a + b[1], 0) * r(); for (const [k, w] of l) if ((s -= w) <= 0) return k; return l[0][0]; };
// Tree shapes: height range, crown radius / height, where the crown starts.
export const SPEC = {
  oak:     { h: [9, 15],  r: .42, base: .24 }, maple: { h: [9, 14], r: .34, base: .2 },
  pine:    { h: [17, 26], r: .17, base: .52 }, fir:   { h: [14, 25], r: .19, base: .1 },
  cypress: { h: [8, 14],  r: .48, base: .42 }, euc:   { h: [15, 24], r: .25, base: .36 },
  palm:    { h: [9, 14],  r: .22, base: .8 }, saguaro: { h: [4, 8], r: .2, base: .1 }, heather: { h: [.35, .7], r: 1.5, base: 0 }, scrub: { h: [.7, 1.5], r: .75, base: 0 }, cork: { h: [7, 11], r: .52, base: .3 }, gum: { h: [13, 22], r: .3, base: .4 }, ti: { h: [2.2, 4], r: .6, base: .12 },  gorse: { h: [1.1, 2], r: .8, base: 0 }, shrub: { h: [1, 2], r: .7, base: 0 },
};
const TREES = {
  parkland: { trees: [['oak', 3], ['maple', 2], ['euc', 1], ['pine', 1]], bush: 'shrub', scrub: .008, fill: .055 },
  northeast:{ trees: [['oak', 5], ['maple', 4], ['fir', 1]], bush: 'shrub', scrub: .012, fill: .12 },
  coastal:  { trees: [['cypress', 5], ['pine', 1]], bush: 'shrub', scrub: .02, fill: .018 },
  florida:  { trees: [['pine', 3], ['oak', 2], ['palm', 2]], bush: 'shrub', scrub: .015, fill: .06 },
  pines:    { trees: [['pine', 8], ['maple', 1]], bush: 'shrub', scrub: .012, fill: .15 },
  redwood:  { trees: [['cypress', 3], ['fir', 3], ['euc', 1]], bush: 'shrub', scrub: .01, fill: .07 },
  fescue:   { trees: [['oak', 3], ['maple', 1]], bush: 'shrub', scrub: .006, fill: .006 },
  dunes:    { trees: [['oak', 3], ['palm', 2], ['pine', 1]], bush: 'scrub', scrub: .03, fill: .02 },
  desert:   { trees: [['saguaro', 4], ['scrub', 5], ['ti', 1]], bush: 'scrub', scrub: .035, fill: .035 },
  tropical: { trees: [['palm', 5], ['ti', 2], ['euc', 1]], bush: 'shrub', scrub: .015, fill: .03 },
  heath:    { trees: [['pine', 6], ['oak', 2], ['maple', 1]], bush: 'heather', scrub: .09, fill: .11 },
  sandbelt: { trees: [['gum', 5], ['ti', 3], ['cypress', 1]], bush: 'scrub', scrub: .03, fill: .06 },
  med:      { trees: [['cork', 7], ['pine', 1]], bush: 'shrub', scrub: .012, fill: .07 },
  snow:     { trees: [['fir', 1]], bush: 'shrub', scrub: 0, fill: .05 },
  neon:     { trees: [['saguaro', 6], ['scrub', 5], ['ti', 1]], bush: 'scrub', scrub: .03, fill: .02 },
  links:    { trees: [['gorse', 1]], bush: 'gorse', scrub: .03, fill: 0 },
};
