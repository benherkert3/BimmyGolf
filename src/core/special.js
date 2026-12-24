// Special swings. Everybody gets the same number, and everybody has their own way of using one.
export const SPECIAL = 32; // the mark on a shot, next to the others in shots.js
// far: carries this much further. true: misses by this much. cup: size of the hole. read: aim allows for wind. line: the whole line of a putt shows. lie: any lie plays like fairway.
// spin: backspin. dice: rolled for. stink: the next rival suffers. best: where the computer uses it. eyes: how stoned they look. tint: the haze, inner and outer.
export const MOVES = {
  bimmy: { act: 'bimmied', ask: 'Get bimmied', on: 'Bimmied', did: 'is bimmied', far: 1.12, true: .38, best: 'any', eyes: 1, tint: ['#5fae6a38', '#7a5cc058'], say: 'Bimmied: more power, straighter swing', about: 'A rip he cannot hold in, a coughing fit, a long look at his own hand. Then golf makes sense: the next swing goes 12% further and much straighter.' },
  herk: { act: 'sheesh', ask: 'Ice cold', on: 'Ice cold', did: 'goes ice cold', far: 1.02, true: .55, cup: 1.25, line: true, best: 'green', eyes: .6, tint: ['#8fd8ff42', '#3f7fe066'], say: 'Ice cold: bigger hole, dead straight', about: 'A big rip, a check of the pulse, sheeeeesh. The hole gets a quarter wider and the whole putting line shows. Made for the greens.' },
  hoeger: { act: 'gauge', ask: 'Run the numbers', on: 'Dialled in', did: 'has run the numbers', far: 1.02, true: .6, read: true, best: 'any', eyes: .6, tint: ['#3fd6c038', '#2a5fb858'], say: 'Dialled in: the aim allows for the wind', about: 'A big rip, then a finger in the wind. The aim marker allows for the breeze, and the swing is straighter.' },
  swet: { act: 'zen', ask: 'Find peace', on: 'At peace', did: 'has found peace', far: 1.06, true: .45, lie: true, best: 'lie', eyes: 0, tint: ['#f0c89a40', '#d987b058'], say: 'At peace: any lie plays like fairway', about: 'One deep breath. Sand, rough and slopes stop mattering for a swing.' },
  chalmers: { act: 'chug', ask: 'Chug a beer', on: 'Buzzed', did: 'is buzzed', far: 1.26, true: 1.3, best: 'long', eyes: .5, tint: ['#e0a03a38', '#b8641a58'], say: 'Buzzed: huge power, wobbly aim', about: 'A longneck, gone in one. The next swing goes 26% further, and not always where he meant.' },
  lamson: { act: 'hype', ask: 'Pump up', on: 'Pumped up', did: 'is pumped up', far: 1.19, true: .75, best: 'long', eyes: 0, tint: ['#ff7a5a34', '#c0203054'], say: 'Pumped up: a lot more power', about: 'Flex, chest, roar. The next swing goes 19% further and a little straighter.' },
  necco: { act: 'rip', ask: 'Hotbox', on: 'Hotboxed', did: 'hotboxed the tee', far: 1.09, true: .45, stink: true, best: 'any', eyes: 1, tint: ['#a8b83a48', '#5d6b1e70'], say: 'Hotboxed: more power, and bad news for whoever is next', about: 'A rip nobody else enjoys. He hits it 9% further and straighter, and every rival’s next swing goes wide more.' },
  bill: { act: 'dice', ask: 'Roll the dice', on: 'Rolling', did: 'rolled the dice', far: 1, true: 1, dice: true, best: 'any', eyes: 0, tint: ['#e6404030', '#1d6b435c'], say: '', about: 'Seven or eleven is the swing of his life. Two, three or twelve is craps. Anything else still helps.' },
  rahimi: { act: 'smooth', ask: 'Stay smooth', on: 'Smooth', did: 'is feeling smooth', far: 1.05, true: .33, spin: 1.7, high: 4, best: 'green', eyes: 0, tint: ['#ff9fcf34', '#8a5cff54'], say: 'Smooth: the ball stops where it lands', about: 'Fixes the jacket, drops it by the flag. The ball lands soft and stops.' },
};
export const move = look => Object.hasOwn(MOVES, look?.id) ? MOVES[look.id] : MOVES.bimmy;
export const STINK = 1.6; // how much wider a swing goes inside somebody else's cloud
export const roll = (r = Math.random) => [1 + Math.floor(r() * 6), 1 + Math.floor(r() * 6)];
export function rolled([a, b]) { const n = a + b; return n === 7 || n === 11 ? { far: 1.22, true: .12, say: `${n}! The swing of his life` } : n < 4 || n === 12 ? { far: 1, true: 1.4, say: `${n}. Craps` } : { far: 1.11, true: .45, say: `${n}. That will do` }; }
// One for every three holes, and always at least one.
export const allowance = holes => holes > 0 ? Math.max(1, Math.floor(holes / 3)) : 0;
export const spent = recs => (recs || []).reduce((n, r) => n + (r.flags & SPECIAL ? 1 : 0), 0);
