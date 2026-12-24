// What changed in every version, straight from CHANGELOG.md, so the page in Settings can never fall behind it.
import TEXT from '../CHANGELOG.md?raw';
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/https:\/\/[^\s,)]+[^\s,).]/g, u => `<a href="${u}" target="_blank" rel="noopener">${u.replace('https://', '')}</a>`);
// since: only the versions newer than this one, for the message after an update.
const all = TEXT.split(/^## /m).slice(1), nameOf = v => v.match(/^\S+/)[0];
export const latest = nameOf(all[0] || 'v0');
export function news(since) {
  const at = since ? all.findIndex(v => nameOf(v) === since) : all.length;
  return all.slice(0, at < 1 ? since ? 1 : all.length : at).map((v, i) => {
    const [head, ...lines] = v.split(/\r?\n/), [, name, when] = head.match(/^(\S+)(?: \((.*)\))?/), [day, time] = (when || '').split(/, (?=\d+:)/); let h = '', deep = 0; const to = n => { while (deep < n) { h += '<ul>'; deep++; } while (deep > n) { h += '</ul>'; deep--; } };
    for (const l of lines) { const b = l.match(/^( *)- (.*)/); if (b) { to(b[1].length ? 2 : 1); h += `<li>${esc(b[2])}</li>`; } else if (l.startsWith('### ')) { to(0); h += `<h3>${esc(l.slice(4))}</h3>`; } else if (l.trim()) { to(0); h += `<p>${esc(l)}</p>`; } } to(0);
    return `<details${i ? '' : ' open'}><summary><b>${name}</b><span>${day || ''}${time ? `<br>${time}` : ''}</span></summary>${h}</details>`;
  }).join('');
}
