// Career mode rules: tours, fields, schedules, money, skills, story. No graphics here.
import { rng, clamp, lerp } from './rng.js';

import { TOURS, DIFF, RIVALS, REGULARS, GOALS, MILES, PRESS, NOTES } from './season.js';
import * as Feud from './feuds.js'; import * as Life from './life.js'; import * as Tale from './stories.js';
const { CADDIES, mail } = Life; export { Feud, Life, Tale, mail };
export { TOURS, DIFF, RIVALS, REGULARS, CADDIES, MILES, PRESS };

export const ATTRS = [['power', 'Power', 'Distance with every club'], ['accuracy', 'Driving accuracy', 'Straighter tee shots'], ['irons', 'Irons', 'Tighter approaches'], ['short', 'Short game', 'Wedges, chips and flops'], ['putting', 'Putting', 'Truer line and pace'], ['recovery', 'Recovery', 'Escaping rough, sand and trees']];
export const STYLES = {
  bomber:  { name: 'Bomber',      text: 'Long and wild.',               a: { power: 62, accuracy: 38, irons: 44, short: 40, putting: 42, recovery: 46 } },
  ball:    { name: 'Ball striker',text: 'Fairways and greens.',         a: { power: 47, accuracy: 54, irons: 56, short: 40, putting: 36, recovery: 39 } },
  magic:   { name: 'Magician',    text: 'Gets up and down from anywhere.', a: { power: 40, accuracy: 42, irons: 42, short: 56, putting: 52, recovery: 54 } },
  balanced:{ name: 'All-rounder', text: 'No weakness, no superpower.',  a: { power: 46, accuracy: 46, irons: 46, short: 45, putting: 45, recovery: 45 } },
};
export const GEAR = {
  driver: { name: 'Driver', up: ['power', 'accuracy'], tiers: ['Hand-me-down', 'Forged 440', 'Tour 460', 'Carbon LS', 'Prototype X'] },
  irons:  { name: 'Irons', up: ['irons'], tiers: ['Rental set', 'Cavity backs', 'Players irons', 'Forged blades', 'Prototype MB'] },
  wedges: { name: 'Wedges', up: ['short', 'recovery'], tiers: ['Mixed bag', 'Milled 56/60', 'Tour grind', 'Raw face', 'Prototype V'] },
  putter: { name: 'Putter', up: ['putting'], tiers: ['Garage find', 'Classic blade', 'Face-balanced', 'Milled mallet', 'Prototype Z'] },
};
export const GEAR_COST = [0, 400, 6000, 60000, 350000];
export const MAJORS = TOURS.pro.events.filter(e => e.major).map(e => e.name);
const FIRST = 'Aiden Mateo Kenji Lars Callum Diego Sione Tomas Marcus Ewan Jin-woo Rasmus Pablo Andre Theo Ravi Hugo Niall Owen Luca Emeka Xander Finn Oskar Darius Cole Ryo Felipe Joaquin Bryn Isaac Tyrell Wyatt Arjun Anders Milo Kofi Reid Santiago Elliot'.split(' ');
const LAST = 'Hollis Barrientos Nakamura Lindqvist MacAllan Okafor Tuilagi Varga Whitlock Pereira Kang Mortensen Delgado Sinclair Boateng Prasad Laurent Keane Ashworth Moretti Vandermeer Castellan Rooke Halvorsen Yamada Quintero Fairbank Stroud Achterberg Ferreira Dunleavy Marchetti Sorensen Whitaker Adeyemi Kowalski Tremblay Bannon Ishikawa Rourke Penhale Osei Garrick Lindgren'.split(' ');
function people(n, [lo, hi], seed) {
  const r = rng(seed), seen = new Set(REGULARS), out = REGULARS.map(name => ({ name, skill: lerp(lo + (hi - lo) * .25, hi, r()), pts: 0 }));
  while (out.length < n) { const name = r.pick(FIRST) + ' ' + r.pick(LAST); if (seen.has(name)) continue; seen.add(name); out.push({ name, skill: lerp(lo, hi, Math.pow(r(), 1.15)), pts: 0 }); }
  return out;
}
export function newCareer({ name, style = 'balanced', look = {}, difficulty = 'standard', holes = 3, length = 'full', dream = null, mentor = null }) {
  const seed = Math.floor(Math.random() * 1e9), rival = rng(seed).pick(RIVALS);
  const c = { v: 3, bets: {}, dream, xp: 0, length, seed, name: name || 'Alex Reed', style, look, difficulty, holes, attr: { ...STYLES[style].a }, gear: { driver: 0, irons: 0, wedges: 0, putter: 0 }, points: 0, money: 250, energy: 100, fans: 0, tour: 'amateur', season: 1, week: 0, year: 2027, pts: 0, amPts: 0, exempt: 0, invites: [], pool: {}, rival: { name: rival[0], note: rival[1], ahead: 0, behind: 0, pts: 0, heat: 0 }, caddie: null, press: null, miles: {}, form: null, prepped: false, boost: null, rank: null, rankPts: 0, event: null,
    stats: { events: 0, wins: 0, majors: [], topTens: 0, cuts: 0, earnings: 0, best: null, drive: 0, fw: 0, fwN: 0, gir: 0, holes: 0, putts: 0, birdies: 0, eagles: 0, aces: 0, matchWins: 0, cups: 0, regions: [], courses: [] }, trophies: [], log: [], inbox: [] };
  Life.settleIn(c); Tale.ready(c); newSeason(c);
  mail(c, 'Marta Quill, coach', 'First tee', `The City Amateur is at Rancho Park. Nothing fancy: a city course and forty golfers who all think they are the next big thing. Finish well this season and you earn a start in the National Amateur. You do not have to play every week: skip one when you are tired.`);
  mail(c, rival[0], 'See you out there', rival[1] === RIVALS[0][1] ? 'Heard you got a tee time. Try to keep up.' : 'Someone said you can play. I would like to see that.');
  if (mentor) { c.mentor = mentor.name; c.points += Math.min(16, 4 + Math.floor(mentor.legacy / 120)); Life.gain(c, Life.LEVELS[0]); mail(c, mentor.name, 'From one to another', `I am done chasing it. You are not. I will be on the range on Tuesdays, and I will tell you everything I wish somebody had told me.`); }
  return c;
}
// ---- the season
export const LENGTHS = [['full', 'Full'], ['short', 'Short']];
const venue = (c, e) => e.venues ? { ...e, course: e.venues[(c.season - 1 + c.seed) % e.venues.length] } : { ...e };
const lean = ({ venues, core, every, ...e }) => e;
export const reseason = c => newSeason(c);
function newSeason(c) { // the schedule, this season's counters and three goals from the coach
  c.plan = TOURS[c.tour].events.filter(e => (c.length === 'full' || e.core) && (!e.every || c.season % e.every === 0)).map(e => lean(venue(c, e))); c.sn = {}; c.goals = []; Feud.openFeuds(c, c.plan.filter(e => e.format !== 'cup').length); if (c.tour === 'qschool') return; extras(c);
  const holes = c.plan.reduce((a, e) => a + e.rounds, 0) * c.holes * .8, r = rng(c.seed + 'goals' + c.season + c.tour), per = { birdies: .17, gir: .42, fw: .32, oneputt: .3 }, ok = GOALS.filter(g => !(['major10'].includes(g[2]) && c.tour !== 'pro') && !(g[2] === 'links20' && !c.plan.some(e => LINKS.has(e.course))) && !(g[2] === 'matches' && !c.plan.some(e => e.format)) && !(g[2] === 'cuts' && c.tour !== 'pro'));
  while (c.goals.length < 3 && ok.length) { const [id, text, k, n, pts] = ok.splice(Math.floor(r() * ok.length), 1)[0]; c.goals.push({ id, k, n: per[k] ? Math.max(3, Math.round(holes * per[k])) : n, pts, text, done: false }); }
}
// Events outside the tour, every season: the crew's own, the North Pole, sometimes the World Games, and yours if you own a course.
function extras(c) {
  const l = c.plan, legs = l.map((e, i) => e.leg && i ? i : -1).filter(i => i > 0), put = (i, k) => l.splice(clamp(i, 0, l.length), 0, Tale.extra(c, k, venueOf(c, k))); put(legs.find(i => i >= l.length * .45) ?? Math.ceil(l.length * .55), 'crew');
  if (c.tour === 'pro' && c.season % 4 === 0) put(l.findIndex(e => e.name === 'The Links Championship') + 1, 'games'); if (Life.owns(c, 'course')) put(Math.min(3, l.length), 'own'); l.push(Tale.extra(c, 'northpole'));
}
const venueOf = (c, k) => { const v = Tale.SPECIALS[k].venues; return v ? { course: v[Math.floor(c.season / 4 + c.seed) % v.length] } : {}; };
const LINKS = new Set('standrews carnoustie muirfield troon turnberry dornoch georges birkdale hillside hoylake sunningdale countydown portrush lahinch'.split(' '));
export const goalText = (c, g) => g.text.replace('{n}', g.n).replace('{r}', c.rival.name);
const count = (c, k, n = 1) => { c.sn[k] = (c.sn[k] || 0) + n; };
function goals(c, out) { for (const g of c.goals) if (!g.done && (c.sn[g.k] || 0) >= g.n) { g.done = true; c.points += g.pts; out?.news.push(`Goal reached: ${goalText(c, g).toLowerCase().replace(c.rival.name.toLowerCase(), c.rival.name)}. +${g.pts} skill points`); } }
function milestones(c, out) { for (const [id, name, , test] of MILES) if (!c.miles[id] && test(c, out)) { c.miles[id] = c.year; if (out) { c.points += 3; out.news.push(`Milestone: ${name}. +3 skill points`); } if (id === 'hall') mail(c, 'Hall of Fame', 'The call', 'Fifteen wins, three majors. The committee did not need long. Bring a speech, and somebody who knew you at Rancho Park.'); } }
const RENAMED = { 'Dylan Lamson': 'Dylan “Lammy” Lamson', Bill: 'Bill Craps' }; // golfers whose names changed after careers were saved
const rename = c => { if (c?.look?.id === 'bill' && RENAMED[c.name] && !c.event) c.name = c.look.name = RENAMED[c.name]; }; // a career played as one of them, between events
export function upgrade(c) { // careers saved by earlier versions
  rename(c); if (c?.v >= 2 && !c.bets) Feud.openFeuds(c, schedule(c).slice(c.week).filter(e => e.format !== 'cup').length); // careers from before the season bets join in from this week
  if (c?.v === 2) { c.v = 3; Life.settleIn(c); Tale.ready(c); if (c.tour !== 'qschool' && !c.plan.some(e => e.special)) c.plan.push(Tale.extra(c, 'northpole')); mail(c, 'Marta Quill, coach', 'A lot has changed', 'You have a life now, it seems. Perks for your experience on your Skills page, people to hire on your Team page, and a North Pole invitation at the end of the season. It is real. I rang them.'); return c; }
  if (!c || c.v >= 3) return c; const nm = n => n === 'The Old Course Championship' ? 'The Links Championship' : n; c.v = 3; c.length = 'short'; Life.settleIn(c); Tale.ready(c); c.caddie = null; c.press = null; c.miles = {}; c.rival.heat = 0;
  c.stats = { matchWins: 0, cups: 0, regions: [], courses: [], ...c.stats }; c.stats.majors = c.stats.majors.map(nm); c.invites = c.invites.map(nm); c.trophies.forEach(t => t.name = nm(t.name)); c.log.forEach(t => t.name = nm(t.name)); if (c.event) c.event.name = nm(c.event.name);
  newSeason(c); c.plan = TOURS[c.tour].events.filter(e => e.core).map(lean); milestones(c, null); return c; // same events, order and courses until the season ends
}
export const schedule = c => [...c.plan.filter(e => !e.late), ...(c.tour === 'pro' ? [] : c.invites.map(n => ({ ...lean(venue(c, TOURS.pro.events.find(e => e.name === n))), invite: true }))), ...c.plan.filter(e => e.late)];
export const canSkip = c => !c.event && c.tour !== 'qschool';
export function skip(c) { // a week at home: everyone else plays on
  const e = nextEvent(c), key = e.invite ? 'pro' : c.tour, r = rng(c.seed + 'skip' + c.season + c.week), out = { news: [] };
  if (c.pool[key] && !e.format) [...c.pool[key].filter(p => p.name !== c.name).map(p => [p, p.skill + r.gauss() * 1.6]), [c.rival, mid(TOURS[key]) + 1 + r.gauss() * 1.6]].sort((a, b) => b[1] - a[1]).forEach(([p], i) => p.pts += (e.pts ?? 500) * PTS(i));
  if (!c.prepped) { c.energy += 30; heal(c); } if (!e.extra) { Life.missDeals(c); count(c, 'skips'); } c.energy = clamp(c.energy, 0, 100); Life.weekly(c, out); Life.wire(c); advance(c, out, null); Tale.tell(c, rng(c.seed + 'tale' + c.season * 60 + c.week)); return out;
}
const mid = T => (T.skill[0] + T.skill[1]) / 2;
function barred(c, e) { // a reason you cannot play this event
  if (e.need > c.amPts) return ['Amateur committee', e.name, `You finished ${e.need - c.amPts} points short of a place in the ${e.name}. Come back stronger next season.`];
  if (e.top && !e.invite) { const p = standings(c).find(r => r.me).pos; if (p > e.top) return ['Tour office', e.name, `Only the top ${e.top} in the standings play the ${e.name}. You are ${p}.`]; }
  if (e.format === 'cup' && c.rank > 24) return ['Tour office', e.name, `The Continental Cup teams are out: the 24 highest-ranked players in the world. You are ranked ${c.rank}. The next one is in two years.`]; return null;
}
function advance(c, out, me) { c.week++; c.prepped = false; c.boost = null; for (let e, b; (e = nextEvent(c)) && (b = barred(c, e));) { mail(c, ...b); c.week++; } if (!nextEvent(c)) endSeason(c, out, me); }
export const nextEvent = c => schedule(c)[c.week] || null;
export function attrs(c) { // skills with gear, energy and preparation
  const a = { ...c.attr }; for (const g in GEAR) for (const k of GEAR[g].up) a[k] += c.gear[g] * 1.5; const plus = Life.bonus(c); for (const k in a) a[k] += plus[k];
  const tired = c.energy < 45 ? (45 - c.energy) * .18 : 0; for (const k in a) a[k] = clamp(a[k] - tired + (c.boost === 'all' ? 2 : c.boost === 'some' ? 1 : 0), 5, 99); return a;
}
export const overall = a => Object.values(a).reduce((s, v) => s + v, 0) / 6;
export const skillOf = a => (overall(a) - 40) / 5.2; // strokes per round better than scratch
export const statCost = v => v < 52 ? 1 : v < 62 ? 2 : v < 70 ? 4 : v < 76 ? 8 : v < 82 ? 14 : v < 87 ? 22 : v < 92 ? 34 : 50, costOf = (c, k) => Math.ceil(statCost(c.attr[k]) * (Life.staffOf(c, 'coach').off?.includes(k) ? .75 : 1)), cheapest = c => Math.min(...Object.keys(c.attr).filter(k => c.attr[k] < 99).map(k => costOf(c, k)));
export function train(c, k) { const cost = costOf(c, k); if (c.points < cost || c.attr[k] >= 99) return false; c.points -= cost; c.attr[k]++; return true; }
export function buyGear(c, g) { const t = c.gear[g] + 1, p = gearPrice(c, t); if (!p || c.money < p) return false; c.money -= p; c.gear[g] = t; return true; }
export const gearPrice = (c, t) => GEAR_COST[t] && Life.price(c, GEAR_COST[t]);
export function hire(c, id) { const k = CADDIES[id], fee = k && Life.price(c, k.fee); if (!k || c.caddie === id || c.money < fee || k.name === c.name) return false; c.money -= fee; c.caddie = id; c.bonds[id] ??= 0; if (k.crew) mail(c, k.name, 'I am your caddie', k.says[0]); return true; }
const CREW = [['Bimmy turned up in one dress shoe and one sneaker and talked you out of practising.', c => { c.energy += 26; }], ['Herk filmed your swing. Four hundred thousand people have seen it, mostly for Herk.', c => { c.fans += 1500; c.points += 2; }], ['Chalmers took you fishing instead. You caught nothing and feel terrific.', c => { c.energy += 34; }], ['Lammy ran the session. You cannot lift your arms.', c => { c.points += 9; c.energy -= 24; }], ['Swet needed to borrow forty dollars, then gave you the best bunker tip of your life.', c => { c.money -= Math.min(40, c.money); c.points += 5; }], ['Jason brought snacks and a launch monitor.', c => { c.points += 5; c.energy += 8; }], ['Bill drove in from Brooklyn, watched four swings and fixed your grip without being asked.', c => { c.points += 7; c.energy -= 6; }], ['Rahimi took photos of everyone. Yours is the one people share.', c => { c.fans += 1200; c.energy += 8; }], ['Necco finished a shift, came straight over, and out-putted everyone. You stood upwind.', c => { c.points += 6; c.energy -= 4; }]];
const pace = (c, v) => Math.round(v * (c.length === 'full' ? .6 : 1)); // a full season has more weeks, so each one teaches a little less
export const PREP = {
  range: { name: 'Work with your coach', text: c => `+${session(c)} skill points, tiring`, do: c => { c.points += session(c); c.energy -= 14; } },
  game:  { name: 'Money game with the crew', text: 'Play three holes on this week\'s course for cash and skill points', play: true },
  recon: { name: 'Practice round', text: 'Sharper all event: +2 to every skill', do: c => { c.boost = 'all'; c.energy -= 6; } },
  rest:  { name: 'Take the week off', text: c => c.hurt ? 'Recover 38 energy, and your injury heals faster' : 'Recover 38 energy', do: c => { c.energy += 38; heal(c); } },
  quiet: { name: 'Phone off, long walk', text: '+14 confidence, recover 14 energy', do: c => { Life.cheer(c, 14); c.energy += 14; } },
  walk:  { name: 'Walk the course with your caddie', text: '+1 to every skill this event, and more trust', when: c => c.caddie, do: c => { c.boost = 'some'; bond(c, 2); c.energy -= 4; return c.caddie && rng(c.seed + 'say' + c.season * 60 + c.week).pick(CADDIES[c.caddie].says); } },
  kids:  { name: 'Run a clinic for kids', text: 'Fans, goodwill and a crowd on your side', do: c => { c.fans += Math.round(1500 * Life.crowd(c)); c.image = clamp(c.image + 7, -100, 100); c.goodwill = (c.goodwill || 0) + 2; Life.cheer(c, 4); c.energy -= 8; } },
  crew:  { name: 'Day out with the crew', text: 'Bimmy, Herk and friends. Anything can happen', do: c => { const r = rng(c.seed + 'crew' + c.season * 50 + c.week), [t, f] = r.pick(CREW); f(c); return t; } },
  earn:  { name: c => c.tour === 'amateur' ? 'Shifts at the pro shop' : 'Sponsor day', text: c => c.tour === 'amateur' ? 'Earn $350' : 'Earn money and fans', do: c => { if (c.tour === 'amateur') c.money += 350; else { c.money += Math.round((c.tour === 'pro' ? 25000 : 4000) * (1 + c.fans / 60000)); c.fans += 400; } c.energy -= 10; } },
};
const session = c => Math.round(pace(c, 6) * (Life.staffOf(c, 'coach').more || 1)) + (Life.owns(c, 'sim') ? 2 : 0), heal = c => { if (c.hurt && --c.hurt.left <= 0) c.hurt = null; }, bond = (c, n) => { if (c.caddie) c.bonds[c.caddie] = Math.max(0, (c.bonds[c.caddie] || 0) + n * (Life.has(c, 'bond') ? 2 : 1)); };
// A money game against one of the crew, played for real or simulated: three holes, best score takes it.
export function gameFoe(c) { const r = rng(c.seed + 'game' + c.season * 60 + c.week); return r.pick(REGULARS.slice(0, 9).filter(n => n !== c.name)); }
export const stake = c => Math.round(20 * Life.unit(c));
export function finishGame(c, d) { if (c.prepped) return ''; const p = pace(c, d > 0 ? 9 : d ? 4 : 6), n = gameFoe(c); c.points += p; c.energy = clamp(c.energy - 10, 0, 100); c.prepped = true; if (d > 0) { c.money += stake(c); Life.cheer(c, 6); } else if (d < 0) c.money = Math.max(0, c.money - stake(c)); return `${d > 0 ? `You take ${money(stake(c))} off ${n}` : d < 0 ? `${n} takes ${money(stake(c))} off you` : `Level with ${n}. Nobody pays`}. +${p} skill points`; }
export function prepare(c, k) { if (c.prepped || !PREP[k]?.do || PREP[k].when && !PREP[k].when(c)) return; if (Life.owns(c, 'mat')) c.points++; const t = PREP[k].do(c); c.energy = clamp(c.energy, 0, 100); c.prepped = true; return typeof t === 'string' ? t : null; }

// One hole for a simulated golfer: skill in strokes per round, d = course difficulty.
export function simHole(r, skill, d, par, hcp = 9, sd = .57) {
  const mean = (d - skill) / 18 + (9.5 - hcp) * .012 + (par === 5 ? -.17 : par === 3 ? .07 : .02), x = mean + r.gauss() * sd;
  return par + clamp(x < -1.62 ? -2 : x < -.46 ? -1 : x < .56 ? 0 : x < 1.55 ? 1 : x < 2.3 ? 2 : 3, 2 - par, 4);
}
export const blockFor = (n, round, rounds, r) => { if (n >= 18) return [...Array(18).keys()]; const last = 18 - n, s = round === rounds - 1 ? last : round === 0 ? 0 : Math.min(last, Math.floor(r() * (18 / n)) * n); return Array.from({ length: n }, (_, i) => s + i); };
const SHIFT = { relaxed: -1.6, standard: 0, tour: .8 };
export function startEvent(c, idx) {
  rename(c);
  const e = nextEvent(c), T = TOURS[e.invite ? 'pro' : c.tour], key = e.invite ? 'pro' : c.tour, r = rng(c.seed + c.season * 101 + c.week * 7 + key.length * 13);
  c.pool[key] ??= people(T.field + 12, T.skill, c.seed + key); for (const p of c.pool[key]) p.name = RENAMED[p.name] || p.name; const have = new Set(c.pool[key].map(p => p.name)); if (REGULARS.some(n => !have.has(n) && n !== c.name)) { const add = people(REGULARS.length, T.skill, c.seed + key + 'r').filter(p => !have.has(p.name)); c.pool[key].splice(-add.length, add.length, ...add.map((p, i) => ({ ...p, pts: c.pool[key].at(-1 - i)?.pts || 0 }))); } let pool = c.pool[key].filter(p => p.name !== c.name);
  if (e.top || e.medal) pool = pool.sort((a, b) => b.pts - a.pts); else { pool.sort(() => r() - .5); pool.sort((a, b) => REGULARS.includes(b.name) - REGULARS.includes(a.name)); }
  const scare = CADDIES[c.caddie]?.scare || 0, n = (e.top || e.size || T.field) - 2, players = pool.slice(0, n).map(p => ({ name: p.name, skill: p.skill + r.gauss() * .45 + (key === 'pro' ? Math.min(4, c.stats.wins * .15) : 0) + (e.boost || 0) + (e.medal ? .6 : 0) + (e.major ? .3 : 0) + Feud.edge(c, p.name, c.week === schedule(c).length - 1) }));
  players.push({ name: c.rival.name, rival: true, skill: mid(T) + (T.skill[1] - mid(T)) * .55 + (c.rival.heat || 0) + r.gauss() * .9 - scare }); players.push({ name: c.name, me: true, skill: 0 });
  const par = idx[e.course].holes;
  c.event = { ...e, key, round: 0, players: players.map(p => ({ ...p, rounds: [], cur: [] })), par: par.map(h => h.par), hcp: par.map(h => h.hcp || 9), wind: 0, card: [], done: false, cut: null, region: idx[e.course].region, back: 0, led: true, dares: 0 }; c.event.trip = Life.travel(c, idx[e.course].region); if (e.format === 'match' && scare) for (const p of c.event.players) if (!p.me && !p.rival) p.skill -= scare;
  if (e.format === 'match') { const all = c.event.players, meP = all.find(p => p.me), rv = all.find(p => p.rival), n = 1 << e.rounds, rest = all.filter(p => !p.me && !p.rival).slice(0, n - 2); rest.splice(n / 2 - 1, 0, rv); c.event.players = c.event.bracket = [meP, ...rest].map(p => p.name); c.event.players = c.event.players.map(k => all.find(p => p.name === k)); c.event.path = []; }
  if (e.format === 'cup') { const all = c.event.players, us = [all.find(p => p.me), ...all.filter(p => !p.me && !p.rival).slice(0, 11)], them = [all.find(p => p.rival), ...all.filter(p => !p.me && !p.rival).slice(11, 22)]; c.event.players = [...us, ...them]; c.event.bracket = them.map(p => p.name); c.event.path = []; c.event.tally = [0, 0]; }
  c.energy = clamp(c.energy - 8, 0, 100); startRound(c); return c.event;
}
const d18 = e => DIFF[e.course] + (e.major ? .8 : 0);
export const simSkill = c => { const s = skillOf(attrs(c)); return c.form === null ? s : s * .45 + c.form * .55; };
export function startRound(c) {
  const e = c.event, r = rng(c.seed + c.season * 977 + c.week * 61 + e.round * 7 + e.name), idx = [...Array(18).keys()];
  e.seed = c.season + '-' + c.week + '-' + e.round; e.block = blockFor(c.holes, e.format ? e.rounds - 1 : e.round, e.rounds, r); e.tod = r.pick(['morning', 'midday', 'midday', 'evening', 'overcast']); { const s = rng(e.seed + '-sky')(); if (s < .1) e.tod = 'rain'; else if (s < .16) e.tod = 'fog'; } e.windK = r.range(.45, 1.35); e.windA = r() * 6.283;
  if (e.round && !e.format) { const b = board(e, 0), q = b.find(x => x.me); e.at = q.pos; e.behind = q.score - b[0].score; } const sd = Life.PLANS.find(p => p[0] === c.plan_)?.[4] || .4;
  for (const p of e.players) { if (p.out) { p.cur = []; continue; } const s = p.me ? simSkill(c) : p.skill + SHIFT[c.difficulty], day = r.gauss() * .3; p.cur = e.format && !p.me && p.name !== foe(e) ? [] : idx.map(i => p.me && e.block.includes(i) ? null : p.me ? simHole(r, s + .8, d18(e), e.par[i], e.hcp[i], sd) : simHole(r, s + day, d18(e), e.par[i], e.hcp[i])); }
  if (e.format) { const me = e.players.find(p => p.me), op = e.players.find(p => p.name === foe(e)), n = e.block[0]; for (let k = 0; k < 60 && Math.abs(duel(e, n).up) > Math.min(2, 18 - n - 1); k++) for (let i = 0; i < n; i++) { me.cur[i] = simHole(r, simSkill(c) + .8, d18(e), e.par[i], e.hcp[i], .4); op.cur[i] = simHole(r, op.skill, d18(e), e.par[i], e.hcp[i]); } } // a match always reaches you alive
}
// Changing your plan, or an evening between rounds, changes the round you are about to play.
export function replan(c, id) { if (!Life.PLANS.some(p => p[0] === id)) return; c.plan_ = id; if (c.event && !c.event.done) startRound(c); }
export function evening(c, k) { if (!c.event?.round || c.event.done || !Life.evening(c, k)) return false; startRound(c); return true; }
export const dare = c => c.event && c.caddie ? Life.dareOf(c.event) : null;
function dared(c, played) { const d = dare(c); c.event.dareWas = d && played.length ? { text: d[0], ok: !!d[1](played) } : null; if (!d || !played.length) return; if (c.event.dareWas.ok) { c.event.dares++; c.event.darePts = (c.event.darePts || 0) + Math.max(1, Math.round(pace(c, d[2]) / 2)); bond(c, 1); } }
// ---- match play: one opponent, holes won and lost
export const foe = e => e.format === 'cup' ? e.bracket[[3, 6, 0][e.round]] : e.bracket[1];
export function duel(e, thru) { // state of your match after `thru` holes
  const me = e.players.find(p => p.me), op = e.players.find(p => p.name === foe(e)); let up = 0, at = 0; for (let i = 0; i < thru; i++) { if (me.cur[i] == null) break; up += Math.sign(op.cur[i] - me.cur[i]); at = i + 1; if (Math.abs(up) > 18 - at) break; }
  const left = 18 - at, over = Math.abs(up) > left || !left, a = Math.abs(up); return { up, at, left, over, op, text: !over ? (up ? `${a} ${up > 0 ? 'up' : 'down'} with ${left} to play` : `All square with ${left} to play`) : up ? `${up > 0 ? 'Won' : 'Lost'} ${left ? `${a} and ${left}` : `${a} ${up > 0 ? 'up' : 'down'}`}` : 'All square' };
}
function versus(r, a, b) { return r() < 1 / (1 + Math.exp((b.skill - a.skill) * .55)) ? a : b; }
export function finishMatch(c, played, sudden = null) { // 'tied', 'next' or 'done'
  const e = c.event, d = duel(e, 18), r = rng(c.seed + e.name + c.season + e.round); if (sudden === null) { if (played.length) form(c, played); goalsFromRound(c, played); dared(c, played); }
  if (e.format === 'cup') { const pt = d.up > 0 ? 1 : d.up < 0 ? 0 : .5, n = [7, 7, 11][e.round]; e.tally[0] += pt; e.tally[1] += 1 - pt; for (let i = 0; i < n; i++) { const x = r(); e.tally[x < .44 ? 0 : x < .56 ? 0 : 1] += x < .44 || x >= .56 ? 1 : .5; if (x >= .44 && x < .56) e.tally[1] += .5; } e.path.push({ name: d.op.name, text: pt === .5 ? 'Halved' : d.text }); if (pt === 1) count(c, 'matches'); }
  else { if (!d.up && sudden === null) return 'tied'; const won = d.up > 0 || sudden === true, by = n => e.players.find(p => p.name === n); e.path.push({ name: d.op.name, text: sudden === null ? d.text : won ? 'Won in extra holes' : 'Lost in extra holes' }); if (won) count(c, 'matches');
    const next = []; for (let i = 0; i < e.bracket.length; i += 2) { const a = by(e.bracket[i]), b = by(e.bracket[i + 1]), w = i === 0 ? (won ? a : b) : versus(r, a, b), l = w === a ? b : a; l.place = e.bracket.length / 2 + 1; next.push(w.name); } e.bracket = next;
    if (!won) while (e.bracket.length > 1) { const q = []; for (let i = 0; i < e.bracket.length; i += 2) { const a = by(e.bracket[i]), b = by(e.bracket[i + 1]), w = versus(r, a, b); (w === a ? b : a).place = e.bracket.length / 2 + 1; q.push(w.name); } e.bracket = q; }
    if (e.bracket.length === 1) { by(e.bracket[0]).place = 1; e.done = true; } }
  e.round++; if (e.format === 'cup' && e.round >= e.rounds) e.done = true; if (e.done) return 'done'; startRound(c); return 'next';
}
export const roundName = e => e.format === 'match' ? { 16: 'Round of 16', 8: 'Quarter-final', 4: 'Semi-final', 2: 'Final' }[e.bracket.length] : e.format === 'cup' ? `Day ${e.round + 1}` : `Round ${e.round + 1}`;
function goalsFromRound(c, played) { for (const h of played) { const d = h.strokes - h.par; if (d <= -1) c.event.birdies = (c.event.birdies || 0) + 1; if (d === -1) count(c, 'birdies'); if (d <= -2) count(c, 'eagles'); if (h.gir) count(c, 'gir'); if (h.fw) count(c, 'fw'); if (h.putts === 1) count(c, 'oneputt'); } }
function form(c, played) { const perf = d18(c.event) - sum(played.map(h => h.strokes - h.par)) / played.length * 18, k = clamp(played.length / 30, .08, .4); c.form = clamp(c.form === null ? lerp(skillOf(attrs(c)), perf, k) : lerp(c.form, perf, k), -4, 11); }
const sum = l => l.reduce((a, b) => a + b, 0);
// Score to par with everyone through hole `thru` of the current round.
export function board(e, thru) {
  if (e.format === 'match') return e.players.map(p => ({ name: p.name, me: p.me, rival: p.rival, out: false, score: 0, pos: p.place || 1, tie: p.place > 2 })).sort((a, b) => a.pos - b.pos);
  if (e.format === 'cup') { const w = e.tally[0] > e.tally[1]; return e.players.map((p, i) => ({ name: p.name, me: p.me, rival: p.rival, out: false, score: 0, pos: (i < 12) === w ? 1 : 13, tie: true })).sort((a, b) => a.pos - b.pos || (b.me ? 1 : 0) - (a.me ? 1 : 0)); }
  const rows = e.players.map(p => { let s = sum(p.rounds.map(x => x - sum(e.par))), t = p.out ? 0 : thru; for (let i = 0; i < t; i++) if (p.cur[i] != null) s += p.cur[i] - e.par[i]; return { name: p.name, me: p.me, rival: p.rival, out: p.out, score: s, today: p.out ? null : sum(p.cur.slice(0, t).map((v, i) => v == null ? 0 : v - e.par[i])) }; });
  rows.sort((a, b) => (a.out ? 1 : 0) - (b.out ? 1 : 0) || a.score - b.score); let pos = 0; rows.forEach((q, i) => { if (!i || rows[i - 1].score !== q.score || rows[i - 1].out !== q.out) pos = i + 1; q.pos = pos; }); rows.forEach(q => q.tie = rows.filter(o => o.pos === q.pos && !!o.out === !!q.out).length > 1); return rows;
}
export function recordHole(c, i, strokes) { const e = c.event, me = e.players.find(p => p.me); me.cur[i] = strokes; }
export function finishRound(c, played) { // played: [{par, strokes}] actually played by the user this round
  const e = c.event;
  if (played.length) form(c, played); goalsFromRound(c, played); dared(c, played);
  for (const p of e.players) if (!p.out) { p.rounds.push(sum(p.cur)); p.cur = []; }
  e.round++; const me = e.players.find(p => p.me), rd = me.rounds.at(-1) - sum(e.par); if (c.stats.best === null || rd < c.stats.best) c.stats.best = rd; if (rd < 0) count(c, 'under'); if (!me.out) { const b = board(e, 0), q = b.find(x => x.me); if (e.round < e.rounds) { e.led = e.led !== false && q.pos === 1; e.back = Math.max(e.back || 0, q.score - b[0].score); } }
  if (e.rounds === 4 && e.round === 2 && !e.top) { const b = board(e, 0), line = b[Math.min(b.length - 1, Math.ceil(b.length / 2) - 1)].score; e.cut = line; for (const p of e.players) if (sum(p.rounds) - 2 * sum(e.par) > line) p.out = true; }
  if (e.round >= e.rounds || me.out) { while (e.round < e.rounds) { startRound(c); for (const p of e.players) if (!p.out) { p.rounds.push(sum(p.cur)); p.cur = []; } e.round++; } e.done = true; return true; }
  startRound(c); return false;
}
export const tiedForLead = e => { const b = board(e, 0); return b[0].score === b.find(r => r.me).score && b[1].score === b[0].score && !b.find(r => r.me).out; };
const SHARE = i => i === 0 ? .18 : i === 1 ? .109 : i === 2 ? .069 : i === 3 ? .049 : .041 * Math.pow(.93, i - 4);
const PTS = i => i === 0 ? 1 : .6 * Math.pow(.88, i - 1);
export function finishEvent(c, playoffWon = null) { // settle the result; returns a summary for the results screen
  const e = c.event, b = board(e, 0); if (e.format) ; else if (playoffWon !== null) { const top = b.filter(r => r.pos === 1), me = b.find(r => r.me), w = playoffWon ? me : top.find(r => !r.me); b.splice(b.indexOf(w), 1); b.unshift(w); b.forEach((r, i) => { if (r.score === w.score && r !== w) { r.pos = 2; } }); w.pos = 1; w.tie = false; e.playoff = playoffWon; }
  else { const top = b.filter(r => r.pos === 1); if (top.length > 1) { const w = rng(e.name + c.season).pick(top.filter(r => !r.me)); top.forEach(r => { if (r !== w) r.pos = 2; }); w.tie = false; b.splice(b.indexOf(w), 1); b.unshift(w); } }
  const me = b.find(r => r.me), rv = b.find(r => r.rival), max = e.pts ?? 500, split = (r, f) => { const g = b.filter(o => o.pos === r.pos && !o.out).length || 1; let s = 0; for (let k = 0; k < g; k++) s += f(r.pos - 1 + k); return s / g; };
  const amateur = c.tour === 'amateur', out = { event: e.name, course: e.course, major: !!e.major, pos: me.pos, tie: me.tie, cut: me.out, score: me.score, rounds: e.players.find(p => p.me).rounds, winner: b[0].name, winScore: b[0].score, board: b.slice(0, 10), format: e.format, path: e.path, tally: e.tally, wire: false, comeback: false, money: 0, pts: 0, skill: 0, news: [], special: e.special, medal: 0, pals: REGULARS }, X = !!e.extra, rank0 = b.length > 1 ? (me.pos - 1) / (b.length - 1) : 0, great = Life.has(c, 'learn') ? 1.2 : 1;
  if (!me.out) { out.pts = Math.round(max * split(me, PTS)); if (e.format === 'cup') out.pts = Math.round(max * (me.pos === 1 ? .6 : .3)); if (!amateur) out.money = Math.round(e.purse * split(me, SHARE)); }
  if (e.format !== 'cup') for (const r of b) if (!r.out && !r.me) { const p = c.pool[e.key].find(q => q.name === r.name); if (p) p.pts += max * PTS(r.pos - 1); if (r.rival) c.rival.pts += max * PTS(r.pos - 1); }
  out.skill = Math.round(6 + (me.out ? 0 : 9 * Math.pow(1 - (me.pos - 1) / b.length, 1.5)) + (me.pos === 1 && !me.out ? 4 : 0) + (e.major ? 3 : 0)); out.skill = Math.round(pace(c, out.skill) * great * (X ? .6 : 1)); c.points += out.skill; if (e.darePts) { c.points += e.darePts; out.news.push(`Caddie\'s dares: ${e.dares} done, +${e.darePts} skill points`); }
  if (amateur && !e.invite) c.amPts += out.pts; c.pts += e.invite ? 0 : out.pts; const kad = c.caddie && CADDIES[c.caddie]; if (kad && out.money) { const cut = Math.round(out.money * kad.cut); c.money -= cut; out.news.push(`${kad.name} takes ${money(cut)}, ${Math.round(kad.cut * 100)}% of your prize`); } c.money += out.money; out.fans = Math.round((X && e.big ? 9000 * (1 - rank0) * Life.crowd(c) : out.pts * (e.key === 'pro' ? 45 : 4)) * (Life.has(c, 'star') ? 1.3 : 1) * (kad?.fans || 1) / (1 + c.fans / 700000)); c.fans += out.fans; c.rankPts += out.pts * { amateur: .02, qschool: 0, dev: .12, pro: 1 }[e.key];
  const S = c.stats; S.events++; S.earnings += out.money; if (!me.out) { S.cuts++; if (!X && me.pos <= (e.format === 'match' ? 5 : e.format ? 0 : 10)) { S.topTens++; count(c, 'topTens'); if (e.major) count(c, 'major10'); } if (e.rounds === 4 && !e.format) count(c, 'cuts'); if (me.pos <= 20 && LINKS.has(e.course)) count(c, 'links20'); } if (e.region && !S.regions.includes(e.region)) S.regions.push(e.region); if (!S.courses.includes(e.course)) S.courses.push(e.course);
  const beat = !e.format && (me.pos < rv.pos || (rv.out && !me.out)); if (e.format !== 'cup' && (!X || e.special === 'decider')) { if (me.pos < rv.pos || (rv.out && !me.out)) { c.rival.behind++; count(c, 'beat'); } else if (rv.pos < me.pos || me.out) c.rival.ahead++; } c.rival.heat = (c.rival.heat || 0) * .8;
  const wonIt = me.pos === 1 && !me.out; out.wire = wonIt && !e.format && e.rounds > 1 && e.led; out.comeback = wonIt && !e.format && (e.back || 0) >= 5;
  if (wonIt && e.format === 'cup') { S.cups++; c.trophies.push({ name: e.name, year: c.year, course: e.course, major: false }); }
  else if (wonIt && X) { S.extras = (S.extras || 0) + 1; c.trophies.push({ name: e.name, year: c.year, course: e.course, major: false, special: e.special, score: e.format ? undefined : me.score }); }
  else if (wonIt) { S.wins++; if (out.wire) count(c, 'wires'); if (out.comeback) count(c, 'backs'); count(c, 'wins'); if (e.format) S.matchWins++; c.trophies.push({ name: e.name, year: c.year, course: e.course, major: !!e.major, score: me.score }); if (e.major) { S.majors.push(e.name); c.exempt = Math.max(c.exempt, 5); } else if (e.key === 'pro') c.exempt = Math.max(c.exempt, 2); }
  c.log.unshift({ name: e.name, year: c.year, pos: me.out ? 'MC' : (me.tie ? 'T' : '') + me.pos, score: me.score, text: e.format === 'cup' ? e.tally.join(' to ') : e.format ? `${e.path.filter(m => m.text.startsWith('Won')).length} won` : undefined, money: out.money }); c.log.length = Math.min(c.log.length, 60);
  if (X) treat(c, e, me, wonIt, out); else { Feud.meet(c, e, b, out); story(c, e, me, rv, out); Life.settleDeals(c, me, e, beat, out); Life.pitch(c, rng(c.seed + 'deal' + S.events), me, out); count(c, 'played'); } c.event = null; c.energy = clamp(c.energy + 6, 0, 100);
  const m0 = c.mood; Life.cheer(c, wonIt ? 18 : me.out ? -11 : e.format ? (me.pos <= 3 ? 7 : -4) : Math.round(lerp(10, -8, rank0))); out.mood = Math.round(c.mood - m0); Life.gain(c, (12 + (me.out ? 0 : 22 * Math.pow(1 - rank0, 1.5)) + (wonIt ? 14 : 0) + (e.major ? 8 : 0)) * (c.length === 'full' ? .8 : 1.3), out); bond(c, 1); if (Life.strain(c, rng(c.seed + 'hurt' + S.events))) out.news.push(`Injury: ${Life.HURTS[c.hurt.id][0].toLowerCase()}, about ${c.hurt.left} weeks`); if (out.wire || out.comeback) c.image = clamp(c.image + 4, -100, 100);
  c.rank = worldRank(c); Life.weekly(c, out); goals(c, out); milestones(c, out); Life.dream(c, out); if (X) c.press = null; else press(c, e, me, rv); if (rng(c.seed + 'note' + S.events)() < .22) { const r = rng(c.seed + 'n' + S.events), n = r.pick(NOTES); if (n[0] !== c.name) mail(c, ...n); } Life.wire(c, e, b, out); advance(c, out, me); Tale.tell(c, rng(c.seed + 'tale' + S.events)); return out;
}
function treat(c, e, me, won, out) { // what the events outside the tour leave behind
  const F = c.story.flags; if (e.special === 'northpole') { c.story.chain.unshift([me.pos <= 12 ? 'santa' : 'coal', 0]); mail(c, 'S. Claus', won ? 'Ho ho hole in' : 'Thank you for coming', won ? 'The trophy is made of ice, so do keep it somewhere cold. The elves had money on you. We do not discuss that.' : 'Lovely to have you. You dropped a glove by the 14th, and one of the reindeer has eaten it. Same time next year.'); }
  if (e.special === 'neon') { Life.cheer(c, 5); c.fans += Math.round(3000 * Life.crowd(c)); mail(c, 'Bill Craps', won ? 'The house pays' : 'Good night, bad beat', won ? 'I had you at nine to one. I also had everybody else. Your trophy glows in the dark and I would not keep it by the bed. Come back any time, we never close.' : 'You left a glove, a wedge and forty dollars in chips. The glove is behind the bar. The wedge was gone by morning and there is a round burn mark where it was.'); }
  if (e.special === 'crew') { Life.cheer(c, 6); mail(c, won ? 'Swet' : me.name === out.winner ? 'Herk' : 'Bimmy', won ? 'THE KETTLE' : 'The kettle', won ? 'You have to boil it once a week or it is bad luck. I made that up but now I believe it.' : `${out.winner} has the kettle. We are going to hear about it for a year. Next summer, bro.`); }
  if (e.special === 'decider') { F.decider = won ? 1 : -1; c.rival.bond = clamp((c.rival.bond || 0) + 12, -100, 100); c.fans += Math.round((won ? 26000 : 12000) * Life.crowd(c)); c.goodwill = (c.goodwill || 0) + (won ? 40 : 15); if (won) c.points += 12; out.news.push(won ? 'The Decider is yours. +12 skill points' : 'The whole world watched it'); mail(c, c.rival.name, 'Pebble', won ? 'Alright. It is you. I needed to know, and now I know. Do not be kind about it.' : 'I thought I would enjoy it more than this. Lunch?'); }
  if (e.special === 'muni') { c.image = clamp(c.image + 12, -100, 100); c.goodwill = (c.goodwill || 0) + 15; c.fans += Math.round(5000 * Life.crowd(c)); out.news.push('Eleven thousand people came to Rancho Park'); }
  if (e.medal && me.pos <= 3 && !me.out) { out.medal = me.pos; c.medals.push(me.pos); c.image = clamp(c.image + 10, -100, 100); if (!won) c.trophies.push({ name: `${e.name} ${['', 'gold', 'silver', 'bronze'][me.pos]}`, year: c.year, course: e.course, major: false, special: 'games' }); out.news.push(`${['', 'Gold', 'Silver', 'Bronze'][me.pos]} medal at the World Games`); }
  if (e.special === 'own') { c.goodwill = (c.goodwill || 0) + 8; c.fans += Math.round(4000 * Life.crowd(c)); }
}
function press(c, e, me, rv) { // sometimes a reporter wants a word
  const r = rng(c.seed + 'press' + c.stats.events), won = me.pos === 1 && !me.out; if (e.format === 'cup' || r() > (won || e.major ? .9 : c.tour === 'pro' ? .5 : .3)) { c.press = null; return; }
  const kind = won ? 'win' : rv.pos === 1 ? 'rivalwin' : me.out ? 'cut' : me.pos <= 10 && r() < .5 ? 'top10' : e.major && r() < .6 ? 'major' : 'any', l = PRESS.map((p, i) => [p, i]).filter(([p, i]) => p[0] === kind && i !== c.lastQ); c.press = l.length ? r.pick(l)[1] : null; if (c.press !== null) c.lastQ = c.press;
}
export function answer(c, k) { const [, text, o] = PRESS[c.press][2][k]; c.press = null; c.fans = Math.max(0, c.fans + (o.fans || 0) * (c.tour === 'pro' ? 1 : .15) | 0); c.points += o.points || 0; c.energy = clamp(c.energy + (o.energy || 0), 0, 100); c.money = Math.max(0, c.money + (o.money || 0)); c.image = clamp(c.image + (o.fans > 0 ? (o.heat > 0 ? -2 : 2) : o.fans < 0 ? -4 : 0), -100, 100); c.rival.bond = clamp((c.rival.bond || 0) - (o.heat || 0) * 14, -100, 100); c.rival.heat = clamp((c.rival.heat || 0) + (o.heat || 0), -.5, 1.2); return text.replaceAll('{r}', c.rival.name); }
export function worldRank(c) { if (c.tour === 'amateur') return null; const p = c.pool.pro; if (!p || c.tour !== 'pro') return Math.max(61, Math.round(420 - c.rankPts * 1.4)); const avg = c.rankPts; let n = 1; for (const q of p) if (q.pts + (q.carry || 0) > avg) n++; if (c.rival.pts > avg) n++; return n; }
export function standings(c) { const p = (c.pool[c.tour] || []).filter(q => q.name !== c.name).map(q => ({ name: q.name, pts: Math.round(q.pts) })); p.push({ name: c.rival.name, rival: true, pts: Math.round(c.rival.pts) }, { name: c.name, me: true, pts: c.pts }); return p.sort((a, b) => b.pts - a.pts).map((r, i) => ({ ...r, pos: i + 1 })); }
function story(c, e, me, rv, out) {
  const S = c.stats, coach = 'Marta Quill, coach';
  if (me.pos === 1 && !me.out) {
    if (S.wins === 1) mail(c, coach, 'You won!', `${e.name}. Put the trophy somewhere you will see it on the bad days. Now go and win another.`);
    if (e.name === 'National Amateur') { c.invites = ['The Magnolia', 'The Links Championship']; out.news.push('National champion: invited to The Magnolia and The Links Championship'); mail(c, 'Tournament office', 'Your invitation', 'As National Amateur champion you are invited to play two majors as an amateur: The Magnolia at Augusta National, and The Links Championship. Turn professional before you play and the invitations lapse.'); }
    if (e.format === 'cup') return void mail(c, coach, 'For the team', `${e.tally[0]} to ${e.tally[1]}. Nobody plays for money that week, and nobody forgets it.`);
    if (e.major) { const u = new Set(S.majors).size; mail(c, coach, 'Major champion', u === 4 ? 'All four. The career slam. I have run out of things to teach you.' : `Nobody can ever take this away. ${u} of the four majors down.`); }
    else if (rv.pos === 2) mail(c, c.rival.name, 'Enjoy it', 'Second to you. That will not happen twice.');
  } else if (e.format === 'cup') mail(c, coach, 'The Cup', `${e.tally[0]} to ${e.tally[1]}. It hurts because it matters. Two years.`); else if (rv.pos === 1) mail(c, c.rival.name, `${e.name} champion`, 'Nice week out there. The view from the top is even better.');
  else if (me.out && S.events > 2) mail(c, coach, 'Weekend off', 'Missed cuts happen to everyone. Rest, sharpen the weak spot, go again.');
}
export const canTurnPro = c => c.tour === 'amateur' && !c.event && (c.amPts >= 75 || c.season > 1);
function shift(c, tour) { c.tour = tour; c.week = 0; c.pts = 0; c.rival.pts = 0; for (const k in c.pool) for (const p of c.pool[k]) { p.carry = p.pts * .5; p.pts = 0; } newSeason(c); }
export function turnPro(c) { shift(c, 'qschool'); c.invites = []; mail(c, 'Marta Quill, coach', 'Professional', 'It is a job now. Four rounds at Sawgrass: top ten earns a World Tour card, everyone else starts on the Development Tour.'); }
function endSeason(c, out, me) {
  const st = standings(c), pos = st.find(r => r.me).pos, was = c.tour; let to = was, msg; Feud.settle(c, out);
  if (was === 'amateur') { msg = c.amPts >= 300 ? 'You are one of the best amateurs in the country. It may be time to turn professional.' : 'Season over. Play another amateur year or take your chances at Qualifying School.'; }
  else if (was === 'qschool') { to = me && !me.out && me.pos <= 10 ? 'pro' : 'dev'; msg = to === 'pro' ? 'Top ten at Q-School. You have a World Tour card.' : 'No tour card this time. You will play the Development Tour, where the top ten graduate.'; }
  else if (was === 'dev') { to = pos <= 10 ? 'pro' : 'dev'; msg = to === 'pro' ? `You finished ${pos} on the Development Tour. Welcome to the World Tour.` : `You finished ${pos} on the Development Tour. The top ten graduate, so it is another season here.`; }
  else { const safe = pos <= 40 || c.exempt > 0; to = safe ? 'pro' : 'qschool'; msg = safe ? (pos === 1 ? 'World Tour champion. Number one over the whole season.' : `You finished ${pos} in the season standings and keep your card.`) : `You finished ${pos} and lost your card. Back to Qualifying School.`; if (pos === 1) c.trophies.push({ name: 'World Tour season title', year: c.year, major: false }); }
  if (was !== 'qschool') { c.past.push({ year: c.year, tour: TOURS[was].name, pos, wins: c.sn.wins || 0, title: Life.title(c)[1] }); } const got = Life.awards(c, pos, was, out);
  out.season = { awards: got, tour: TOURS[was].name, pos: was === 'qschool' ? me?.pos : pos, msg, to, moved: to !== was }; mail(c, 'Tour office', 'Season review', msg);
  const met = c.goals.filter(g => g.done).length; if (was !== 'qschool' && met) mail(c, 'Marta Quill, coach', 'Your goals', met === c.goals.length ? 'Every goal we set, done. I will have to make them harder.' : `${met} of ${c.goals.length} goals done. New ones are on your schedule page.`);
  if (was !== 'qschool') { c.season++; c.year++; if (c.exempt) c.exempt--; const r = rng(c.seed + c.season); for (const k in c.pool) for (const p of c.pool[k]) p.skill = clamp(p.skill + r.gauss() * .35, ...TOURS[k].skill); c.rankPts *= .5; c.energy = 100; c.amPts = 0; c.invites = []; } shift(c, to);
}
export function playoffHole(c) { if (c.event.format) { const e = c.event, op = duel(e, 18).op; return simHole(rng(e.name + c.season + e.round + (e.po = (e.po || 0) + 1)), op.skill, d18(e), e.par[17], e.hcp[17]); } const e = c.event, r = rng(e.name + c.season + (e.po = (e.po || 0) + 1)), rivals = board(e, 0).filter(b => b.pos === 1 && !b.me); return Math.min(...rivals.map(b => simHole(r, e.players.find(p => p.name === b.name).skill, d18(e), e.par[17], e.hcp[17]))); }
export const money = v => '$' + Math.round(v).toLocaleString('en-US');
export const toPar = v => v === 0 ? 'E' : v > 0 ? '+' + v : '\u2212' + -v;
// A photo day for a sponsor who wants your face, instead of preparing.
export function photoDay(c, i) { const d = c.deals[i]; if (c.prepped || c.event || d?.kind !== 'shoot' || d.n >= d.need) return ''; d.n++; c.prepped = true; c.energy = clamp(c.energy - 6, 0, 100); c.fans += Math.round(900 * Life.crowd(c)); if (d.n < d.need) return `Eleven hours, four outfits, one sandwich. ${d.name} are happy`; c.money += d.bonus; c.deals.splice(i, 1); return `${d.name} have what they need. ${money(d.bonus)} is in your account`; }
// ---- the end of a career, and what is left of it
export const canRetire = c => !c.event && (c.season > 3 || c.stats.wins > 9);
export const epitaph = c => ({ name: c.name, look: c.look, title: Life.title(c)[1], legacy: Life.legacy(c), years: [2027, c.year], wins: c.stats.wins, majors: c.stats.majors.length, slam: new Set(c.stats.majors).size === 4, cups: c.stats.cups || 0, medals: c.medals || [], money: c.stats.earnings, best: c.stats.best, dream: c.dreamt ? Life.DREAMS[c.dream][0] : null, rival: [c.rival.name, c.rival.behind, c.rival.ahead], length: c.length, holes: c.holes });
