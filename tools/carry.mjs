// Carrying the ball, with nobody watching and nobody near: at a jog, at a sprint, through a sharp turn at each, a
// turn right round, and a stop. It says how far from them the ball gets, how often they touch it, whether they
// keep it, and the thing that matters most: whether the ball ever changes its way without being touched. It should
// not: between touches it is a ball rolling.
//   node tools/carry.mjs
import { createMatch, physics } from '../src/match.js';

await physics();
const still = { mx: 0, mz: 0, sprint: false, pass: false, shoot: false, slide: false };
function carry(name, moves) {
  const m = createMatch({ sides: 2, seed: 4 }), me = m.players[0];
  const rest = () => { for (const p of m.players) Object.assign(p.in, still); };
  for (let i = 0; i < 200; i++) { rest(); m.step(1 / 60); }
  // (everyone else out of the way; you start well back, with room to run)
  m.players.forEach((p, k) => { if (k) p.body.setTranslation({ x: (k % 2 ? -1 : 1) * (m.L / 2 - 1.5), y: p.body.translation().y, z: (k < 2 ? -1 : 1) * (m.W / 2 - 1.2) }, true); });
  me.body.setTranslation({ x: -m.L / 2 + 5, y: me.body.translation().y, z: 0 }, true); m.putBall(-m.L / 2 + 5.9, 0);
  for (let i = 0; i < 30; i++) { rest(); m.step(1 / 60); }
  let far = 0, near = 9, touches = 0, frames = 0, bent = 0, lost = false, was = null, wasTouches = m.ball.touches, turned = null, t0 = 0;
  for (const [seconds, stick] of moves) {
    for (let i = 0; i < seconds * 60; i++) {
      rest(); Object.assign(me.in, stick);
      m.step(1 / 60); m.events.length = 0; frames++;
      if (m.ball.owner !== me.id) { lost = true; break; }
      const d = Math.hypot(m.ball.x - me.x, m.ball.z - me.z), v = [m.ball.vx, m.ball.vz], pace = Math.hypot(...v), touched = m.ball.touches !== wasTouches;
      far = Math.max(far, d); near = Math.min(near, d); if (touched) touches++;
      // (how far the ball's way has turned in this step, when nothing touched it and it is not near a wall)
      if (was && !touched && pace > 1 && Math.hypot(...was) > 1 && Math.abs(m.ball.x) < m.L / 2 - 1 && Math.abs(m.ball.z) < m.W / 2 - 1) bent = Math.max(bent, Math.acos(Math.min(1, (v[0] * was[0] + v[1] * was[1]) / (pace * Math.hypot(...was)))));
      // (after the last change of the stick: how long until the ball is going the new way)
      if (stick.mx !== undefined && moves.length > 1 && stick === moves[moves.length - 1][1]) { t0 += 1 / 60; if (turned === null && pace > 1 && (v[0] * stick.mx + v[1] * stick.mz) / pace > 0.85) turned = t0; }
      was = v; wasTouches = m.ball.touches;
    }
    if (lost) break;
  }
  console.log(`${name.padEnd(34)} ${lost ? 'LOST IT' : 'kept it'}  ball ${near.toFixed(2)} to ${far.toFixed(2)} m from them  ${(touches / (frames / 60)).toFixed(1)} touches a second  turned untouched by at most ${(bent * 57.3).toFixed(1)}°${turned !== null && moves.length > 1 ? `  ball going the new way after ${turned.toFixed(2)} s` : ''}`);
}
const on = { mx: 1, mz: 0 }, across = { mx: 0, mz: 1 }, back = { mx: -1, mz: 0 };
carry('jog, straight', [[3, on]]);
carry('sprint, straight', [[2.4, { ...on, sprint: true }]]);
carry('jog, then a sharp turn', [[1.2, on], [1.5, across]]);
carry('sprint, then a sharp turn', [[1.2, { ...on, sprint: true }], [1.8, { ...across, sprint: true }]]);
carry('jog, then right round', [[1.2, on], [1.5, back]]);
carry('sprint, then right round', [[1.2, { ...on, sprint: true }], [2, { ...back, sprint: true }]]);
carry('sprint, then stop', [[1.2, { ...on, sprint: true }], [1.5, {}]]);
