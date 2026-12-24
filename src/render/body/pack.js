// A finished golfer as one small block of bytes, for keeping on the device or sending ready-made. Points are kept to less than a
// tenth of a millimetre (steps of at most 16383 either way, so that a step between two of them always fits in two bytes). Similar numbers are put side by side, so the squeezing that follows works well.
const FLOATS = { P: 3, N: 3, C: 3, X: 1, uv: 2, G: 3 }, NAMES = ['mat', 'at', 'tag', 'o', 'hand'];
// steps: how finely each kind is kept. C is kept as square roots, because dark hair needs fine steps near zero.
const STEPS = { P: 8191, N: 511, C: 511, X: 4095, uv: 4095, G: 255, morph: 1023 };
// Directions are kept as two numbers instead of three: a ball unfolded onto a square.
const fold = v => { const n = v.length / 3, o = new Float32Array(n * 2); for (let i = 0; i < n; i++) { let x = v[i * 3], y = v[i * 3 + 1], z = v[i * 3 + 2]; const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= l; y /= l; if (z < 0) { const a = (1 - Math.abs(y)) * (x < 0 ? -1 : 1), b = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = a; y = b; } o[i * 2] = x; o[i * 2 + 1] = y; } return o; };
const unfold = o => { const n = o.length / 2, v = new Float32Array(n * 3); for (let i = 0; i < n; i++) { let x = o[i * 2], y = o[i * 2 + 1]; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = (1 - Math.abs(y)) * (x < 0 ? -1 : 1), b = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = a; y = b; } const l = Math.sqrt(x * x + y * y + z * z) || 1; v[i * 3] = x / l; v[i * 3 + 1] = y / l; v[i * 3 + 2] = z / l; } return v; }, TURN = { N: 1, G: 1 };
const zig = v => v << 1 ^ v >> 31, zag = v => v >>> 1 ^ -(v & 1);
class Out { constructor() { this.b = new Uint8Array(1 << 20); this.n = 0; } need(k) { if (this.n + k > this.b.length) { const q = new Uint8Array(Math.max(this.b.length * 2, this.n + k)); q.set(this.b.subarray(0, this.n)); this.b = q; } } u8(a) { this.need(a.length); this.b.set(a, this.n); this.n += a.length; } }
// Each point is guessed from the ones already known around it, and only the difference is kept. guide() says which: the first triangle a point
// appears in has two others (a, b), and the triangle on the far side of that edge has a third (c), so the point is probably near a + b - c.
function guide(I, n) {
  const A = new Int32Array(n).fill(-1), B = new Int32Array(n).fill(-1), C = new Int32Array(n).fill(-1), E = new Map(), key = (a, b) => a < b ? a * n + b : b * n + a; let top = 0;
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const v = I[t + k], a = I[t + (k + 1) % 3], b = I[t + (k + 2) % 3]; if (v >= top) { top = v + 1; const x = a < v, y = b < v; if (x && y) { A[v] = a; B[v] = b; C[v] = E.get(key(a, b)) ?? -1; } else A[v] = x ? a : y ? b : v - 1; } E.set(key(a, b), v); }
  for (let v = top; v < n; v++) A[v] = v - 1; return { A, B, C };
}
const near = (q, i, w, c, g, s, flat) => { const a = g.A[i]; if (a < 0) return 0; const b = g.B[i], x = q[a * w + c]; if (b < 0) return x; const y = q[b * w + c], d = g.C[i]; if (d < 0 || flat) return x + y >> 1; const v = x + y - q[d * w + c]; return v > s ? s : v < -s ? -s : v; };
// Whole numbers w at a time, low bytes first and then high bytes.
function ints(out, a, w, g, s, flat) { const n = a.length, m = n / w, lo = new Uint8Array(n), hi = new Uint8Array(n); for (let c = 0, k = 0; c < w; c++) for (let i = 0; i < m; i++, k++) { const z = zig(a[i * w + c] - near(a, i, w, c, g, s, flat)); lo[k] = z & 255; hi[k] = z >> 8; } out.u8(lo); out.u8(hi); }
function unints(b, at, n, w, g, s, flat) { const a = new Int32Array(n), m = n / w; for (let c = 0, k = 0; c < w; c++) for (let i = 0; i < m; i++, k++) a[i * w + c] = near(a, i, w, c, g, s, flat) + zag(b[at + k] | b[at + n + k] << 8); return a; }
// Bytes the same way, going round at 256.
const bytes = (a, g, back) => { const n = a.length, m = n / 4, o = new Uint8Array(n); for (let c = 0, k = 0; c < 4; c++) for (let i = 0; i < m; i++, k++) { const p = g.A[i] < 0 ? 0 : (back ? o : a)[g.A[i] * 4 + c]; if (back) o[i * 4 + c] = a[k] + p; else o[k] = a[i * 4 + c] - p; } return o; };
export function pack(parts) {
  const out = new Out(), head = [], put = (v, w, k, g) => { let m = 1e-9; for (let i = 0; i < v.length; i++) { const a = Math.abs(v[i]); if (a > m) m = a; } const q = new Int32Array(v.length), s = STEPS[k], r = k === 'C'; for (let i = 0; i < v.length; i++) q[i] = Math.round((r ? Math.sqrt(Math.max(0, v[i]) / m) : v[i] / m) * s); ints(out, q, w, g, s, k !== 'P'); return [v.length, m]; };
  for (const p of parts) {
    // Triangles: how far below the newest point each corner is, which is nothing at all for a new one.
    const I = p.I, h = { i: I.length, n: p.P.length / 3 }, d = [new Uint8Array(I.length), new Uint8Array(I.length), new Uint8Array(I.length)], g = guide(I, h.n); for (let i = 0, top = 0; i < I.length; i++) { const z = zig(top - I[i]); if (I[i] >= top) top = I[i] + 1; for (let k = 0; k < 3; k++) d[k][i] = z >> k * 8 & 255; } for (const x of d) out.u8(x); head.push(h);
    for (const k of NAMES) if (p[k] !== undefined) h[k] = p[k]; for (const k in FLOATS) if (p[k]) h[k] = TURN[k] ? put(fold(p[k]), 2, k, g) : put(p[k], FLOATS[k], k, g); if (p.morph) { h.morph = {}; for (const k in p.morph) h.morph[k] = put(p.morph[k], 3, 'morph', g); }
    if (p.SI) { h.s = p.SI.length; out.u8(bytes(p.SI, g)); const w = new Uint8Array(p.SW.length); for (let i = 0; i < w.length; i++) w[i] = Math.round(p.SW[i] * 255); out.u8(bytes(w, g)); }
  }
  const t = new TextEncoder().encode(JSON.stringify(head)), all = new Uint8Array(4 + t.length + out.n); new DataView(all.buffer).setUint32(0, t.length); all.set(t, 4); all.set(out.b.subarray(0, out.n), 4 + t.length); return all;
}
export function unpack(b) {
  const n = new DataView(b.buffer, b.byteOffset).getUint32(0), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); let at = 4 + n; const get = ([l, m], w, k, g) => { const q = unints(b, at, l, w, g, STEPS[k], k !== 'P'), v = new Float32Array(l), s = m / STEPS[k]; at += l * 2; if (k === 'C') for (let i = 0; i < l; i++) { const r = q[i] / STEPS.C; v[i] = r * r * m; } else for (let i = 0; i < l; i++) v[i] = q[i] * s; return v; };
  const parts = head.map(h => {
    const p = {}, I = p.I = new Uint32Array(h.i); for (let i = 0, top = 0; i < h.i; i++) { I[i] = top - zag(b[at + i] | b[at + h.i + i] << 8 | b[at + 2 * h.i + i] << 16); if (I[i] >= top) top = I[i] + 1; } at += h.i * 3; const g = guide(I, h.n);
    for (const k of NAMES) if (h[k] !== undefined) p[k] = h[k]; for (const k in FLOATS) if (h[k]) p[k] = TURN[k] ? unfold(get(h[k], 2, k, g)) : get(h[k], FLOATS[k], k, g); if (h.morph) { p.morph = {}; for (const k in h.morph) p.morph[k] = get(h.morph[k], 3, 'morph', g); }
    if (h.s) { p.SI = bytes(b.subarray(at, at + h.s), g, true); at += h.s; const W = bytes(b.subarray(at, at + h.s), g, true); p.SW = new Float32Array(h.s); for (let i = 0; i < h.s; i += 4) { const t = W[i] + W[i + 1] + W[i + 2] + W[i + 3] || 1; for (let j = 0; j < 4; j++) p.SW[i + j] = W[i + j] / t; } at += h.s; }
    return p;
  }); if (at !== b.length) throw new Error('A stored golfer is damaged'); return parts;
}
const through = async (b, s) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer());
export const squeeze = b => through(b, new CompressionStream('gzip')), unsqueeze = b => through(b, new DecompressionStream('gzip'));
