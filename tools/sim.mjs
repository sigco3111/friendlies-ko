// Plays matches with nobody watching, bots on every player, to check that the rules hold: that goals are scored,
// passes arrive, tackles happen, nothing leaves the pitch and no number goes bad.
//   node tools/sim.mjs [sides] [matches]
import { createMatch, physics } from '../src/match.js';
import { createBot } from '../src/bots.js';

const sides = Number(process.argv[2] ?? 2), matches = Number(process.argv[3] ?? 4);
let bad = 0;
await physics();
for (let k = 0; k < matches; k++) {
  const m = createMatch({ sides, seed: 11 + k }), bots = m.players.map((p, i) => createBot(m, p, { seed: 3 + k * 7 + i })), count = {};
  let held = [0, 0, 0], frames = 0, far = 0;
  while (m.phase !== 'over' && frames < 60 * 60 * 5) {
    for (const b of bots) b.think(1 / 60);
    m.step(1 / 60);
    frames++;
    for (const e of m.events.splice(0)) count[e.what] = (count[e.what] ?? 0) + 1;
    const o = m.owner(); held[o ? o.team : 2]++;
    const nums = [m.ball.x, m.ball.y, m.ball.z, m.ball.vx, m.ball.vy, m.ball.vz, ...m.players.flatMap((p) => [p.x, p.z, p.vx, p.vz, p.yaw])];
    if (nums.some((n) => !Number.isFinite(n))) { console.log('a number went bad at frame', frames); bad++; break; }
    if (Math.abs(m.ball.x) > m.L / 2 + m.goal.deep + 1.3 || Math.abs(m.ball.z) > m.W / 2 + 0.3 || m.ball.y < 0 || m.players.some((p) => Math.abs(p.x) > m.L / 2 + m.goal.deep + 0.5 || Math.abs(p.z) > m.W / 2 + 0.5 || p.y < -1)) far++;
  }
  const share = held.map((h) => Math.round(h / frames * 100));
  console.log(`match ${k + 1}: ${m.score[0]}-${m.score[1]}  ball with red ${share[0]}%, blue ${share[1]}%, nobody ${share[2]}%  ${Object.entries(count).map(([w, n]) => `${w} ${n}`).join(', ')}${far ? `  OUT OF THE PITCH for ${far} frames` : ''}`);
  if (far) bad++;
}
process.exit(bad ? 1 : 0);
