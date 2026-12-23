// Print hole tags and feature counts for cached sites.
import fs from 'node:fs';
for (const id of process.argv.slice(2)) {
  const e = JSON.parse(fs.readFileSync(`tools/cache/${id}.osm.json`)).elements;
  const c = {}; for (const x of e) { const t = x.tags || {}; const k = x.type[0] + ':' + (t.golf ? 'golf=' + t.golf : t.natural ? 'nat=' + t.natural : t.leisure || (t.building ? 'building' : t.highway ? 'hwy' : t.landuse || t.waterway)); c[k] = (c[k] || 0) + 1; }
  console.log('==', id, JSON.stringify(c));
  console.log(e.filter(x => x.tags?.leisure).map(x => x.type + ' ' + x.id + ' ' + x.tags.name + ' ' + (x.geometry?.length || x.members?.length)).join(' | '));
  for (const h of e.filter(x => x.tags?.golf === 'hole')) { const { golf, ...t } = h.tags; console.log(h.id, h.geometry.length, JSON.stringify(t)); }
}
