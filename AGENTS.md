# Working on Friendlies

A three.js (WebGL) browser game on [Patch](https://patch.gg), in plain JavaScript, bundled by Vite: street football on physics, alone or with up to ten people in Patch's rooms. Start with `npm ci`. What the person asks for comes first: nothing here says what to make.

## Missing files

The game's 30 sounds aren't in the repo, because their licence doesn't allow passing them on as files. The game runs without them, nearly silent apart from its music: the build lists the sounds that are there and the game asks only for those. [MISSING_ASSETS.md](MISSING_ASSETS.md) has each one's recording and the one script that rebuilds them (`node tools/sounds.mjs`). Never commit them, and never give them to an AI service.

## Run

- `npm run build`: makes `dist/`, which is the whole release. There is no dev server.
- `npm run serve`: serves `dist/` at http://localhost:5560 with no caching. A broken build leaves the old `dist/` being served, so read the build's own output.
- Address flags (`src/main.js`): `?play` (no title, straight into a match alone), `?sides=1..5`, `?practice`, `?view=behind`, `?wide`, `?quality=low|medium|high`, `?capture` (no clock: `window.lab.step(dt, n)` moves it on, for stills and tools), `?patch-test=1` (as `?play`, and it leaves controllers alone), `?still`, `?hold=<ms>`, `?seed=<n>`, `?place=<n>` (another layout of the houses), `?every` (draws every house, in sight or not).
- `window.lab` holds the match, the view, the menu and the rest, for tools and the console.

## Check

The browser tools use the Chromium named by `CHROME`, or Playwright's own (`npx playwright install chromium`). They run muted, and `tools/no-pointer-lock.mjs` keeps a test browser from taking the real mouse: keep both in any new tool. Most need the built game being served (`npm run serve`) and say `ok` or `FAIL` for each thing.

| Command | What it checks |
| --- | --- |
| `pch check` (after a build), `pch validate` | Patch's own look at the game, and `patch.json` |
| `node tools/sim.mjs <a side> <matches>` | Whole matches played by the game, in Node with no picture: that the rules hold |
| `node tools/menu-check.mjs` | The title and every menu, by keys, mouse and a pretend pad |
| `node tools/pads-check.mjs` | Keys, mouse and pads of each make, and the buttons shown for each |
| `node tools/auto-check.mjs` | Graphics on Auto: stays high on a PC that keeps up, steps down on a slowed one |
| `node tools/sight-check.mjs [--q low]` | That drawing only the houses in sight leaves nothing visible out |
| `node tools/sound.mjs` | That every sound that's there is found and plays when it should |
| `node tools/perf.mjs`, `tools/perf-parts.mjs`, `tools/load.mjs` | What a picture costs (triangles, draw calls, time), what makes it cost that, and a first visit on a slow line |
| `node tools/carry.mjs`, `pass.mjs`, `tackle.mjs`, `slides.mjs`, `dribble.mjs`, `fall.mjs`, `net.mjs`, `practice.mjs`, `wire.mjs` | One part of the match each, measured in Node with no picture |
| `node tools/line.mjs [pictures a second]` | How a page that is not the host's shows the match over good and poor lines: how far behind, and how often it stands still |
| `node tools/look.mjs`, `levels.mjs`, `menus.mjs`, `slide.mjs`, `goal.mjs`, `title.mjs` | Stills to look at, in `shots/` (which git ignores) |

Online play can't be run from this repo alone. `tools/rig.mjs`, `net-check.mjs`, `online-menu.mjs`, `tags-check.mjs` (the names over other people's players) and `hitch.mjs` (late pictures, and the match standing still on a page that is not the host's) stand in for Patch's rooms on one PC, and need a checkout of Patch's own game host, which isn't public (`PATCH_REPO`). Without it, try online play on Patch: publish a private version and open it in two browsers.

Milliseconds from the performance tools swing from run to run when anything else uses the graphics card. Trust the counts of triangles and draw calls first.

## Change

- `public/` ships as it is. `CREDITS.md` at the top is copied into it by the build, so change that one.
- **The match knows nothing of drawing.** `src/match.js` is the rules and the physics (Rapier, a fixed 60 steps a second) and runs in Node. `src/view.js` only shows what the match says. Keep it that way: the tools and online play both rely on it.
- **Nothing reads as a magnet.** The ball at a player's feet is moved by touches when it is within a foot's reach and rolls freely between (`possession`, `TOUCH`). A tackle wins the ball only if its boot reaches it (`boots`). Measure a change to either with the tools above before and after.
- **Online, one page plays the match.** The room's host steps the match; every other page sends what its player asks and is shown snapshots (`src/net.js`, `src/wire.js`). Anything that decides the match must happen in `match.js` on the host, never in the view. A hosted match goes on while its page is out of sight (`src/beat.js`).
- **One picture a frame.** The match takes as many steps as are owed, then one picture is drawn (`tick` in `src/main.js`).
- **Graphics levels** (`src/quality.js`): what each level asks for is one table (`WHAT`). `view.setQuality` and `place.quality` apply it. Anything new that is dear to draw gets a line there.
- **Houses are instanced, and only those in sight are drawn** (`sight` in `src/place.js`). Their layout comes of one number (`LAYOUT`), so it is the same on every load; changing the list of pieces reshuffles it.
- **Models are fetched once** and kept for every match (`kitOnce` in `src/place.js`, `castOnce` in `src/view.js`).
- **A controller does everything the keys do.** Every new control gets its pad button and its picture in the same change (`src/input.js`, `src/pads.js`), and every menu works with the pad alone (`src/menu.js`).
- **Sound never starts before a press**, and a pad press isn't one to the browser: `uisound.js` and `sound.js` try again at every press until the browser lets them.
- To publish: put the next version in `patch.json`, commit, then `pch publish`, which says what comes next. A fork's `patch.json` has to name the fork, and a fork that ships the missing sounds must keep a proprietary art licence, as this game's release does.

## Where things live

| Path | What |
| --- | --- |
| `src/main.js` | How it begins, the loop, and what joins the rest together |
| `src/match.js` | The match: players, ball, touches, passes, shots, tackles, ragdolls, nets, goals |
| `src/bots.js` | The players the game plays itself |
| `src/view.js` | What is seen: the players, the ball, the cameras, the light and finish, the graphics levels |
| `src/place.js` | The court, the cage, the murals and the hillside of houses |
| `src/net.js`, `src/wire.js`, `src/beat.js` | Rooms, what is sent between pages, and the clock for a hidden host |
| `src/menu.js`, `src/letters.js`, `index.html` | The title, the menus, the game's own lettering, and the loading picture |
| `src/input.js`, `src/pads.js` | Keys, mouse and pads, and the pictures of each pad's buttons |
| `src/sound.js`, `src/sounds.js`, `src/uisound.js` | What is heard of a match, the recordings, and the menus' sounds and music |
| `src/settings.js`, `src/quality.js` | What the person has set, and how much is drawn |
| `tools/` | The checks, measuring and stills above, the sounds script, and the stand-in for Patch's rooms |
| `public/place/`, `public/players/`, `public/sound/`, `public/ui/` | The houses and paintings, the six players, the music (and the sounds, once put back), the loading picture |
