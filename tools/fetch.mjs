// Fetch raw OpenStreetMap features for course sites into tools/cache (skips cached ones).
// Uses the main map API, one request at a time. Usage: node tools/fetch.mjs [id ...]
import fs from 'node:fs';
import { SITES } from './courses.mjs';
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SITES);
for (const id of ids) {
  const file = `tools/cache/${id}.osm.json`; if (fs.existsSync(file)) continue;
  const { lat, lon, r } = SITES[id], a = r / 111000, o = a / Math.cos(lat * Math.PI / 180);
  const seen = new Map();
  const box = async (w, s, e, n, depth = 0) => { // split into quarters when an area is over the node limit
    await new Promise(r => setTimeout(r, 6000)); let res; for (let i = 0; i < 4; i++) { if (i) await new Promise(r => setTimeout(r, 120000)); res = await fetch(`https://api.openstreetmap.org/api/0.6/map.json?bbox=${[w, s, e, n].map(v => v.toFixed(5))}`, { headers: { 'User-Agent': 'golf-course-data-tool/1.0' }, signal: AbortSignal.timeout(30000) }); if (res.status !== 429) break; }
    if (res.status === 400 && depth < 2) { const x = (w + e) / 2, y = (s + n) / 2; for (const q of [[w, s, x, y], [x, s, e, y], [w, y, x, n], [x, y, e, n]]) await box(...q, depth + 1); return; }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    for (const e of (await res.json()).elements) seen.set(e.type + e.id, e);
  };
  try {
    await box(lon - o, lat - a, lon + o, lat + a);
    const elements = [...seen.values()], nodes = new Map(), ways = new Map();
    for (const e of elements) if (e.type === 'node') nodes.set(e.id, { lat: e.lat, lon: e.lon });
    for (const e of elements) if (e.type === 'way') { e.geometry = e.nodes.map(n => nodes.get(n)).filter(Boolean); delete e.nodes; ways.set(e.id, e); }
    const keep = t => t && (t.golf || t.leisure === 'golf_course' || /^(water|wood|coastline|beach|sand|scrub|tree|tree_row|cliff|bay)$/.test(t.natural) || t.landuse === 'forest' || t.building || t.waterway || /^(primary|secondary|tertiary|residential|unclassified|service|path|track|footway)$/.test(t.highway));
    const out = elements.filter(e => keep(e.tags)).map(({ changeset, user, uid, timestamp, version, ...e }) => e.type === 'relation' ? { ...e, members: e.members.map(m => ({ ...m, geometry: ways.get(m.ref)?.geometry })) } : e);
    fs.writeFileSync(file, JSON.stringify({ elements: out })); console.log('ok', id, out.length);
  } catch (e) { console.log('fail', id, e.message); }
}
