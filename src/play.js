// Plays holes: aiming, the flick swing, shot flight, penalties and scoring.
import * as THREE from 'three';
import { CUP } from './core/physics.js';
import { fieldFor, simFor, stamp, TICK, pace, reach, moment } from './core/mini.js';
import { CLUBS, clubById, makeShot, maxCarry, suggestClub, allowedShots, SHOTS } from './core/clubs.js';
import { clamp, lerp, YD, smooth } from './core/rng.js';
import { audio } from './audio.js';
import * as Shot from './core/shots.js';
import { rng } from './core/rng.js';
import * as Con from './core/contest.js';
import * as Calls from './core/calls.js';
import { PRANKS, gale, forces } from './core/chaos.js';
import { SPECIAL, STINK, allowance, spent, used, move, roll, rolled } from './core/special.js'; import { lasts } from './render/actor.js';
import { Actor, DANCES } from './render/actor.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), HALF = () => .5;
export const LEVELS = {
  relaxed:  { assist: .75, wind: true,  tick: true,  read: 1,   cup: 1.45, tap: .34 },
  standard: { assist: .3,  wind: false, tick: true,  read: .5,  cup: 1.08, tap: .22 },
  tour:     { assist: 0,   wind: false, tick: false, read: .18, cup: 1, tap: .15 },
};
// How straight and how well judged a computer golfer's swing is.
const LIT = new Set(['cloud', 'burp', 'gust', 'bowl', 'roar', 'roll', 'smooth']); // the moment in each ritual when it takes hold
export const BOTS = { relaxed: { p: .07, d: .52, gaps: 3 }, standard: { p: .04, d: .32, gaps: 7 }, tour: { p: .018, d: .14, gaps: 14 } };
export class Play {
  constructor(world, hud) { this.w = world; this.hud = hud; this.state = 'idle'; this.speed = 1; this.bind(); }
  // o: { course, holes: [index], attr, level, wind: {mph, angle}, tod, seed, stimp, practice, onHole(i, strokes, stats), onDone() }
  start(o) { this.clubKept = this.shotKept = null; this.w.lens(true); this.o = o; this.viewing = null; this.run = (this.run || 0) + 1; this.since = undefined; this.sour = false; if (this.pal) { this.w.leave(this.pal); this.pal = null; } if (o.pal) { this.pal = this.w.join(o.pal, Math.random() < .5 ? 'cane' : 'pocket', { light: true }); this.pal.g.visible = false; } this.L = LEVELS[o.level]; this.k = o.from || 0; this.spent = used(o.card0); this.most = allowance(o.holes.length + (o.card0?.length || 0)); /* worked out once: the career adds to card0 as it goes */ this.lit = false; this.w.golfer.linger = null; this.hole(); }
  stop() { this.coming = null; this.w.forget(); this.due = this.sink = this.tapped = null; this.hud.skip(null); this.high(false); this.state = 'idle'; this.viewing = null; this.run = (this.run || 0) + 1; this.o?.party?.end(); this.w.setAim(null); this.w.setLine(null); this.w.pre = null; if (this.pal) { this.w.leave(this.pal); this.pal = null; } this.hud.show(false); }
  setting(o, k, wind) { const i = o.holes[k], tod = o.course.tod || o.tod, fans = o.fans || 0, big = i > 15 || o.course.holes[i].par === 3 && fans > .9; return wind ? [tod, wind, fans, big] : [tod, fans, big]; }
  // Start building a hole before it is needed.
  prebuild(o, k) { const f = fieldFor(o.course, o.course.holes[o.holes[k]], o.seed || 'x', true); const n = this.w.soon(f, ...this.setting(o, k)); this.coming = { o, k, f, n }; return n; }
  hole() {
    this.due = this.sink = null; this.hud.skip(null);
    const o = this.o, same = o.contest && this.f && this.h === o.course.holes[o.holes[this.k]] && this.k > (o.from || 0), h = this.h = o.course.holes[o.holes[this.k]], q = this.coming, next = q?.o === o && q.k === this.k && !q.n.bad ? q.f : null, f = this.f = same ? this.f : next || fieldFor(o.course, h, o.seed || 'x', true); this.pred = null; this.coming = null; this.lull = 1;
    const a = o.wind.angle - f.heading, s = o.wind.mph * .447; this.wind = { x: Math.sin(a) * s, z: -Math.cos(a) * s, mph: o.wind.mph };
    this.calm = this.wind; this.hex = null; this.w.dye(); this.hud.gale(false); this.w.nearHint = undefined; this.w.pre = null; if (!same) this.w.load(f, ...this.setting(o, this.k, this.wind)); audio.wind(o.wind.mph); f.wet = !f.mini && (o.course.tod || o.tod) === 'rain'; this.sim = simFor(f, { wind: this.wind, stimp: o.course.green, cupScale: this.L.cup });
    this.strokes = 0; this.stats = { fw: null, gir: false, putts: 0, drive: 0 }; this.ball = { x: f.teePos.x, y: f.teePos.y, z: f.teePos.z }; this.lastLie = 'tee'; this.w.hidePin = false; this.recs = [];
    this.hud.hole(this); this.o.party?.hole(this); o.range?.place(this); same ? this.endIntro() : this.intro(); /* a contest stays on its hole for every ball */
    const m = o.mid; if (m && !same) { o.mid = null; this.strokes = m.strokes; this.stats = { ...this.stats, ...m.stats }; this.recs = [...(m.recs || [])]; this.spent += spent(this.recs); this.ball = this.grid({ x: m.x, z: m.z }); this.endIntro(); } // picked up in the middle of a hole
  }
  intro() { // fly from the green back to the tee
    this.state = 'intro'; this.t = 0; this.hud.show(false); this.hud.intro(this); this.w.placeBall({ ...this.ball, y: this.ball.y + .02 }); this.w.golfer.g.visible = false; if (this.pal) this.pal.g.visible = false; const f = this.f, L = f.line, seg = [0]; for (let i = 1; i < L.length; i++) seg.push(seg[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
    this.along = q => { const d = clamp(q) * seg.at(-1); let i = 1; while (i < seg.length - 1 && seg[i] < d) i++; const u = (d - seg[i - 1]) / (seg[i] - seg[i - 1] || 1); return [lerp(L[i - 1][0], L[i][0], u), lerp(L[i - 1][1], L[i][1], u)]; }; this.tour = ['northpole', 'neonmesa'].includes(f.course.id) && !this.quick && (f.hole.n === 1 || f.hole.n === 10) ? 5.4 : 0; this.tour ? this.townCam(0) : this.introCam(0); this.w.snap();
  }
  // Christmas Town gets a flyover of its own before each nine.
  townCam(q) { const f = this.f, e = smooth(0, 1, q), a = lerp(2.5, .55, e) - f.heading, r = lerp(118, 46, e), [x, z] = f.toLocal(0, 0), y = f.pin.y; this.w.want(V(x + Math.sin(a) * r, Math.max(y, 40) + lerp(46, 15, e), z + Math.cos(a) * r), V(x, Math.max(y, 40) + 9, z), 3); }
  introCam(q) { if (this.f.mini) { const e = smooth(0, 1, q), p = this.along(1 - e), a = this.along(1.12 - e), T = this.f.line[0], b = this.f.aimFrom(...T), g = lerp(Math.atan2(p[0] - this.f.line.at(-2)[0], -(p[1] - this.f.line.at(-2)[1])) - 1.1, Math.atan2(b[0] - T[0], -(b[1] - T[1])), e), r = lerp(2.6, 4, e), y = this.f.height(p[0], p[1]); void a; return this.w.want(V(p[0] - Math.sin(g) * r, y + lerp(2.1, 2.6, e) + 1.6 * Math.sin(Math.PI * e), p[1] + Math.cos(g) * r), V(p[0] + Math.sin(g) * .8 * e, y + .1, p[1] - Math.cos(g) * .8 * e), 2.8); }
    const e = smooth(0, 1, q), p = this.along(1 - e * .98 - .02 + .02), a = this.along(1.05 - e * .98 + .1), y = this.f.height(p[0], p[1]), h = lerp(17, 7, e), b = this.along(Math.max(0, .82 - e * .95)); const from = e > .8 ? this.along(0) : b, off = lerp(26, 9, e); const dx = a[0] - from[0], dz = a[1] - from[1], l = Math.hypot(dx, dz) || 1; const cx = from[0] - dx / l * off * (e > .6 ? 1 : .3), cz = from[1] - dz / l * off * (e > .6 ? 1 : .3); this.w.want(V(cx, Math.max(y, this.f.height(cx, cz)) + h, cz), V(p[0], y + 1, p[1]), 2.6); }
  // Something that happens after a pause. A tap brings it forward.
  later(fn, ms) { this.due = { fn, t: ms / 1000 * (this.quick ? .55 : 1) }; }
  skip() {
    if (this.filming) return false; const s = this.state; if (s === 'intro') { this.endIntro(); return true; } if (s === 'think') { this.t = Math.max(this.t, 1.15); return true; } if (s === 'watch') { this.speed = 5; this.t = Math.max(this.t, .7); return true; } if (s === 'fly') { if (this.o.range?.game?.k === 'cart' && !this.o.range.hit) return true; /* the cart keeps its own time */ this.speed = this.speed < 5 ? 5 : 60; return true; }
    if (this.due && s !== 'paused') { const d = this.due; this.due = null; if (this.sink || this.tapped) this.sunk(); d.fn(); return true; } if (s === 'aim' && this.w.pre) { this.w.stepUp(.3); return false; } return false;
  }
  // The ball falling into the cup: over the edge, off the far wall, and a rattle at the bottom.
  drop(into, roll) { this.hud.untoast('Lipped out'); /* it can roll back in */ this.sink = { ...into, roll, t: 0, hits: 0 }; this.w.grid(0); if (this.putting || roll) this.cupCam(Math.atan2(into.vx, -into.vz) || this.aim, 6); }
  // Looking down into the hole as the ball arrives.
  cupCam(a, k) { const p = this.f.pin, x = p.x - Math.sin(a - .55) * .82, z = p.z + Math.cos(a - .55) * .82; this.w.want(V(x, Math.max(p.y, this.f.height(x, z)) + 1.12, z), V(p.x, p.y - .02, p.z), k); }
  // A tap-in: the ball stopped close enough that nobody would miss, so the golfer steps up and knocks it in.
  tap(b, done) { const p = this.f.pin, left = Math.hypot(p.x - b.x, p.z - b.z), a = Math.atan2(p.x - b.x, -(p.z - b.z)), y = this.f.height(b.x, b.z), W = this.w; this.tapped = { t: 0, a, left, b: { x: b.x, y, z: b.z } }; if (!this.filming) this.hud.toast('Tap-in'); W.trailClear(); W.placeBall({ x: b.x, y: y + .0213, z: b.z }); W.address(this.tapped.b, a, clubById('P')); W.stepUp?.(.01); this.cupCam(a, 3); this.later(done, 1950 + left * 550); }
  tapTick(dt) {
    const q = this.tapped, G = this.w.golfer, p = this.f.pin, was = q.t; q.t += dt; if (q.t < .55) return G.swingTo(.16 * smooth(.15, .5, q.t), 0); if (was < .55) { q.hold = q.t + G.strike(.16, true); return; } if (q.t < q.hold) return;
    this.tapped = null; audio.hit('P', .4, 'green'); this.drop({ x: 0, y: 0, z: 0, vx: (p.x - q.b.x) / (q.left || 1) * .5, vy: 0, vz: (p.z - q.b.z) / (q.left || 1) * .5 }, { x: q.b.x, z: q.b.z, d: .3 + q.left * .55 });
  }
  sunk() { const p = this.f.pin; this.sink = this.tapped = null; this.w.placeBall({ x: p.x + .012, y: p.y - .103, z: p.z - .008 }); }
  sinkTick(dt) {
    const s = this.sink, p = this.f.pin, R = .0213, C = this.sim.cup, W = C - R; s.t += dt; if (s.t > 1.5) return this.sunk();
    if (s.roll) { const q = Math.min(1, s.t / s.roll.d), e = q * (1.6 - .6 * q); this.w.placeBall({ x: lerp(s.roll.x, p.x, e), y: this.f.height(lerp(s.roll.x, p.x, e), lerp(s.roll.z, p.z, e)) + R, z: lerp(s.roll.z, p.z, e) }); if (q < .97) return; s.x = (s.roll.x - p.x) * .02; s.z = (s.roll.z - p.z) * .02; s.roll = null; s.t = 0; }
    for (let i = 0, h = dt * .5 / 4; i < 4; i++) {
      s.vy -= 9.8 * h; s.x += s.vx * h; s.z += s.vz * h; s.y += s.vy * h; let d = Math.hypot(s.x, s.z);
      if (d > W && s.y > -R) { // still on the edge: it tips over the lip instead of sinking through the grass
        const nx = s.x / d, nz = s.z / d, lip = Math.sqrt(Math.max(0, R * R - Math.max(0, C - d) ** 2)) - R; if (s.y < lip) { s.y = lip; s.vy = Math.max(s.vy, -.05); const v = s.vx * nx + s.vz * nz, a = 14 * h * (.35 + Math.max(0, C - d) / R); s.vx -= nx * (a + Math.max(0, v) * .06); s.vz -= nz * (a + Math.max(0, v) * .06); } if (d > C) { s.x = nx * C; s.z = nz * C; d = C; } }
      if (d > W) { const nx = s.x / d, nz = s.z / d, v = s.vx * nx + s.vz * nz; if (s.y < -.004 || v > 0) { if (v > 0) { s.vx -= 1.5 * v * nx; s.vz -= 1.5 * v * nz; if (v > .12 && !s.hits++) audio.cup(); } const k = Math.min(d, Math.max(W, d - h * 1.2)); s.x = nx * k; s.z = nz * k; } }
      if (s.y < R - .125) { s.y = R - .125; if (s.vy < -.25) { if (!s.hits++) audio.cup(); s.vy *= -.34; } else s.vy = 0; s.vx *= .8; s.vz *= .8; }
    }
    this.w.placeBall({ x: p.x + s.x, y: p.y + s.y, z: p.z + s.z });
  }
  endIntro() { this.hud.intro(null); this.upNext(); }
  upNext() { this.o.party ? this.o.party.turn() : this.setup(); }
  // ---- special swings
  get attr() { const up = this.lit || this.w.golfer.linger, H = PRANKS[this.hex], st = (this.stunk ? STINK : 1) * (H?.wide || 1); return up || H || st > 1 ? { ...this.o.attr, ...(up ? { boost: up } : {}), ...(st > 1 ? { stink: st } : {}), ...(H?.drag ? { drag: H.drag } : {}) } : this.o.attr; }
  // ---- chaos mode: what a prank does to the shot about to be played. from: who sent it.
  curse(id, from) { this.hex = id; this.hexBy = from; this.off = this.sick = 0; this.blown = false; this.weather(gale(id, this.ball, this.f.pin)); this.w.dye(PRANKS[id].dye); this.w.golfer.stunk = this.stunk || id === 'cloud'; this.sim.cup = this.cupOf(this.lit?.cup); this.refresh(true); this.hud.shot(this); }
  // Everything back to normal before the next shot.
  clean() { this.hex = null; this.w.dye(); if (this.wind !== this.calm) this.weather(null); }
  weather(g) { const w = g || this.calm; if (w === this.wind) return; this.wind = w; if (this.sim) this.sim.wind = w; this.w.gust(w); audio.wind(w.mph); this.hud.gale(!!g); }
  cupOf(m = 1) { return CUP * this.L.cup * m * (PRANKS[this.hex]?.cup || 1); }
  // Sea legs: the aim rocks until the swing starts.
  rock(dt) { this.sick += dt; const v = Math.sin(this.sick * 1.9) * (this.putting ? .045 : .075), d = v - this.off; if (Math.abs(d) < .0025) return; this.aim += d; this.off = v; this.dirty = true; }
  blast() { if (this.blown) return; this.blown = true; audio.horn(); this.w.jolt = 1; this.hud.flash(); navigator.userActivation?.hasBeenActive && navigator.vibrate?.([60, 40, 200]); }
  get specials() { const o = this.o; return !o || o.contest || o.range?.game || this.f?.mini ? 0 : o.range ? this.lit ? 0 : 1 : Math.max(0, (this.most || 0) - (this.spent || 0) - (this.lit ? 1 : 0)); }
  // Their own ritual, and the next swing is the good one. It only counts as used once the ball is hit.
  special(bot) {
    if (this.lit || !this.specials || this.state !== 'aim' || this.viewing) return; const t = move(this.w.golfer.look); this.lit = { ...t, wait: !!t.dice }; if (t.cup) this.sim.cup = this.cupOf(t.cup); if (bot && this.quick) { this.throw(); this.high(true); } else { this.rip(t); } if (!bot && t.say) this.hud.toast(t.say); this.refresh(true); this.hud.shot(this);
  }
  // Bill's dice: what comes up decides the swing.
  throw(tell) { if (!this.lit?.wait) return; const r = rolled(roll()); this.lit = { ...this.lit, ...r, wait: false, on: r.say.split(/[.!]/)[0] + ' rolled' }; if (r.cup) this.sim.cup = this.cupOf(r.cup); if (tell) this.hud.toast(r.say); this.refresh(true); this.hud.shot(this); }
  rip(t) { this.w.golfer.actor?.stopAct?.(); this.w.golfer.fade(.35); this.w.before(t.act, ev => { audio.vape(ev); if (ev === 'roll') this.throw(this.o.party?.up?.kind !== 'cpu'); if (LIT.has(ev)) this.high(true); }, true); if (this.zoom) { this.zoom = 0; this.hud.zoomed(0); } }
  // The haze on screen and in their eyes, until the ball stops.
  high(on) { const g = this.w.golfer; if (this.hazy && this.hazy !== g) this.hazy.high = 0; this.hazy = on ? g : null; const m = move(g.look); g.high = on ? m.eyes : 0; this.w.haze(on ? 1 : 0, m.tint); }
  // Whatever was going on, get the ball to rest and the round moving again.
  recover() {
    this.due = this.sink = this.tapped = null; const b = this.b, open = this.rec && this.rec.flags & Shot.OPEN && this.recs?.at(-1) === this.rec, ok = p => p && Number.isFinite(p.x) && Number.isFinite(p.z); this.contact = null; this.hud.skip(null); this.hud.swinging(false);
    if (this.viewing) { const v = this.viewing; this.viewing = null; this.state = 'wait'; return v(); }
    if (['fly', 'settle', 'wait'].includes(this.state) && open) { let n = 0; try { while ((b.state === 'fly' || b.state === 'roll') && n++ < 24000) { this.sim.step(b); if (!ok(b)) break; if (this.f.inBounds(b.x, b.z) && !this.f.isWater(b.x, b.z)) this.dry = { x: b.x, z: b.z }; } } catch { b.x = NaN; } if (!ok(b)) Object.assign(b, ok(this.dry) ? this.dry : this.from, { state: 'rest' }); if (b.state === 'fly' || b.state === 'roll') b.state = 'rest'; b.y = b.state === 'holed' ? b.y : this.f.height(b.x, b.z); this.state = 'settle'; return this.settle(); }
    if (!ok(this.ball)) this.ball = ok(this.from) ? { ...this.from } : { ...this.f.teePos }; if (this.state === 'intro') return this.endIntro(); this.state = 'wait'; this.upNext();
  }
  // ---- preparing a shot
  setup() {
    this.sink = this.tapped = null; this.closing = false; this.hud.skip(null); this.lit = false; this.high(false); this.w.trailTint(); const f = this.f, b = this.ball; this.state = 'aim'; this.clean(); this.sim.cup = this.cupOf(); this.sim.fx = null; this.speed = 1; this.zoom = 0; this.ca = undefined; this.hud.zoomed(0); b.y = f.height(b.x, b.z); this.lie = f.mini ? 'green' : this.strokes === 0 && !this.o.range ? 'tee' : f.surface(b.x, b.z); if (this.lie === 'ob' || this.lie === 'water') this.lie = 'rough'; this.dist = Math.hypot(f.pin.x - b.x, f.pin.z - b.z); this.yd = this.dist * YD; this.dh = f.pin.y - b.y;
    this.club = suggestClub(this.yd + this.dh * 1.1, this.lie, this.attr, this.lie === 'green'); this.shot = 'full'; this.shape = 0; this.loft = 0; if (this.club.id !== 'P' && this.yd < 45 && (this.club = clubById(this.lie === 'bunker' ? 'SW' : 'LW'))) this.shot = this.yd < 26 && this.lie !== 'bunker' ? 'chip' : 'full'; if (this.clubKept && this.o.range && (this.clubKept.id === 'P') === (this.club.id === 'P')) { this.club = this.clubKept; this.shot = this.shotKept || 'full'; } /* the club you chose stays in your hands */
    this.autoAim(); this.w.trailClear(); this.w.placeBall({ ...b, y: b.y + .0213 }); this.w.plantGrass(b); this.w.grid(f.mini || this.lie === 'green' || (this.yd < 30 && this.club.id === 'P') ? 1 : this.yd < 60 ? .55 : 0); this.w.nearHint = undefined; this.w.focus = null; this.w.pre = null; this.prelude(); this.refresh(true); this.w.snap(); this.hud.show(true); this.hud.shot(this); this.lift(); if (this.w.golfer.linger && this.o.party?.up?.kind !== 'cpu') this.hud.toast('The smoke is still helping'); if (!this.o.party) this.o.saved?.(this.strokes ? { strokes: this.strokes, x: b.x, z: b.z, stats: { ...this.stats }, recs: [...this.recs] } : null);
  }
  // Bimmy, Herk, Jason and Necco sometimes take a vape break first: likelier after a gap or a bad shot, never twice in a row.
  prelude() {
    if (this.quick && !this.o.range) { if (this.pal) this.pal.g.visible = false; this.w.golfer.actor = null; return; }
    const g = this.w.golfer, tap = this.dist < 2.2; if (this.pal) { const t = this.lie === 'tee'; this.pal.g.visible = t; if (t) { const a = this.aim, s = Math.sin(a), c = Math.cos(a), b = this.ball, x = b.x + c * 2.15 + s * .5, z = b.z + s * 2.15 - c * .5; this.w.put(this.pal, x, z, Math.PI - a - .35); } }
    if (this.o.range) { g.actor = null; return; } if (this.o.vape && !tap) { const n = this.since ?? 1; if (Math.random() < [.06, .38, .58, .85][Math.min(3, n)] + (this.sour ? .15 : 0)) { this.since = 0; this.w.before('vape', audio.vape, this.putting); return; } /* a putt looks down at the hole, past the golfer */ this.since = n + 1; } if (this.lie === 'tee') this.w.before(null); else g.actor = null;
  }
  get putting() { return this.club.id === 'P'; }
  autoAim() {
    const f = this.f, b = this.ball; if (f.mini) { const [x, z] = f.aimFrom(b.x, b.z); this.aim = Math.atan2(x - b.x, -(z - b.z)); return; } let tx = f.pin.x, tz = f.pin.z; const reach = maxCarry(this.club, this.attr, this.lie) / YD * 1.04;
    if (this.dist > reach * 1.12 && this.h.par > 3) { let best = null; for (let q = 0; q <= 1; q += .01) { const p = this.along(q), d = Math.hypot(p[0] - b.x, p[1] - b.z); if (d <= reach + 2 && Math.hypot(f.pin.x - p[0], f.pin.z - p[1]) < this.dist) best = p; } if (best && Math.hypot(best[0] - b.x, best[1] - b.z) > reach * .5) [tx, tz] = best; }
    this.aim = Math.atan2(tx - b.x, -(tz - b.z));
  }
  opts() { const [sx, sz] = this.lie === 'tee' ? [0, 0] : this.f.slope(this.ball.x, this.ball.z, 1), s = Math.sin(this.aim), c = Math.cos(this.aim); return { club: this.club, shot: this.shot, aim: this.aim, shape: this.shape, loft: this.loft, surf: this.lie, slope: [sx * c + sz * s, sx * s - sz * c], attr: this.attr, assist: this.L.assist, puttMax: this.puttMax, puttDecel: this.sim.greenMu * 9.81 * (this.lie === 'green' ? 1 : this.lie === 'fringe' ? 1.5 : 3) }; }
  predict(power, roll) { // where a perfect swing goes
    const s = this.pred ??= simFor(this.f, { wind: this.L.wind ? this.wind : null, stimp: this.o.course.green, random: () => 1 }); s.f = this.f; s.wind = this.L.wind || this.lit?.read ? this.wind : null; s.fx = this.hex ? { ...(this.lit || {}), hop: PRANKS[this.hex].hop } : this.lit || null; const b = makeShot({ ...this.ball }, { power, dev: 0, tempo: 0 }, this.opts(), HALF), pts = []; b.pinned = true; let land = null, n = 0; s.cup = roll === 'line' ? this.sim.cup : 0;
    while ((b.state === 'fly' || b.state === 'roll') && n++ < 6000) { const e = s.step(b); if (roll === 'line' && n % 12 === 0) pts.push({ x: b.x, z: b.z }); if (!land && e?.startsWith?.('bounce')) { land = { x: b.x, z: b.z, n: pts.length }; if (!roll) break; } if (e === 'splash') { land ??= { x: b.x, z: b.z }; break; } }
    return { land: land || { x: b.x, z: b.z }, end: { x: b.x, z: b.z }, pts, state: b.state };
  }
  // Jason's numbers: from where it lands to where it stops, drawn on the ground.
  runOut() { this.stopAt = null; if (!this.lit?.stop) return this.w.setLine(null); const p = this.predict(this.tick ?? 1, 'line'), l = [...p.pts.slice(p.land.n ?? p.pts.length), p.end]; this.w.setLine(l.length > 1 ? l : null, clamp(this.dist * .004, .14, 1)); const s = p.state === 'water' ? 'water' : this.f.surface(p.end.x, p.end.z); this.stopAt = { ...p.end, bad: s === 'water' ? 'In the water' : s === 'ob' ? 'Out of bounds' : '' }; }
  refresh(full) { // recompute the target after a change of club, shot or aim
    const b = this.ball, f = this.f, along = p => (p.x - b.x) * Math.sin(this.aim) - (p.z - b.z) * Math.cos(this.aim);
    if (f.mini) { // the pace mark is the one that finishes nearest the hole along this line, walls and slopes included
      if (full) { this.puttMax = reach(f, this.dist); this.tick = pace(f, m => { const p = this.predict(m, true); return { x: p.end.x, z: p.end.z, state: p.state }; }); }
      const p = this.predict(this.tick, 'line'); this.w.setAim(null); this.w.setLine([{ x: b.x, z: b.z }, ...p.pts.slice(0, Math.max(3, Math.ceil(p.pts.length * this.L.read * .8)))], .022); this.land = null;
    } else if (this.putting) {
      const flat = this.dist, need = Math.max(.4, flat + this.dh / this.sim.greenMu * .72); if (full) this.puttMax = clamp(Math.max(flat, need) * 1.7 + .8, 2.5, 60);
      this.tick = clamp((need + .38) / this.puttMax, .05, 1); const p = this.predict(this.tick, 'line'); this.w.setAim(null); const n = Math.max(2, Math.ceil(p.pts.length * this.L.read * lerp(.75, 1.1, this.o.attr.putting / 100) * (this.lit ? this.lit.line ? 9 : 1.6 : 1))); this.w.setLine([{ x: b.x, z: b.z }, ...p.pts.slice(0, n)], .022); this.land = null;
    } else {
      if (full) { const t = this.dist; let lo = .08, hi = 1; if (along(this.predict(1, true).end) < t) this.tick = null; else { for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; along(this.predict(m, true).end) < t ? lo = m : hi = m; } this.tick = (lo + hi) / 2; } }
      const p = this.predict(this.tick ?? 1); this.land = p.land; this.runOut(); this.w.setAim(p.land, clamp(Math.hypot(p.land.x - b.x, p.land.z - b.z) * .028, .7, 6));
    }
    this.w.hidePin = this.putting && this.dist < (f.mini ? 2.4 : 7); this.camAddress(); this.w.address(b, this.aim, this.club); this.hud.update(this);
  }
  // Keep the ball clear of whatever this layout has at the bottom of the screen.
  lift() { const W = this.w; if (!['aim', 'paused'].includes(this.state) || this.zoom || W.pre?.close || this.filming || !this.hud.free()) return; W.cam.position.copy(W.wp); W.cam.lookAt(W.wl); W.cam.updateMatrixWorld(); /* where the camera is going, not where it was */ const q = W.project({ x: this.ball.x, y: this.ball.y, z: this.ball.z }), room = this.hud.free(q.x), y = q.y + (W.up || 0), base = (W.up || 0) - (W.more || 0), more = Math.round(clamp(y - base - (room - 26), 0, innerHeight * .2)); if (more !== W.more) W.lens(true, more); }
  camAddress() { if (this.w.pre?.close) return this.w.want(...this.w.closeUp());
    const p = this.putting, tall = innerHeight > innerWidth, z = this.zoom || 0, e = z * z * (3 - 2 * z), D = this.land && !p ? Math.max(this.dist * .8, Math.hypot(this.land.x - this.ball.x, this.land.z - this.ball.z)) : this.dist, d0 = p ? (tall ? 3.6 : 3) : tall ? 5.6 : 4.6, h0 = p ? 1.5 : 1.75, a0 = p ? clamp(this.dist * .8, 3, 14) : 24, s0 = tall ? (p ? .1 : -.02) : p ? .42 : .5;
    const c = this.w.behind(this.ball, this.aim, lerp(d0, p ? clamp(D * .6, 5, 14) : clamp(D * .34, 14, 74), e), lerp(h0, p ? clamp(D * .75, 5, 18) : clamp(D * .34, 13, 84), e), lerp(a0, D * .5, e), s0 * (1 - e)); this.w.want(...c, 7);
  }
  // 0 = behind the ball, 1 = high above, seeing the whole shot
  setZoom(z) { if (this.state !== 'aim') return; if (this.w.pre) this.w.pre.close = false; this.zoom = clamp(z); this.camAddress(); this.hud.zoomed(this.zoom); this.lift(); }
  setClub(d) { if (this.f.mini) return; const ok = CLUBS.filter(c => !(c.id === 'D' && this.lie !== 'tee') && (c.id !== 'P' || ['green', 'fringe', 'fairway', 'semi'].includes(this.lie) && this.yd < 40)), i = ok.indexOf(this.club); this.pick(ok[clamp(i + d, 0, ok.length - 1)]); }
  pick(c) { if (this.state !== 'aim' || c === this.club) return; const was = this.putting; this.club = this.clubKept = c; if (!allowedShots(c, this.lie).includes(this.shot)) this.shot = 'full'; if (was || c.id === 'P') this.w.grid(c.id === 'P' ? 1 : 0); audio.click(); this.refresh(true); this.hud.shot(this); }
  setShot(s) { this.shot = this.shotKept = s; if (this.o.range) this.clubKept = this.club; audio.click(); this.refresh(true); this.hud.shot(this); }
  setShape(s) { this.shape = this.shape === s ? 0 : s; audio.click(); this.refresh(true); this.hud.shot(this); }
  setLoft(s) { this.loft = this.loft === s ? 0 : s; audio.click(); this.refresh(true); this.hud.shot(this); }
  turn(r) { if (this.state !== 'aim') return; this.aim += r; this.refreshSoon(); }
  aimAt(x, z) { this.aim = Math.atan2(x - this.ball.x, -(z - this.ball.z)); this.refreshSoon(); }
  refreshSoon() { this.dirty = true; clearTimeout(this.rt); this.rt = setTimeout(() => this.state === 'aim' && this.refresh(true), 160); }
  // ---- the flick: drag sideways to aim, pull down for power, flick up through the start point to hit
  bind() {
    const c = this.w.r.domElement, touch = new Map(); let id = null, mode, sx, sy, lx, low, path, pz = null; const span = () => { const [a, b] = [...touch.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const full = () => clamp(innerHeight * .34, 140, 290);
    c.addEventListener('pointerdown', e => { audio.unlock(); touch.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touch.size === 2 && ['aim', 'swing'].includes(this.state)) { if (this.state === 'swing') this.swingCancel(); id = null; mode = null; pz = { d: span(), z: this.zoom || 0 }; return; } if (this.skip()) return; if (this.state !== 'aim' || id !== null) return; id = e.pointerId; try { c.setPointerCapture(id); } catch { } mode = null; sx = lx = e.clientX; sy = e.clientY; path = []; });
    c.addEventListener('pointermove', e => {
      if (touch.has(e.pointerId)) touch.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pz && touch.size === 2) return this.setZoom(pz.z + Math.log(pz.d / Math.max(20, span())) * 1.25);
      if (e.pointerId !== id) return; const evs = e.getCoalescedEvents?.() || []; for (const m of evs.length ? evs : [e]) {
        const x = m.clientX, y = m.clientY, dx = x - sx, dy = y - sy, t = m.timeStamp || performance.now(); if (!mode) { if (Math.hypot(dx, dy) < 9) continue; mode = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'aim' : dy > 0 ? 'swing' : 'none'; if (mode === 'swing') { low = { x, y, t }; this.swingStart(); } }
        if (mode === 'aim') { this.turn((x - lx) * (this.putting ? .0008 : .0013)); lx = x; }
        else if (mode === 'swing' && this.state !== 'swing') { mode = 'done'; return; } /* the swing was taken away: the shot timer ran out */
        else if (mode === 'swing') {
          path.push({ x, y, t }); if (y >= low.y - 1) { if (y > low.y) low = { x, y, t }; else if (t - low.t > 60) low.t = t; }
          const pull = Math.max(0, y - sy) / full(), peak = Math.max(0, low.y - sy) / full(); this.power = clamp(peak, 0, 1.1); if (pull > .3 && PRANKS[this.hex]?.horn) this.blast(); if (this.tick && this.L.tick && !this.marked && pull >= this.tick) { this.marked = true; audio.mark(); navigator.userActivation?.hasBeenActive && navigator.vibrate?.(8); } /* you can feel where the mark is without looking at it */ else if (this.marked && pull < this.tick * .9) this.marked = false; this.hud.swing(this, { power: clamp(pull, 0, 1.1), peak: this.power, path, sx, sy, full: full() });
          this.w.golfer.swingTo(this.putting ? clamp(pull, 0, 1.1) : Math.pow(clamp(pull), .8), low.y - y > 14 ? 1 : 0);
          if (y <= sy + 2 && low.y - sy > full() * .035) { const dur = t - low.t; mode = 'done'; if (dur > 1100) { this.swingCancel('Too slow. Flick up through the ball.'); return; } const ang = Math.atan2(x - low.x, low.y - y) * 57.3, back = Math.atan2(low.x - sx, low.y - sy) * 57.3 * .25, raw = ang + back, dev = clamp(Math.sign(raw) * Math.max(0, Math.abs(raw) - 1.6) / 15, -1, 1); this.hit({ power: this.power, dev, tempo: dur < 90 ? clamp((90 - dur) / 70) : dur > 420 ? -clamp((dur - 420) / 500) : 0, ang: raw, dur }); return; }
        }
      }
    });
    const end = e => { touch.delete(e.pointerId); if (touch.size < 2) pz = null; if (e.pointerId !== id) return; id = null; if (mode === 'swing') this.swingCancel(); mode = null; };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); c.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('button,input,textarea') && this.skip()) return e.preventDefault(); if (this.state !== 'aim' || e.target.closest?.('input')) return; const k = e.key, s = this.putting ? .004 : .012; if (k === 'b' || k === 'B') this.special(); else if (k === 'ArrowLeft') this.turn(-s); else if (k === 'ArrowRight') this.turn(s); else if (k === 'ArrowUp') this.setClub(-1); else if (k === 'ArrowDown') this.setClub(1); else if (k === '-' || k === '_') this.setZoom((this.zoom || 0) + .25); else if (k === '=' || k === '+') this.setZoom((this.zoom || 0) - .25); else return; e.preventDefault(); });
    c.addEventListener('wheel', e => { if (this.state === 'aim') this.setZoom((this.zoom || 0) + clamp(e.deltaY, -120, 120) * .0016); }, { passive: true });
  }
  swingStart() { this.marked = false; if (this.dirty) { this.dirty = false; clearTimeout(this.rt); this.refresh(true); } this.state = 'swing'; this.w.stepUp(.2); if (this.zoom) { this.zoom = 0; this.camAddress(); this.w.wk = 11; this.hud.zoomed(0); } this.hud.swinging(true); }
  swingCancel(msg) { this.state = 'aim'; this.w.golfer.swingTo(0); this.hud.swinging(false); this.hud.swing(this, null); if (msg) this.hud.toast(msg); }
  hit(sw) {
    this.throw(true); const o = this.opts(), b = this.ball; this.from = { x: b.x, y: b.y, z: b.z, lie: this.lie }; this.dry = { x: b.x, z: b.z }; this.b = Shot.snap(makeShot({ x: b.x, y: b.y, z: b.z }, sw, o)); this.sw = sw; this.strokes++; if (this.f.mini) this.hold = this.w.golfer.strike(sw.power, true); { const seed = this.f.mini ? stamp(this.f.clock + this.hold) : Math.floor(Math.random() * 65536); /* on mini golf this is where the obstacles are when the ball leaves */ this.sim.phase?.(seed); this.sim.random = rng(seed); this.rec = { seed, club: this.club.id, lie: this.lie, power: clamp(sw.power, 0, 1.1), cup: this.cupOf(this.lit?.cup) / CUP, ...(this.hex ? { hex: this.hex } : {}), v: { ...this.b }, next: null, strokes: this.strokes, flags: Shot.OPEN | (this.lit ? SPECIAL : 0) }; this.recs.push(this.rec); this.sim.fx = forces({ flags: 0, hex: this.hex }) ? { ...forces({ flags: 0, hex: this.hex }), ...(this.lit || {}) } : this.lit || null; if (this.sim.fx?.trail) this.w.trailTint(this.sim.fx.trail); if (PRANKS[this.hex]?.horn) this.blast(); this.w.golfer.linger = null; if (this.lit) { this.w.trailTint(this.lit.trail); this.spent++; this.high(true); this.w.golfer.linger = this.lit.linger || null; this.lit = false; } this.stunk = this.w.golfer.stunk = false; this.o.party?.launched(this.rec); } if (this.putting) this.stats.putts++;
    this.state = 'fly'; this.t = 0; this.acc = 0; this.carry = null; this.apex = 0; this.speed = 1; this.w.setAim(null); this.w.setLine(null); this.w.stepUp(.01); if (!this.f.mini) this.hold = this.w.golfer.strike(sw.power * (this.shot === 'full' ? 1 : .5), this.putting); this.contact = () => { audio.hit(this.club.id, clamp(.35 + sw.power * .7), this.lie); this.w.fx.strike(b, this.lie, this.aim, sw.power, this.w.golfer.kind); }; if (this.pal) this.pal.act.gz = [-.9, 0, 0]; if (this.lie === 'tee' && this.club.id === 'D') navigator.userActivation?.hasBeenActive && navigator.vibrate?.(12);
    this.hud.swinging(false); this.hud.flying(this, sw); this.w.trailAdd(V(this.b.x, this.b.y, this.b.z));
  }
  // The computer plays this shot: read the line, stay out of trouble, then swing.
  auto(level, plain) {
    { const n = plain ? 0 : this.specials, left = this.o.holes.length - this.k; const m = move(this.w.golfer.look).best, far = this.lie === 'tee' && this.h.par > 3 || this.yd > 230, fit = m === 'green' ? this.putting ? this.dist > 2 && this.dist < 9 : this.yd > 20 && this.yd < 170 : m === 'lie' ? ['rough', 'deep', 'bunker'].includes(this.lie) || this.yd > 60 && left <= n * 2 : m === 'long' ? far : !this.putting && this.yd > 60; if (n && fit && Math.random() < (m === 'any' && !far ? .3 : .6) * n / left * 1.6) this.special(true); }
    const f = this.f, b = this.ball, side = p => (p.x - b.x) * Math.cos(this.aim) + (p.z - b.z) * Math.sin(this.aim), bad = p => p.state === 'water' || !f.mini && ['water', 'ob'].includes(f.inBounds(p.end.x, p.end.z) ? f.surface(p.end.x, p.end.z) : 'ob');
    if (!f.mini) { for (let i = 0; i < 3; i++) { const p = this.predict(this.tick ?? 1, this.putting ? 'line' : true), at = this.putting ? p.pts.reduce((m, q) => Math.hypot(q.x - f.pin.x, q.z - f.pin.z) < Math.hypot(m.x - f.pin.x, m.z - f.pin.z) ? q : m, p.end) : p.end, far = Math.max(1, Math.hypot(at.x - b.x, at.z - b.z)), t = this.putting ? side(at) - side(f.pin) : side(at); if (Math.abs(t) < .02) break; this.aim -= clamp(t / far, -.3, .3) * (this.putting ? .85 : .9); }
      this.refresh(true); if (!this.putting && bad(this.predict(this.tick ?? 1, true))) { const a = this.aim, w = this.tick ?? 1; let ok = false; for (const [q, d] of [[1, .05], [1, -.05], [.88, 0], [1, .1], [1, -.1], [.75, 0], [.88, .1], [.88, -.1], [.6, 0], [1.06, 0], [.5, .15], [.5, -.15]]) { this.aim = a + d; if (!bad(this.predict(Math.min(1, w * q), true))) { this.tick = Math.min(1, w * q); ok = true; break; } } if (!ok) this.aim = a; } }
    const B = BOTS[level] || BOTS.standard, wait = f.mini && f.movers.length ? this.gap(B) : 0, g = () => (Math.random() + Math.random() + Math.random() - 1.5) / .75, p = clamp((this.tick ?? 1) * (1 + g() * B.p), .03, 1.02), dev = clamp(g() * B.d, -1, 1); this.plan = { power: p, dev: clamp(dev * (PRANKS[this.hex]?.botch || 1), -1, 1), tempo: 0, ang: dev * 15, dur: 200 };
    this.dirty = false; this.camAddress(); this.w.address(b, this.aim, this.club); this.w.setAim(null); this.w.setLine(null); this.hud.watching(this); this.state = 'think'; this.t = this.quick ? .55 : this.lit ? -.1 - lasts(this.lit.act) : -.2 - Math.random() * .7; if (wait) this.t = 1.95 - wait;
  }
  // Mini golf with moving parts: the computer waits for its moment, and picks its pace to match. Seconds until the putt.
  gap(B) {
    const f = this.f, b = this.ball, s = simFor(f, { stimp: this.o.course.green, cupScale: this.L.cup, random: () => .5 }), m = moment(f, this.tick ?? .5, B.gaps, (t, power) => { const q = makeShot({ x: b.x, y: f.height(b.x, b.z), z: b.z }, { power, dev: 0, tempo: 0 }, this.opts(), HALF); s.phase(stamp(f.clock + 1.4 + t + .05 + .16 * power)); let n = 0; while ((q.state === 'roll' || q.state === 'fly') && n++ < 6000) s.step(q); return q; }); this.tick = m.m; return 1.4 + m.t;
  }
  // Show someone else's shot from start to finish, then call back.
  watch(r, from, done) {
    this.closing = false; this.clean();
    const f = this.f, b = this.ball = { x: from.x, y: f.height(from.x, from.z), z: from.z }; this.from = { ...b, lie: r.lie }; this.dry = { x: b.x, z: b.z }; this.lie = r.lie; this.club = clubById(r.club); this.aim = Math.atan2(r.v.vx, -r.v.vz); this.dist = Math.hypot(f.pin.x - b.x, f.pin.z - b.z); this.yd = this.dist * YD; this.dh = f.pin.y - b.y; this.land = null; this.zoom = 0; this.shot = 'full'; this.rec2 = r; this.rim = null; this.contact = null;
    this.sim.phase?.(r.seed); if (f.mini) f.clock = r.seed / TICK - 1.75;
    this.sim.random = rng(r.seed); this.sim.cup = CUP * r.cup; this.blown = false; if (r.hex) { this.hex = r.hex; this.w.dye(PRANKS[r.hex].dye); this.weather(gale(r.hex, from, f.pin)); } this.w.golfer.stunk = r.hex === 'cloud'; this.b = { x: b.x, y: b.y + .02135, z: b.z, ...r.v, state: r.club === 'P' ? 'roll' : 'fly', t: 0 }; if (r.club === 'P') this.b.vy = 0;
    this.w.trailClear(); this.w.placeBall({ ...b, y: b.y + .0213 }); this.w.plantGrass(b); this.w.grid(this.putting && !this.filming ? .6 : 0); this.w.focus = null; this.w.pre = null; this.w.nearHint = undefined; this.w.setAim(null); this.w.setLine(null); this.w.hidePin = this.putting && this.dist < (f.mini ? 2.4 : 7); this.w.golfer.actor = null; this.camAddress(); this.w.address(b, this.aim, this.club); this.w.snap(); this.viewing = done; this.state = 'watch'; this.t = 0; this.lit = false; this.high(false); this.sim.fx = forces(r, this.w.golfer.look); this.w.trailTint(this.sim.fx?.trail); if (r.flags & SPECIAL) { if (this.filming || this.quick) this.high(true); else { const m = move(this.w.golfer.look); this.rip(m); this.t = -.1 - lasts(m.act); } } this.hud.watching(this);
  }
  // ---- every frame
  // Touching the rim is not enough: the ball has to have got away from the hole, or stopped outside it.
  lipped(b, pin) { return b.state !== 'holed' && (Math.hypot(b.x - pin.x, b.z - pin.z) > .22 || b.state === 'rest'); }
  tick_(dt) {
    if (!this.coming && this.state !== 'idle' && this.state !== 'intro' && (this.lull -= dt) < 0) { const o = this.o; if (o.contest || o.range || this.k + 1 >= o.holes.length) this.lull = 1e9; else this.prebuild(o, this.k + 1); }
    if (this.preOn !== !!this.w.pre) { this.preOn = !!this.w.pre; this.hud.root.classList.toggle('pre', this.preOn); }
    { const c = !!this.w.pre?.close; if (c !== !!this.closeOn) { this.closeOn = c; this.hud.root.classList.toggle('close', c); const u = this.w.terrain?.userData.u?.uGrid; if (u) { if (c) { this.grid0 = u.value; u.value = 0; } else if (!u.value && this.state !== 'fly') u.value = this.grid0 || 0; } if (['aim', 'watch', 'think', 'swing'].includes(this.state)) this.camAddress(); } }
    if (this.state === 'paused') return; if (this.f?.mini && !(this.state === 'fly' && !this.contact)) this.f.clock += dt; this.w.hole = this.sim ? this.sim.cup / CUP : 1; if (this.tapped) this.tapTick(dt); if (this.sink) this.sinkTick(dt); if (this.due && (this.due.t -= dt) <= 0) { const d = this.due; this.due = null; d.fn(); return; }
    if (this.state === 'intro') { this.t += dt; if (this.tour) { if (this.t < this.tour) return this.townCam(this.t / this.tour); this.tour = this.t = 0; this.introCam(0); this.w.snap(); } this.introCam(this.t / 4.6); if (this.t > (this.quick ? .9 : 5.2)) this.endIntro(); return; }
    if (this.state === 'aim' && PRANKS[this.hex]?.sway) this.rock(dt);
    if (this.state === 'aim' && this.dirty) { this.dirty = false; this.camAddress(); this.w.address(this.ball, this.aim, this.club); if (this.putting) this.refresh(false); else { const p = this.predict(this.tick ?? 1); this.land = p.land; this.runOut(); this.w.setAim(p.land, clamp(Math.hypot(p.land.x - this.ball.x, p.land.z - this.ball.z) * .028, .7, 6)); this.hud.update(this); } }
    if (this.state === 'watch') { const t = this.t += dt, p = this.rec2.power * (this.putting ? 1 : .96), G = this.w.golfer; if (t > .1 && this.w.pre) this.w.stepUp(.3); if (t < .7) return; if (this.rec2.flags & SPECIAL && !this.hazy) this.high(true); if (t < 1.5) G.swingTo(p * smooth(.7, 1.45, t), 0); else { if (PRANKS[this.rec2.hex]?.horn) this.blast(); G.stunk = false; this.state = 'fly'; this.t = 0; this.acc = 0; this.carry = null; this.apex = 0; this.speed = 1; this.hold = G.strike(this.rec2.power, this.putting); this.contact = () => { audio.hit(this.club.id, clamp(.35 + this.rec2.power * .7), this.lie); this.w.fx.strike(this.ball, this.lie, this.aim, this.rec2.power, G.kind); }; this.w.trailAdd(V(this.b.x, this.b.y, this.b.z)); } return; }
    if (this.state === 'think') { const t = this.t += dt, s = this.plan, G = this.w.golfer; if (t > .7 && this.w.pre) this.w.stepUp(.3); if (t < 1.15) return; const q = this.putting ? s.power : Math.pow(clamp(s.power), .8); if (t < 1.95) return G.swingTo(q * smooth(1.15, 1.9, t), 0); this.hit(s); return; }
    if (this.state !== 'fly') return; const b = this.b, W = this.w; if (this.contact) { if ((this.hold -= dt) > 0) return; this.contact(); this.contact = null; } this.t += dt; // the ball waits for the club
    this.acc += dt * this.speed * (this.putting ? 1 : b.state === 'fly' ? 1.3 : 1.15); let n = 0; const rate = 1 / 240;
    const R = this.o.range, picker = R && this.w.fest?.userData;
    while (this.acc > rate && (b.state === 'fly' || b.state === 'roll') && n++ < 160) {
      this.acc -= rate; const vy = Math.hypot(b.vx, b.vy, b.vz), e = this.sim.step(b); if (picker) { if (picker.clang(b)) { audio.pin(); audio.trunk(); if (!R.game) this.hud.toast('You got the ball picker!'); R.picker(); } R.track(b, picker.van.position); } this.apex = Math.max(this.apex, b.y - this.from.y); if (this.f.inBounds(b.x, b.z) && !this.f.isWater(b.x, b.z)) this.dry = { x: b.x, z: b.z };
      if (e && this.f.mini) this.clatter(e, vy, b); if (e) { if (e.startsWith('bounce')) { const s = e.slice(7); if (this.carry === null) { this.carry = Math.hypot(b.x - this.from.x, b.z - this.from.z) * YD; this.landed = s; } audio.bounce(s, vy); if (vy > (s === 'bunker' || s === 'sand' ? 4 : 7)) W.fx.land(b, s, vy, this.ca ?? this.aim); } else if (e === 'splash') { audio.splash(); W.fx.splash(b, vy); } else if (e === 'leaves') { audio.leaves(); W.fx.leaves(b); } else if (e === 'through') { audio.leaves(); W.fx.leaves(b); this.hud.toast('Straight through the tree'); } else if (e === 'skip') { audio.splash(); W.fx.splash(b, 12); if (b.skip === 1) this.hud.toast('It skips!'); } else if (e === 'trunk') audio.trunk(); else if (e === 'pin') audio.pin(); else if (e === 'lip') { audio.tone(700, .05, { g: .15 }); this.rim = b; } else if (e === 'holed') this.drop(b.into); }
      if (this.rim === b && this.lipped(b, this.f.pin)) { this.rim = null; this.rimmed = true; this.hud.toast('Lipped out'); this.w.groan(1); }
      if (!this.putting && (this.dots = (this.dots || 0) + 1) % 5 === 0) W.trailAdd(b); // counted across frames: a fast screen takes only one or two steps in each
    }
    if (this.f.mini) this.f.clock = this.sim.now(b); if (!this.sink) W.placeBall(b); if (this.putting && n) W.trailAdd({ x: b.x, y: b.y, z: b.z }); this.flightCam(b, dt); this.hud.live(this);
    if (b.state !== 'fly' && b.state !== 'roll') { this.state = 'settle'; this.later(() => this.settle(), b.state === 'holed' ? 1450 : this.putting ? 450 : 900); } else if (!this.putting && this.t > 1.2) this.hud.skip(this.speed < 5 ? 'Tap to speed up' : this.speed < 9 ? 'Tap again to finish' : null); if (this.filming) this.hud.skip(null);
  }
  // Curbs, bumpers, boost pads, pipes and the cannon.
  clatter(e, v, b) {
    const W = this.w; if (e === 'wall' || e === 'knock') audio.knock(v); else if (e === 'bumper') { audio.boing(); if (b.disc) b.disc.lit = 1; } else if (e === 'boost') audio.zoom(); else if (e.startsWith('rail')) e === 'rail:loop' ? audio.zoom() : audio.pipe(); else if (e === 'kick') { audio.bang(); for (let i = 0; i < 24; i++) W.fx.add(0, b.x, b.y + .08, b.z, b.vx * .4 + (Math.random() - .5) * .7, .2 + Math.random() * .5, b.vz * .4 + (Math.random() - .5) * .7, new THREE.Color('#e9ecee'), .08 + Math.random() * .1, .7 + Math.random() * .7, { a: .4, grow: .4, drag: 2.4, g: -.1 }); }
  }
  flightCam(b) {
    if (this.f.mini) { // stay behind and above the ball, turning gently towards the hole
      const f = this.f, W = this.w, [x, z] = [f.pin.x - b.x, f.pin.z - b.z], q = Math.hypot(x, z), v = Math.hypot(b.vx, b.vz); if (!this.quick && q < Math.min(1, .3 + v * .6) && v > .05 && f.clear(b.x, b.z, f.pin.x, f.pin.z)) this.closing = true; if (this.closing && q < 1.6) return this.cupCam(this.ca ?? this.aim, 4.2);
      const [tx, tz] = f.aimFrom(b.x, b.z), want = Math.atan2(tx - b.x, -(tz - b.z)); let d = want - (this.ca ??= this.aim); d = Math.atan2(Math.sin(d), Math.cos(d)); this.ca += clamp(d, -1, 1) * .018; const a = this.ca, up = b.rail ? 2.5 : 1.95, far = b.rail ? 3.4 : 2.7, cx = b.x - Math.sin(a) * far, cz = b.z + Math.cos(a) * far; W.want(V(cx, Math.max(b.y, f.height(cx, cz)) + up, cz), V(b.x + Math.sin(a) * .9, b.y, b.z - Math.cos(a) * .9), 3.4); return;
    }
    const W = this.w, v = Math.hypot(b.vx, b.vz); if (this.putting) { const d = this.dist, near = Math.hypot(this.f.pin.x - b.x, this.f.pin.z - b.z); if (!this.quick && near < Math.min(1.5, .35 + v * .75) && v > .05) this.closing = true; if (this.closing && near < 2.2) return this.cupCam(this.aim, 4.2); if (d > 5) { const a = Math.atan2(this.f.pin.x - b.x, -(this.f.pin.z - b.z)), q = Math.hypot(this.f.pin.x - b.x, this.f.pin.z - b.z); if (q > 1.2) W.want(...W.behind(b, a, 3, 1.35, Math.max(1.5, q * .8), .4), 1.6); } return; }
    if (this.t < .85) { W.want(W.wp, V(b.x, b.y, b.z), 9); return; }
    const a = v > 1.5 ? Math.atan2(b.vx, -b.vz) : this.ca ?? this.aim; this.ca = a; const far = clamp(5 + v * .42, 5, 24), up = clamp(1.8 + v * .16 + (b.state === 'fly' ? 1.5 : 0), 1.8, 7.5), x = b.x - Math.sin(a) * far, z = b.z + Math.cos(a) * far; const g = this.f.inBounds(x, z) ? this.f.height(x, z) : b.y - 3;
    W.want(V(x, Math.max(b.y + up, g + 1.6), z), V(b.x + Math.sin(a) * v * .35, b.y - (b.state === 'fly' ? v * .06 : 0), b.z - Math.cos(a) * v * .35), this.t < 1.6 ? 3.2 : 4.2);
  }
  // A caption for anything worth talking about, for the player and for anyone watching.
  comment() {
    if (!this.calls || this.filming || this.o.range || this.o.contest && this.b.state !== 'holed') return; const b = this.b, f = this.f, p = f.pin, q = this.from, look = this.w.golfer.look?.name || '', left = Math.hypot(b.x - p.x, b.z - p.z), end = b.state === 'holed' ? 'hole' : b.state === 'water' ? 'water' : f.mini ? f.on(b.x, b.z) ? 'green' : 'ob' : f.surface(b.x, b.z);
    const s = { mini: !!f.mini, strokes: this.viewing ? this.rec2.strokes : this.strokes, par: this.h.par, putt: this.putting, from: Math.hypot(q.x - p.x, q.z - p.z), lie: this.lie, left, yards: Math.hypot(b.x - q.x, b.z - q.z) * YD, end, lip: this.rimmed && end !== 'hole', name: look.length > 12 ? look.split(' ')[0] : look }, t = Calls.line(s, this.said ??= []); if (t) this.hud.call(t);
  }
  settle() {
    if (this.state !== 'settle') return; this.high(false); this.comment(); this.rimmed = false; if (this.viewing) { const v = this.viewing; this.viewing = null; this.state = 'wait'; return this.rec2.flags & Shot.TAPIN && this.b.state !== 'holed' ? this.tap(this.b, v) : v(); }
    const run = this.run, b = this.b, f = this.f, go = (msg, tone, flag = 0) => { this.hud.banner(msg, tone); this.state = 'wait'; this.log(flag); this.later(() => this.state === 'wait' && this.run === run && this.upNext(), msg ? 1300 : 350); };
    if (this.o.range) return this.o.range.landed(this); if (this.o.contest) return this.measured(); if (b.state === 'holed') return this.holed(); const total = Math.hypot(b.x - this.from.x, b.z - this.from.z) * YD, s = f.surface(b.x, b.z);
    if (this.strokes === 1 && this.h.par > 3) { const ok = s === 'fairway' || s === 'green' || s === 'fringe'; this.stats.fw = ok; if (ok) this.stats.drive = Math.round(total); }
    if (f.mini && (b.state === 'water' || !f.on(b.x, b.z))) { const wet = b.state === 'water'; this.strokes++; this.ball = { ...this.from }; audio.groan(); if (this.limit()) return; return go([wet ? 'Splash' : 'Off the course', 'One-stroke penalty. Play it again from the same spot.'], 'bad', wet ? Shot.WET : Shot.OUT); }
    if (b.state === 'water') { this.strokes++; const d = this.dropSpot(); this.ball = this.grid({ ...d }); audio.groan(); this.w.groan(.8); if (this.limit()) return; return go(['In the water', 'One-stroke penalty. Dropping by the hazard.'], 'bad', Shot.WET); }
    if (s === 'ob') { this.strokes++; this.ball = { ...this.from }; audio.groan(); if (this.limit()) return; return go(['Out of bounds', 'Stroke and distance. Playing again from the same spot.'], 'bad', Shot.OUT); }
    this.ball = this.grid({ x: b.x, z: b.z }); const left = Math.hypot(f.pin.x - b.x, f.pin.z - b.z); if (s === 'green' && this.strokes <= this.h.par - 2) this.stats.gir = true;
    if (left < this.L.tap && s === 'green' && (!f.mini || f.clear(b.x, b.z, f.pin.x, f.pin.z, 0) && Math.abs(b.y - f.pin.y) < .1)) { this.strokes++; this.stats.putts++; this.tapin = true; return this.tap(b, () => this.holed()); } if (this.limit()) return;
    const run2 = this.dist > .1 ? ((b.x - this.from.x) * (f.pin.x - this.from.x) + (b.z - this.from.z) * (f.pin.z - this.from.z)) / this.dist - this.dist : 0, past = f.mini || Math.abs(run2) < left * .6 ? 'left' : run2 > 0 ? 'past' : 'short';
    this.sour = ['deep', 'bunker', 'sand'].includes(s) || this.putting; if (this.putting) { const a = new Actor(this.w.golfer, 'ready', { idle: false }); this.w.golfer.fade(.4); a.o.at = [-.75, .1]; a.o.turn = -.7; a.play(left < 1 ? 'facepalm' : 'slump'); } if (this.putting) return go(left < 1.5 ? null : [left * 3.281 > 99 ? `${Math.round(left * YD)} yd ${past}` : `${Math.round(left * 3.281)} ft ${past}`, '']);
    const lie = { fairway: 'Fairway', green: 'On the green', fringe: 'On the fringe', semi: 'First cut', rough: f.course.biome === 'snow' ? 'Snow' : 'Rough', deep: f.course.biome === 'snow' ? 'Deep snow' : 'Deep rough', bunker: 'Bunker', sand: 'Sandy waste', path: 'Cart path', tee: 'Tee box' }[s]; const ft = left * 3.281;
    if (s === 'green' && ft < 12 && this.dist > 30) { audio.crowd(ft < 5 ? .8 : .4); this.w.cheer(ft < 5 ? 1 : .55); } go([lie, s === 'green' ? `${Math.round(ft)} ft from the hole` : `${Math.round(total)} yd${this.carry && total > 60 ? `, ${Math.round(this.carry)} carry` : ''}`], ['fairway', 'green'].includes(s) ? 'good' : s === 'bunker' || s === 'deep' ? 'bad' : '');
  }
  // Contests: one shot, measured where it stops.
  measured() {
    const kind = this.o.contest, b = this.b, f = this.f, ace = b.state === 'holed', wet = b.state === 'water'; this.ball = this.grid(ace ? { x: f.pin.x, z: f.pin.z } : { x: b.x, z: b.z }); const s = ace ? 'green' : f.surface(this.ball.x, this.ball.z), out = !wet && s === 'ob', flags = Shot.HOLED | (wet ? Shot.WET : 0) | (out ? Shot.OUT : 0), v = Con.mark(kind, f, this.ball, flags), top = this.o.party.top?.v ?? Con.MISS, yd = Con.yards(f, this.ball);
    this.state = 'done'; this.stats.fw = null; this.log(flags); this.w.grid(0); this.w.setAim(null); this.w.setLine(null); const miss = v >= Con.MISS, good = !miss && v < top; if (miss) audio.groan(); else { const k = ace ? 2 : kind === 'pin' ? v < 60 ? 1.4 : v < 180 ? .8 : .3 : yd > 300 ? 1.2 : yd > 260 ? .7 : .3; audio.crowd(Math.min(1.8, k)); this.w.cheer(k); }
    this.hud.banner(miss ? [wet ? 'In the water' : out ? 'Out of bounds' : 'Missed the fairway', kind === 'drive' && !wet && !out ? `${this.hud.d(yd / YD)}, but it does not count` : 'That one does not count'] : [Con.text(kind, v), good ? top < Con.MISS ? 'The new one to beat' : 'The one to beat' : `${Con.text(kind, top)} is the one to beat`], miss ? 'bad' : good ? 'good' : '');
    if (this.pal) this.pal.g.visible = false; const i = this.o.holes[this.k], r = { i, par: this.h.par, strokes: v, ...this.stats, recs: this.recs, last: this.k === this.o.holes.length - 1 }; this.hud.show(false); this.o.onHole(r);
  }
  grid(p) { p.x = Shot.spot(p.x); p.z = Shot.spot(p.z); p.y = this.f.height(p.x, p.z); return p; }
  // Fill in how the last shot ended, for replays and for anyone watching.
  log(flags) { const r = this.rec; if (!r || !(r.flags & Shot.OPEN)) return; r.next = { x: this.ball.x, z: this.ball.z }; r.strokes = this.strokes; r.flags = flags | r.flags & SPECIAL; this.o.party?.settled(r); }
  dropSpot() { const f = this.f, d = this.dry, a = Math.atan2(this.from.x - d.x, this.from.z - d.z); for (let r = 1.5; r < 60; r += 1.5) for (const t of [0, .5, -.5, 1.1, -1.1]) { const x = d.x + Math.sin(a + t) * r, z = d.z + Math.cos(a + t) * r; if (f.inBounds(x, z) && f.dist('water', x, z) < -1 && !f.isWater(x, z) && f.surface(x, z) !== 'bunker' && !f.treesNear(x, z)?.some(q => Math.hypot(q.x - x, q.z - z) < 1.2)) return { x, z }; } return { x: this.from.x, z: this.from.z }; }
  limit() { if (this.strokes < this.h.par + 5) return false; this.strokes = this.h.par + 5; this.picked = true; this.holed(); return true; }
  holed() { const d = this.strokes - this.h.par; this.state = 'done'; this.ball = this.grid({ x: this.f.pin.x, z: this.f.pin.z }); this.log(Shot.HOLED | (this.tapin ? Shot.TAPIN : 0) | (this.picked ? Shot.PICKED : 0)); this.w.grid(0); this.w.setAim(null); this.w.setLine(null); if (!this.picked) { const k = d <= -2 ? 1.6 : d === -1 ? 1 : d === 0 ? .4 : .15; audio.crowd(Math.min(1.8, k * (1 + .4 * (this.o.fans || 0)))); this.w.cheer(k); } this.w.celebrate(this.from, this.picked || d > 1 ? 'facepalm' : d === 1 ? 'shrug' : d === 0 ? ['nod', 'clap', 'tip'][Math.random() * 3 | 0] : d === -1 ? ['pump', 'pump', 'brush', 'tip'][Math.random() * 4 | 0] : Math.random() < .5 ? (Math.random() < .6 ? 'jump' : 'bow') : DANCES[Math.random() * DANCES.length | 0], d > 0 ? { frown: .35, browL: .3, browR: .3 } : { smile: .8, open: d < 0 ? .3 : 0 }, audio.vape); if (this.pal) this.pal.g.visible = false; const i = this.o.holes[this.k], r = { i, par: this.h.par, strokes: this.strokes, ...this.stats, picked: this.picked, recs: this.recs, last: this.k === this.o.holes.length - 1 }; this.picked = this.tapin = false; this.hud.show(false); this.o.onHole(r); }
  next() { this.k++; if (this.k >= this.o.holes.length || this.o.over?.()) { this.stop(); this.o.onDone(); } else this.hole(); }
}
