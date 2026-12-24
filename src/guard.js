// Keeps a round going when something breaks: an error in a frame, a ball that never stops, a screen that never comes back.
// It carries on from where the ball lay, and only asks the player when that did not help. Nothing is ever sent anywhere: a report is copied by hand.
const LIMIT = { fly: 40, settle: 6, wait: 6, intro: 14, think: 30, watch: 32, swing: 15, done: 9, paused: 1.5, idle: 4, aim: 4 };
const num = (...v) => v.every(Number.isFinite), tidy = s => String(s || '').replace(/https?:\/\/[^/\s)]+/g, '').replace(/\?[^\s:)]*/g, '');
export class Guard {
  constructor(X) { Object.assign(this, X); this.bad = {}; this.errs = []; this.path = []; this.mends = []; this.still = 0; this.sig = ''; this.old = this.store.get('oops', null); addEventListener('error', e => e.error && this.log('page', e.error)); addEventListener('unhandledrejection', e => this.log('later', e.reason)); }
  log(where, e) { const text = `${where}: ${tidy(e?.message || e)}`, l = this.errs.at(-1); if (l?.text === text) { l.n++; return; } console.error(e); this.errs.push({ text, n: 1, at: tidy(e?.stack).split('\n').slice(1, 4).map(s => s.trim()).join(' < '), t: Date.now() }); if (this.errs.length > 6) this.errs.shift(); try { this.store.set('oops', { t: Date.now(), text: this.report() }); } catch { } }
  // Run one part of a frame. An error in one part must not stop the others, or the next frame.
  step(name, fn) { try { fn(); this.bad[name] = 0; } catch (e) { this.log(name, e); const n = this.bad[name] = (this.bad[name] || 0) + 1; if (name === 'play' && n < 3) this.mend('error'); else if (n === (name === 'play' ? 3 : 120)) this.ask(); } }
  // Once a frame: has anything been in the same place for too long?
  tick(dt) {
    const P = this.play, s = P.state, party = this.party(), empty = !this.ui.firstChild; if (s !== this.was) { this.path.push(`${s}${s === 'fly' ? ` ${P.club?.id} from ${P.lie}` : ''}`); if (this.path.length > 14) this.path.shift(); this.was = s; if (s !== 'paused' && s !== 'idle') this.last = s; }
    if (P.filming || this.asked) return; const b = P.b, sig = `${s}|${P.recs?.length}|${P.k}|${P.run}|${P.due ? 1 : 0}|${empty}|${party?.up?.i}`; if (sig !== this.sig) { this.sig = sig; this.still = 0; } else this.still += dt; if (s === 'fly' && b && !num(b.x, b.y, b.z, b.vx, b.vy, b.vz)) return this.mend('ball lost');
    if (s !== 'idle' && P.ball && !num(P.ball.x, P.ball.z)) { P.ball = { ...(num(P.from?.x, P.from?.z) ? P.from : P.f.teePos) }; return this.mend('ball lost'); } const c = this.world.cam; if (!num(c.position.x, c.position.y, c.position.z, c.quaternion.x, c.quaternion.w)) { c.position.set(0, 30, 0); c.quaternion.set(0, 0, 0, 1); if (s === 'idle') this.home(); else return this.mend('camera lost'); }
    if (this.still < LIMIT[s]) return; const far = party && (party.up?.kind === 'far' || party.wait || party.sheet || party.ride || party.order === 'together'), hidden = this.hud.root.hidden;
    if (s === 'aim' ? empty && hidden : s === 'fly' || s === 'intro' || s === 'think' || s === 'watch' || s === 'swing' ? true : s === 'settle' ? !P.due : s === 'wait' || s === 'done' ? empty && !P.due && !far : s === 'paused' ? empty : s === 'idle' ? empty && !party : false) { this.still = 0; this.log('stuck', `${s}${party ? ' (with others)' : ''}`); this.mend('stuck'); }
  }
  // Put things right. Three times in half a minute means it is not working: ask.
  mend(why) {
    const now = performance.now(); this.mends = this.mends.filter(t => now - t < 30000); this.mends.push(now); this.path.push(`(${why})`); if (this.mends.length > 3) return this.ask(); const P = this.play, s = P.state; try {
      if (s === 'idle') return this.home(); if (s === 'paused') { P.state = this.last || 'aim'; if (P.state === 'swing') P.state = 'aim'; return; } if (s === 'swing') return P.swingCancel(); if (s === 'done') { if (!this.party()) this.next(); return; } P.recover(); if (why !== 'error' || s !== 'aim') this.hud.toast('That got stuck, so play carries on from here');
    } catch (e) { this.log('mend', e); this.ask(); }
  }
  ask() { if (this.asked) return; this.asked = true; this.show(`<div class="sheet"><div class="card"><h2>Something went wrong</h2><p>${this.party() ? 'Your game is kept. Restart, then rejoin it from the menu.' : 'Your round is kept up to your last shot. Restart, then pick it up from the menu.'}</p><div class="row"><button class="btn go" data-act="gfresh">Restart the game</button><button class="btn" data-act="gon">Try to carry on</button><button class="btn ghost" data-act="greport">Copy a report</button></div></div></div>`); }
  on() { this.asked = false; this.mends = []; this.bad = {}; this.still = 0; this.show(''); try { this.play.state === 'idle' ? this.home() : this.play.recover(); } catch (e) { this.log('carry on', e); this.ask(); } }
  report() {
    const P = this.play, o = P?.o, f = P?.f, r = v => Number.isFinite(v) ? Math.round(v * 10) / 10 : v, g = this.world?.r?.info?.memory; return [`BimmyGolf v${this.version} problem report`, `Device: ${navigator.userAgent}`, `Screen: ${innerWidth} x ${innerHeight} at ${devicePixelRatio}${matchMedia('(display-mode: standalone)').matches || navigator.standalone ? ', from the home screen' : ''}${g ? `, ${g.geometries} shapes, ${g.textures} pictures` : ''}`,
      `Place: ${P?.state || 'starting'}${o && P.state !== 'idle' ? `, ${o.course?.id} hole ${f?.hole?.n ?? '?'}, shot ${P.strokes + 1}, ${P.lie}, ${P.club?.id}, ball ${r(P.ball?.x)} ${r(P.ball?.z)}${this.party?.() ? ', with others' : ''}` : ''}`, `Before that: ${this.path.join(', ') || 'nothing yet'}`, ...(this.errs.length ? this.errs.map(e => `Error${e.n > 1 ? ` x${e.n}` : ''}: ${e.text}${e.at ? ` [${e.at}]` : ''}`) : ['No errors seen this time']), ...(this.old && !this.errs.length && Date.now() - this.old.t < 7 * 864e5 ? ['', 'Last time:', this.old.text] : [])].join('\n').slice(0, 5000);
  }
}
// Give up on something that never answers.
export const within = (p, s, text) => { let t; return Promise.race([p, new Promise((ok, no) => { t = setTimeout(() => text ? no(new Error(text)) : ok(), s * 1000); })]).finally(() => clearTimeout(t)); };
