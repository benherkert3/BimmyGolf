// Runs a round for several players: people sharing this device, people online, and ghosts from a challenge.
import { Golfer } from './render/golfer.js';
import { Actor } from './render/actor.js';
import { Rivals, COLOURS } from './render/rivals.js';
import { LEVELS } from './play.js';
import { nextUp, honours, decided } from './core/match.js';
import { HOLED, OPEN, PICKED, TAPIN } from './core/shots.js';
import { vapes } from './core/looks.js';
import { SPECIAL, spent, move } from './core/special.js';
import * as Ch from './core/chaos.js';
import { audio } from './audio.js';
import { Ride } from './ride.js';
import * as Con from './core/contest.js';
import * as Bets from './core/bets.js';
import * as T from './core/teams.js';
import { matchPlay } from './core/match.js';
import { MOVES, PHRASES } from './rivals.js';
const $ = s => document.querySelector(s), IDLE = ['cane', 'both', 'pocket', 'easy'];
const fresh = p => ({ strokes: 0, done: false, ball: p, stats: { fw: null, gir: false, putts: 0, drive: 0 }, seen: 0, recs: [] });
// One letter each for the circles; two when two people would share it.
export function initials(names) { const up = s => s.toUpperCase(), one = names.map(n => up([...n][0] || '?')); return names.map((n, i) => { const same = names.filter((_, j) => one[j] === one[i]); if (same.length < 2) return one[i]; const num = n.match(/ (\d+)$/); if (num) return one[i] + num[1]; const c = [...n]; for (let k = 1; k < c.length; k++) if (/\S/.test(c[k]) && !same.some(m => m !== n && [...m][k] === c[k])) return one[i] + c[k].toLowerCase(); return one[i]; }); }
export class Party {
  // kind 'cpu': the computer plays for them, on this device. In 2v2 every player has a team, 0 or 1.
  // o: { players: [{ id, name, look, level, kind: 'me' | 'cpu' | 'far' | 'ghost', holes? }], order: 'shot' | 'hole' | 'together', game, handoff(p, go), onHole(), onChange(), send(state), resume }
  constructor(play, o) {
    Object.assign(this, o); this.back = this.back0 = !!o.resume; this.sent = []; this.serial = 0; if (T.isTeam(this.game) && this.players.length === 4) { const s = T.sides(this.pairing); this.team = this.game; this.players.forEach((p, i) => p.team = s[i]); this.T = []; } this.play = play; this.w = play.w; this.hud = play.hud; this.me = this.players.filter(p => p.kind === 'me'); this.cards = this.players.map(p => p.card = p.card || []); this.players.forEach(p => { p.side ??= []; p.sp ??= []; }); this.rivals = new Rivals(this.w, $('#names')); this.players.forEach((p, i) => { p.i = i; p.colour = COLOURS[i % 4]; this.rivals.add(p.id, p.name, p.colour); }); this.last = null; this.own = this.w.golfer; this.contest = Con.isContest(this.game) ? this.game : null; if (this.contest) { this.rivals.add('mark', '', '#7dffc0'); this.chaos = 0; } if (this.players.filter(p => p.kind !== 'ghost').length < 2) this.chaos = 0; for (const p of this.players) { p.hand ??= []; p.hexes = []; }
  }
  async ready() { // build everyone before the first tee
    const real = this.players.filter(p => p.kind !== 'ghost' && (this.order !== 'together' || p.kind === 'me')); await Promise.all(real.map(async p => { const g = p.g = new Golfer(p.look, { fine: this.w.quality > 1 && real.length < 3 }); g.g.visible = false; this.w.scene.add(g.g); await g.ready; }));
    $('#party').hidden = false; $('#btnTalk').hidden = !this.talk; $('#btnPrank').hidden = !this.chaos; this.board();
  }
  // ---- play money
  money(n = this.k + (this.sheet && this.allIn ? 1 : 0)) { const s = this.players.map(p => p.side); return Bets.settle(this.view().cards, this.team ? T.foldSides(this.players, s) : s, this.bet || 0, n); }
  // ---- the shot timer. On your own phone it plays the shot when time is up; on the others it only shows how long you have left.
  time(mine) { this.clk = this.timer ? { t: this.timer, mine } : null; }
  // The clock is a ring round whoever is up, and a number in it for the last five seconds.
  ring() { const e = $('#plates'), c = this.clk, on = !!c && !this.sheet && !this.over && !this.ended && c.t > 0, p = on ? Math.ceil(c.t / this.timer * 60) / 60 : 0, k = `${on} ${p} ${Math.ceil(c?.t || 0)}`; if (k === this.rk) return; this.rk = k; e.classList.toggle('timed', on); e.classList.toggle('soon', on && c.t <= 5); if (on) { e.style.setProperty('--p', p); e.style.setProperty('--s', Math.ceil(c.t)); } }
  count(dt) {
    const e = $('#clock'), c = this.clk, P = this.play; this.ring(); if (!c || this.sheet || this.over || this.ended) { if (!e.hidden) e.hidden = true; return; } if (!this.w.fresh && !(P.lit && this.w.pre)) c.t -= dt; /* a special takes as long as it takes */ const s = Math.max(0, Math.ceil(c.t)), k = `${s}`; e.hidden = !c.mine && c.t <= 0;
    if (e.textContent !== k) { e.textContent = k; e.classList.toggle('soon', s <= 5); if (c.mine && s <= 5 && s) audio.mark(); } if (!c.mine || c.t > 0) return; if (P.state === 'swing') { if (c.t > -2.5) return; P.swingCancel(); } this.onTime?.(); if (P.state !== 'aim') return; this.clk = null; if (P.zoom) { P.zoom = 0; this.hud.zoomed(0); } P.auto('relaxed', true); this.hud.toast('Time is up');
  }
  // ---- chaos mode. Whoever owns a golfer looks after their pranks: the ones they hold, and the ones coming to them.
  get prankster() { return this.up?.kind === 'me' ? this.up : this.held || this.me[0]; }
  // Two to start with, then one a hole, and two for whoever did worst on the last one.
  dealt() { if (!this.chaos) return; const mini = this.play.f.mini, l = this.players; for (const p of l) { if (p.kind !== 'me' && p.kind !== 'cpu') continue; if (this.back) continue; const had = p.hand.length; Ch.deal(p.hand, Ch.due(this.k, l.filter(q => !q.gone && q.kind !== 'ghost').indexOf(p), l.filter(q => !q.gone && q.kind !== 'ghost').map(q => q.card)), mini); p.fresh = p.hand.slice(had); } this.back = false; this.tally(); }
  tally() { const e = $('#btnPrank'); if (this.chaos) e.lastElementChild.textContent = this.prankster?.hand.length || 0; }
  marks(p) { return this.players.filter(q => q !== p && q.kind !== 'ghost' && !q.gone && !(this.team && q.team === p.team)); }
  open(q) { return !q.hexes.length && !q.now; } /* one at a time for everybody */
  tell(by, to, id) { this.serial = Math.max(this.serial + 1, Math.floor(Date.now() / 1000) - 17e8); this.sent.push([this.serial, id ? Ch.codeOf(id) : Ch.BLOCK, to.id, by.id]); this.sent = this.sent.slice(-10); this.share(); }
  // p plays a prank on q. On yourself it is the umbrella.
  prank(p, id, q) {
    const i = p.hand.indexOf(id), self = Ch.PRANKS[id].on === 'self'; if (!this.chaos || this.over || i < 0 || !self && (!this.marks(p).includes(q) || !this.open(q))) return false; p.hand.splice(i, 1); this.tally();
    if (self) { p.brolly = true; if (p.kind === 'me') this.hud.toast('Umbrella up. The next prank bounces off'); return true; } this.tell(p, q, id); this.land(p, q, id); return true;
  }
  // A prank arrives, from this device or another. The owner of the golfer decides whether it gets through.
  land(p, q, id) {
    const mine = q.kind === 'me' || q.kind === 'cpu', P = Ch.PRANKS[id]; if (mine && q.brolly) { q.brolly = false; this.tell(q, p, null); this.hud.toast(`${q.name}'s umbrella stopped a ${P.name.toLowerCase()} from ${p.name}`); return; }
    q.hexes.push({ id, by: p.name }); const now = q === (this.order === 'together' ? this.me[0] : this.up) && mine && this.play.state === 'aim' && !this.play.viewing && !this.play.hex; if (now) this.brew(q); if (!q.now) { this.hud.toast(q.kind === 'me' && this.me.length < 2 ? `${p.name} has a surprise for you` : `${p.name} played a prank on ${q.name}`); audio.click(); }
    if (q.kind === 'me' && p.kind !== 'me') this.emote(p, 'laugh');
  }
  // The first prank waiting that suits this shot takes hold.
  brew(q) { if (!this.chaos) return; const P = this.play, putt = !!P.f.mini || P.putting; if (!q.now) { const i = q.hexes.findIndex(h => Ch.suits(h.id, putt)); if (i < 0) return; q.now = q.hexes.splice(i, 1)[0]; } const { id, by } = q.now, p = Ch.PRANKS[id]; P.curse(id, by); if (q.kind === 'me') { if (id === 'gust' || id === 'cloud') audio.ritual('gust'); else if (!p.hush) audio.boing(); } }
  // The computer enjoys this too, once in a while, before its own shot.
  scheme(p) { if (!this.chaos || !p.hand.length || Math.random() > .4) return; const l = this.marks(p).filter(q => this.open(q)), t = Ch.victim(l.map(q => ({ q, score: q.card.reduce((a, v) => a + (v || 0), 0) }))), id = p.hand[Math.floor(Math.random() * p.hand.length)]; if (Ch.PRANKS[id].on === 'self' ? !p.brolly : t) this.prank(p, id, t?.q); }
  // News from another device. first: what happened before this device was listening is only noted.
  gossip(p, l, first) { for (const e of l) { if (e.n <= (p.heard || 0)) continue; p.heard = e.n; if (first) continue; const to = this.players.find(q => q.id === e.to), by = this.players.find(q => q.id === e.by), id = Ch.prankOf(e.i); if (!to || !by || !(by === p || by.owner === p.id)) continue; if (id) { if (this.marks(by).includes(to) && Ch.PRANKS[id].on !== 'self' && to.hexes.length < 3) this.land(by, to, id); } else { by.hexes.shift(); if (to.kind === 'me') this.hud.toast(`${by.name} had an umbrella up`); } } p.heard ??= 0; }
  // Who is competing and how it is scored: four players on their own, or two teams.
  view() { return this.team ? { game: this.by === 'stroke' ? 'stroke' : 'match', ...T.fold(this.players, this.cards) } : { game: this.game, players: this.players, cards: this.cards }; }
  mate(p) { return this.team ? this.players.find(q => q !== p && q.team === p.team) : null; }
  // Double or nothing: offered once a hole, on a putt of five feet or more.
  canCall() { const P = this.play, p = this.up || this.me[0]; return !!this.bet && !this.contest && !this.over && P.state === 'aim' && P.putting && p?.kind === 'me' && !p.side[this.k] && P.dist > 1.5 && this.players.some(q => q !== p && !q.gone); }
  call() { const p = this.up || this.me[0]; if (!this.canCall()) return; p.call = !p.call; this.say(p.call ? `Hole it and each pays ${Bets.cash(this.bet)}. Miss and you do.` : null, 4200); return p.call ? p : null; }
  betBtn() { const e = $('#btnBet'), p = this.up || this.me[0], on = this.canCall(), k = `${on} ${!!p?.call}`; if (this.bk === k) return; this.bk = k; e.hidden = !on; e.textContent = p?.call ? `On for ${Bets.cash(this.bet)}` : 'Double or nothing'; e.setAttribute('aria-pressed', !!p?.call); }
  end() {
    if (this.ended) return; this.park(); this.ended = true; clearTimeout(this.tm); clearInterval(this.poll); this.rivals.clear(); this.w.swap(this.own); this.own.g.visible = false; for (const p of this.players) if (p.g) { this.w.cast = this.w.cast.filter(q => q !== p.g); this.w.scene.remove(p.g.g); p.g.dispose(); } this.w.ahead.length = 0; $('#chat').replaceChildren(); $('#party').classList.remove('brief'); for (const p of this.players) { if (p.guest) { this.w.leave(p.guest); p.guest = null; } } this.clk = null; this.ring(); this.hud.root.classList.remove('mates'); $('#plates').replaceChildren(); $('#plates').classList.remove('choose'); $('#party').hidden = $('#turn').hidden = $('#btnBet').hidden = $('#clock').hidden = $('#btnTalk').hidden = $('#btnPrank').hidden = true;
  }
  get k() { return this.play.k; }
  hole(play) {
    const f = play.f; for (const p of this.players) { p.st = fresh({ ...f.teePos }); if (p.g) this.rest(p); } this.rivals.field(f, play.wind, play.o.course.green); if (this.top) { this.rivals.set('mark', this.top.ball); this.rivals.l.get('mark').e.firstChild.textContent = `${this.players.length > 1 ? `${this.top.name}: ` : 'Best: '}${Con.text(this.contest, this.top.v)}`; } this.sheet = false; this.last = null; this.first = honours(this.cards, this.k); if (this.team) { const o = this.lead = honours(this.view().cards, this.k); if (this.team === 'best') this.first.sort((a, b) => o.indexOf(this.players[a].team) - o.indexOf(this.players[b].team)); this.T = [0, 1].map(() => ({ n: 0 })); } this.over = false; this.say(null);
    for (const p of this.players) if (p.kind === 'ghost') p.st.recs = p.holes[this.k] || []; else if (p.kind === 'far') this.absorb(p, true); if (this.resume) { const R = this.resume; this.resume = null; for (const p of this.players) if (R[p.id]?.length) { p.st.recs = R[p.id]; for (const r of p.st.recs) this.apply(p, r); } } for (const p of this.players) p.sp[this.k] = spent(p.st.recs); /* special swings used, hole by hole */ this.pair(true); this.dealt(); this.share(); this.board(); this.warm();
  }
  // ---- 2v2 scramble: after both partners have hit, both carry on from the better ball
  pair(quiet) {
    if (this.team !== 'scramble') return; const f = this.play.f, left = q => T.toGo(f.mini ? f.left?.(q.x, q.z) ?? Math.hypot(f.pin.x - q.x, f.pin.z - q.z) : Math.hypot(f.pin.x - q.x, f.pin.z - q.z), f.mini ? '' : f.surface(q.x, q.z), f.mini);
    for (const t of [0, 1]) {
      const l = this.players.filter(p => p.team === t), was = this.T[t], ahead = l.find(p => p.st.passed); if (was.done) continue;
      const q = ahead ? { ...was, done: true, strokes: ahead.card[this.k], ball: { ...f.pin }, wait: [], half: false } : T.scramble(l.map(p => { if (p.gone) p.st.sit = true; return { out: p.st.sit, shots: p.st.recs.slice(0, p.kind === 'far' ? p.st.seen : undefined).filter(r => r.next && !(r.flags & OPEN)).map(r => ({ s: r.strokes, done: !!(r.flags & HOLED), left: left(r.next), ball: { x: r.next.x, z: r.next.z, y: f.height(r.next.x, r.next.z) } })) }; }), { ...f.teePos }); this.T[t] = q; q.l = l;
      if (q.done) { for (const p of l) { p.st.done = true; p.st.strokes = q.strokes; p.card[this.k] = q.strokes; } } else if (q.n > (was.n || 0)) { for (const p of l) { p.st.strokes = q.strokes; p.st.ball = { ...q.ball }; } if (!quiet && l.length > 1 && !l.some(p => p.st.sit)) this.use = `${l[q.from].name}'s ball is the one`; }
    }
  }
  // Best ball: once a partner has a score you cannot beat, you pick up.
  spare() { if (this.team !== 'best' || this.order === 'together') return; for (const p of this.players) { const m = this.mate(p); if (p.st.done || !p.st.strokes || !m.st.done || m.gone || !(m.card[this.k] <= p.st.strokes + 1)) continue; p.st.done = true; p.card[this.k] = this.play.h.par + 5; this.rivals.set(p.id, null); this.use = `${p.name} picks up. ${m.name}'s ${m.card[this.k]} counts`; } }
  // The next player in a scramble: finish the shot the team is on, then the team further away.
  mates() {
    const f = this.play.f, S = this.T; let t = S.findIndex(q => q.half && !q.done && q.wait.length); if (t < 0) t = nextUp(S.map(q => ({ strokes: q.strokes, done: q.done, out: !q.done && !q.wait.length, dist: Math.hypot(q.ball.x - f.pin.x, q.ball.z - f.pin.z) })), this.order, this.lead); if (t < 0) return -1;
    const q = S[t], w = q.wait.length > 1 ? q.wait[(this.k + q.n) % 2] : q.wait[0], p = q.l[w]; p.st.ball = { ...q.ball }; p.st.strokes = q.strokes; return p.i;
  }
  // ---- turns
  turn() {
    if (this.ended || this.over) return; this.pair(); this.spare(); const f = this.play.f, st = this.players.map(p => ({ strokes: p.st.strokes, done: p.st.done, out: p.gone || p.kind === 'ghost', dist: Math.hypot(p.st.ball.x - f.pin.x, p.st.ball.z - f.pin.z) })); let i;
    if (this.order === 'together') { const m = this.me[0].i; i = st[m].done ? -1 : m; } else i = this.team === 'scramble' ? this.mates() : nextUp(st, this.order, this.first); const use = this.use; this.use = null; if (i < 0) return this.finish();
    const p = this.players[i], new_ = this.last !== p; this.up = p; this.board(); this.scene(p); if (p.kind === 'far') { this.news = use; return this.follow(p); }
    const go = () => { if (this.ended) return; this.last = p; this.load(p); this.play.setup(); const cpu = p.kind === 'cpu'; this.brew(p); this.tally(); if (cpu) { this.scheme(p); this.play.auto(p.level); } else if (p.fresh?.length && !p.now) { this.hud.toast(p.fresh.length > 1 ? `New pranks: ${p.fresh.map(k => Ch.PRANKS[k].name).join(' and ')}` : `New prank: ${Ch.PRANKS[p.fresh[0]].name}`); } p.fresh = null; if (!cpu) this.time(true); this.say(use, 3200); }; if (new_ && p.kind === 'me' && this.me.length > 1 && this.handoff && this.held !== p) { this.play.state = 'wait'; this.play.hud.show(false); this.look(p); this.handoff(p, () => { this.held = p; go(); }); } else go();
  }
  load(p) { const P = this.play, s = p.st; this.w.swap(p.g); P.L = p.kind === 'cpu' ? { ...LEVELS.standard, wind: true } : LEVELS[p.level] || LEVELS.standard; P.o.level = p.level; P.ball = { ...s.ball }; P.strokes = s.strokes; P.stats = s.stats; P.recs = s.recs; P.o.vape = vapes(p.look.id); P.sour = p.sour; P.since = p.since; P.spent = p.sp.reduce((a, n) => a + (n || 0), 0); this.waft(p); }
  // Necco's cloud: whoever swings next against him does it in there. waft: put it round the golfer who is up.
  waft(p) { const P = this.play; P.stunk = this.w.golfer.stunk = !!p.stunk && !P.f.mini && !this.contest; if (P.stunk && p.kind === 'me') this.hud.toast('Necco’s cloud is still hanging here. Swings go wide more'); }
  reek(p, r) { if (!(r.flags & SPECIAL) || !move(p.look).stink) return; for (const q of this.players) if (q !== p && q.kind !== 'ghost' && !q.gone && !(this.team && q.team === p.team)) { q.stunk = true; if (this.order === 'together' && q.kind === 'me') this.waft(q); } }
  keep(p) { const P = this.play; p.st.strokes = P.strokes; p.st.stats = P.stats; p.st.ball = { ...P.ball }; p.sour = P.sour; p.since = P.since; }
  look(p) { const P = this.play; P.ball = { ...p.st.ball }; this.w.placeBall({ ...P.ball, y: P.ball.y + .0213 }); const a = Math.atan2(P.f.pin.x - P.ball.x, -(P.f.pin.z - P.ball.z)); this.w.want(...this.w.behind(P.ball, a, 6.5, 2.4, 20, 0), 3); }
  // Everyone else stands and watches, or shows as a ball on the grass.
  scene(up) {
    const P = this.play, f = P.f, b = up.st.ball, close = q => Math.hypot(q.x - b.x, q.z - b.z) < 30, pin = Math.hypot(f.pin.x - b.x, f.pin.z - b.z), a = Math.atan2(f.pin.x - b.x, -(f.pin.z - b.z)), s = Math.sin(a), c = Math.cos(a); let n = 0;
    const hid = p => { if (this.team !== 'scramble') return false; const q = this.T[p.team], own = p.st.recs.length > q.n; return q.done || !(q.half ? own : q.n > 0 && p.team !== up.team && q.l[q.from] === p); };
    for (const p of this.players) { if (p === up || p.kind === 'ghost' && !p.st.strokes || hid(p) && !p.g) { this.rivals.set(p.id, null); if (p === up && p.g) { this.w.cast = this.w.cast.filter(q => q !== p.g); } continue; } if (!(this.order === 'together' && this.rivals.l.get(p.id)?.b)) this.rivals.set(p.id, p.st.strokes && (this.contest ? p.card[this.k] < Con.MISS : !p.st.done) && !hid(p) ? p.st.ball : null); if (!p.g) continue;
      const tee = up.st.strokes === 0, near = tee || pin < 22 && (p.st.done || close(p.st.ball)); if (!near || p.gone) { this.rest(p); continue; } let x, z, face;
      if (tee) { x = b.x + c * (2.2 + n * .95) + s * (.5 - n * .35); z = b.z + s * (2.2 + n * .95) - c * (.5 - n * .35); face = Math.PI - a - .35; } else { const r = Math.max(3.4, Math.min(6, pin * .55)), t = a + (n % 2 ? -1 : 1) * (.95 + n * .28); x = f.pin.x + Math.sin(t) * r; z = f.pin.z - Math.cos(t) * r; face = Math.atan2(f.pin.z - z, -(f.pin.x - x)) + Math.PI; face = Math.atan2(-(b.z - z), b.x - x); if (!f.inBounds(x, z) || f.isWater(x, z) || f.surface(x, z) === 'bunker') { this.rest(p); continue; } }
      n++; if (!p.g.act || p.g.actor !== p.g.act) { p.g.act = new Actor(p.g, IDLE[p.i % 4], { smoke: this.w.smoke }); p.g.under = null; } if (!this.w.cast.includes(p.g)) this.w.cast.push(p.g); this.w.put(p.g, x, z, face); }
  }
  rest(p) { if (!p.g) return; p.g.g.visible = false; this.w.cast = this.w.cast.filter(q => q !== p.g); }
  // ---- shots from this device
  launched(r) { const p = this.up || this.me[0]; this.clk = null; p.now = null; if (this.order === 'together') p.st.strokes = this.play.strokes; p.sp[this.k] = spent(p.st.recs); this.share(); if (this.order === 'together') for (const g of this.players) if (g.kind === 'ghost') this.ghost(g, p.st.recs.length - 1); }
  settled(r) { const p = this.up || this.me[0]; p.stunk = false; this.keep(p); this.reek(p, r); if (p.call) { p.call = false; const w = !!(r.flags & HOLED) && !(r.flags & (PICKED | TAPIN)); p.side[this.k] = w ? 1 : -1; const n = this.players.length > 2 ? ' from everyone' : ''; this.say(w ? `Double! ${p.name} takes another ${Bets.cash(this.bet)}${n}` : `Missed. ${p.name} pays ${Bets.cash(this.bet)}${n ? ' to everyone' : ''}`, 3200); } this.pair(); this.share(); this.board(); }
  holed(h) { // called by the round when a local ball is finished
    const p = this.up || this.me[0]; if (this.team !== 'scramble') { this.keep(p); p.st.done = true; p.card[this.k] = h.strokes; (p.sheet ??= []).push(h); this.scored(p); } if (p.kind === 'cpu') this.crow(p, h); this.share(); this.board(); const run = this.play.run; this.play.later(() => { if (this.ended || this.play.run !== run) return; this.w.focus = null; this.w.nearHint = undefined; this.turn(); }, this.contest ? 2100 : h.strokes < h.par ? 3600 : 2300);
  }
  // Contests: remember the ball to beat, so it can be marked on the grass.
  scored(p) { const v = p.card[this.k]; if (this.contest && v < (this.top?.v ?? Con.MISS)) this.top = { v, name: p.name, ball: { ...p.st.ball } }; }
  ghost(g, n) { const r = g.st.recs[n]; if (!r) return; const from = n ? g.st.recs[n - 1].next : this.play.f.teePos; g.st.strokes = r.strokes; g.st.ball = { ...r.next }; if (r.flags & HOLED) { g.st.done = true; g.card[this.k] = r.strokes; } this.rivals.fly(g.id, r, from, () => this.board(), r.flags & SPECIAL ? move(g.look) : null); }
  // ---- shots from other devices. n: { k, card, recs }
  heard(id, n) { const p = this.players.find(q => q.id === id && q.kind === 'far'); if (!p || this.ended || !n) return; p.net = n; if (this.chaos && n.pr && !p.owner && p.st) this.gossip(p, n.pr, this.back0 && p.heard === undefined); if (n.side) { const s = n.side[this.play.k || 0]; if (this.bet && s && !p.side[this.play.k || 0] && this.k !== undefined) this.hud.toast(s > 0 ? `${p.name} called double or nothing, and holed it` : `${p.name} called double or nothing, and missed`); p.side = n.side; } p.gone = p.away = false; for (let i = 0; i < (this.play.k || 0); i++) p.card[i] ??= n.card[i] ?? null; /* holes they finished while out of touch */ if (p.st) { if (this.order === 'together') this.absorb(p, false); else if (this.sheet) this.absorb(p, true); /* back again after the hole was over */ else if (this.wait === p) this.follow(p); if (this.sheet) this.onChange?.(); this.board(); } }
  apply(p, r) { const f = this.play.f; if (r.hex && p.kind === 'far') { const i = p.hexes.findIndex(h => h.id === r.hex); if (i >= 0) p.hexes.splice(i, 1); } p.st.strokes = r.strokes; p.st.ball = { x: r.next.x, z: r.next.z, y: f.height(r.next.x, r.next.z) }; p.st.seen = p.st.recs.indexOf(r) + 1; if (r.flags & HOLED && this.team === 'scramble') return; if (r.flags & HOLED) { p.st.done = true; p.card[this.k] = this.contest ? Con.mark(this.contest, f, r.next, r.flags) : r.strokes; this.scored(p); } }
  // They have already moved on: take their score for this hole as it stands.
  passed(p) { const n = p.net; if (!n || p.st.done) return p.st.done; if (n.k > this.k || n.over) { const v = n.card[this.k]; p.st.done = p.st.passed = true; p.card[this.k] = v ?? (this.contest ? Con.MISS : this.play.h.par + 5); p.st.strokes = p.card[this.k]; return true; } return false; }
  absorb(p, quick) { // catch up with everything they have sent for this hole
    const n = p.net; if (!n || this.passed(p) || n.k !== this.k) return; p.st.recs = n.recs; const f = this.play.f; while (p.st.seen < n.recs.length) { const r = n.recs[p.st.seen]; if (r.flags & OPEN) break; const from = { ...p.st.ball }; this.apply(p, r); if (!quick) this.reek(p, r); if (!quick && r.flags & SPECIAL) this.hud.toast(`${p.name} ${move(p.look).did}`); if (!quick) this.rivals.fly(p.id, r, from, () => this.board(), Ch.forces(r, p.look)); } if (quick && p.st.strokes && !p.st.done) this.rivals.set(p.id, p.st.ball);
  }
  follow(p) { // watch the next shot of an online player
    const P = this.play; this.last = p; if (this.passed(p)) { this.wait = null; return this.turn(); } const r = p.net?.k === this.k ? p.net.recs[p.st.seen] : null;
    if (!r) { if (this.wait !== p) { this.wait = p; this.time(false); P.state = 'wait'; this.w.swap(p.g); this.look(p); P.strokes = p.st.strokes + 1; P.land = null; this.hud.watching(P); const a = Math.atan2(P.f.pin.x - p.st.ball.x, -(P.f.pin.z - p.st.ball.z)); this.w.setAim(null); this.w.setLine(null); this.w.trailClear(); this.w.address(p.st.ball, a, P.club || { id: 'D' }); this.w.before(null); this.w.pre.next = 2; this.say(this.news, 3200); this.news = null; } return; }
    this.wait = this.clk = null; const live = p.net.recs; p.st.recs = live; this.w.swap(p.g); { const t = [this.news, r.hex && `${p.name} got pranked: ${Ch.PRANKS[r.hex].name.toLowerCase()}`].filter(Boolean).join('\n'); this.say(t, 4200); this.news = null; } P.strokes = p.st.strokes + 1; P.watch(r, p.st.ball, () => this.arrive(p, p.st.seen, 0));
  }
  arrive(p, n, t) { // the shot has landed here; its official result may be a moment behind
    if (this.ended) return; if (this.passed(p)) return this.turn(); const r = p.net?.k === this.k ? p.net.recs[n] : null; if (!r || r.flags & OPEN) { if (t < 40) { this.tm = setTimeout(() => this.arrive(p, n, t + 1), 250); return; } return this.follow(p); } p.st.recs = p.net.recs; this.apply(p, r); this.reek(p, r); this.w.placeBall({ ...p.st.ball, y: p.st.ball.y + .0213 }); this.board(); const d = r.strokes - this.play.h.par; if (this.contest) { const v = p.card[this.k]; this.hud.banner([`${p.name}: ${Con.text(this.contest, v)}`, this.top?.v === v && v < Con.MISS ? 'The one to beat' : ''], this.top?.v === v ? 'good' : ''); } else if (r.flags & HOLED) this.hud.banner([`${p.name}: ${r.strokes}`, d < -1 ? 'Eagle or better' : d === -1 ? 'Birdie' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : `${d} over`], d < 0 ? 'good' : ''); const run = this.play.run; this.tm = setTimeout(() => this.play.run === run && this.turn(), r.flags & HOLED ? 1500 : 800);
  }
  // Computer golfers have opinions too. Only on this device, so nobody else misses the joke.
  crow(p, h) { if (this.send || this.play.quick || Math.random() > (h.strokes < h.par ? .6 : .12)) return; const d = h.strokes - h.par; setTimeout(() => this.emote(p, d < 0 ? MOVES[Math.floor(Math.random() * 7)][0] : null, PHRASES[(d < 0 ? [7, 8, 9, 10] : [3, 5, 1])[Math.floor(Math.random() * 3)]]), 900); }
  // Trash talk: a line by their name, and a move by their golfer wherever they can be seen.
  emote(p, act, text) {
    if (this.ended) return; if (text) this.hear(p, text);
    const P = this.play, w = this.w; if (act && this.ride) this.ride.act(p.id, act); if (!act || this.sheet || !['aim', 'wait'].includes(P.state)) return; if (p === this.up && p.g && w.golfer === p.g) { w.before(act, audio.vape); return; } if (p.g?.g.visible && w.cast.includes(p.g) && p.g.act) { p.g.act.play(act); return; } this.cameo(p, act);
  }
  // What people say goes just above the controls, one line at a time, or in the corner between holes.
  hear(p, text) { const c = $('#chat'), e = document.createElement('p'), n = document.createElement('b'); for (const q of [...c.children]) if (q.dataset.i === String(p.i)) q.remove(); e.className = 'bub'; e.dataset.i = p.i; e.style.setProperty('--c', p.colour); n.textContent = p.name; e.append(document.createElement('u'), n, text); c.append(e); while (c.children.length > (this.sheet ? 2 : 1)) c.firstChild.remove(); setTimeout(() => e.remove(), 4500); }
  // Get the next cart ride ready while people are still playing, so nothing has to be built when it starts.
  async warm() {
    const f = this.play.f, k = this.k, off = () => this.ended || this.k !== k; if (f.mini || this.contest || this.players.length < 2 || this.complete) return; await new Promise(r => setTimeout(r, 2500)); if (off()) return;
    this.trip = new Ride(this.w, f); this.trip.warm(); for (const p of this.players.filter(q => !q.gone).slice(0, 4)) { if (off()) return; const g = await this.body(p); if (g && !off()) this.w.prepare(g.g); await new Promise(r => setTimeout(r, 400)); }
  }
  // The golfer on screen for a player, made when first needed.
  body(p) { if (p.g || p.guest) return p.g || p.guest; return p.making ??= (async () => { const g = new Golfer(p.look, { fine: false }); g.g.visible = false; try { await g.ready; } catch { return null; } finally { p.making = null; } if (this.ended) { g.dispose(); return null; } this.w.scene.add(g.g); return p.guest = g; })(); }
  // Between holes everyone piles into the cart. Not on mini golf, in contests, or with nobody to share it.
  drive() {
    const f = this.play.f; if (this.ride || this.ended || !f || f.mini || this.contest || this.complete || this.lost) return; const l = this.players.filter(p => !p.gone).slice(0, 4); if (l.length < 2) return; const R = this.trip?.f === f ? this.trip : new Ride(this.w, f); this.trip = null; if (!R.start()) return; this.ride = R; this.pop?.off(); l.sort((a, b) => (b.kind === 'me') - (a.kind === 'me')); // this device's player drives
    l.forEach(async (p, i) => { const g = await this.body(p); if (g && this.ride === R && R.on) R.board({ g, look: p.look, id: p.id }, i); });
  }
  park() { this.ride?.stop(); this.ride = null; }
  async cameo(p, act) { // they pop up beside the ball for a moment
    const g = await this.body(p); if (!g) return;
    const P = this.play, f = P.f, b = P.ball; if (this.sheet || !['aim', 'wait'].includes(P.state) || this.w.golfer === g) return; const a = Math.atan2(this.w.wl.x - this.w.wp.x, -(this.w.wl.z - this.w.wp.z)), s = Math.sin(a), c = Math.cos(a), tall = innerWidth < innerHeight, on = tall ? 2.5 : 1.6, side = tall ? 1.05 : 2.1, x = b.x + s * on + c * side, z = b.z - c * on + s * side; if (!f.inBounds(x, z) || f.isWater(x, z)) return;
    if (!this.w.cast.includes(g)) this.w.cast.push(g); this.w.put(g, x, z, Math.atan2(-c, -s)); const A = g.act = new Actor(g, 'easy', { smoke: this.w.smoke, sound: audio.vape, idle: false }), off = () => { if (this.pop?.g !== g) return; this.pop = null; if (g === p.g) this.rest(p); else { g.g.visible = false; this.w.cast = this.w.cast.filter(q => q !== g); } }; if (this.pop && this.pop.g !== g) this.pop.off(); this.pop = { g, off, t: 7 }; A.play(act, 1, () => setTimeout(off, 350));
  }
  drop(id) { const p = this.players.find(q => q.id === id); if (!p) return; for (const q of this.players) if (q.owner === id && !q.gone) this.drop(q.id); /* their computer golfers go with them */ p.gone = true; if (p.st && !p.st.done) p.card[this.k] = null; this.pair(); this.board(); if (this.wait === p) { this.wait = null; this.turn(); } if (this.sheet) this.onChange?.(); }
  // ---- end of a hole
  finish() { this.over = true; this.wait = null; this.say(null); this.play.hud.show(false); for (const g of this.players) if (g.kind === 'ghost') { const l = g.st.recs.at(-1); if (l) { g.st.done = true; g.card[this.k] = l.strokes; } } this.sheet = true; this.share(); this.board(); this.onHole(); }
  get allIn() { return this.players.every(p => p.gone || p.st.done || this.passed(p)); }
  get complete() { return this.k >= this.play.o.holes.length - 1 || (v => decided(v.game, v.cards, this.play.o.holes.length))(this.view()); }
  next() { const P = this.play; this.park(); this.sheet = false; if (this.complete) return true; P.k++; P.hole(); return false; }
  share(over) { if (!this.send) return; const m = this.me[0]; const cpu = this.players.filter(p => p.kind === 'cpu').map(p => ({ id: p.id, card: p.card, sp: p.sp, recs: p.st.recs })); this.send({ k: this.k, ...(this.chaos ? { pr: this.sent, hand: m.hand } : {}), card: m.card, side: m.side, sp: m.sp, recs: m.st.recs, over: !!over, ...(cpu.length ? { cpu } : {}) }); }
  // ---- on screen
  tick(dt) { this.count(dt); this.ride?.tick(dt); this.betBtn(); if (this.pop && ((this.pop.t -= dt) < 0 || this.sheet || !['aim', 'wait', 'paused'].includes(this.play.state))) this.pop.off(); this.rivals.tick(dt); if (this.brief !== this.sheet) $('#party').classList.toggle('brief', this.brief = this.sheet); }
  labels() { this.rivals.draw(this.play.state === 'swing' || this.play.state === 'intro' || this.sheet, this.hud.taken); }
  plates(l) { const h = l.map(d => d.outerHTML).join(''); if (h !== this.ph) { this.ph = h; this.hud.root.classList.toggle('mates', !!l.length); $('#plates').classList.toggle('choose', !!this.picking); $('#plates').replaceChildren(...l); } }
  // Choosing who gets a prank: their part of the scoreboard lights up. l: who can be picked, or null when done.
  pick(l) { this.picking = l; if (!this.ended) this.board(); }
  say(t, ms) { const e = $('#turn'); clearTimeout(this.st); e.hidden = !t; if (t) { e.textContent = t; if (ms) this.st = setTimeout(() => e.hidden = true, ms); } }
  // 2v2: one plate for each team, with whoever is up in bold.
  teams() {
    const v = this.view(), pars = this.play.o?.holes?.map(i => this.play.o.course.holes[i].par) || [], till = this.bet && this.players[0].st ? this.money().total : null, m = v.game === 'match' ? matchPlay(v.cards, pars.length || 18) : null;
    const ini = initials(this.players.map(p => p.name)), timed = this.order === 'together' ? this.me[0] : this.up; this.plates(v.players.map((q, t) => { const d = document.createElement('div'), P = document.createElement('p'), n = document.createElement('span'), b = document.createElement('b'), s = v.cards[t].reduce((a, x, k) => x == null ? a : a + x - pars[k], 0), u = m && (t ? -m.up : m.up); d.className = `team t${t}` + (q.l.includes(this.up) && !this.sheet && this.order !== 'together' ? ' up' : ''); q.l.forEach(p => { const x = document.createElement('i'), w = document.createElement('em'); x.style.setProperty('--c', p.colour); x.textContent = ini[p.i]; x.className = [ini[p.i].length > 1 && 'two', p === timed && p.kind !== 'cpu' && 'tick'].filter(Boolean).join(' '); w.textContent = p.name; w.className = (p === this.up && !this.sheet ? 'on' : '') + (p.gone ? ' gone' : p.away ? ' away' : ''); d.append(x); n.append(w); }); b.textContent = m ? u ? `${Math.abs(u)} ${u > 0 ? 'up' : 'down'}` : 'Level' : s ? (s > 0 ? '+' : '\u2212') + Math.abs(s) : 'E'; P.append(n, b); d.append(P); if (till?.[t]) { const w = document.createElement('small'); w.textContent = Bets.signed(till[t]); w.className = till[t] > 0 ? 'won' : till[t] < 0 ? 'lost' : ''; P.append(w); } return d; }));
  }
  board() { if (this.team) return this.teams(); const till = this.bet && this.players[0].st ? this.money().total : null, pars = this.play.o?.holes?.map(i => this.play.o.course.holes[i].par) || []; const ini = initials(this.players.map(p => p.name)), timed = this.order === 'together' ? this.me[0] : this.up; this.plates(this.players.map((p, k) => { const d = document.createElement('div'), t = document.createElement('p'), s = p.card.reduce((a, v, k) => v == null ? a : a + v - pars[k], 0), n = document.createElement('span'), b = document.createElement('b'), i = document.createElement('i'); d.style.setProperty('--c', p.colour); d.dataset.i = p.i; i.textContent = ini[k]; if (ini[k].length > 1) i.className = 'two'; n.textContent = p.name; const top = this.contest && Con.best(p.card); b.textContent = this.contest ? top < Con.MISS ? Con.text(this.contest, top) : '\u2013' : s ? (s > 0 ? '+' : '\u2212') + Math.abs(s) : 'E'; t.append(n, b); d.append(i, t); if (till?.[p.i]) { const m = document.createElement('small'); m.textContent = Bets.signed(till[p.i]); m.className = till[p.i] > 0 ? 'won' : till[p.i] < 0 ? 'lost' : ''; t.append(m); } if (this.picking?.includes(p)) { d.tabIndex = 0; d.setAttribute('role', 'button'); } d.className = (p === this.up && !this.sheet && this.order !== 'together' ? 'up' : '') + (p === timed && p.kind !== 'cpu' ? ' tick' : '') + (this.picking?.includes(p) ? ' can' : '') + (p.gone ? ' gone' : p.away ? ' away' : ''); return d; })); }
}
