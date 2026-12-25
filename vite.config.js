import { defineConfig } from 'vite'; import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { lan } from './tools/lan-core.mjs';
// Relative paths let the built game run from any folder or static host.
const near = { name: 'nearby', configureServer: s => { s.middlewares.use((q, r, n) => { if (!lan(q, r)) n(); }); } };
// Tell the offline helper which files this build is made of.
let out; const offline = { name: 'offline', apply: 'build', configResolved: c => { out = path.resolve(c.root, c.build.outDir); }, closeBundle() {
  const f = path.join(out, 'sw.js'), files = ['./', './manifest.webmanifest', './icon-192.png', './courses/index.json', ...fs.readdirSync(path.join(out, 'assets')).filter(n => !/^golfer-/.test(n)).map(n => './assets/' + n)], h = createHash('sha256'); for (const n of files) h.update(n).update(fs.readFileSync(path.join(out, n === './' ? 'index.html' : n)));
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('__BUILD__', h.digest('hex').slice(0, 12)).replace("['__FILES__']", JSON.stringify(files)));
} };
// The title shows before anything else has arrived: the page does not wait for its style sheet.
const title = { name: 'title', apply: 'build', transformIndexHtml: { order: 'post', handler: h => { let css = ''; h = h.replace(/\s*<link rel="stylesheet"[^>]*>/g, m => (css += m.trim(), '')); return h.replace('<!--styles-->', css); } } };
// Bimmy and Herk stand on the main menu, so they come ready-made: phones need several seconds to model them. Their file names follow from
// their shape and from the modelling code itself, so they are never out of date. They are text, because Claude's page only gives signed-in people other files.
const BODY = 'src/render/body', stamp = createHash('sha256').update(fs.readdirSync(BODY).sort().map(n => fs.readFileSync(path.join(BODY, n), 'utf8').replace(/\r/g, '')).join('')).digest('hex').slice(0, 10), ready = {};
const golfers = { name: 'golfers', async config(_, { command }) { if (command === 'build') { const { HOUSE, fix } = await import('./src/core/looks.js'), { geoKey, shapeId } = await import('./src/render/body/key.js'); for (const id of ['bimmy', 'herk']) { const look = fix(HOUSE.find(h => h.id === id)), k = shapeId(geoKey(look, true), stamp); ready[k] = { name: `golfer-${id}-${k}.json`, look }; } } return { define: { __BODY__: JSON.stringify(stamp), __READY__: JSON.stringify(Object.fromEntries(Object.entries(ready).map(([k, v]) => [k, v.name]))) } }; },
  async generateBundle() { const { assemble } = await import('./src/render/body/figure.js'), { pack, squeeze } = await import('./src/render/body/pack.js'), { ready: able, tidy } = await import('./src/render/body/lite.js'); await able(); for (const q of Object.values(ready)) this.emitFile({ type: 'asset', fileName: 'assets/' + q.name, source: JSON.stringify({ b: Buffer.from(await squeeze(pack(tidy(assemble(q.look, true))))).toString('base64') }) }); } };
export default defineConfig({ plugins: [near, golfers, title, offline], base: './', build: { assetsInlineLimit: f => /\.(woff2|svg)$/.test(f) ? true : undefined, chunkSizeWarningLimit: 1200 } });
