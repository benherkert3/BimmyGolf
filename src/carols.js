// Holiday music for the Christmas courses. The carols are all old enough to belong to everyone (the youngest is from 1916); the arrangements are ours.
// A carol is written as bars: chord, then notes as name+length in eighths ('.' is a rest). '/' in a chord changes it for the last beats.
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const note = s => { const [, l, a, o, d] = s.match(/^([A-G.])(#|b)?(\d)?:(\d+)$/); return [l === '.' ? 0 : 12 * (+o + 1) + PC[l] + (a === '#' ? 1 : a === 'b' ? -1 : 0), +d]; };
const chord = s => { const [, l, a, m, x] = s.match(/^([A-G])(#|b)?(m)?(7)?$/), r = (PC[l] + (a === '#' ? 1 : a === 'b' ? 11 : 0)) % 12; return { r, t: [0, m ? 3 : 4, 7, ...(x ? [10] : [])].map(i => (r + i) % 12) }; };
const bars = (n, text) => text.trim().split('|').map(b => { const [c, ...l] = b.trim().split(/\s+/); let s = 0; const N = []; for (const q of l) { const [m, d] = note(q); if (m) N.push([s, m, d]); s += d; } if (s !== n) throw new Error('A bar does not add up: ' + b); return { c: c.split('/').map(chord), N }; });
const JV = `C G4:2 E5:2 D5:2 C5:2 | C G4:6 G4:1 G4:1 | C G4:2 E5:2 D5:2 C5:2 | F A4:8 | F A4:2 F5:2 E5:2 D5:2 | G B4:8 | G G5:2 G5:2 F5:2 D5:2 | C E5:8 |
  C G4:2 E5:2 D5:2 C5:2 | C G4:8 | C G4:2 E5:2 D5:2 C5:2 | F A4:6 A4:2 | F A4:2 F5:2 E5:2 D5:2 | G G5:2 G5:2 G5:2 G5:2 | G7 A5:2 G5:2 F5:2 D5:2 | C C5:4 G5:4`;
const JC = `C E5:2 E5:2 E5:4 | C E5:2 E5:2 E5:4 | C E5:2 G5:2 C5:3 D5:1 | C E5:8 | F F5:2 F5:2 F5:3 F5:1 | C F5:2 E5:2 E5:2 E5:1 E5:1 | D7/G E5:2 D5:2 D5:2 E5:2 | G D5:4 G5:4 |
  C E5:2 E5:2 E5:4 | C E5:2 E5:2 E5:4 | C E5:2 G5:2 C5:3 D5:1 | C E5:8 | F F5:2 F5:2 F5:3 F5:1 | C F5:2 E5:2 E5:2 E5:1 E5:1 | G7 G5:2 G5:2 F5:2 D5:2 | C C5:8`;
const DA = `F C5:3 Bb4:1 A4:2 G4:2 | F F4:2 G4:2 A4:2 F4:2 | C7/F G4:1 A4:1 Bb4:1 G4:1 A4:3 G4:1 | C7/F F4:2 E4:2 F4:4`;
const DB = `C7 G4:3 A4:1 Bb4:2 G4:2 | F A4:3 Bb4:1 C5:2 G4:2 | F/Dm A4:1 B4:1 C5:2 D5:1 E5:1 F5:2 | C E5:2 D5:2 C5:4 | F C5:3 Bb4:1 A4:2 G4:2 | F F4:2 G4:2 A4:2 F4:2 | Bb/F D5:1 D5:1 D5:1 D5:1 C5:3 Bb4:1 | C7/F A4:2 G4:2 F4:4`;
const WV = `G G4:2 G4:1 A4:1 G4:1 F#4:1 | C E4:2 E4:2 E4:2 | A7 A4:2 A4:1 B4:1 A4:1 G4:1 | D F#4:2 D4:2 D4:2 | B7 B4:2 B4:1 C5:1 B4:1 A4:1 | Em G4:2 E4:2 D4:1 D4:1 | Am/D7 E4:2 A4:2 F#4:2 | G G4:4 D4:2`;
const WC = `G G4:2 G4:2 G4:2 | D F#4:4 F#4:2 | Em G4:2 F#4:2 E4:2 | D D4:4 A4:2 | G B4:2 A4:2 G4:2 | G D5:2 D4:2 D4:1 D4:1 | Am/D7 E4:2 A4:2 F#4:2 | G G4:4 D4:2`;
const SN = `C G4:3 A4:1 G4:2 | C E4:6 | C G4:3 A4:1 G4:2 | C E4:6 | G D5:4 D5:2 | G B4:6 | C C5:4 C5:2 | C G4:6 | F A4:4 A4:2 | F C5:3 B4:1 A4:2 | C G4:3 A4:1 G4:2 | C E4:6 | F A4:4 A4:2 | F C5:3 B4:1 A4:2 | C G4:3 A4:1 G4:2 | C E4:6 |
  G D5:4 D5:2 | G7 F5:3 D5:1 B4:2 | C C5:6 | C E5:6 | C C5:2 G4:2 E4:2 | G7 G4:3 F4:1 D4:2 | C C4:6 | C .:6`;
const JW = `D D5:4 C#5:3 B4:1 | D A4:6 G4:2 | D F#4:4 E4:4 | D D4:6 A4:2 | G B4:6 B4:2 | A7 C#5:6 C#5:2 | D D5:6 D5:2 | D D5:2 C#5:2 B4:2 A4:2 | D A4:3 G4:1 F#4:2 D5:2 | D D5:2 C#5:2 B4:2 A4:2 | D A4:3 G4:1 F#4:2 F#4:2 | D F#4:2 F#4:2 F#4:2 F#4:1 G4:1 | D A4:6 G4:1 F#4:1 | A E4:2 E4:2 E4:2 E4:1 F#4:1 | A7 G4:6 F#4:1 E4:1 | D D4:2 D5:4 B4:2 | D A4:3 G4:1 F#4:2 G4:2 | D/A7 F#4:4 E4:4 | D D4:8 | D .:8`;
const carol = (id, name, bpm, n, text, o = {}) => ({ id, name, bpm, n, feel: 'carol', bars: bars(n, text), ...o });
// The dark ones use the same players as the darkwave songs: [chords, tune, players, tune high on the bass]. j is a shaker of sleigh bells.
const K = { Em: [40, 64, 67, 71, 66], C: [36, 64, 67, 72, 71], D: [38, 62, 66, 69, 64], Am: [45, 64, 69, 72, 71], B: [47, 63, 66, 71, 69], G: [43, 62, 67, 71, 69], Bm: [47, 62, 66, 71, 69] };
const tune = (n, text) => bars(n, text).flatMap(({ N }, b) => N.map(([s, m, d]) => [b, s, m, d])), harm = text => text.trim().split(/\s+/).map(c => K[c]);
const GA = `Em E4:2 B4:2 B4:2 A4:2 | Em G4:2 F#4:2 E4:2 D4:2 | Am E4:2 F#4:2 G4:2 A4:2 | B B4:6 E4:2 | Em E4:2 B4:2 B4:2 A4:2 | Em G4:2 F#4:2 E4:2 D4:2 | Am E4:2 F#4:2 G4:2 A4:2 | B B4:6 B4:2`;
const GB = `Am C5:2 A4:2 B4:2 C5:2 | G D5:2 E5:2 B4:2 A4:2 | Em G4:2 E4:2 F#4:2 G4:2 | D A4:4 G4:2 A4:2 | G B4:4 C5:2 B4:2 | Bm B4:2 A4:2 G4:2 F#4:2 | Em E4:4 G4:1 F#4:1 E4:2 | D A4:4 G4:2 A4:2`;
const GC = `G B4:2 C5:2 D5:2 E5:2 | Bm B4:2 A4:2 G4:2 F#4:2 | Em E4:8 | Em .:8 | G B4:2 C5:2 D5:2 E5:2 | Bm B4:2 A4:2 G4:2 F#4:2 | Em E4:8 | Em .:8`;
const up = (l, k = 12) => l.map(([b, s, m, d]) => [b, s, m + k, d]);
const BELL = tune(6, Array(8).fill('Em G5:2 F#5:1 G5:1 E5:2').join('|')), BELL2 = tune(6, Array(8).fill('Em B5:2 A5:1 B5:1 G5:2').join('|')), FALL = tune(6, `Em E5:2 E5:1 D5:1 C5:1 B4:1 | Em E5:2 E5:1 D5:1 C5:1 B4:1 | C E5:4 G5:2 | C E5:4 G5:2 | Am A5:2 A5:1 G5:1 F#5:1 E5:1 | Am A5:2 A5:1 G5:1 F#5:1 E5:1 | B B4:4 D#5:2 | B F#5:6`);
const SI = harm('Em Em D D C C B B'), SF = harm('Em Em C C Am Am B B'), SE = harm('Em Em Em Em Em Em Em Em');
// 'Black Ice Christmas' is a new tune.
const XV = harm('Em Em C C G G D Bm'), XH = harm('C D Em G C D B Em'), XB = harm('Am Am Em Em C C B B');
const XVL = tune(8, `Em .:4 B4:2 E5:2 | Em D5:3 B4:5 | C .:4 G4:2 B4:2 | C C5:3 G4:5 | G .:4 B4:2 D5:2 | G G5:3 D5:5 | D .:2 F#5:2 E5:2 D5:2 | Bm B4:8`);
const XHL = tune(8, `C G5:3 E5:3 C5:2 | D F#5:3 D5:3 A4:2 | Em G5:2 F#5:2 E5:4 | G D5:3 B4:5 | C E5:3 G5:3 C6:2 | D A5:4 F#5:4 | B D#5:3 F#5:3 B5:2 | Em E5:8`);
const XBL = tune(8, `Am C5:8 | Am .:4 E5:4 | Em B4:8 | Em .:4 G4:4 | C E5:8 | C .:4 G5:4 | B F#5:8 | B D#5:8`);
const GD = harm('Em Em Am B Em Em Am B'), GH = harm('Am G Em D G Bm Em D'), GO = harm('G Bm Em Em G Bm Em Em'), a = tune(8, GA), b = tune(8, GB), c = tune(8, GC);
export const HOLIDAY = [
  carol('jingle', 'Jingle Bells', 176, 8, JV + '|' + JC, { bells: 1 }),
  { id: 'rest', name: 'God Rest Ye, After Midnight', bpm: 148, feel: 'drive', lead: 'saw', key: 4, parts: [[GD, null, 'bdj'], [GD, up(a), 'bdjl'], [GH, up(b), 'bdgjl'], [GO, up(c), 'bdgpjl'], [GD, null, 'bdg'], [GD, up(a), 'bdgjl'], [GH, up(b), 'bpl'], [GO, up(c), 'bdgpjl'], [GO, up(c), 'bdgpjl'], [GD, null, 'bdj']] },
  carol('deck', 'Deck the Halls', 168, 8, [DA, DA, DB].join('|'), { bells: 1 }),
  carol('wish', 'We Wish You a Merry Christmas', 164, 6, [WV, WC, WV].join('|'), { bells: 1 }),
  { id: 'shched', name: 'Shchedryk in Black', bpm: 168, n: 6, feel: 'three', lead: 'glass', key: 4, parts: [[SE, BELL, 'l'], [SI, BELL, 'bl'], [SI, BELL, 'bpjl'], [SI, BELL2, 'bdjl'], [SF, FALL, 'bdgpjl'], [SI, BELL2, 'bdgpjl'], [SI, BELL, 'pjl'], [SF, FALL, 'bpl'], [SF, FALL, 'bdgpjl'], [SI, BELL2, 'bdgpjl'], [SI, BELL, 'bdjl'], [SE, BELL, 'l']] },
  carol('joy', 'Joy to the World', 150, 8, JW, { bells: 1 }),
  { id: 'ice', name: 'Black Ice Christmas', bpm: 138, feel: 'drive', lead: 'square', key: 4, parts: [[XV, null, 'bj'], [XV, null, 'bdj'], [XV, XVL, 'bdjl'], [XH, XHL, 'bdgpjl'], [XV, XVL, 'bdgjl'], [XH, XHL, 'bdgpjl'], [XB, XBL, 'pjl'], [XB, XBL, 'bpgl'], [XH, XHL, 'bdpjl'], [XH, XHL, 'bdgpjl'], [XV, null, 'bdj']] },
  carol('silent', 'Silent Night', 84, 6, SN, { soft: 1 }),
];
