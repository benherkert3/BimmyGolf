import { inflateGrid } from './core/field.js';
import { MINIS } from './core/minis.js'; import { rangeCourse } from './core/range.js';
let index; const cache = new Map();
export const courseIndex = async () => index ??= await (await fetch('courses/index.json')).json();
export async function loadCourse(id) {
  if (MINIS[id]) return MINIS[id]; if (id === 'range') return rangeCourse();
  if (cache.has(id)) return cache.get(id);
  const j = await fetch(`courses/${id}.json`).catch(() => null); if (!j?.ok) throw new Error(navigator.onLine === false ? 'This course is not saved on this device yet. Pick one you have played before, or save them all in Settings next time you have a signal.' : 'Could not load this course. Check your connection and try again.');
  const c = await j.json(); c.H = await inflateGrid(c.heights, c.grid); delete c.heights; for (const [k, v] of cache) if (cache.size > 1) { v._map?.tex.dispose(); cache.delete(k); } cache.set(id, c); return c;
}
