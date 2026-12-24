// The golf cart: two seats facing forward, two facing back, a roof, and wheels; in the snow it runs on tracks instead. Faces +x like the golfers.
import * as THREE from 'three';
import { Kit } from './kit.js';
// Where people sit: hips x and z, which way they face, and whether they hold the wheel.
export const SEATS = [{ x: .04, z: -.31, face: 0, drive: true }, { x: .04, z: .31, face: 0 }, { x: -.52, z: .31, face: Math.PI }, { x: -.52, z: -.31, face: Math.PI }], FLOOR = .32;
const mat = o => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
const AX = [.98, -1.02], HALF = .53, WR = .235;
export function buildCart(snow, colour = '#1f6b45') {
  const g = new THREE.Group(), paint = new Kit(), soft = new Kit(), bright = new Kit(), cream = '#ece2cb', dark = '#23272a', F = FLOOR;
  // chassis, floor and the step along each side
  soft.box(2.75, .07, 1.06, dark, -.05, F - .045, 0); for (const s of [1, -1]) soft.box(1.0, .035, .12, '#3a3f43', .38, F - .03, s * .57);
  // nose: a rounded hood with lights, and a dashboard
  paint.put(new THREE.SphereGeometry(1, 26, 12, 0, 6.2832, 0, 1.5708).scale(.40, .30, .56), colour, .90, F + .12, 0); paint.box(.42, .20, 1.10, colour, .95, F + .05, 0); paint.box(.07, .44, 1.08, colour, .74, F + .24, 0, 0, 0, .16); soft.box(.20, .10, 1.0, dark, .70, F + .48, 0, 0, 0, -.25); soft.box(.10, .10, 1.16, dark, 1.27, F - .04, 0);
  for (const s of [1, -1]) { bright.put(new THREE.SphereGeometry(.062, 14, 8).scale(.5, 1, 1), '#fff6d8', 1.165, F + .20, s * .33); bright.box(.02, .07, .12, '#d8281f', -1.375, F + .12, s * .44); }
  // body under the seats, wheel arches at the back
  paint.box(1.06, .26, 1.08, colour, -.24, F + .13, 0); paint.box(.55, .16, 1.12, colour, -1.08, F - .06, 0); soft.box(.46, .04, 1.00, '#3a3f43', -1.12, F + .015, 0);
  // seats: rounded cushions, a shared backrest
  const pad = (w, h, d, x, y, z, rz = 0) => { soft.box(w - .06, h, d - .06, cream, x, y, z, 0, 0, rz); for (const q of [1, -1]) soft.cyl(h / 2, h / 2, d - .06, cream, x + Math.cos(rz) * q * (w / 2 - .03), y + Math.sin(rz) * q * (w / 2 - .03), z, 12, Math.PI / 2); };
  for (const s of [1, -1]) { pad(.50, .10, .54, .07, F + .305, s * .275); pad(.50, .10, .54, -.55, F + .305, s * .275); for (const x of [-.20, -.285]) { soft.box(.09, .36, .48, cream, x, F + .56, s * .275); soft.cyl(.045, .045, .48, cream, x, F + .74, s * .275, 12, Math.PI / 2); for (const q of [1, -1]) soft.cyl(.045, .045, .36, cream, x, F + .56, s * .275 + q * .24, 10); } } for (const x of [.07, -.55]) for (const s of [1, -1]) bright.cyl(.013, .013, .30, '#c7ccd0', x, F + .47, s * .565, 8, 0, 0, Math.PI / 2);
  // roof on four posts
  const top = 2.02; for (const s of [1, -1]) { bright.cyl(.017, .017, top - F - .42, '#c7ccd0', .82, (top + F + .42) / 2, s * .52, 8, 0, 0, -.06); bright.cyl(.017, .017, top - F - .20, '#c7ccd0', -1.17, (top + F + .20) / 2, s * .52, 8, 0, 0, .06); }
  paint.box(2.28, .045, 1.20, '#f4f1e8', -.17, top, 0); paint.box(2.10, .05, 1.06, '#f4f1e8', -.17, top + .035, 0); paint.box(2.30, .03, 1.22, colour, -.17, top - .03, 0);
  // steering
  soft.cyl(.017, .017, .46, dark, .58, F + .55, SEATS[0].z, 8, 0, 0, .95); soft.put(new THREE.TorusGeometry(.165, .016, 8, 26).rotateY(Math.PI / 2).rotateZ(.62), dark, .42, F + .685, SEATS[0].z); soft.box(.02, .035, .30, dark, .425, F + .68, SEATS[0].z, 0, 0, .62);
  // a grab bar for the two at the back
  bright.cyl(.015, .015, 1.0, '#c7ccd0', -1.36, F + .46, 0, 8, Math.PI / 2); for (const s of [1, -1]) bright.cyl(.015, .015, .46, '#c7ccd0', -1.36, F + .23, s * .5, 8);
  if (snow) { // dressed for the season
    for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283, c = i % 3; soft.ball(.034 + (c === 1 ? .008 : 0), c ? '#1c5a34' : '#2a7443', 1.275, F + .16 + Math.sin(a) * .13, Math.cos(a) * .13, 6); } for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .5; bright.ball(.017, '#e23a2e', 1.31, F + .16 + Math.sin(a) * .13, Math.cos(a) * .13, 6); } for (const s of [1, -1]) soft.box(.02, .05, .10, '#c8202b', 1.31, F + .03, s * .055, s * .5);
    const cols = ['#ff4b3e', '#ffd34d', '#4bd07a', '#58a8ff']; for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, x = -1.28 + (i >> 1) * .139; bright.ball(.017, cols[(i >> 1) % 4], x, top - .062 - .016 * Math.sin((i >> 1) * 1.6), s * .615, 6); } paint.put(new THREE.SphereGeometry(1, 20, 8, 0, 6.283, 0, 1.5708).scale(1.06, .055, .54), '#ffffff', -.17, top + .055, 0);
  }
  const add = (k, o) => { const m = k.mesh(mat(o)); g.add(m); return m; }; add(paint, { roughness: .32, metalness: .1 }); add(soft, { roughness: .75 }); add(bright, { roughness: .3, metalness: .2, emissive: '#ffffff', emissiveIntensity: .12 });
  let roll = () => { };
  if (snow) { // a rubber belt round three rollers at each corner, with lugs that travel along it
    const R = .085, P = [[-.30, .085], [.30, .085], [0, .36]], per = [], N = 26, belt = new THREE.MeshStandardMaterial({ color: '#1b1d1f', roughness: .9 }), hub = new Kit();
    for (let i = 0; i < 3; i++) { const a = P[i], b = P[(i + 1) % 3], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = dy / l, ny = -dx / l, c = P[(i + 2) % 3], m = [(b[0] - c[0]), (b[1] - c[1])]; for (let j = 0; j <= 8; j++) per.push([a[0] + nx * R + dx * j / 8, a[1] + ny * R + dy * j / 8]); const d = P[(i + 2) % 3], ex = d[0] - b[0], ey = d[1] - b[1], el = Math.hypot(ex, ey), t0 = Math.atan2(ny, nx); let t1 = Math.atan2(-ex / el, ey / el); while (t1 < t0) t1 += 6.2832; for (let j = 1; j < 6; j++) { const t = t0 + (t1 - t0) * j / 6; per.push([b[0] + Math.cos(t) * R, b[1] + Math.sin(t) * R]); } }
    const len = [0]; for (let i = 1; i <= per.length; i++) { const a = per[i - 1], b = per[i % per.length]; len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const L = len.at(-1), at = d => { d = (d % L + L) % L; let i = 1; while (len[i] < d) i++; const a = per[i - 1], b = per[i % per.length], u = (d - len[i - 1]) / (len[i] - len[i - 1] || 1); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, Math.atan2(b[1] - a[1], b[0] - a[0])]; };
    const ring = new THREE.Shape(per.map(p => new THREE.Vector2(...p))), C = [0, .175], hole = new THREE.Path(per.map(p => new THREE.Vector2(C[0] + (p[0] - C[0]) * .86, C[1] + (p[1] - C[1]) * .84))); ring.holes.push(hole); const geo = new THREE.ExtrudeGeometry(ring, { depth: .24, bevelEnabled: false }).translate(0, 0, -.12), lugs = new THREE.InstancedMesh(new THREE.BoxGeometry(.030, .030, .25), belt, N * 4), W = []; lugs.castShadow = true; lugs.frustumCulled = false;
    for (const x of AX) for (const s of [1, -1]) { const m = new THREE.Mesh(geo, belt); m.position.set(x, 0, s * (HALF + .05)); m.castShadow = true; g.add(m); W.push([x, s * (HALF + .05)]); for (const p of P) hub.cyl(R * .82, R * .82, .20, '#8d949a', x + p[0], p[1], s * (HALF + .05), 14, Math.PI / 2); hub.box(.07, .26, .08, colour, x, .24, s * (HALF + .05)); }
    add(hub, { roughness: .4, metalness: .5 }); g.add(lugs); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(); roll = d => { W.forEach(([x, z], k) => { for (let i = 0; i < N; i++) { const [a, b, t] = at(-d + i * L / N); lugs.setMatrixAt(k * N + i, M.compose(v.set(x + a + Math.sin(t) * .012, b - Math.cos(t) * .012, z), Q.setFromAxisAngle(Z, t), one)); } }); lugs.instanceMatrix.needsUpdate = true; }; roll(0);
  } else {
    const w = new Kit(); w.put(new THREE.TorusGeometry(WR - .065, .068, 10, 26).scale(1, 1, 1.25), '#1c1e20', 0, 0, 0); w.cyl(.125, .125, .10, '#d9dde0', 0, 0, 0, 18, Math.PI / 2); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; for (const s of [1, -1]) w.cyl(.026, .026, .012, '#41474c', Math.cos(a) * .075, Math.sin(a) * .075, s * .051, 8, Math.PI / 2); } for (const s of [1, -1]) w.ball(.030, colour, 0, 0, s * .050, 8);
    const proto = w.mesh(mat({ roughness: .55 })), wheels = []; for (const x of AX) for (const s of [1, -1]) { const m = proto.clone(); m.position.set(x, WR, s * HALF); m.castShadow = true; g.add(m); wheels.push(m); } roll = d => { for (const m of wheels) m.rotation.z = -d / WR; };
  }
  return { g, roll, dispose() { g.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); if (o.isInstancedMesh) o.dispose(); }); } };
}
