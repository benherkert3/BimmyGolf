import { defineConfig } from 'vite'; import { lan } from './tools/lan-core.mjs';
// Relative paths let the built game run from any folder or static host.
const near = { name: 'nearby', configureServer: s => { s.middlewares.use((q, r, n) => { if (!lan(q, r)) n(); }); } };
export default defineConfig({ plugins: [near], base: './', build: { assetsInlineLimit: f => /\.(woff2|svg)$/.test(f) ? true : undefined, chunkSizeWarningLimit: 1200 } });
