import * as THREE from 'three';
import { rng } from '../core/rng.js';
// One tiling noise texture drives grass detail, clouds, water ripples and edge wobble.
let tex; export function noiseTexture() {
  if (tex) return tex; const N = 256, r = rng(7), d = new Uint8Array(N * N * 4);
  for (let ch = 0; ch < 4; ch++) {
    const base = [32, 64, 128, 256][ch], acc = new Float32Array(N * N); let amp = 1, sum = 0;
    for (let f = base; f <= 256; f *= 2) { const g = Float32Array.from({ length: f * f }, () => r()), s = f / N; sum += amp;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * s, v = y * s, i = u | 0, j = v | 0, a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), i1 = (i + 1) % f, j1 = (j + 1) % f; acc[y * N + x] += amp * ((g[j * f + i] * (1 - p) + g[j * f + i1] * p) * (1 - q) + (g[j1 * f + i] * (1 - p) + g[j1 * f + i1] * p) * q); }
      amp *= .55; }
    for (let k = 0; k < N * N; k++) d[k * 4 + ch] = acc[k] / sum * 255;
  }
  tex = new THREE.DataTexture(d, N, N); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true; return tex;
}
export const shared = { uTime: { value: 0 }, uNoise: { value: null }, uWind: { value: new THREE.Vector2(1, 0) }, uBall: { value: new THREE.Vector2() } };
