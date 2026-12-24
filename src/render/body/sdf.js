// Turns distance functions into smooth meshes. Everything on the golfers is modelled this way: shapes blend into each other instead of being stuck together.
import * as THREE from 'three';
// Plain square roots: Math.hypot guards against numbers far bigger than any golfer, and is many times slower.
export const hy2 = (a, b) => Math.sqrt(a * a + b * b), hy3 = (a, b, c) => Math.sqrt(a * a + b * b + c * c);
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const step = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const sph = (x, y, z, cx, cy, cz, r) => hy3(x - cx, y - cy, z - cz) - r;
export const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { x -= cx; y -= cy; z -= cz; const a = hy3(x / rx, y / ry, z / rz), b = hy3(x / rx / rx, y / ry / ry, z / rz / rz); return b < 1e-6 ? -Math.min(rx, ry, rz) : a * (a - 1) / b; };
export const cap = (x, y, z, ax, ay, az, bx, by, bz, r1, r2 = r1) => { const dx = bx - ax, dy = by - ay, dz = bz - az, px = x - ax, py = y - ay, pz = z - az, t = cl((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)); return hy3(px - dx * t, py - dy * t, pz - dz * t) - r1 - (r2 - r1) * t; };
export const box = (x, y, z, cx, cy, cz, hx, hy, hz, r = 0) => { const a = Math.abs(x - cx) - hx + r, b = Math.abs(y - cy) - hy + r, c = Math.abs(z - cz) - hz + r; return hy3(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r; };
// Cheap smooth 3D noise in -1..1.
const hash = (i, j, k) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 2147483647 - 1); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 2147483648 - 1; };
export const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = x - i, b = y - j, c = z - k, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c), L = (p, q, t) => p + (q - p) * t; return L(L(L(hash(i, j, k), hash(i + 1, j, k), u), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w); };
// Surface nets. b: [x0,y0,z0,x1,y1,z1], h: cell size. Blocks far from the surface are skipped.
export function mesh(f, b, h, o = {}) {
  const nx = Math.ceil((b[3] - b[0]) / h) + 1, ny = Math.ceil((b[4] - b[1]) / h) + 1, nz = Math.ceil((b[5] - b[2]) / h) + 1, G = new Float32Array(nx * ny * nz), B = 4, lim = B * h * 1.35 + h * 2, act = [];
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(b[0] + (i + B / 2) * h, b[1] + (j + B / 2) * h, b[2] + (k + B / 2) * h), near = Math.abs(c) < lim;
    for (let r = k; r < Math.min(k + B, nz); r++) for (let q = j; q < Math.min(j + B, ny); q++) for (let p = i; p < Math.min(i + B, nx); p++) G[(r * ny + q) * nx + p] = near ? f(b[0] + p * h, b[1] + q * h, b[2] + r * h) : c;
    if (near) act.push([i, j, k]);
  }
  const V = new Int32Array(G.length).fill(-1), P = [], I = [], sy = nx, sz = nx * ny, E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], g = new Float32Array(8);
  const cells = fn => { for (const [i0, j0, k0] of act) for (let k = Math.max(0, k0 - 1); k < Math.min(k0 + B, nz - 1); k++) for (let j = Math.max(0, j0 - 1); j < Math.min(j0 + B, ny - 1); j++) for (let i = Math.max(0, i0 - 1); i < Math.min(i0 + B, nx - 1); i++) fn(i, j, k, k * sz + j * sy + i); };
  cells((i, j, k, o) => { if (V[o] !== -1) return; let m = 0; for (let c = 0; c < 8; c++) { g[c] = G[o + (c & 1) + (c >> 1 & 1) * sy + (c >> 2) * sz]; if (g[c] < 0) m |= 1 << c; } if (!m || m === 255) { V[o] = -2; return; }
    let x = 0, y = 0, z = 0, n = 0; for (const [a, c] of E) if ((g[a] < 0) !== (g[c] < 0)) { const t = g[a] / (g[a] - g[c]); x += (a & 1) + ((c & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((c >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((c >> 2) - (a >> 2)) * t; n++; }
    V[o] = P.length / 3; P.push(b[0] + (i + x / n) * h, b[1] + (j + y / n) * h, b[2] + (k + z / n) * h); });
  const quad = (a, c, d, e, s) => { if (a < 0 || c < 0 || d < 0 || e < 0) return; s ? I.push(a, c, d, a, d, e) : I.push(a, d, c, a, e, d); }, done = new Uint8Array(G.length);
  cells((i, j, k, o) => { if (done[o]) return; done[o] = 1; if (!i || !j || !k) return; const s = G[o] < 0; if (s !== (G[o + 1] < 0)) quad(V[o - sy - sz], V[o - sz], V[o], V[o - sy], s); if (s !== (G[o + sy] < 0)) quad(V[o - 1 - sz], V[o - 1], V[o], V[o - sz], s); if (s !== (G[o + sz] < 0)) quad(V[o - 1 - sy], V[o - sy], V[o], V[o - 1], s); });
  // Slide every point onto the exact surface; take the normal from the function itself, so shading is smooth at any size.
  const n = P.length / 3, N = new Float32Array(n * 3), A = new Float32Array(n), e = h * (o.soft ?? .6);
  for (let i = 0; i < n; i++) { let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a, c, d, l;
    for (let it = 0; it < 2; it++) { const p = f(x + e, y - e, z - e), q = f(x - e, y - e, z + e), r = f(x - e, y + e, z - e), s = f(x + e, y + e, z + e); a = p - q - r + s; c = -p - q + r + s; d = -p + q - r + s; l = hy3(a, c, d) || 1; a /= l; c /= l; d /= l; if (!it) { const v = cl(f(x, y, z), -h, h) * .9; x -= a * v; y -= c * v; z -= d * v; } }
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; N[i * 3] = a; N[i * 3 + 1] = c; N[i * 3 + 2] = d; const w = o.ao ?? .03; A[i] = cl(.35 + .65 * f(x + a * w, y + c * w, z + d * w) / w, .25, 1); }
  face(P, N, I); return { P: Float32Array.from(P), N, A, I, n };
}
// Make every triangle wind the way its normals point.
export function face(P, N, I) { for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; if ((uy * vz - uz * vy) * (N[a] + N[b] + N[c]) + (uz * vx - ux * vz) * (N[a + 1] + N[b + 1] + N[c + 1]) + (ux * vy - uy * vx) * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) { const q = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = q; } } }
// Swept, flattened tube along a path: hair locks, brims, cords.
export function tube(path, rad, o = {}) {
  const { seg = 14, ring = 8, flat = 1, up = new THREE.Vector3(0, 1, 0), closed = false } = o, c = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)), closed), P = [], N = [], I = [], U = [], t = new THREE.Vector3(), s = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { const q = i / seg, r = typeof rad === 'function' ? rad(q) : rad; c.getPoint(q, p); c.getTangent(q, t); const u = typeof up === 'function' ? up(p, q) : up; s.crossVectors(t, u).normalize(); n.crossVectors(s, t).normalize(); for (let j = 0; j < ring; j++) { const a = j / ring * 6.28319, x = Math.cos(a), y = Math.sin(a); P.push(p.x + s.x * x * r + n.x * y * r * flat, p.y + s.y * x * r + n.y * y * r * flat, p.z + s.z * x * r + n.z * y * r * flat); const nx = s.x * x * flat + n.x * y, ny = s.y * x * flat + n.y * y, nz = s.z * x * flat + n.z * y, l = hy3(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l); U.push(j / ring, q); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < ring; j++) { const a = i * ring + j, b = i * ring + (j + 1) % ring; I.push(a, b, a + ring, b, b + ring, a + ring); }
  face(P, N, I); return { P: Float32Array.from(P), N: Float32Array.from(N), A: new Float32Array(P.length / 3).fill(1), I, U, n: P.length / 3 };
}
export function join(list) { let n = 0; for (const m of list) n += m.n; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), A = new Float32Array(n), I = [], T = new Float32Array(n), Q = new Float32Array(n), W = new Float32Array(n); let o = 0; list.forEach((m, k) => { P.set(m.P, o * 3); N.set(m.N, o * 3); A.set(m.A, o); T.fill(m.tag ?? k, o, o + m.n); if (m.U) for (let i = 0; i < m.n; i++) { Q[o + i] = m.U[i * 2 + 1]; W[o + i] = Math.cos(m.U[i * 2] * 6.28319) * .5 + .5; } for (const i of m.I) I.push(i + o); o += m.n; }); return { P, N, A, I, T, Q, W, n }; }
