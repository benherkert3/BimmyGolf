// The golf swing. Body turn, hands and club are keyed at the positions a coach would name (takeaway, arm parallel, top, impact, finish)
// and joined by smooth curves. Hands are placed relative to the chest, so they stay in front of it however far the body turns.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mix = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const BALL = V(-.085, .03, .088), PUTT = V(-.075, .03, .066);
const D2R = Math.PI / 180, ROLL = D2R, UP = V(0, 1, 0);
// phase | chest turn, hip turn, hip shift | hands: forward, up, right of the shoulder line | club angle | left elbow (f,u,r) | right elbow (f,u,r) | roll of the forearms and clubface
const ADDR = [0, 0, 0, .398, -.655, .04, 0, -.51, -.41, -1.4, -.44, -.14, 1.32, 0];
const TOP = [1.52, .72, .03, .349, .242, .281, 210, -.1, -.28, -1.1, -.16, -1.03, -1.31, 111];
const BACK = [
  [0, ...ADDR],
  [.2, .44, .16, .014, .417, -.562, .013, 53, .09, .06, -.42, -.24, .04, .11, 10],
  [.5, 1, .42, .026, .527, -.222, .226, 137, .18, .42, -.23, .74, -.86, -.36, 58],
  [.78, 1.36, .62, .03, .437, .12, .291, 183, 1.4, .71, .82, .55, -.78, -1.05, 101],
  [1, ...TOP]];
const DOWN = [
  [1, ...TOP],
  [.8, 1.26, .34, .006, .308, .218, .331, 196, .88, -.1, -.45, .86, -.64, -.5, 123],
  [.52, .84, -.04, -.03, .52, -.102, .292, 144, .93, .4, .23, .98, -.77, -1.06, 70],
  [.22, .16, -.38, -.056, .451, -.491, .155, 67, -.02, .35, -.47, .31, -.61, -.33, 24],
  [0, -.42, -.68, -.07, .391, -.645, .103, 0, -.43, .77, -.53, -.73, 1.1, -.07, 0],
  [-.16, -.72, -.88, -.084, .41, -.61, .042, -62, -.16, .14, -.11, .12, -.31, -.2, -18],
  [-.42, -1.12, -1.12, -.104, .545, -.286, -.263, -147, .46, -.51, .23, -.78, -1.4, .27, -79],
  [-.72, -1.42, -1.32, -.122, .402, .164, -.35, -205, 1.4, -.4, .27, .77, -.97, .52, -115],
  [-1, -1.7, -1.46, -.13, .236, .247, -.298, -247, .6, -.35, .35, 1.4, -.62, .6, -117]];
// Smooth curve through keys at uneven phases, without overshoot.
function curve(K) {
  K = K.slice().sort((a, b) => a[0] - b[0]); const n = K.length, m = K.map(() => []);
  for (let c = 1; c < K[0].length; c++) { const s = []; for (let i = 0; i < n - 1; i++) s.push((K[i + 1][c] - K[i][c]) / (K[i + 1][0] - K[i][0])); for (let i = 0; i < n; i++) { const a = s[i - 1], b = s[i]; m[i][c] = i === 0 ? b * .6 : i === n - 1 ? a * .35 : a * b <= 0 ? 0 : 2 * a * b / (a + b); } }
  return p => { p = cl(p, K[0][0], K[n - 1][0]); let i = 0; while (i < n - 2 && p > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], t = (p - K[i][0]) / h, t2 = t * t, t3 = t2 * t, o = []; for (let c = 1; c < K[0].length; c++) o.push(K[i][c] * (2 * t3 - 3 * t2 + 1) + m[i][c] * h * (t3 - 2 * t2 + t) + K[i + 1][c] * (3 * t2 - 2 * t3) + m[i + 1][c] * h * (t3 - t2)); return o; };
}
let back = curve(BACK), down = curve(DOWN); export const GRIP = [-.1, .4]; // how far each hand is turned on the handle: left, right
export const tune = { ADDR, BACK, DOWN, redo() { back = curve(BACK); down = curve(DOWN); setups.clear(); } };
const axes = (spine, tw) => { const acr = V(0, 0, 1).addScaledVector(spine, -spine.z).normalize().applyAxisAngle(spine, -tw); return [V().crossVectors(spine, acr).normalize(), acr]; };
const chain = (hipC, spine) => { const pelvis = V().lerpVectors(UP, spine, .5).normalize(), mid = V().lerpVectors(pelvis, spine, .6).normalize(); return V().copy(hipC).addScaledVector(pelvis, .09).addScaledVector(mid, .16).addScaledVector(spine, .20); };
const lean = (tilt, side) => V(Math.sin(tilt), Math.cos(tilt), Math.sin(side)).normalize();
const setups = new Map();
// Where to stand: the golfer takes the posture first, then the feet go wherever that puts the club behind the ball.
function setup(len, put) {
  const id = len.toFixed(3) + put; let s = setups.get(id); if (s) return s;
  const L = len * .93, tilt = put ? .60 : mix(.56, .44, cl((len - .80) / .33)), side = put ? 0 : .06, hipY = put ? .885 : .895, spine = lean(tilt, side), hip = V(0, hipY, 0), C = chain(hip, spine), [f, r] = axes(spine, 0), h = put ? [.378, -.545, 0] : ADDR.slice(3, 6), H = V().copy(C).addScaledVector(f, h[0]).addScaledVector(spine, h[1]).addScaledVector(r, h[2]), B = put ? PUTT : BALL, dy = B.y - H.y, dz = B.z - H.z, dx = Math.sqrt(Math.max(.01, L * L - dy * dy - dz * dz)), X = B.x - dx - H.x;
  s = { L, tilt, side, hipY, X, h, foot: X + .095, wide: put ? .15 : .155 + len * .06, D: V(dx, dy, dz).normalize(), hand: H.setX(H.x + X), C: C.setX(C.x + X) }; s.B = V(0, 0, 1).addScaledVector(s.D, -s.D.z).normalize(); s.n = V().crossVectors(s.D, s.B); setups.set(id, s); return s;
}
// ph: 1 top of the backswing, 0 at the ball, -1 finish. dn: 0 going back, 1 coming down. Returns joint targets for Golfer.apply plus the club.
export function swingPose(ph, dn, len, put, x = null) {
  const S = setup(len, put), br = x?.br || 0, wag = x?.wag || 0, toe = V(.13, -.075, 0), q = (a, b, c) => new THREE.Quaternion().setFromEuler(new THREE.Euler(a, b, c, 'YXZ')); let hipC, spine, acr, f, H, cd, turn = 0, k, hipT = 0, C; const hipY = S.hipY - (x?.sink || 0) - (x?.give || 0), sway = x?.sway || 0;
  if (put) { // shoulders, arms and putter rock together as one piece
    const a = ph * .36; hipC = V(S.X, hipY + br * .0025, sway); spine = lean(S.tilt, 0); C = chain(hipC, spine); [f, acr] = axes(spine, 0); const ax = V(1, 0, 0), R = v => v.applyAxisAngle(ax, -a); acr = R(acr); f = V().crossVectors(spine, acr).normalize(); H = R(V().subVectors(S.hand, S.C)).add(C); cd = R(S.D.clone()); turn = a; k = [0, 0, 0, 0, 0, 0, 0, .45, -.20, -1, .45, -.20, 1];
  } else {
    const A = ph > 0 ? back(ph) : null, B = ph <= 0 || dn > 0 ? down(ph) : null, w = ph <= 0 ? (ph > -.001 ? dn : 1) : dn; k = A && B ? A.map((v, i) => mix(v, B[i], w)) : B && ph > -.001 ? B.map((v, i) => mix(ADDR[i], v, w)) : A || B; if (x?.k) k = x.k;
    const thru = Math.max(0, -ph), imp = Math.exp(-((ph / .22) ** 2)) * w, up = ease(.12, 1, thru); hipT = k[1]; hipC = V(S.X + thru * .055, hipY + br * .0025 + up * .030 - ease(.1, .6, ph) * (1 - w) * .006, k[2] + wag * .04 + sway);
    const tilt = mix(S.tilt, .06, up) + br * .006, side = mix(S.side, -.02, ease(0, 1, ph)) + imp * .07 + up * .02; spine = lean(tilt, side); C = chain(hipC, spine); [f, acr] = axes(spine, k[0]);
    H = V().copy(C).addScaledVector(f, k[3]).addScaledVector(spine, k[4]).addScaledVector(acr, k[5]); turn = k[6] * D2R + wag; cd = V().copy(S.D).multiplyScalar(Math.cos(turn)).addScaledVector(S.B, Math.sin(turn));
    const g = 1 - ease(0, .20, Math.abs(ph)); if (g > 0 && !wag) { const dy = BALL.y - H.y, dz = BALL.z - H.z, dx = Math.sqrt(Math.max(.01, S.L * S.L - dy * dy - dz * dz)); H.x = mix(H.x, BALL.x - dx, g); cd.lerp(V(dx, dy, dz).normalize(), g).normalize(); }
  }
  const low = .028 - (H.y + cd.y * S.L) + Math.max(0, x?.floor?.(H.x + cd.x * S.L, H.z + cd.z * S.L) || 0); if (low > 0) H.y += low; // the club brushes the grass, never digs under it
  const n = V().crossVectors(cd, S.B).lengthSq() > 1e-6 ? S.n : S.n, cf = V().crossVectors(cd, n).normalize().applyAxisAngle(cd, (k[13] || 0) * ROLL), mat = (d, e) => new THREE.Matrix4().makeBasis(V().crossVectors(d, e), d, e), m0 = mat(S.D, V().crossVectors(S.D, n).normalize()), face = new THREE.Quaternion().setFromRotationMatrix(mat(cd, cf).multiply(m0.transpose()));
  const body = (a, b, c) => V().addScaledVector(f, a).addScaledVector(spine, b).addScaledVector(acr, c).normalize(), thru = put ? 0 : Math.max(0, -ph), bk = put ? 0 : Math.max(0, ph), up = ease(.10, .95, thru), look = Math.max(ease(.22, .85, thru), x?.look || 0), fx = S.foot, w = S.wide;
  const qR = q(0, up * 1.0 - .10, -up * .98), pivot = V(fx, .08, w).add(toe.clone().applyQuaternion(q(0, -.10, 0))), footR = pivot.sub(toe.clone().applyQuaternion(qR));
  return { rollL: put ? .05 : GRIP[0], rollR: put ? .15 : GRIP[1], hipC, spine, acr, ha: V(-Math.sin(hipT), 0, Math.cos(hipT)), hands: H, cd, cf, face, poleL: body(k[7], k[8], k[9]), poleR: body(k[10], k[11], k[12]), footL: V(fx, .08, -w), footR, footQL: q(0, .22, 0), footQR: qR, kneeL: V(1, 0, -.12 + bk * .55 - thru * .15), kneeR: V(1, 0, .12 - thru * 1.15), headQ: q(0, look * 1.40 - bk * .16, -(put ? .85 : .64) * (1 - look)) };
}
