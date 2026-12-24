import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// Collects simple shapes into one mesh.
export class Kit {
  static lod = 1; // below 1, round things get fewer sides: for big scenes on phones
  static sides(n) { return Kit.lod === 1 || n < 7 ? n : Math.max(5, Math.round(n * Kit.lod)); }
  constructor() { this.l = []; this.c = new THREE.Color(); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); }
  put(g, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); g.applyMatrix4(this.m.makeRotationFromEuler(this.e.set(rx, ry, rz)).setPosition(x, y, z)); const n = g.attributes.position.count, a = new Float32Array(n * 3); this.c.set(col); for (let i = 0; i < n; i++) this.c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.l.push(g); return this; }
  box(w, h, d, col, x, y, z, rx, ry, rz) { return this.put(new THREE.BoxGeometry(w, h, d), col, x, y, z, rx, ry, rz); }
  cyl(a, b, h, col, x, y, z, n = 14, rx, ry, rz) { n = Kit.sides(n); return this.put(new THREE.CylinderGeometry(a, b, h, n), col, x, y, z, rx, ry, rz); }
  ball(r, col, x, y, z, n = 12) { n = Kit.sides(n); return this.put(new THREE.SphereGeometry(r, n, Math.max(Kit.lod < 1 ? 4 : 6, n * .7 | 0)), col, x, y, z); }
  // Takes everything from another kit, turned, sized and set down somewhere. `keep`: the other kit will be used again.
  add(o, x = 0, y = 0, z = 0, turn = 0, k = 1, keep = false) { const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)), new THREE.Vector3(k, k, k)); for (const g of o.l) { const q = keep ? g.clone() : g; q.applyMatrix4(M); this.l.push(q); } if (!keep) o.l = []; return this; }
  mesh(mat, shadow = true) { if (!this.l.length) return new THREE.Group(); const m = new THREE.Mesh(mergeGeometries(this.l), mat); for (const g of this.l) g.dispose(); m.castShadow = m.receiveShadow = shadow; return m; }
}
