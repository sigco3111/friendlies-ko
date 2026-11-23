// How a match is shown on a page that is not the host's, over lines of several kinds, with nobody watching: one
// match is played by bots (the host's) and told as it would be sent; the tellings arrive late by a little, unevenly,
// some lost, and now and then nothing comes for a moment (as over Wi-Fi). A second match is only shown what it is
// told. For each line, and for the old way of showing it and the new: how far behind the host it is shown, how
// often and for how long it stood still, and how far what was shown was from where things really were.
//   node tools/line.mjs [pictures a second 60]
import { createMatch, physics } from '../src/match.js';
import { createBot } from '../src/bots.js';
import { pack, createShown } from '../src/wire.js';

const fps = Number(process.argv[2] ?? 60), SECS = 90;
await physics();
// (the host's match, played once and kept: every way of showing it is tried against the same one)
const host = createMatch({ sides: 3, seed: 9 }), bots = host.players.map((p, i) => createBot(host, p, { seed: 4 + i })), told = [], truth = [];
for (let tick = 0; tick < 60 * SECS; tick++) { for (const b of bots) b.think(1 / 60); host.step(1 / 60); host.events.length = 0; told.push(JSON.stringify(pack(host, tick))); truth.push({ ball: [host.ball.x, host.ball.y, host.ball.z], ps: host.players.map((p) => [p.x, p.z]) }); }

const LINES = {
  'a good link':            { base: 0.015, jitter: 0.006, loss: 0.005, gapEvery: 0, gap: 0 },
  'Wi-Fi, a little uneven': { base: 0.02, jitter: 0.02, loss: 0.02, gapEvery: 0, gap: 0 },
  'Wi-Fi, with a pause every few seconds': { base: 0.02, jitter: 0.02, loss: 0.02, gapEvery: 4, gap: 0.16 },
  'a poor line':            { base: 0.05, jitter: 0.05, loss: 0.05, gapEvery: 6, gap: 0.3 },
};
const WAYS = {
  old: { every: 2, shown: () => createShown({ delay: 0.075, adapt: false, coast: 0 }), stepped: true },
  new: { every: 1, shown: () => createShown() },
  'old, through the room': { every: 3, shown: () => createShown({ delay: 0.125, adapt: false, coast: 0 }), stepped: true },
  'new, through the room': { every: 3, shown: () => createShown() },
};
function run(line, way) {
  let rnd = 4242; const roll = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const seen = createMatch({ sides: 3, seed: 1 }), shown = way.shown(), arrive = [];
  let nextGap = line.gapEvery ? line.gapEvery * (0.6 + roll() * 0.8) : Infinity, gapTo = -1;
  for (let tick = 0; tick < told.length; tick += way.every) {
    const sent = tick / 60;
    if (sent > nextGap) { gapTo = sent + line.gap * (0.7 + roll() * 0.6); nextGap = sent + line.gapEvery * (0.6 + roll() * 0.8); }
    if (sent < gapTo || roll() < line.loss) continue;   // (nothing gets through in a pause)
    arrive.push([sent + line.base + roll() * line.jitter, tick]);
  }
  arrive.sort((a, b) => a[0] - b[0]);
  let at = 0, last = -1, behind = 0, n = 0, stood = 0, spells = 0, run = 0, longest = 0, err = 0, errN = 0, errMax = 0, lastStep = -1;
  for (let f = 0; f < SECS * fps; f++) {
    const now = f / fps + 0.004;
    while (at < arrive.length && arrive[at][0] <= now) { shown.hear(JSON.parse(told[arrive[at][1]]), arrive[at][0] + 5); at++; }
    // (the old way set the match only when a sixtieth had passed, not at every picture)
    const step = Math.floor(now * 60); if (way.stepped && step === lastStep) { if (now > 3) { stood++; run++; } continue; } lastStep = step;
    const t = shown.show(seen, now + 5); if (t < 0 || now < 3) { last = t; continue; }
    if (t - last < 0.25 / fps) { stood++; run++; } else { if (run) { spells++; longest = Math.max(longest, run); } run = 0; }
    last = t; behind += now - 1 / 60 - t; n++;   // (the host's match at `now` is the one it has just played)
    const tr = truth[Math.min(truth.length - 1, Math.max(0, Math.round(t * 60)))];
    seen.players.forEach((p, i) => { const e = Math.hypot(p.x - tr.ps[i][0], p.z - tr.ps[i][1]); if (e < 3) { err += e; errN++; errMax = Math.max(errMax, e); } });
  }
  return { behind: behind / n * 1000, stood: stood / fps / (SECS - 3) * 1000, spells: spells / (SECS - 3) * 60, longest: longest / fps * 1000, err: err / errN * 100, errMax: errMax * 100, s: shown.stats };
}
console.log(`${fps} pictures a second; each line for ${SECS} seconds of a 3 a side match`);
for (const [name, line] of Object.entries(LINES)) {
  console.log(`\n${name} (${Math.round(line.base * 1000)} to ${Math.round((line.base + line.jitter) * 1000)} ms on the way, ${line.loss * 100}% lost${line.gapEvery ? `, nothing for about ${Math.round(line.gap * 1000)} ms every ${line.gapEvery} s or so` : ''})`);
  for (const [w, way] of Object.entries(WAYS)) { const r = run(line, way); console.log(`  ${w.padEnd(22)} ${r.behind.toFixed(0).padStart(4)} ms behind the host; stood still ${r.stood.toFixed(1).padStart(5)} ms in each second, ${r.spells.toFixed(0).padStart(4)} spells a minute, the longest ${r.longest.toFixed(0).padStart(4)} ms; players ${r.err.toFixed(1)} cm out on average, ${r.errMax.toFixed(0)} cm at worst`); }
}
