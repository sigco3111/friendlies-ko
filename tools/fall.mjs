// Someone knocked over, with nobody watching: a slide takes a man who has the ball, and this says how his loose
// parts behave as he falls and gets up. It is looking for a body that comes apart, shakes, bends a knee the wrong
// way, flies off or never settles.
//   node tools/fall.mjs [falls]
import { createMatch, physics, STAND, LOOSE } from '../src/match.js';

await physics();
const still = { mx: 0, mz: 0, sprint: false, pass: false, shoot: false, slide: false }, falls = Number(process.argv[2] ?? 12);
const worst = { apart: 0, speed: 0, high: 0, knee: [9, -9], down: 0, bad: 0, rose: 0, pop: 0 };
let fell = 0;
for (let n = 0; n < falls; n++) {
  const m = createMatch({ sides: 1, seed: 11 + n }), [him, me] = m.players;
  for (let i = 0; i < 200; i++) { Object.assign(me.in, still); Object.assign(him.in, still); m.step(1 / 60); }
  // (from behind him, or the side, so that it is the man the slide reaches)
  const a = (n / falls) * Math.PI * 2, far = 2.2;
  me.body.setTranslation({ x: him.x + Math.sin(a) * far, y: me.body.translation().y, z: him.z + Math.cos(a) * far }, true);
  me.yaw = a + Math.PI;
  m.step(1 / 60);
  let was = false, t = 0;
  for (let i = 0; i < 420; i++) {
    Object.assign(him.in, still); Object.assign(me.in, still, i < 3 ? { slide: true, mx: -Math.sin(a), mz: -Math.cos(a) } : {});
    m.step(1 / 60);
    if (him.rag) {
      if (!was) { was = true; fell++; }
      t += 1 / 60; worst.down = Math.max(worst.down, t);
      const bt = him.body.translation(), bq = him.body.rotation();
      him.rag.parts.forEach((part, k) => {
        const p = part.body.translation(), v = part.body.linvel();
        if (![p.x, p.y, p.z, v.x, v.y, v.z].every(Number.isFinite)) { worst.bad++; return; }
        worst.speed = Math.max(worst.speed, Math.hypot(v.x, v.y, v.z)); worst.high = Math.max(worst.high, p.y);
        // (how far each joint has come apart: where the part is, against where the body it hangs from says it should be)
        if (k < 5) { const q = bq, o = part.at, w = { x: 2 * (q.y * o.z - q.z * o.y), y: 2 * (q.z * o.x - q.x * o.z), z: 2 * (q.x * o.y - q.y * o.x) }; const r = { x: o.x + q.w * w.x + q.y * w.z - q.z * w.y, y: o.y + q.w * w.y + q.z * w.x - q.x * w.z, z: o.z + q.w * w.z + q.x * w.y - q.y * w.x }; worst.apart = Math.max(worst.apart, Math.hypot(bt.x + r.x - p.x, bt.y + r.y - p.y, bt.z + r.z - p.z)); }
      });
      // (the knees: how far the shin is turned from the thigh, about the line across them)
      for (const k of [5, 6]) { const a1 = him.rag.parts[k - 2].body.rotation(), b1 = him.rag.parts[k].body.rotation(), r = { x: a1.w * b1.x - a1.x * b1.w - a1.y * b1.z + a1.z * b1.y, w: a1.w * b1.w + a1.x * b1.x + a1.y * b1.y + a1.z * b1.z }, bend = 2 * Math.atan2(r.x, r.w); const g = bend > Math.PI ? bend - 2 * Math.PI : bend < -Math.PI ? bend + 2 * Math.PI : bend; worst.knee[0] = Math.min(worst.knee[0], g); worst.knee[1] = Math.max(worst.knee[1], g); }
    } else if (was) {
      if (him.state === 'up') worst.pop = Math.max(worst.pop, him.body.translation().y - STAND, Math.abs(him.body.linvel().y) / 10);
      if (him.state === 'play') { worst.rose++; break; }
    }
  }
}
console.log(`${fell} of ${falls} slides took the man; ${worst.rose} of those got up again`);
console.log(`joints came apart by at most ${(worst.apart * 100).toFixed(1)} cm; fastest part ${worst.speed.toFixed(1)} m/s; highest ${worst.high.toFixed(2)} m; longest down ${worst.down.toFixed(2)} s`);
console.log(`knees bent between ${worst.knee[0].toFixed(2)} and ${worst.knee[1].toFixed(2)} radians (allowed 0 to 2.3); bad numbers ${worst.bad}; most they jumped getting up ${worst.pop.toFixed(2)}`);
console.log(`${LOOSE.length} loose parts each`);
