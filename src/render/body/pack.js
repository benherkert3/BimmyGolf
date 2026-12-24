// A finished golfer as one small block of bytes, for keeping on the device or sending ready-made. Points are kept to less than a
// tenth of a millimetre (steps of at most 16383 either way, so that a step between two of them always fits in two bytes). Similar numbers are put side by side, so the squeezing that follows works well.
const FLOATS = { P: 3, N: 3, C: 3, X: 1, uv: 2, G: 3 }, NAMES = ['mat', 'at', 'tag', 'o', 'hand'];
// steps: how finely each kind is kept. C is kept as square roots, because dark hair needs fine steps near zero.
const STEPS = { P: 16383, N: 511, C: 1023, X: 4095, uv: 8191, G: 511, morph: 2047 };
const zig = v => v << 1 ^ v >> 31, zag = v => v >>> 1 ^ -(v & 1);
class Out { constructor() { this.b = new Uint8Array(1 << 20); this.n = 0; } need(k) { if (this.n + k > this.b.length) { const q = new Uint8Array(Math.max(this.b.length * 2, this.n + k)); q.set(this.b.subarray(0, this.n)); this.b = q; } } u8(a) { this.need(a.length); this.b.set(a, this.n); this.n += a.length; } }
// Whole numbers, each stored as the step from the one before it (w numbers back), low bytes first and then high bytes.
function ints(out, a, w) { const n = a.length, lo = new Uint8Array(n), hi = new Uint8Array(n); for (let c = 0, k = 0; c < w; c++) for (let i = c, p = 0; i < n; i += w, k++) { const z = zig(a[i] - p); p = a[i]; lo[k] = z & 255; hi[k] = z >> 8; } out.u8(lo); out.u8(hi); }
function unints(b, at, n, w) { const a = new Int32Array(n); for (let c = 0, k = 0; c < w; c++) for (let i = c, p = 0; i < n; i += w, k++) a[i] = p += zag(b[at + k] | b[at + n + k] << 8); return a; }
export function pack(parts) {
  const out = new Out(), head = [], put = (v, w, k) => { let m = 1e-9; for (let i = 0; i < v.length; i++) { const a = Math.abs(v[i]); if (a > m) m = a; } const q = new Int32Array(v.length), s = STEPS[k], r = k === 'C'; for (let i = 0; i < v.length; i++) q[i] = Math.round((r ? Math.sqrt(Math.max(0, v[i]) / m) : v[i] / m) * s); ints(out, q, w); return [v.length, m]; };
  for (const p of parts) {
    const h = { i: p.I.length }; for (const k of NAMES) if (p[k] !== undefined) h[k] = p[k]; for (const k in FLOATS) if (p[k]) h[k] = put(p[k], FLOATS[k], k); if (p.morph) { h.morph = {}; for (const k in p.morph) h.morph[k] = put(p.morph[k], 3, 'morph'); }
    if (p.SI) { h.s = p.SI.length; out.u8(p.SI); const w = new Uint8Array(p.SW.length); for (let i = 0; i < w.length; i++) w[i] = Math.round(p.SW[i] * 255); out.u8(w); }
    const I = p.I, d = [new Uint8Array(I.length), new Uint8Array(I.length), new Uint8Array(I.length)]; for (let i = 0, q = 0; i < I.length; i++) { const z = zig(I[i] - q); q = I[i]; for (let k = 0; k < 3; k++) d[k][i] = z >> k * 8 & 255; } for (const x of d) out.u8(x); head.push(h);
  }
  const t = new TextEncoder().encode(JSON.stringify(head)), all = new Uint8Array(4 + t.length + out.n); new DataView(all.buffer).setUint32(0, t.length); all.set(t, 4); all.set(out.b.subarray(0, out.n), 4 + t.length); return all;
}
export function unpack(b) {
  const n = new DataView(b.buffer, b.byteOffset).getUint32(0), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); let at = 4 + n; const get = ([l, m], w, k) => { const q = unints(b, at, l, w), v = new Float32Array(l), s = m / STEPS[k]; at += l * 2; if (k === 'C') for (let i = 0; i < l; i++) { const r = q[i] / STEPS.C; v[i] = r * r * m; } else for (let i = 0; i < l; i++) v[i] = q[i] * s; return v; };
  const parts = head.map(h => {
    const p = {}; for (const k of NAMES) if (h[k] !== undefined) p[k] = h[k]; for (const k in FLOATS) if (h[k]) p[k] = get(h[k], FLOATS[k], k); if (p.N) for (let i = 0; i < p.N.length; i += 3) { const l = Math.sqrt(p.N[i] ** 2 + p.N[i + 1] ** 2 + p.N[i + 2] ** 2) || 1; p.N[i] /= l; p.N[i + 1] /= l; p.N[i + 2] /= l; } if (h.morph) { p.morph = {}; for (const k in h.morph) p.morph[k] = get(h.morph[k], 3, 'morph'); }
    if (h.s) { p.SI = b.slice(at, at + h.s); at += h.s; p.SW = new Float32Array(h.s); for (let i = 0; i < h.s; i += 4) { const t = b[at + i] + b[at + i + 1] + b[at + i + 2] + b[at + i + 3] || 1; for (let j = 0; j < 4; j++) p.SW[i + j] = b[at + i + j] / t; } at += h.s; }
    const I = p.I = new Uint32Array(h.i); for (let i = 0, q = 0; i < h.i; i++) I[i] = q += zag(b[at + i] | b[at + h.i + i] << 8 | b[at + 2 * h.i + i] << 16); at += h.i * 3; return p;
  }); if (at !== b.length) throw new Error('A stored golfer is damaged'); return parts;
}
const through = async (b, s) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer());
export const squeeze = b => through(b, new CompressionStream('gzip')), unsqueeze = b => through(b, new DecompressionStream('gzip'));
