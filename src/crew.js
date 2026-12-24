// The crew's weekly leaderboard. There is no server: scores are left, encrypted, on a public relay that keeps the last message of
// every player. Each phone also remembers the whole board and puts back anything that has gone missing.
import { Pipe, RELAYS, MAX, packet, join, text, secret } from './relay.js';
const enc = new TextEncoder(), dec = new TextDecoder(), KEYS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCrew = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => KEYS[b % KEYS.length]).join('');
export const okCrew = t => { const c = String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 6 ? c : null; };
export const canShare = () => !self.claude && !!globalThis.crypto?.subtle && !!globalThis.WebSocket;
export class Board {
  // on(week, player, entry) hears every score; have() gives [week, player, entry] for everything this phone knows.
  constructor(code, on, have, urls = RELAYS) { Object.assign(this, { code, on, have, urls }); this.seen = new Set(); this.ready = this.open(); }
  async open() {
    const { topic, key } = await secret('crew ' + this.code); if (this.shut) return; this.key = key; this.base = topic; const hub = { rooms: { keys: () => [topic + '/+/+'], get: t => t.startsWith(topic + '/') ? { take: b => this.take(t.slice(topic.length + 1), b) } : undefined, values: () => [] }, ready: () => { this.up = true; clearTimeout(this.tm); this.tm = setTimeout(() => this.fill(), 3500); this.onup?.(); } };
    this.pipes = this.urls.map(u => new Pipe(u, hub)); this.wake = () => { if (!document.hidden) for (const p of this.pipes) p.check(true); }; this.beat = setInterval(() => { for (const p of this.pipes) p.check(); }, 6000); document.addEventListener('visibilitychange', this.wake); addEventListener('online', this.wake);
  }
  async take(path, b) {
    if (this.shut || b.length < 29 || b.length > MAX) return; let e; try { e = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, this.key, b.subarray(12)))); } catch { return; }
    const [w, id] = path.split('/'); if (this.shut || !e || String(e.w) !== w || !/^r[a-z0-9]{8,14}$/.test(id)) return; this.seen.add(`${path} ${e.p} ${e.u}`); this.on(/^\d+$/.test(w) ? +w : w, id, e);
  }
  async put(w, id, e) { await this.ready; if (this.shut) return; const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, enc.encode(JSON.stringify(e)))), path = `${w}/${id}`; let out = false; for (const p of this.pipes) out = p.raw(packet(0x31, join(text(`${this.base}/${path}`), iv, c))) || out; if (out) this.seen.add(`${path} ${e.p} ${e.u}`); } // not connected yet: fill() sends it as soon as there is a line
  async clear(w, id) { await this.ready; for (const p of this.pipes || []) p.raw(packet(0x31, text(`${this.base}/${w}/${id}`))); }
  fill() { for (const [w, id, e] of this.have()) if (!this.seen.has(`${w}/${id} ${e.p} ${e.u}`)) this.put(w, id, e); }
  close() { if (this.shut) return; this.shut = true; clearTimeout(this.tm); clearInterval(this.beat); document.removeEventListener('visibilitychange', this.wake); removeEventListener('online', this.wake); for (const p of this.pipes || []) p.end(); }
}
