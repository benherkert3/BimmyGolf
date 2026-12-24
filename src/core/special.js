// Special swings: a huge rip of the dab pen, and the next swing goes further and straighter. Chalmers has a beer instead.
export const SPECIAL = 32; // the mark on a shot, next to the others in shots.js
export const FAR = 1.12, TRUE = .38; // a boosted swing carries this much further, and misses by this much
// One for every three holes, and always at least one.
export const allowance = holes => holes > 0 ? Math.max(1, Math.floor(holes / 3)) : 0;
export const spent = recs => (recs || []).reduce((n, r) => n + (r.flags & SPECIAL ? 1 : 0), 0);
export const drinks = look => look?.id === 'chalmers';
export const words = look => drinks(look) ? { act: 'chug', ask: 'Chug a beer', on: 'Buzzed' } : { act: 'rip', ask: 'Get bimmied', on: 'Bimmied' };
