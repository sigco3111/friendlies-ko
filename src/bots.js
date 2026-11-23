// Players nobody is at the controls of. Each looks at the match and says what its stick and buttons do, as a
// person would: they are given no powers a person has not got, and they are a little slow to react.
//
// They are simple on purpose: enough to pass to, to be tackled by and to score against, so that the game can be
// played alone. With the ball they run at goal, pass when they are closed down, and shoot when they are near.
// Without it, the nearest of a side goes to the ball and the rest keep their shape.
//
// Whoever is nearest someone with the ball defends as a person is taught to: gets between them and the goal, holds
// them up from a little way off, and puts a foot in only when they come within reach. What they see of the one
// with the ball is a moment old, so they can be wrong-footed.
import { JOG } from './match.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/**
 * `feeds`: a team-mate this one plays for and nothing else. With the ball it does not shoot or run at goal: it gives it to them.
 * `rowdy`: for the fun of it (the match behind the title): every so often it goes to ground at whoever of the other
 * side is near, ball or no ball, and takes them off their feet. Not all the time: each has a while to wait between.
 */
export function createBot(m, p, { skill = 0.6, seed = 1, feeds = null, rowdy = false } = {}) {
  let a = (seed * 2654435761) >>> 0;
  const roll = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const mem = { hold: null, wait: 0, slideWait: 5 + roll() * 6, rough: 3 + roll() * 16, wander: roll() * 6, seen: [], had: false };
  const late = Math.round((0.27 - 0.1 * skill) * 60);   // how old what they see of the one with the ball is (steps)
  const way = m.way(p.team), goalX = way * m.L / 2, ownX = -goalX;
  const mates = () => m.players.filter((q) => q.team === p.team && q !== p), foes = () => m.players.filter((q) => q.team !== p.team);
  const dist = (q, x, z) => Math.hypot(q.x - x, q.z - z);
  const nearest = (list, x, z) => list.reduce((best, q) => (!best || dist(q, x, z) < dist(best, x, z) ? q : best), null);
  const go = (i, x, z, sprint = false, stop = 0.4) => {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < stop) { i.mx = i.mz = 0; return d; }
    const s = Math.min(1, d / 1.2); i.mx = dx / d * s; i.mz = dz / d * s; i.sprint = sprint && d > 3;
    return d;
  };
  return {
    /** Fills in `p.in` for this moment. */
    think(dt) {
      const i = p.in, b = m.ball, o = m.owner();
      i.mx = i.mz = 0; i.sprint = false; i.pass = i.shoot = i.slide = false;
      mem.wait = Math.max(0, mem.wait - dt); mem.slideWait = Math.max(0, mem.slideWait - dt); mem.rough = Math.max(0, mem.rough - dt); mem.wander += dt;
      if (m.phase !== 'play' || p.state !== 'play') { mem.hold = null; mem.seen.length = 0; return; }
      if (rowdy && o !== p && mem.rough <= 0) {
        // (whoever of theirs is near and on their feet, and coming this way or standing: at where they will be)
        const foe = nearest(foes().filter((q) => q.state === 'play'), p.x, p.z), d = foe ? dist(foe, p.x, p.z) : 99;
        if (d > 1.5 && d < 3.3) {
          const tx = foe.x + foe.vx * 0.3 - p.x, tz = foe.z + foe.vz * 0.3 - p.z, l = Math.hypot(tx, tz) || 1;
          i.mx = tx / l; i.mz = tz / l; i.slide = true; mem.rough = 14 + roll() * 18; return;
        }
      }
      if (!o || o.team === p.team) mem.seen.length = 0;
      if (o !== p) mem.had = false;
      if (o === p) {
        // --- with the ball ---
        // (a button being held is held until its time is up, aimed where it was meant)
        if (mem.hold) {
          mem.hold.t -= dt; i.mx = mem.hold.mx; i.mz = mem.hold.mz;
          if (mem.hold.t > 0) i[mem.hold.key] = true; else mem.hold = null;
          return;
        }
        const foe = nearest(foes().filter((q) => q.state === 'play' || q.state === 'slide'), p.x, p.z), near = foe ? dist(foe, p.x, p.z) : 99;
        const toGoal = Math.hypot(goalX - p.x, p.z);
        const hold = (key, tx, tz, t) => { const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz) || 1; mem.hold = { key, t, mx: dx / d, mz: dz / d }; mem.wait = 0.5; };
        if (feeds) {
          // --- feeding: a moment to get it under control, and then it goes to whoever they are feeding, to their feet ---
          if (!mem.had) { mem.had = true; mem.wait = Math.max(mem.wait, 0.3 + roll() * 0.3); }
          const d = dist(feeds, p.x, p.z);
          if (mem.wait <= 0 && feeds.state === 'play' && d > 0.3) return hold('pass', feeds.x + feeds.vx * 0.35, feeds.z + feeds.vz * 0.35, 0.05 + roll() * 0.1);
          if (d > 2.5) { i.mx = (feeds.x - p.x) / d * 0.3; i.mz = (feeds.z - p.z) / d * 0.3; }   // (turned toward them, and coming a little their way: but never walking into them)
          return;
        }
        if (toGoal < 8 + 4 * skill + m.sides && Math.abs(p.z) < m.goal.half + 4 && mem.wait <= 0) return hold('shoot', goalX, (roll() - 0.5) * m.goal.half * 1.5, 0.1 + roll() * 0.28);
        // (asked for it, or closed down: it goes to whoever is free)
        const free = mates().filter((q) => q.state === 'play' && !foes().some((f) => dist(f, q.x, q.z) < 2.2));
        const asked = free.find((q) => q.calls > 0) ?? mates().find((q) => q.calls > 0 && q.state === 'play');
        // (aimed at where they will be: a pass aimed at where someone is goes there, and they may have gone)
        if (asked && mem.wait <= 0) return hold('pass', asked.x + asked.vx * 0.35, asked.z + asked.vz * 0.35, 0.06);
        if (near < 2.6 && free.length && mem.wait <= 0) { const q = free.reduce((best, q2) => ((q2.x - best.x) * way > 0 ? q2 : best), free[0]); return hold('pass', q.x + q.vx * 0.35, q.z + q.vz * 0.35, 0.05 + roll() * 0.1); }
        // otherwise at goal, round whoever is in the way
        let tx = goalX, tz = p.z * 0.55;
        if (foe && near < 4.5 && (foe.x - p.x) * way > -0.5) tz += (p.z >= foe.z ? 1 : -1) * (4.5 - near) * 1.6;
        go(i, tx, clamp(tz, -m.W / 2 + 1.2, m.W / 2 - 1.2), near > 3.5);
        return;
      }
      const mine = mates().concat(p), ballX = b.x + b.vx * 0.3, ballZ = b.z + b.vz * 0.3;
      const first = nearest(mine.filter((q) => q.state === 'play'), ballX, ballZ) === p;
      if (o && o.team === p.team) {
        // --- one of ours has it: get ahead of them, on the other side of the pitch, where a pass can reach ---
        const side = Math.abs(o.z) > 1.5 ? -Math.sign(o.z) : (p.slot % 2 ? 1 : -1);
        go(i, clamp(o.x + way * (5 + 2 * Math.sin(mem.wander * 0.7)), -m.L / 2 + 2, m.L / 2 - 3), clamp(side * m.W * 0.27, -m.W / 2 + 1.5, m.W / 2 - 1.5), true, 0.8);
      } else if (!o) {
        // --- nobody has it: the nearest of us goes for it, the rest stay between it and our goal ---
        if (b.to === p.id) {
          // (played to them, or ahead of them: to where they can first meet it, since it slows as it rolls)
          let mx = ballX, mz = ballZ;
          for (let t = 0.1; t < 2.4; t += 0.1) {
            const s = (1 - Math.exp(-0.45 * t)) / 0.45, x = b.x + b.vx * s, z = b.z + b.vz * s;
            if (Math.abs(x) > m.L / 2 - 0.8 || Math.abs(z) > m.W / 2 - 0.8) break;
            // (where they can first meet it: for a ball played ahead of them, that is ahead of them)
            mx = x; mz = z;
            if (Math.hypot(x - p.x, z - p.z) < 7.6 * t) break;
          }
          go(i, mx, mz, true, 0.1); i.sprint = true;
        } else if (first || (feeds && dist(feeds, b.x, b.z) > 4)) go(i, ballX, ballZ, true, 0.1);   // (and one who is feeding fetches whatever the one they feed is not near)
        else go(i, (b.x + ownX) / 2, b.z * 0.5, false, 0.8);
      } else if (first) {
        // --- they have it: get goal-side and hold them up; a foot in when they come within reach; to ground now and then ---
        mem.seen.push([o.x, o.z, o.vx, o.vz]); while (mem.seen.length > late + 1) mem.seen.shift();
        const [sx, sz, svx, svz] = mem.seen[0], toBall = Math.hypot(b.x - p.x, b.z - p.z);
        if ((sx - p.x) * way > 0.8) {
          // (they are past: after them)
          go(i, sx + svx * 0.3, sz + svz * 0.3, true, 0.2);
        } else {
          // (a place between them and our goal, a little way off them, nearer as they near the goal)
          const gx = ownX - sx, gz = -sz * 0.6, g = Math.hypot(gx, gz) || 1, off = clamp(g * 0.22, 1.1, 1.9);
          const d = go(i, sx + svx * 0.12 + gx / g * off, sz + svz * 0.12 + gz / g * off, true, 0.25);
          if (d < 2.2) i.sprint = false;
        }
        if (toBall < 1.5 && mem.wait <= 0) { i.mx = (b.x - p.x) / (toBall || 1); i.mz = (b.z - p.z) / (toBall || 1); i.shoot = true; mem.wait = 1.3 + (1 - skill) * 1.2 + roll() * 1.2; }
        // (to ground only when the ball has been knocked on ahead of them and is there to be had: nearer than they are,
        // and they at a sprint. Seldom.)
        else if (toBall > 1.8 && toBall < 3.2 && mem.slideWait <= 0 && Math.hypot(o.vx, o.vz) > JOG * 1.3 && toBall < Math.hypot(o.x - p.x, o.z - p.z) - 0.8) { i.mx = (b.x + b.vx * 0.2 - p.x) / toBall; i.mz = (b.z + b.vz * 0.2 - p.z) / toBall; i.slide = true; mem.slideWait = 12 + roll() * 14; }
      } else {
        // --- they have it and someone nearer has gone to them: get between the ball and our goal ---
        go(i, ownX + (o.x - ownX) * 0.45, o.z * 0.45, true, 0.8);
      }
    },
  };
}
