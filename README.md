---
kind: game
engine: three.js
---

# Friendlies

Street football with your friends: funny bean-bodied players, big goals and bigger slide tackles, up to five a side, on a painted court high in a hillside of colourful houses above the bay. No fouls, no offside, and the ball never leaves the cage.

On Patch as `blendi/friendlies`: https://patch.gg/games/blendi/friendlies

> **The game's sounds aren't in this repo.** Its 30 sounds are cut from recordings whose licence allows them inside a game but not as files anyone can download. Without them the game builds and plays, nearly silent apart from its music. [MISSING_ASSETS.md](MISSING_ASSETS.md) says where each comes from and how to put it back with one script.

## What's in it

- **A match on real physics.** The ball, the players and every tackle are bodies in [Rapier](https://rapier.rs): a slide wins the ball only if its boot reaches it, whoever it reaches goes over as a ragdoll, and the nets give when the ball hits them. The ball at a player's feet is moved by touches, not held by a magnet.
- **Online play on Patch's rooms**, up to ten people: a room with an invite link, or a quick match. One player's page plays the match and tells the others; any place nobody takes is played by the game, and people can join or leave while a match is on.
- **A match alone** against players the game plays itself, one to five a side, and a practice mode with a team-mate who only passes back.
- **A controller, or keys and mouse.** The game shows the buttons of the pad in your hands, and works with the pad alone from the title to full time.
- **Graphics that fit the PC.** High, Medium and Low, or Auto, which steps down by itself when pictures come too slowly.

## Run it

It takes Node 22 or newer.

```sh
npm ci
npm run build      # makes dist/, the game as Patch serves it
npm run serve      # serves dist/ at http://localhost:5560
```

There is no dev server: build, then serve. Playing with other people needs Patch's rooms, so on your own PC the two online buttons are off; publish a version on Patch to try them.

Controls: the left stick or WASD to move, the right trigger or Shift to sprint, the bottom button, J, Space or the left mouse button to pass (hold for more), the right button, K or the right mouse button to shoot or put a foot in, the left button, L or E to slide. They are all on the Controls page in the game's menu.

[AGENTS.md](AGENTS.md) says how to check and change it, and where things live.

## How it's built

A browser game in plain JavaScript on [three.js](https://threejs.org) (WebGL) and Rapier, bundled by Vite into a folder of static files. The rules of the match (`src/match.js`) know nothing of drawing and run in Node, which is how the tools play thousands of matches with nobody watching. The houses and the players are models generated from the game's own concept pictures; the players are cut apart at their joints so the same pieces run, slide and fall as ragdolls.

## Licence

The code is MIT ([LICENSE](LICENSE)). The art in this repo is open: our own work (the models, the paintings and everything drawn in code) is CC0 1.0, and the music is CC BY 4.0, by Kevin MacLeod (credit required). [LICENSE-ART](LICENSE-ART) and [ASSETS.md](ASSETS.md) have the details. The released game's art licence is proprietary only because it ships the sounds this repo leaves out: a fork that ships them must keep it so, and a fork that doesn't can be open throughout.
