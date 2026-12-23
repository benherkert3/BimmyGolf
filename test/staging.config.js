// A self-playing build for checking online rounds on a private page: open it in two tabs and they find each other.
// NODE_ENV=development npx vite build --mode development -c test/staging.config.js --outDir <folder>
import { defineConfig } from 'vite';
export default defineConfig({ root: new URL('..', import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1'), base: './', build: { emptyOutDir: true, assetsInlineLimit: f => /\.(woff2|svg)$/.test(f) ? true : undefined, chunkSizeWarningLimit: 3000 }, plugins: [{ name: 'bot', transformIndexHtml: { order: 'pre', handler: () => [{ tag: 'script', attrs: { type: 'module', src: '/test/staging.js' }, injectTo: 'head-prepend' }] } }] });
