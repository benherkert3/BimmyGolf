// The website can be updated while a copy is open or saved in the browser. Compare the running script with the one the site has now.
let last = 0;
export async function stale() {
  if (!import.meta.env.PROD || self.claude || Date.now() - last < 60000) return false; last = Date.now();
  try {
    const now = /assets\/index-[\w-]+\.js/.exec(await (await fetch('./', { cache: 'no-store', signal: AbortSignal.timeout(2500) })).text())?.[0];
    if (!now || [...document.scripts].some(s => s.src.endsWith(now)) || sessionStorage.getItem('updated') === now) return false; // only one try for each version, so it can never keep reloading
    sessionStorage.setItem('updated', now); return true;
  } catch { return false; }
}
