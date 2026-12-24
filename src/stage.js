// The live scene behind the menus: Bimmy and Herk in front of a famous hole, or one golfer being dressed.
import { top } from './fullscreen.js'; import * as THREE from 'three';
import { Field } from './core/field.js';
import { loadCourse } from './courses.js';
import { audio } from './audio.js';
import { FACES, TAUNTS, DANCES, BASE } from './render/actor.js';
import { BIMMY, HERK, fix } from './core/looks.js';
import { move } from './core/special.js'; import { trophy } from './render/trophy.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), pick = a => a[Math.floor(Math.random() * a.length)], tall = () => innerWidth < innerHeight;
// course, hole, light, which way to look: 1 down the hole, -1 back from the tee; the last one: straight at the town square
const AWAY = { northpole: ['northpole', 9, 'snow', -1], neonmesa: ['neonmesa', 9, 'neon', 1, true] }, VIEWS = [['pebble', 6, 'evening'], ['augusta', 11, 'morning'], ['sawgrass', 16, 'morning']];
export class Stage {
  constructor(world) { this.w = world; this.on = false; this.mode = 'pair'; this.spin = 0; this.zoom = 'body'; this.bind(); this.names = [BIMMY, HERK].map(l => { const b = document.createElement('button'); b.className = 'nametag'; b.innerHTML = `<span>${l.name}</span>`; b.setAttribute('aria-label', `See ${l.name}`); b.onclick = () => this.onName?.(l.id); document.body.append(b); return { b, x: null, y: 0 }; }); }
  // The end of a round with friends: everyone in a line, the winner in front dancing, the rest taking it badly.
  podium(list, cup, id) { this.close(); this.group = list; this.cup = !!cup; this.away = AWAY[id === 'mini-xmas' ? 'northpole' : id] || null; this.open('group'); } // rounds on the invented courses end in front of their town
  // Load the backdrop once; later calls only change who is standing there.
  async open(mode = 'pair', look) { this.w.lens(false);
    this.mode = mode; if (look) this.look = look; if (this.on && this.away && mode !== 'group') this.close(); if (mode !== 'group') this.away = null; if (this.on) return this.cast(); this.on = true; this.f = null; const w = this.w; w.trailClear(); this.view ??= pick(VIEWS);
    try {
      // Without a signal, whichever backdrop is saved.
      const turn = this.turns = (this.turns || 0) + 1, over = n => { if (this.on && turn === this.turns && !w.playing && (!n || n.bad || w.next === n)) return false; if (turn === this.turns) this.on = false; return true; }; /* closed, or a round began while this was being built: the round wins */ let c, at; for (const v of [this.away, this.view, ...VIEWS.filter(v => v !== this.view)]) { if (!v) continue; c = await loadCourse(v[0]).catch(() => null); if (over()) return; if (c) { at = v; if (v !== this.away) this.view = v; break; } } if (!c) throw new Error('No backdrop'); const [, h, t, way = 1, square] = at; let f = new Field(c, c.holes[h], undefined, true); { const n = w.soon(f, t); await w.finish(n); if (over(n)) return; if (n.bad) f = new Field(c, c.holes[h]); } this.f = f; w.load(f, t, { x: 2, z: 1 }); w.golfer.g.visible = false; w.golfer.actor = null; w.pre = null; w.hidePin = false; w.placeBall({ x: f.pin.x + 1.2, y: f.pin.y + .02, z: f.pin.z + 2 });
      const T = f.teePos, [ax, az] = square ? f.toLocal(0, 0) : [f.pin.x, f.pin.z], dx = ax - T.x, dz = az - T.z, d = Math.hypot(dx, dz); this.u = [dx / d * way, dz / d * way]; this.c = V(T.x + this.u[0] * 1.5, 0, T.z + this.u[1] * 1.5); this.c.y = f.height(this.c.x, this.c.z); w.focus = this.c; w.nearHint = 2; w.plantGrass(this.c); this.snap = true; this.cast();
    } catch (e) { console.error(e); this.on = false; }
  }
  close() { if (!this.on) return; this.on = false; this.names.forEach(n => n.b.classList.remove('on')); for (const g of [...(this.pair || []), ...(this.line || []), this.solo]) if (g) this.w.leave(g); this.prize?.off(); this.prize = null; this.pair = this.solo = this.line = null; this.w.focus = null; this.w.nearHint = undefined; }
  cast() {
    if (!this.f || !this.on) return; const w = this.w; w.focus = this.c;
    if (this.line && this.mode !== 'group') { for (const g of this.line) w.leave(g); this.line = null; this.prize?.off(); this.prize = null; }
    if (this.mode === 'group') {
      this.pair?.forEach(g => g.g.visible = false); if (this.solo) this.solo.g.visible = false; if (this.line) return; if (this.cup) this.prize = trophy(w); this.line = this.group.map(p => { const g = w.join(p.look, p.won ? 'easy' : 'both', { sound: audio.vape, light: this.group.length > 2 }); g.won = p.won; g.act.o.idle = false; g.wait = p.won ? .4 : 1.2 + Math.random() * 2; g.g.visible = false; if (!p.won) g.act.mood = { frown: .9, browL: .6, browR: .6, squint: .25, worry: .8 }; return g; });
    } else if (this.mode === 'pair') {
      if (this.solo) this.solo.g.visible = false; if (!this.pair) { const s = b => ({ ...b, wearing: 0 }); this.pair = [w.join(s(BIMMY), 'pocket', { sound: audio.vape }), w.join(s(HERK), 'cane', { sound: audio.vape })]; this.pair[0].act.o.idle = this.pair[1].act.o.idle = false; this.slide = [0, 0]; this.vel = [0, 0]; this.wait = 2.6; Promise.all(this.pair.map(g => g.ready)).then(() => { this.wait = 1.6; this.pair?.forEach(g => this.photo?.(g.look, () => this.shoot(g))); }).catch(() => { }); }
      this.pair.forEach(g => g.g.visible = !!g.g.userData.ready);
    } else {
      this.pair?.forEach(g => g.g.visible = false); if (!this.solo) { this.solo = w.join(this.look, 'both', { sound: audio.vape }); this.solo.act.o.idle = true; const g = this.solo; g.ready.then(() => this.solo === g && g.built === g.look && this.photo?.(g.look, () => this.shoot(g))); } else this.dress(this.look); this.solo.g.visible = true;
    }
    this.snap = true;
  }
  // Change the golfer on show. Colours are instant; new shapes arrive from the worker.
  dress(look, zoom) { this.look = look; if (zoom) this.zoom = zoom; const g = this.solo; if (!g) return; if (g.look.id === look.id) { g.look = fix(look); g.paint(); } clearTimeout(this.ph); clearTimeout(this.dt); this.dt = setTimeout(() => g.setLook(look).then(() => { clearTimeout(this.ph); this.ph = setTimeout(() => this.solo === g && g.built === g.look && this.photo?.(g.look, () => this.shoot(g)), 500); }), 90); }
  // Photograph a golfer's head and shoulders for the menus.
  shoot(g) {
    const r = this.w.r, S = 216, N = Math.min(S * 3, r.domElement.width, r.domElement.height), /* drawn large and shrunk, for clean edges */ sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(16.5, 1, .05, 20), home = g.g.parent, was = { p: g.g.position.clone(), r: g.g.rotation.y, v: g.g.visible, emo: g.emo, tm: r.toneMapping, sh: r.shadowMap.enabled }, vp = r.getViewport(new THREE.Vector4()), rt = r.getRenderTarget();
    try {
      sc.background = new THREE.Color('#bcd3dc'); sc.environment = this.w.scene.environment; sc.environmentIntensity = .7; const k = new THREE.DirectionalLight('#fff1dd', 2.6), h = new THREE.HemisphereLight('#dcebf5', '#7d8a72', 1.5); k.position.set(3, 3.2, 2.2); sc.add(k, h, k.target);
      sc.add(g.g); g.g.position.set(0, 0, 0); g.g.rotation.y = 0; g.g.visible = true; g.emo = g.look.outfits[g.look.wearing].mood === 'sad' ? { frown: 1.15, browL: .5, browR: .5, squint: .3, worry: 1 } : { smile: .7, browL: .15, browR: .15 }; g.stand({ t: 0 }); g.bt = undefined; g.face.blink = 0; g.express(0); g.g.updateMatrixWorld(true); const m = g.mouth(), y = m.y + .035; cam.position.set(m.x + 1.62, y + .05, m.z - .42); cam.lookAt(m.x - .10, y - .012, m.z);
      const pr = r.getPixelRatio(); r.setRenderTarget(null); r.toneMapping = THREE.NeutralToneMapping; r.setViewport(0, 0, N / pr, N / pr); r.render(sc, cam); const c = document.createElement('canvas'); c.width = c.height = S; const el = r.domElement, x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(el, 0, el.height - N, N, N, 0, 0, S, S); return c.toDataURL('image/jpeg', .86);
    } catch (e) { console.warn(e); return null; } finally { home?.add(g.g); g.g.position.copy(was.p); g.g.rotation.y = was.r; g.g.visible = was.v; g.emo = was.emo; r.toneMapping = was.tm; r.setViewport(vp); r.setRenderTarget(rt); }
  }
  celebrate(dt) {
    const F = this.frame(), T = tall(), n = this.line.length; this.prize?.tick(dt, this.c, F, T, this.f); const W = this.line.filter(g => g.won).length, gap = T ? .74 : .98; this.line.forEach((g, i) => {
      if (!g.g.userData.ready) return; const lose = n - W, side = g.won ? (i - (W - 1) / 2) * gap * 1.15 - (lose === 3 ? .42 : 0) : (lose === 1 ? 1.15 : lose === 2 ? (i - W ? 1.2 : -1.2) : [-1.42, .5, 1.42][i - W]) * (T ? .84 : 1), back = g.won ? 0 : 1.05; if (!W || W === n) this.w.put(g, this.c.x + F.sx * -((i - (n - 1) / 2) * gap), this.c.z + F.sz * -((i - (n - 1) / 2) * gap), F.face); else this.w.put(g, this.c.x + F.sx * -side - F.fx * back, this.c.z + F.sz * -side - F.fz * back, F.face + (g.won ? 0 : side * -.12));
      if (g.act.busy || (g.wait -= dt) > 0) return; if (g.won) { let t; do t = pick(DANCES.concat('flex', 'pump', 'jump')); while (t === g.step); g.step = t; g.act.play(t); g.wait = .5; } else { g.act.play(pick(['slump', 'facepalm', 'slump', 'scowl', 'facepalm', 'shrug'])); g.wait = 1 + Math.random() * 2.2; }
    });
  }
  stand(b) { if (this.solo) { this.solo.act.set(b); } }
  hold(id) { const g = this.solo; if (!g) return; g.setClub({ id }); g.act.set('cane'); } // show off a club
  // Their special, as soon as the golfer who was picked is the one standing there.
  flaunt(act = move(this.look).act) { this.trick = { id: this.look.id, act }; }
  react(n) { this.trick = null; this.solo?.act.play(n); }
  bind() { const c = this.w.r.domElement; let x = null; c.addEventListener('pointerdown', e => { if (this.on) { x = e.clientX; audio.unlock(); if (this.mode === 'pair') this.poke(e); } }); addEventListener('pointermove', e => { if (x !== null && this.mode === 'solo') { this.spin += (e.clientX - x) * .011; x = e.clientX; } }); addEventListener('pointerup', () => x = null); }
  // Tap one of them and they react.
  poke(e) { if (!this.pair) return; let best = null; this.pair.forEach((g, i) => { const p = g.g.position, q = this.w.project({ x: p.x, y: p.y + 1.1, z: p.z }), d = Math.hypot(q.x - e.clientX, (q.y - e.clientY) * .5); if (q.ok && d < 110 && (!best || d < best.d)) best = { i, d }; }); if (best && !this.pair[best.i].act.busy) { this.pair[best.i].act.play(pick(['tongue', 'wink', 'flex', 'laugh', 'goofy', 'shrug'])); this.wait = 3; } }
  // Names float over their heads and glide after them.
  tags(dt) {
    if (!(this.ct > performance.now())) { this.ct = performance.now() + 1000; this.clock = top(); this.room = null; } const home = this.mode === 'pair' && !!document.querySelector('.home'); if (home !== this.wasHome) this.wasHome = home, this.room = null; if (home && !this.room) this.room = { a: document.querySelector('.home header').getBoundingClientRect().bottom, b: document.querySelector('.home .menu').getBoundingClientRect().top, w: innerWidth, h: innerHeight }; else if (this.room && (this.room.h !== innerHeight || this.room.w !== innerWidth)) this.room = null; this.names.forEach((n, i) => { const g = this.pair?.[i], show = home && !!g?.g.visible; n.b.classList.toggle('on', show); if (!g?.g.visible) { n.x = null; return; } const m = g.mouth(this.tv ??= V()), q = this.w.project({ x: m.x, y: m.y + .27, z: m.z }); if (!q.ok) return; if (n.x === null) { n.x = q.x; n.y = q.y; } const k = 1 - Math.exp(-dt * 9); n.x += (q.x - n.x) * k; n.y += (q.y - n.y) * k; n.b.style.transform = `translate(${n.x.toFixed(1)}px,${Math.max(46 + this.clock, n.y).toFixed(1)}px)`; });
  }
  // Local frame of the pair: x points at the camera, z to their right.
  frame() { const [ux, uz] = this.u; return { fx: -ux, fz: -uz, sx: uz, sz: -ux, face: Math.atan2(uz, -ux) }; }
  shove(i) {
    const A = this.pair[i], B = this.pair[1 - i], s = i ? -1 : 1; this.wait = 4.5; A.act.o.onShove = () => { this.vel[1 - i] += s * 1.25; audio.noise(.09, { f: 300, type: 'lowpass', g: .22 }); B.act.play('stumble', s, () => { const m = Math.random(); if (m < .45 && !this.again) { this.again = true; this.shove(1 - i); } else { this.again = false; B.act.play(m < .75 ? 'laugh' : 'shrug'); if (m >= .75) A.act.play('laugh'); } }); }; A.act.play('shove', s);
  }
  direct(dt) {
    const [a, b] = this.pair; if (!a.g.userData.ready || !b.g.userData.ready || a.act.busy || b.act.busy || (this.wait -= dt) > 0) return; this.wait = 2.2 + Math.random() * 3.6; const i = Math.random() < .5 ? 0 : 1, A = this.pair[i].act, B = this.pair[1 - i].act, s = i ? -1 : 1; let r; do r = pick(['stroll', 'face', 'face', 'taunt', 'dance', 'dance', 'shove', 'vape', 'vape', 'look', 'laugh']); while (r === this.last); this.last = r;
    if (r === 'face') { A.play(pick(FACES)); if (Math.random() < .5) setTimeout(() => this.on && !B.busy && B.play(pick(['laugh', 'brows', 'shrug'])), 800); } else if (r === 'taunt') { const t = pick(TAUNTS); A.play(t, -s); if (t === 'point') setTimeout(() => this.on && !B.busy && B.play(pick(['shrug', 'scowl', 'tongue'])), 700); }
    else if (r === 'dance') { let t; do t = pick(DANCES); while (t === this.step); this.step = t; A.play(t); if (Math.random() < .55) B.play(Math.random() < .7 ? t : pick(DANCES)); }
    else if (r === 'shove') this.shove(i); else if (r === 'stroll') { this.wait = 5; A.walk(.75 + Math.random() * .3, (i ? 1 : -1) * .1, 0, () => { A.gz = [-.3 * s, 0, 0]; A.play(pick(['look', 'flex', 'shrug', 'nod']), 1, () => { A.gz = [0, 0, 0]; A.walk(0, 0, 0); }); }, .95); } else if (r === 'vape') { A.play('vape'); this.wait = 4.5; if (Math.random() < .3) setTimeout(() => this.on && !B.busy && B.play('vape'), 2600); } else if (r === 'laugh') { A.play('laugh'); B.play('laugh'); } else { A.gz = [-.5 * s, 0, 0]; B.gz = [.5 * s, 0, 0]; setTimeout(() => { A.gz = B.gz = [0, 0, 0]; }, 1700); }
  }
  tick(dt, t) {
    if (!this.on || !this.f || !this.u || this.w.f !== this.f) return; this.tags(dt); const w = this.w, f = this.f, F = this.frame(), T = tall(), solo = this.mode === 'solo';
    if (this.mode === 'group') { if (this.line) this.celebrate(dt); }
    else if (solo) { if (this.solo) { const g = this.solo; if (this.trick && g.g.userData.ready && g.built === g.look && g.look.id === this.trick.id) { const a = this.trick.act; this.trick = null; g.act.play(a); } w.put(this.solo, this.c.x, this.c.z, F.face + this.spin); this.solo.g.visible = !!this.solo.g.userData.ready; } }
    else if (this.pair) { this.direct(dt); this.pair.forEach((g, i) => { this.vel[i] += (-this.slide[i] * 9 - this.vel[i] * 5.2) * dt; this.slide[i] += this.vel[i] * dt; const z = (i ? .47 : -.47) + this.slide[i]; w.put(g, this.c.x + F.sx * -z, this.c.z + F.sz * -z, F.face + (i ? .16 : -.16)); g.g.visible = !!g.g.userData.ready; }); }
    const grp = this.mode === 'group', face = solo && this.zoom === 'face', wide = Math.max(1, 1.62 / (innerWidth / innerHeight)), d = solo ? (face ? 1.55 : T ? 6.1 : 3.7) : T ? 4.1 : 3.75 * wide, sway = Math.sin(t * .13) * (solo ? .05 : .22), side = T ? 0 : solo ? (face ? .42 : 1.02) : 1.12, ly = face ? (T ? 1.36 : 1.60) : T ? (solo ? -.70 : .12 + (this.clock || 0) / innerHeight * 3.4) : 1.02, G = grp ? { d: T ? 5.9 : 5.2, side: T ? 0 : 1.35, ly: T ? -.75 : 1.0 } : null, h = face ? 1.66 : T ? 1.25 : 1.28;
    // On wide screens the golfers stand to one side, leaving room for the menu.
    // On the home screen of an upright phone, they fill the space between the title and the buttons, names and feet included.
    const r = !grp && !solo && T && this.room, px = r && Math.max(40, Math.min((r.b - r.a - 30) / 2.02, r.w / 2.02)), s = grp ? -G.side : solo ? -side : side, D = grp ? G.d : r ? r.h / (2 * px * Math.tan(w.cam.fov * Math.PI / 360)) : d, X = this.c.x + F.fx * D + F.sx * sway, Z = this.c.z + F.fz * D + F.sz * sway, y = this.c.y; const rx = -F.sx, rz = -F.sz; const cx = X + rx * s * -.0, cz = Z + rz * s * -.0;
    w.want(V(cx, Math.max(y + h, f.height(cx, cz) + .7), cz), V(this.c.x + F.sx * s, y + (grp ? G.ly : r ? (r.b - 4 - r.h / 2) / px : ly), this.c.z + F.sz * s), 4); if (this.snap) { w.snap(); this.snap = false; }
  }
}
