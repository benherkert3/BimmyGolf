# BimmyGolf

A 3D golf game for desktop and mobile browsers. Play single rounds on 60 real courses, the snowy North Pole, Neon Mesa at night or five mini golf courses as Bimmy, Herk, seven more ready-made golfers or one you create, woman or man, or hit balls on the practice range, with every round and best score recorded; play with friends on one device, online or by sending challenges; or run a career from city amateur to major champion.

## Run it

    npm install
    npm run dev        # play at http://localhost:5173, or on a phone at the "Network" address it prints
    npm run build      # makes dist/, a static site that works on any web host
    npm run preview    # serves dist/ at http://localhost:4173
    npm run lan        # serves dist/ to phones on the same Wi-Fi or hotspot, with live online games
    npm run build:dev  # a copy with test hooks in dev-build/, for the browser tests below
    npm test           # rules, swings, idles, lip-outs and career checks

## On a phone, outside Claude

- Same Wi-Fi or hotspot: run `npm run build`, then `npm run lan`, and open the address it prints on the phone. If the phone cannot connect, allow Node through the Windows firewall for private networks.
- Anywhere: put the contents of `dist/` on any static web host with https (Netlify, Cloudflare Pages, GitHub Pages). Then use Add to Home Screen in the phone's browser for a full-screen app that also works offline. Live online games work there too: players' names, golfers and shots pass through two free public message relays (EMQX and HiveMQ), encrypted with a key made from the game code. Those relays are meant for testing and come with no guarantee, so swap in your own in `src/relay.js` if the game gets busy. Pushing to `main` updates https://benherkert3.github.io/BimmyGolf/.

## Where things are

- `src/core/` rules with no graphics: ball flight, terrain, clubs, career
- `src/render/` terrain, sky, trees, effects; `golfer.js` and `body/` build the golfers, `swing.js` is the swing, `actor.js` the idles and reactions
- `src/core/looks.js` how Bimmy, Herk and the tour regulars look
- `src/stage.js` the menu scene; `src/music.js` the background music; `src/records.js` Play Now history
- `src/friends.js` pass and play, online and challenge screens; `src/party.js` a shared round; `src/core/chaos.js` chaos mode; `src/net.js` connections, `src/relay.js` online games without Claude; `src/render/crowd.js` spectators
- `src/rivals.js` head-to-head records and trash talk; `src/weekly.js`, `src/core/week.js` and `src/crew.js` the weekly challenge and its leaderboard; `src/core/feuds.js` the career's season bets
- `src/offline.js` and `public/sw.js` offline play; the build fills in the file list (`vite.config.js`)
- `src/range.js`, `src/core/range.js` and `src/render/range.js` the practice range; `src/guard.js` notices a stuck game and mends it; `src/news.js` turns `CHANGELOG.md` into the What's new page
- `src/render/flora.js` long grass, flowers, rakes, benches, yardage posts and birds
- `src/play.js` a hole being played; `src/main.js` menus and career screens
- `src/core/minis.js` the five mini golf courses, `src/core/mini.js` how they play, `src/render/mini.js` how they look. `test/mini.mjs` checks that every hole can be played; `miniplay.mjs`, `minifriends.mjs` and `minishots.mjs` play and picture them in a browser
- `tools/neon.mjs` lays out Neon Mesa and `src/render/neon.js` builds its town, signs and visitors
- `tools/northpole.mjs` lays out the North Pole course, `src/render/town.js` builds Christmas Town and `src/render/xmas.js` holds the pieces; `src/carols.js` the holiday songs
- `tools/logo.mjs` draws the logo; the rest of `tools/` rebuilds `public/courses/` from map data: `fetch.mjs`, `fetch-dem.mjs`, then `build.mjs` and `repair-heights.mjs`
- `test/` `core.mjs` club distances, `holes.mjs` every hole, `career.mjs` and `balance.mjs` difficulty, `lip.mjs` lip-outs, `swing.mjs` clipping, wrist bend and jumps in the swing, `idle.mjs` clubs against the ground, `tees.mjs` blocked tees, `spikes.mjs` survey errors, `size.mjs` online message size, `net.mjs` joining and dropped connections, `relay.mjs` the public relays (needs the internet)
- Browser tests, in a real Edge or Chrome: `chaosplay.mjs` chaos mode on two phones, `timer.mjs` the shot timer, `storm.mjs` four phones with everything going wrong at once, `mpfeel.mjs` how steady an online game looks, `guard.mjs` breaks the game on purpose and checks that it recovers, `rangeplay.mjs` the practice range, `online.mjs` a four-player game over the relays with dropouts, `crew.mjs` the weekly leaderboard, `offline.mjs` no signal and updates, `lost.mjs` lost graphics, `xmas.mjs` the North Pole from first tee to last, `contestplay.mjs`, `betplay.mjs`, `cupplay.mjs` and `cuponline.mjs` contests, bets and cup nights, `clip.mjs` replays, `locker.mjs` earned outfits, `speed.mjs` drawing cost, `feet.mjs` feet on slopes
- `view.html` (dev server only) looks at any hole, e.g. `view.html?c=pebble&h=7&cam=tee`; `lab.html` looks at golfers up close

## Credits and names

Course maps (c) OpenStreetMap contributors, under the ODbL. Elevation from Terrain Tiles (USGS, UK Environment Agency and others). Keep both credits on the home screen.
Course names belong to their owners. The game is unofficial; get permission or rename courses before selling it.
