// Slides, with nobody watching: how long a slider is out of the game (from the button to being on their feet and
// able to play again) when they miss everything, when they win the ball, and when they take the man; and whether
// whoever a slide's boot reaches always goes over (he should: nobody is only shoved).
//   node tools/slides.mjs
import { createMatch, physics } from '../src/match.js';

await physics();
const still = { mx: 0, mz: 0, sprint: false, pass: false, shoot: false, slide: false };
function slide(far, offDeg, run, from = 1) {
  const m = createMatch({ sides: 1, seed: 5 }), [him, me] = m.players;
  for (let i = 0; i < 200; i++) { Object.assign(me.in, still); Object.assign(him.in, still); m.step(1 / 60); }
  for (let i = 0; i < 30; i++) { Object.assign(him.in, still, run ? { mz: 1 } : {}); m.step(1 / 60); }
  // (from in front of him, where the ball is; or from behind him, where he is)
  me.body.setTranslation({ x: (from > 0 ? m.ball.x : him.x) + from * far, y: me.body.translation().y, z: from > 0 ? m.ball.z : him.z }, true);
  me.yaw = (from > 0 ? -Math.PI / 2 : Math.PI / 2) + (offDeg * Math.PI) / 180;
  m.step(1 / 60);
  const seen = { won: false, late: false, floored: false, shoved: 0 }, x0 = him.x, z0 = him.z;
  let back = null;
  for (let i = 0; i < 240; i++) {
    Object.assign(him.in, still, run ? { mz: 1 } : {}); Object.assign(me.in, still, i < 3 ? { slide: true } : {});
    const was = { x: him.x, z: him.z, state: him.state };
    m.step(1 / 60);
    for (const e of m.events.splice(0)) { if (e.what === 'won' && e.by === me.id) seen.won = true; if (e.what === 'late') seen.late = true; if (e.what === 'floored' && e.who === him.id) seen.floored = true; }
    // (shoved: moved by the slider's boot while still on his feet and not meaning to move)
    if (!run && him.state === 'play' && me.boot && Math.hypot(him.x - was.x, him.z - was.z) > 0.02) seen.shoved++;
    if (back === null && i > 5 && me.state === 'play') back = (i + 1) / 60;
  }
  return { ...seen, back };
}
const far = slide(9, 0, false), t = (r) => (r.back === null ? 'never' : r.back.toFixed(2) + ' s');
console.log(`a slide that meets nothing: on their feet again after ${t(far)}`);
const all = [];
for (const from of [1, -1]) for (const run of [false, true]) for (const d of [1.6, 2.2, 3]) for (const off of [-30, -15, 0, 15, 30]) all.push(slide(d, off, run, from));
const won = all.filter((r) => r.won && !r.floored), man = all.filter((r) => r.floored), miss = all.filter((r) => !r.won && !r.floored);
const mean = (list) => (list.length ? (list.reduce((s, r) => s + (r.back ?? 9), 0) / list.length).toFixed(2) + ' s' : '-');
console.log(`of ${all.length} slides at someone with the ball (from in front and from behind): ${won.length} won the ball cleanly (up after ${mean(won)}), ${man.length} took the man (up after ${mean(man)}), ${miss.length} missed (up after ${mean(miss)})`);
console.log(`reached the man before the ball in ${all.filter((r) => r.late).length}; of those he went over in ${all.filter((r) => r.late && r.floored).length}`);
console.log(`shoved while on his feet (moved by the boot without going over), for more than a tenth of a second: ${all.filter((r) => r.shoved > 6).length} slides`);
