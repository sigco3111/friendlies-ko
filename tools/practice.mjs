// Practice, with nobody watching: you and one team-mate, nobody against you. You give the team-mate the ball again
// and again, sometimes to feet and sometimes ahead of them, and shoot now and then. It says what the team-mate did with
// the ball: it should never shoot, and should give it back to you.
//   node tools/practice.mjs
import { createMatch, physics } from '../src/match.js';
import { createBot } from '../src/bots.js';

await physics();
const m = createMatch({ sides: 2, alone: true, minutes: Infinity, seed: 3 }), [me, mate] = m.players, bot = createBot(m, mate, { seed: 6, feeds: me });
const still = { mx: 0, mz: 0, sprint: false, pass: false, shoot: false, slide: false }, n = {}, mine = {}, back = [];
let held = 0, turn = 0, gave = -1;
for (let i = 0; i < 60 * 90; i++) {
  Object.assign(me.in, still);
  const dx = mate.x - me.x, dz = mate.z - me.z, d = Math.hypot(dx, dz) || 1;
  if (m.ball.owner === me.id && m.phase === 'play') {
    held = held > 150 ? 1 : held + 1;   // (and if nothing came of it, again)
    // (a little way with it, then: to feet, to feet, to feet, a shot at goal; and round again)
    const kind = ['pass', 'pass', 'pass', 'shoot'][turn % 4];
    if (held < 50) Object.assign(me.in, { mx: 0.7, mz: Math.sin(i / 40) * 0.7, sprint: turn % 2 === 1 });
    else if (held < 58) Object.assign(me.in, kind === 'shoot' ? { mx: 1, mz: 0, shoot: true } : { mx: dx / d, mz: dz / d, [kind]: true });
    else Object.assign(me.in, kind === 'shoot' ? { mx: 1, mz: 0 } : { mx: dx / d, mz: dz / d });
  } else {
    if (held) turn++; held = 0;
    // (a ball that is nobody's and near, you go to)
    const bx = m.ball.x - me.x, bz = m.ball.z - me.z, bd = Math.hypot(bx, bz) || 1;
    if (m.ball.owner < 0 && bd < 5) Object.assign(me.in, { mx: bx / bd, mz: bz / bd });
  }
  bot.think(1 / 60);
  m.step(1 / 60);
  for (const e of m.events.splice(0)) {
    if (e.by === mate.id) { n[e.what] = (n[e.what] ?? 0) + 1; if (e.what === 'pass') gave = i; } else if (e.by === me.id) mine[e.what] = (mine[e.what] ?? 0) + 1;
    if (e.what === 'taken' && e.by === me.id && gave >= 0) { back.push((i - gave) / 60); gave = -1; }
  }
}
console.log(`in 90 seconds you: ${Object.entries(mine).map(([k, v]) => `${k} ${v}`).join(', ')}`);
console.log(`your team-mate: ${Object.entries(n).map(([k, v]) => `${k} ${v}`).join(', ')}${n.shot ? '   SHOT, AND SHOULD NOT HAVE' : '   (no shots)'}`);
console.log(`${back.length} of their passes reached you, ${back.length ? (back.reduce((a, b) => a + b, 0) / back.length).toFixed(1) : '-'} s after they were played, on average; players on the pitch: ${m.players.length}; score ${m.score.join('-')}`);
