// Shots small enough to send: 24 bytes each. Replaying one gives the same flight on another device.
import { CLUBS } from './clubs.js';
import { clamp } from './rng.js';
import { codeOf, prankOf } from './chaos.js';
const P = .025, W = 1 / 24, S = 1 / 340, LIES = ['tee', 'fairway', 'semi', 'rough', 'deep', 'bunker', 'sand', 'green', 'fringe', 'path'], i16 = v => clamp(Math.round(v), -32767, 32767);
export const HOLED = 1, WET = 2, OUT = 4, TAPIN = 8, PICKED = 16, OPEN = 128, SIZE = 24;
export const spot = v => i16(v / P) * P; // ball positions sit on this grid, so both ends start a shot from the same place
export function snap(b) { for (const k of ['vx', 'vy', 'vz']) b[k] = i16(b[k] / S) * S; for (const k of ['wx', 'wy', 'wz']) b[k] = i16(b[k] / W) * W; return b; }
export function write(s, u = new Uint8Array(SIZE), o = 0) {
  const d = new DataView(u.buffer, u.byteOffset + o, SIZE); d.setUint16(0, s.seed); d.setUint8(2, CLUBS.findIndex(c => c.id === s.club) | (s.hex ? codeOf(s.hex) << 4 : 0)); /* the club, and the prank that hit this shot */ d.setUint8(3, Math.max(0, LIES.indexOf(s.lie))); d.setUint8(4, clamp(Math.round(s.power * 200), 0, 255)); d.setUint8(5, Math.round(s.cup * 100));
  ['vx', 'vy', 'vz'].forEach((k, i) => d.setInt16(6 + i * 2, i16(s.v[k] / S))); ['wx', 'wy', 'wz'].forEach((k, i) => d.setInt16(12 + i * 2, i16(s.v[k] / W))); d.setInt16(18, i16((s.next?.x || 0) / P)); d.setInt16(20, i16((s.next?.z || 0) / P)); d.setUint8(22, s.strokes || 0); d.setUint8(23, s.flags || 0); return u;
}
export function read(u, o = 0) {
  if (u.length < o + SIZE) throw new Error('short'); const d = new DataView(u.buffer, u.byteOffset + o, SIZE), v = {}; ['vx', 'vy', 'vz'].forEach((k, i) => v[k] = d.getInt16(6 + i * 2) * S); ['wx', 'wy', 'wz'].forEach((k, i) => v[k] = d.getInt16(12 + i * 2) * W);
  return { seed: d.getUint16(0), club: (CLUBS[d.getUint8(2) & 15] || CLUBS[0]).id, ...(d.getUint8(2) >> 4 ? { hex: prankOf(d.getUint8(2) >> 4) } : {}), lie: LIES[d.getUint8(3)] || 'fairway', power: d.getUint8(4) / 200, cup: clamp(d.getUint8(5) / 100, .5, 2), v, next: { x: d.getInt16(18) * P, z: d.getInt16(20) * P }, strokes: d.getUint8(22), flags: d.getUint8(23) };
}
export const b64 = u => { let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const un64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const toText = s => b64(write(s)), fromText = t => read(un64(t));
// ---- friend challenges: a whole round in one line of text
const pipe = async (u, T) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new T('deflate'))).arrayBuffer());
const sum = u => { let a = 1, b = 0; for (const c of u) { a = (a + c) % 65521; b = (b + a) % 65521; } return (b << 16 | a) >>> 0; };
export async function packRound(head, holes) { // holes: [[shot, …], …]
  const h = new TextEncoder().encode(JSON.stringify(head)), n = holes.reduce((a, l) => a + 1 + l.length * SIZE, 0), u = new Uint8Array(2 + h.length + n); u[0] = h.length >> 8; u[1] = h.length & 255; u.set(h, 2); let o = 2 + h.length; for (const l of holes) { u[o++] = l.length; for (const s of l) { write(s, u, o); o += SIZE; } }
  const z = await pipe(u, CompressionStream), out = new Uint8Array(z.length + 4); new DataView(out.buffer).setUint32(0, sum(z)); out.set(z, 4); return 'BG1.' + b64(out);
}
export async function openRound(text) {
  const t = String(text).replace(/\s+/g, '').match(/BG1\.([\w-]+)/); if (!t) throw new Error('That is not a challenge code.'); if (t[1].length > 60000) throw new Error('That code is too long.');
  let u; try { const r = un64(t[1]), z = r.subarray(4); if (new DataView(r.buffer).getUint32(0) !== sum(z)) throw 0; u = await pipe(z, DecompressionStream); } catch { throw new Error('Part of the code is missing. Copy all of it and try again.'); }
  const n = u[0] << 8 | u[1], head = JSON.parse(new TextDecoder().decode(u.subarray(2, 2 + n))), holes = []; let o = 2 + n; while (o < u.length && holes.length < 18) { const c = u[o++], l = []; for (let i = 0; i < c; i++) { l.push(read(u, o)); o += SIZE; } holes.push(l); } return { head, holes };
}
