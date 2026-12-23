import { defineConfig } from 'vite'; import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { lan } from './tools/lan-core.mjs';
// Relative paths let the built game run from any folder or static host.
const near = { name: 'nearby', configureServer: s => { s.middlewares.use((q, r, n) => { if (!lan(q, r)) n(); }); } };
// Tell the offline helper which files this build is made of.
let out; const offline = { name: 'offline', apply: 'build', configResolved: c => { out = path.resolve(c.root, c.build.outDir); }, closeBundle() {
  const f = path.join(out, 'sw.js'), files = ['./', './manifest.webmanifest', './icon-192.png', './courses/index.json', ...fs.readdirSync(path.join(out, 'assets')).map(n => './assets/' + n)], h = createHash('sha256'); for (const n of files) h.update(n).update(fs.readFileSync(path.join(out, n === './' ? 'index.html' : n)));
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('__BUILD__', h.digest('hex').slice(0, 12)).replace("['__FILES__']", JSON.stringify(files)));
} };
export default defineConfig({ plugins: [near, offline], base: './', build: { assetsInlineLimit: f => /\.(woff2|svg)$/.test(f) ? true : undefined, chunkSizeWarningLimit: 1200 } });
