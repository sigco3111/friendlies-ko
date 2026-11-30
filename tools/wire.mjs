// The match said over a wire, with nobody watching: one match is played by bots (the host's), told thirty times a
// second through text, as it would be sent, with tellings arriving unevenly and some lost; a second match is only
// shown what it is told. Says how big a telling is, and how far what is shown is from where the host's match really
// was at that moment.
//   node tools/wire.mjs [sides 3]
import { createMatch, physics } from '../src/match.js';
import { createBot } from '../src/bots.js';
import { pack, createShown, packInput, takeInput } from '../src/wire.js';

const sides = Number(process.argv[2] ?? 3);
await physics();
const host = createMatch({ sides, seed: 9 }), bots = host.players.map((p, i) => createBot(host, p, { seed: 4 + i }));
const seen = createMatch({ sides, seed: 1 }), shown = createShown({ delay: 0.075 });
let rnd = 12345; const roll = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const way = [], past = [];   // (tellings on their way: [arrives at, text]; and where the host's match was, tick by tick)
let bytes = 0, said = 0, worst = 0, sum = 0, n = 0, worstBall = 0, lost = 0, states = 0, wrongState = 0;
for (let tick = 0; tick < 60 * 120; tick++) {
  for (const b of bots) b.think(1 / 60);
  host.step(1 / 60); host.events.length = 0;
  past.push({ ball: [host.ball.x, host.ball.y, host.ball.z], ps: host.players.map((p) => [p.x, p.z, p.state]) });
  const now = tick / 60 + 5;   // (the other page's clock is not the host's)
  if (tick % 2 === 0) { const text = JSON.stringify(pack(host, tick)); bytes += text.length; said++; if (roll() < 0.03) lost++; else way.push([now + 0.02 + roll() * 0.03 + (roll() < 0.05 ? 0.06 : 0), text]); }
  for (let i = way.length - 1; i >= 0; i--) if (way[i][0] <= now) { shown.hear(JSON.parse(way[i][1]), way[i][0]); way.splice(i, 1); }
  const t = shown.show(seen, now);
  if (t >= 0 && tick > 120) {
    const at = past[Math.round(t * 60)]; if (!at) continue;
    const eb = Math.hypot(seen.ball.x - at.ball[0], seen.ball.y - at.ball[1], seen.ball.z - at.ball[2]); worstBall = Math.max(worstBall, eb);
    seen.players.forEach((p, i) => { const e = Math.hypot(p.x - at.ps[i][0], p.z - at.ps[i][1]); if (e < 3) { worst = Math.max(worst, e); sum += e; n++; } states++; if (p.state !== at.ps[i][2]) wrongState++; });
  }
}
const inp = { mx: 0, mz: 0, sprint: false, pass: false, shoot: false, slide: false }; takeInput(inp, JSON.parse(JSON.stringify(packInput({ mx: 3, mz: 4, sprint: true, pass: false, shoot: true, slide: false }))));
console.log(`${sides} a side, two minutes: a telling is ${(bytes / said).toFixed(0)} bytes (${(bytes / said * 30 / 1024).toFixed(1)} KB a second at thirty a second); ${lost} of ${said} lost on the way`);
console.log(`players shown ${(sum / n * 100).toFixed(1)} cm from where they were, on average; ${(worst * 100).toFixed(0)} cm at worst; the ball ${(worstBall * 100).toFixed(0)} cm at worst; what they were doing wrong ${(wrongState / states * 100).toFixed(1)}% of the time`);
console.log(`score shown ${seen.score.join('-')} (the host's ${host.score.join('-')}); an asking of (3, 4, sprint, shoot) arrives as (${inp.mx.toFixed(2)}, ${inp.mz.toFixed(2)}, ${inp.sprint}, ${inp.shoot}, ${inp.pass})`);
