// One-line captions after shots worth talking about. `line` picks something that has not been said lately, or nothing at all.
export const LINES = {
  ace: ['One swing. That is all it took.', 'Straight in. Somebody check that cup.', 'A hole in one. {n} will be telling this story for years.', 'Drinks are on {n}.', 'You are kidding me.'],
  miniAce: ['Never in doubt. Well, a bit.', 'All that machinery, and it did not matter.', '{n} read every bounce.', 'One and done.'],
  holeout: ['From out there? Come on.', 'Who needs a putter?', 'It just disappeared.', '{n} did not even need the flag.'],
  eagle: ['Eagle. The kind that changes a round.', 'Two under on one hole. Tidy.', '{n} is making this look simple.'],
  bomb: ['All the way across the green and in.', 'That had no business dropping.', 'Bottom of the cup from another postcode.', '{n} saw that line the whole time.', 'Dead centre. From there.'],
  birdie: ['A birdie, and a little nod to go with it.', 'That will do nicely.', 'One back for {n}.', 'Clean from tee to cup.'],
  drive: ['That is still rolling somewhere.', 'Absolutely hammered.', 'Long and straight. Rude, really.', '{n} caught all of that one.', 'The fairway did not stand a chance.'],
  stiff: ['That is stone dead.', 'Kick-in range.', 'You could cover that with a towel.', '{n} is throwing darts.', 'The flag got nervous there.'],
  sandsave: ['Out of the sand like it was nothing.', 'Splashed out soft as you like.', 'That is how you use a wedge.'],
  wet: ['The fish have another one.', 'That ball had a good life.', 'Splash. Never the sound you want.', '{n} is keeping the ball shop open.', 'Wrong kind of water feature.'],
  out: ['That one is somebody else’s ball now.', 'Gone. Properly gone.', 'Wave goodbye.', 'That was never coming back.'],
  bunker: ['Found the beach.', 'Bucket and spade time.', 'That is plugged in the sand and {n} knows it.'],
  lip: ['It looked in. It smelled in. It was not in.', 'Round the edge and out. Cruel.', 'The cup said no.', 'How did that stay up?'],
  short: ['From there? Oh no.', 'We will not speak of that one.', '{n} may want a moment.', 'That was inside the leather, too.'],
  big: ['Let us just move along to the next hole.', 'The scorecard has seen better days.', 'Plenty of golf there. Good value.', 'A few too many. It happens.'],
};
// What sort of shot was it? Null for anything ordinary.
export function sort(s) {
  const d = s.strokes - s.par; if (s.end === 'hole') return s.strokes === 1 ? s.mini ? 'miniAce' : 'ace' : s.mini ? s.from > 4 ? 'bomb' : d <= -1 ? 'birdie' : d > 2 ? 'big' : null : !s.putt && s.from > 9 ? 'holeout' : d <= -2 ? 'eagle' : s.putt && s.from > 7.5 ? 'bomb' : d === -1 ? 'birdie' : d > 2 ? 'big' : null;
  if (s.end === 'water') return 'wet'; if (s.end === 'ob') return 'out'; if (s.lip) return 'lip'; if (s.putt) return !s.mini && s.from < 1.5 ? 'short' : null; if (s.mini) return null;
  if (s.end === 'green' && s.left < 1.9 && s.from > 60) return 'stiff'; if (s.end === 'green' && s.left < 1.7 && s.lie === 'bunker') return 'sandsave'; if (s.end === 'fairway' && s.lie === 'tee' && s.par > 3 && s.yards >= 295) return 'drive'; return s.end === 'bunker' && s.from > 40 ? 'bunker' : null;
}
const OFTEN = { birdie: .6, bunker: .45, wet: .75, out: .75, big: .7 };
export function line(s, said = [], r = Math.random) { const k = sort(s); if (!k || r() > (OFTEN[k] ?? 1)) return null; const l = LINES[k], fresh = l.filter(t => !said.includes(t)), t = fresh.length ? fresh[Math.floor(r() * fresh.length)] : l.slice().sort((a, b) => said.lastIndexOf(a) - said.lastIndexOf(b))[0] /* all used: the one from longest ago */; said.push(t); while (said.length > 14) said.shift(); return t.replace('{n}', s.name || 'Our golfer'); }
