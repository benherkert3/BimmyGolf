// Opened from an iPhone's home screen, the page fills the whole display, but Safari reports a height that is short by the clock bar at the top,
// which left an empty strip along the bottom. When the numbers show exactly that, everything here goes by the real height instead.
const root = document.documentElement, own = Object.getOwnPropertyDescriptor(window, 'innerHeight'), told = () => own?.get ? own.get.call(window) : own?.value; let extra = 0;
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
if (apple && navigator.standalone === true && own?.configurable) {
  const probe = document.createElement('div'); probe.style.cssText = 'position:absolute;top:0;left:0;width:0;height:100vh;box-sizing:border-box;visibility:hidden;pointer-events:none;border:0 solid;border-top-width:env(safe-area-inset-top,0px)'; root.append(probe);
  Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => told() + extra });
  const measure = () => { const h = told(), clock = probe.clientTop, upright = h > window.innerWidth, real = [probe.offsetHeight, upright ? Math.max(screen.width, screen.height) : 0].find(v => clock > 0 && Math.abs(v - h - clock) <= 2), was = extra; extra = real ? real - h : 0; root.classList.toggle('tall', extra > 0); root.style.setProperty('--full', h + extra + 'px'); return was !== extra; };
  measure(); addEventListener('resize', measure); // before anybody else hears about it
  const late = () => { for (const t of [60, 400, 1200]) setTimeout(() => measure() && dispatchEvent(new Event('resize')), t); }; late(); for (const e of ['orientationchange', 'pageshow']) addEventListener(e, late);
}
