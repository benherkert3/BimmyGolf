// Change a page that is already on screen into a newer version of itself, touching only what is different. Buttons stay the same
// buttons (so a press is never lost), nothing scrolls back to the top, and no entrance plays twice.
const page = h => /^\s*<[^>]*\sdata-page="([^"]+)"/.exec(h)?.[1];
export function same(root, h) { const k = page(h); return !!k && root.firstElementChild?.dataset.page === k; }
export function morph(root, h) { if (root.was === h && root.kept === root.firstElementChild) return false; const t = document.createElement('template'); t.innerHTML = h; kids(root, t.content); root.was = h; root.kept = root.firstElementChild; return true; }
function kids(a, b) {
  const want = [...b.childNodes]; let at = a.firstChild;
  for (const n of want) {
    if (at && fits(at, n)) { one(at, n); at = at.nextSibling; continue; } // something new came in, or something went: look a little way ahead for the match
    let q = at, i = 0; while (q && i++ < 6 && !(fits(q, n) && keyed(q, n))) q = q.nextSibling; if (q && i <= 6 && q !== at) { while (at !== q) { const x = at.nextSibling; at.remove(); at = x; } one(at, n); at = at.nextSibling; } else a.insertBefore(n, at);
  }
  while (at) { const x = at.nextSibling; at.remove(); at = x; }
}
const sig = e => e.nodeType === 1 ? `${e.nodeName} ${e.dataset.act || ''} ${e.dataset.v || ''} ${e.id}` : e.nodeName, fits = (a, b) => sig(a) === sig(b), keyed = (a, b) => a.nodeType !== 1 || !!(a.dataset.act || a.id) || a.className === b.className;
function one(a, b) {
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; } if (a.isEqualNode(b)) return;
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value); for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  if (a === document.activeElement && /INPUT|TEXTAREA/.test(a.nodeName)) return; kids(a, b);
}
