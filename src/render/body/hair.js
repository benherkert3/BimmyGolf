// Longer hair built the way film artists do it: a scalp, then many thin ribbons gathered into locks that lift off the
// parting, fall round the head, wave together and flick out at the ends. Also short beards, grown as layers of fur.
import { step, mix, cl, cap, ell, noise } from './sdf.js';
import { rng } from '../../core/rng.js';
const C = [-.010, .150], R = [.0995, .0895, .0815], EQ = .147, D = Math.PI / 180, abs = Math.abs;
const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const table = (t, x) => { for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const q = cl((x - t[i - 1][0]) / (t[i][0] - t[i - 1][0])); return mix(t[i - 1][1], t[i][1], q * q * (3 - 2 * q)); } return t.at(-1)[1]; };
// Where hair stops growing, as a distance from the top of the head for each compass angle from the face.
const EDGE = [[0, .0850], [28, .0880], [44, .098], [58, .121], [70, .166], [80, .172], [88, .146], [102, .150], [116, .222], [150, .246], [180, .250]];
const dir = (th, m) => { const b = m / (EQ / (Math.PI / 2)); return [Math.sin(b) * Math.cos(th), Math.cos(b), Math.sin(b) * Math.sin(th)]; };
// Point on the head: d is a direction above the ears; below them the surface runs down toward the neck.
const onDome = (d, o) => { const n = nrm([d[0] / R[0], d[1] / R[1], d[2] / R[2]]); return [[C[0] + d[0] * R[0] + n[0] * o, C[1] + d[1] * R[1] + n[1] * o, d[2] * R[2] + n[2] * o], n]; };
const below = (th, drop, o) => { const y = C[1] - drop, k = 1 - .07 * step(.12, .07, y) - .16 * step(.075, .015, y) * step(80 * D, 140 * D, abs(th)), c = Math.cos(th), s = Math.sin(th), n = nrm([c / R[0], 0, s / R[2]]); return [[C[0] + c * R[0] * k + n[0] * o, y, s * R[2] * k + n[2] * o], n]; };
const slerp = (a, b, t) => { const c = cl(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1), w = Math.acos(c); if (w < 1e-4) return a; const p = Math.sin((1 - t) * w) / Math.sin(w), q = Math.sin(t * w) / Math.sin(w); return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q]; };
export function flowHair(kind, fine, hat) {
  const r = rng('flow' + kind), long = kind === 'long', P = [], N = [], A = [], K = [], U = [], X = [], G = [], I = [], seg = Math.round((fine ? 17 : 10) * (long ? 1.35 : 1)), per = fine ? 8 : 5, extra = long ? .108 : 0; let id = 0;
  // One lock. o: root direction, angle it falls at, where it ends, lift off the scalp, flick at the tip.
  const lock = o => {
    const s = o.s, d1 = dir(o.th * s, EQ), ph = o.ph ?? r() * 6.28, wl = o.wl ?? r.range(.058, .076), n = o.n ?? per, W = o.w ?? .0125, spread = o.spread ?? .0125, tone = 1 + r.range(-.11, .13) + (r() < .16 ? .20 : 0);
    for (let j = 0; j < n; j++) {
      const u = n > 1 ? j / (n - 1) * 2 - 1 : 0, jr = r.range(-1, 1), root = nrm(add(add(o.d, [o.along || 1, 0, 0], u * spread * 7), [0, 0, 1], jr * .03 * s)), dn = nrm(add(d1, cross([0, 1, 0], d1), -s * u * spread * 4.5)), th1 = Math.atan2(dn[2], dn[0]), a = Math.acos(cl(root[0] * dn[0] + root[1] * dn[1] + root[2] * dn[2], -1, 1)) * .0915, drop = Math.max(.004, C[1] - o.end + r.range(-.010, .012)), L = a + drop, pts = [], ns = [], depth = r.range(-.0022, .0026) + (1 - u * u) * .0024, wob = r.range(-.5, .5), wide = W * r.range(.72, 1.18), fl = o.flip * r.range(.6, 1.35), my = id++ % 97;
      for (let i = 0; i <= seg; i++) {
        const t = i / seg, q = t * L, e = cl((t - .66) / .34), rise = Math.sin(Math.min(1, q / (o.peak ?? .085)) * Math.PI * .5) * step(o.fall ?? .19, .04, q) * o.lift; let off = .0022 + o.lay * step(0, .035, q) + rise + depth * step(0, .03, q) + fl * e * e, p, nn;
        if (hat && q < a + .012) off = Math.min(off, .0035 + depth * .3); const back = (o.sweep ?? .30) * s * step(0, 1, (q - a * .75) / (drop + a * .25)); if (q <= a) { const m = slerp(root, dn, Math.pow(q / a, .94)), c = Math.cos(back), z = Math.sin(back); [p, nn] = onDome([m[0] * c - m[2] * z, m[1], m[2] * c + m[0] * z], off); } else [p, nn] = below(th1 + back, q - a - fl * .55 * e * e, off);
        pts.push(p); ns.push(nn);
      }
      for (let k = 0; k < 3; k++) for (let i = 1; i < seg; i++) for (let c = 0; c < 3; c++) pts[i][c] = pts[i][c] * .5 + (pts[i - 1][c] + pts[i + 1][c]) * .25;
      const base = P.length / 3, mid = pts.map((p, i) => { const T = nrm(add(pts[Math.min(seg, i + 1)], pts[Math.max(0, i - 1)], -1)), S = nrm(cross(T, ns[i])), t = i / seg, amp = (o.wave ?? .0082) * Math.pow(t, .8) * step(0, .3, t), g = t * L / wl * 6.28 + ph + wob * .5; return { p: add(add(p, S, Math.sin(g) * amp + u * spread * -.42 * step(.45, 1, t)), ns[i], Math.cos(g) * amp * .62), T, S, t }; });
      mid.forEach(({ p, S, t }, i) => {
        const T = nrm(add(mid[Math.min(seg, i + 1)].p, mid[Math.max(0, i - 1)].p, -1)), side = nrm(cross(T, ns[i])), tw = wob * .7, across = nrm(add(side.map(v => v * Math.cos(tw)), ns[i], Math.sin(tw))), w = wide * (.62 + .38 * step(0, .2, t)) * (1 - .62 * step(.60, 1, t)), sh = tone * (o.dark ?? 1) * mix(.50, 1, step(.0, .26, t)) * (1 + .22 * step(.35, 1, t)) * (1 - .16 * abs(u)) * (1 + depth * 38);
        for (const [c, lift] of [[-1, 0], [0, .0016], [1, 0]]) { const v = add(add(p, across, c * w * .5), ns[i], lift * (1 - t * .5)), nv = nrm(add(add(ns[i], side, c * .42 + u * .62), T, 0)); P.push(...v); N.push(...nv); A.push(1); K.push(sh * (1 + .05 * t), sh, sh * (1 - .06 * t)); U.push((c + 1) / 2, t); X.push(my + .5); G.push(...T); }
        if (i < seg) for (let c = 0; c < 2; c++) { const a = base + i * 3 + c; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
      });
    }
  };
  // Scalp
  { const base = P.length / 3, nt = 110, nm = 14; for (let i = 0; i <= nt; i++) { const th = (i / nt * 2 - 1) * Math.PI, M = table(EDGE, abs(th) / D); for (let j = 0; j <= nm; j++) { const m = M * j / nm, [p, n] = m <= EQ ? onDome(dir(th, Math.max(m, .0004)), .0030 - .0016 * step(.9, 1, j / nm)) : below(th, m - EQ, .0030 - .0016 * step(.9, 1, j / nm)); P.push(...p); N.push(...n); A.push(1); K.push(.50, .50, .50); U.push(.5 + .3 * Math.sin(i * 2.4), .3 + .7 * step(.74, 1, j / nm)); X.push(98.5 + i % 9); G.push(...nrm(add([0, -1, 0], n, n[1]))); if (i < nt && j < nm) { const a = base + i * (nm + 1) + j; I.push(a, a + 1, a + nm + 1, a + 1, a + nm + 2, a + nm + 1); } } } }
  const sag = (b, z) => nrm([Math.sin(b), Math.cos(b), z]);
  for (const s of [1, -1]) {
    // Underneath: nape and behind the ears, curling
    for (let i = 0; i < 9; i++) { const k = i / 8, th = mix(98, 178, k) + r.range(-3, 3); lock({ s, d: dir((th - 6) * D * s, r.range(.098, .122)), th: th * D, end: mix(.046, .020, k) - extra + r.range(-.008, .008), lay: .0045, lift: .004, flip: r.range(.010, .020), wave: .0098, wl: .052, dark: .74, spread: .011, sweep: .05 }); }
    // Lower layer from just beside the parting
    for (let i = 0; i < 12; i++) { const k = i / 11; lock({ s, d: sag(mix(.70, -1.02, k), s * .30), th: mix(70, 176, Math.pow(k, .9)) * D, end: mix(.078, .046, k) - extra + r.range(-.010, .008), lay: .0082, lift: mix(.012, .009, k), flip: r.range(.014, .025), dark: .90, sweep: mix(.26, .04, k) }); }
    // Top layer, rolling over from the parting; shorter, so the cut looks layered
    for (let i = 0; i < 13; i++) { const k = i / 12; lock({ s, d: sag(mix(.86, -1.00, k), s * .035), th: mix(64, 174, Math.pow(k, .92)) * D, end: mix(.096, .078, k) - extra * .9 + r.range(-.012, .010), lay: .0125, lift: mix(.021, .010, k), flip: r.range(.016, .030), sweep: mix(.34, .04, k) }); }
    if (!hat) { // Front: lifts off the hairline, arches over the temple, then sweeps back past the ear
      for (let i = 0; i < 6; i++) { const k = i / 5, th = mix(3, 47, k); lock({ s, d: dir(th * D * s, table(EDGE, th) - .003), along: -.5, th: mix(43, 68, k) * D, end: mix(.074, .098, k) - extra * .8 + r.range(-.008, .006), lay: mix(.0160, .0100, k), lift: mix(.026, .015, k), peak: .040, fall: .15, flip: r.range(.018, .030), sweep: mix(.72, .42, k) + r.range(-.08, .08), spread: .0095, wave: .0088 }); }
      for (let i = 0; i < 4; i++) { const k = i / 3; lock({ s, d: dir(mix(8, 34, k) * D * s, table(EDGE, mix(8, 34, k)) - .002), along: -.5, th: mix(37, 52, k) * D, end: mix(.092, .070, k) - extra * .8 + r.range(-.006, .006), lay: .0150, lift: mix(.025, .018, k), peak: .036, fall: .13, flip: r.range(.010, .020), sweep: mix(.30, .42, k), n: Math.ceil(per * .6), w: .0085, spread: .0060, wave: .0105, wl: .064 }); }
      for (let i = 0; i < 15; i++) { const k = r(); lock({ s, d: sag(mix(.95, -1, k), s * .04), th: mix(52, 172, k) * D, end: r.range(.05, .11) - extra * .8, lay: r.range(.015, .020), lift: mix(.026, .012, k), flip: r.range(.018, .044), n: 1, w: r.range(.0008, .0017), wave: r.range(.003, .007), sweep: r.range(.05, .5) }); }
    }
  }
  // Nothing above the brim of a bucket hat, where it would only poke through.
  const J = hat === 'bucket' ? [] : I; if (J !== I) for (let i = 0; i < I.length; i += 3) if (Math.min(P[I[i] * 3 + 1], P[I[i + 1] * 3 + 1], P[I[i + 2] * 3 + 1]) < .165) J.push(I[i], I[i + 1], I[i + 2]);
  return { P: Float32Array.from(P), N: Float32Array.from(N), A: Float32Array.from(A), I: J, n: P.length / 3, uv: U, K, X, G: Float32Array.from(G) };
}
// How thickly a beard grows at a point on the face, 0 to 1. l: distance to the lips.
export function beardAt(kind, x, y, z, l) {
  if (kind === 'none' || !kind) return 0; const a = abs(z), jaw = step(.070, .044, y - Math.max(0, .062 - x) * .62) * step(-.040, -.014, x) * (y < .022 ? step(-.012, .030, x) : 1) * step(-.026, -.010, y) * step(.0790, .0745, a), low = step(.070, .026, y - Math.max(0, .055 - x) * .25);
  const lip = step(.0050, -.0008, cap(x, y, a, .0965, .0672, .0045, .0855, .0592, .0290, .0040, .0016)) * (1 - .55 * Math.exp(-((z / .0032) ** 2))), corner = step(.0055, -.0010, cap(x, y, a, .0835, .0570, .0300, .0800, .0250, .0230, .0040, .0060)), soul = step(.004, -.001, cap(x, y, a, .088, .0400, 0, .086, .030, 0, .0034, .0060)), chin = step(.005, -.003, ell(x, y, a, .080, .0180, 0, .030, .0160, .0250)), gap = 1 - .55 * Math.exp(-(((a - .0150) / .0060) ** 2 + ((y - .0400) / .0080) ** 2));
  const patch = .86 + .14 * noise(x * 70, y * 70, z * 70), g = Math.max(chin, corner, soul * .8);
  const v = { stubble: Math.max(jaw * .62, lip * .5) * gap, tache: lip, tachestubble: Math.max(lip, jaw * .45), goatee: Math.max(g, lip * .9), goateestubble: Math.max(g, lip * .8, jaw * .42), short: Math.max(jaw * mix(.20, 1, low), lip * .62, corner * .66, chin * .95) * gap, full: Math.max(jaw * mix(.86, 1, low), lip, corner, chin) * mix(gap, 1, .5) }[kind] ?? 0;
  return cl(v * patch) * step(.0008, .0042, l);
}
// Beard hairs: short, soft strands that follow the jaw, planted more thickly where the beard is fuller.
export function beardHair(H, kind, lips, fine) {
  const len = { short: .0066, full: .0150, tache: .0078, tachestubble: .0072, goatee: .0084, goateestubble: .0076 }[kind]; if (!len) return null; const r = rng('beard' + kind), sparse = /stubble/.test(kind) ? kind.replace('stubble', '') : kind, W = new Float32Array(H.n), tris = []; let sum = 0;
  for (let i = 0; i < H.n; i++) { const x = H.P[i * 3], y = H.P[i * 3 + 1], z = H.P[i * 3 + 2]; W[i] = x > -.05 && y < .13 ? beardAt(sparse, x, y, z, lips(x, y, z)) : 0; }
  for (let t = 0; t < H.I.length; t += 3) { const v = [H.I[t], H.I[t + 1], H.I[t + 2]], w = (W[v[0]] + W[v[1]] + W[v[2]]) / 3; if (w < .05) continue; const g = i => [H.P[i * 3], H.P[i * 3 + 1], H.P[i * 3 + 2]], a = g(v[0]), c = cross(add(g(v[1]), a, -1), add(g(v[2]), a, -1)); sum += Math.hypot(...c) * w; tris.push([sum, v]); }
  if (!tris.length) return null; const P = [], N = [], K = [], U = [], X = [], G = [], I = [], n = Math.min(fine ? 5200 : 1900, sum * (fine ? 230000 : 84000) | 0), S = 3;
  for (let k = 0; k < n; k++) {
    const q = (k + r()) / n * sum; let lo = 0, hi = tris.length - 1; while (lo < hi) { const m = lo + hi >> 1; tris[m][0] < q ? lo = m + 1 : hi = m; } const v = tris[lo][1]; let a = r(), b = r(); if (a + b > 1) { a = 1 - a; b = 1 - b; } const c = 1 - a - b, at = A => [0, 1, 2].map(j => A[v[0] * 3 + j] * a + A[v[1] * 3 + j] * b + A[v[2] * 3 + j] * c), p = at(H.P), nr = nrm(at(H.N)), w = W[v[0]] * a + W[v[1]] * b + W[v[2]] * c, sg = Math.sign(p[2]) || 1, lip = step(.0600, .0640, p[1]) * step(.070, .080, p[0]);
    let d = [mix(-.05, -.10, lip) + r.range(-.22, .22), -1 + lip * .35, sg * (lip * 1.0 - .16 * (1 - lip)) + r.range(-.24, .24)]; if (nr[1] < -.6) d[0] += .5; d = nrm(add(d, nr, -(d[0] * nr[0] + d[1] * nr[1] + d[2] * nr[2]))); const L = len * mix(.55, 1.08, w) * r.range(.72, 1.18) * (1 - lip * .22), wd = r.range(.0009, .0016) * (fine ? 1 : 1.5), side = nrm(cross(d, nr)), base = P.length / 3, tone = r.range(.96, 1.12) + (r() < .14 ? .10 : 0), curl = r.range(-.35, .35);
    for (let e = 0; e <= S; e++) { const t = e / S, o = add(add(add(p, d, L * t), nr, .0003 + L * (.10 * t + .11 * Math.sin(t * 2.4))), side, curl * L * t * t); for (const f of [-1, 1]) { P.push(...add(o, side, f * wd * .5 * (1 - t * .72))); N.push(...nr); K.push(tone * (1 + .08 * t), tone * (1 + .05 * t), tone); U.push(f * .5 + .5, t * .80); X.push(k % 97 + .5); G.push(...d); } if (e < S) { const b0 = base + e * 2; I.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2); } }
  }
  return { P: Float32Array.from(P), N: Float32Array.from(N), A: new Float32Array(P.length / 3).fill(1), I, n: P.length / 3, uv: U, K, X, G: Float32Array.from(G), strand: 2 * (S + 1) }; // each hair moves with its root
}
// Eyebrows: short hairs along the brow, standing up at the inner end and lying flat toward the tail. at(z, y) is the skin.
export function browHair(at, F, s) {
  const r = rng('brow' + s), P = [], N = [], K = [], U = [], X = [], G = [], I = [], th = mix(.0032, .0060, F.brow), n = 92, line = q => [mix(.0125, .0545, q), .1380 + .0046 * Math.sin(Math.min(1, q * 1.35) * 2.1) - .0050 * step(.55, 1, q)];
  for (let i = 0; i < n; i++) { const q = cl(i / (n - 1) + r.range(-.02, .02)), [z0, y0] = line(q), v = r.range(-1, 1), hgt = th * Math.pow(Math.sin(Math.PI * (.10 + q * .84)), .5) * (1 - q * .30), y = y0 + v * hgt * .62, a = mix(1.15, -.06, step(0, .42, q)) - v * .34 + r.range(-.16, .16), len = r.range(.0062, .0098) * (1 - q * .22), w = r.range(.0015, .0024), base = P.length / 3; const nr = nrm([1, .12, z0 * 11 * s]), t0 = r.range(.75, 1.15);
    for (let k = 0; k <= 4; k++) { const t = k / 4, zz = z0 + Math.cos(a - t * .35) * len * t, yy = y + Math.sin(a - t * .35) * len * t, x = at(zz, yy) + .0007 + .0010 * Math.sin(t * 2.6), T = [0, Math.sin(a), Math.cos(a) * s], S = cross(T, nr); for (const c of [-1, 1]) { P.push(...add([x, yy, zz * s], S, c * w * .5 * (1 - t * .7))); N.push(...nr); K.push(t0, t0, t0); U.push(c * .5 + .5, t * .82); X.push(i + .5); G.push(...T); } if (k < 4) { const b = base + k * 2; I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } }
  return { P: Float32Array.from(P), N: Float32Array.from(N), A: new Float32Array(P.length / 3).fill(1), I, n: P.length / 3, uv: U, K, X, G: Float32Array.from(G) };
}
// A clipped head: thousands of very short hairs standing off the scalp, with an optional little spike at the front.
export function clipped(H, spike, fine) {
  const r = rng('clip'), tris = [], P = [], N = [], K = [], U = [], X = [], G = [], I = [], n = fine ? 9000 : 2600, S = 2, at = i => [H.P[i * 3], H.P[i * 3 + 1], H.P[i * 3 + 2]]; let sum = 0;
  const front = p => spike ? step(.022, .066, p[0]) * step(.052, .030, abs(p[2])) * step(.165, .190, p[1]) : 0;
  for (let t = 0; t < H.I.length; t += 3) { const v = [H.I[t], H.I[t + 1], H.I[t + 2]], a = at(v[0]), c = cross(add(at(v[1]), a, -1), add(at(v[2]), a, -1)); if (H.N[v[0] * 3] * (a[0] - C[0]) + H.N[v[0] * 3 + 1] * (a[1] - C[1]) + H.N[v[0] * 3 + 2] * a[2] < 0) continue; sum += Math.hypot(...c) * (1 + front(a) * 2.2); tris.push([sum, v]); }
  for (let k = 0; k < n; k++) {
    const q = (k + r()) / n * sum; let lo = 0, hi = tris.length - 1; while (lo < hi) { const m = lo + hi >> 1; tris[m][0] < q ? lo = m + 1 : hi = m; } const v = tris[lo][1]; let a = r(), b = r(); if (a + b > 1) { a = 1 - a; b = 1 - b; } const p = add(add(add([0, 0, 0], at(v[0]), a), at(v[1]), b), at(v[2]), 1 - a - b), nr = nrm(add(p, [C[0], C[1], 0], -1)), w = front(p);
    // The spike leans up and a touch forward, and its hairs gather toward the middle.
    const d = nrm(add(add([nr[0] + r.range(-.45, .45), nr[1] + r.range(-.45, .45), nr[2] + r.range(-.45, .45)], [.35, -.30, 0], 1 - w), [.10, 1.5, -p[2] * 9], w)), L = (.0042 + w * .0170 * (1 - Math.min(1, abs(p[2]) / .06) * .5)) * r.range(.75, 1.2), wd = (.0011 + w * .0010) * r.range(.8, 1.3) * (fine ? 1 : 1.6), side = nrm(cross(d, [r.range(-1, 1), .2, r.range(-1, 1)])), base = P.length / 3, tone = r.range(.86, 1.16) + w * .06;
    for (let e = 0; e <= S; e++) { const t = e / S, o = add(add(p, d, L * t - .0006), [1, 0, 0], w * L * .22 * t * t); for (const f of [-1, 1]) { P.push(...add(o, side, f * wd * .5 * (1 - t * .75))); N.push(...nrm(add(nr, d, .25))); const s = tone * mix(.72, 1.08, t); K.push(s, s, s * .98); U.push(f * .5 + .5, t * .8); X.push(k % 97 + .5); G.push(...d); } if (e < S) { const b0 = base + e * 2; I.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2); } }
  }
  return { P: Float32Array.from(P), N: Float32Array.from(N), A: new Float32Array(P.length / 3).fill(1), I, n: P.length / 3, uv: U, K, X, G: Float32Array.from(G) };
}
// Strands laid over sculpted locks, so shorter styles have the same hair texture.
export function strands(locks, fine) {
  const r = rng('over'), P = [], N = [], K = [], U = [], X = [], G = [], I = [], seg = fine ? 10 : 6, n = fine ? 9 : 5; let id = 0;
  for (const L of locks) {
    const pt = q => { const f = q * (L.path.length - 1), i = Math.min(L.path.length - 2, f | 0), t = f - i, a = L.path[Math.max(0, i - 1)], b = L.path[i], c = L.path[i + 1], d = L.path[Math.min(L.path.length - 1, i + 2)]; return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); }, R = typeof L.rad === 'function' ? L.rad(.4) : L.rad, tone = 1 + r.range(-.10, .12);
    for (let j = 0; j < n; j++) { const f = (j / (n - 1) * 2 - 1) * 1.25 + r.range(-.12, .12), w = R * r.range(.42, .66), a0 = r.range(0, .10), a1 = r.range(.90, 1.08), my = id++ % 97, tn = tone * r.range(.88, 1.14), base = P.length / 3;
      for (let i = 0; i <= seg; i++) { const t = i / seg, q = cl(mix(a0, a1, t)), over = Math.max(0, mix(a0, a1, t) - 1), c = pt(q), T = nrm(add(pt(Math.min(1, q + .03)), pt(Math.max(0, q - .03)), -1)), out = nrm([(c[0] - C[0]) / R0, (c[1] - C[1]) / R1, c[2] / R2]), S = nrm(cross(T, out)), Nn = nrm(cross(S, T)), rr = R * (.62 + .38 * Math.min(1, q * 3.5)) * Math.pow(Math.max(.012, 1 - q), .45), g = f + Math.sin(t * 5 + my) * .10, nn = nrm(add(S.map(v => v * Math.sin(g)), Nn, Math.cos(g))), p = add(add(c, nn, rr * 1.0 + .0009), T, over * .05), across = nrm(cross(T, nn)), ww = w * (.55 + .45 * step(0, .2, t)) * (1 - .55 * step(.6, 1, t)), sh = tn * mix(.66, 1.06, step(0, .3, t)) * (1 - .18 * abs(f)); for (const [e, lift] of [[-1, 0], [0, .0009], [1, 0]]) { P.push(...add(add(p, across, e * ww * .5), nn, lift)); N.push(...nrm(add(nn, across, e * .3))); K.push(sh * (1 + .04 * t), sh, sh * (1 - .05 * t)); U.push((e + 1) / 2, t); X.push(my + .5); G.push(...T); } if (i < seg) for (let e = 0; e < 2; e++) { const b = base + i * 3 + e; I.push(b, b + 1, b + 3, b + 1, b + 4, b + 3); } } }
  }
  return { P: Float32Array.from(P), N: Float32Array.from(N), A: new Float32Array(P.length / 3).fill(1), I, n: P.length / 3, uv: U, K, X, G: Float32Array.from(G) };
}
const [R0, R1, R2] = R.map(v => v * v);
