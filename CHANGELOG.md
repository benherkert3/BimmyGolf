# Changelog

Each finished build that goes to the website and the shared Claude link gets an entry here.

## v0.3.3 (23 December 2026)

### Changed
- Bill is now Bill Craps, in existing careers too.

### Fixed
- The website now checks for a new version when it opens, when you come back to the main menu and when you choose Online, and loads it by itself. Before, an open or saved copy could stay on the old version and say online play is not available.
- On the Claude page, the message shown when online play cannot start now points to the website.

## v0.3.2 (23 December 2026)

### New
- Online games on the website, https://benherkert3.github.io/BimmyGolf/, on any phone or computer with no account. The host shares a code or an invite link that opens the join screen with the code filled in. This replaces the Claude page for iPhones on iOS 18, which Claude's artifact pages no longer support.

## v0.3.1 (23 December 2026)

### Fixed
- Joining an online game by code could say "No game found" even though the host was waiting, because both copies of the game used the same player ID.
- A player whose connection drops now rejoins by themselves, and shots that fail to send are sent again.
- The screen stays on during online games where the device allows it, so a sleeping phone does not drop out.
- When no game is found, the message says whether to check the code or the host's screen.

## v0.3 (23 December 2026)

Play with friends, 60 courses, a much bigger career, three new golfers and crowds.

### New
- Play with friends, three ways:
  - Pass and play: two to four players on one device, with stroke play, match play or skins, taking turns shot by shot or hole by hole.
  - Online: host a game, share the four-letter code, and play live with everyone's shots shown. Works on the shared link for people signed in to Claude and invited to it, or on the same Wi-Fi or hotspot with `npm run lan`.
  - Challenges: send a friend a round you played. They get the same holes and wind, and play against your ball.
- 49 more real courses, 60 in all, each measured for difficulty.
- Necco, Bill and Rahimi are playable, each with two outfits.
- Career, rebuilt:
  - full seasons on the amateur circuit, the development tour and the world tour, with venues that change each year (a shorter season is still there)
  - match play events, and a team cup every two years
  - season goals, 27 milestones, caddies to hire, reporters' questions, messages from the crew, and weeks you can skip
  - eight rivals, with Bimmy, Herk and friends in the fields
- Spectators at career events: galleries that part for your ball and cheer, ropes, and grandstands at the biggest ones. A setting for them in Play now.
- Tap to skip: flyovers, walk-ups, ball flight and results. A Quick pace setting does it for you.

### Better
- The ball rolls with visible dimples, and a camera watches it drop into the cup.
- Golfers walk up to the ball and to the hole. Playing partners stand by and react.
- Jason takes vape breaks before shots too.
- Herk's hoodie cap carries the blue leaf golf ball logo.
- Tees are moved forward where a bank blocked the drive.

### Fixed
- Blocks and walls in the distance on 15 courses, from errors in the elevation survey.
- Ground beside ponds that looked dry but counted as water.
- Wrong pars on a few holes.
- Buy buttons in Equipment were invisible.

## v0.2 (23 December 2026)

The game is now called BimmyGolf.

### New
- Play Now: single rounds on any course, with every round and best score kept in Records. A round you leave can be resumed.
- Bimmy and Herk as the two main characters, each with a suit and a hoodie outfit.
- Swet, Chalmers, Jason and Lammy are playable, each with their own style and outfits. They and other named golfers also turn up on tour.
- Character creator for your own golfers, and an outfit choice whenever you start or play a career.
- Main menu with Bimmy and Herk in the foreground: they pull faces, taunt, shove each other and dance.
- 13 dances, including the six seven, griddy, floss, orange justice, carlton and running man. Your golfer also breaks one out after an eagle.
- Vape breaks: Bimmy and Herk sometimes take a juul or dab pen out of a pocket, blow a cloud and put it back, on the menu and before some shots.
- Leaf golf ball logo on the menu, as the app icon, and in blue on Bimmy's sweatshirt.
- Music: a Darkwave soundtrack (the default) and a Clubhouse one. The game asks which you want the first time you open it.
- Separate on/off switches and volume sliders for music and sound effects, in Settings and on the pause screen.
- Zoom out before a shot.
- Grass, sand and water effects when the ball or club hits them.

### Better
- Golfer models, faces, hair, hands and clothes rebuilt.
- New swing animation, with natural wrists and no limbs or clubs passing through each other.
- Lighting, water, trees and grass improved, and a cleaner look for every screen.

### Fixed
- Putts that dropped no longer say "lipped out".
- Water no longer flickers on the main menu.
- The title fits on phone screens.
- Clubs no longer sink into the ground on the main menu.
- Golfer portraits no longer mix up two golfers when you switch quickly.
- Music starts with your first tap or key press anywhere, instead of waiting for a button.

## v0.1

The first shared link, then called Tour Card Golf.

- Real courses in stylized 3D, in the browser or on a phone.
- Drag and flick swing.
- Career mode from amateur to professional.
