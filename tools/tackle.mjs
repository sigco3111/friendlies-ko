// How often a tackle wins the ball, with nobody watching: a slide and a foot put in, tried from many places
// round someone who has the ball (standing, and running across), aimed straight ahead each time and not at
// the ball. It says how far off the line a tackle can be and still come away with it.
//   node tools/tackle.mjs
import { createMatch, physics } from '../src/match.js';

await physics();
const still = { mx: 0, mz: 0, sprint: false, pass: false, shoot: false, slide: false };
function attempt(kind, far, offDeg, run) {
  const m = createMatch({ sides: 1, seed: 5 }), [him, me] = m.players;
  // (past the kick-off, and its moment of grace)
  for (let i = 0; i < 200; i++) { Object.assign(me.in, still); Object.assign(him.in, still); m.step(1 / 60); }
  // he has the ball, in the middle; you are put `far` metres from it, and face a line that passes `offDeg` to one side of it
  const a = (offDeg * Math.PI) / 180;
  // (if he is to be running across, he is already running when you go in)
  for (let i = 0; i < 30; i++) { Object.assign(him.in, still, run ? { mz: 1 } : {}); m.step(1 / 60); }
  me.body.setTranslation({ x: m.ball.x + far, y: me.body.translation().y, z: m.ball.z }, true);
  me.yaw = -Math.PI / 2 + a;
  m.step(1 / 60);
  if (m.ball.owner !== him.id) return null;
  let won = false, floored = false;
  for (let i = 0; i < 150; i++) {
    Object.assign(him.in, still, run ? { mz: 1 } : {});
    // (the button, and after it you go for the ball, as anyone would)
    const bx = m.ball.x - me.x, bz = m.ball.z - me.z, bd = Math.hypot(bx, bz) || 1;
    Object.assign(me.in, still, i < 3 ? (kind === 'slide' ? { slide: true } : { shoot: true }) : { mx: bx / bd, mz: bz / bd, sprint: true });
    m.step(1 / 60);
    for (const e of m.events.splice(0)) { if (e.what === 'won' && e.by === me.id) won = true; if (e.what === 'floored' && e.who === him.id) floored = true; }
    if (m.ball.owner === me.id) return { won: true, kept: true, floored };
  }
  return { won, kept: false, floored };
}
for (const [kind, fars] of [['slide', [2, 3, 4]], ['foot in', [1.4, 1.9, 2.4]]]) {
  for (const run of [false, true]) {
    console.log(`\n${kind}, the one with the ball ${run ? 'running across' : 'standing'}:`);
    for (const far of fars) {
      const row = [];
      for (const off of [-45, -30, -15, 0, 15, 30, 45]) { const r = attempt(kind, far, off, run); row.push(`${String(off).padStart(4)}°:${r === null ? ' n/a ' : r.kept ? ' KEPT' : r.won ? ' won ' : r.floored ? ' man ' : ' miss'}`); }
      console.log(`  from ${far} m  ${row.join(' ')}`);
    }
  }
}
console.log('\nKEPT: came away with the ball. won: knocked it off him. man: took the man, not the ball. miss: neither.');
