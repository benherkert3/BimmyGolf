// Finishing passes: contact shadows from depth, soft glow, colour grade. Also the mirrored view used by water.
import * as THREE from 'three'; import { MIRROR } from './terrain.js';
const quad = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  // lite: for phones. The same passes with fewer samples on smaller pictures, and colours that take half the memory.
  constructor(r, lite) {
    this.r = r; this.lite = lite; this.on = true; this.ao = this.glow = true; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh);
    const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o }); this.main = rt({ depthBuffer: true, samples: 4, ...(lite && r.extensions.has('EXT_color_buffer_float') ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : {}) }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.aoT = rt({ type: THREE.UnsignedByteType }); this.aoB = rt({ type: THREE.UnsignedByteType }); this.b = Array.from({ length: lite ? 3 : 4 }, () => rt()); this.u = Array.from({ length: lite ? 2 : 3 }, () => rt()); const taps = lite ? 7 : 12;
    const M = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: quad, fragmentShader: 'varying vec2 vUv;\n' + fragmentShader, depthTest: false, depthWrite: false }), T = () => ({ value: null }), V2 = () => ({ value: new THREE.Vector2() });
    this.mAO = M({ tD: { value: this.main.depthTexture }, uP: { value: new THREE.Matrix4() }, uI: { value: new THREE.Matrix4() }, uT: V2() }, `uniform highp sampler2D tD; uniform mat4 uP,uI; uniform vec2 uT;
      vec3 pos(vec2 u){ vec4 p=uI*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.); return p.xyz/p.w; }
      void main(){ vec3 p=pos(vUv); if(-p.z>140.){ gl_FragColor=vec4(1.); return; }
        vec3 l=p-pos(vUv-vec2(uT.x,0.)),r=pos(vUv+vec2(uT.x,0.))-p,d=p-pos(vUv-vec2(0.,uT.y)),t=pos(vUv+vec2(0.,uT.y))-p; vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(t.z)?d:t));
        float a=6.2831*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))), o=0.; float R=clamp(-p.z*.055,.16,2.6); vec2 k=R*.5*vec2(uP[0][0],uP[1][1])/-p.z;
        for(int i=0;i<${taps};i++){ float f=(float(i)+.5)/${taps}.; float b=a+float(i)*2.39996; vec2 u=vUv+vec2(cos(b),sin(b))*k*sqrt(f); vec3 q=pos(u)-p; float m=length(q); o+=max(dot(q/m,n)-.12,0.)*smoothstep(R*1.6,R*.3,m); }
        gl_FragColor=vec4(vec3(mix(clamp(1.-o/${taps}.*2.3,0.,1.),1.,smoothstep(70.,140.,-p.z))),1.); }`);
    this.mBlur = M({ tA: T(), tD: { value: this.main.depthTexture }, uT: V2(), uNF: V2() }, `uniform sampler2D tA; uniform highp sampler2D tD; uniform vec2 uT,uNF; float z(vec2 u){ float d=texture2D(tD,u).r; return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
      void main(){ float c=z(vUv),s=0.,w=0.; for(int j=-2;j<2;j++)for(int i=-2;i<2;i++){ vec2 u=vUv+(vec2(i,j)+.5)*uT; float k=max(1.-abs(z(u)-c)/(c*.03+.05),0.)+.001; s+=texture2D(tA,u).r*k; w+=k; } gl_FragColor=vec4(vec3(s/w),1.); }`);
    this.mDown = M({ tA: T(), uT: V2(), uK: { value: 0 } }, `uniform sampler2D tA; uniform vec2 uT; uniform float uK; vec3 s(vec2 o){ vec3 c=min(texture2D(tA,vUv+o*uT).rgb,vec3(12.)); if(uK>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.95,2.2,l); } return c; } void main(){ gl_FragColor=vec4((s(vec2(-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.))+s(vec2(0.))*2.)/6.,1.); }`);
    this.mUp = M({ tA: T(), tB: T(), uT: V2() }, `uniform sampler2D tA,tB; uniform vec2 uT; void main(){ vec3 c=texture2D(tA,vUv).rgb*4.; for(int j=-1;j<2;j+=2)for(int i=-1;i<2;i+=2){ c+=texture2D(tA,vUv+vec2(i,j)*uT).rgb*2.; } c+=(texture2D(tA,vUv+vec2(uT.x*1.6,0.)).rgb+texture2D(tA,vUv-vec2(uT.x*1.6,0.)).rgb+texture2D(tA,vUv+vec2(0.,uT.y*1.6)).rgb+texture2D(tA,vUv-vec2(0.,uT.y*1.6)).rgb); gl_FragColor=vec4(c/16.+texture2D(tB,vUv).rgb,1.); }`);
    this.mOut = M({ tC: { value: this.main.texture }, tAO: T(), tG: T(), uAO: { value: 1 }, uAsp: { value: 1 }, uH: { value: 0 }, uW: { value: 0 } }, `uniform sampler2D tC,tAO,tG; uniform float uAO,uAsp,uH,uW;
      void main(){ vec2 p=vUv; vec3 c; if(uH>0.){ vec2 e=vUv-.5; p+=uH*.0032*vec2(sin(vUv.y*9.+uW*1.1),cos(vUv.x*8.+uW*.9))*(1.-4.*e.x*e.x)*(1.-4.*e.y*e.y); vec2 s=e*uH*.0034*dot(e,e)*4.; c=vec3(texture2D(tC,p-s).r,texture2D(tC,p).g,texture2D(tC,p+s).b); } else c=texture2D(tC,vUv).rgb; float ao=mix(1.,texture2D(tAO,p).r,uAO); c*=mix(vec3(ao),vec3(1.),smoothstep(.6,2.5,dot(c,vec3(.33)))*.5); c+=texture2D(tG,p).rgb*(.16+.12*uH);
        vec2 q=(vUv-.5)*vec2(min(uAsp,1.),min(1./uAsp,1.)); c*=1.-dot(q,q)*.30; gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        vec3 o=gl_FragColor.rgb; float l=dot(o,vec3(.2126,.7152,.0722)); o=mix(vec3(l),o,.94+.20*uH); o=mix(o,o*o*(3.-2.*o),.10); gl_FragColor.rgb=o;
        #include <colorspace_fragment>
      }`);
  }
  size(w, h) { this.main.setSize(w, h); const s = (t, k) => t.setSize(Math.max(2, w / k | 0), Math.max(2, h / k | 0)); const a = this.lite ? 3 : 2; s(this.aoT, a); s(this.aoB, a); this.b.forEach((t, i) => s(t, 4 << i)); this.u.forEach((t, i) => s(t, 4 << i)); this.w = w; this.h = h; }
  pass(m, t) { this.mesh.material = m; this.r.setRenderTarget(t); this.r.render(this.scene, this.cam); }
  render(scene, cam) {
    const r = this.r; r.setRenderTarget(this.main); r.render(scene, cam); const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    if (this.ao) { const u = this.mAO.uniforms; u.uP.value.copy(cam.projectionMatrix); u.uI.value.copy(cam.projectionMatrixInverse); u.uT.value.set(1 / this.w, 1 / this.h); this.pass(this.mAO, this.aoT); const b = this.mBlur.uniforms; b.tA.value = this.aoT.texture; b.uT.value.set(1 / this.aoT.width, 1 / this.aoT.height); b.uNF.value.set(cam.near, cam.far); this.pass(this.mBlur, this.aoB); }
    let src = this.main; if (!this.glow) src = { texture: this.none ??= Object.assign(new THREE.DataTexture(new Uint8Array(4), 1, 1), { needsUpdate: true }) }; else { this.b.forEach((t, i) => { const u = this.mDown.uniforms; u.tA.value = src.texture; u.uT.value.set(1 / src.width, 1 / src.height); u.uK.value = i ? 0 : 1; this.pass(this.mDown, t); src = t; });
    for (let i = this.u.length - 1; i >= 0; i--) { const u = this.mUp.uniforms; u.tA.value = src.texture; u.tB.value = this.b[i].texture; u.uT.value.set(1 / src.width, 1 / src.height); this.pass(this.mUp, this.u[i]); src = this.u[i]; } }
    const o = this.mOut.uniforms; o.tAO.value = this.aoB.texture; o.tG.value = src.texture; o.uAO.value = this.ao ? 1 : 0; o.uAsp.value = this.w / this.h; this.pass(this.mOut, null); r.shadowMap.autoUpdate = auto;
  }
}
// Mirrors the scene in the nearest visible water surface. direct: the scene goes straight to the screen, without the effects pass.
// The reflection is then drawn in the same colours as the screen, so both use the same graphics programs. Building a second set
// froze phones for seconds, the first time a golfer or a cart showed up in the water. The water shader turns the colours back.
export class Mirror {
  constructor(r) { this.r = r; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }); this.cam = new THREE.PerspectiveCamera(); this.cam.layers.enable(MIRROR); this.u = { tRefl: { value: this.rt.texture }, uReflM: { value: new THREE.Matrix4() }, uReflY: { value: -1e5 }, uReflOn: { value: 0 } }; this.on = true; this.fr = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.plane = new THREE.Plane(); }
  size(w, h, k) { this.rt.setSize(Math.max(2, w * k | 0), Math.max(2, h * k | 0)); }
  render(scene, cam, planes, hide) {
    // Reflections can lag a frame behind: the ripples hide it, and each water point still looks up where it was.
    if (this.on && this.u.uReflOn.value && this.last === planes && this.every > 1 && (this.k = (this.k || 0) + 1) % this.every) return; this.last = planes;
    this.u.uReflOn.value = 0; if (!this.on || !planes?.length) return; cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let best = null, bs = 0;
    for (const p of planes) { if (!this.fr.intersectsObject(p.o) || cam.position.y < p.y + .05) continue; const b = p.o.geometry.boundingSphere, s = p.sea ? .35 : b.radius / Math.max(8, Math.hypot(b.center.x - cam.position.x, b.center.z - cam.position.z) - b.radius * .7); if (s > bs) { bs = s; best = p; } }
    // Prefer the water that actually fills the picture: test a few points on screen.
    let top = 0; for (const p of planes) { let n = 0; for (const [sx, sy, k] of [[0, -.75, 2], [-.6, -.6, 1], [.6, -.6, 1], [0, -.35, 2], [-.6, -.25, 1], [.6, -.25, 1], [-.85, -.85, 1], [.85, -.85, 1], [0, -.05, 1]]) { const v = new THREE.Vector3(sx, sy, .5).unproject(cam).sub(cam.position); if (v.y > -1e-4) continue; const t = (p.y - cam.position.y) / v.y; if (t < 0 || t > 1500) continue; if (p.sea) { n += k * .4; continue; } const x = cam.position.x + v.x * t, z = cam.position.z + v.z * t; let ins = false; for (const r of p.rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) ins = !ins; if (ins) n += k; } if (n > top) { top = n; best = p; } }
    if (!best || (!top && bs < .06)) return; const y = best.y, c = this.cam, d = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld), up = new THREE.Vector3(0, 1, 0).transformDirection(cam.matrixWorld);
    c.position.set(cam.position.x, 2 * y - cam.position.y, cam.position.z); c.up.set(up.x, -up.y, up.z); c.lookAt(c.position.x + d.x, c.position.y - d.y, c.position.z + d.z); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix);
    this.u.uReflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // Tilt the near plane onto the water so nothing below the surface shows up in the reflection.
    const pl = this.plane.setComponents(0, 1, 0, -(y - .05)).applyMatrix4(c.matrixWorldInverse), v = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = c.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(v.x) + P[8]) / P[0], (Math.sign(v.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); v.multiplyScalar(2 / v.dot(q)); P[2] = v.x; P[6] = v.y; P[10] = v.z + 1; P[14] = v.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const vis = hide.map(o => o.visible); hide.forEach(o => o.visible = false); const a = this.r.shadowMap.autoUpdate; this.r.shadowMap.autoUpdate = false; this.rt.isXRRenderTarget = this.direct; this.rt.texture.colorSpace = this.direct ? THREE.SRGBColorSpace : THREE.NoColorSpace; this.r.setRenderTarget(this.rt); this.r.render(scene, c); this.r.setRenderTarget(null); this.r.shadowMap.autoUpdate = a; hide.forEach((o, i) => o.visible = vis[i]); this.u.uReflY.value = y; this.u.uReflOn.value = this.direct ? 2 : 1;
  }
}
