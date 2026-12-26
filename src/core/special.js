// Special swings. Everybody gets the same number, and everybody has their own way of using one.
export const SPECIAL = 32; // the mark on a shot, next to the others in shots.js
// far: carries this much further. true: misses by this much. cup: size of the hole. read: aim allows for wind. line: the whole line of a putt shows. lie: any lie plays like fairway.
// through: trees do not stop it. skip: bounces off water, so many times. run: how much less the turf slows it. stop: shows where it will finish. linger: the swing after this one is still helped. trail: colour behind the ball.
// spin: backspin. dice: rolled for. stink: the next rival suffers. best: where the computer uses it. eyes: how stoned they look. tint: the haze, inner and outer.
export const MOVES = {
  bimmy: { act: 'bimmied', ask: 'Get bimmied', on: 'Bimmied', did: 'is bimmied', far: 1.10, true: .4, through: true, trail: '#9be8a0', best: 'any', eyes: 1, tint: ['#5fae6a38', '#7a5cc058'], say: 'Bimmied: trees are not really there', about: 'A rip he cannot hold in, a coughing fit, a long look at his own hand. Then golf makes sense: the ball floats straight through trees, 10% further and much straighter.' },
  herk: { act: 'sheesh', ask: 'Ice cold', on: 'Ice cold', did: 'goes ice cold', far: 1.02, true: .55, cup: 1.25, line: true, best: 'green', eyes: .6, trail: '#8fd8ff', tint: ['#8fd8ff42', '#3f7fe066'], say: 'Ice cold: bigger hole, dead straight', about: 'A big rip, a check of the pulse, sheeeeesh. The hole gets a quarter wider and the whole putting line shows. Made for the greens.' },
  hoeger: { act: 'gauge', ask: 'Run the numbers', on: 'Dialled in', did: 'has run the numbers', far: 1.02, true: .6, read: true, stop: true, best: 'any', eyes: .6, trail: '#3fe6cc', tint: ['#3fd6c038', '#2a5fb858'], say: 'Dialled in: see where the ball stops', about: 'A big rip, then a finger in the wind. He knows the wind, the bounce and the roll: a line on the ground shows exactly where the ball will stop.' },
  swet: { act: 'zen', ask: 'Find peace', on: 'At peace', did: 'has found peace', far: 1.06, true: .45, lie: true, best: 'lie', eyes: 0, trail: '#ffd9a8', tint: ['#f0c89a40', '#d987b058'], say: 'At peace: any lie plays like fairway', about: 'One deep breath. Sand, rough and slopes stop mattering for a swing.' },
  chalmers: { act: 'chug', ask: 'Chug a beer', on: 'Buzzed', did: 'is buzzed', far: 1.26, true: 1.15, skip: 3, best: 'long', eyes: .5, trail: '#ffb43a', tint: ['#e0a03a38', '#b8641a58'], say: 'Buzzed: huge power, and it skips off water', about: 'A longneck, gone in one. The next swing goes 26% further, not always where he meant. If it finds water, it skips across like a flat stone.' },
  lamson: { act: 'hype', ask: 'Pump up', on: 'Pumped up', did: 'is pumped up', far: 1.17, true: .55, run: .6, best: 'long', eyes: 0, trail: '#ff6a4a', tint: ['#ff7a5a34', '#c0203054'], say: 'Pumped up: it hits the ground running', about: 'Flex, chest, roar. The next swing goes 17% further in the air, then the ball lands hot and keeps running down the fairway.' },
  necco: { act: 'rip', ask: 'Hotbox', on: 'Hotboxed', did: 'hotboxed the tee', far: 1.07, true: .5, stink: true, linger: { far: 1.04, true: .75 }, best: 'any', eyes: 1, trail: '#c6d84a', tint: ['#a8b83a48', '#5d6b1e70'], say: 'Hotboxed: good for two swings, bad for rivals', about: 'A rip nobody else enjoys. He hits it 7% further and straighter, the smoke still helps his swing after that, and every rival’s next swing goes wide more.' },
  bill: { act: 'dice', ask: 'Roll the dice', on: 'Rolling', did: 'rolled the dice', far: 1, true: 1, dice: true, best: 'any', eyes: 0, trail: '#ff5a5a', tint: ['#e6404030', '#1d6b435c'], say: '', about: 'Seven or eleven is the swing of his life. Two, three or twelve is craps. Doubles are the hard way: dead straight, and the hole gets bigger. Anything else still helps.' },
  rahimi: { act: 'smooth', ask: 'Stay smooth', on: 'Smooth', did: 'is feeling smooth', far: 1.05, true: .33, spin: 1.7, high: 4, best: 'green', eyes: 0, trail: '#ff9fcf', tint: ['#ff9fcf34', '#8a5cff54'], say: 'Smooth: the ball stops where it lands', about: 'Fixes the jacket, drops it by the flag. The ball lands soft and stops.' },
};
// Everyone else borrows one of the nine, and the words suit anybody.
const SHARED = {
  bimmy: 'A rip far too big, a coughing fit, a long look at your own hand. Then golf makes sense: the ball floats straight through trees, 10% further and much straighter.',
  herk: 'A big rip, a check of the pulse, sheeeeesh. The hole gets a quarter wider and the whole putting line shows. Made for the greens.',
  hoeger: 'A big rip, then a finger in the wind. A line on the ground shows exactly where the ball will stop, and the aim allows for the wind.',
  swet: 'One deep breath. Sand, rough and slopes stop mattering for a swing.',
  chalmers: 'A longneck, gone in one. The next swing goes 26% further, not always where you meant. If it finds water, it skips across like a flat stone.',
  lamson: 'Flex, chest, roar. The next swing goes 17% further in the air, then the ball lands hot and keeps running.',
  necco: 'A rip nobody else enjoys. 7% further and straighter, the smoke still helps the swing after that, and every rival’s next swing goes wide more.',
  bill: 'Seven or eleven is the swing of a lifetime. Two, three or twelve is craps. Doubles are the hard way: dead straight, and the hole gets bigger. Anything else still helps.',
  rahimi: 'Fix the collar, drop it by the flag. The ball lands soft and stops.' }, LENT = Object.fromEntries(Object.entries(SHARED).map(([k, about]) => [k, { ...MOVES[k], about }]));
export const moveId = look => Object.hasOwn(MOVES, look?.id) ? look.id : Object.hasOwn(MOVES, look?.sp) ? look.sp : 'bimmy';
export const move = look => Object.hasOwn(MOVES, look?.id) ? MOVES[look.id] : LENT[moveId(look)];
export const lent = Object.entries(LENT);
export const STINK = 1.6; // how much wider a swing goes inside somebody else's cloud
export const roll = (r = Math.random) => [1 + Math.floor(r() * 6), 1 + Math.floor(r() * 6)];
export function rolled([a, b]) { const n = a + b; return n === 7 || n === 11 ? { far: 1.22, true: .12, say: `${n}! The swing of a lifetime` } : n < 4 || n === 12 ? { far: 1, true: 1.4, say: `${n}. Craps` } : a === b ? { far: 1.08, true: .2, cup: 1.25, say: `${n}! The hard way: bigger hole` } : { far: 1.11, true: .45, say: `${n}. That will do` }; }
// One for every three holes, and always at least one.
export const allowance = holes => holes > 0 ? Math.max(1, Math.floor(holes / 3)) : 0;
export const spent = recs => (recs || []).reduce((n, r) => n + (r.flags & SPECIAL ? 1 : 0), 0);
// The same for whole holes. A saved career round keeps the number (sp) and not the shots.
export const used = holes => (holes || []).reduce((n, h) => n + (h.recs ? spent(h.recs) : h.sp || 0), 0);
