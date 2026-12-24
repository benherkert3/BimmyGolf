// Original background music, played live. 'lounge': electric piano, bass, soft drums and a lazy lead line.
// 'dark': darkwave / post-punk, with a picked bass, drum machine, cold strings and a chorus guitar.
import { HOLIDAY } from './carols.js';
const hz = m => 440 * Math.pow(2, (m - 69) / 12), BEAT = 60 / 78, SW = .16;
// Chords as [bass, notes...]; two eight-bar sections that take turns.
const A = [[41, 57, 60, 64, 67], [40, 55, 59, 62, 66], [38, 57, 60, 64, 65], [43, 53, 57, 59, 64], [36, 55, 59, 62, 64], [45, 55, 60, 61, 64], [38, 53, 57, 60, 64], [43, 53, 57, 60, 62]];
const B = [[45, 55, 60, 64, 67], [38, 54, 57, 60, 64], [43, 54, 57, 59, 62], [36, 55, 59, 64, 67], [42, 57, 60, 64, 66], [47, 57, 62, 63, 66], [40, 55, 59, 62, 66], [43, 53, 57, 60, 64]];
const SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79];
// Darkwave parts, all in E minor. Each bar is [bass, chord notes...]; eight bars to a section.
const Em = [40, 64, 67, 71, 66], C = [36, 64, 67, 72, 71], D = [38, 62, 66, 69, 64], Am = [45, 64, 69, 72, 71], Bm = [47, 62, 66, 71, 69], G = [43, 62, 67, 71, 69], B7 = [47, 63, 66, 71, 69];
const VERSE = [Em, Em, C, D, Em, Em, Am, Bm], HOOK = [C, D, Em, Em, C, D, Bm, Em], BREAK = [Am, Am, Em, Em, C, C, Bm, B7], LIFT = [Em, G, D, Am, Em, G, C, B7];
// Lead lines as [bar, eighth, note, length in eighths].
const HOOKL = [[0, 0, 76, 3], [0, 3, 74, 3], [0, 6, 71, 2], [1, 0, 74, 3], [1, 3, 69, 3], [1, 6, 71, 2], [2, 0, 67, 6], [2, 6, 66, 2], [3, 0, 64, 4], [3, 4, 66, 2], [3, 6, 67, 2], [4, 0, 72, 3], [4, 3, 71, 3], [4, 6, 67, 2], [5, 0, 69, 3], [5, 3, 66, 3], [5, 6, 69, 2], [6, 0, 71, 6], [6, 6, 74, 2], [7, 0, 71, 7]];
const LIFTL = [[0, 0, 79, 3], [0, 3, 78, 1], [0, 4, 76, 4], [1, 0, 74, 3], [1, 3, 71, 5], [2, 0, 69, 3], [2, 3, 71, 1], [2, 4, 74, 4], [3, 0, 72, 3], [3, 3, 71, 3], [3, 6, 69, 2], [4, 0, 71, 6], [4, 6, 74, 2], [5, 0, 79, 4], [5, 4, 78, 4], [6, 0, 76, 6], [6, 6, 74, 2], [7, 0, 75, 7]], BREAKL = [[1, 4, 76, 4], [2, 0, 71, 8], [3, 4, 67, 4], [4, 0, 72, 6], [5, 4, 71, 4], [6, 0, 66, 8], [7, 0, 71, 8]];
// Order of sections: chords, lead line, and which players are in (b bass, d drums, g guitar picking, p strings, l lead).
const SONG = [[VERSE, null, 'bd'], [VERSE, null, 'bdg'], [VERSE, null, 'bdgp'], [HOOK, HOOKL, 'bdpl'], [VERSE, null, 'bdg'], [HOOK, HOOKL, 'bdgpl'], [BREAK, BREAKL, 'pl'], [BREAK, BREAKL, 'bpgl'], [LIFT, LIFTL, 'bdpl'], [LIFT, LIFTL, 'bdgpl'], [HOOK, HOOKL, 'bdgpl']];
// The other darkwave songs, each in its own key, tempo and feel. a: a running synth, t: toms, h: a tune high on the bass.
const am = { Am: [45, 64, 69, 72, 71], F: [41, 65, 69, 72, 67], G: [43, 62, 67, 71, 69], E_: [40, 64, 67, 71, 74], C: [36, 64, 67, 72, 74], Dm: [38, 65, 69, 74, 64], E: [40, 64, 68, 71, 74] };
const NV = [am.Am, am.Am, am.F, am.F, am.Am, am.Am, am.G, am.E_], NH = [am.F, am.G, am.Am, am.C, am.F, am.G, am.E_, am.Am], NB = [am.Dm, am.Dm, am.Am, am.Am, am.F, am.F, am.E, am.E];
const NHL = [[0, 0, 72, 2], [0, 2, 76, 4], [0, 6, 74, 2], [1, 0, 74, 3], [1, 3, 71, 3], [1, 6, 67, 2], [2, 0, 69, 6], [2, 6, 71, 1], [2, 7, 72, 1], [3, 0, 79, 4], [3, 4, 76, 4], [4, 0, 77, 3], [4, 3, 76, 3], [4, 6, 72, 2], [5, 0, 74, 6], [5, 6, 76, 2], [6, 0, 71, 4], [6, 4, 67, 4], [7, 0, 69, 7]], NBL = [[0, 0, 77, 8], [1, 4, 74, 4], [2, 0, 72, 8], [3, 4, 71, 4], [4, 0, 69, 8], [5, 4, 72, 4], [6, 0, 71, 8], [7, 0, 68, 8]];
const dm = { Dm: [38, 65, 69, 74, 64], Bb: [46, 65, 70, 74, 69], Gm: [43, 62, 67, 70, 69], A: [45, 64, 69, 73, 67], F: [41, 65, 69, 72, 67], C: [36, 64, 67, 72, 74] };
const GV = [dm.Dm, dm.Dm, dm.Bb, dm.Bb, dm.Gm, dm.Gm, dm.A, dm.A], GH = [dm.Dm, dm.F, dm.C, dm.Gm, dm.Dm, dm.Bb, dm.Gm, dm.A], GB = [dm.Bb, dm.Bb, dm.F, dm.F, dm.Gm, dm.Gm, dm.A, dm.A];
const GHB = [[0, 0, 62, 2], [0, 2, 64, 1], [0, 3, 65, 3], [0, 6, 64, 2], [1, 0, 60, 3], [1, 3, 57, 5], [2, 0, 64, 3], [2, 3, 62, 1], [2, 4, 60, 4], [3, 0, 58, 4], [3, 4, 62, 4], [4, 0, 65, 3], [4, 3, 64, 3], [4, 6, 62, 2], [5, 0, 62, 3], [5, 3, 60, 1], [5, 4, 58, 4], [6, 0, 55, 4], [6, 4, 58, 4], [7, 0, 57, 4], [7, 4, 61, 4]], GBL = [[0, 0, 74, 6], [0, 6, 77, 2], [1, 0, 70, 8], [2, 0, 72, 6], [2, 6, 69, 2], [3, 0, 65, 8], [4, 0, 67, 4], [4, 4, 70, 4], [5, 0, 74, 8], [6, 0, 73, 8], [7, 0, 69, 4], [7, 4, 64, 4]];
const fs = { Fm: [42, 66, 69, 73, 71], D: [38, 66, 69, 74, 64], E: [40, 64, 68, 71, 66], Bm: [47, 66, 71, 74, 73], A: [45, 64, 69, 73, 71], Cm: [37, 64, 68, 73, 71], C7: [37, 65, 68, 73, 71] };
const SV = [fs.Fm, fs.Fm, fs.D, fs.E, fs.Fm, fs.Fm, fs.Bm, fs.Cm], SH = [fs.D, fs.E, fs.Fm, fs.A, fs.D, fs.E, fs.Cm, fs.Fm], SB = [fs.Bm, fs.Bm, fs.Fm, fs.Fm, fs.D, fs.D, fs.C7, fs.C7];
const riff = b => [[b, 0, 73, 1], [b, 1, 73, 1], [b, 2, 76, 2], [b, 4, 73, 1], [b, 5, 71, 1], [b, 6, 69, 2], [b + 1, 0, 71, 3], [b + 1, 3, 69, 1], [b + 1, 4, 66, 4]], SVL = [...riff(0), [2, 0, 74, 2], [2, 2, 73, 2], [2, 4, 69, 4], [3, 0, 71, 2], [3, 2, 68, 2], [3, 4, 64, 4], ...riff(4), [6, 0, 74, 3], [6, 3, 73, 3], [6, 6, 71, 2], [7, 0, 73, 4], [7, 4, 68, 4]];
const SHL = [[0, 0, 78, 4], [0, 4, 81, 4], [1, 0, 80, 3], [1, 3, 76, 5], [2, 0, 73, 6], [2, 6, 76, 2], [3, 0, 76, 4], [3, 4, 73, 4], [4, 0, 78, 3], [4, 3, 76, 1], [4, 4, 74, 4], [5, 0, 76, 3], [5, 3, 71, 5], [6, 0, 73, 4], [6, 4, 76, 4], [7, 0, 78, 7]];
export const SONGS = [
  { id: 'cold', name: 'Cold Front Nine', bpm: 146, feel: 'drive', lead: 'saw', parts: [...SONG, [VERSE, null, 'bg']] },
  { id: 'neon', name: 'Neon Fairway', bpm: 126, feel: 'pulse', lead: 'saw', parts: [[NV, null, 'b'], [NV, null, 'bd'], [NV, null, 'bda'], [NH, NHL, 'bdapl'], [NV, null, 'bdg'], [NH, NHL, 'bdagpl'], [NB, NBL, 'pl'], [NB, NBL, 'bapl'], [NH, NHL, 'bdapl'], [NH, NHL, 'bdagpl'], [NV, null, 'ba']] },
  { id: 'grave', name: 'Graveyard Shift', bpm: 104, feel: 'march', lead: 'glass', parts: [[GV, null, 'pt'], [GV, null, 'bpt'], [GH, null, 'bdph', GHB], [GV, null, 'bdgp'], [GH, null, 'bdgph', GHB], [GB, GBL, 'pl'], [GB, GBL, 'bdpl'], [GH, null, 'bdgph', GHB], [GV, null, 'bpt']] },
  { id: 'static', name: 'Back Nine Static', bpm: 164, feel: 'rush', lead: 'square', parts: [[SV, null, 'bd'], [SV, SVL, 'bdl'], [SV, SVL, 'bdgl'], [SH, SHL, 'bdpl'], [SV, SVL, 'bdl'], [SH, SHL, 'bdgpl'], [SB, null, 'bp'], [SB, null, 'bdgp'], [SH, SHL, 'bdgpl'], [SH, SHL, 'bdgpl'], [SV, SVL, 'bdl']] },
];
export const FESTIVE = [['all', 'All holiday', 'Carols and dark carols, mixed'], ['carols', 'Carols', 'Bells, strings and sleigh bells'], ['dark', 'Dark carols', 'Darkwave and post-punk Christmas'], ['off', 'Usual soundtrack']];
export const TRACKS = [['dark', 'Darkwave', 'Four post-punk songs: driving bass, cold synths and a drum machine'], ['lounge', 'Clubhouse', 'Easy electric piano and soft drums']];
export class Music {
  constructor() { this.on = true; this.track = 'dark'; this.level = 0; this.step = 0; this.bar = 0; this.no = 0; this.xno = 0; this.holiday = false; this.xmas = 'all'; }
  get fest() { return this.holiday && this.xmas !== 'off'; }
  get list() { return HOLIDAY.filter(s => this.xmas === 'all' || (s.feel === 'carol') === (this.xmas === 'carols')); }
  get song() { const l = this.list; return this.fest ? l[this.xno % l.length] : SONGS[this.no]; }
  // What is playing: the player's choice of soundtrack, or on a Christmas course the holiday songs, some as carols and some dark.
  get now() { return !this.fest ? this.track : this.song.feel === 'carol' ? 'carol' : 'dark'; }
  get beat() { return this.now === 'lounge' ? BEAT : 60 / this.song.bpm; }
  get steps() { return this.now !== 'lounge' && this.song.n || 8; }
  get length() { const s = this.song; return this.now === 'carol' ? s.bars.length * 2 + 1 : s.parts.length * 8; }
  tint() { if (this.lp) this.lp.frequency.value = this.now === 'lounge' ? 5200 : 8200; }
  // Christmas courses bring their own music. Anywhere else the usual soundtrack picks up where it was.
  season(on) { on = !!on; if (on === this.holiday) return; this.holiday = on; if (on) this.xno = Math.floor(Math.random() * this.list.length); if (this.xmas !== 'off') this.fresh(); }
  // On those courses the player can pick only carols, only the dark ones, both, or their usual soundtrack.
  festive(k) { if (k === this.xmas) return; this.xmas = k; this.xno = 0; if (this.holiday) this.fresh(); }
  fresh() { this.step = this.bar = 0; this.tint(); if (this.ctx) { this.next = Math.max(this.next, this.ctx.currentTime) + .5; this.echo.delayTime.setTargetAtTime(.75 * 60 / this.song.bpm, this.next, .05); } this.onSong?.(this.song); }
  // The next darkwave song. When one is skipped it starts at once; otherwise there is a breath between them.
  skip(gap = .35) { if (this.fest) { this.xno = (this.xno + 1) % this.list.length; this.tint(); } else this.no = (this.no + 1) % SONGS.length; this.step = this.bar = 0; if (this.ctx) { this.next = Math.max(this.next, this.ctx.currentTime) + gap; this.echo.delayTime.setTargetAtTime(.75 * 60 / this.song.bpm, this.next, .05); } this.onSong?.(this.song); }
  start(ctx, out) { if (this.ctx) return; this.ctx = ctx; const g = this.out = ctx.createGain(), lp = ctx.createBiquadFilter(), comp = ctx.createDynamicsCompressor(); lp.type = 'lowpass'; lp.frequency.value = this.now === 'lounge' ? 5200 : 8200; g.gain.value = 0; comp.threshold.value = -20; g.connect(lp).connect(comp).connect(out);
    const n = ctx.sampleRate * 2.2, b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const x = b.getChannelData(c); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); } const v = ctx.createConvolver(), vg = ctx.createGain(); v.buffer = b; vg.gain.value = .22; this.rev = ctx.createGain(); this.rev.connect(v).connect(vg).connect(g); const nb = this.nb = ctx.createBuffer(1, ctx.sampleRate * .3, ctx.sampleRate), y = nb.getChannelData(0); for (let i = 0; i < y.length; i++) y[i] = Math.random() * 2 - 1;
    // Chorus and echo for the darkwave guitar and strings, and a short bright room for its snare.
    this.cho = ctx.createGain(); this.cho.connect(g); this.cho.connect(this.rev); for (const [d, rate, pan] of [[.014, .6, -.7], [.021, .43, .7]]) { const dl = ctx.createDelay(.1), lfo = ctx.createOscillator(), a = ctx.createGain(), p = ctx.createStereoPanner(); dl.delayTime.value = d; lfo.frequency.value = rate; a.gain.value = .0035; p.pan.value = pan; lfo.connect(a).connect(dl.delayTime); lfo.start(); this.cho.connect(dl).connect(p); p.connect(g); p.connect(this.rev); }
    this.echo = ctx.createDelay(1); this.echo.delayTime.value = .75 * 60 / this.song.bpm; const fb = ctx.createGain(), ew = ctx.createGain(); fb.gain.value = .36; ew.gain.value = .30; this.cho.connect(this.echo); this.echo.connect(fb).connect(this.echo); this.echo.connect(ew).connect(g); this.lp = lp;
    this.next = ctx.currentTime + .1; this.timer = setInterval(() => this.run(), 90); this.set(this.level); }
  // level: 1 in menus, lower on the course, 0 to stop
  set(l) { this.level = l; if (this.out) { const v = this.on ? l * .34 : 0; this.out.gain.cancelScheduledValues(this.ctx.currentTime); this.out.gain.setTargetAtTime(v, this.ctx.currentTime, .7); if (v > 0 && this.next < this.ctx.currentTime) this.next = this.ctx.currentTime + .08; } }
  use(k) { if (k === this.track) return; this.track = k; if (this.fest) return; this.step = this.bar = 0; this.tint(); if (this.ctx) this.next = this.ctx.currentTime + .4; }
  toggle(v) { this.on = v; this.set(this.level); }
  keys(m, t, d, g) { const c = this.ctx, o = c.createOscillator(), md = c.createOscillator(), mg = c.createGain(), a = c.createGain(), p = c.createStereoPanner(); o.frequency.value = hz(m); md.frequency.value = hz(m) * 2; mg.gain.setValueAtTime(hz(m) * 1.1 * g * 6, t); mg.gain.exponentialRampToValueAtTime(1, t + .7); md.connect(mg).connect(o.frequency); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .012); a.gain.exponentialRampToValueAtTime(g * .4, t + d * .5); a.gain.exponentialRampToValueAtTime(.0001, t + d + .5); p.pan.value = (m - 62) / 28; o.connect(a).connect(p); p.connect(this.out); p.connect(this.rev); o.start(t); md.start(t); o.stop(t + d + .6); md.stop(t + d + .6); }
  bass(m, t, d) { const c = this.ctx, o = c.createOscillator(), a = c.createGain(); o.type = 'triangle'; o.frequency.value = hz(m); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(.34, t + .015); a.gain.exponentialRampToValueAtTime(.12, t + d * .8); a.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(a).connect(this.out); o.start(t); o.stop(t + d + .05); }
  hit(t, f, q, g, d, type = 'highpass') { const c = this.ctx, s = c.createBufferSource(), F = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.nb; F.type = type; F.frequency.value = f; F.Q.value = q; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(F).connect(a).connect(this.out); s.start(t); s.stop(t + d + .02); }
  kick(t) { const c = this.ctx, o = c.createOscillator(), a = c.createGain(); o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(44, t + .11); a.gain.setValueAtTime(.42, t); a.gain.exponentialRampToValueAtTime(.0001, t + .26); o.connect(a).connect(this.out); o.start(t); o.stop(t + .28); }
  run() { const c = this.ctx; if (c.state !== 'running' || !this.on || !this.level) { this.next = c.currentTime + .1; return; } while (this.next < c.currentTime + .32) { this.sound(this.next); this.next += this.beat / 2; if (this.now !== 'lounge' && this.bar >= this.length) this.skip(this.beat * 4); } }
  sound(t) { const k = this.now; k === 'dark' ? this.dark(t) : k === 'carol' ? this.carol(t) : this.play(t); if (++this.step >= this.steps) { this.step = 0; this.bar++; } }
  bell(m, t, d, g, r = 1) { const c = this.ctx, a = c.createGain(), p = c.createStereoPanner(); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .004); a.gain.exponentialRampToValueAtTime(g * .3, t + .28 * r); a.gain.exponentialRampToValueAtTime(.0001, t + d + .9 * r); p.pan.value = Math.max(-.6, Math.min(.6, (m - 74) / 30)); a.connect(p); p.connect(this.out); p.connect(this.rev); for (const [k, v] of [[1, 1], [3.01, .22], [5.4, .07]]) { const o = c.createOscillator(), e = c.createGain(); o.frequency.value = hz(m) * k; e.gain.value = v; o.connect(e).connect(a); o.start(t); o.stop(t + d + .95 * r); } }
  sleigh(t, g = .05) { for (const [d, k] of [[0, 1], [.022, .55], [.05, .35]]) { this.hit(t + d, 7400, 3.5, g * k, .09, 'bandpass'); this.hit(t + d, 10400, 5, g * k * .8, .07, 'bandpass'); } }
  // The carols: bells and strings, a soft bass, and sleigh bells on the quick ones. Twice through, fuller the second time.
  carol(t) {
    const S = this.song, n = S.bars.length, B = S.bars[this.bar % n], two = this.bar >= n, s = this.step, E = this.beat / 2, N = S.n, half = 4, c = B.c[s >= half ? B.c.length - 1 : 0], soft = S.soft; if (this.bar >= 2 * n) { if (!s) [0, 4, 7, 12].forEach((k, i) => this.bell(72 + S.bars[n - 1].c[0].r + k - (S.bars[n - 1].c[0].r > 6 ? 12 : 0), t + i * .06, E * 6, .07)); return; }
    for (const [q, m, d] of B.N) if (q === s) { this.bell(m + 12, t, E * d * .9, soft ? .13 : .165, soft ? 1.5 : 1); if (two) this.voice('triangle', m, t, E * d * .94, .10, { f: 3200, a: .03, r: .2, out: this.cho }); }
    const near = (pc, lo) => lo + ((pc - lo) % 12 + 12) % 12; const strong = N === 6 ? s === 0 : s % 4 === 0;
    if (strong || B.c.length > 1 && s === half) { this.bass(near(s && N === 8 && B.c.length < 2 ? c.t[2] : c.r, 36), t, E * (soft ? 5 : 2.4)); if (!s || B.c.length > 1) c.t.forEach(p => this.voice('sawtooth', near(p, 55), t, E * (N - s) * .97 * (B.c.length > 1 && !s ? half / N : 1), two ? .027 : .018, { f: 900, to: 1300, a: soft ? .35 : .12, r: .4, out: this.cho })); }
    else if (!soft && s % 2 === 0) c.t.slice(0, 3).forEach((p, i) => this.keys(near(p, 60), t + i * .006, E * 1.1, .046)); if (soft || two) { const l = c.t, k = [0, 1, 2, 1, 2, 1, 2, 1][s % 8]; this.keys(near(l[k], 60) + (s % 4 === 2 ? 12 : 0), t, E * 2, soft ? .046 : .026); }
    if (S.bells) { if (s % 2 === 0) this.sleigh(t, s % 4 ? .040 : .055); else if (two) this.sleigh(t, .022); if (two && (N === 8 ? s === 2 || s === 6 : s === 2 || s === 4)) this.hit(t, 3800, .6, .028, .09); if (two && strong && !s) this.kick(t); }
  }
  // One filtered oscillator note: the building block of the darkwave sounds.
  voice(type, m, t, d, g, { det = 0, f = 2000, to = f, q = .7, a = .005, r = .08, out = this.out } = {}) { const c = this.ctx, o = c.createOscillator(), F = c.createBiquadFilter(), A = c.createGain(); o.type = type; o.frequency.value = hz(m); o.detune.value = det; F.type = 'lowpass'; F.Q.value = q; F.frequency.setValueAtTime(f, t); if (to !== f) F.frequency.exponentialRampToValueAtTime(to, t + Math.min(d, .5)); A.gain.setValueAtTime(0, t); A.gain.linearRampToValueAtTime(g, t + a); A.gain.setTargetAtTime(g * .7, t + a, d * .5); A.gain.setTargetAtTime(0, t + d, r / 3); o.connect(F).connect(A).connect(out); o.start(t); o.stop(t + d + r * 2); }
  tom(t, f, g = .34) { const c = this.ctx, o = c.createOscillator(), a = c.createGain(); o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + .07); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + .28); o.connect(a); a.connect(this.out); a.connect(this.rev); o.start(t); o.stop(t + .3); }
  dark(t) {
    const S = this.song, F = S.feel, E = this.beat / 2, [chords, line, who, high] = S.parts[Math.min(S.parts.length - 1, Math.floor(this.bar / 8))], b = this.bar % 8, s = this.step, [root, ...nt] = chords[b], has = k => who.includes(k), fill = b === 7 && has('d') && s >= this.steps - 4, bar = this.steps;
    const third = nt.slice(0, 3).map(x => x % 12).includes((root + 3) % 12) ? 3 : 4, low = (m, at, d, g, f = 1500) => { this.voice('sawtooth', m, at, d, g, { f, to: 380, q: 3, r: .05 }); this.voice('square', m, at, d, g * .42, { f: 700, r: .05 }); };
    if (has('b')) {
      if (F === 'pulse') for (const h of [0, 1]) { const q = s * 2 + h, m = root + (q % 4 === 2 ? 12 : q === 13 ? 7 : 0), at = t + h * E / 2, f = 1150 + 450 * Math.sin((b * 16 + q) / 128 * Math.PI); if (q % 4) this.voice('sawtooth', m, at, E * .40, .16, { f, to: 380, q: 3, r: .05 }); else low(m, at, E * .40, .17, f); }
      else if (F === 'three') { const add = [0, null, 7, 0, 12, 7][s]; if (add !== null) low(root + add, t, E * (s ? .8 : 1.6), s ? .14 : .19, 1300); }
      else if (F === 'march') { const add = [0, null, 0, 0, 7, null, 12, 7][s]; if (add !== null) low(root + add, t, E * (s === 0 ? 1.7 : .9), .17, 1000); }
      else if (F === 'rush') low(root + (s % 2 ? 12 : 0) + (b % 4 === 3 && s > 5 ? third : 0), t, E * .72, s % 2 ? .13 : .18, 1700);
      else { const add = b % 2 ? [0, 0, 0, 0, 12, 0, 7, third][s] : [0, 0, 0, 0, 0, 0, 7, 12][s], g = s % 2 ? .15 : .19; low(root + add, t, E * .82, g); }
      this.hit(t, 2600, 1, .018, .02, 'bandpass');
    }
    if (has('d')) {
      const thump = () => { this.kick(t); this.hit(t, 3200, .8, .05, .012, 'bandpass'); };
      if (F === 'pulse') { if (s % 2 === 0) thump(); if ((s === 2 || s === 6) && !fill) this.snare(t); if (fill && s > 5) { this.snare(t); this.snare(t + E / 2); } if (s % 2) this.hit(t, 7600, .5, .055, .13); for (const h of [0, .5]) this.hit(t + h * E, 9500, .6, .020, .025); }
      else if (F === 'three') { if (s === 0 || s === 3 && b % 2) thump(); if ((s === 2 || s === 4) && !fill) s === 4 ? this.snare(t) : this.hit(t, 1900, .6, .08, .1, 'bandpass'); if (fill) this.tom(t, [180, 150, 120, 95][s - 2]); this.hit(t, 9000, .6, s % 2 ? .020 : .036, .035); }
      else if (F === 'march') { if (s === 0 || s === 5) thump(); if (s === 4) this.snare(t); if (fill) this.tom(t, [180, 150, 120, 95][s - 4]); else if (s === 3 || s === 6 || s === 7) this.tom(t, s === 6 ? 96 : 128, .24); this.hit(t, 9000, .6, s % 2 ? .016 : .030, .04); }
      else if (F === 'rush') { if (s === 0 || s === 3 || s === 5 && b % 2) thump(); if ((s === 2 || s === 6) && !fill) this.snare(t); if (fill) this.snare(t); this.hit(t, 9000, .6, s % 2 ? .024 : .042, .03); if (s === 7 && b % 2) this.hit(t, 7800, .5, .05, .16); }
      else { if ((!fill || s === 4) && (s === 0 || s === 4 || s === (b % 2 ? 5 : 3))) thump(); if ((s === 2 || s === 6) && !fill) this.snare(t); if (fill) this.tom(t, [190, 160, 130, 100][s - 4]); this.hit(t, 9000, .6, s % 2 ? .030 : .042, .035); if (s % 2) this.hit(t + E / 2, 9500, .6, .016, .025); if (s === 7 && b % 4 === 1) this.hit(t, 7800, .5, .05, .22); }
      if (s === 0 && b === 0) this.hit(t, 5200, .3, .085, 1.1);
    }
    if (has('t')) { if (s === 0 || s === 3 || s === 6) this.tom(t, s === 3 ? 124 : 92, .30); if (b % 4 === 3 && s === 7) this.tom(t, 150, .24); }
    if (has('a')) for (const h of [0, 1]) { const q = (s * 2 + h) % 8, m = nt[[0, 1, 2, 1, 3, 2, 1, 2][q]] + (q === 4 || q === 5 ? 12 : 0); this.voice('sawtooth', m, t + h * E / 2, E * .38, .026, { f: 1400 + 1500 * (b / 7), to: 700, q: 4, r: .07, out: this.cho }); }
    if (has('g')) { if (F === 'rush') { if (s % 2) nt.slice(0, 3).forEach((m, i) => this.voice('sawtooth', m, t + i * .006, E * .55, .024, { f: 3000, to: 1000, r: .10, out: this.cho })); } else { const m = nt[[0, 2, 1, 2, 3, 2, 1, 2][s]] + (s === 4 ? 12 : 0); this.voice('sawtooth', m, t, E * 1.5, .030, { f: 3400, to: 900, r: .25, out: this.cho }); this.voice('triangle', m, t, E * 1.5, .040, { f: 5000, r: .25, out: this.cho }); } }
    if (has('p') && s === 0) nt.slice(0, 3).forEach((m, i) => [-9, 8].forEach(det => this.voice('sawtooth', m - (i === 2 ? 12 : 0), t, E * (bar - .4), has('d') ? .017 : .034, { det, f: has('d') ? 1300 : 900, to: has('d') ? 1700 : 1500, a: .22, r: .7, out: this.cho })));
    if (has('j')) { if (s % 2 === 0) this.sleigh(t, s % 4 ? .034 : .048); else this.sleigh(t, .016); }
    if (has('h') && high) for (const [lb, ls, m, len] of high) if (lb === b && ls === s) { this.voice('sawtooth', m, t, E * len * .92, .085, { f: 2300, to: 800, q: 1.5, r: .12, out: this.cho }); this.voice('triangle', m, t, E * len * .92, .075, { f: 4000, r: .12, out: this.cho }); }
    if (has('l') && line) for (const [lb, ls, m, len] of line) if (lb === b && ls === s) { const soft = has('d') ? 1 : 1.7, d = E * len * .94;
      if (S.lead === 'glass') { this.voice('triangle', m, t, d, .085 * soft, { f: 6000, a: .03, r: .35, out: this.cho }); this.voice('sine', m + 12, t, d * .6, .022 * soft, { f: 9000, a: .01, r: .3, out: this.cho }); }
      else if (S.lead === 'square') { this.voice('square', m, t, d, .034 * soft, { det: -4, f: 3200, to: 1900, a: .008, r: .10, out: this.cho }); this.voice('sawtooth', m, t, d, .026 * soft, { det: 6, f: 2600, to: 1500, a: .008, r: .10, out: this.cho }); }
      else { this.voice('sawtooth', m, t, d, .046 * soft, { det: -5, f: 2900, to: 1700, a: .018, r: .18, out: this.cho }); this.voice('square', m, t, d, .022 * soft, { det: 6, f: 2200, a: .018, r: .18, out: this.cho }); } }
  }
  snare(t) { this.hit(t, 1900, .6, .20, .15, 'bandpass'); this.hit(t, 6000, .5, .07, .11); this.voice('triangle', 55, t, .05, .16, { f: 900, r: .06 }); const c = this.ctx, q = c.createBufferSource(), F = c.createBiquadFilter(), a = c.createGain(); q.buffer = this.nb; F.type = 'bandpass'; F.frequency.value = 1500; F.Q.value = .5; a.gain.setValueAtTime(.055, t); a.gain.setValueAtTime(.045, t + .17); a.gain.linearRampToValueAtTime(0, t + .20); q.connect(F).connect(a).connect(this.out); q.start(t); q.stop(t + .21); }
  play(t0) {
    const sec = Math.floor(this.bar / 8) % 4, ch = (sec === 2 ? B : A)[this.bar % 8], s = this.step, t = t0 + (s % 2 ? SW * BEAT / 2 : 0), r = Math.random, drums = this.bar > 1 && !(sec === 3 && this.bar % 8 < 2), [bs, ...nt] = ch;
    if (s === 0) nt.forEach((n, i) => this.keys(n, t + i * .012, BEAT * 2.6, .058 + r() * .012)); if (s === 5 && r() < .8) nt.slice(1).forEach((n, i) => this.keys(n, t + i * .008, BEAT * .9, .040)); if (s === 3 && r() < .3) this.keys(nt[3], t, BEAT * .6, .03);
    if (s === 0) this.bass(bs, t, BEAT * 1.4); if (s === 3) this.bass(bs + (r() < .5 ? 12 : 7), t, BEAT * .45); if (s === 4) this.bass(bs, t, BEAT * 1.1); if (s === 7 && r() < .6) this.bass(bs + pick([-1, 2, 7]), t, BEAT * .4);
    if (drums) { if (s === 0 || s === 5 || s === 3 && r() < .25) this.kick(t); if (s === 2 || s === 6) { this.hit(t + .008, 1700, .7, .10, .13, 'bandpass'); this.hit(t + .008, 5200, .6, .035, .09); } this.hit(t, 8200, .5, s % 2 ? .020 : .032, s === 7 ? .12 : .045); }
    if (sec > 0 && s % 2 === 0 || r() < .12) if (r() < (sec === 2 ? .52 : .34)) { this.m = Math.max(0, Math.min(SCALE.length - 1, (this.m ?? 4) + pick([-2, -1, -1, 1, 1, 2]))); this.keys(SCALE[this.m] + 0, t + r() * .015, BEAT * (r() < .3 ? 1.6 : .7), .052); }
  }
}
const pick = a => a[Math.floor(Math.random() * a.length)];
