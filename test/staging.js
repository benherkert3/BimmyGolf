// Runs inside the staging build only. Each tab is its own player, hosts or joins by itself, and plays to the result.
// Two copies in one browser share its storage, as two of a player's own windows do.
const ch = new MessageChannel(), q = []; ch.port1.onmessage = () => { const now = performance.now(); for (let i = q.length; i--;) if (q[i][0] <= now) q.splice(i, 1)[0][1](); if (q.length) setTimeout.call(self, () => 0), ch.port2.postMessage(0); };
window.w = ms => ms >= 100 ? new Promise(r => setTimeout(r, ms)) : new Promise(r => { q.push([performance.now() + ms, r]); if (q.length === 1) ch.port2.postMessage(0); });
await import('./drive.js'); await import('./net-bot.js');
const box = document.createElement('pre'); box.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99;margin:0;padding:8px;background:#000c;color:#9f9;font:12px/1.35 monospace;white-space:pre-wrap;max-height:70vh;overflow:hidden;pointer-events:none'; document.documentElement.append(box);
const t0 = Date.now(), say = s => { LOG.push(((Date.now() - t0) / 1000).toFixed(0) + 's ' + s); }; setInterval(() => { box.textContent = LOG.length + '\n' + LOG.slice(-26).join('\n'); }, 500);
addEventListener('error', e => say('ERROR ' + e.message)); addEventListener('unhandledrejection', e => say('REJECT ' + (e.reason?.stack || e.reason)));
const q1 = (a, v) => document.querySelector(`#ui [data-act="${a}"]${v ? `[data-v="${v}"]` : ''}:not([disabled])`), until = async (f, ms) => { const end = Date.now() + ms; while (Date.now() < end) { const v = f(); if (v) return v; await w(150); } return null; };
(async () => { try {
  await until(() => window.fr, 60000); store.set('asked', 1); fr.S.friends(); await w(300); fr.S.online(); say('connecting');
  if (!await until(() => document.querySelector('#fcode'), 60000)) return say('no lobby: ' + document.querySelector('#ui').innerText.slice(0, 160)); say('lobby open');
  const told = () => { try { const c = JSON.parse(localStorage.getItem('bot.code')); return c && Date.now() - c.t < 60000 && c.code; } catch { } }; // on public relays nothing is listed: the code is passed along by hand
  const listed = await until(() => document.querySelector('#open [data-act=fjoin]') || told(), 3000 + Math.random() * 15000);
  if (typeof listed === 'string') { say('typing ' + listed); localStorage.removeItem('bot.code'); document.querySelector('#fcode').value = listed; q1('fjoin').click(); }
  else if (listed) { say('joining ' + listed.dataset.v); listed.click(); }
  else { say('hosting'); fr.S.host(); await w(200); document.querySelector('#ui [data-act="fholes"][data-v="3"]')?.click(); await w(200); q1('fopen').click(); await until(() => document.querySelector('.bigcode b'), 20000); localStorage.setItem('bot.code', JSON.stringify({ t: Date.now(), code: document.querySelector('.bigcode b').textContent })); const s = await until(() => q1('fstart'), 4 * 36e5); if (!s) return say('nobody came'); await w(1500); say('starting: ' + s.textContent); q1('fstart').click(); }
  say('waiting for the round'); await bot(3, 36e5); say('finished');
} catch (e) { say(String(e.stack)); } })();
