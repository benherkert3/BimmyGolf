// Online play. Everyone in a game shares one small object, always whole and current, so a lost message costs nothing.
// Three ways to connect: the live room of the shared Claude page, a game server running on a computer nearby, or public relays.
import { STAKES } from './core/bets.js';
import { toText, fromText } from './core/shots.js';
import { clean, slim, cleanName, HOUSE } from './core/looks.js';
import { isTeam } from './core/teams.js';
import { ORDERS, GAMES } from './core/match.js';
import { cleanCup, over } from './core/cup.js';
import { isContest, fits, BALLS } from './core/contest.js';
import { cleanPranks } from './core/chaos.js';
import { relay } from './relay.js';
const KEYS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; export const newCode = () => Array.from({ length: 4 }, () => KEYS[Math.floor(Math.random() * KEYS.length)]).join('');
export const okCode = t => { const c = String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 4 ? c : null; };
// A new id for every game: one saved per browser is the same in two open copies, and each then takes the other for itself.
export const newId = () => 'p' + Array.from(crypto.getRandomValues(new Uint8Array(6)), b => (b % 36).toString(36)).join('') + Date.now().toString(36).slice(-3);
// ---- transports: { kind, lobby, join(name) } where a room is { set(patch), peers(), on(fn), leave() }
const others = r => r.peers().filter(p => !p.sameTab).map(p => ({ key: p.peer, state: p.presence }));
// What this player shares is kept here whole, so it can be sent again if a send fails or the room has to be joined again.
function wrap(r, rejoin) {
  let mine = {}, f, bad, off, gone = false, tries = 0, tm; const push = async () => { clearTimeout(tm); try { await r.presence(mine); tries = 0; } catch (e) { console.warn('share', e?.code, e?.message); if (!gone && tries++ < 6) tm = setTimeout(push, 700 * tries); } };
  const listen = () => { off?.(); off = r.onPeers(() => f?.(), e => { if (gone) return; rejoin && ['upstream_error', 'limit_reached'].includes(e?.code) ? again(0) : bad?.(); }); };
  const again = async n => { if (gone) return; try { const q = await rejoin(); if (gone) return void q.leave?.(); r = q; listen(); push(); } catch { n < 8 ? setTimeout(again, 1000 + n * 700, n + 1) : bad?.(); } };
  return { set: p => { mine = { ...mine, ...p }; return push(); }, peers: () => others(r), on: (g, b) => { f = g; bad = b; listen(); return () => { f = null; }; }, leave: () => { gone = true; clearTimeout(tm); off?.(); return r.leave?.(); } };
}
let link; export const connect = () => link ??= open().then(l => { if (!l) link = null; return l; });
async function open() {
  if (self.claude?.use) { const r = await Promise.race([claude.use('room').catch(() => null), new Promise(ok => setTimeout(ok, 9000, null))]); if (!r) return null; const ok = await new Promise(y => { const t = setTimeout(y, 6000, false); r.onConnection(c => { if (c) { clearTimeout(t); y(true); } }, () => { clearTimeout(t); y(false); }); }); return ok ? { kind: 'room', lobby: wrap(r), join: async n => { const go = () => r.join(n.toLowerCase()); return wrap(await go(), go); } } : null; }
  try { const q = await fetch('./lan/ping', { signal: AbortSignal.timeout(2500) }); if (!q.ok || (await q.text()) !== 'bimmygolf') return relay(); } catch { return relay(); } return { kind: 'lan', lobby: await lan('lobby'), join: n => lan(n.toLowerCase()) };
}
async function lan(room) {
  const key = Math.random().toString(36).slice(2, 12), others = new Map(), fns = new Set(); let mine = {}, busy = false, again = false; const post = async () => { if (busy) { again = true; return; } busy = true; try { await fetch('./lan/state', { method: 'POST', body: JSON.stringify({ room, key, state: mine }) }); } catch { setTimeout(post, 1500); } busy = false; if (again) { again = false; post(); } };
  const es = new EventSource(`./lan/events?room=${room}&key=${key}`); es.onmessage = e => { const m = JSON.parse(e.data); if (m.all) { others.clear(); for (const [k, s] of m.all) if (k !== key) others.set(k, s); post(); } else if (m.key !== key) m.state ? others.set(m.key, m.state) : others.delete(m.key); for (const f of fns) f(); };
  await new Promise(ok => { es.onopen = ok; setTimeout(ok, 3000); }); return { set: async p => { mine = { ...mine, ...p }; for (const k in mine) if (mine[k] === null) delete mine[k]; await post(); }, peers: () => [...others].map(([k, state]) => ({ key: k, state })), on: f => { fns.add(f); f(); return () => fns.delete(f); }, leave: () => { es.close(); fns.clear(); } };
}
// ---- what other people send is checked before it is used
const LV = ['relaxed', 'standard', 'tour'];
export const TIMES = [0, 20, 30, 45, 60];
const int = (v, a, b, d) => Number.isInteger(v) && v >= a && v <= b ? v : d, pick = (v, l, d) => l.includes(v) ? v : d;
export function cleanCfg(c, idx) { if (!c || !Object.hasOwn(idx, c.course)) return null; let cup = cleanCup(c.cup, idx, cleanName); if (cup && over(cup)) cup = null; const con = !cup && isContest(c.game) && fits(c.game, idx[c.course], c.hole); return { ...(cup ? { cup } : {}), ...(con ? { hole: c.hole } : {}), ...(STAKES.includes(c.bet) && c.bet ? { bet: c.bet } : {}), ...(c.chaos && !con ? { chaos: 1 } : {}), ...(TIMES.includes(c.timer) && c.timer ? { timer: c.timer } : {}), course: c.course, holes: con ? BALLS : Math.min(int(c.holes, 1, 18, 3), idx[c.course].holes?.length || 18), tod: pick(c.tod, ['morning', 'midday', 'evening', 'overcast', 'rain', 'fog'], 'midday'), order: pick(c.order, [...ORDERS.map(o => o[0]), 'together'], 'shot'), ...(isTeam(c.game) && !con ? { by: cup ? 'stroke' : pick(c.by, ['match', 'stroke'], 'match'), pair: int(c.pair, 0, 2, 0), cpu: (Array.isArray(c.cpu) ? c.cpu : []).slice(0, 3).filter(p => HOUSE.some(h => h.id === p?.g)).map((p, i) => ({ id: 'cpu' + i, g: p.g, level: pick(p.level, LV, 'standard') })) } : {}), game: cup ? pick(c.game, ['best', 'scramble'], 'stroke') : con ? c.game : pick(c.game, GAMES.map(g => g[0]), 'stroke'), wind: { mph: Math.min(40, Math.max(0, +c.wind?.mph || 0)), angle: +c.wind?.angle || 0 }, seed: String(c.seed || 'x').slice(0, 24), who: Array.isArray(c.who) ? c.who.slice(0, 4).map(String) : null }; }
export function cleanPlay(n) { if (!n || !Array.isArray(n.recs) || !Array.isArray(n.card)) return null; try { return { ...(n.pr ? { pr: cleanPranks(n.pr) } : {}), r: +n.r || 0, k: int(n.k, 0, 17, 0), over: !!n.over, card: Array.from(n.card.slice(0, 18), v => int(v, 1, 9999, null)), side: Array.from(Array.isArray(n.side) ? n.side.slice(0, 18) : [], v => int(v, -1, 1, 0)), recs: n.recs.slice(0, 20).map(fromText), ...(Array.isArray(n.cpu) ? { cpu: n.cpu.slice(0, 3).map(q => ({ id: String(q.id).slice(0, 6), card: Array.from(q.card.slice(0, 18), v => int(v, 1, 99, null)), recs: q.recs.slice(0, 20).map(fromText) })) } : {}) }; } catch { return null; } }
const cleanSay = y => y && Number.isFinite(y.n) ? { n: y.n, e: int(y.e, 0, 40, -1), t: int(y.t, 0, 40, -1) } : null;
export class Game {
  constructor(link, code, idx, id) { this.link = link; this.code = code; this.idx = idx; this.id = id || newId(); this.fns = new Set(); this.known = new Map(); this.go = 0; this.round = 0; }
  async enter(me, host) { this.host = !!host; this.room = await this.link.join('g-' + this.code); this.me = me; this.off = this.room.on(() => this.changed(), () => this.lost?.()); this.beat = setInterval(() => this.changed(), 4000); this.awake = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then(l => { this.left ? l.release() : this.lock = l; }).catch(() => { }); }; this.awake(); document.addEventListener('visibilitychange', this.awake); // a phone that sleeps drops out of the game
     await this.room.set({ v: 1, id: this.id, name: me.name, look: slim(me.look), level: me.level, host: this.host || null, t: Date.now(), rid: me.rid || null, lob: true }); return this; }
  dress(look) { this.me.look = look; this.room.set({ look: slim(look) }); }
  open(cfg) { this.cfg = cfg; this.room.set({ cfg, go: null }); this.link.lobby.set({ open: { code: this.code, name: this.me.name, course: cfg.course, holes: cfg.holes } }); }
  begin(who, o = {}) { this.cfg = { ...this.cfg, ...o, who }; this.go = Date.now(); this.link.lobby.set({ open: null }); this.room.set({ cfg: this.cfg, go: this.go, lob: null }); }
  // Whoever is left takes over when the host has gone; if two end up hosting, the lower id keeps it.
  lead(on) { this.host = on; this.room.set({ host: on || null, cfg: on ? this.cfg : null, go: null }); }
  send(s) { this.last = s; this.room.set({ play: { r: this.go, k: s.k, ...(s.pr?.length ? { pr: s.pr } : {}), over: s.over, card: s.card, ...(s.side?.some(Boolean) ? { side: Array.from(s.side, v => v || 0) } : {}), recs: s.recs.map(toText), ...(s.cpu ? { cpu: s.cpu.map(q => ({ id: q.id, card: Array.from(q.card, v => v ?? null), recs: q.recs.map(toText) })) } : {}) } }); }
  changed() { const now = performance.now(), here = new Set(), asleep = now - (this.last_ || now); this.last_ = now; if (asleep > 12000 || this.link.up && !this.link.up()) for (const p of this.known.values()) p.seen = now; // time without a signal of our own is not held against the others
    this.twin = false; const L = this.room.peers().map(p => p.state).filter(s => s && s.v === 1 && typeof s.id === 'string'), newest = new Map(); for (const s of L) if (!((newest.get(s.id)?.t || 0) > s.t)) newest.set(s.id, s); for (const s of newest.values()) { if (s.id === this.id) { this.twin = true; continue; } const id = s.id.slice(0, 16), was = this.known.get(id), raw = JSON.stringify(s.look), rawPlay = JSON.stringify(s.play); here.add(id); /* most news repeats what is known already: only what changed is read again */ this.known.set(id, { id, name: cleanName(s.name), look: was && raw === was.raw ? was.look : clean(s.look), raw, rawPlay, level: LV.includes(s.level) ? s.level : 'standard', host: !!s.host, go: +s.go || 0, cfg: s.host ? cleanCfg(s.cfg, this.idx) : null, newer: !!s.host && typeof s.cfg?.course === 'string' && !Object.hasOwn(this.idx, s.cfg.course), play: was && rawPlay === was.rawPlay ? was.play : cleanPlay(s.play), say: cleanSay(s.say), rid: typeof s.rid === 'string' ? s.rid.slice(0, 16) : '', lob: !!s.lob || !s.rid, seen: now, bye: !!s.bye, here: !s.bye }); if (s.bye) here.delete(id); } for (const [id, p] of this.known) p.here = here.has(id); for (const f of this.fns) f(); }
  on(f) { this.fns.add(f); return () => this.fns.delete(f); }
  get others() { return [...this.known.values()]; }
  get boss() { const l = this.others; return this.host ? { id: this.id, cfg: this.cfg, here: true } : l.find(p => p.host && p.here) || l.find(p => p.host && !p.bye); }
  leave() { this.left = true; document.removeEventListener('visibilitychange', this.awake); this.lock?.release().catch(() => { }); clearInterval(this.beat); this.off?.(); this.fns.clear(); this.link.lobby.set({ open: null }); const r = this.room; if (r) Promise.race([r.set({ bye: 1 }), new Promise(ok => setTimeout(ok, 800))]).catch(() => { }).finally(() => r.leave()); } // saying goodbye first tells the others not to wait
}
export const openGames = (lobby, idx) => lobby.peers().map(p => p.state?.open).filter(o => o && okCode(o.code) && Object.hasOwn(idx, o.course)).map(o => ({ code: okCode(o.code), name: cleanName(o.name), course: o.course, holes: int(o.holes, 1, 18, 3) }));
// ---- short codes for challenges, kept in the page's shared database when it lets this person save
const db = async () => self.claude?.use ? Promise.race([claude.use('db').catch(() => null), new Promise(ok => setTimeout(ok, 6000, null))]) : null;
export async function postChallenge(text, head) { try { const d = await db(); if (!d) return null; const code = newCode(); await d.doc('challenges/' + code).set({ text, name: head.name, course: head.course, holes: head.holes, par: head.par, at: Date.now() }); return code; } catch { return null; } }
export async function getChallenge(code) { const d = await db(); if (!d) return null; const s = await d.doc('challenges/' + code).get(); return s.exists ? s.data().text : null; }
export async function listChallenges(idx) { try { const d = await db(); if (!d) return []; const s = await d.collection('challenges').orderBy('at', 'desc').limit(12).get(); return s.docs.map(q => ({ code: okCode(q.id), ...q.data() })).filter(c => c.code && Object.hasOwn(idx, c.course)).map(c => ({ code: c.code, name: cleanName(c.name), course: c.course, holes: int(c.holes, 1, 18, 3), par: int(c.par, -60, 120, 0) })); } catch { return []; } }
