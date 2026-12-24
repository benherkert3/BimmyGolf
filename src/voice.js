// Two commentators in the booth, spoken by the voices already on the phone or computer. Only voices that work on the device itself are used, so no text is sent anywhere.
// The first calls the shot, the second now and then answers. Only for shots worth talking about, and never over a swing.
const syn = () => globalThis.speechSynthesis, NICE = /natural|neural|premium|enhanced|siri/i, GOOD = /daniel|arthur|oliver|serena|kate|martha|ryan|sonia|thomas|libby|google uk|samantha|aaron|guy|jenny|aria|google us/i, SILLY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|grandma|grandpa|rocko|shelley|sandy|flo|eddy|reed|espeak/i;
// The best English voices there are: natural sounding first, then British ones, because it is golf.
export function booth(list) {
  const mark = v => (NICE.test(v.name) ? 8 : 0) + (GOOD.test(v.name) ? 4 : 0) + (/en[-_]GB/i.test(v.lang) ? 3 : /en[-_](AU|IE|NZ)/i.test(v.lang) ? 2 : 0), l = list.filter(v => v.localService !== false && /^en/i.test(v.lang) && !SILLY.test(v.name)).map((v, i) => [mark(v), -i, v]).sort((a, b) => b[0] - a[0] || b[1] - a[1]).map(q => q[2]);
  return l.length ? [l[0], l.find(v => v.name !== l[0].name) || l[0]] : null;
}
// What the second one says back. {n}: the golfer.
export const BACK = {
  ace: ['I have goosebumps. Actual goosebumps.', 'I have been doing this for years, and I have never seen one cleaner.', 'Nobody touch that ball. Frame it.'],
  miniAce: ['The windmill is asking for a rematch.', 'That is a professional right there.'],
  holeout: ['I was already talking about the putt!', 'Did that really just happen?'],
  eagle: ['Somebody is in a mood today.', 'The rest of the field felt that one.'],
  bomb: ['I need to sit down.', 'You could hear that one drop from here.'],
  drive: ['I think it is still going.', 'We may need a bigger course.'],
  stiff: ['A light breeze would put that one in.', 'That is just showing off.'],
  wet: ['I hope it can swim.', 'And it was a brand new ball, too.'],
  out: ['Somebody check on that window.', 'Well. It was a nice swing.'],
  lip: ['Oh, that is just mean.', 'I would like to speak to the hole.'],
  short: ['I looked away. I am glad I did.', 'We have all been there. Not on television, though.'],
  big: ['I lost count, to be honest.', 'There is always the clubhouse.'],
};
// Said when a golfer calls on their special.
export const RITUAL = {
  bimmied: ['Oh, here we go. {n} is getting bimmied.', 'Is {n} all right? That is a long look at one hand.', 'That is a remarkable amount of smoke.'], sheesh: ['Checking for a pulse. There is none. Ice cold.', '{n} looks very sure about this one.'], gauge: ['He is doing the maths. Give him a moment.', 'Finger in the air. That is science.'],
  zen: ['Quiet please. {n} has left the building.', 'I feel calmer already.'], chug: ['That is a full beer. That was a full beer.', 'Hydration is important.'], hype: ['Somebody is very awake.', 'The birds have left the tree.'], rip: ['Oh no. Open a window.', 'Pity whoever is next.'], dice: ['And he is shaking the dice. On a golf course.', 'Come on, seven.'], smooth: ['Have you ever seen a jacket sit like that?', 'Smooth. Very smooth.'],
};
const pick = (l, said, r) => { const f = l.filter(t => !said.includes(t)), t = (f.length ? f : l)[Math.floor(r() * (f.length || l.length))]; said.push(t); while (said.length > 24) said.shift(); return t; };
export class Voice {
  constructor() { this.on = false; this.vol = .7; this.said = []; this.pair = null; const s = syn(); if (s) { const load = () => { try { this.pair = booth(s.getVoices() || []); } catch { } }; load(); s.addEventListener?.('voiceschanged', load); } }
  get can() { return !!syn() && typeof SpeechSynthesisUtterance === 'function'; }
  // Phones only let a page speak after a tap has asked it to once.
  wake() { if (this.awake || !this.can || !this.on) return; this.awake = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; syn().speak(u); } catch { } }
  say(text, second, wait) {
    if (!this.on || !this.can || !text || !this.pair || document.hidden || this.vol <= 0) return false; try { if (!wait) syn().cancel(); const u = new SpeechSynthesisUtterance(text), v = this.pair[second ? 1 : 0], same = this.pair[0] === this.pair[1]; u.voice = v; u.lang = v.lang; u.volume = Math.min(1, this.vol); u.rate = second ? 1.06 : 1.02; u.pitch = second ? same ? .8 : .95 : 1; u.onstart = () => this.onduck?.(true); u.onend = u.onerror = () => { if (!syn().pending) this.onduck?.(false); }; syn().speak(u); return true; } catch { return false; }
  }
  // A shot: the caption is what the first one says. kind picks the answer.
  shot(text, kind, name, r = Math.random) { if (!this.say(text)) return; if (BACK[kind] && r() < (/ace|holeout|eagle|lip/i.test(kind) ? .8 : .4)) this.say(pick(BACK[kind], this.said, r).replace('{n}', name || 'our golfer'), true, true); }
  ritual(act, name, r = Math.random) { const l = RITUAL[act]; if (l) this.say(pick(l, this.said, r).replace('{n}', name || 'our golfer'), r() < .5); }
  hush() { if (this.can) try { syn().cancel(); } catch { } this.onduck?.(false); }
}
export const voice = new Voice();
