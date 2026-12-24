// Fewer triangles without a visible difference. tidy: triangles that nobody could tell apart are merged when a golfer is made. levels: lighter
// versions for further away. They share the points of the full one, so they cost a list of triangles each.
import { MeshoptSimplifier as M } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'; import { FAR } from './key.js';
const LOOSE = /^(lock|beard|browm)$/; // hair is many small cards with ragged edges: it stays as it is
let up; export const ready = () => up ??= M.supported ? M.ready.then(() => true, () => false) : Promise.resolve(false); // some places do not allow it: the full golfer does the job
// Everything besides its place that a point must keep: which way it faces, its colour, how it follows the bones and how the face moves it.
function kept(p, err) {
  const n = p.P.length / 3, bones = p.SI ? [...new Set(p.SI.filter((b, i) => p.SW[i] > 0))].slice(0, 16) : [], mv = p.morph ? Object.values(p.morph) : [], w = 7 + bones.length + (mv.length ? 3 : 0), A = new Float32Array(n * w), at = new Map(bones.map((b, i) => [b, 7 + i])), k = err * 3.2;
  for (let i = 0; i < n; i++) { const o = i * w; for (let j = 0; j < 3; j++) { A[o + j] = p.N[i * 3 + j]; A[o + 3 + j] = Math.sqrt(p.C[i * 3 + j]); } A[o + 6] = p.X[i]; if (bones.length) for (let j = 0; j < 4; j++) { const s = p.SW[i * 4 + j]; if (s > 0 && at.has(p.SI[i * 4 + j])) A[o + at.get(p.SI[i * 4 + j])] += s; } for (let m = 0; m < mv.length; m++) for (let j = 0; j < 3; j++) A[o + w - 3 + j] += mv[m][i * 3 + j] * (m % 2 ? 1 : .7); }
  return [A, w, [k, k, k, k * 1.4, k * 1.4, k * 1.4, k, ...bones.map(() => .035), ...(mv.length ? [1, 1, 1] : [])]];
}
const fewer = (p, err) => M.simplifyWithAttributes(p.I, p.P, 3, ...kept(p, err), null, 0, err, ['ErrorAbsolute'])[0];
// Only the points still in use, in the order they are met.
function pick(p, I) {
  const n = p.P.length / 3, to = new Int32Array(n).fill(-1), from = [], J = new Uint32Array(I.length); for (let i = 0; i < I.length; i++) { const v = I[i]; if (to[v] < 0) { to[v] = from.length; from.push(v); } J[i] = to[v]; }
  const take = (a, w) => { const o = new a.constructor(from.length * w); for (let i = 0; i < from.length; i++) for (let j = 0; j < w; j++) o[i * w + j] = a[from[i] * w + j]; return o; }, q = { ...p, I: J };
  for (const [k, w] of [['P', 3], ['N', 3], ['C', 3], ['X', 1], ['uv', 2], ['G', 3], ['SI', 4], ['SW', 4]]) if (p[k]) q[k] = take(p[k], w); if (p.morph) q.morph = Object.fromEntries(Object.entries(p.morph).map(([k, v]) => [k, take(v, 3)])); return q;
}
export const tidy = (parts, err = .0003) => parts.map(p => pick(p, LOOSE.test(p.mat) ? p.I : fewer(p, err)));
export const levels = parts => parts.map(p => LOOSE.test(p.mat) ? null : FAR.map((e, i) => fewer(p, p.morph && !i ? .0005 : e))); // lips and stubble need more points than the shape of a face does
