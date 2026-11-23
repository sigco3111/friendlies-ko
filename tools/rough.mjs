// How rough the match behind the title is: slides, and players taken off their feet, a minute.
//   node tools/rough.mjs [minutes]
import { createMatch, physics } from '../src/match.js';
import { createBot } from '../src/bots.js';
await physics();
const minutes = Number(process.argv[2] ?? 4);
for (const rowdy of [false, true]) {
  const m = createMatch({ sides: 3, seed: 21, minutes: Infinity }), bots = m.players.map((p, i) => createBot(m, p, { seed: 5 + i, rowdy })), count = {};
  for (let f = 0; f < 60 * 60 * minutes; f++) { for (const b of bots) b.think(1 / 60); m.step(1 / 60); for (const e of m.events.splice(0)) count[e.what] = (count[e.what] ?? 0) + 1; }
  const per = (k) => ((count[k] ?? 0) / minutes).toFixed(1);
  console.log(`${rowdy ? 'rowdy' : 'as in a match'}: a minute, ${per('slide')} slides, ${per('floored')} floored, ${per('goal')} goals, ${per('pass')} passes, ${per('shot')} shots`);
}
