// A session on the practice range: hands out balls, measures them, and keeps your real distances. It also runs the range challenges.
import { spot, measure, note, label, TARGETS } from './core/range.js';
import * as D from './core/drills.js'; import { YD } from './core/rng.js'; import { SPECIAL } from './core/special.js';
import { audio } from './audio.js';
export class Session {
  constructor({ cfg, log, save, drill, seed, over }) { this.cfg = cfg; this.log = log; this.save = save; this.over = over; this.clear(); if (drill) this.game = D.fresh(drill, seed); }
  clear() { this.n = 0; this.good = 0; this.row = 0; }
  get label() { const g = this.game, k = g?.k; return !g ? label(this.cfg) : k === 'sand' ? `Spot ${Math.min(6, g.at + 1)} of 6` : k === 'putt' ? `Putt ${g.at + 1}` : k === 'cart' ? 'Lead the cart' : label({ mode: 'full', flag: g.flag }); }
  get name() { return this.game ? D.DRILLS[this.game.k].name : 'Practice'; }
  get ball() { const g = this.game; return g?.k === 'sand' ? `, shot ${g.shots + 1}` : `, ball ${this.n + 1}${g && D.DRILLS[g.k].balls ? ` of ${D.DRILLS[g.k].balls}` : ''}`; }
  get tally() { const n = this.n, g = this.game; if (g) return g.k === 'flags' ? `${g.at} of 6 flags` : g.k === 'putt' ? `${g.score} in a row` : D.say(g.k, g.score); return !n ? '' : this.cfg.mode === 'putt' ? `${this.good} of ${n} holed` : this.cfg.mode === 'chip' ? `${this.good} of ${n} close` : `${this.good} of ${n} on the green`; }
  // Put the next ball down. again: the same putt once more.
  place(P, again) { if (this.game) return this.deal(P); const f = P.f, s = again && this.at ? this.at : this.at = spot(f, this.cfg, this.n); f.pin = { x: s.pin.x, z: s.pin.z, y: f.height(s.pin.x, s.pin.z) }; P.w.movePin(f.pin); P.w.fest?.userData.aim(f.pin); P.ball = P.grid({ x: s.x, z: s.z }); P.strokes = 0; P.recs = []; }
  // A change of target, lie or kind of practice.
  apply(P) { const k = JSON.stringify([this.cfg.mode, this.cfg.lie, this.cfg.flag]); if (k !== this.key) { this.key = k; this.clear(); P.clubKept = null; } this.place(P); P.state = 'wait'; P.setup(); }
  landed(P) {
    if (this.game) return this.played(P);
    const b = P.b, f = P.f, c = this.cfg, d = v => P.hud.d(v), ft = v => v * 3.281 < 1 ? 'Inches' : P.hud.units === 'm' ? `${v.toFixed(1)} m` : `${Math.round(v * 3.281)} ft`, holed = b.state === 'holed', wet = b.state === 'water', m = measure(P.from, holed ? f.pin : b, f.pin), s = holed ? 'green' : wet ? 'water' : f.surface(b.x, b.z), rec = P.rec, carry = P.carry; this.n++;
    let msg, ok;
    if (c.mode === 'putt') { ok = holed; this.row = ok ? this.row + 1 : 0; msg = holed ? ['Holed it', this.row > 1 ? `${this.row} in a row` : ''] : [`${ft(m.left)} ${Math.abs(m.long) < m.left * .6 ? m.side > 0 ? 'right' : 'left' : m.long > 0 ? 'past' : 'short'}`, this.twice ? '' : 'Same putt again']; }
    else if (c.mode === 'chip') { ok = holed || s === 'green' && m.left < 3.05; msg = holed ? ['Chipped in', 'Straight in the hole'] : [wet ? 'In the water' : `${ft(m.left)} from the hole`, ok ? 'Close enough for one putt' : s === 'green' ? 'On the green' : s === 'bunker' ? 'In the bunker' : 'Missed the green']; }
    else {
      const g = TARGETS[c.flag]; ok = holed || s === 'green' && m.left < g.r * 1.3; const near = m.left < 25, off = Math.abs(m.side) * YD, side = off < 2 ? 'on line' : `${d(Math.abs(m.side))} ${m.side > 0 ? 'right' : 'left'}`; msg = holed ? ['In the hole', 'From all the way back here'] : [carry ? `${d(carry / YD)} carry` : `${d(m.total)}`, wet ? 'In the pond' : `${carry && m.total * YD - carry > 1.5 ? `${d(m.total)} total, ` : ''}${near ? `${ft(m.left)} from the flag` : `${d(Math.abs(m.long))} ${m.long > 0 ? 'past' : 'short'}, ${side}`}`];
      if (carry > 20 && rec.power > .93 && rec.power < 1.05 && P.shot === 'full' && ['tee', 'fairway'].includes(P.from.lie) && !(rec.flags & SPECIAL)) { note(this.log, P.club.id, carry); this.save(); }
    }
    if (ok) { this.good++; audio.crowd(holed ? .9 : .25); } if (wet) audio.groan?.(); if (!holed && !wet) P.w.fest?.userData.left(b.x, b.z);
    P.ball = P.grid(holed ? { x: f.pin.x, z: f.pin.z } : { x: b.x, z: b.z }); P.log(0); P.state = 'wait'; P.hud.banner(msg, ok ? 'good' : wet ? 'bad' : ''); const run = P.run; P.later(() => { if (P.run !== run || P.state !== 'wait') return; const again = c.mode === 'putt' && !holed && !this.twice; this.place(P, again); this.twice = again; P.setup(); }, holed ? 1500 : 1250);
  }  // ---- range challenges
  begin(P, k, seed) { this.game = D.fresh(k, seed); this.clear(); P.high?.(false); this.deal(P); P.state = 'wait'; P.setup(); }
  blow(P, mph, turn) { const s = mph * .447; P.o.wind.mph = mph; Object.assign(P.wind, { x: Math.sin(turn) * s, z: -Math.cos(turn) * s, mph }); P.pred = null; }
  deal(P) {
    const f = P.f, g = this.game, q = D.deal(g, f); g.flag = q.flag; this.near = 1e9; this.hit = false; this.n = g.n; P.clubKept = null; if (q.mph !== undefined) this.blow(P, q.mph, q.turn);
    f.pin = { x: q.pin.x, z: q.pin.z, y: f.height(q.pin.x, q.pin.z) }; P.w.movePin(f.pin); P.w.fest?.userData.aim(f.pin); P.ball = P.grid({ x: q.x, z: q.z }); P.strokes = 0; P.recs = [];
  }
  // How near the ball comes to the picker, low enough to have hit it.
  track(b, p) { if (b.y - p.y < 2.2) this.near = Math.min(this.near, Math.hypot(b.x - p.x, b.z - p.z)); }
  picker() { this.hit = true; }
  played(P) {
    const b = P.b, f = P.f, g = this.game, k = g.k, holed = b.state === 'holed', wet = b.state === 'water', on = holed ? 'green' : wet ? 'water' : f.surface(b.x, b.z), left = holed ? 0 : Math.hypot(b.x - f.pin.x, b.z - f.pin.z), far = v => P.hud.units === 'm' ? `${v.toFixed(v < 9.95 ? 1 : 0)} m` : v * YD > 30 ? `${Math.round(v * YD)} yd` : `${Math.max(1, Math.round(v * 3.281))} ft`, tap = on === 'green' && left < P.L.tap, m = D.mark(g, { holed, wet, on, left, tap, hit: this.hit, near: this.near }), pts = `${m.pts} point${m.pts === 1 ? '' : 's'}`; this.n = g.n; if (m.ok) this.good++;
    const msg = k === 'flags' ? m.ok ? [holed ? 'In the hole' : 'On the green', g.done ? 'That is all six' : `${g.at} of 6 flags`] : [wet ? 'In the pond' : `${far(left)} from the flag`, g.over ? 'That was the last ball' : 'Same flag again']
      : k === 'calls' ? [holed ? 'In the hole' : wet ? 'In the pond' : `${far(left)} from the flag`, pts] : k === 'cart' ? this.hit ? ['You got the ball picker', pts] : [this.near < 60 ? `Missed by ${far(Math.max(.3, this.near - 1.5))}` : 'Nowhere near', pts]
        : k === 'putt' ? m.ok ? ['Holed it', g.score > 1 ? `${g.score} in a row` : 'The next one is longer'] : [`${far(left)} away`, 'That ends the streak'] : m.on ? [wet ? 'In the water' : on === 'green' ? `${far(left)} left` : { bunker: 'In the bunker', fringe: 'On the fringe' }[on] || 'Off the green', wet ? 'Play it again from there' : ''] : m.ok ? [`Down in ${g.last}`, g.last < 2 ? 'Straight in the hole' : g.last < 3 ? 'Up and down' : ''] : ['Six shots is the most', 'On to the next spot'];
    if (m.ok) audio.crowd(holed || this.hit || g.done ? .9 : .3); else if (wet) audio.groan?.(); if (!holed && !wet && k !== 'sand') P.w.fest?.userData.left(b.x, b.z);
    P.ball = P.grid(holed || k === 'sand' && !m.on ? { x: f.pin.x, z: f.pin.z } : wet && m.on ? { ...P.from } : { x: b.x, z: b.z }); P.log(0); P.state = 'wait'; P.hud.banner(msg, m.ok ? 'good' : wet ? 'bad' : ''); this.near = 1e9; this.hit = false; const run = P.run;
    P.later(() => { if (P.run !== run || this.game !== g) return; if (g.over) { P.state = 'done'; P.w.grid(0); P.w.setAim(null); P.w.setLine(null); P.hud.show(false); return this.over(g); } if (P.state !== 'wait') return; if (m.on) P.clubKept = null; else this.deal(P); P.setup(); }, holed || g.over ? 1500 : 1150);
  }
}
