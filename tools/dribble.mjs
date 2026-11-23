// Can someone with the ball get past a defender? With nobody watching: one runs at goal with the ball, in a way a
// person might (straight, at a sprint; or easing to a jog and cutting to one side as the defender closes; or
// cutting when the defender commits),
// and one defends, as the bot does or as a person might (closing and putting a foot in; closing and sliding).
// It says how often the one with the ball is past and still has it. Both ends matter: running straight into a
// defender ought to lose the ball, and a well-timed cut ought to keep it.
//   node tools/dribble.mjs [tries each]
import { createMatch, physics } from '../src/match.js';
import { createBot } from '../src/bots.js';

await physics();
const EASE = Number(process.argv[3] ?? 12);   // how far from the defender the one with the ball comes off the sprint (m)
const WHY = process.argv[4], why = [];   // (a fourth word, 'bot' 'foot' or 'slide': say what happened in each try against that defender, cutting)
const tries = Number(process.argv[2] ?? 40), still = { mx: 0, mz: 0, sprint: false, pass: false, shoot: false, slide: false };
function dice(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function attempt(run, defend, seed) {
  const m = createMatch({ sides: 1, seed }), [me, him] = m.players, roll = dice(seed * 7 + 3);
  for (let i = 0; i < 200; i++) { Object.assign(me.in, still); Object.assign(him.in, still); m.step(1 / 60); }
  // (he starts between you and his goal, a little to one side or the other)
  him.body.setTranslation({ x: me.x + 7 + roll() * 2, y: him.body.translation().y, z: (roll() - 0.5) * 3 }, true);
  him.yaw = -Math.PI / 2;
  const bot = defend === 'bot' ? createBot(m, him, { skill: 0.6, seed }) : null;
  const cutAt = 2.2 + roll() * 1.2, pokeAt = 1.3 + roll() * 0.4, slideAt = 2.2 + roll() * 1.2, react = 0.18 + roll() * 0.1;
  let cut = 0, side = 0, seen = -1, done = false; why.length = 0;
  for (let i = 0; i < 360; i++) {
    const dx = him.x - me.x, dz = him.z - me.z, d = Math.hypot(dx, dz), t = i / 60;
    // --- the one with the ball ---
    Object.assign(me.in, still, { mx: 1, sprint: true });
    const away = () => (Math.abs(dz) > 0.25 ? -Math.sign(dz) : roll() < 0.5 ? 1 : -1);
    // (as it is done: off the sprint as he nears, to have the ball close; then the cut; then away)
    if (run === 'cut' && !side && d < EASE) me.in.sprint = false;
    if (run === 'cut' && !side && d < cutAt && dx > 0) { side = away(); cut = 0.5; }
    if (run === 'wait') {
      // (jogs at him, and goes the other way once he has committed: after the time it takes a person to see it)
      if (!side) me.in.sprint = false;
      if (seen < 0 && (him.state === 'poke' || him.state === 'slide')) seen = t;
      if (!side && seen >= 0 && t - seen > react) { const lunge = him.dx * 0 + him.dz; side = Math.abs(lunge) > 0.15 ? -Math.sign(lunge) : away(); cut = 0.5; }
      if (!side && d < 1.5 && dx > 0) { side = away(); cut = 0.5; }   // (and cannot wait for ever)
    }
    if (cut > 0) { cut -= 1 / 60; me.in.mx = 0.5; me.in.mz = side * 0.87; me.in.sprint = cut < 0.3; }
    // --- the one defending ---
    if (bot) bot.think(1 / 60);
    else {
      const bx = m.ball.x + m.ball.vx * 0.15 - him.x, bz = m.ball.z + m.ball.vz * 0.15 - him.z, bd = Math.hypot(bx, bz) || 1;
      Object.assign(him.in, still, { mx: bx / bd, mz: bz / bd, sprint: true });
      if (!done && m.ball.owner === me.id) {
        if (defend === 'foot' && bd < pokeAt) { him.in.shoot = true; done = true; }
        if (defend === 'slide' && bd < slideAt) { him.in.slide = true; done = true; }
      }
      if (done && him.state === 'play' && m.ball.owner === me.id) done = false;   // (and tries again, when able)
    }
    m.step(1 / 60);
    for (const e of m.events.splice(0)) if (WHY && ['won', 'slipped', 'late', 'floored', 'taken'].includes(e.what)) why.push(`${e.what}${e.by === him.id ? ' by him' : e.by === me.id ? ' by you' : ''} at ${(i / 60).toFixed(2)}s (apart ${d.toFixed(1)} m${side ? ', cut made' : ''})`);
    if (m.ball.owner === him.id) return 'lost';
    if (me.state === 'down') return 'floored';
    if (m.ball.owner === me.id && me.x > him.x + 1.5) return 'past';
    if (m.phase !== 'play') return m.scored === 0 ? 'past' : 'lost';
  }
  return m.ball.owner === me.id ? 'held up' : 'lost';
}

if (WHY) { for (let k = 0; k < Math.min(tries, 14); k++) { const r = attempt('cut', WHY, 100 + k); console.log(`${r.padEnd(8)} ${why.join('; ')}`); } process.exit(0); }
console.log(`how often the one with the ball got past and kept it, of ${tries} tries each\n`);
console.log('                              ' + ['straight', 'cut early', 'cut late'].map((s) => s.padEnd(22)).join(''));
for (const defend of ['bot', 'foot', 'slide']) {
  const row = [];
  for (const run of ['straight', 'cut', 'wait']) {
    const n = {}; for (let s = 0; s < tries; s++) { const r = attempt(run, defend, 100 + s); n[r] = (n[r] ?? 0) + 1; }
    row.push(`${String(Math.round(100 * (n.past ?? 0) / tries)).padStart(3)}%  (lost ${n.lost ?? 0}, down ${n.floored ?? 0})`.padEnd(22));
  }
  console.log(`${({ bot: 'against the bot', foot: 'a person, foot in', slide: 'a person, sliding' })[defend].padEnd(30)}${row.join('')}`);
}
console.log('\nstraight: runs straight at goal. cut early: cuts to one side as the defender closes. cut late: jogs, and cuts once the defender commits.');
