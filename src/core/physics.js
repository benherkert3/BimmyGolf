// Ball flight (drag + spin lift), bounce with friction and spin, roll on slopes, cup and trees.
import { SURF, SPEC } from './field.js';
import { clamp } from './rng.js';
const G = 9.81, R = .02135, K = .0191; // K = air density * area / (2 * mass)
const RUNS = new Set(['fairway', 'semi', 'fringe', 'tee', 'path']);
export const CUP = .054, DT = 1 / 240;

export function flightAccel(b, wind, y) {
  const s = wind ? .55 + .45 * clamp(y / 25) : 0, vx = b.vx - (wind ? wind.x * s : 0), vy = b.vy, vz = b.vz - (wind ? wind.z * s : 0), v = Math.hypot(vx, vy, vz) || 1e-6;
  const w = Math.hypot(b.wx, b.wy, b.wz), S = w * R / v, cd = .215 + .24 * Math.min(S, .6), cl = w > 1 ? Math.min(.34, .5 * S ** .42) : 0;
  let ax = -K * cd * v * vx, ay = -K * cd * v * vy - G, az = -K * cd * v * vz;
  if (cl) { const cx = b.wy * vz - b.wz * vy, cy = b.wz * vx - b.wx * vz, cz = b.wx * vy - b.wy * vx, m = Math.hypot(cx, cy, cz) || 1, f = K * cl * v * v / m; ax += cx * f; ay += cy * f; az += cz * f; }
  return [ax, ay, az];
}
// Launch: speed m/s, launch and azimuth in radians (0 = -z), backspin rpm, tilt radians (+ curves right).
export function launch(pos, speed, la, az, rpm, tilt) {
  const c = Math.cos(la), fx = Math.sin(az), fz = -Math.cos(az), w = rpm * .10472, rx = -fz, rz = fx; // r = right of travel
  const ux = -Math.sin(la) * fx, uy = c, uz = -Math.sin(la) * fz; // "up" relative to the shot
  // Backspin axis points right (w x v lifts); tilting it sends the lift sideways.
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  return { x: pos.x, y: pos.y + R, z: pos.z, vx: speed * c * fx, vy: speed * Math.sin(la), vz: speed * c * fz, wx: w * (rx * ct - ux * st), wy: -w * uy * st, wz: w * (rz * ct - uz * st), state: 'fly', t: 0 };
}
export function carryFlat(speed, la, rpm) { // metres on flat ground, no wind
  const b = launch({ x: 0, y: 0, z: 0 }, speed, la, 0, rpm, 0), dt = 1 / 60;
  for (let i = 0; i < 900; i++) { const a = flightAccel(b, null, b.y); b.vx += a[0] * dt; b.vy += a[1] * dt; b.vz += a[2] * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < R && b.vy < 0) break; }
  return -b.z;
}
export function speedFor(carry, la, rpmAt) { // invert carryFlat
  let lo = 1, hi = 95; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; carryFlat(m, la, rpmAt(m)) < carry ? lo = m : hi = m; } return (lo + hi) / 2;
}

export class Sim {
  constructor(field, { wind = null, stimp = 10, firm = 1, cupScale = 1, random = Math.random } = {}) {
    const wet = !!field?.wet; if (wet) { stimp *= .85; firm *= .78; } this.drag = wet ? 1.22 : 1; // rain: slower greens, softer bounces, less run
    Object.assign(this, { f: field, wind, firm, random }); this.cup = CUP * cupScale;
    this.fx = null; // a special in the air: through (trees), skip (off water, so many times), run (hot bounces), hop (a super ball)
    this.greenMu = 1.83 ** 2 / (2 * stimp * .3048) / G;
  }
  mu(s) { return s === 'green' ? this.greenMu : s === 'fringe' ? this.greenMu * 1.9 : SURF[s].mu * this.drag; }
  // Advance one step. Returns an event name when something notable happens.
  step(b) {
    b.t += DT; const f = this.f; let ev = null;
    if (b.state === 'fly') {
      const y0 = b.y - f.height(b.x, b.z), a = flightAccel(b, this.wind, y0);
      b.vx += a[0] * DT; b.vy += a[1] * DT; b.vz += a[2] * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
      const k = 1 - DT / 24; b.wx *= k; b.wy *= k; b.wz *= k;
      ev = this.hitTrees(b) || this.hitPin(b);
      if (this.fx?.skip && b.vy < 0 && !ev) { const top = f.waterTop(b.x, b.z); if (top !== null && b.y <= top + R && this.skips(b, top)) return 'skip'; }
      const g = f.height(b.x, b.z) + R;
      if (b.y <= g) {
        const s = f.surface(b.x, b.z);
        if (s === 'water') { b.state = 'water'; return 'splash'; }
        if (this.f.sea !== undefined && g < f.sea) { b.state = 'water'; return 'splash'; }
        b.y = g; ev = this.bounce(b, s) || ev;
      } else if (f.sea !== undefined && b.y < f.sea) { b.state = 'water'; return 'splash'; }
      if (b.t > 40) b.state = 'rest';
      return ev;
    }
    if (b.state !== 'roll') return null;
    const s = f.surface(b.x, b.z); if (s === 'water') { b.state = 'water'; return 'splash'; }
    const [sx, sz] = f.slope(b.x, b.z, .5), v = Math.hypot(b.vx, b.vz), n = 1 / Math.sqrt(1 + sx * sx + sz * sz);
    // Slow balls grab a little more, so they settle instead of creeping.
    const mu = this.mu(s) * G * n * (v < .25 ? 1.25 : 1), ax = -sx * G * 5 / 7 * n * n, az = -sz * G * 5 / 7 * n * n, pull = Math.hypot(ax, az);
    if (v < .035 && pull <= mu * 1.12) { b.state = 'rest'; b.vx = b.vz = b.vy = 0; return 'rest'; }
    if (v > 1e-4) { const d = Math.min(mu * DT, v); b.vx -= b.vx / v * d; b.vz -= b.vz / v * d; }
    b.vx += ax * DT; b.vz += az * DT;
    const px = b.x, pz = b.z; b.x += b.vx * DT; b.z += b.vz * DT;
    const y = f.height(b.x, b.z) + R, drop = b.y - y;
    if (v > 3.5 && drop > .03) { b.vy = (b.y - (b.py ?? b.y)) / DT * .5; b.state = 'fly'; b.wx = b.wy = b.wz = 0; } else b.y = y;
    b.py = b.y;
    ev = this.cupCheck(b, px, pz); if (ev) return ev;
    if (b.t > 90) { b.state = 'rest'; return 'rest'; }
    return this.hitTrees(b);
  }
  // Flat and fast enough, the ball bounces off the water like a stone.
  skips(b, y) { const v = Math.hypot(b.vx, b.vz); if (!((b.skip || 0) < (this.fx?.skip || 0)) || v < 6) return false; b.skip = (b.skip || 0) + 1; b.y = y + R; b.vy = clamp(Math.abs(b.vy) * .42, 3.4, 7); const k = Math.max(.86, Math.min(1.25, 15 / v)); b.vx *= k; b.vz *= k; b.wx = b.wy = b.wz = 0; return true; }
  cupCheck(b, px, pz) {
    const p = this.f.pin, dx = b.x - px, dz = b.z - pz, l2 = dx * dx + dz * dz; if (!l2) return null;
    const t = clamp(((p.x - px) * dx + (p.z - pz) * dz) / l2), d = Math.hypot(px + dx * t - p.x, pz + dz * t - p.z);
    if (d >= this.cup) { b.lip = false; return null; }
    const v = Math.hypot(b.vx, b.vz), q = d / this.cup, vmax = 1.75 * Math.sqrt(1 - .75 * q * q);
    if (v < vmax) { b.into = { x: px + dx * t - p.x, z: pz + dz * t - p.z, vx: b.vx, vz: b.vz, vy: 0, y: 0 }; b.state = 'holed'; b.x = p.x; b.z = p.z; b.vx = b.vy = b.vz = 0; return 'holed'; }
    if (!b.lip && v < 4) { // lip out: deflect away from the centre and lose pace
      b.lip = true; const side = Math.sign((p.x - px) * dz - (p.z - pz) * dx) || 1, a = side * q * clamp(vmax / v) * .9, c = Math.cos(a), s = Math.sin(a), x = b.vx; b.vx = (x * c - b.vz * s) * .72; b.vz = (x * s + b.vz * c) * .72; return 'lip';
    }
    return null;
  }
  hitPin(b) {
    const p = this.f.pin, h = b.y - p.y; if (h > 2.2 || h < 0) return null;
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    if (h < .06 && d < this.cup && Math.hypot(b.vx, b.vy, b.vz) < 5) { b.into = { x: b.x - p.x, z: b.z - p.z, vx: b.vx * .3, vz: b.vz * .3, vy: Math.min(0, b.vy) * .4, y: h }; b.state = 'holed'; b.x = p.x; b.z = p.z; b.vx = b.vy = b.vz = 0; return 'holed'; }
    if (d < .045 && !b.pinned) { b.pinned = true; const q = Math.hypot(b.vx, b.vz); b.vx *= -.12; b.vz *= -.12; b.vy *= .3; b.wx *= .2; b.wz *= .2; return q > 2 ? 'pin' : null; }
    return null;
  }
  hitTrees(b) {
    const l = this.f.treesNear(b.x, b.z); if (!l) return null;
    if (this.fx?.through) { if (b.thru === undefined && l.some(t => Math.hypot(b.x - t.x, b.z - t.z) < t.r * .8 && b.y - t.y < t.h && b.y - t.y > t.h * SPEC[t.k].base * .5)) { b.thru = true; return 'through'; } return null; }
    for (const t of l) {
      const dx = b.x - t.x, dz = b.z - t.z, d = Math.hypot(dx, dz), h = b.y - t.y; if (h > t.h || d > t.r) continue;
      const s = SPEC[t.k], tr = .012 * t.h + .06;
      if (d < tr && h < t.h * .8 && s.base > 0) { // trunk
        const nx = dx / (d || 1), nz = dz / (d || 1), vn = b.vx * nx + b.vz * nz;
        if (vn < 0) { b.vx -= 1.45 * vn * nx; b.vz -= 1.45 * vn * nz; b.vx *= .7; b.vz *= .7; b.vy *= .7; b.wx = b.wy = b.wz = 0; b.x = t.x + nx * tr; b.z = t.z + nz * tr; return vn < -2 ? 'trunk' : null; }
      }
      const v = Math.hypot(b.vx, b.vy, b.vz), q = (h / t.h - s.base) / (1 - s.base);
      if (b.state === 'fly' && q > 0 && d < t.r * Math.sqrt(Math.max(0, 1 - (2 * q - 1) ** 2)) && this.random() < v * DT * .3) { // leaves and branches
        const k = .3 + .5 * this.random(), a = (this.random() - .5) * 1.1, c = Math.cos(a), e = Math.sin(a), x = b.vx; b.vx = (x * c - b.vz * e) * k; b.vz = (x * e + b.vz * c) * k; b.vy = b.vy * k * .5 - 1; b.wx *= .3; b.wy *= .3; b.wz *= .3; return 'leaves';
      }
    }
    return null;
  }
  bounce(b, s) {
    const S = SURF[s], [sx, sz] = this.f.slope(b.x, b.z, .6), n = 1 / Math.sqrt(1 + sx * sx + sz * sz), nx = -sx * n, ny = n, nz = -sz * n;
    const vn = b.vx * nx + b.vy * ny + b.vz * nz; if (vn >= 0) return null;
    const hop = s !== 'bunker' && this.fx?.hop, i = -vn, e = hop ? Math.min(.62, .36 * hop) * (i < 1.5 ? .5 : 1) : (i < 20 ? .51 - .0375 * i + .0009 * i * i : .12) * S.e * (s === 'bunker' || s === 'path' ? 1 : this.firm);
    let tx = b.vx - vn * nx, ty = b.vy - vn * ny, tz = b.vz - vn * nz;
    // Speed of the ball's underside across the turf, including spin.
    const ux = tx - R * (b.wy * nz - b.wz * ny), uy = ty - R * (b.wz * nx - b.wx * nz), uz = tz - R * (b.wx * ny - b.wy * nx), u = Math.hypot(ux, uy, uz);
    if (u > 1e-5) {
      const j = Math.min(S.grip * (1 + e) * i, 2 / 7 * u), dx = -ux / u * j, dy = -uy / u * j, dz = -uz / u * j, q = 2.5 / R;
      tx += dx; ty += dy; tz += dz;
      b.wx -= q * (ny * dz - nz * dy); b.wy -= q * (nz * dx - nx * dz); b.wz -= q * (nx * dy - ny * dx);
    }
    // Turf gives way on steep, hard landings: soaks up forward pace too.
    const soak = 1 - clamp(i / 30 + (i > .7 ? .13 : 0)) * (SURF[s].soak / this.firm) * (this.fx?.run && RUNS.has(s) ? 1 - this.fx.run : 1) * (hop ? .6 : 1); tx *= soak; ty *= soak; tz *= soak;
    const out = i * e;
    b.vx = tx + nx * out; b.vy = ty + ny * out; b.vz = tz + nz * out;
    if (out < .35) { b.state = 'roll'; b.py = undefined; b.vy = 0; }
    return i > 1.2 ? 'bounce:' + s : null;
  }
  run(b, max = 100) { let e; for (let i = 0; i < max / DT && (b.state === 'fly' || b.state === 'roll'); i++) e = this.step(b) || e; return b; }
}
