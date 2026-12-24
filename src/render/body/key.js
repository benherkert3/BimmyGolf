// Which golfers have exactly the same shape: everything about a look except its colours and names.
const COLORS = new Set(['skin', 'eyes', 'hairc', 'topc', 'top2', 'tie', 'legc', 'belt', 'shoec', 'oddc', 'hatc', 'hatl', 'name', 'style', 'id', 'square', 'stripe', 'logo', 'stud', 'height', 'pat', 'legpat', 'lip', 'lash', 'sp']);
export const geoKey = (l, fine) => JSON.stringify([l, !!fine], (k, v) => COLORS.has(k) ? (k === 'tie' || k === 'square' ? !!v : undefined) : k === 'outfits' ? [v[l.wearing]] : k === 'wearing' ? undefined : v);
// A short name for a shape. stamp changes whenever the modelling code does, so old shapes are never used by mistake.
export const shapeId = (key, stamp) => { let a = 0x811c9dc5, b = 0x1b873593; const t = stamp + key; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b + c ^ b >>> 13, 0x5bd1e995); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
export const FAR = [.0012, .0042]; // how far off the lighter versions of a golfer may be, in metres
