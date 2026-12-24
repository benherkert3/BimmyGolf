// A session on the practice range: hands out balls, measures them, and keeps your real distances.
import { spot, measure, note, label, TARGETS } from './core/range.js';
import { YD } from './core/rng.js'; import { SPECIAL } from './core/special.js';
import { audio } from './audio.js';
export class Session {
  constructor({ cfg, log, save }) { this.cfg = cfg; this.log = log; this.save = save; this.clear(); }
  clear() { this.n = 0; this.good = 0; this.row = 0; }
  get label() { return label(this.cfg); }
  get tally() { const n = this.n; return !n ? '' : this.cfg.mode === 'putt' ? `${this.good} of ${n} holed` : this.cfg.mode === 'chip' ? `${this.good} of ${n} close` : `${this.good} of ${n} on the green`; }
  // Put the next ball down. again: the same putt once more.
  place(P, again) { const f = P.f, s = again && this.at ? this.at : this.at = spot(f, this.cfg, this.n); f.pin = { x: s.pin.x, z: s.pin.z, y: f.height(s.pin.x, s.pin.z) }; P.w.movePin(f.pin); P.w.fest?.userData.aim(f.pin); P.ball = P.grid({ x: s.x, z: s.z }); P.strokes = 0; P.recs = []; }
  // A change of target, lie or kind of practice.
  apply(P) { const k = JSON.stringify([this.cfg.mode, this.cfg.lie, this.cfg.flag]); if (k !== this.key) { this.key = k; this.clear(); P.clubKept = null; } this.place(P); P.state = 'wait'; P.setup(); }
  landed(P) {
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
  }
}
