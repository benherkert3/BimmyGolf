// Replays you can send: plays a finished shot again, films the picture with a caption and the game's sound, and hands over a video file.
import { HOLED, TAPIN } from './core/shots.js';
import { DANCES } from './render/actor.js';
const TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
const kind = (() => { try { return typeof MediaRecorder === 'function' && HTMLCanvasElement.prototype.captureStream ? TYPES.find(t => MediaRecorder.isTypeSupported(t)) : null; } catch { return null; } })();
export const canFilm = !!kind;
export class Clip {
  // X: { world, play, hud, audio, show, esc }. s: { rec, from, golfer, title, sub, back() }
  constructor(X) { this.X = X; this.on = null; this.logo = new Image(); this.logo.src = './icon-192.png'; document.addEventListener('visibilitychange', () => document.hidden && this.stop('The replay stopped because the game went out of sight.')); }
  start(s) {
    if (this.on || !s?.rec) return; const { world: W, play: P, hud, audio } = this.X; const tall = innerHeight > innerWidth, c = document.createElement('canvas'); [c.width, c.height] = tall ? [720, 1280] : [1280, 720];
    const on = this.on = { s, c, x: c.getContext('2d', { alpha: false }), t: 0, end: null, bits: [], was: { ball: { ...P.ball }, strokes: P.strokes, state: P.state, golfer: W.golfer, run: P.run } }; P.due = null; if (s.golfer) W.swap(s.golfer); document.documentElement.classList.add('filming');
    this.X.show('<div class="rolling"><i></i><span>Filming the replay</span><button data-act="clipstop">Cancel</button></div>'); P.o?.party?.park?.(); P.filming = true; const shots = [...s.lead || [], { rec: s.rec, from: s.from }], roll = () => { const q = shots.shift(); P.sink = null; P.strokes = q.rec.strokes - 1; P.watch(q.rec, q.from, () => shots.length ? on.cut = .7 : this.landed()); hud.show(false); }; on.roll = roll; roll();
    try { const st = c.captureStream(30); on.tap = audio.tap?.(); on.tap?.stream.getAudioTracks().forEach(t => st.addTrack(t)); const r = on.r = new MediaRecorder(st, { mimeType: kind, videoBitsPerSecond: 6e6, audioBitsPerSecond: 128e3 }); r.ondataavailable = e => e.data.size && on.bits.push(e.data); r.onerror = () => this.stop('This device could not film the replay.'); r.onstop = () => on.keep && this.done(on); this.draw(); r.start(500); } catch (e) { console.warn('clip', e); this.stop('This device could not film the replay.'); }
  }
  landed() { // the ball has come to rest: a word from the golfer, then cut
    const on = this.on, { world: W, play: P, audio } = this.X; if (!on) return; const f = on.s.rec.flags; P.state = 'done'; on.end = .9; if (f & HOLED && !on.s.still) { if (!(f & TAPIN)) audio.crowd(1.2); W.setLine(null); W.celebrate(on.s.from, DANCES[Math.random() * DANCES.length | 0], { smile: .8, open: .3 }); on.end = 3.4; }
  }
  // Called straight after the game draws, while the picture is still there to copy.
  frame(dt) { const on = this.on; if (!on) return; on.t += dt; this.draw(); if (on.cut > 0 && (on.cut -= dt) <= 0) on.roll(); if (on.t > 26 && on.end === null) on.end = 0; if (on.end !== null && (on.end -= dt) <= 0) this.finish(); }
  draw() {
    const { s, c, x, t } = this.on, g = this.X.world.r.domElement, W = c.width, H = c.height, k = Math.max(W / g.width, H / g.height), w = W / k, h = H / k; x.drawImage(g, (g.width - w) / 2, (g.height - h) / 2, w, h, 0, 0, W, H);
    const q = Math.min(1, t / .5), a = q * q * (3 - 2 * q), m = 44, y = H - m; const s0 = x.createLinearGradient(0, H - 300, 0, H); s0.addColorStop(0, 'rgba(8,20,14,0)'); s0.addColorStop(1, 'rgba(8,20,14,.78)'); x.globalAlpha = a; x.fillStyle = s0; x.fillRect(0, H - 300, W, 300); x.textAlign = 'left'; x.fillStyle = '#fff'; let z = 60; do { x.font = `800 ${z}px Archivo, sans-serif`; z -= 2; } while (x.measureText(s.title).width > W - m * 2 && z > 24); x.fillText(s.title, m, y - 46); x.font = '500 28px Archivo, sans-serif'; x.fillStyle = 'rgba(255,255,255,.88)'; x.fillText(s.sub, m, y, W - m * 2);
    x.font = '800 30px Archivo, sans-serif'; const l = this.logo; let at = m; if (l.complete && l.naturalWidth) { x.drawImage(l, m, m - 6, 62, 62); at += 76; } x.fillStyle = 'rgba(8,20,14,.35)'; x.fillText('BimmyGolf', at + 2, m + 37); x.fillStyle = '#fff'; x.fillText('BimmyGolf', at, m + 35); x.globalAlpha = 1;
  }
  finish() { const on = this.on; if (!on) return; on.keep = true; this.close(); }
  close() { // put the game back as it was
    const on = this.on, { world: W, play: P } = this.X; this.on = null; document.documentElement.classList.remove('filming'); P.filming = false; P.viewing = null; P.due = null; on.tap?.stop(); try { on.r?.state !== 'inactive' && on.r?.stop(); } catch { } if (P.run === on.was.run) { P.ball = on.was.ball; P.strokes = on.was.strokes; P.state = on.was.state; P.sink = null; P.contact = null; W.swap(on.was.golfer); W.placeBall({ ...P.ball, y: P.ball.y + .0213 }); W.trailClear(); }
  }
  stop(why) { const on = this.on; if (!on) return; this.close(); if (this.X.play.run === on.was.run) on.s.back(); if (why) this.X.hud.toast(why); }
  done(on) {
    const type = kind.split(';')[0], blob = new Blob(on.bits, { type }); if (this.url) URL.revokeObjectURL(this.url); this.url = URL.createObjectURL(blob); this.back = on.s.back; const name = `BimmyGolf ${on.s.title} ${on.s.sub}`.replace(/[^\w .-]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 80); this.file = new File([blob], `${name}.${type === 'video/mp4' ? 'mp4' : 'webm'}`, { type }); let share = false; try { share = !!navigator.canShare?.({ files: [this.file] }); } catch { }
    if (this.X.play.run !== on.was.run) return; const e = this.X.esc; this.X.show(`<div class="sheet"><div class="card clip"><h2>${e(on.s.title)}</h2><video src="${this.url}" controls loop playsinline autoplay muted></video><div class="row">${share ? '<button class="btn go" data-act="clipshare">Share</button>' : ''}<a class="btn ${share ? 'ghost' : 'go'}" href="${this.url}" download="${e(this.file.name)}">Save video</a><button class="btn ghost" data-act="clipback">Back</button></div><p class="dim">If saving does nothing, press and hold the video.</p></div></div>`);
  }
  async share() { try { await navigator.share({ files: [this.file] }); } catch (e) { if (e?.name !== 'AbortError') this.X.hud.toast('Sharing did not work. Save the video instead.'); } }
  leave() { if (this.url) URL.revokeObjectURL(this.url); this.url = this.file = null; this.X.show(''); this.back?.(); }
}
// The shot worth showing from a list of finished balls: { recs, tee, golfer, who, val (lower is better), title }
export function pick(l) { const far = q => { const n = q.recs.length, f = n > 1 ? q.recs[n - 2].next : q.tee, t = q.recs[n - 1].next; return Math.hypot(t.x - f.x, t.z - f.z); }; const q = l.filter(q => q.recs?.length && q.recs.at(-1).next).sort((a, b) => a.val - b.val || far(b) - far(a))[0]; if (!q) return null; const n = q.recs.length, at = i => ({ rec: q.recs[i], from: i ? q.recs[i - 1].next : q.tee }), z = at(n - 1), near = q => Math.hypot(q.from.x - q.rec.next.x, q.from.z - q.rec.next.z) < 2.6; /* a tap-in alone is dull: show what set it up */ return { ...q, ...z, lead: n > 1 && !q.still && near(z) ? [at(n - 2)] : null }; }
