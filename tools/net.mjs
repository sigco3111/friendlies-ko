// The goals' nets, to the ball, with nobody watching: shots of several speeds and at several parts of the goal, and
// for each how far into the net the ball went, how long it was before it was let back, how fast it came back out,
// and where it lay in the end. A net should take a hard shot about two thirds of a metre, give it back slowly, and
// leave the ball in the goal.
//   node tools/net.mjs
import { createMatch, physics, BALL } from '../src/match.js';

await physics();
const SHOTS = [['along the ground, soft', 8, 0, 0.4, 0], ['along the ground, hard', 22, 0, 0.4, 0], ['hard, at a corner', 22, 0, 0.4, 1.9], ['hard, across to the side net', 16, 0, 0.5, 14], ['rising, to the roof', 18, 5.5, 0.6, 0], ['the hardest there is', 30, 1, 0.8, -1]];
let bad = 0;
for (const [name, speed, up, y, vz] of SHOTS) {
  const m = createMatch({ sides: 1, seed: 5 }); for (const p of m.players) p.in.mx = p.in.mz = 0;
  for (let i = 0; i < 90; i++) m.step(1 / 60);                       // (past the kick-off)
  m.throwBall({ x: m.L / 2 - 3, y, z: vz > 5 ? -1.2 : vz * 0.3 }, { x: speed, y: up, z: vz });
  let deepest = 0, back = 0, said = null, goal = false, t = 0, inFor = 0, far = 0;
  for (let i = 0; i < 60 * 3.1; i++) {
    m.step(1 / 60); t += 1 / 60 * (m.slow ?? 1);
    for (const e of m.events.splice(0)) { if (e.what === 'net' && !said) said = e; if (e.what === 'goal') goal = true; }
    if (m.ball.net > 0) { inFor += 1 / 60 * (m.slow ?? 1); deepest = Math.max(deepest, m.ball.net); back = Math.max(back, -m.ball.vx); }
    far = Math.max(far, m.ball.x - m.L / 2, Math.abs(m.ball.z) - m.goal.half);
    if (![m.ball.x, m.ball.y, m.ball.z].every(Number.isFinite)) { bad++; break; }
  }
  const stays = m.ball.x > m.L / 2 + BALL * 0.5 || m.phase !== 'goal';
  console.log(`${name.padEnd(30)} ${goal ? 'goal' : 'NO GOAL'}; into the net ${deepest.toFixed(2)} m${said ? ` (met it at ${said.speed.toFixed(0)} m/s)` : ''}; in it ${inFor.toFixed(2)} s; came back at ${back.toFixed(1)} m/s at most; ${stays ? 'stayed in the goal' : 'CAME OUT'}; ended ${(m.ball.x - m.L / 2).toFixed(2)} m behind the line, ${m.ball.y.toFixed(2)} m up`);
  if (!goal || !stays || deepest > 1.1) bad++;
}
console.log(bad ? `${bad} WRONG` : 'all as they should be');
process.exit(bad ? 1 : 0);
