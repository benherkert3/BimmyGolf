// Developer aid: runs the game by hand in a background tab, faster than real time. Loaded in dev only.
const wait = ms => new Promise(r => setTimeout(r, ms)); let T = 50;
window.drive = {
  step(s = 1, dt = 1 / 60) { world.r.setAnimationLoop(null); for (let t = 0; t < s; t += dt) { play.tick_(dt); fr.tick(dt); } T += s; },
  draw() { world.update(1 / 60, T += 1 / 60); hud.tags(play); },
  // Hit a computer-chosen shot straight at the target with a small random error.
  shot(err = .03) { if (play.state !== 'aim') return play.state; if (play.specials && Math.random() < .3) play.special(); const p = (play.tick ?? 1) * (1 + (Math.random() - .5) * err * 2); play.swingStart(); play.hit({ power: p, dev: (Math.random() - .5) * err * 4, tempo: 0, ang: 0, dur: 200 }); return play.state; },
  async until(f, max = 90) { for (let t = 0; t < max; t += .25) { if (f()) return true; drive.step(.25); await wait(/settle|wait|done/.test(play.state) ? 60 : 0); } return false; },
  click(a) { const b = document.querySelector(`#ui [data-act="${a}"]:not([disabled])`); if (!b || /without|leave them/.test(b.textContent)) return false; /* waits for the others, like a patient person */ b.click(); return true; },
  // Play one party hole through: tap Ready, hit every shot, stop at the hole sheet.
  async hole(max = 60) { const log = []; for (let i = 0; i < max; i++) { if (!await drive.until(() => drive.click('fready') || play.state === 'aim' || fr.party?.sheet || play.state === 'intro' && (play.endIntro(), 0), 60)) { log.push('stuck ' + play.state); break; } if (fr.party?.sheet) break; if (play.state === 'aim') { const who = fr.party.up.name; log.push(`${who} ${play.strokes + 1} ${play.lie} ${play.club.id} ${Math.round(play.yd)}`); drive.shot(); await drive.until(() => play.state !== 'fly' && play.state !== 'swing' && play.state !== 'aim', 60); } } return log; },
};
