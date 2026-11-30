// Passing, with nobody watching: you have the ball, a team-mate (a bot) is ahead and to one side. Aimed at them,
// a pass should go to their feet; aimed ahead of them, into the space ahead, for them to run onto. It says where
// the team-mate got the ball (how far up the pitch from where they stood) and how long it took. And a pass asked
// for at a sprint, with the ball knocked on ahead: how long after the button was let go it was struck.
//   node tools/pass.mjs
import { createMatch, physics } from '../src/match.js';
import { createBot } from '../src/bots.js';

await physics();
const still = { mx: 0, mz: 0, sprint: false, pass: false, shoot: false, slide: false };
function attempt(ahead, held, { across = 4, on = 3, sprint = false } = {}) {
  const m = createMatch({ sides: 2, alone: true, minutes: Infinity, seed: 9 }), [me, mate] = m.players, bot = createBot(m, mate, { seed: 6 });
  for (let i = 0; i < 200; i++) { Object.assign(me.in, still); Object.assign(mate.in, still); m.step(1 / 60); }
  mate.body.setTranslation({ x: me.x + on, y: mate.body.translation().y, z: me.z + across }, true);
  m.step(1 / 60);
  // (if it is to be asked for at a sprint: a run first, straight up the pitch, with the team-mate keeping pace)
  for (let i = 0; i < (sprint ? 50 : 0); i++) { Object.assign(me.in, still, { mx: 1, sprint: true }); Object.assign(mate.in, still, { mx: 1, sprint: true }); m.step(1 / 60); m.events.length = 0; }
  const from = mate.x;
  let got = null, struck = -1, let_go = -1, apart = 0;
  for (let i = 0; i < 300 && !got; i++) {
    // (aimed at where they are, or at a point so many metres up the pitch from them)
    const ax = mate.x + ahead - me.x, az = mate.z - me.z, a = Math.hypot(ax, az) || 1;
    bot.think(1 / 60);
    if (sprint && struck < 0) Object.assign(mate.in, still, { mx: 1, sprint: true });
    Object.assign(me.in, still, sprint ? { mx: 1, sprint: true } : {});
    if (i < held + 3) Object.assign(me.in, { mx: ax / a, mz: az / a, pass: i < held, sprint });   // (the stick still that way as the button is let go)
    if (i === held) { let_go = i; apart = Math.hypot(m.ball.x - me.x, m.ball.z - me.z); }
    m.step(1 / 60);
    for (const e of m.events.splice(0)) if (e.what === 'pass' && e.by === me.id) struck = i;
    if (process.argv[2] && sprint && ahead && struck >= 0 && i < struck + 50 && i % 4 === 0) console.log(`      ${i - struck}: ball ${m.ball.x.toFixed(1)},${m.ball.z.toFixed(1)} v ${m.ball.vx.toFixed(1)},${m.ball.vz.toFixed(1)} owner ${m.ball.owner} to ${m.ball.to} | you ${me.x.toFixed(1)},${me.z.toFixed(1)} cool ${me.cool.toFixed(2)} | mate ${mate.x.toFixed(1)},${mate.z.toFixed(1)} going ${mate.in.mx.toFixed(1)},${mate.in.mz.toFixed(1)}`);
    const o = m.owner();
    if (struck >= 0 && i > struck + 3 && o) got = { who: o.id, at: o.x - from, t: (i - struck) / 60 };
  }
  const wait = struck < 0 ? 'NEVER STRUCK' : `struck ${((struck - let_go) / 60).toFixed(2)} s after the button was let go (ball ${apart.toFixed(1)} m from you then)`;
  return `${!got ? 'nobody got it' : got.who !== mate.id ? 'came back to you' : `team-mate got it ${got.at.toFixed(1)} m on, after ${got.t.toFixed(1)} s`}; ${wait}`;
}
console.log('team-mate 3 m ahead and 4 m across, standing:');
console.log('  aimed at them, tapped              ' + attempt(0, 4));
console.log('  aimed 4 m ahead of them, tapped    ' + attempt(4, 4));
console.log('  aimed 4 m ahead of them, held      ' + attempt(4, 10));
console.log('  aimed 8 m ahead of them, held      ' + attempt(8, 10));
console.log('both at a sprint, the ball knocked on ahead of you:');
console.log('  aimed at them, tapped              ' + attempt(0, 4, { sprint: true }));
console.log('  aimed 5 m ahead of them, held      ' + attempt(5, 10, { sprint: true }));
