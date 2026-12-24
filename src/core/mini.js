// Mini golf: a hole that answers the same questions as a real one (how high, what surface, where is the pin), and a ball that
// meets walls, moving obstacles, pipes, loops, ramps and water. Hole plans use x to the right and y forward from the tee, in metres.
import { Sim, DT, CUP } from './physics.js';
import { Field } from './field.js';
import { rng, clamp, smooth, lerp } from './rng.js';
const G = 9.81, R = .02135, CURB = .05, LIP = .09, TAU = Math.PI * 2;
export const RAIL = LIP, WALL = CURB;
// Obstacle time is sent with a shot as a 16-bit count of 1/64 s, so every period divides 1024 s exactly.
export const TICK = 64, WRAP = 1024, period = p => WRAP / Math.round(WRAP / p), stamp = t => Math.round((((t % WRAP) + WRAP) % WRAP) * TICK) % 65536;
export const fieldFor = (course, hole, seed, later) => course.mini ? new MiniField(course, hole) : new Field(course, hole, seed, later);
export const simFor = (f, o) => f.mini ? new MiniSim(f, o) : new Sim(f, o);
const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const segDist = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9)); return Math.hypot(x - ax - t * dx, z - az - t * dz); };
const polyDist = (P, x, z) => { let m = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) m = Math.min(m, segDist(x, z, P[j][0], P[j][1], P[i][0], P[i][1])); return m; };
const flip = l => l.map(([x, y]) => [x, -y]);
export const circle = (x, y, r, n = 14, a0 = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(a0 + i / n * TAU) * r, y + Math.sin(a0 + i / n * TAU) * r]);
export const arc = (x, y, r, a, b, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; });
export const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

export class MiniField {
  constructor(course, hole) {
    const h = hole; this.mini = true; this.course = course; this.hole = h; this.heading = 0; this.clock = 0; this.waters = []; this.trees = []; this.sd = {}; this.stood = new Map();
    this.lane = flip(h.lane); this.islands = (h.islands || []).map(flip); this.patches = (h.patches || []).map(p => ({ ...p, p: flip(p.p), dir: p.dir && [p.dir[0], -p.dir[1]] })); this.hills = (h.hills || []).map(q => ({ ...q, ...(q.a ? { a: [q.a[0], -q.a[1]], b: [q.b[0], -q.b[1]] } : { z: -q.y }), in: q.in && flip(q.in) }));
    this.line = flip(h.way); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of this.lane) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    this.box = [x0, z0, x1, z1]; this.view = { x0: x0 - .5, z0: z0 - .5, sw: x1 - x0 + 1, sh: z1 - z0 + 1 }; const M = this.margin = 26; this.x0 = x0 - M; this.x1 = x1 + M; this.z0 = z0 - M; this.z1 = z1 + M; this.sw = this.x1 - this.x0; this.sh = this.z1 - this.z0;
    // Curbs run round the lane and every island; extra walls stand on the felt.
    this.loops = [this.lane, ...this.islands]; this.bars = (h.walls || []).map(([a, b, c, d]) => [[a, -b], [c, -d]]); this.segs = [];
    for (const l of this.loops) l.forEach((p, i) => this.wall(p, l[(i + 1) % l.length], 0, l === this.lane ? h.fence : 0)); for (const [a, b] of this.bars) this.wall(a, b);
    this.discs = (h.bumpers || []).map(b => ({ x: b.x, z: -b.y, r: b.r ?? .16, kick: b.kick ?? 0, y: this.felt(b.x, -b.y) }));
    this.movers = (h.movers || []).map(m => this.mover(m)); this.rails = (h.rails || []).map(r => this.rail(r));
    const T = this.line[0], P = this.line.at(-1); this.teePos = { x: T[0], z: T[1], y: this.height(T[0], T[1]) }; this.pin = { x: P[0], z: P[1], y: this.height(P[0], P[1]) }; this.green = null; this.plantTrees();
  }
  wall(a, b, tall, up = 0) { const ya = this.felt(...a), yb = this.felt(...b); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) return; this.segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], ya: tall ? 99 : ya + LIP + up, yb: tall ? 99 : yb + LIP + up, r: tall || CURB, x0: Math.min(a[0], b[0]) - .1, x1: Math.max(a[0], b[0]) + .1, z0: Math.min(a[1], b[1]) - .1, z1: Math.max(a[1], b[1]) + .1 }); }
  // ---- shape of the ground
  felt(x, z) { // the playing surface, as if it went on for ever
    let y = 0; for (const q of this.hills) {
      if (q.in && !inPoly(q.in, x, z)) continue;
      if (q.t === 'ramp') { const dx = q.b[0] - q.a[0], dz = q.b[1] - q.a[1], u = clamp(((x - q.a[0]) * dx + (z - q.a[1]) * dz) / (dx * dx + dz * dz)); y += q.h * (q.lin ? u : u * u * (3 - 2 * u)); }
      else if (q.t === 'ridge') { const d = segDist(x, z, q.a[0], q.a[1], q.b[0], q.b[1]); if (d < q.w) y += q.h * (.5 + .5 * Math.cos(Math.PI * d / q.w)); }
      else if (q.t === 'cone') { const d = Math.hypot(x - q.x, z - q.z); y += q.h * (1 - smooth(q.top, q.r, d)); }
      else { const d = Math.hypot(x - q.x, z - q.z); if (d < q.r) y += q.h * (.5 + .5 * Math.cos(Math.PI * d / q.r)); }
    } return y;
  }
  on(x, z) { if (x < this.box[0] || x > this.box[2] || z < this.box[1] || z > this.box[3] || !inPoly(this.lane, x, z)) return false; for (const l of this.islands) if (inPoly(l, x, z)) return false; return true; }
  off(x, z) { return this.on(x, z) ? 0 : Math.min(...this.loops.map(l => polyDist(l, x, z))); }
  lawn(x, z) { // the grounds outside: banked up to the lane, rolling further out
    const e = inPoly(this.lane, x, z) ? 0 : polyDist(this.lane, x, z), far = smooth(9, 24, e) * (1.1 + .9 * Math.sin(x * .21 + 1) * Math.sin(z * .17)); return lerp(this.felt(x, z) - .02, far, smooth(.3, 3.4, e));
  }
  patch(x, z) { for (const p of this.patches) if (inPoly(p.p, x, z)) return p; return null; }
  height(x, z) { if (!this.on(x, z)) return this.lawn(x, z); const y = this.felt(x, z); return this.patches.some(p => p.k === 'water' && inPoly(p.p, x, z)) ? y - .06 : y; }
  slope(x, z, d = .04) { const h = this.on(x, z) ? (a, b) => this.felt(a, b) : (a, b) => this.lawn(a, b); return [(h(x + d, z) - h(x - d, z)) / (2 * d), (h(x, z + d) - h(x, z - d)) / (2 * d)]; }
  inBounds(x, z) { return x > this.x0 + 1 && x < this.x1 - 1 && z > this.z0 + 1 && z < this.z1 - 1; }
  isWater(x, z) { return this.on(x, z) && this.patch(x, z)?.k === 'water'; }
  surface(x, z) { if (this.on(x, z)) return this.patch(x, z)?.k === 'water' ? 'water' : 'green'; const e = polyDist(this.lane, x, z); return e < .22 || e > 15 ? 'path' : 'semi'; }
  dist() { return -12; }
  treesNear() { return null; }
  waterY(x, z) { return this.felt(x, z) - .05; }
  // ---- things that move. at(t) gives the parts a ball can touch: round-ended bars with a velocity and a spin.
  mover(m) {
    const x = m.x, z = -m.y, T = period(m.every || 6), w = TAU / T, ph = (m.phase || 0) * TAU, y = this.felt(x ?? 0, z || 0), o = { ...m, z, T, y0: y, reach: 0 };
    if (m.t === 'mill' || m.t === 'house') { // walls either side of a doorway; sails turn in front of a mill, and a house has a door that slams
      const D = m.deep ?? .8, d = m.door ?? .42, W = m.w / 2; o.L = m.sail ?? 1.15; o.hub = o.L + .05; o.front = z + D / 2 + .12; o.deep = D; o.door = d; for (const s of [-1, 1]) { const a = x + s * d / 2, b = x + s * W; this.wall([a, z + D / 2], [b, z + D / 2], .02); this.wall([a, z - D / 2], [b, z - D / 2], .02); this.wall([a, z + D / 2], [a, z - D / 2], .02); }
      if (m.t === 'house') { o.front = z + D / 2 - .06; const open = m.open ?? .55; o.lift = t => { const u = ((t / T + (m.phase || 0)) % 1 + 1) % 1; return u < open ? smooth(0, .1, u) * (1 - smooth(open - .03, open, u)) : 0; }; o.at = t => o.lift(t) > .5 ? [] : [{ ax: x - d / 2, az: o.front, bx: x + d / 2, bz: o.front, r: .04, vx: 0, vz: 0, om: 0, cx: x, cz: o.front, top: y + 1 }]; o.hit = (a, b) => Math.abs(b - o.front) < .09 && Math.abs(a - x) < d / 2; return o; }
      o.turn = t => w * t + ph; o.at = t => { let a = (o.turn(t) + Math.PI / 4) % (Math.PI / 2); a -= Math.PI / 4; if (o.L * (1 - Math.cos(a)) > .13) return []; const cx = x + o.L * Math.sin(a); return [{ ax: cx, az: o.front, bx: cx, bz: o.front, r: .085, vx: o.L * w * Math.cos(a), vz: 0, om: 0, cx, cz: o.front, top: 9 }]; }; o.hit = (a, b) => Math.abs(b - o.front) < .11 && Math.abs(a - x) < .6;
    } else if (m.t === 'spin') { const n = m.arms || 2, L = m.len; o.turn = t => w * t * (m.back ? -1 : 1) + ph; const s = m.back ? -1 : 1; o.at = t => Array.from({ length: n }, (_, i) => { const a = o.turn(t) + i / n * TAU; return { ax: x, az: z, bx: x + Math.cos(a) * L, bz: z + Math.sin(a) * L, r: .035, vx: 0, vz: 0, om: w * s, cx: x, cz: z, top: y + .16 }; }); o.hit = (a, b) => Math.hypot(a - x, b - z) < L + .06; }
    else if (m.t === 'slide') { const A = [m.a[0], -m.a[1]], B = [m.b[0], -m.b[1]], hx = m.long ?? .3, r = m.thick ?? .09, V = !!m.up; o.r = r; o.hx = hx; o.pos = t => { const s = Math.sin(w * t + ph); return [lerp(A[0], B[0], .5 + s / 2), lerp(A[1], B[1], .5 + s / 2)]; }; o.y0 = this.felt((A[0] + B[0]) / 2, (A[1] + B[1]) / 2); o.at = t => { const [px, pz] = o.pos(t), c = Math.cos(w * t + ph) * w / 2; return [{ ax: px - (V ? 0 : hx), az: pz - (V ? hx : 0), bx: px + (V ? 0 : hx), bz: pz + (V ? hx : 0), r, vx: (B[0] - A[0]) * c, vz: (B[1] - A[1]) * c, om: 0, cx: px, cz: pz, top: o.y0 + .3 }]; }; o.hit = (a, b) => segDist(a, b, ...A, ...B) < hx + r + .05; }
    else if (m.t === 'swing') { const A = m.amp, r = m.r ?? .15; o.r = r; o.ang = t => Math.sin(w * t + ph); o.at = t => { const px = x + A * o.ang(t); return [{ ax: px, az: z, bx: px, bz: z, r, vx: A * w * Math.cos(w * t + ph), vz: 0, om: 0, cx: px, cz: z, top: y + .7 }]; }; o.hit = (a, b) => Math.abs(b - z) < r + .05 && Math.abs(a - x) < A + r; }
    else if (m.t === 'jaw') { const W = m.w / 2, open = m.open ?? .6; o.lift = t => { const u = ((t / T + (m.phase || 0)) % 1 + 1) % 1; return u < open ? smooth(0, .07, u) * (1 - smooth(open - .07, open, u)) : 0; }; o.at = t => o.lift(t) > .25 ? [] : [{ ax: x - W, az: z, bx: x + W, bz: z, r: .05, vx: 0, vz: 0, om: 0, cx: x, cz: z, top: y + 1 }]; o.hit = () => false; }
    return o;
  }
  // A pipe or a loop: once in, the ball follows the path until it comes out of one end or the other.
  rail(r) {
    const P = r.path.map(([x, y, h = 0]) => ({ x, z: -y, y: h + (r.flat ? this.felt(x, -y) : 0) + R })), S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y, P[i].z - P[i - 1].z));
    const at = s => { let i = 1; while (i < S.length - 1 && S[i] < s) i++; const a = P[i - 1], b = P[i], d = S[i] - S[i - 1] || 1e-6, u = clamp((s - S[i - 1]) / d); return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u), dx: (b.x - a.x) / d, dy: (b.y - a.y) / d, dz: (b.z - a.z) / d }; }; return { ...r, P, S, len: S.at(-1), at, wide: r.wide ?? .12, ends: [at(0), at(S.at(-1))] };
  }
  swept(x, z) { return this.movers.some(m => m.hit(x, z)); }
  clear(ax, az, bx, bz, r = R) { // no wall between two points on the felt
    const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / .05)); for (let i = 0; i <= n; i++) { const x = lerp(ax, bx, i / n), z = lerp(az, bz, i / n); if (this.discs.some(d => Math.hypot(d.x - x, d.z - z) < d.r + r)) return false; for (const s of this.segs) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && segDist(x, z, s.ax, s.az, s.bx, s.bz) < s.r + r) return false; if (this.isWater(x, z)) return false; } return true;
  }
  left(x, z) { // how far to the hole, along the way round
    const L = this.line; let best = 1e9; for (let i = 1; i < L.length; i++) { const [ax, az] = L[i - 1], [bx, bz] = L[i], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), t = clamp(((x - ax) * dx + (z - az) * dz) / (l * l)), d = Math.hypot(x - ax - t * dx, z - az - t * dz); let rest = (1 - t) * l; for (let k = i + 1; k < L.length; k++) rest += Math.hypot(L[k][0] - L[k - 1][0], L[k][1] - L[k - 1][1]); best = Math.min(best, d * 1.6 + rest); } return best;
  }
  aimFrom(x, z) { // look along the way to the hole: the furthest corner in plain sight
    const L = this.line; if (this.hole.aim && Math.hypot(x - this.teePos.x, z - this.teePos.z) < .3) return [this.hole.aim[0], -this.hole.aim[1]]; const here = this.left(x, z); for (let i = L.length - 1; i > 0; i--) if (this.left(...L[i]) < here - .1 && this.clear(x, z, ...L[i])) return L[i]; for (let i = 1; i < L.length; i++) if (this.left(...L[i]) < here - .3) return L[i]; return L.at(-1);
  }
  plantTrees() {
    const r = rng(this.course.id + this.hole.n + 'trees'), K = this.course.plants, T = this.trees; for (let i = 0; i < 240 && T.length < (this.course.trees ?? 34); i++) { const x = r.range(this.x0 + 2, this.x1 - 2), z = r.range(this.z0 + 2, this.z1 - 2), e = polyDist(this.lane, x, z); if (inPoly(this.lane, x, z)) continue; const small = e < 7; if (e < (small ? 3.2 : 0) || z > this.box[3] + 1 && Math.abs(x - this.teePos.x) < 6 || T.some(t => Math.hypot(t.x - x, t.z - z) < (small ? 2.2 : 3.4))) continue; const [k, a, b, w] = (small ? K.near : K.far)[Math.floor(r() * (small ? K.near : K.far).length)], h = r.range(a, b); T.push({ x, z, y: this.lawn(x, z) - .05, k, h, r: h * w, rot: r() * 6.28, tint: r() }); }
  }
}

export class MiniSim extends Sim {
  constructor(f, o = {}) { super(f, o); this.t0 = null; }
  phase(seed) { this.t0 = seed / TICK; }
  now(b) { return this.t0 + b.t; }
  step(b) {
    b.t += DT; const f = this.f; if (b.rail) return this.ride(b); if (b.state !== 'fly' && b.state !== 'roll') return null; let ev = null; const px = b.x, pz = b.z;
    if (b.state === 'fly') {
      b.vy -= G * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT; ev = this.touch(b); const p = f.pin, on = f.on(b.x, b.z), g = f.height(b.x, b.z) + R;
      if (b.y - p.y < .05 && Math.hypot(b.x - p.x, b.z - p.z) < this.cup && Math.hypot(b.vx, b.vz) < 2.4) return this.into(b, px, pz);
      if (b.y <= g) {
        if (on && f.isWater(b.x, b.z)) { b.state = 'water'; return 'splash'; } const [sx, sz] = f.slope(b.x, b.z), n = 1 / Math.sqrt(1 + sx * sx + sz * sz), nx = -sx * n, nz = -sz * n, vn = b.vx * nx + b.vy * n + b.vz * nz; b.y = g;
        if (vn < 0) { const hard = vn < -.55, k = hard ? 1.42 : 1, e = on ? .97 : .7; b.vx = (b.vx - k * vn * nx) * e; b.vy = (b.vy - k * vn * n) * e; b.vz = (b.vz - k * vn * nz) * e; if (!hard) { b.state = 'roll'; b.vy = 0; } if (vn < -1) ev = 'bounce:' + (on ? 'green' : 'rough'); }
      }
      if (b.t > 40 || b.y < -4) b.state = 'rest'; return ev;
    }
    const on = f.on(b.x, b.z), P = on ? f.patch(b.x, b.z) : null; if (P?.k === 'water') { b.state = 'water'; return 'splash'; }
    const [sx, sz] = f.slope(b.x, b.z), v = Math.hypot(b.vx, b.vz), n2 = 1 / (1 + sx * sx + sz * sz), m = !on ? .5 : P?.k === 'sand' ? .3 : P?.k === 'ice' ? .014 : this.greenMu, mu = m * G * Math.sqrt(n2) * (v < .25 ? 1.25 : 1), ax = -sx * G * 5 / 7 * n2, az = -sz * G * 5 / 7 * n2;
    if (v < .035 && Math.hypot(ax, az) <= mu * 1.12) { b.vx = b.vz = b.vy = 0; if (this.t0 !== null && on && (b.idle = (b.idle || 0) + DT) < 9 && f.swept(b.x, b.z)) return this.touch(b); b.state = 'rest'; return 'rest'; } // lying where something will sweep it: wait to be knocked on
    if (v > 1e-4) { const d = Math.min(mu * DT, v); b.vx -= b.vx / v * d; b.vz -= b.vz / v * d; } b.vx += ax * DT; b.vz += az * DT;
    if (P?.k === 'boost') { const w = b.vx * P.dir[0] + b.vz * P.dir[1]; if (w < (P.max ?? 5)) { b.vx += P.dir[0] * (P.a ?? 14) * DT; b.vz += P.dir[1] * (P.a ?? 14) * DT; } if (b.pad !== P) { b.pad = P; ev = 'boost'; } } else b.pad = null;
    // Leave the ground when it falls away faster than the ball would. The slope is the one just rolled over, so a ramp throws the ball at its full angle.
    const w = Math.hypot(b.vx, b.vz), rise = w > .5 ? (f.felt(b.x, b.z) - f.felt(b.x - b.vx / w * .02, b.z - b.vz / w * .02)) / .02 * w : 0, y = b.y; b.x += b.vx * DT; b.z += b.vz * DT; const hit = this.touch(b); ev = hit || ev; let g = f.height(b.x, b.z) + R;
    if (g - y > .035 && w > 0) { b.x = px; b.z = pz; b.vx *= -.4; b.vz *= -.4; g = f.height(px, pz) + R; ev = 'wall'; } // a step up is a wall
    const free = y + rise * DT - .5 * G * DT * DT; if (w > .5 && g < free - .0004 && !f.isWater(b.x, b.z) || g < y - .03) { b.y = free; b.vy = rise - G * DT; b.state = 'fly'; } else b.y = g;
    if (b.state === 'roll') { const c = this.cupCheck(b, px, pz); if (c) return c; } for (const r of f.rails) for (const e of [0, 1]) { const q = r.ends[e]; if (Math.hypot(b.x - q.x, b.z - q.z) > r.wide || Math.abs(b.y - q.y) > .08 || r.oneway && e) continue; const u = (b.vx * q.dx + b.vz * q.dz) * (e ? -1 : 1); if (u > .15) { b.rail = r; b.v0 = Math.hypot(b.vx, b.vz); b.s = e ? r.len : 0; b.v = (e ? -1 : 1) * Math.hypot(b.vx, b.vz); b.state = 'roll'; return 'rail:' + r.k; } }
    if (b.t > 60) { b.state = 'rest'; return 'rest'; } return ev;
  }
  into(b, px, pz) { const p = this.f.pin; b.into = { x: b.x - p.x, z: b.z - p.z, vx: b.vx * .5, vz: b.vz * .5, vy: Math.min(0, b.vy) * .4, y: Math.max(0, b.y - p.y) }; b.state = 'holed'; b.x = p.x; b.z = p.z; b.vx = b.vy = b.vz = 0; return 'holed'; }
  ride(b) {
    const r = b.rail; let q = r.at(b.s); b.v -= q.dy * G * 5 / 7 * DT; b.v -= Math.sign(b.v) * Math.min(Math.abs(b.v), (r.k === 'loop' ? .25 : .35) * DT); if (r.k !== 'loop' && Math.abs(b.v) < .7) b.v = b.v < 0 && !r.oneway ? -.7 : .7; b.s += b.v * DT; q = r.at(clamp(b.s, 0, r.len)); b.x = q.x; b.y = q.y; b.z = q.z; b.vx = q.dx * b.v; b.vy = q.dy * b.v; b.vz = q.dz * b.v;
    if (b.s <= 0 || b.s >= r.len) { const e = b.s > 0 ? 1 : 0, s = e ? 1 : -1, v = r.k === 'loop' ? Math.max(.5, Math.abs(b.v) * (e ? .55 : 1)) : r.kick ? r.kick + b.v0 * .45 : clamp(.4 + b.v0 * .35, .5, 1.9), // pipes and loops use up speed, but a firmer putt still comes out faster
      l = Math.hypot(q.dx, q.dz) || 1; b.vx = q.dx / l * v * s; b.vz = q.dz / l * v * s; b.x += q.dx / l * s * .02; b.z += q.dz / l * s * .02; b.rail = null; const g = this.f.height(b.x, b.z) + R; if (b.y > g + .03) { b.state = 'fly'; b.vy = q.dy * v * s; } else { b.y = g; b.vy = 0; b.state = 'roll'; } return e && r.kick ? 'kick' : 'out'; } if (b.t > 60) { b.rail = null; b.state = 'rest'; } return null;
  }
  // Everything solid. Moving things first and walls last, so nothing can be shoved through a curb.
  touch(b) {
    const f = this.f; let ev = null; const bump = (nx, nz, vx, vz, e, kick) => { const vn = (b.vx - vx) * nx + (b.vz - vz) * nz; if (vn >= 0) return 0; const k = -(1 + (vn < -.25 ? e : .3)) * vn; b.vx += k * nx; b.vz += k * nz; if (kick) { const q = b.vx * nx + b.vz * nz; if (q < kick) { b.vx += (kick - q) * nx; b.vz += (kick - q) * nz; } } return -vn; };
    const solid = (ax, az, bx, bz, r) => { const dx = bx - ax, dz = bz - az, t = clamp(((b.x - ax) * dx + (b.z - az) * dz) / (dx * dx + dz * dz || 1e-9)), qx = ax + t * dx, qz = az + t * dz; let nx = b.x - qx, nz = b.z - qz; const d = Math.hypot(nx, nz); if (d >= r + R) return null; if (d < 1e-6) { nx = -b.vx; nz = -b.vz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; } else { nx /= d; nz /= d; } return { nx, nz, qx, qz, t }; };
    if (this.t0 !== null) for (const m of f.movers) { if (!m.hit(b.x, b.z) && m.t !== 'jaw') continue; for (const c of m.at(this.now(b))) { if (b.y - R > c.top) continue; const h = solid(c.ax, c.az, c.bx, c.bz, c.r); if (!h) continue; b.x = h.qx + h.nx * (c.r + R); b.z = h.qz + h.nz * (c.r + R); const v = bump(h.nx, h.nz, c.vx - c.om * (h.qz - c.cz), c.vz + c.om * (h.qx - c.cx), .55); if (v) b.idle = 0; if (v > .3) ev = 'knock'; } }
    for (const d of f.discs) { const x = b.x - d.x, z = b.z - d.z, l = Math.hypot(x, z); if (l >= d.r + R || b.y - R > d.y + .3) continue; const nx = x / (l || 1), nz = z / (l || 1); b.x = d.x + nx * (d.r + R); b.z = d.z + nz * (d.r + R); const v = bump(nx, nz, 0, 0, .8, d.kick); if (v > .15) { ev = d.kick ? 'bumper' : 'wall'; b.disc = d; } }
    for (let k = 0; k < 2; k++) for (const s of f.segs) { if (b.x < s.x0 || b.x > s.x1 || b.z < s.z0 || b.z > s.z1) continue; const h = solid(s.ax, s.az, s.bx, s.bz, s.r); if (!h || b.y - R > lerp(s.ya, s.yb, h.t)) continue; b.x = h.qx + h.nx * (s.r + R); b.z = h.qz + h.nz * (s.r + R); if (bump(h.nx, h.nz, 0, 0, .76) > .3) ev = ev || 'wall'; }
    return ev;
  }
}
export const reach = (f, d) => clamp(d * 2.2 + 3, 6, f.hole.max ?? 18); // the longest putt on offer from this far away
// The power mark: the pace that finishes nearest the hole along the chosen line, as if nothing on the course were moving. run(power) gives where the ball ends up.
// Things that move: when to putt, and how hard. A few moments are tried in the head and the best is waited for. run(wait, power) gives where the ball ends.
export function moment(f, power, tries, run, r = Math.random) { const v = p => p.state === 'holed' ? -1 : p.state === 'water' || !f.on(p.x, p.z) ? 50 : f.left(p.x, p.z); let best = null; for (let i = 0; i < tries; i++) { const t = (i + r()) * 5 / tries, m = Math.min(1, power * (i % 3 === 2 ? 1.2 : 1)), s = v(run(t, m * .97)) + v(run(t, m * 1.03)) + t * .02; if (!best || s < best.s) best = { s, t, m }; if (s < -1.8) break; } return best; }
export function pace(f, run) { let best = null; for (let i = 0; i < 13; i++) { const m = .08 + i * .075, p = run(m), v = p.state === 'holed' ? -1 : p.state === 'water' || !f.on(p.x, p.z) ? 50 : f.left(p.x, p.z); if (!best || v < best.v - .02) best = { v, m }; if (v < 0) break; } return best.m; }
