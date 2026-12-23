// Mini golf in a real browser: chosen from the menu, played through, scores kept, and every shot replayed from its record.
// Needs npm run build:dev.  node test/miniplay.mjs [picture prefix]
import { browser, wait, serve } from './browser.mjs'; import fs from 'node:fs'; let fail = 0; const ok = (v, t) => { console.log(v ? 'ok  ' : 'FAIL', t); if (!v) fail++; return v; }, out = process.argv[2];
const url = await serve('dev-build', 8123), b = await browser(9363, ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist']), DRIVE = fs.readFileSync(new URL('./drive.js', import.meta.url), 'utf8'), old = [{ t: 1, g: 'herk', n: 'Herk', c: 'pebble', lv: 'standard', f: 3, s: 12, p: 1, card: [[15, 4, 4], [16, 3, 3], [17, 5, 5]] }];
const p = await b.page({ mobile: true, init: `if(!localStorage.getItem('tcg.settings')){localStorage.setItem('tcg.settings','{"asked":true,"music":false,"sound":false,"pace":"quick"}');localStorage.setItem('tcg.taught','true')}` }); await p.goto(url); await p.until('!!window.stage?.pair?.every(g=>g.g.userData.ready)', 60000); await p.eval(`(()=>{${DRIVE}\n})()`);
const act = (a, v) => p.until(`(()=>{const e=document.querySelector('#ui [data-act="${a}"]${v ? `[data-v="${v}"]` : ''}:not([disabled])'); if(e){e.click();return true}})()`, 20000), text = () => p.eval(`document.querySelector('#ui').innerText.replace(/\\s+/g,' ')`);
await act('quick'); if (out) await p.shot(out + '-golf.jpg'); await act('qkind', 'mini'); ok(/Windmill Gardens/.test(await text()) && !/Spectators|Breezy/.test(await text()), 'Play now offers mini golf'); if (out) await p.shot(out + '-menu.jpg');
let shots = 0, bad = [], slow = 0;
for (const id of ['mini-garden', 'mini-cove', 'mini-neon']) {
  await act('qmini', id); await act('qholes', '9'); await act('qstart'); await p.until(`play.state!=='idle' && play.f?.mini`, 30000);
  const r = await p.eval(`(async()=>{ const end=Date.now()+150000, W=[], seen=new Set(), shotsAt={}; let n=0, worst=0, k0; const T=[]; const G=world.r.info.memory;
    while (Date.now()<end && !/Play again/.test(document.querySelector('#ui').innerText)) {
      if (play.state==='intro') play.endIntro();
      if (play.state==='aim') { const e=.22, t0=performance.now(); play.refresh(true); { const d=performance.now()-t0; worst=Math.max(worst,d); T.push([k0=play.k+1,Math.round(d)]); } drive.shot(e); const rec=play.rec, f=play.f, k=play.k; await drive.until(()=>!/fly|swing|aim/.test(play.state)||play.rec!==rec, 60); n++;
        if (rec.next) { const s=play.sim.constructor, q=new s(f,{wind:{mph:0,angle:0},stimp:play.o.course.green,cupScale:rec.cup,random:Math.random}); q.phase(rec.seed); let b={...rec.v}; for (let i=0;i<40000&&!['rest','holed','water'].includes(b.state);i++) q.step(b); W.push([k+1, b.state, +b.x.toFixed(4), +b.z.toFixed(4), rec.next, rec.flags]); } }
      drive.click('nexthole'); drive.step(.25); if (!shotsAt[play.k]) { shotsAt[play.k]=1; drive.draw(); } await new Promise(r=>setTimeout(r,4)); }
    return { T, n, worst: Math.round(worst), W, done: /Play again/.test(document.querySelector('#ui').innerText), text: document.querySelector('#ui').innerText.replace(/\\s+/g,' ').slice(0,220), geo: G.geometries }; })()`);
  ok(r.done, `${id}: nine holes, ${r.n} shots. ${r.text}`); shots += r.n; slow = Math.max(slow, r.worst); console.log('     aim', JSON.stringify(r.T)); console.log('     sample', JSON.stringify(r.W.slice(0, 3)), 'pieces in memory', r.geo); for (const w of r.W) { const n = w[4]; if (w[1] === 'rest' && n && Math.hypot((n.x ?? n[0]) - w[2], (n.z ?? n[2]) - w[3]) > .02 && !(w[5] & ~1)) bad.push([id, ...w]); } if (out) await p.shot(`${out}-${id}.jpg`); await act('home'); await act('quick');
}
ok(!bad.length, `every shot plays back the same from its record ${JSON.stringify(bad.slice(0, 4))}`); ok(slow < 60, `the slowest aim update took ${slow} ms`);
await act('home'); await act('records'); ok(/Mini golf/.test(await text()), 'records list mini golf on its own'); if (out) await p.shot(out + '-records.jpg'); await act('reccourse', 'mini-neon'); const t = await text(); ok(/Hole 9/.test(t) && !/Hole 10/.test(t), 'best of each hole: nine of them'); void old;
ok(!p.log.some(l => /EXCEPTION/.test(l)), 'no errors ' + p.log.filter(l => /EXCEPTION/.test(l)).slice(0, 4).join('\n')); console.log(fail ? fail + ' FAIL' : `all ok, ${shots} shots`); await b.close(); process.exit(fail ? 1 : 0);
