// Other players' balls: where they lie, and their shots flying at the same time as yours.
import * as THREE from 'three';
import { CUP, DT } from '../core/physics.js';
import { simFor } from '../core/mini.js';
import { rng } from '../core/rng.js';
import { gale } from '../core/chaos.js';
export const COLOURS = ['#ffffff', '#ffb020', '#5cc8ff', '#ff7a9c'];
const N = 260;
export class Rivals {
  constructor(world, box) { this.w = world; this.box = box; this.l = new Map(); }
  add(id, name, colour) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(.02135, 16, 12), new THREE.MeshStandardMaterial({ color: colour, roughness: .35, emissive: colour, emissiveIntensity: .3 })), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setDrawRange(0, 0);
    const t = new THREE.Line(g, new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity: .8 })), e = document.createElement('div'); m.visible = t.visible = false; m.castShadow = true; t.frustumCulled = false; e.className = 'tag who-tag'; e.hidden = true; e.innerHTML = '<b></b>'; e.firstChild.textContent = name; e.style.setProperty('--c', colour); this.box.append(e); this.w.scene.add(m, t);
    this.l.set(id, { m, t, e, n: 0, q: [], b: null, at: null });
  }
  field(f, wind, stimp) { this.f = f; this.wind = wind; this.stimp = stimp; for (const r of this.l.values()) { r.b = r.at = null; r.q = []; r.m.visible = r.t.visible = false; r.e.hidden = true; } }
  set(id, p) { const r = this.l.get(id); if (!r) return; r.b = null; r.q = []; r.at = p && { x: p.x, z: p.z, y: this.f.height(p.x, p.z) + .0213 }; r.m.visible = !!p; r.t.visible = false; r.e.hidden = !p; }
  // Fly a recorded shot. Several in a row are played one after another.
  fly(id, s, from, done, fx) { const r = this.l.get(id); if (!r) return; r.q.push({ s, from, done, fx }); if (!r.b) this.start(r); }
  start(r) { const j = r.q.shift(); if (!j) return; const { s, from } = j, y = this.f.height(from.x, from.z); r.job = j; r.sim = simFor(this.f, { wind: gale(s.hex, from, this.f.pin) || this.wind, stimp: this.stimp, random: rng(s.seed) }); r.sim.phase?.(s.seed); r.sim.cup = CUP * s.cup; r.sim.fx = j.fx || null; r.b = { x: from.x, y: y + .02135, z: from.z, ...s.v, state: s.club === 'P' ? 'roll' : 'fly', t: 0 }; if (s.club === 'P') r.b.vy = 0; r.acc = 0; r.n = 0; r.wait = .9; r.m.visible = r.t.visible = true; r.e.hidden = false; }
  tick(dt) {
    for (const r of this.l.values()) { const b = r.b; if (!b || (r.wait -= dt) > 0) continue; r.acc += dt * 1.35; let i = 0; while (r.acc > DT && (b.state === 'fly' || b.state === 'roll') && i++ < 90) { r.acc -= DT; r.sim.step(b); if (i % 8 === 0) this.trail(r, b); }
      if (b.state !== 'fly' && b.state !== 'roll') { const j = r.job; r.b = null; r.at = { x: b.x, y: b.y, z: b.z }; const n = j.s.next; if (b.state === 'holed') { r.m.visible = false; r.e.hidden = true; } else if (n) r.at = { x: n.x, z: n.z, y: this.f.height(n.x, n.z) + .0213 }; setTimeout(() => { if (!r.b) r.t.visible = false; }, 1500); j.done?.(); if (r.q.length) this.start(r); } else r.at = b; }
  }
  trail(r, b) { const a = r.t.geometry.attributes.position; if (r.n >= N) { a.array.copyWithin(0, 3); r.n--; } a.setXYZ(r.n++, b.x, b.y, b.z); a.needsUpdate = true; r.t.geometry.setDrawRange(0, r.n); }
  // Every frame: sizes and name tags. taken: boxes on screen that names must keep clear of, such as the flag's label and the hole itself.
  // A name sits above its ball if there is room, otherwise at the nearest free place round it, and glides there.
  draw(quiet, taken = []) {
    const W = this.w, c = W.cam, k = Math.tan(c.fov * Math.PI / 360); for (const [id, r] of this.l) { if (!r.at) continue; if (r.m.visible) { r.m.position.set(r.at.x, r.at.y, r.at.z); r.m.scale.setScalar(Math.max(1, 3 / (.02135 / (c.position.distanceTo(r.m.position) * k) * innerHeight / 2))); const q = W.project({ x: r.at.x, y: r.at.y + .05, z: r.at.z }), on = !quiet && q.ok && q.x > 0 && q.x < innerWidth && q.y > 60 && q.y < innerHeight - 90; r.e.hidden = !on; if (on) { const t = r.e.firstChild.textContent; if (r.said !== t) { r.said = t; r.wide = r.e.firstChild.offsetWidth / 2 + 3; r.high = r.e.firstChild.offsetHeight / 2 + 2; } const w = r.wide, h = r.high, fits = ([x, y]) => q.x + x - w > 2 && q.x + x + w < innerWidth - 2 && !taken.some(b => q.x + x - w < b[2] && q.x + x + w > b[0] && q.y + y - h < b[3] && q.y + y + h > b[1]), dy = h + 9, dx = w + 11, P = [[0, -dy], [dx, 0], [-dx, 0], [0, dy], [dx, -dy], [-dx, -dy], [dx, dy], [-dx, dy], [dx + 34, 0], [-dx - 34, 0], [dx + 34, dy], [-dx - 34, dy], [0, dy + 34], [0, -dy - 34], [0, dy + 68], [0, -dy - 68]], at = P[r.spot] && fits(P[r.spot]) && (!r.spot || r.t0 > performance.now() - 900 || !fits(P[0])) ? r.spot : Math.max(0, P.findIndex(fits)); if (at !== r.spot) { if (r.spot === undefined || !r.o) r.o = [...P[at]]; r.spot = at; r.t0 = performance.now(); } const o = r.o ??= [...P[at]]; for (const i of [0, 1]) o[i] += (P[at][i] - o[i]) * .22; r.e.style.transform = `translate(${q.x + o[0]}px,${q.y + o[1]}px)`; taken.push([q.x + P[at][0] - w, q.y + P[at][1] - h, q.x + P[at][0] + w, q.y + P[at][1] + h]); } else r.spot = r.o = undefined; } }
  }
  clear() { for (const r of this.l.values()) { this.w.scene.remove(r.m, r.t); r.m.geometry.dispose(); r.m.material.dispose(); r.t.geometry.dispose(); r.t.material.dispose(); r.e.remove(); } this.l.clear(); }
}
