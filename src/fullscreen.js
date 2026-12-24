// Opened from an iPhone's home screen, iOS starts the game one clock bar too short and draws nothing below that, which leaves an empty strip along the bottom.
// Nothing placed inside the page can reach it. But when the page itself is 100vh tall, iOS enlarges the whole game within a second: see html.fromhome in style.css.
const root = document.documentElement; export const home = navigator.standalone === true; let probe = null, size = '';
export const top = () => probe?.offsetHeight || 0; // the clock bar
export const report = () => home ? `Screen ${screen.width} × ${screen.height}, game ${innerWidth} × ${innerHeight}` : ''; // in Settings, for when it still looks wrong
if (home) {
  root.classList.add('fromhome'); probe = document.createElement('div'); probe.style.cssText = 'position:absolute;top:0;left:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none'; root.append(probe);
  // Should iOS enlarge the game without saying so, everything that goes by the size of the screen still hears about it.
  const now = () => `${innerWidth} ${innerHeight}`, look = () => { if (now() !== size) { size = now(); dispatchEvent(new Event('resize')); } }, late = () => { for (const t of [100, 400, 800, 1300, 2500]) setTimeout(look, t); };
  size = now(); addEventListener('resize', () => size = now()); window.visualViewport?.addEventListener('resize', look); late(); for (const e of ['orientationchange', 'pageshow']) addEventListener(e, late);
}
