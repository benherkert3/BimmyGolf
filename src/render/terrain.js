import * as THREE from 'three';
import { CELL, BAND, demAt, SPEC } from '../core/field.js';
import { noiseTexture, shared } from './noise.js';
import { GROUND } from './palette.js'; import { all } from '../core/steps.js';
const enc = v => Math.max(0, Math.min(255, (v / BAND * .5 + .5) * 255));
function* packed(f, chans) {
  const n = f.sw * f.sh, d = new Uint8Array(n * 4);
  for (const [k, c] of chans.entries()) { const raw = c instanceof Uint8Array; for (let a = 0; a < n; a += 16384, yield) for (let i = a, e = Math.min(n, a + 16384); i < e; i++) d[i * 4 + k] = raw ? c[i] : enc(c[i]); }
  const t = new THREE.DataTexture(d, f.sw, f.sh); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
// Soft tree shadows painted once per hole, so phones do not need a huge shadow map.
function* shade(f, sun) {
  const o = new Float32Array(f.sw * f.sh), len = Math.min(3, Math.hypot(sun.x, sun.z) / Math.max(.15, sun.y)), l = Math.hypot(sun.x, sun.z) || 1, dx = -sun.x / l, dz = -sun.z / l; let n = 0;
  for (const t of f.trees) { if (++n % 24 === 0) yield;
    const b = SPEC[t.k].base, a = t.h * b * len, e = t.h * .96 * len, R = t.r * .95, steps = Math.max(1, Math.ceil((e - a) / (R * .7)));
    for (let s = 0; s <= steps; s++) { const q = s / steps, m = a + (e - a) * q, cx = t.x + dx * m - f.x0, cz = t.z + dz * m - f.z0, r = R * (.55 + .45 * Math.sin(Math.PI * (.2 + .7 * q)));
      for (let j = Math.max(0, Math.floor(cz - r)); j <= Math.min(f.sh - 1, cz + r + 1); j++) for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(f.sw - 1, cx + r + 1); i++) { const v = 1 - Math.hypot(i - cx, j - cz) / (r + .6); if (v > 0) { const k = j * f.sw + i; o[k] = Math.max(o[k], Math.min(1, v * 2.2)); } } }
  }
  return Uint8Array.from(o, v => v * 255);
}
const GLSL = /* glsl */`
uniform sampler2D tA,tB,tC,uNoise; uniform vec4 uRect; uniform vec2 uTex; uniform float uTime,uGrid,uSea,uStripe,uSnow; uniform vec3 cRough,cDeep,cFair,cGreen,cTee,cSand,cWaste,cWood; uniform vec2 uPin; uniform float uCup;
varying vec3 vP; varying vec3 vN2;
float bandD(float v){return (v*2.-1.)*${BAND.toFixed(1)};}
float edge(float d,float w){return smoothstep(-w,w,d);}
float gGrass,gLush; uniform vec3 uSunL,uSunC;
`;
const COLOR = /* glsl */`
vec2 q=vP.xz; float cupd=distance(q,uPin); if(cupd<uCup) discard; vec2 uvm=(q-uRect.xy+.5)/uTex; float px=max(fwidth(q.x)+fwidth(q.y),.004);
vec4 A=texture2D(tA,uvm),B=texture2D(tB,uvm),C=texture2D(tC,uvm);
float n1=texture2D(uNoise,q*.011).r, n2=texture2D(uNoise,q*.047+.3).g, n3=texture2D(uNoise,q*.31).b, n4=texture2D(uNoise,q*1.9).a;
float n5=texture2D(uNoise,q*7.3+.17).a; float fine=1.-smoothstep(.003,.03,px); float near=1.-smoothstep(.02,.16,px); float wob=(n3-.5)*.55;
// Tufts: short strokes that lie in two directions, from the size of a finger up to a hand, so mown grass looks like grass and not like paint.
float t1=texture2D(uNoise,vec2(q.x*.83+q.y*.55,(q.y*.83-q.x*.55)*.26)*1.05).b, t2=texture2D(uNoise,vec2((q.x*.42-q.y*.91)*.30,q.y*.42+q.x*.91)*.62+.4).g, t3=texture2D(uNoise,vec2(q.x*.97-q.y*.24,(q.y*.97+q.x*.24)*.33)*.23+.2).r; float tuft=(t1-.5)*(1.-smoothstep(.006,.030,px))*1.1+(t2-.5)*(1.-smoothstep(.012,.07,px))*1.0+(t3-.5)*(1.-smoothstep(.04,.30,px))*.55;
float dF=bandD(A.r),dG=bandD(A.g),dB=bandD(A.b),dW=bandD(A.a),dT=bandD(B.r),dP=bandD(B.g),dS=bandD(B.b),dWd=bandD(C.g);
float w=max(px*.7,.05);
float rough=smoothstep(-11.,-3.,dF);
vec3 col=mix(cDeep,cRough,clamp(rough+.35*(n1-.5),0.,1.));
col*=.80+.42*n2*.6+.34*n3*.5+.1; col*=mix(1.,.62+.76*n4,near*.75);
if(uSnow>.5){ col=mix(cDeep,cRough,clamp(rough+.35*(n1-.5),0.,1.))*(.93+.09*n2+.05*n3)*mix(1.,.95+.10*n4,near); float gl=texture2D(uNoise,q*11.3).a*texture2D(uNoise,q*8.1+.4).a; col+=smoothstep(.50,.62,gl)*fine*.5; }
float wood=edge(dWd+3.*(n3-.5),1.4); col=mix(col,cWood*(.72+.5*n3)*(mix(1.,.7+.6*n4,near)),wood*(1.-rough*.8));
col=mix(col,cWaste*(.82+.3*n3),edge(dS+wob*1.5,.3));
col*=1.+tuft*.75*(1.-uSnow); float semi=edge(dF+2.2+wob*1.3+tuft*.8,.42); col=mix(col,mix(cRough,cFair,.5)*(.86+.24*n3)*mix(1.,.8+.4*n4,near*.6),semi*(1.-edge(dB,w)));
float st=sin((q.x*.96+q.y*.28)*.52), st2=sin((q.x*-.5+q.y*.86)*.52);
float stripe=(smoothstep(-.25,.25,st)-.5)*uStripe+(smoothstep(-.25,.25,st2)-.5)*uStripe*.55;
vec3 fw=cFair*(.93+.15*n2)*(1.+stripe*.23)*mix(1.,.74+.52*n4,near*.8)*mix(1.,.72+.56*n5,fine); fw=mix(fw,fw*vec3(1.12,1.0,.74),smoothstep(.5,.8,n1)*.5); fw*=1.+tuft*.62; fw*=mix(vec3(1.),vec3(1.10,1.02,.80),clamp(tuft*1.6,0.,1.));
col=mix(col,fw,edge(dF+wob*.45+tuft*.5,w+.13));
col=mix(col,cTee*(.95+.1*n2)*(1.+tuft*.40)*(1.+.045*sin(q.x*2.6)*(1.-smoothstep(.1,.5,px)))*mix(1.,.8+.4*n4,near)*mix(1.,.72+.56*n5,fine),edge(dT,w));
float fr=edge(dG+1.6,w+.05); col=mix(col,mix(cFair,cGreen,.45)*(.93+.12*n3),fr);
float ck=.5*(smoothstep(-.2,.2,sin(q.x*2.6))+smoothstep(-.2,.2,sin(q.y*2.6)))-.5;
vec3 gr=cGreen*(.97+.08*n2)*(1.+tuft*.22)*(1.+ck*.085*(1.-smoothstep(.25,.9,px)))*mix(1.,.90+.2*n4,near)*mix(1.,.86+.28*n5,fine);
col=mix(col,gr,edge(dG,w));
float bk=edge(dB,w); float rake=sin((q.x*.8+q.y*.6+n2*2.)*26.)*.5+.5;
vec3 sand=cSand*(.80+.16*n3+(t2-.5)*.16)*mix(1.,.95+.07*rake,(1.-smoothstep(.01,.05,px)));
sand*=vec3(.93,.885,.80)*mix(vec3(.66,.63,.60),vec3(1.),smoothstep(0.,1.7,dB+(n2-.5)*.5)); col=mix(col,sand,bk);
col*=1.-.38*edge(dB+.22,.16)*(1.-edge(dB-.04,.1)); 
col=mix(col,vec3(.42,.40,.36)*(.9+.2*n3),edge(dP,w+.05)*(1.-edge(dG,w)));
col=mix(col,mix(vec3(.16,.17,.10),vec3(.62,.76,.90),uSnow),smoothstep(-1.2,.3,dW)*.75);
if(uSea>-900.){ float hs=vP.y-uSea; float bea=(1.-smoothstep(1.2,3.2,hs+n3*1.2))*(1.-smoothstep(-9.,-4.,max(dF,max(dT,dG)))); col=mix(col,vec3(.60,.53,.40)*(.85+.3*n3),bea); float wv=sin(uTime*.55+n1*9.+q.x*.03); col=mix(col,vec3(.28,.26,.2),(1.-smoothstep(.1,.7,hs))*.6); col=mix(col,vec3(.92,.95,.95),smoothstep(.22,.0,abs(hs-.28-.22*wv))*(.3+n3*.9)); }
float sh=C.r*smoothstep(.12,.72,C.r+.55*(n3-.32)); 
if(uGrid>.01){ float on=uGrid*edge(dG+4.,1.); vec3 nn=normalize(vN2); vec2 dn=nn.xz; float sl=length(dn); vec2 g=abs(fract(q)-.5); float ln=1.-smoothstep(.0,.008+px*.8,.5-max(g.x,g.y)); vec3 gc=mix(vec3(.35,.85,1.),mix(vec3(1.,.95,.35),vec3(1.,.28,.12),smoothstep(.025,.055,sl)),smoothstep(.006,.025,sl)); col=mix(col,gc,ln*.42*on);
 vec2 dir=dn/max(sl,1e-4); vec2 cell=floor(q)+.5; vec2 loc=q-cell; float al=dot(loc,dir), ac=dot(loc,vec2(-dir.y,dir.x)); float ph=fract(uTime*(.15+sl*14.)); float dotp=smoothstep(.05,.02,length(vec2(al-(ph-.5)*.9,ac))); col=mix(col,vec3(1.),dotp*on*smoothstep(.004,.012,sl)*sin(ph*3.1416)); }
col=mix(col,vec3(.90,.90,.84),(1.-smoothstep(.0005,.0035,cupd-uCup))*step(.001,uCup)); col*=1.-.30*(1.-smoothstep(.001,.021,cupd-uCup))*step(.001,uCup);
diffuseColor.rgb=col;
gGrass=(1.-bk)*(1.-edge(dP,w+.05))*(1.-wood*(1.-rough*.8)); gLush=max(edge(dF+.2,.4),max(edge(dG+1.6,.3),edge(dT,.3)));
// Mown grass leans one way: stripes look light when you look along the lean and dark against it.
vec2 vd=normalize(cameraPosition.xz-vP.xz); float lean=dot(vd,normalize(vec2(-.28,.96))); col*=1.+stripe*.20*lean*gLush*(1.-edge(dG,w)); col=mix(vec3(dot(col,vec3(.3,.55,.15))),col,mix(.80,.76,gLush)); col*=mix(vec3(1.),mix(vec3(1.13,1.,.70),vec3(1.),uSnow),gGrass); diffuseColor.rgb=col;
`;
// Layers: 0 is seen by everything, NEAR only by the real camera, MIRROR only by the one that draws reflections.
export const NEAR = 2, MIRROR = 1;
// A grid of ground cut into tiles that share their points, so only the ones in view are drawn, plus one coarse copy for reflections.
function* tiles(g, geo, mat, nx, nz, keep, size, coarse, extra, flip) { // keep(a, b, d, e): draw this cell?
  const P = geo.attributes.position.array, add = (ix, layer) => { if (!ix.length) return; const q = new THREE.BufferGeometry(); for (const k in geo.attributes) q.setAttribute(k, geo.attributes[k]); q.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1)); const box = new THREE.Box3(), v = new THREE.Vector3(); for (const i of ix) box.expandByPoint(v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); q.boundingBox = box; q.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(q, mat); m.receiveShadow = true; m.layers.set(layer); m.matrixAutoUpdate = false; g.add(m); };
  const cells = (i0, i1, j0, j1, st, out) => { for (let j = j0; j < j1; j += st) for (let i = i0; i < i1; i += st) { const x = Math.min(i + st, nx - 1), z = Math.min(j + st, nz - 1), a = j * nx + i, b = j * nx + x, d = z * nx + i, e = z * nx + x; if (keep(a, b, d, e)) flip ? out.push(a, b, d, b, e, d) : out.push(a, d, b, b, d, e); } return out; };
  for (let j = 0; j < nz - 1; j += size) for (let i = 0; i < nx - 1; i += size) add(cells(i, Math.min(nx - 1, i + size), j, Math.min(nz - 1, j + size), 1, []), NEAR), yield; add(cells(0, nx - 1, 0, nz - 1, coarse, []).concat(Array.from(extra || [])), MIRROR); if (extra) add(extra, NEAR);
}
export function* buildTerrain(f, light, sunLocal) {
  shared.uNoise.value = noiseTexture();
  const g = new THREE.Group(), c = GROUND[f.course.biome] || GROUND.parkland, C = h => ({ value: new THREE.Color(h) });
  const nx = f.nx + 1, nz = f.nz + 1, S = 2 * (nx + nz), pos = new Float32Array((nx * nz + S) * 3);
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k += 3) { pos[k] = f.x0 + i * CELL; pos[k + 1] = f.H[j * nx + i]; pos[k + 2] = f.z0 + j * CELL; }
  yield; const idx = new Uint32Array(S * 6); let q = 0;
  // Skirt around the edge hides any gap to the distant ground.
  const rim = []; for (let i = 0; i < nx; i++) rim.push(i); for (let j = 1; j < nz; j++) rim.push(j * nx + nx - 1); for (let i = nx - 2; i >= 0; i--) rim.push((nz - 1) * nx + i); for (let j = nz - 2; j > 0; j--) rim.push(j * nx);
  rim.forEach((v, i) => { const o = nx * nz + i; pos[o * 3] = pos[v * 3]; pos[o * 3 + 1] = pos[v * 3 + 1] - 7; pos[o * 3 + 2] = pos[v * 3 + 2]; const m = (i + 1) % rim.length, v2 = rim[m], o2 = nx * nz + m; idx[q++] = v; idx[q++] = v2; idx[q++] = o; idx[q++] = v2; idx[q++] = o2; idx[q++] = o; });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const nor = new Float32Array(pos.length); for (let j = 0; j < nz; j++) { if (j % 8 === 0) yield; for (let i = 0; i < nx; i++) { const h = (a, b) => f.H[Math.min(nz - 1, Math.max(0, b)) * nx + Math.min(nx - 1, Math.max(0, a))], x = h(i - 1, j) - h(i + 1, j), z = h(i, j - 1) - h(i, j + 1), y = 2 * CELL, l = Math.hypot(x, y, z), k = (j * nx + i) * 3; nor[k] = x / l; nor[k + 1] = y / l; nor[k + 2] = z / l; } }
  rim.forEach((v, i) => { for (let a = 0; a < 3; a++) nor[(nx * nz + i) * 3 + a] = nor[v * 3 + a]; });
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const mat = new THREE.MeshLambertMaterial(), D = f.sd, tA = yield* packed(f, [D.fairway, D.green, D.bunker, D.water]), tB = yield* packed(f, [D.tee, D.path, D.sand, D.sand]), tC = yield* packed(f, [yield* shade(f, sunLocal), D.wood]), u = {
    tA: { value: tA }, tB: { value: tB }, tC: { value: tC },
    uNoise: shared.uNoise, uTime: shared.uTime, uRect: { value: new THREE.Vector4(f.x0, f.z0, 0, 0) }, uTex: { value: new THREE.Vector2(f.sw, f.sh) }, uGrid: { value: 0 }, uSunL: { value: sunLocal.clone() }, uSunC: { value: new THREE.Color(light.sun).multiplyScalar(light.si / 3.4) }, uSea: { value: f.sea ?? -999 }, uPin: { value: new THREE.Vector2(f.pin.x, f.pin.z) }, uCup: { value: 0 },
    uStripe: { value: f.course.biome === 'links' ? .25 : 1 }, uSnow: { value: f.course.biome === 'snow' ? 1 : 0 }, cRough: C(c.rough), cDeep: C(c.deep), cFair: C(c.fair), cGreen: C(c.green), cTee: C(c.tee), cSand: C(c.sand), cWaste: C(c.waste), cWood: C(c.wood) };
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 vP; varying vec3 vN2;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position; vN2=normal;');
    s.fragmentShader = GLSL + s.fragmentShader.replace('#include <color_fragment>', COLOR)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 e=vec2(.0039,0.); vec2 q=vP.xz; float pn=max(fwidth(q.x)+fwidth(q.y),.002); vec2 g=vec2(0.);
        float a1=1.-smoothstep(.02,.22,pn), a2=1.-smoothstep(.1,1.2,pn);
        if(a1>.01) g+=vec2(texture2D(uNoise,q*1.1+e.xy).a-texture2D(uNoise,q*1.1-e.xy).a,texture2D(uNoise,q*1.1+e.yx).a-texture2D(uNoise,q*1.1-e.yx).a)*.75*a1;
        g+=vec2(texture2D(uNoise,q*.17+e.xy).b-texture2D(uNoise,q*.17-e.xy).b,texture2D(uNoise,q*.17+e.yx).b-texture2D(uNoise,q*.17-e.yx).b)*mix(.8,.45,gLush)*a2;
        if(bk>.01) g+=vec2(.8,.6)*cos((q.x*.8+q.y*.6+n2*2.)*26.)*.16*bk*(1.-smoothstep(.01,.06,pn));
        normal=normalize(normal-(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz*mix(.55+.45*gGrass,.46,gLush)); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
reflectedLight.directDiffuse*=1.-.84*sh; reflectedLight.indirectDiffuse*=1.-.30*sh;
      { vec3 V=normalize(cameraPosition-vP); float back=pow(max(dot(-V,uSunL),0.),3.); float gz=pow(1.-max(V.y,0.),3.); vec3 tint=diffuseColor.rgb*vec3(1.25,1.15,.55); reflectedLight.directDiffuse+=gGrass*(1.-sh)*uSunC*tint*(back*.55+gz*.10); reflectedLight.indirectDiffuse*=1.+gGrass*gz*.18; }`); };
  yield* tiles(g, geo, mat, nx, nz, () => true, 56, 4, idx.subarray(0, q)); g.userData.u = u;
  yield* farGround(g, f, c); return g;
}
// Whole-course ground at lower detail: neighbouring holes, hills, coastline.
function* farGround(g, f, c) {
  const G = f.course.grid, st = 2, w = Math.floor((G.w - 1) / st) + 1, h = Math.floor((G.h - 1) / st) + 1, pos = new Float32Array(w * h * 3), uv = new Float32Array(w * h * 2);
  for (let j = 0, k = 0; j < h; j++, yield) for (let i = 0; i < w; i++, k++) { const e = G.x0 + i * st * G.step, n = G.y0 + j * st * G.step, [x, z] = f.toLocal(e, n); const ins = Math.min(x - f.x0, f.x1 - x, z - f.z0, f.z1 - z); pos[k * 3] = x; pos[k * 3 + 1] = demAt(f.course, e, n) - (ins > -12 ? .9 : .1); pos[k * 3 + 2] = z; uv[k * 2] = i / (w - 1); uv[k * 2 + 1] = j / (h - 1); }
  const inner = v => Math.min(pos[v * 3] - f.x0, f.x1 - pos[v * 3], pos[v * 3 + 2] - f.z0, f.z1 - pos[v * 3 + 2]) >= 6;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  // Which way each point faces, from its neighbours.
  const nor = new Float32Array(pos.length); for (let j = 0; j < h; j++) { if (j % 8 === 0) yield; for (let i = 0; i < w; i++) { const a = (j * w + Math.max(0, i - 1)) * 3, b = (j * w + Math.min(w - 1, i + 1)) * 3, d = (Math.max(0, j - 1) * w + i) * 3, e = (Math.min(h - 1, j + 1) * w + i) * 3, ax = pos[b] - pos[a], ay = pos[b + 1] - pos[a + 1], az = pos[b + 2] - pos[a + 2], bx = pos[e] - pos[d], by = pos[e + 1] - pos[d + 1], bz = pos[e + 2] - pos[d + 2]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = (Math.hypot(x, y, z) || 1) * (y < 0 ? -1 : 1), k = (j * w + i) * 3; nor[k] = x / l; nor[k + 1] = y / l; nor[k + 2] = z / l; } }
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const cm = yield* mapping(f.course, c), m = new THREE.MeshLambertMaterial({ map: cm.tex });
  m.onBeforeCompile = s => { s.uniforms.uNoise = shared.uNoise; s.uniforms.tLake = { value: cm.lake }; s.vertexShader = 'varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;'); s.fragmentShader = 'uniform sampler2D uNoise,tLake; varying vec3 vP;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif(texture2D(tLake,vec2(vMapUv.x,1.-vMapUv.y)).r>.5) discard;\nfloat a=texture2D(uNoise,vP.xz*.006).r,b=texture2D(uNoise,vP.xz*.05).g; float d=texture2D(uNoise,vP.xz*.21).b; diffuseColor.rgb*=.66+.34*a+.26*b+.16*d; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.14,1.02,.72),smoothstep(.45,.8,a)*.45); diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.55,.15))),diffuseColor.rgb,.80)*vec3(1.09,1.,.78);'); };
  if (f.course.biome === 'snow') { const make = m.onBeforeCompile; m.onBeforeCompile = s => { make(s); s.fragmentShader = s.fragmentShader.replace(/diffuseColor.rgb\*=.66[^\n]*/, 'diffuseColor.rgb*=.90+.10*a+.05*b;'); }; m.customProgramCacheKey = () => 'far-snow'; }
  yield* tiles(g, geo, m, w, h, (a, b, d, e) => !(inner(a) && inner(b) && inner(d) && inner(e)), 40, 3, null, true);
}
// Top-down painting of the course, used for distant ground and scattering far trees.
export const courseMap = (course, c) => all(mapping(course, c));
export function* mapping(course, c = GROUND[course.biome] || GROUND.parkland) {
  if (course._map) return course._map;
  const G = course.grid, W = (G.w - 1) * G.step, H = (G.h - 1) * G.step, N = 2048, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d', { willReadFrequently: true });
  const X = e => (e - G.x0) / W * N, Y = n => N - (n - G.y0) / H * N;
  const fill = (cls, col) => { x.fillStyle = col; for (const rec of course.polys[cls] || []) { x.beginPath(); for (const r of rec) { for (let i = 0; i < r.length; i += 2) x[i ? 'lineTo' : 'moveTo'](X(r[i]), Y(r[i + 1])); x.closePath(); } x.fill('evenodd'); } };
  // Tree cover mask first (red), read back, then the visible colours.
  x.fillStyle = '#000'; x.fillRect(0, 0, N, N); fill('wood', '#f00'); fill('water', '#0f0'); for (const k of ['fairway', 'green', 'tee', 'bunker', 'building']) fill(k, '#000');
  yield; const mask = new Uint8Array(N * N), lk = new Uint8Array(N * N), B = 128; for (let b = 0; b < N; b += B, yield) { const d = x.getImageData(0, b, N, B).data; for (let i = 0, k = b * N, e = N * B; i < e; i++, k++) { mask[k] = d[i * 4]; lk[k] = d[i * 4 + 1]; } } const lake = new THREE.DataTexture(lk, N, N, THREE.RedFormat); lake.magFilter = lake.minFilter = THREE.LinearFilter; lake.needsUpdate = true;
  x.fillStyle = c.far; x.fillRect(0, 0, N, N);
  if (course.sea !== undefined) { const col = Int32Array.from({ length: N }, (_, i) => Math.round(i / N * (G.w - 1))), low = course.sea + 2; x.fillStyle = '#a89674'; // sandy ground down by the sea, painted in strips
    for (let j = 0; j < N; j++) { if (j % 32 === 0) yield; const row = Math.round((N - 1 - j) / N * (G.h - 1)) * G.w; let from = -1; for (let i = 0; i <= N; i++) { const on = i < N && course.H[row + col[i]] < low; if (on && from < 0) from = i; else if (!on && from >= 0) { x.fillRect(from, j, i - from, 1); from = -1; } } } }
  yield; fill('scrub', c.deep); fill('wood', c.wood); fill('sand', c.waste);
  x.lineCap = 'round'; for (const [list, col, lw] of [[course.roads, '#5c5d5b', 7], [course.paths, '#8b877b', 2.6]]) { x.strokeStyle = col; x.lineWidth = lw / W * N; for (const l of list) { x.beginPath(); for (let i = 0; i < l.length; i += 2) x[i ? 'lineTo' : 'moveTo'](X(l[i]), Y(l[i + 1])); x.stroke(); } }
  yield; fill('fairway', c.fair); fill('tee', c.tee); fill('water', '#2f4a4c'); fill('green', c.green); fill('bunker', c.sand);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return course._map = { tex, lake, cv, wood: (e, n) => { const i = X(e) | 0, j = Y(n) | 0; return i >= 0 && j >= 0 && i < N && j < N && mask[j * N + i] > 128; }, X, Y, N };
}
