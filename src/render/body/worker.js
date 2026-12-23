import { assemble } from './figure.js';
self.onmessage = e => { const { id, look, fine } = e.data; try { const parts = assemble(look, fine), t = []; for (const p of parts) for (const k in p) if (p[k]?.buffer) t.push(p[k].buffer); self.postMessage({ id, parts }, [...new Set(t)]); } catch (x) { self.postMessage({ id, error: String(x.stack || x) }); } };
