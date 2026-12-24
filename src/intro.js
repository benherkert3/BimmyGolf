// The start of a career: five short scenes with the golfer on the course, then a few first steps in the clubhouse. Shown for the first career only.
import * as C from './core/career.js';
export function intro(X, c, done) { // X: { esc, show, stage, store, idx }
  const { esc, idx, stage } = X, e = C.nextEvent(c), k = idx[e.course], first = c.name.split(' ')[0], T = Object.values(C.TOURS); let i = -1;
  const SCENES = [
    ['look', `${c.year}, ${esc(k.place.split(',')[0])}`, `Nobody knows ${esc(first)} yet`, `<p>Six in the morning at ${esc(k.name)}. A borrowed locker, $${c.money} in the bank, and a swing people stop to watch.</p>`],
    ['point', 'The way up', 'From here to the biggest stage in golf', `<ol class="ladder">${T.map((t, n) => `<li class="${n ? '' : 'on'}"><i>${n + 1}</i><b>${t.name}</b><span>${n ? n === T.length - 1 ? 'Majors, millions, history' : 'Finish high enough to move up' : 'You are here'}</span></li>`).join('')}</ol>`],
    ['shrug', 'Every week', 'You decide how it goes', '<ul class="ways"><li><b>Play</b><span>Money, fans, and points to raise your skills</span></li><li><b>Prepare</b><span>One thing before each event: practise, rest, or play a friend for cash</span></li><li><b>Live</b><span>A caddie, sponsors, a house. People remember what you say</span></li></ul><p>Watch your energy. Skipping a week is not giving up.</p>'],
    ['scowl', 'Somebody else wants it too', esc(c.rival.name), `<p>${esc(c.rival.note)}</p><p>Same dream, same tour. You will be seeing a lot of each other.</p>`],
    ['flex', 'Your first event', esc(e.name), `<p>${esc(k.name)}. Par ${k.par}, ${k.yards.toLocaleString('en-US')} yards. ${c.holes === 18 ? 'You play all 18 holes of every round.' : `You play ${c.holes} holes of every round, and the rest is worked out from how you do.`}</p>`],
  ];
  function go(n) {
    i = n; const [act, small, big, more] = SCENES[i], end = i === SCENES.length - 1; stage.open('solo', X.look(c)); stage.zoom = 'body'; stage.flaunt(act);
    X.show(`<section class="intro"><div class="reel" aria-hidden="true">${SCENES.map((_, n) => `<i class="${n < i ? 'full' : n === i ? 'now' : ''}"></i>`).join('')}</div>${end ? '' : '<button class="skip" data-act="introskip">Skip</button>'}<div class="say"><p class="when">${small}</p><h2>${big}</h2>${more}<div class="row">${end ? '<button class="btn go" data-act="introplay">Play it now</button><button class="btn glass" data-act="introskip">Look around</button>' : '<button class="btn go" data-act="intronext">Next</button>'}</div></div></section>`);
  }
  X.store.set('introseen', true); go(0); return { next: () => i < SCENES.length - 1 && go(i + 1), skip: () => done(false), play: () => done(true) };
}
// A few things to try in the first weeks. Worked out from the career itself, so nothing has to be ticked off by hand.
const STEPS = [
  ['Play your first event', 'The big green button', c => c.stats.events > 0],
  ['Raise a skill', 'Events pay skill points. Spend them under Skills', c => C.ATTRS.some(([k]) => c.attr[k] > C.STYLES[c.style].a[k])],
  ['Prepare for an event', 'Pick one thing to do before you tee off', c => !!c.guide.prep],
  ['Get a caddie', 'Look under Team when you have the money', c => !!c.caddie],
  ['Read your messages', 'Your coach writes. So does your rival', c => !!c.guide.read],
];
export const PAY = 3;
export const finished = c => !!c.guide && STEPS.every(s => s[2](c));
export function steps(c) {
  if (!c.guide) return ''; if (c.prepped) c.guide.prep = 1; if (!c.inbox.some(m => m.unread)) c.guide.read = 1; const l = STEPS.map(s => [s, s[2](c)]), n = l.filter(q => q[1]).length;
  return `<div class="first"><h3>${n === l.length ? 'You know your way around' : 'First steps'}<i>${n} of ${l.length}</i></h3><ul>${l.map(([s, ok]) => `<li class="${ok ? 'ok' : ''}"><b>${s[0]}</b><span>${ok ? 'Done' : s[1]}</span></li>`).join('')}</ul>${n === l.length ? `<button class="btn" data-act="firstdone">Take ${PAY} skill points</button>` : `<p class="dim">Do all five for ${PAY} skill points. <button class="lk" data-act="firsthide">Hide this</button></p>`}</div>`;
}
