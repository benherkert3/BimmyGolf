// Graphics programs, asked for before they are needed. The graphics chip makes them side by side while the game carries on; made at the
// moment something is first drawn, each one holds up the whole page.
import * as THREE from 'three';
// A busy browser may never say that a program is finished, though it is. So no wait goes on for ever, and once one has run out the next are short.
let late = false; export const soon = (p, ms = 4000) => new Promise(ok => { const t = setTimeout(() => { late = true; ok(); }, late ? Math.min(ms, 1000) : ms), end = () => { clearTimeout(t); ok(); }; Promise.resolve(p).then(end, end); });
export const ask = (r, o, cam, T, scene = null) => { const was = r.getRenderTarget(); try { r.setRenderTarget(T); return soon(r.compileAsync(o, cam, scene).catch(() => { })); } catch (e) { console.warn(e); } finally { r.setRenderTarget(was); } };
const quad = new THREE.PlaneGeometry(2, 2), group = l => { const g = new THREE.Group(); g.add(...l); return g; };
// The ones that only fill a picture: [material, where it draws to].
export const passes = (r, cam, l) => Promise.all(l.map(([m, T]) => ask(r, new THREE.Mesh(quad, m), cam, T)));
// What the light from the sky is worked out with. The maker keeps these to itself, so it goes through the motions once with nothing drawn.
export function domeParts(pmrem) {
  const G = pmrem._cubeMapGenerator, l = []; if (!G?.render) return l; const seen = new Set(); let T; G.render = (t, k, m) => { if (!seen.has(m)) { seen.add(m); l.push([m, t]); } };
  try { T = pmrem.fromScene(new THREE.Scene(), .03); } catch (e) { console.warn(e); } finally { delete G.render; } T?.dispose(); return l;
}
// Shadows are drawn with a plain material of their own, one kind for each kind of shape. The same choices as three.js makes.
const SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide }, had = new Set();
export function shadows(o) {
  const l = []; o.traverse(m => {
    if (!m.isMesh || !m.castShadow || Array.isArray(m.material)) return; const a = m.material, g = m.geometry, cut = a.alphaTest > 0 && (a.map || a.alphaMap), side = a.shadowSide ?? SIDE[a.side], own = m.customDepthMaterial, n = g.morphAttributes.position?.length || 0;
    const k = [own ? own.uuid : '', side, m.isSkinnedMesh, m.isInstancedMesh, !!m.instanceColor, n, !!(cut && a.map), !!(cut && a.alphaMap)].join(); if (had.has(k)) return; had.add(k);
    const d = own || new THREE.MeshDepthMaterial({ side, ...(cut ? { map: a.map, alphaMap: a.alphaMap, alphaTest: a.alphaTest } : {}) }); let q; if (m.isInstancedMesh) { q = new THREE.InstancedMesh(g, d, 0); q.instanceMatrix = m.instanceMatrix; q.instanceColor = m.instanceColor; } else q = m.isSkinnedMesh ? new THREE.SkinnedMesh(g, d) : new THREE.Mesh(g, d); l.push(q);
  }); return l.length ? group(l) : null;
}
