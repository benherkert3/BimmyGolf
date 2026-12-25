import * as THREE from 'three';
import { buildTerrain, courseMap, NEAR } from './terrain.js';
import { Clouds, buildSky, skyUniforms, buildWater } from './sky.js';
import { buildTrees, buildBuildings } from './trees.js';
import { Golfer, tools } from './golfer.js';
import { buildFlora, buildBirds } from './flora.js'; import { buildCrowd, crowd } from './crowd.js'; import { buildTee } from './teebox.js';
import { Fx } from './fx.js';
import { Actor } from './actor.js';
import { Post, Mirror } from './post.js';
import { buildMini } from './mini.js';
import { buildNeonMesa } from './neon.js';
import { buildNorthPole } from './town.js'; import { buildRange } from './range.js';
import { noiseTexture, shared } from './noise.js'; import { ask, passes, shadows, domeParts, soon } from './warm.js';
import { LIGHT, GROUND } from './palette.js';
import { clamp, lerp, rng, smooth } from '../core/rng.js'; import { all } from '../core/steps.js';
const D = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z);
// White cover with dimples, an alignment line and a small green mark, so you can see it roll.
function ballTex() {
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
  for (let j = 1; j < 15; j++) { const v = j / 15, n = Math.max(4, Math.round(30 * Math.sin(v * Math.PI))), rx = 5.2 / Math.max(.2, Math.sin(v * Math.PI)); for (let i = 0; i < n; i++) { const u = (i + (j % 2) * .5) / n * W, y = v * H; for (const o of [-W, 0, W]) { x.fillStyle = 'rgba(70,80,95,.20)'; x.beginPath(); x.ellipse(u + o, y - .8, rx, 5.2, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.ellipse(u + o, y + 1.1, rx * .82, 4.1, 0, 0, 7); x.fill(); } } }
  x.fillStyle = '#1d7a43'; x.fillRect(70, 124, 118, 7); x.font = '800 30px Archivo, sans-serif'; x.textAlign = 'center'; x.fillText('BG', 129, 116); x.fillText('BG', 385, 138); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const touch = () => matchMedia('(pointer: coarse)').matches;
// The slow parts of setting up, one at a time. The last one handed over is the renderer.
export function* getReady(canvas) { yield noiseTexture(); yield tools(); yield new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); /* edges are smoothed in the picture that goes to the finishing pass */ }
export class World {
  constructor(canvas, r) {
    const coarse = touch(); this.quality = coarse ? 1 : 2;
    this.r = r; this.r.debug.checkShaderErrors = !!import.meta.env?.DEV; /* asking for errors makes the game wait */ Golfer.first = async g => { await Promise.race([this.begun, new Promise(ok => setTimeout(ok, 5000))]); await this.build(g.g, 6000); }; this.r.toneMapping = THREE.NeutralToneMapping; this.r.toneMappingExposure = 1.02; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.post = new Post(this.r, this.quality < 2); this.mirror = new Mirror(this.r); this.mirror.every = this.quality > 1 ? 1 : 2; this.pmrem = new THREE.PMREMGenerator(this.r);
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2('#ffffff', 0); /* there from the start, or every material is made twice */ this.cam = new THREE.PerspectiveCamera(50, 1, .12, 9000); this.cam.layers.enable(NEAR); shared.uNoise.value = noiseTexture();
    this.hemi = new THREE.HemisphereLight(); this.sun = new THREE.DirectionalLight(); this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(this.quality > 1 ? 2048 : 1024); this.sun.shadow.radius = 2.2; const s = this.sun.shadow.camera; s.left = s.bottom = -5; s.right = s.top = 5; s.near = 1; s.far = 60; this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .02; this.scene.add(this.hemi, this.sun, this.sun.target);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(.02135, 20, 14), new THREE.MeshStandardMaterial({ map: ballTex(), color: '#ffffff', roughness: .35, emissive: '#ffffff', emissiveIntensity: .12 })); this.ball.castShadow = true;
    this.golfer = new Golfer(null, { wait: true, fine: this.quality > 1 }); this.golfer.g.visible = false; this.cast = []; this.scene.add(this.ball, this.golfer.g); this.makeFlag(); this.makeTrail(); this.makeAim(); this.makeGrass(); this.makeRain(); this.makeSnow(); this.fx = new Fx(this.scene, this.quality);
    this.dpr = Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2); this.camPos = V(0, 3, 6); this.look = V(0, 0, -50); this.frames = []; this.resize(); addEventListener('resize', () => this.resize());
    // Phones can take the graphics away while another app is open. Nearly everything comes back by itself; the baked light does not.
    canvas.addEventListener('webglcontextlost', () => { this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.pmrem.dispose(); this.pmrem = new THREE.PMREMGenerator(this.r); if (this.next?.L) this.next.L.env = null; this.light?.(true); this.resize(); });
  }
  resize() { const w = innerWidth, h = innerHeight; this.snowU.uH.value = h * this.dpr / 2; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.post?.size(Math.round(w * this.dpr), Math.round(h * this.dpr)); this.mirror.size(w * this.dpr, h * this.dpr, this.quality > 1 ? .6 : .4); this.cam.aspect = w / h; this.cam.fov = w < h ? 58 : 44; this.lens(this.playing, Math.min(this.more || 0, h * .2)); this.onSize?.(); }
  // On a phone held sideways the club panel would cover the ball, so the picture moves up by the height of the panel. more: further up still, when the panel is tall.
  lens(playing, more = 0) { this.playing = playing; this.more = more; const w = innerWidth, h = innerHeight, up = this.up = playing ? (h <= 480 && w > h ? Math.min(62, h * .16) : 0) + more : 0; if (up) this.cam.setViewOffset(w, h, 0, up, w, h); else this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); }
  // If the device cannot keep up, give up one thing at a time. Whatever does not help is put back: a phone in low power mode is
  // held at 30 frames a second however little there is to draw, and should not lose its picture for nothing.
  tune(dt) {
    if (dt > .25 || this.swap) return; if (this.next && !this.next.ready && !this.next.bad) { this.frames.length = 0; return; } /* building the next hole: not a fair moment */ this.frames.push(dt); if (this.frames.length < 90) return; const avg = this.frames.reduce((a, b) => a + b) / 90; this.frames.length = 0; if (this.settled) return;
    if (this.tried) { const { undo, was } = this.tried; this.tried = null; if (avg > was * .94) { undo(); this.no = (this.no || 0) + 1; } else this.no = 0; if (this.no > 1) this.settled = true; return; }
    if (avg <= 1 / 38) return; const res = k => { const d = this.dpr; this.dpr = Math.max(.8, d * k); this.resize(); return () => { this.dpr = d; this.resize(); }; };
    // The programs that draw straight to the screen are made first, so that nothing freezes when the finishing pass goes.
    const bare = () => { const p = this.post; if (!p) return; this.swap = true; this.build(this.scene, 6000, true).then(() => { this.post = null; this.swap = false; this.frames.length = 0; }); return () => { this.post = p; this.resize(); }; };
    const steps = [() => { if (this.post?.ao) { this.post.ao = false; return () => { if (this.post) this.post.ao = true; }; } }, () => { if (this.quality < 2 && this.post?.glow) { this.post.glow = false; return () => { if (this.post) this.post.glow = true; }; } }, () => this.dpr > 1.2 && res(.82), () => { if (this.mirror.every < 3) { this.mirror.every = 3; return () => { this.mirror.every = this.quality > 1 ? 1 : 2; }; } }, () => this.dpr > .81 && res(.8), () => { if (this.mirror.on) { this.mirror.on = false; return () => { this.mirror.on = true; }; } }, () => this.quality > 1 && bare()];
    for (this.st ??= 0; this.st < steps.length; this.st++) { const undo = steps[this.st](); if (undo) { this.tried = { undo, was: avg }; if (this.st !== 2 && this.st !== 4 || this.dpr <= .81) this.st++; return; } } this.settled = true;
  }
  makeFlag() {
    const g = this.flag = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(.011, .011, 2.15, 8).translate(0, 1.07, 0), new THREE.MeshLambertMaterial({ color: '#f3f1e4' })); pole.castShadow = true;
    const cg = new THREE.PlaneGeometry(.52, .34, 12, 4).translate(.27, 1.95, 0), cm = new THREE.MeshLambertMaterial({ color: '#d8301f', side: THREE.DoubleSide, emissive: '#d8301f', emissiveIntensity: .25 });
    cm.onBeforeCompile = s => { s.uniforms.uTime = shared.uTime; s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat k=position.x; transformed.z+=sin(k*9.-uTime*7.)*.06*k*2.; transformed.y+=sin(k*7.-uTime*5.)*.025*k*2.-k*.08;'); };
    const cloth = this.cloth = new THREE.Mesh(cg, cm); cloth.castShadow = true; const hole = new THREE.Mesh(new THREE.CircleGeometry(.054, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0c0e0a', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })), rim = new THREE.Mesh(new THREE.RingGeometry(.052, .058, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#e9ead8', polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -9 })); hole.position.y = .012; rim.position.y = .013;
    { // the cup itself, seen when the camera is close
      const cup = this.cup = new THREE.Group(), wall = new THREE.CylinderGeometry(.054, .054, .13, 32, 6, true), wc = [], wp = wall.attributes.position; for (let i = 0; i < wp.count; i++) { const h = wp.getY(i) / .13 + .5, v = h > .82 ? .34 : .30 + .62 * h; wc.push(v * (h > .82 ? .75 : 1), v * (h > .82 ? .6 : 1), v * (h > .82 ? .4 : .97)); } wall.setAttribute('color', new THREE.Float32BufferAttribute(wc, 3)); wall.translate(0, -.062, 0); cup.add(new THREE.Mesh(wall, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })), new THREE.Mesh(new THREE.CircleGeometry(.054, 28).rotateX(-Math.PI / 2).translate(0, -.125, 0), new THREE.MeshBasicMaterial({ color: '#24241f' }))); cup.visible = false; g.add(cup); this.flat = [hole, rim]; }
    this.pole = new THREE.Group(); this.pole.add(pole, cloth); g.add(this.pole, hole, rim); this.scene.add(g);
  }
  // Streaks in a box that travels with the camera. The shader moves them, so they cost nothing to run.
  makeRain() {
    const n = this.quality > 1 ? 3200 : 1400, p = new Float32Array(n * 6), e = new Float32Array(n * 2), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { const q = [Math.random(), Math.random(), Math.random()]; p.set(q, i * 6); p.set(q, i * 6 + 3); e[i * 2 + 1] = 1; } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aE', new THREE.BufferAttribute(e, 1));
    this.rainU = { uTime: shared.uTime, uC: { value: V() }, uW: { value: new THREE.Vector2() } }; this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.rainU,
      vertexShader: 'attribute float aE; uniform float uTime; uniform vec3 uC; uniform vec2 uW; varying float vA; void main(){ vec3 B=vec3(22.,13.,22.), v=vec3(uW.x,-11.-3.*fract(position.x*7.3),uW.y); vec3 w=position*B+v*uTime; vec3 p=mod(w-uC+B*.5,B)-B*.5; float d=length(p.xz); vA=smoothstep(.8,2.6,d)*(1.-smoothstep(7.,11.,d))*(.35+.65*fract(position.z*5.1)); p-=v*aE*.034; vA*=1.-aE*.75; gl_Position=projectionMatrix*viewMatrix*vec4(uC+p,1.); }',
      fragmentShader: 'varying float vA; void main(){ gl_FragColor=vec4(.86,.91,.96,vA*.62); }' })); this.rain.frustumCulled = false; this.rain.visible = false; this.rain.renderOrder = 6; this.scene.add(this.rain);
  }
  // Snow falls the same way as rain: flakes in a box around the camera, drifting in the shader.
  makeSnow() {
    const n = this.quality > 1 ? 4200 : 1900, p = new Float32Array(n * 3), g = new THREE.BufferGeometry(); for (let i = 0; i < n * 3; i++) p[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.snowU = { uTime: shared.uTime, uC: this.rainU.uC, uW: this.rainU.uW, uH: { value: 800 } };
    this.snow = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.snowU, vertexShader: 'uniform float uTime,uH; uniform vec3 uC; uniform vec2 uW; varying float vA; void main(){ vec3 B=vec3(30.,15.,30.); float k=fract(position.x*7.3), a=uTime*(.7+k)+position.z*40.; vec3 w=position*B+vec3(uW.x*.5,-.75-.55*k,uW.y*.5)*uTime+vec3(sin(a),0.,cos(a*.8))*.28; vec3 p=mod(w-uC+B*.5,B)-B*.5; float d=length(p); vA=smoothstep(.7,2.2,d)*(1.-smoothstep(10.,15.,length(p.xz))); vec4 v=viewMatrix*vec4(uC+p,1.); gl_PointSize=clamp((.026+.026*fract(position.y*9.7))*projectionMatrix[1][1]*uH/-v.z,1.2,16.); gl_Position=projectionMatrix*v; }', fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(.95,.97,1.,vA*.85*smoothstep(1.,.35,d)); }' })); this.snow.frustumCulled = false; this.snow.visible = false; this.snow.renderOrder = 6; this.scene.add(this.snow);
  }
  makeTrail() {
    const n = this.tn = 420, geo = new THREE.BufferGeometry(); this.tp = new Float32Array(n * 6); this.ts = new Float32Array(n * 2); const nx = this.tnx = new Float32Array(n * 6), ix = []; for (let i = 0; i < n; i++) { this.ts[i * 2] = -1; this.ts[i * 2 + 1] = 1; if (i < n - 1) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); }
    geo.setAttribute('position', new THREE.BufferAttribute(this.tp, 3)); geo.setAttribute('next', new THREE.BufferAttribute(nx, 3)); geo.setAttribute('side', new THREE.BufferAttribute(this.ts, 1)); geo.setIndex(ix); geo.setDrawRange(0, 0);
    this.trail = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uAsp: { value: 1 }, uCol: { value: new THREE.Color('#fff3c9') }, uA: { value: .85 } },
      vertexShader: 'attribute vec3 next; attribute float side; uniform float uAsp; varying float vS; void main(){ vS=side; vec4 a=projectionMatrix*modelViewMatrix*vec4(position,1.), b=projectionMatrix*modelViewMatrix*vec4(next,1.); vec2 d=(b.xy/b.w-a.xy/a.w)*vec2(uAsp,1.); d=length(d)>1e-6?normalize(d):vec2(0.,1.); float w=max(.0052*a.w,.012); w=min(w,.0052*a.w); a.xy+=vec2(-d.y/uAsp,d.x)*side*w; gl_Position=a; }', fragmentShader: 'uniform vec3 uCol; uniform float uA; varying float vS; void main(){ gl_FragColor=vec4(uCol,uA*(1.-vS*vS)); }' })); this.trail.frustumCulled = false; this.trail.renderOrder = 4; /* over water */ this.scene.add(this.trail); this.tc = 0;
  }
  trailTint(c) { this.trail.material.uniforms.uCol.value.set(c || '#fff3c9'); this.trail.material.uniforms.uA.value = c ? 1 : .85; }
  trailClear() { this.tc = 0; this.trail.geometry.setDrawRange(0, 0); }
  trailAdd(p) {
    if (this.tc >= this.tn) { for (const a of [this.tp, this.tnx]) a.copyWithin(0, 6 * 2); this.tc -= 2; }
    const i = this.tc * 6, w = (a, o) => { a[o] = a[o + 3] = p.x; a[o + 1] = a[o + 4] = p.y; a[o + 2] = a[o + 5] = p.z; }; w(this.tp, i); w(this.tnx, i); if (this.tc) w(this.tnx, i - 6); this.tc++;
    const g = this.trail.geometry; g.attributes.position.needsUpdate = g.attributes.next.needsUpdate = true; g.setDrawRange(0, Math.max(0, this.tc - 2) * 6);
  }
  makeAim() { // landing target on the ground
    this.aim = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -30 })); this.line = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .55, depthWrite: false, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -30 })); this.aim.frustumCulled = this.line.frustumCulled = false; this.scene.add(this.aim, this.line);
  }
  setAim(p, rad) { if (!p) { this.aim.visible = false; return; } this.aim.visible = true; const P = [], I = [], n = 48, f = this.f; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832; for (const r of [rad * .82, rad]) { const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; P.push(x, Math.max(f.height(x, z), f.sea ?? -1e9) + .12, z); } if (i < n) { const b = i * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } } const g = this.aim.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); }
  setLine(pts, w = .02) { if (!pts || pts.length < 2) { this.line.visible = false; return; } this.line.visible = true; const P = [], C = [], I = []; pts.forEach((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(0, i - 1)], dx = q.x - o.x, dz = q.z - o.z, l = Math.hypot(dx, dz) || 1, a = 1 - i / pts.length * .75; for (const s of [-1, 1]) { P.push(p.x - dz / l * w * s, this.f.height(p.x, p.z) + .02, p.z + dx / l * w * s); C.push(a, a, a); } if (i < pts.length - 1) { const b = i * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }); const g = this.line.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); this.line.material.side = this.aim.material.side = THREE.DoubleSide; }
  makeGrass() {
    this.gu = { tC: { value: null }, uRect: { value: new THREE.Vector4() }, uTex: { value: new THREE.Vector2(1, 1) } };
    const P = [], N = [], C = [], I = [], r = rng(5); for (let i = 0; i < (this.quality > 1 ? 7 : 5); i++) { const a = r() * 6.28, x = (r() - .5) * .1, z = (r() - .5) * .1, l = .35 + r() * .5, w = .006, b = P.length / 3, cx = Math.cos(a), sz = Math.sin(a), h = .7 + r() * .3; P.push(x - sz * w, 0, z + cx * w, x + sz * w, 0, z - cx * w, x + cx * l * .06 + sz * w * .6, h * .55, z + sz * l * .06 - cx * w * .6, x + cx * l * .06 - sz * w * .6, h * .55, z + sz * l * .06 + cx * w * .6, x + cx * l * .2, h, z + sz * l * .2); for (let k = 0; k < 5; k++) { N.push(0, 1, 0); const v = [.55, .55, .85, .85, 1.15][k]; C.push(v, v, v); } I.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 3, b + 2, b + 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uTime = shared.uTime; s.uniforms.tC = this.gu.tC; s.uniforms.uRect = this.gu.uRect; s.uniforms.uTex = this.gu.uTex; s.uniforms.uGR = { value: this.quality > 1 ? 24 : 14 }; s.vertexShader = 'uniform float uTime,uGR; uniform sampler2D tC; uniform vec4 uRect; uniform vec2 uTex; varying float vSh;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 ip=instanceMatrix[3].xyz; vSh=texture2D(tC,(ip.xz-uRect.xy+.5)/uTex).r; { float gd=distance(ip.xz,cameraPosition.xz); transformed.y*=1.-smoothstep(uGR*.62,uGR,gd-3.); } transformed.x+=sin(uTime*2.+ip.x*1.7+ip.z)*.12*position.y*position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=1.-.84*vSh; reflectedLight.indirectDiffuse*=1.-.30*vSh;'); s.fragmentShader = 'varying float vSh;\n' + s.fragmentShader; };
    this.grassN = this.quality > 1 ? 26000 : 8000; this.grassR = this.quality > 1 ? 24 : 14; this.grass = new THREE.InstancedMesh(g, m, this.grassN); this.grass.frustumCulled = false; this.grass.receiveShadow = true; this.scene.add(this.grass);
  }
  plantGrass(c) { // blades around the ball wherever the ground is rough
    const f = this.f, r = rng(Math.round(c.x * 31 + c.z * 17)), G = GROUND[f.course.biome], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(), P = V(), up = V(0, 1, 0), a = new THREE.Color(G.rough), b = new THREE.Color(G.deep), w = new THREE.Color(G.fair), col = new THREE.Color(); let n = 0;
    for (let i = 0; i < this.grassN * 2.2 && n < this.grassN; i++) {
      const d = this.grassR * Math.pow(r(), .74), t = r() * 6.283, x = c.x + Math.cos(t) * d, z = c.z + Math.sin(t) * d, s = f.surface(x, z); let h = { rough: .075, deep: .13, semi: .035, sand: r() < .06 ? .22 : 0, fairway: d < 5 ? .011 : 0, fringe: d < 5 ? .010 : 0 }[s] || 0; if (!h || f.course.biome === 'snow' && !(s === 'fairway' || s === 'fringe')) continue; if (f.mini) { const sand = f.course.style === 'cove'; if (f.bare?.(x, z) || f.off(x, z) < .1 || sand && (Math.sin(x * 1.3 + 2) * Math.sin(z * 1.1) < .45 || r() < .7)) continue; h *= sand ? 1.5 : .6; }
      if (d < .28) h *= .35; h *= .6 + .7 * r(); Q.setFromAxisAngle(up, r() * 6.28); S.set(1.1, h, 1.1); M.compose(P.set(x, f.height(x, z) - .005, z), Q, S); this.grass.setMatrixAt(n, M); this.grass.setColorAt(n, col.copy(s === 'deep' || s === 'sand' ? b : s === 'semi' || s === 'fairway' || s === 'fringe' ? w : a).multiplyScalar(.85 + r() * .4)); n++;
    }
    this.grass.count = n; this.grass.instanceMatrix.needsUpdate = true; if (this.grass.instanceColor) this.grass.instanceColor.needsUpdate = true;
  }
  smoke = (g, dt, k, c) => this.fx.smoke(g.mouth(), g.facing(), dt, k, c);
  // Extra golfers standing around: menus, playing partners.
  join(look, base, o = {}) { const g = new Golfer(look, { fine: this.quality > 1 && !o.light }); this.scene.add(g.g); g.act = new Actor(g, base, { smoke: this.smoke, sound: o.sound }); this.cast.push(g); return g; }
  swap(g) { if (this.golfer === g) return; this.golfer.g.visible = false; this.golfer = g; }
  leave(g) { this.scene.remove(g.g); this.cast = this.cast.filter(q => q !== g); g.dispose(); }
  put(g, x, z, face) { const f = this.f, y = f.height(x, z), c = Math.cos(face), n = Math.sin(face); g.g.position.set(x, y, z); g.g.rotation.y = face; g.g.visible = true; g.under = (a, b) => { const k = g.fit.scale.x; return (f.height(x + (c * a + n * b) * k, z + (c * b - n * a) * k) - y) / k; }; }
  // Everything that stands on a hole, built in small steps. Nothing in the game changes until load() moves in.
  *raise(f, tod, fans, big) {
    if (f.work) yield* f.work; const l = LIGHT[tod], a = l.az * D - f.heading, e = l.el * D, sun = V(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)), q = this.quality, id = f.course.id, u = skyUniforms(l, sun, f), g = new THREE.Group(), L = { f, tod, l, sun, u, g, water: null, fans: null, fest: null }, put = o => { if (o) g.add(o); return o; }; yield 'hot'; if (l.cloud) u.uSky.value = yield* (this.clouds ??= new Clouds(this.r)).paint(l, id, q > 1);
    if (f.mini) { L.terrain = put(yield* buildMini(f, u, l, q)); put(buildSky(u)); return L; }
    L.terrain = put(yield* buildTerrain(f, l, sun)); put(buildSky(u)); yield; put(id === 'range' ? yield* buildBuildings(f) : buildTee(f)); yield; L.water = put(buildWater(f, u, this.mirror.u)); yield; put(yield* buildTrees(f, q)); yield; put(yield* buildFlora(f, q)); yield; if (!l.stars && tod !== 'rain' && tod !== 'fog') put(buildBirds(f, q));
    if (id === 'northpole') L.fest = put(yield* buildNorthPole(f, q)); else if (id === 'neonmesa') L.fest = put(yield* buildNeonMesa(f, q)); else if (id === 'range') L.fest = put(yield* buildRange(f, q)); else put(yield* buildBuildings(f));
    yield; L.fans = put(yield* buildCrowd(f, fans, big, q)); return L;
  }
  raze(L) { L.env?.dispose(); L.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); if (o.material && !o.material.userData.keep) o.material.dispose(); }); if (L.water) { for (const k of ['tA', 'tB', 'tC']) L.terrain.userData.u[k].value.dispose(); L.water.userData.tex.dispose(); } else L.terrain.userData.junk(); }
  // The hole after this one is built while this one is played, a few milliseconds a frame: first its shapes, then its graphics programs,
  // then everything goes to the graphics chip. When its turn comes it is simply there.
  soon(f, tod = 'midday', fans = 0, big = false) { this.forget(); return this.next = { f, tod, fans, big, work: this.raise(f, tod, fans, big) }; }
  forget() { const n = this.next; this.next = null; if (n?.L) this.raze(n.L); }
  tend(ms) {
    const n = this.next; if (!n || n.ready || n.bad) return; const t = performance.now(); try {
      if (!this.hot) this.heat(); if (n.hold && this.hot !== 2) return; n.hold = false;
      if (!n.L) { let q; do q = n.work.next(); while (!q.done && q.value !== 'frame' && !(n.hold = q.value === 'hot' && this.hot !== 2) && performance.now() - t < ms); if (q.done) n.L = q.value; return; }
      // The very first course: its light comes first, because every material is made to suit it.
      if (!this.scene.environment) { if (this.hot !== 2 || n.lit === 1) return; if (!n.lit) { n.lit = 1; const go = () => n.lit = 2; ask(this.r, this.domeSet(n.L), this.cam, this.mirror.rt).then(go, go); return; } n.L.env = this.dome(n.L); this.scene.environment = n.L.env.texture; this.scene.environmentIntensity = .55; this.begin(); return; }
      if (!n.sent) { if (n.sent === undefined) { n.sent = 0; const town = n.L.fest?.userData.town, all = [n.L.g, ...(town && !town.parent ? [town] : [])]; /* a town nobody has seen yet goes along */ Promise.all(all.map(o => this.build(o, 6000))).then(() => { n.sent = []; for (const o of all) o.traverse(m => { if (m.isMesh && m.geometry) n.sent.push(m); }); }); } return; }
      if (n.sent.length) return this.early(n.sent, ms); n.L.env ??= this.dome(n.L); n.ready = true; this.begin();
    } catch (e) { console.warn(e); n.bad = true; if (!n.L) this.next = null; }
  }
  // Behind a loading screen there is more time for it.
  async finish(n, ms = 12) { let seen = true; while (this.next === n && !n.ready && !n.bad) { this.tend(seen ? ms : 80); /* in a hidden tab nobody sees a stall */ await new Promise(ok => { const t = setTimeout(() => { seen = false; ok(); }, 60); requestAnimationFrame(() => { clearTimeout(t); seen = true; ok(); }); }); } }
  // The light that comes from the sky and the ground, for everything shiny.
  domeSet(L) {
    this.domeM ??= (() => { const s = new THREE.Scene(), sky = buildSky(Object.fromEntries(Object.entries(L.u).map(([k, v]) => [k, { value: v.value }]))), ground = new THREE.Mesh(new THREE.SphereGeometry(9, 16, 8, 0, 6.3, 1.62, 1.6), new THREE.MeshBasicMaterial({ side: THREE.BackSide })); s.add(sky, ground); return { s, sky, ground }; })(); return this.domeM.s;
  }
  dome(L) {
    this.domeSet(L); const M = this.domeM;
    for (const k in L.u) M.sky.material.uniforms[k].value = L.u[k].value; M.ground.material.color.set(GROUND[L.f.course.biome].rough).multiplyScalar(.8); return this.pmrem.fromScene(M.s, .03);
  }
  load(f, tod = 'midday', wind = { x: 0, z: 0 }, fans = 0, big = false) {
    let n = this.next; if (n && (n.f !== f || n.bad || n.tod !== tod || n.fans !== fans || n.big !== big)) { this.forget(); n = null; } this.next = null; const L = n ? n.L || all(n.work) : all(this.raise(f, tod, fans, big)), { l, sun, u } = L, was = this.now; this.now = L; // a hole that is only half done is finished here
    this.f = f; this.fresh = 1; this.tod = tod; this.sunDir = sun; this.wet = this.rain.visible = tod === 'rain'; this.snow.visible = tod === 'snow'; this.rainU.uW.value.set(wind.x * .5, wind.z * .5);
    this.hemi.color.set(l.sky); this.hemi.groundColor.set(l.gnd); this.hemi.intensity = l.hi; this.sun.color.set(l.sun); this.sun.intensity = l.si; this.scene.fog = new THREE.FogExp2(new THREE.Color(l.hor), l.fog); { const s = this.sun.shadow.camera, k = f.mini ? 7 : 5; s.left = s.bottom = -k; s.right = s.top = k; s.updateProjectionMatrix(); }
    if (was) this.scene.remove(was.g); this.level = L.g; this.terrain = L.terrain; this.water = L.water; this.fans = L.fans; this.fest = L.fest; L.fest?.userData.enter?.(); this.scene.add(L.g); if (was) this.raze(was); crowd.enter(f); // the old hole goes last, so what both use stays in memory
    if (f.mini) { this.gu.tC.value = this.clear1 ??= new THREE.DataTexture(new Uint8Array(4), 1, 1); this.clear1.needsUpdate = true; } else { const u = L.terrain.userData.u; this.gu.tC.value = u.tC.value; this.gu.uRect.value.copy(u.uRect.value); this.gu.uTex.value.copy(u.uTex.value); }
    this.light = again => { if (again) { L.env = null; if (l.cloud) { this.clouds.lost(); L.u.uSky.value = all(this.clouds.paint(l, f.course.id, this.quality > 1)); } } this.env = L.env ??= this.dome(L); this.scene.environment = this.env.texture; this.scene.environmentIntensity = .55; }; this.light();
    this.focus = null; this.fx.field(f, l); this.flag.position.set(f.pin.x, f.pin.y, f.pin.z); this.cloth.rotation.y = Math.atan2(-wind.z, wind.x || 1e-3); this.grid(0); this.setAim(null); this.setLine(null); this.trailClear();
  }
  // The range has many holes: this is the one being played now.
  movePin(p) { this.flag.position.set(p.x, p.y, p.z); this.terrain.userData.u.uPin.value.set(p.x, p.z); }
  cheer(k) { crowd.cheer(k); } groan(k) { crowd.groan(k); }
  grid(v) { this.terrain.userData.u.uGrid.value = v; }
  dye(c) { this.ball.material.color.set(c || '#ffffff'); this.ball.material.emissiveIntensity = c ? 0 : .12; }
  // The flag follows the wind, and everything lurches when something goes off.
  gust(w) { this.cloth.rotation.y = Math.atan2(-w.z, w.x || 1e-3); }
  placeBall(b) { const p = this.ball.position, dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz); if (d > 1e-5 && d < 3) this.ball.quaternion.premultiply((this.bq ??= new THREE.Quaternion()).setFromAxisAngle((this.bv ??= V()).set(dz / d, 0, -dx / d), Math.min(1.1, d / .02135))); p.set(b.x, b.y, b.z); }
  address(b, aim, club) { if (this.fans) crowd.clear(b, aim, this.fans, Math.hypot(b.x - this.f.pin.x, b.z - this.f.pin.z)); this.put(this.golfer, b.x, b.z, -aim); if (this.pre) return this.golfer.setClub(club); this.golfer.address(); this.golfer.setClub(club); }
  // Everything goes a little soft and swimmy. beer: warm instead of green.
  haze(v, tint) { if (this.hzTo === v) return; this.hzTo = v; const e = document.querySelector('#haze'); if (e) { if (v && tint) { e.style.setProperty('--h1', tint[0]); e.style.setProperty('--h2', tint[1]); } e.classList.toggle('on', !!v); } this.still ??= matchMedia('(prefers-reduced-motion:reduce)'); }
  // The golfer waits behind the ball, does something, then steps up. Any swing cuts it short.
  before(act, sound, close) { const g = this.golfer, a = new Actor(g, 'ready', { smoke: this.smoke, sound, idle: false, at: [-.82, .85], turn: -1.05 }); this.pre = a; a.close = !!close; g.sw.f = null; g.sw.ph = 0; a.next = 99; const go = () => (a.close = false, a).walk(-.78, .05, 0, () => this.stepUp(.5), 1.05); if (act) a.play(act, 1, go); else { a.play('look', 1, go); a.left = .7; a.q = []; } }
  drip(dt) { // drops landing on the ground around the camera
    if (!this.f || (this.dripT = (this.dripT || 0) + dt) < .045) return; this.dripT = 0; for (let i = 0; i < (this.quality > 1 ? 5 : 2); i++) { const a = Math.random() * 6.283, d = 2 + Math.random() * 9, x = this.camPos.x + Math.cos(a) * d, z = this.camPos.z + Math.sin(a) * d; if (this.f.inBounds(x, z)) this.fx.patter(x, this.f.height(x, z), z); }
  }
  // Where to film a special from: in front of the golfer, near enough to see the face, all of them above the buttons, and nothing in the way.
  closeUp() {
    const f = this.f, g = this.golfer, a = this.pre, T = g.g.rotation.y, c = Math.cos(T), n = Math.sin(T), [ax, az] = a.o.at, x = g.g.position.x + c * ax + n * az, z = g.g.position.z + c * az - n * ax, y = f.height(x, z), k = g.fit.scale.x, tall = innerHeight > innerWidth, t = Math.tan(this.cam.fov * D / 2), d = Math.max(.82 / (t * this.cam.aspect), 1.92 * k / (2 * t * (tall ? .5 : .55))); let best = null;
    for (const o of [.22, -.12, .55, -.45, .9, -.8, 1.3, -1.2]) for (const s of [1, .84]) { const w = T + a.o.turn + o, ux = Math.cos(w), uz = -Math.sin(w), cx = x + ux * d * s, cz = z + uz * d * s, h = f.height(cx, cz); let bad = Math.abs(o) * .3 + (1 - s) * 2 + Math.max(0, h - y - .5) * 6 + (f.inBounds(cx, cz) ? 0 : 3); for (const q of f.trees) { const px = q.x - x, pz = q.z - z, m = clamp(px * ux + pz * uz, 0, d * s + .5); if (Math.hypot(px - ux * m, pz - uz * m) < Math.min(q.r, 1.6) + .3) bad += 4; } if (!best || bad < best[0]) best = [bad, cx, cz, h, d * s]; }
    const [, cx, cz, h, r] = best; return [V(cx, Math.max(y + 1.3, h + .6), cz), V(x, y + .98 * k - (.5 - (tall ? .42 : .46)) * 2 * t * r, z), 4.2];
  }
  stepUp(sec = .22) { if (!this.pre) return; this.pre = null; this.golfer.address(sec); }
  // After the last putt: the golfer by the hole, facing the camera.
  celebrate(from, act, mood, sound) {
    const f = this.f, g = this.golfer, dx = from.x - f.pin.x, dz = from.z - f.pin.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1.7, Math.max(.9, d)), ux = dx / d, uz = dz / d, x = f.pin.x + ux * k, z = f.pin.z + uz * k; this.pre = null; const a = new Actor(g, Math.random() < .5 ? 'cane' : 'ready', { smoke: this.smoke, sound }); if (mood) a.mood = mood; g.fd = 0; g.emo = { ...a.mood }; this.put(g, x, z, Math.atan2(uz, -ux)); this.focus = V(x, f.height(x, z), z); this.nearHint = 2; const y = f.height(x, z), tall = innerHeight > innerWidth, c = tall ? 3.6 : 4.3, q = tall ? 1.1 : 1.6, cx = x - ux * c - uz * q, cz = z - uz * c + ux * q; this.want(V(cx, Math.max(y, f.height(cx, cz)) + 1.35, cz), V(x, y + (tall ? .42 : .82), z), 3.2); a.o.at = [-1.35, .1]; a.walk(0, 0, 0, () => a.play(act), 1.3); return a;
  }
  // Camera helpers: set a wanted position and look point, then glide there.
  want(p, l, k = 5) { this.wp = p; this.wl = l; this.wk = k; }
  // Graphics programs for a new course or golfer are built side by side in the background, and nothing is drawn until they are done.
  // Built one at a time as each thing is first drawn, they froze the whole game for seconds on a phone, buttons and all.
  fresh = 3; /* nothing to draw before the first course */ begun = new Promise(r => this.begin = r);
  build(o, ms, bare) {
    const r = this.r, t = r.getRenderTarget(), all = o.traverse; let p; try { r.setRenderTarget(this.post && !bare ? this.post.main : null); if (o === this.scene) o.traverse = o.traverseVisible; p = r.compileAsync(o, this.cam, o === this.scene ? null : this.scene); const s = shadows(o); if (s) p = Promise.all([p, ask(r, s, this.cam, this.mirror.rt, this.plain ??= new THREE.Scene().add(this.hemi.clone(), this.sun.clone()))]); } catch (e) { console.warn(e); } finally { if (o === this.scene) delete o.traverse; else o.traverse = all; r.setRenderTarget(t); }
    return soon(p, ms);
  }
  // What every course needs, asked for while the first one is still loading: clouds, light, finishing touches.
  heat() {
    this.hot = 1; const r = this.r, p = this.post, done = () => this.hot = 2; let all; soon(new Promise(ok => all = ok)).then(done); this.clouds ??= new Clouds(r);
    Promise.all([ask(r, this.clouds.s, this.clouds.cam, this.mirror.rt), passes(r, this.cam, domeParts(this.pmrem)), p && passes(r, p.cam, [[p.mAO, p.aoT], [p.mBlur, p.aoB], [p.mDown, p.b[0]], [p.mUp, p.u[0]], [p.mOut, null]])]).then(all, all);
  }
  // Get something ready before it is first seen: its shapes and graphics programs go to the graphics chip a piece at a time, a few
  // milliseconds a frame, by drawing each piece into a tiny picture nobody sees. All at once it would freeze the game.
  prepare(o) { o.traverse(m => { if (m.isMesh && m.geometry && !this.ahead.some(q => q.material === m.material && q.geometry === m.geometry)) this.ahead.push(m); }); }
  ahead = [];
  early(list = this.ahead, ms = 4) {
    const r = this.r, t0 = performance.now(), T = this.tiny ??= new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }), c = this.tinyCam ??= new THREE.PerspectiveCamera(), was = r.getRenderTarget(), auto = r.shadowMap.autoUpdate, sky = this.scene.background; c.layers.set(9); for (const l of this.scene.children) if (l.isLight) l.layers.enable(9);
    T.isXRRenderTarget = !this.post; T.texture.colorSpace = this.post ? THREE.NoColorSpace : THREE.SRGBColorSpace; r.shadowMap.autoUpdate = false; this.scene.background = null; try { do { const m = list.shift(); let q; if (m.isInstancedMesh) { q = new THREE.InstancedMesh(m.geometry, m.material, 0); q.instanceMatrix = m.instanceMatrix; q.instanceColor = m.instanceColor; q.count = 1; } else q = m.clone(false); q.layers.set(9); q.frustumCulled = false; q.visible = true; this.scene.add(q); try { r.setRenderTarget(T); r.render(this.scene, c); } finally { this.scene.remove(q); } } while (list.length && performance.now() - t0 < ms); } catch (e) { console.warn(e); list.length = 0; } finally { this.scene.background = sky; r.shadowMap.autoUpdate = auto; r.setRenderTarget(was); }
  }
  snap() { this.camPos.copy(this.wp); this.look.copy(this.wl); }
  behind(b, aim, dist = 4.6, h = 1.75, ahead = 40, side = .55) { const fx = Math.sin(aim), fz = -Math.cos(aim), y = this.f.height(b.x, b.z); for (let k = 0; k < 2 && this.f.height(b.x - fx * dist - fz * side, b.z - fz * dist + fx * side) > y + h * .2 + .25; k++) dist *= .86; /* a bank right behind: stand closer, not higher */ const px = b.x - fx * dist + -fz * side, pz = b.z - fz * dist + fx * side, tx = b.x + fx * ahead, tz = b.z + fz * ahead, gy = this.f.height(tx, tz); return [V(px, Math.max(this.f.height(px, pz) + h * .8, y + h), pz), V(tx, lerp(y, gy, .6) - (ahead > 20 ? .7 : 0), tz)]; }
  update(dt, t) {
    if (this.lost) return;
    shared.uTime.value = t; shared.uBall.value.set(this.ball.position.x, this.ball.position.z); this.fest?.userData.tick(t); crowd.tick(dt, this.ball.position); crowd.near(this.fans, this.camPos); if (this.wp) { const k = 1 - Math.exp(-this.wk * dt); this.camPos.lerp(this.wp, k); this.look.lerp(this.wl, k); }
    if (this.f) { const c = this.camPos, g = Math.max(this.f.inBounds(c.x, c.z) ? this.f.height(c.x, c.z) : -1e9, this.f.sea ?? -1e9) + .35; if (c.y < g) c.y = g; }
    this.cam.position.copy(this.camPos); this.cam.lookAt(this.look); if (this.jolt > 0) { this.jolt -= dt; const j = Math.max(0, this.jolt) ** 1.5; this.cam.rotation.z += Math.sin(t * 61) * .05 * j; this.cam.rotation.x += Math.sin(t * 47) * .03 * j; } if (this.snow.visible) this.rainU.uC.value.copy(this.camPos); if (this.wet) { this.rainU.uC.value.copy(this.camPos); this.drip(dt); } { const near = clamp(Math.min(this.nearHint ?? 1e9, this.cam.position.distanceTo(this.ball.position)) * .12, .2, 1.4); if (Math.abs(near - this.cam.near) > .02) { this.cam.near = near; this.cam.updateProjectionMatrix(); } }
    const d = this.cam.position.distanceTo(this.ball.position), px = .02135 / (d * Math.tan(this.cam.fov * D / 2)) * innerHeight / 2; this.ball.scale.setScalar(Math.max(1, 3 / px));
    const fd = this.cam.position.distanceTo(this.flag.position), fs = this.f?.mini ? .62 : clamp(fd / 95, 1, 3.2); this.pole.scale.set(fs, this.f?.mini ? .5 : fd > 60 ? lerp(1, fs, .55) : 1, fs); this.pole.visible = !this.hidePin; { if (this.f?.mini) this.terrain.userData.tick(dt, this.f.clock, this.cam.position, this.ball.position); const near = this.f && fd < 16; this.cup.visible = near; for (const m of this.flat) m.visible = !near; if (this.terrain) { const H = this.holeNow = Math.abs((this.hole || 1) - (this.holeNow || 1)) < .002 ? this.hole || 1 : lerp(this.holeNow || 1, this.hole || 1, 1 - Math.exp(-dt * 7)); /* drawn as wide as it counts */ this.terrain.userData.u.uCup.value = near ? .054 * H : 0; this.cup.scale.set(H, 1, H); for (const m of this.flat) m.scale.set(H, 1, H); } }
    const fo = this.focus || this.ball.position; this.sun.target.position.copy(fo); this.sun.position.copy(fo).addScaledVector(this.sunDir || V(0, 1, 0), 28); this.trail.material.uniforms.uAsp.value = this.cam.aspect;
    if (this.golfer.g.visible) this.golfer.update(dt); for (const g of this.cast) if (g.g.visible) g.update(dt); for (const g of [this.golfer, ...this.cast]) if (g.g.visible && (g.look?.odor || g.stunk)) this.fx.whiff(g, dt, this.clock = (this.clock || 0) + dt); this.fx.update(dt, this.cam, innerHeight * this.dpr);
    { const h = this.hz = (this.hz || 0) + ((this.hzTo || 0) - (this.hz || 0)) * (1 - Math.exp(-dt * 1.8)); if (this.post) { const u = this.post.mOut.uniforms; u.uH.value = h < .004 ? 0 : h; u.uW.value = this.still?.matches ? 0 : t; } }
    if (this.fresh) { if (this.fresh === 1) { this.fresh = 2; const f = this.f; this.build(this.scene, 6000).then(() => { if (this.f === f) this.fresh = 0; }); this.begin(); } return; }
    this.mirror.direct = !this.post; this.mirror.render(this.scene, this.cam, this.water?.userData.planes, [this.water, this.grass, this.rain, ...(this.quality > 1 ? [] : [this.fans, this.focus ? null : this.golfer.g]), this.trail, this.aim, this.line, ...this.fx.objs].filter(Boolean));
    if (!this.tense?.()) this.ahead.length ? this.early() : this.tend(3);
    if (this.post) this.post.render(this.scene, this.cam); else this.r.render(this.scene, this.cam);
  }
  project(p) { const v = V(p.x, p.y, p.z).project(this.cam); return { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight, ok: v.z < 1 }; }
}
