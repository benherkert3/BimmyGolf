// Online games on an ordinary website, with no account and no server of our own. Players' states travel through free public
// message relays (MQTT over a web socket). Both relays carry everything, so either can fail. The relays are open to anyone, so
// every message is encrypted with a key made from the game code, and rooms have scrambled names.
export const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'], MAX = 8000; const BEAT = 4000, GONE = 14000, QUIET = 16000;
const enc = new TextEncoder(), dec = new TextDecoder();
export const join = (...a) => { const o = new Uint8Array(a.reduce((n, b) => n + b.length, 0)); let i = 0; for (const b of a) { o.set(b, i); i += b.length; } return o; }, text = s => { const b = enc.encode(s); return join([b.length >> 8, b.length & 255], b); };
export const packet = (head, body) => { const n = []; let l = body.length; do { let d = l % 128; l = Math.floor(l / 128); if (l) d |= 128; n.push(d); } while (l); return join([head, ...n], body); }, rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => (b % 36).toString(36)).join('');
export class Pipe {
  constructor(url, hub) { this.url = url; this.hub = hub; this.tries = 0; this.open(); }
  open() {
    clearTimeout(this.tm); this.up = false; this.buf = new Uint8Array(0); let ws; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch { return; } ws.binaryType = 'arraybuffer'; this.heard = Date.now();
    ws.onopen = () => ws.send(packet(0x10, join(text('MQTT'), [4, 2, 0, 40], text('bg' + rand(16))))); ws.onmessage = e => { if (this.ws === ws) { this.heard = Date.now(); this.read(new Uint8Array(e.data)); } }; ws.onclose = () => { if (this.ws === ws) this.retry(); }; ws.onerror = () => { };
  }
  retry() { this.up = false; clearTimeout(this.tm); this.tm = setTimeout(() => this.open(), Math.min(8000, 600 * 2 ** this.tries++)); }
  read(b) { // packets can arrive joined together or in pieces
    b = this.buf.length ? join(this.buf, b) : b; for (; ;) { let l = 0, m = 1, i = 1, d; do { if (i >= b.length) { this.buf = b; return; } d = b[i++]; l += (d & 127) * m; m *= 128; } while (d & 128 && i < 6); if (l > 65536) return this.ws.close(); if (b.length < i + l) { this.buf = b; return; } this.got(b[0] >> 4, b.subarray(i, i + l)); b = b.slice(i + l); if (!b.length) { this.buf = b; return; } }
  }
  got(kind, b) { if (kind === 2) { if (b[1]) return this.ws.close(); this.up = true; this.tries = 0; for (const t of this.hub.rooms.keys()) this.sub(t); this.hub.ready(); } else if (kind === 3) { const n = b[0] << 8 | b[1]; this.hub.rooms.get(dec.decode(b.subarray(2, 2 + n)))?.take(b.slice(2 + n)); } else if (kind === 9) for (const r of this.hub.rooms.values()) r.say(); }
  raw(p) { if (!this.up || this.ws?.readyState !== 1) return false; this.ws.send(p); return true; }
  sub(t) { this.raw(packet(0x82, join([0, 1], text(t), [0]))); } unsub(t) { this.raw(packet(0xa2, join([0, 2], text(t)))); } pub(t, b) { this.raw(packet(0x30, join(text(t), b))); }
  // Ask for a sign of life. A socket can look open long after a phone slept or changed network, so after waking it gets only a moment to answer.
  check(woke) { const quiet = Date.now() - this.heard, s = this.ws?.readyState; if (s === undefined || s > 1 || quiet > QUIET) return this.again(); this.raw(new Uint8Array([0xc0, 0])); if (woke) { const w = this.ws, t = Date.now(); setTimeout(() => { if (this.ws === w && this.heard < t) this.again(); }, 2500); } }
  end() { clearTimeout(this.tm); const w = this.ws; this.ws = null; this.up = false; try { w?.close(); } catch { } }
  again() { const w = this.ws; this.ws = null; try { w?.close(); } catch { } this.tries = 0; this.open(); }
}
class Room { // the same calls as the other two ways to connect
  constructor(hub, topic, key) { Object.assign(this, { hub, topic, key }); this.me = rand(10); this.n = 0; this.mine = {}; this.others = new Map(); this.fns = new Set(); this.beat = setInterval(() => { this.say(); this.sweep(); }, BEAT); }
  async say(bye) { if (this.gone && !bye) return; const iv = crypto.getRandomValues(new Uint8Array(12)), body = enc.encode(JSON.stringify({ k: this.me, n: ++this.n, s: bye ? null : this.mine })); const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, body)); for (const p of this.hub.pipes) p.pub(this.topic, join(iv, c)); }
  async take(b) {
    if (this.gone || b.length < 29 || b.length > MAX) return; let m; try { m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, this.key, b.subarray(12)))); } catch { return; } if (typeof m?.k !== 'string' || m.k === this.me || !Number.isInteger(m.n)) return;
    const old = this.others.get(m.k); if (old && m.n <= old.n) return; if (m.s === null) this.others.set(m.k, { n: m.n, state: null, at: 0 }); else if (typeof m.s === 'object') { if (!old && this.others.size > 24) return; this.others.set(m.k, { n: m.n, state: m.s, at: Date.now() }); if (!old) setTimeout(() => this.say(), Math.random() * 150); } else return; this.tell();
  }
  sweep() { let hit = false; const now = Date.now(); if (now - (this.swept || now) > BEAT * 2.5) for (const p of this.others.values()) p.at = now; this.swept = now; // this device was asleep: give the others time to be heard again
    for (const p of this.others.values()) if (p.state && Date.now() - p.at > GONE) { p.state = null; hit = true; } if (hit) this.tell(); }
  tell() { for (const f of this.fns) f(); }
  async set(p) { this.mine = { ...this.mine, ...p }; for (const k in this.mine) if (this.mine[k] === null) delete this.mine[k]; await this.say(); }
  peers() { return [...this.others].filter(([, p]) => p.state).map(([key, p]) => ({ key, state: p.state })); }
  on(f) { this.fns.add(f); f(); return () => this.fns.delete(f); }
  leave() { if (this.gone) return; this.gone = true; clearInterval(this.beat); this.fns.clear(); this.say(true).finally(() => { for (const p of this.hub.pipes) p.unsub(this.topic); if (this.hub.rooms.get(this.topic) === this) this.hub.rooms.delete(this.topic); }); }
}
// A code becomes a scrambled address and a key. Slow on purpose, so codes cannot be guessed in bulk.
export async function secret(name) { const base = await crypto.subtle.importKey('raw', enc.encode('bimmygolf ' + name.toLowerCase()), 'PBKDF2', false, ['deriveBits']), bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('bimmygolf online 1'), iterations: 100000 }, base, 384)); return { topic: 'bimmygolf/1/' + Array.from(bits.subarray(0, 16), b => b.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', bits.subarray(16), 'AES-GCM', false, ['encrypt', 'decrypt']) }; }
export async function relay(urls = RELAYS) {
  if (!globalThis.crypto?.subtle || !globalThis.WebSocket) return null; const hub = { rooms: new Map(), pipes: [], ready() { } }; const ok = await new Promise(done => { hub.ready = () => done(true); hub.pipes = urls.map(u => new Pipe(u, hub)); setTimeout(done, 9000, false); }); hub.ready = () => { };
  if (!ok) { for (const p of hub.pipes) { clearTimeout(p.tm); const w = p.ws; p.ws = null; try { w.close(); } catch { } } return null; }
  const wake = () => { if (document.hidden) return; for (const p of hub.pipes) p.check(true); for (const r of hub.rooms.values()) r.say(); }; setInterval(() => { for (const p of hub.pipes) p.check(); }, 6000); document.addEventListener('visibilitychange', wake); addEventListener('online', wake); addEventListener('pageshow', wake);
  return { kind: 'relay', up: () => hub.pipes.some(p => p.up), wake, lobby: { set: async () => { }, peers: () => [], on: () => () => { }, leave() { } }, hub, join: async name => {
    const { topic, key } = await secret(name), r = new Room(hub, topic, key); hub.rooms.get(topic)?.leave(); hub.rooms.set(topic, r); for (const p of hub.pipes) p.sub(topic); return r;
  } };
}
