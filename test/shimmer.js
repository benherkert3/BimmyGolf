// Dev check: how much of the menu picture flips between two consecutive menu frames. Flicker shows as a high share.
import * as THREE from 'three';
export async function shimmer(id, hole, tod, angles = [0, .8, 1.6, 2.4, 3.2, 4, 4.8, 5.6], da = 6.7e-4, dt = .0167) {
  const w = window.world || window.w, { Field } = await import('/src/core/field.js'), { loadCourse } = await import('/src/courses.js'), c = await loadCourse(id), f = new Field(c, c.holes[hole]);
  w.load(f, tod, { x: 2, z: 1 }); w.golfer.g.visible = false; const W = 640, H = 400, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d', { willReadFrequently: true }), out = [];
  const shot = (a, t = 10) => { const p = f.pin; w.want(new THREE.Vector3(p.x + Math.sin(a) * 46, p.y + 13, p.z + Math.cos(a) * 46), new THREE.Vector3(p.x, p.y + 2, p.z)); w.snap(); w.update(0, t); x.drawImage(w.r.domElement, 0, 0, W, H); return x.getImageData(0, 0, W, H).data; };
  for (const a of angles) { const A = shot(a), B = shot(a + da, 10 + dt); let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 45) n++; out.push(+(n / W / H * 100).toFixed(2)); }
  return id + ' ' + out.join(' ');
}
