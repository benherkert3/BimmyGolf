// Between holes: everyone hops into the golf cart and rides round the hole while the scorecard is up.
import * as THREE from 'three';
import { buildCart, SEATS, FLOOR } from './render/cart.js';
import { Actor } from './render/actor.js';
import { smooth, lerp, clamp } from './core/rng.js';
import { vapes } from './core/looks.js';
import { audio } from './audio.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), pick = a => a[Math.floor(Math.random() * a.length)], UP = V(0, 1, 0);
// Things to do with one hand on the wheel, and with both free.
const ONE = ['joint', 'blunt', 'vape', 'swig', 'point', 'brows', 'laugh', 'tongue', 'wink'], TWO = ['bong', 'bong', 'joint', 'blunt', 'swig', 'swig', 'sixseven', 'roof', 'disco', 'cabbage', 'laugh', 'flex', 'goofy', 'brush'];
export const doable = (n, drive) => (drive ? ONE : TWO).includes(n);
// A road for the cart: along the hole and back, or a small circle, wherever there is room. Null if there is nowhere to drive.
export function road(f, random = Math.random) {
  const ok = (x, z, wide = 1.7) => { if (!f.inBounds(x, z) || f.isWater(x, z)) return false; const s = f.surface(x, z); if (s === 'bunker' || s === 'sand' || s === 'ob' || s === 'water' || s === 'green' || s === 'tee') return false; const [a, b] = f.slope(x, z, 1.6); if (Math.hypot(a, b) > .22) return false; for (const t of f.treesNear(x, z) || []) if (Math.hypot(t.x - x, t.z - z) < wide + (t.trunk ?? .4)) return false; return !['bunker', 'water', 'green', 'ob', 'sand'].some(q => [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].some(([i, j]) => f.surface(x + i, z + j) === q)); };
  const L = f.line, seg = [0]; for (let i = 1; i < L.length; i++) seg.push(seg[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); const len = seg.at(-1), at = d => { let i = 1; while (i < seg.length - 1 && seg[i] < d) i++; const u = (d - seg[i - 1]) / (seg[i] - seg[i - 1] || 1), dx = L[i][0] - L[i - 1][0], dz = L[i][1] - L[i - 1][1], q = Math.hypot(dx, dz) || 1; return [L[i - 1][0] + dx * u, L[i - 1][1] + dz * u, dx / q, dz / q]; };
  const side = (d, o) => { const [x, z, dx, dz] = at(d); return [x - dz * o, z + dx * o]; }; let best = null;
  for (const c of [0, 7, -7, 14, -14]) for (const w of [7, 5]) { let run = null; for (let d = len; d >= -4; d -= 4) { const good = d >= 0 && [w, 0, -w].every(o => ok(...side(d, c + o))); if (good) { run ??= { a: d, b: d }; run.b = d; if (run.a - run.b >= 190) { /* long enough */ if (!best || 190 > best.l + 40) best = { ...run, l: 190, c, w }; break; } } else if (run) { const l = run.a - run.b; if (l >= 32 && (!best || l > best.l + 40)) best = { ...run, l, c, w }; run = null; } } if (best?.l >= 190) break; }
  const pts = []; if (best) { const { a, b, c, w } = best, n = Math.max(3, Math.round((a - b - w * 1.2) / 16)), lo = b + w * .6, hi = a - w * .6; for (let i = 0; i <= n; i++) pts.push(side(hi + (lo - hi) * i / n, c + w)); pts.push(side(b, c)); for (let i = 0; i <= n; i++) pts.push(side(lo + (hi - lo) * i / n, c - w)); pts.push(side(a, c)); }
  else for (let i = 0; i < 400 && !pts.length; i++) { const d = random() * len, o = (random() - .5) * 60, [x, z] = side(d, o), r = 8, l = Array.from({ length: 12 }, (_, k) => [x + Math.cos(k / 12 * 6.2832) * r, z + Math.sin(k / 12 * 6.2832) * r]); if (l.every(q => ok(...q))) pts.push(...l); }
  if (!pts.length) return null; const curve = new THREE.CatmullRomCurve3(pts.map(p => V(p[0], 0, p[1])), true, 'centripetal'); curve.arcLengthDivisions = 600; const total = curve.getLength(); return { curve, total, ok };
}
// The cart is built once and kept.
const carts = {}, cartFor = snow => carts[snow ? 1 : 0] ??= buildCart(snow);
export class Ride {
  // people: [{ g: Golfer, look }] in seat order
  constructor(world, f) { this.w = world; this.f = f; this.road = road(f); this.on = false; }
  warm() { if (!this.road) return; const w = this.w, c = cartFor(this.f.course?.biome === 'snow'); w.prepare(c.g); }
  start() {
    if (!this.road || this.on) return false; const w = this.w, f = this.f; this.on = true; this.t = 0; this.d = 0; this.v = 0; this.rolled = 0; this.snow = f.course?.biome === 'snow'; this.cart = cartFor(this.snow); w.scene.add(this.cart.g); this.quat = null; this.pose(0, 1);
    w.setAim(null); w.setLine(null); w.trailClear(); w.pre = null; this.was = w.golfer; w.golfer.g.visible = false; this.riders = []; this.shot = -1; this.cut = 0; this.cam = null; w.nearHint = 2; return true;
  }
  // Someone walks up to their seat and hops in. Late arrivals are welcome.
  board(p, i) {
    const w = this.w, s = SEATS[i], g = p.g, out = Math.sign(s.z), a = g.act = new Actor(g, s.drive ? 'drive' : 'seat', { smoke: w.smoke, sound: ev => this.near(ev), idle: true }); a.o.seat = 0; g.under = null; g.stunk = false; g.emo = { smile: .6 }; if (!w.cast.includes(g)) w.cast.push(g); const r = { p, g, a, s, i, out, k: 0, wait: this.v > .2 ? 0 : .25 + i * .42, next: 2.2 + i * 1.3 + Math.random() * 1.5 }; this.riders.push(r); this.seat(r); g.g.visible = true; return r;
  }
  near(ev) { audio.vape(ev); }
  // Put the cart on the ground, tilted with it.
  pose(dt, snap) {
    const R = this.road, f = this.f, u = (this.d / R.total) % 1, p = R.curve.getPointAt(u), h = (x, z) => f.height(x, z); const q = R.curve.getTangentAt(u); q.y = 0; q.normalize(); const c = V(-q.z, 0, q.x), y = (a, b) => h(p.x + q.x * a + c.x * b, p.z + q.z * a + c.z * b), n = [y(1, .5), y(1, -.5), y(-1, .5), y(-1, -.5)], fwd = V(q.x, (n[0] + n[1] - n[2] - n[3]) / 4, q.z).normalize(), side = V(c.x, (n[0] + n[2] - n[1] - n[3]) / 2, c.z).normalize(), up = V().crossVectors(side, fwd).normalize(); side.crossVectors(fwd, up); const Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(fwd, up, side)); this.quat = !this.quat || snap ? Q : this.quat.slerp(Q, 1 - Math.exp(-dt * 7)); const g = this.cart.g, b = this.v / 5.5; g.position.set(p.x, (n[0] + n[1] + n[2] + n[3]) / 4 + .006 * b * Math.sin(this.t * 17) + (this.snow ? -.03 : 0), p.z); g.quaternion.copy(this.quat); g.updateMatrixWorld(true); this.fwd = fwd; this.sideV = side;
  }
  seat(r) { // k: 0 standing beside the cart, 1 sitting in it
    const { g, s, out, k } = r, M = this.cart.g, e = smooth(0, 1, k), S = g.fit.scale.x, on = V(s.x, FLOOR + .47 * (1 - S), s.z), off = V(s.x + (s.face ? -.12 : .15), 0, out * 1.42), p = V().lerpVectors(off, on, e); p.y = lerp(0, on.y, smooth(0, .7, k)) + Math.sin(Math.PI * clamp(k)) * .16; M.localToWorld(p); if (k < .05) p.y = lerp(this.f.height(p.x, p.z), p.y, k * 20); const face = r.turn = lerp(out * Math.PI / 2, s.face * (out > 0 ? 1 : -1), e); g.g.position.copy(p); g.g.quaternion.copy(M.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(UP, face)); if (k < .05) { const y = Math.atan2(-this.fwd.z, this.fwd.x) + face; g.g.rotation.set(0, y, 0); } r.a.o.seat = e;
  }
  act(id, n) { const r = this.riders?.find(q => q.p.id === id); if (r && r.k >= 1 && doable(n, r.s.drive)) { r.a.play(n); r.next = 3; return true; } return false; }
  tick(dt) {
    if (!this.on) return; const w = this.w; this.t += dt; let all = true;
    for (const r of this.riders) { if (r.k < 1) { all = false; if ((r.wait -= dt) <= 0) r.k = Math.min(1, r.k + dt / .75); if (r.k >= 1) audio.tone(120, .09, { g: .10, to: 80 }); } }
    if (!this.riders.length) all = false; this.v += ((all && this.t > 1.6 ? 5.4 : 0) - this.v) * (1 - Math.exp(-dt * .9)); this.d += this.v * dt; this.rolled += this.v * dt; this.pose(dt); this.cart.roll(this.rolled); audio.motor(this.v / 5.4, this.snow); for (const r of this.riders) { this.seat(r); const g = r.g; g.g.updateMatrixWorld(true); }
    const busy = this.riders.filter(r => r.a.busy && r.last !== 'look').length; for (const r of this.riders) if (r.k >= 1 && !r.a.busy && (r.next -= dt) < 0) { if (busy > 1 && Math.random() < .6) { r.next = .8; continue; } let l = r.s.drive ? ONE : TWO; if (r.p.look?.id === 'chalmers') l = l.concat('swig', 'swig', 'swig'); if (r.p.look && !vapes(r.p.look.id) && r.p.look.id !== 'chalmers') l = l.concat('swig', 'laugh'); let n; do n = pick(l); while (n === r.last); r.last = n; r.a.play(n); r.next = 1.2 + Math.random() * 3; }
    if (this.snow && this.v > 1 && w.fx?.powder) w.fx.powder(this.cart.g.localToWorld(V(-1.3, .06, (Math.random() < .5 ? 1 : -1) * .58)), this.fwd, dt * this.v / 5.4);
    this.film(dt); w.focus = this.cart.g.position;
  }
  // Camera: a few angles in turn. On a phone the scorecard covers the lower half, so the cart sits high in the picture; on a wide screen it sits to the right.
  film(dt) {
    const w = this.w, T = innerWidth < innerHeight, back = this.riders.some(r => r.s.face), SH = [[4.6, 1.75, 2.0, .1, 1.2, 0], [.1, 1.55, -4.7, -.2, 1.15, 0], back ? [-4.9, 1.8, 1.9, -.4, 1.15, 0] : [4.4, 1.5, -1.9, .1, 1.2, 0], [3.6, 1.45, -.5, 0, 1.25, 0]];
    if (this.shot < 0 || (this.cut -= dt) < 0) { this.shot = this.shot < 0 ? 0 : (this.shot + 1) % SH.length; this.cut = this.v < 1 && this.t < 4 ? 6 : 5.2; this.cam = null; } const s = SH[this.shot], k = T ? 1.32 : 1.06, drift = (5.2 - this.cut) * .05, want = [V(s[0] * k + drift, s[1] + (T ? .15 : 0), s[2] * k), V(s[3], s[4], s[5])]; const C = this.cart.g, yaw = Math.atan2(-this.fwd.z, this.fwd.x); this.yaw = this.yaw === undefined || !this.cam ? yaw : this.yaw + Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * (1 - Math.exp(-dt * 4)); this.cam = true; const q = new THREE.Quaternion().setFromAxisAngle(UP, this.yaw), P = want[0].applyQuaternion(q).add(C.position), L = want[1].applyQuaternion(q).add(C.position), r = V().subVectors(L, P).cross(UP).normalize(); P.y = Math.max(P.y, this.f.height(P.x, P.z) + .8); if (T) { // aim lower, so the cart is in the middle of what the scorecard leaves free, and stand back far enough for all of it to fit
      if (!(this.look-- > 0)) { this.look = 20; const c = document.querySelector('.sheet.ride .card')?.getBoundingClientRect(); this.free = clamp((c?.top || innerHeight * .56) / innerHeight, .3, 1); } this.room = this.room === undefined ? this.free : lerp(this.room, this.free, 1 - Math.exp(-dt * 5)); const t = Math.tan(w.cam.fov * Math.PI / 360), away = V().subVectors(P, L), d = away.length(), far = Math.max(d, 1.5 / (t * this.room)); P.addScaledVector(away, far / d - 1); P.y = Math.max(P.y, this.f.height(P.x, P.z) + .8); L.y -= far * t * (1 - this.room - .03); } else L.addScaledVector(r, -clamp((innerWidth / innerHeight - 1) * 1.7, 0, 1.45)); w.want(P, L, 1000); w.snap();
  }
  stop() {
    if (!this.on) return; this.on = false; audio.motor(null); const w = this.w; for (const r of this.riders) { const g = r.g; r.a.stopAct(); g.g.visible = false; g.g.rotation.set(0, 0, 0); g.act = g.actor = null; g.under = null; w.cast = w.cast.filter(q => q !== g); } this.riders = []; w.scene.remove(this.cart.g); this.cart = null; w.focus = null; w.nearHint = undefined;
  }
}
