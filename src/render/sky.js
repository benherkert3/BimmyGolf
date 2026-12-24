import * as THREE from 'three';
import { shared } from './noise.js';
import { CELL } from '../core/field.js';
const FN = /* glsl */`
uniform sampler2D uNoise; uniform vec3 cTop,cHor,cSun,uSun; uniform float uTime,uCloud,uHead; uniform sampler2D uSky; const float PI=3.14159265;
vec3 skyBase(vec3 d){ float h=max(d.y,0.); vec3 c=mix(cHor,cTop,1.-exp(-h*4.2)); c=mix(c,cHor*1.06,exp(-h*16.)*.6); float s=max(dot(d,uSun),0.); c+=cSun*(pow(s,5.)*.13+pow(s,40.)*.20+pow(s,400.)*.5)*(1.-uCloud*.55); return c; }`;
// Far ridges on the horizon of courses that are not by the sea: [height, how jagged, colour].
const RIDGE = { desert: [.115, 1, '#8a6a66'], heath: [.03, .1, '#5f7480'], northeast: [.045, .15, '#5a7688'], parkland: [.06, .35, '#5d7790'], coastal: [.055, .4, '#5f7890'], pines: [.03, .1, '#54727c'], redwood: [.08, .5, '#4f6f80'], fescue: [.022, .1, '#6b808c'], links: [.022, .1, '#6b808c'], sandbelt: [.04, .3, '#5f7690'], med: [.095, .8, '#7a7f96'], florida: [.012, .1, '#5b7878'] };
export function skyUniforms(l, sun, f) { const R = f && !f.mini && f.sea === undefined && !l.stars && (f.course.id === 'emirates' ? [.018, .1, '#a08a72'] : RIDGE[f.course.biome]) || [0, 0, '#000000']; const C = h => ({ value: new THREE.Color(h) }); return { uNoise: shared.uNoise, uTime: shared.uTime, cTop: C(l.top), cHor: C(l.hor), cSun: C(l.sun), uSun: { value: sun.clone() }, uCloud: { value: l.cloud }, uStar: { value: l.stars || 0 }, uRidge: { value: new THREE.Vector2(R[0], R[1]) }, cRidge: { value: new THREE.Color(R[2]) }, uHead: { value: f?.heading || 0 }, uSky: { value: none() } }; }
let blank; const none = () => { if (!blank) { blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true; } return blank; };
// ---- clouds
// Real clouds are lumps of mist with light going through them. Following the light through them for every dot on the screen would be far too
// slow, so it is done once for the whole sky and kept as a picture: how thick (r), how bright (g), and thin high streaks (b). It goes all the
// way round, with more rows near the horizon where the eye is. Every hole of the round uses the same one, turned to the right side.
const WIDE = 1.45, LIT = `precision highp float; uniform sampler2D uNoise; uniform vec3 uSun; uniform float uCloud,uSeed; varying vec2 vU; const float LOW=1., TALL=.56;
float nz(vec2 p,float l){ return textureLod(uNoise,p,l).r; }
float mist(vec3 q,float fine){ float h=(q.y-LOW)/TALL; if(h<0.||h>1.) return 0.; vec2 p=q.xz*.062+uSeed; float big=nz(p*.37+.2,3.), n=nz(p,3.)*.72+nz(p*1.93+.37,3.)*.28; n+=(big-.5)*.34;
  float lo=mix(.60,.20,smoothstep(.22,1.,uCloud)), d=(n-lo)*1.25-(h*.07+h*h*.17)*mix(1.,.55,uCloud)-(1.-smoothstep(0.,.07,h))*.10; if(d<-.06) return 0.;
  if(fine>0.){ vec2 a=vec2(q.x+q.z*.31,q.y*1.15-q.z*.17), b=vec2(q.z-q.x*.23,q.y*1.15+q.x*.13); float w=nz(a*.17,3.)+nz(b*.17+.5,3.)-1., v=nz(a*.43+.3,3.)+nz(b*.43,3.)-1.; d+=w*.20+v*.15; if(fine>1.){ float x=nz(a*1.1+.1,2.)+nz(b*1.1+.6,2.)-1.; d+=x*.085; } }
  return clamp(d*15.,0.,1.); }
void main(){ float az=vU.x*6.2831853, el=pow(vU.y,${WIDE})*1.5707963; vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el)); float up=d.y+.045; vec3 r=vec3(d.xz/up,0.);
  float T=1., L=0., t0=LOW, W=0.; float mu=dot(d,uSun); const int N=72; float jit=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  for(int i=0;i<N;i++){ float y=LOW+TALL*(float(i)+jit)/float(N); vec3 q=vec3(d.x/up*y,y,d.z/up*y); float m=mist(q,2.); if(m<=.002) continue;
    float s=0., st=.055; vec3 e=q; for(int k=0;k<5;k++){ e+=uSun*st; s+=mist(e,k<2?1.:0.)*st; st*=1.75; }
    float beam=exp(-s*13.)*.66+exp(-s*3.2)*.34, edge=1.-exp(-m*4.), h=(y-LOW)/TALL; float bright=beam*mix(.62,1.,edge)*.80+h*.22; if(uCloud>.7) bright=.42+(nz(q.xz*.012+uSeed,3.)-.5)*1.5+(nz(q.xz*vec2(.043,.030)+.3,3.)-.5)*.9+(nz(q.xz*.10,3.)-.5)*.4;
    float a=1.-exp(-m*TALL/float(N)*min(1./up,5.)*26.); L+=T*a*bright; W+=T*a; T*=1.-a; if(T<.01) break; }
  vec2 hp=d.xz/(d.y+.16), w=hp+vec2(texture2D(uNoise,hp*.05+.3).r,texture2D(uNoise,hp*.05+.8).g)*.22; float veil=texture2D(uNoise,w*vec2(.006,.013)+uSeed*1.7).r*.6+texture2D(uNoise,w*vec2(.013,.031)+uSeed).r*.4, comb=texture2D(uNoise,w*vec2(.012,.075)+.4).r*.55+texture2D(uNoise,w*vec2(.02,.12)+.1).g*.45; float ci=smoothstep(.47,.70,veil)*smoothstep(.30,.72,comb);
  gl_FragColor=vec4(1.-T,W>.001?L/W:0.,ci,1.); }`;
export class Clouds {
  constructor(r) { this.r = r; this.key = ''; this.sets = []; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.s = new THREE.Scene(); this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uNoise: shared.uNoise, uSun: { value: new THREE.Vector3() }, uCloud: { value: 0 }, uSeed: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: LIT }); this.s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m)); }
  // One strip a frame. The picture being made is never the one in use.
  *paint(l, id, big) {
    const key = id + l.az + l.el + l.cloud, had = this.sets.find(q => q.key === key); if (had) { had.used = performance.now(); return had.T.texture; }
    const W = big ? 4096 : 3072, H = big ? 1024 : 768, n = big ? 16 : 32; let q = this.sets.length < 2 ? null : this.sets.sort((a, b) => a.used - b.used)[0]; if (!q) this.sets.push(q = { T: new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }) }); q.key = ''; q.used = performance.now(); const a = l.az * Math.PI / 180, e = l.el * Math.PI / 180, u = this.m.uniforms; let sd = 7; for (const c of id) sd = (sd * 31 + c.charCodeAt(0)) % 9973; const r = this.r;
    for (let i = 0; i < n; i++) { yield 'frame'; const was = r.getRenderTarget(), auto = r.autoClear; u.uSun.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); u.uCloud.value = l.cloud; u.uSeed.value = sd / 9973 * 5; q.T.scissorTest = true; q.T.scissor.set(0, H * i / n, W, H / n); r.autoClear = false; try { r.setRenderTarget(q.T); r.render(this.s, this.cam); } finally { q.T.scissorTest = false; r.setRenderTarget(was); r.autoClear = auto; } }
    q.key = key; return q.T.texture;
  }
  lost() { for (const q of this.sets) q.key = ''; }
}
export function buildSky(u) {
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: FN + `uniform float uStar; uniform vec2 uRidge; uniform vec3 cRidge; varying vec3 vD; void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d); if(uStar>.5&&d.y>.02){ vec3 a=d*90., i=floor(a); float h=fract(sin(dot(i,vec3(12.99,78.23,37.72)))*43758.5); c+=step(.985,h)*smoothstep(.38,.0,length(fract(a)-.5))*(.5+.5*fract(h*91.))*smoothstep(.02,.25,d.y)*1.6; } c+=cSun*smoothstep(.99962,.99982,dot(d,uSun))*9.*(1.-uCloud*.8);
      if(d.y>.012){ float az0=atan(d.x,-d.z)+uHead; vec2 cu=vec2(az0/(2.*PI)+uTime*.00003,pow(asin(min(d.y,1.))*2./PI,1./${WIDE.toFixed(2)})); cu+=(texture2D(uNoise,cu*vec2(24.,9.)).ga-.5)*vec2(.0011,.0030); vec4 m=texture2D(uSky,cu);
        c=mix(c,mix(vec3(1.),cSun,.35)*mix(1.,.30,uStar),m.b*.30*(1.-uCloud*.7)*smoothstep(.03,.32,d.y));
        if(m.r>.004){ float sunny=max(dot(d,uSun),0.); vec3 sh=mix(cTop*.30+cHor*.50,cHor*.66,uCloud), li=mix(vec3(1.),cSun,.5)*mix(1.18,.95,uCloud); vec3 cc=mix(sh*mix(1.,.86,uCloud),li,smoothstep(.0,.92,m.g)*mix(1.,.62,uCloud)); cc+=cSun*pow(sunny,14.)*(1.-m.r)*.55;
          cc=mix(cc,cHor*(.35+.6*m.g)+.02,uStar*.85); c=mix(c,mix(cc,cHor*1.02,exp(-d.y*11.)*.85),m.r*smoothstep(.012,.10,d.y)); } }
      if(uRidge.x>0.){ float az=atan(d.x,-d.z)+uHead; vec2 e=vec2(cos(az),sin(az)); for(int i=0;i<3;i++){ float k=float(i), s=1.+k*.7; vec2 q=e*(.055*s)+k*.31; float big=texture2D(uNoise,q).r*.7+texture2D(uNoise,q*2.3+.2).r*.3, jag=texture2D(uNoise,q*4.1+.7).g; float h=uRidge.x*(1.-k*.27)*(smoothstep(.25,.75,big)*.9+.14+uRidge.y*(abs(jag-.5)*.5)); float lit=clamp((texture2D(uNoise,q*3.+vec2(0.,d.y*2.5)).g-.5)*1.4+.5,0.,1.); vec3 rc=mix(cRidge*(.62+.5*lit)*(.55+.45*max(uSun.y,.2)),cHor,.74-k*.17); rc=mix(rc,cHor,exp(-max(d.y,0.)*46.)*.55); c=mix(c,rc,smoothstep(h+.0016,h-.0016,d.y)*step(-.05,d.y)); } }
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m); s.frustumCulled = false; s.renderOrder = 50; return s; // last of the solid things, so nothing is spent on sky that is behind something
}
// Terrain heights as a texture, so water knows how deep it is and can fade into the shore.
function depthMap(f) { const w = f.nx + 1, h = f.nz + 1, d = new Uint16Array(w * h); for (let i = 0; i < d.length; i++) d[i] = THREE.DataUtils.toHalfFloat(f.H[i]); const t = new THREE.DataTexture(d, w, h, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
// Water for ponds that are only a few steps across, and a plain sea.
export const SKY = { pool: (u, tint, lit = 0, sea = 0) => new THREE.ShaderMaterial({ transparent: true, fog: true, side: THREE.DoubleSide, uniforms: { ...u, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uNoise: shared.uNoise, uTime: shared.uTime, uT: { value: tint }, uL: { value: lit }, uSea: { value: sea } },
  vertexShader: '#include <fog_pars_vertex>\nvarying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
  fragmentShader: FN + `
    #include <fog_pars_fragment>
    uniform vec3 uT; uniform float uL,uSea; varying vec3 vW; void main(){ vec3 v=normalize(cameraPosition-vW); vec2 q=vW.xz*mix(1.,.12,uSea); float t=uTime*.03, px=length(fwidth(q)); vec2 a=(texture2D(uNoise,q*.55+vec2(t,t*.6)).gb+texture2D(uNoise,q*.83-vec2(t*.8,-t*.5)).bg-1.)*(1.-smoothstep(.1,.9,px)); vec3 n=normalize(vec3(a.x*.22,1.,a.y*.22));
    vec3 r=reflect(-v,n); r.y=abs(r.y); float f=.03+.97*pow(1.-max(dot(n,v),0.),5.); float ca=pow(max(0.,1.-abs(a.x+a.y)*3.2),6.); vec3 c=mix(uT*(.45+.55*max(uSun.y,.3))*(.8+.5*length(cHor)*.5)+uT*uL,skyBase(r),min(f,.85)); c+=ca*(.10+uL*.2)*(cSun*.6+uT); c+=cSun*pow(max(dot(r,uSun),0.),260.)*2.5; gl_FragColor=vec4(c,mix(.80,1.,max(f,uSea)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }` }) };
export function buildWater(f, u, refl) {
  const g = new THREE.Group(), tH = { value: depthMap(f) }, seen = new Set(); g.userData.tex = tH.value; g.userData.planes = [];
  const mat = ocean => new THREE.ShaderMaterial({ transparent: true, fog: true, side: THREE.DoubleSide, defines: ocean ? { OCEAN: 1 } : {},
    uniforms: { ...u, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...refl, uNoise: shared.uNoise, uTime: shared.uTime, tH, uR: { value: new THREE.Vector4(f.x0, f.z0, f.nx * CELL, f.nz * CELL) }, uN: { value: new THREE.Vector2(f.nx + 1, f.nz + 1) }, uDeep: { value: new THREE.Color(ocean ? '#0e4660' : '#1c3a36') }, uShal: { value: new THREE.Color(ocean ? '#3d8f90' : '#4c5a36') } },
    vertexShader: '#include <fog_pars_vertex>\nvarying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: FN + `
      #include <fog_pars_fragment>
      uniform vec3 uDeep,uShal; uniform sampler2D tH,tRefl; uniform mat4 uReflM; uniform float uReflY,uReflOn; uniform vec4 uR; uniform vec2 uN; varying vec3 vW;
      vec2 rip(vec2 q,float t){ return texture2D(uNoise,q+vec2(t,t*.6)).rg+texture2D(uNoise,q*1.31-vec2(t*.8,-t*.5)+.5).gr-1.; }
      void main(){ vec3 v=cameraPosition-vW; float dist=length(v); v/=dist; vec2 q=vW.xz; float t=uTime;
      // Each ripple size fades out before it gets smaller than a pixel. That keeps distant water calm instead of sparkling.
      float px=max(length(dFdx(q)),length(dFdy(q)));
      #ifdef OCEAN
      vec2 a=rip(q*.006,t*.0045)*1.0*(1.-smoothstep(8.,40.,px))+rip(q*.031,t*.010)*.75*(1.-smoothstep(1.5,8.,px))+rip(q*.13,t*.022)*.5*(1.-smoothstep(.35,2.,px)); float amp=.17;
      #else
      vec2 a=rip(q*.028,t*.006)*.55*(1.-smoothstep(1.5,8.,px))+rip(q*.12,t*.014)*.45*(1.-smoothstep(.35,2.,px))+rip(q*.5,t*.03)*.22*(1.-smoothstep(.08,.5,px)); float amp=.075;
      #endif
      vec3 n=normalize(vec3(a.x*amp,1.,a.y*amp));
      vec2 uv=((q-uR.xy)/uR.zw*(uN-1.)+.5)/uN; float inR=step(0.,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))); float dep=mix(4.,max(vW.y-texture2D(tH,uv).r,0.),inR);
      vec3 r=reflect(-v,n); r.y=abs(r.y); float f=.022+.978*pow(1.-max(dot(n,v),0.),5.); f=min(f,mix(.92,.62,smoothstep(150.,1500.,dist)));
      vec3 sky=skyBase(r)*.94; vec4 rp=uReflM*vec4(vW,1.); vec2 ruv=rp.xy/rp.w+n.xz*mix(.28,.12,smoothstep(20.,200.,dist));
      if(uReflOn>.5&&abs(vW.y-uReflY)<.4) { sky=texture2D(tRefl,clamp(ruv,.002,.998)).rgb; if(uReflOn>1.5) sky=pow(max(sky,0.),vec3(2.2)); }
      float ab=1.-exp(-dep*1.15); vec3 body=mix(uShal,uDeep,ab)*(.55+.45*max(uSun.y,.25)); body+=uShal*max(a.x+a.y,0.)*.06;
      vec3 c=mix(body,sky,f);
      float e=mix(520.,70.,smoothstep(10.,350.,dist)); c+=cSun*pow(max(dot(reflect(-v,normalize(vec3(n.x*1.6,1.,n.z*1.6))),uSun),0.),e)*mix(5.,1.1,smoothstep(10.,350.,dist))*(1.-uCloud*.85);
      float al=max(clamp(1.-exp(-dep*3.2),0.,1.),f*smoothstep(0.,.08,dep));
      #ifdef OCEAN
      float nn=texture2D(uNoise,q*.09+t*.004).g; float wave=sin(dep*3.4+t*.75+nn*5.)*.5+.5; float foam=smoothstep(.62,.95,wave*(.55+nn*.75))*(1.-smoothstep(.25,1.5,dep))*smoothstep(.0,.05,dep); foam=max(foam,(1.-smoothstep(.02,.20,dep))*.7)*inR; float caps=smoothstep(.80,.95,texture2D(uNoise,q*.02+t*.003).g*.5+texture2D(uNoise,q*.11-t*.01).b*.5)*(1.-smoothstep(1.,5.,px))*.35;
      c=mix(c,vec3(.93,.96,.96)*(.45+.55*uSun.y+.25),clamp(foam+caps,0.,1.)*texture2D(uNoise,q*.6).a*1.3); al=max(al,foam);
      #endif
      gl_FragColor=vec4(c,al);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }` });
  const m = mat(false), add = (rings, level) => {
    const key = Math.round(rings[0][0]) + ',' + Math.round(rings[0][1]); if (seen.has(key)) return; seen.add(key);
    const pts = r => { const a = []; for (let i = 0; i < r.length; i += 2) a.push(new THREE.Vector2(r[i], r[i + 1])); return a; }, sh = new THREE.Shape(pts(rings[0])); for (const r of rings.slice(1)) sh.holes.push(new THREE.Path(pts(r)));
    const geo = new THREE.ShapeGeometry(sh).rotateX(Math.PI / 2), o = new THREE.Mesh(geo, m); o.position.y = level - .12; o.renderOrder = 2; geo.computeBoundingSphere(); g.add(o); g.userData.planes.push({ y: o.position.y, o, rings });
  };
  for (const w of f.waters) add(w.rings, w.level);
  // Lakes elsewhere on the property get real water too.
  for (const rec of f.course.polys.water || []) { const rs = rec.map(r => f.ring(r)), hs = []; for (let i = 0; i < rs[0].length; i += 2) hs.push(f.natural(rs[0][i], rs[0][i + 1])); hs.sort((a, b) => a - b); const y = hs[Math.floor(hs.length * .2)] - .35; if (f.sea === undefined || y > f.sea + .3) add(rs, y); }
  if (f.sea !== undefined) { const o = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000, 1, 1).rotateX(-Math.PI / 2), mat(true)); o.position.y = f.sea; o.renderOrder = 1; g.add(o); g.userData.planes.push({ y: f.sea, o, sea: true }); }
  return g;
}
