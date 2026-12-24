import * as THREE from 'three';
import { SPEC } from '../core/field.js';
import { demAt } from '../core/field.js';
import { rng, clamp } from '../core/rng.js';
import { shared } from './noise.js';
import { courseMap } from './terrain.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const LOOK = {
  oak: { leaf: 'broad', col: ['#496230', '#586f36'], bark: '#5c5044', cards: 96 }, maple: { leaf: 'broad', col: ['#526b33', '#66793c'], bark: '#64564a', cards: 84 },
  pine: { leaf: 'needle', col: ['#3f5f30', '#4e6d38'], bark: '#6e5442', cards: 77 }, fir: { leaf: 'needle', col: ['#2f4d2c', '#3b5a33'], bark: '#4f4034', cards: 64 },
  cypress: { leaf: 'needle', col: ['#38502c', '#465e34'], bark: '#6d6354', cards: 84 }, euc: { leaf: 'broad', col: ['#64784a', '#778a58'], bark: '#b3a48e', cards: 66 },
  palm: { leaf: 'frond', col: ['#5a7a34', '#6b8a3e'], bark: '#7f7260', cards: 17 }, gorse: { leaf: 'broad', col: ['#5a6a2a', '#8a8a32'], bark: '#4a4030', cards: 20 }, saguaro: { bark: '#5c7a48', col: ['#5c7a48', '#6b8753'], cards: 0 }, heather: { leaf: 'broad', col: ['#7d5570', '#6b6a42'], bark: '#4a4030', cards: 12 }, scrub: { leaf: 'broad', col: ['#7f8455', '#98935f'], bark: '#5a4c38', cards: 14 }, cork: { leaf: 'broad', col: ['#46592f', '#586a3a'], bark: '#7a5a44', cards: 92 }, gum: { leaf: 'broad', col: ['#667a50', '#7c8c60'], bark: '#c3b7a4', cards: 60 }, ti: { leaf: 'broad', col: ['#54683a', '#6a7845'], bark: '#75695a', cards: 40 },
  shrub: { leaf: 'broad', col: ['#55682f', '#68763a'], bark: '#4a4030', cards: 18 },
};
const texCache = {};
function leafTexture(kind) {
  if (texCache[kind]) return texCache[kind];
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), r = rng(kind);
  if (kind === 'frond') { x.lineCap = 'round'; x.strokeStyle = '#c9c9c9'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 128); x.quadraticCurveTo(128, 104, 252, 136); x.stroke();
    for (let i = 0; i < 90; i++) { const t = i / 90, px = t * 250, py = 128 - 40 * t * (1 - t) + 8 * t, L = 26 + 78 * Math.sin(Math.PI * Math.min(1, t * .85 + .12)), s = i % 2 ? 1 : -1, v = 150 + r() * 100 | 0; x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = 3.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 24 + r() * 14, py + s * L); x.stroke(); } }
  else if (kind === 'needle') for (let i = 0; i < 330; i++) { const a = r() * 6.283, d = 108 * Math.sqrt(r()), px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d * .82, v = 95 + i / 330 * 90 + r() * 70 | 0, dir = a + r.range(-1, 1); x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = 1.25; for (let k = 0; k < 11; k++) { const b = dir + (k - 5) * .22, l = 7 + r() * 9; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); x.stroke(); } }
  else { const cl = Array.from({ length: 15 }, () => { const a = r() * 6.283, d = 88 * Math.sqrt(r()); return [128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 20 + r() * 20]; }); for (let i = 0; i < 1050; i++) { const q = cl[i % 15], a = r() * 6.283, d = q[2] * Math.pow(r(), .6), px = q[0] + Math.cos(a) * d, py = q[1] + Math.sin(a) * d, v = 88 + i / 1050 * 95 + r() * 72 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.save(); x.translate(px, py); x.rotate(r() * 6.283); x.beginPath(); x.ellipse(0, 0, 4.2 + r() * 3.2, 2.1 + r() * 1.5, 0, 0, 7); x.fill(); x.restore(); } }
  // Fill transparent texels with mid grey so edges do not darken when scaled down.
  const im = x.getImageData(0, 0, N, N); for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3] < 8) im.data[i] = im.data[i + 1] = im.data[i + 2] = 170;
  const t = new THREE.DataTexture(new Uint8Array(im.data.buffer), N, N); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return texCache[kind] = t;
}
// Unit tree: height 1, made of a trunk and leaf cards with rounded lighting.
function foliage(k, cards) {
  const s = SPEC[k], r = rng(k + cards), P = [], N = [], U = [], C = [], I = []; const v = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion(), mid = s.base + (1 - s.base) * .45;
  const conic = k === 'fir', flat = k === 'cypress', low = s.base === 0, boost = Math.sqrt(LOOK[k].cards / cards);
  for (let i = 0; i < cards; i++) {
    const t = (i + .5) / cards, a = i * 2.39996 + r() * .5; let y, rad, size;
    if (k === 'palm') { y = .93; rad = 0; size = s.r * 2.1; }
    else if (conic) { y = s.base + (1 - s.base) * (t * .95); rad = s.r * (1 - t) * .62; size = s.r * (1.75 - t * 1.0); }
    else if (k === 'pine') { const tier = i % 7, ty = [.06, .2, .34, .5, .64, .8, .93][tier]; y = s.base + (1 - s.base) * (ty + r.range(-.04, .04)); rad = s.r * (.95 - ty * .62) * (.35 + .65 * r()); size = s.r * (1.05 - ty * .35) * (.8 + .4 * r()); }
    else { const e = 1 - 2 * t, w = Math.sqrt(1 - e * e); y = s.base + (1 - s.base) * (.5 - e * .36 * (flat ? .8 : 1)); rad = s.r * w * .74 * (.4 + .6 * r()); size = s.r * (low ? 1.2 : flat ? .85 : .9) * (.6 + .65 * r()); }
    size *= boost; c.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
    if (k === 'palm') { const dr = r.range(-.45, .35); X.set(Math.cos(a) * Math.cos(dr), Math.sin(dr), Math.sin(a) * Math.cos(dr)); Y.set(-Math.sin(a), 0, Math.cos(a)); c.addScaledVector(X, size * .5); Y.multiplyScalar(.45); }
    else { q.setFromEuler(new THREE.Euler(conic ? r.range(.9, 1.35) : r.range(-.5, .5), r() * 6.28, r.range(-.4, .4))); X.set(1, 0, 0).applyQuaternion(q); Y.set(0, flat ? .62 : 1, 0).applyQuaternion(q); if (conic) { const ry = a; X.set(-Math.sin(ry), 0, Math.cos(ry)); Y.set(Math.cos(ry) * .9, -.42, Math.sin(ry) * .9).multiplyScalar(1.15); } }
    const b = P.length / 3, br = r.range(.78, 1.2); if (k === 'pine') Y.multiplyScalar(.55);
    for (const [ux, uy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      v.copy(c).addScaledVector(X, (ux - .5) * size).addScaledVector(Y, (uy - .5) * size); P.push(v.x, v.y, v.z); U.push(ux, uy);
      n.set(v.x / s.r, (v.y - mid) / (1 - s.base) * 1.7 + .25, v.z / s.r).normalize(); N.push(n.x, n.y, n.z);
      const depth = clamp(Math.hypot(v.x, v.z) / s.r), hgt = clamp((v.y - s.base) / (1 - s.base)), ao = .34 + .40 * depth * depth + .42 * hgt; C.push(ao * br, ao * br, ao * br);
    }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
// A saguaro: ribbed column with one to three raised arms.
function saguaro(lite) {
  const seg = lite ? 5 : 10, parts = [], col = (r, h, x, y, z) => { parts.push(new THREE.CylinderGeometry(r * .92, r, h, seg, 1, true).translate(x, y + h / 2, z), new THREE.SphereGeometry(r * .92, seg, lite ? 2 : 4, 0, 6.2832, 0, 1.5708).translate(x, y + h, z)); };
  col(.042, .93, 0, 0, 0); for (const [a, y, h] of [[.4, .38, .34], [3.4, .5, .27]]) { const x = Math.cos(a) * .15, z = Math.sin(a) * .15; parts.push(new THREE.CylinderGeometry(.027, .027, lite ? .18 : .15, seg, 1, true).rotateZ(1.5708).rotateY(-a).translate(x / 2, y, z / 2)); if (!lite) parts.push(new THREE.SphereGeometry(.03, seg, 4).translate(x, y, z)); col(.03, h, x, y, z); }
  return mergeGeometries(parts);
}
function trunk(k) {
  const s = SPEC[k], top = k === 'fir' || k === 'pine' ? .95 : k === 'palm' ? .94 : .72, w = k === 'palm' ? .013 : .017, parts = [new THREE.CylinderGeometry(w * .4, w, top, 6, 3).translate(0, top / 2, 0)];
  if (/oak|maple|cypress|euc|cork|gum|ti/.test(k)) { const r = rng(k + 'b'); for (let i = 0; i < 5; i++) { const g = new THREE.CylinderGeometry(w * .2, w * .5, s.r * .74, 4).translate(0, s.r * .37, 0); g.rotateZ(r.range(.5, .95)); g.rotateY(i * 1.3 + r()); g.translate(0, s.base * r.range(.8, 1.2), 0); parts.push(g); } }
  return mergeGeometries(parts);
}
const geoCache = new Map(), matCache = new Map(); const memo = (m, k, f) => { let v = m.get(k); if (!v) { v = f(); v.userData.keep = true; m.set(k, v); } return v; }; // shared by every hole, never thrown away
function leafMat(kind) {
  const m = new THREE.MeshLambertMaterial({ map: leafTexture(kind), alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true });
  m.onBeforeCompile = s => { s.uniforms.uTime = shared.uTime;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ip=instanceMatrix[3].xyz; float sw=sin(uTime*1.3+ip.x*.13+ip.z*.17)+.5*sin(uTime*2.9+ip.x*.4+position.y*6.); transformed.x+=sw*.006*position.y*position.y; transformed.z+=sw*.004*position.y;`);
    // Light the leaf cloud as a rounded volume with a little light passing through.
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{ float nz=vViewPosition.z; if(nz<5.5&&fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>smoothstep(2.2,5.5,nz)) discard; }').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ vec3 V=normalize(vViewPosition); vec3 L=directionalLights[0].direction; float thru=pow(max(dot(-V,L),0.),4.)*.65+.10; reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(1.15,1.25,.45)*thru*.32; }'); };
  return m;
}
function barkMat(color) {
  const m = new THREE.MeshLambertMaterial({ color });
  m.onBeforeCompile = s => { s.uniforms.uNoise = shared.uNoise; s.vertexShader = 'varying vec3 vB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = 'uniform sampler2D uNoise; varying vec3 vB;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{ float nz=vViewPosition.z; if(nz<5.5&&fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>smoothstep(2.2,5.5,nz)) discard; }').replace('#include <color_fragment>', '#include <color_fragment>\nfloat bn=texture2D(uNoise,vec2((vB.x+vB.z)*1.7,vB.y*.22)).b; diffuseColor.rgb*=.55+bn*.9;'); };
  return m;
}
function ribMat() { const m = new THREE.MeshLambertMaterial({ color: '#ffffff' }); m.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vN2; varying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvN2=normal; vH=position.y;'); s.fragmentShader = 'varying vec3 vN2; varying float vH;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat rib=sin(atan(vN2.z,vN2.x)*13.); diffuseColor.rgb*=.86+.22*rib*step(abs(vN2.y),.8); diffuseColor.rgb*=mix(.62,1.,smoothstep(0.,.18,vH));'); }; return m; }
export function instances(list, cards, snow = 0) { // list: {x,y,z,k,h,r,rot,tint}
  const g = new THREE.Group(), by = {}; for (const t of list) (by[t.k] ??= []).push(t);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color(), c2 = new THREE.Color();
  for (const [k, l] of Object.entries(by)) {
    if (k === 'saguaro') { const a = new THREE.InstancedMesh(memo(geoCache, k + (cards ? 'f' : ''), () => saguaro(!!cards)), memo(matCache, 'saguaro', () => ribMat()), l.length); l.forEach((t, i) => { Q.setFromAxisAngle(up, t.rot); S.set(t.h, t.h, t.h); M.compose(V.set(t.x, t.y, t.z), Q, S); a.setMatrixAt(i, M); a.setColorAt(i, col.set(LOOK[k].col[0]).lerp(c2.set(LOOK[k].col[1]), t.tint)); }); a.computeBoundingSphere(); g.add(a); continue; }
    const L = LOOK[k], n = cards ? Math.min(cards, L.cards) : L.cards, a = new THREE.InstancedMesh(memo(geoCache, k + n, () => foliage(k, n)), memo(matCache, L.leaf, () => leafMat(L.leaf)), l.length);
    const b = SPEC[k].base > .05 ? new THREE.InstancedMesh(memo(geoCache, k + (cards ? 'f' : 't'), () => cards ? new THREE.CylinderGeometry(.007, .018, .9, 4, 1, true).translate(0, .45, 0) : trunk(k)), memo(matCache, k + 't', () => barkMat(L.bark)), l.length) : null;
    l.forEach((t, i) => { Q.setFromAxisAngle(up, t.rot); const w = t.r / SPEC[k].r; S.set(w, t.h, w); M.compose(V.set(t.x, t.y, t.z), Q, S); a.setMatrixAt(i, M); b?.setMatrixAt(i, M); col.set(L.col[0]).lerp(c2.set(L.col[1]), t.tint).lerp(c2.setRGB(.13, .13, .09), .16).multiplyScalar(1.5); if (snow && SPEC[k].base > .05) col.lerp(c2.setRGB(1.75, 1.95, 2.2), snow * (.55 + .45 * t.tint)); a.setColorAt(i, col); });
    a.computeBoundingSphere(); g.add(a); if (b) { b.computeBoundingSphere(); g.add(b); }
  }
  return g;
}
export function buildTrees(f, quality) {
  const g = new THREE.Group(); const snow = f.course.biome === 'snow' ? .6 : 0; g.add(instances(f.trees, 0, snow));
  // Trees on the rest of the property, thinner with distance.
  const c = f.course, G = c.grid, map = courseMap(c), r = rng(c.id + 'far'), far = [], W = (G.w - 1) * G.step, H = (G.h - 1) * G.step, kinds = [...new Set(f.trees.filter(t => SPEC[t.k].base > .05).map(t => t.k))]; if (!kinds.length) kinds.push('oak');
  const put = (e, n) => { const [x, z] = f.toLocal(e, n); if (x > f.x0 + 1 && x < f.x1 - 1 && z > f.z0 + 1 && z < f.z1 - 1) return; const h = demAt(c, e, n); if (c.sea !== undefined && h < c.sea + 1) return; const k = r.pick(kinds), s = SPEC[k], t = r.range(...s.h); far.push({ x, z, y: h - .5, k, h: t, r: t * s.r * 1.15, rot: r() * 6.28, tint: r(), d: Math.max(f.x0 - x, x - f.x1, f.z0 - z, z - f.z1) }); };
  for (let i = 0; i < c.trees.length; i += 2) put(c.trees[i], c.trees[i + 1]);
  const S = 11; for (let e = G.x0; e < G.x0 + W; e += S) for (let n = G.y0; n < G.y0 + H; n += S) { const a = e + r() * S, b = n + r() * S; if (map.wood(a, b) && r() < .8) put(a, b); }
  far.sort((a, b) => a.d - b.d); g.add(instances(far.slice(0, quality > 1 ? 3600 : 1300), 9, snow)); return g;
}
export function buildBuildings(f) {
  const parts = [], col = new THREE.Color(), r = rng(f.course.id + 'b'), walls = ['#d9d2c3', '#c9bda8', '#e4dfd4', '#b8a78f', '#cfd0cb'], roofs = ['#6b5a4d', '#77706a', '#5b5f63', '#80604c']; let n = 0;
  const list = (f.course.polys.building || []).map(rec => { const p = f.ring(rec[0]); return [p, Math.hypot(Math.max(f.x0 - p[0], 0, p[0] - f.x1), Math.max(f.z0 - p[1], 0, p[1] - f.z1))]; }).filter(o => o[1] < 420).sort((a, b) => a[1] - b[1]).slice(0, 380);
  for (const [p] of list) {
    const pts = []; for (let i = 0; i < p.length; i += 2) pts.push(new THREE.Vector2(p[i], p[i + 1])); const A = Math.abs(THREE.ShapeUtils.area(pts)); if (A < 25) continue;
    let lo = 1e9; for (const q of pts) { const e = f.toCourse(q.x, q.y); lo = Math.min(lo, demAt(f.course, e[0], e[1])); } const h = A > 900 ? r.range(7, 11) : r.range(3.6, 6.5);
    let cx = 0, cz = 0; for (const q of pts) { cx += q.x / pts.length; cz += q.y / pts.length; }
    const P = [], C = [], wall = col.set(r.pick(walls)).toArray(), roof = col.set(r.pick(roofs)).toArray(), rise = Math.min(2.6, Math.sqrt(A) * .16), cw = THREE.ShapeUtils.area(pts) > 0;
    const U = []; const tri = (a, b, c, k, u) => { U.push(...(u ? [...u[0], ...(cw ? u[2] : u[1]), ...(cw ? u[1] : u[2])] : [-1, 0, -1, 0, -1, 0])); P.push(...(cw ? a : a), ...(cw ? c : b), ...(cw ? b : c)); for (let i = 0; i < 3; i++) C.push(...k); };
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], A0 = [a.x, lo - 2, a.y], B0 = [b.x, lo - 2, b.y], A1 = [a.x, lo + h, a.y], B1 = [b.x, lo + h, b.y]; const L = a.distanceTo(b); tri(A0, B0, B1, wall, [[0, -2], [L, -2], [L, h]]); tri(A0, B1, A1, wall, [[0, -2], [L, h], [0, h]]); tri(A1, B1, [cx, lo + h + rise, cz], roof); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); parts.push(g); n++;
  }
  if (!n) return new THREE.Group(); const g = mergeGeometries(parts); g.computeVertexNormals(); const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.vertexShader = 'varying vec2 vU;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=uv;'); s.fragmentShader = 'varying vec2 vU;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    if(vU.x>=0.){ vec2 c=vec2(vU.x/2.6,(vU.y-.1)/3.); vec2 f=fract(c); float px=fwidth(c.x)+fwidth(c.y); float w=smoothstep(.0,.04+px,min(f.x-.27,.73-f.x))*smoothstep(.0,.04+px,min(f.y-.3,.82-f.y))*step(0.,c.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.15,.18),w*.85*(1.-smoothstep(.4,1.2,px))); diffuseColor.rgb*=.86+.14*smoothstep(0.,1.5,vU.y); }`); };
  return new THREE.Mesh(g, m);
}
