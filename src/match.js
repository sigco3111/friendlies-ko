// The match: who is where, where the ball is, and what happens when they pass, shoot and tackle.
//
// It knows nothing of how it is drawn or of who is at the controls. Each player is told what its sticks and
// buttons are doing (`p.in`), and `step` moves everything on. So the same match can be played from a pad, by a
// bot, or from another PC, and it can be run with no picture at all to check that its rules hold.
//
// Everything here is a real body. The ball is a ball: it rolls, bounces, and is knocked about by whatever runs
// into it. A player is a body that the ball and the other players cannot pass through. Nothing is decided by
// a rule where a collision can decide it: a slide takes the ball if it reaches the ball, and takes the man if it
// reaches the man, who then falls as a body falls. In a tackle the leading boot is a solid thing of its own, swung
// by the leg: the tackle is won when that boot touches the ball, and at no other time. Someone knocked over is
// a body with a head, two arms and two legs hung on it by joints, all of them loose, until they get up.
//
// Two things only are help: a player who has the ball takes it on with them touch by touch without being asked (so
// keeping it is not the game), and a pass aimed at a team-mate goes to their feet. (One aimed ahead of them goes where
// it was aimed, for them to run onto.)
//
// The pitch is walled and netted: the ball never goes out, so there are no throw-ins, corners or goal kicks.
// There are no fouls. x runs from goal to goal, z across, y up; team 0 attacks toward +x.
import RAPIER from '@dimforge/rapier3d-compat';

export const BALL = 0.38;                     // the ball's radius (m): a big one
export const BODY = { r: 0.36, half: 0.5 };   // a player's body: how thick, and half the straight part of it
export const FOOT = 0.22;                     // a boot, as a solid thing: its radius
export const STAND = BODY.r + BODY.half;      // how high the middle of a standing player is
export const JOG = 4.7, SPRINT = 8.5;         // how fast they go (m/s): a sprint is most of twice a jog
const REACH = 1.1;                            // how near the ball must be to be theirs to play (m, middle to middle)
const AHEAD = BODY.r + BALL + 0.14;           // how far ahead of them it is kept, once it is theirs
export const PASS_FULL = 0.28, SHOT_FULL = 0.5;   // how long a button is held for all its power (s)
// In a slide: how far ahead of their middle their hips are, how near and how far from the hips the leading boot
// can be, and how far to one side of them they mean the ball to pass (where that boot can hook it).
const HIP = 0.15, NEAR = 0.42, FAR = 0.78, PAST = 0.55;
// A tackle is helped when it is begun, and then it is a commitment: it is aimed at the ball if the ball is near where
// they meant (within `reach` m and `wide` radians, and `lead` s ahead of where it is going), and after that it bends
// toward the ball only a little (`bend` radians a second). So whoever has the ball can beat it by taking the ball
// somewhere else, and whoever misses is out of the game for a moment (`missed` s, slowed).
const SHIELD = { from: 2.8, full: 1.5, round: 0.95 };   // the kept ball is put round the far side of them from someone this near (m): fully so by `full`, by this much (radians)
const AUTO = 1.05;   // how near the ball must be brought to someone (m, middle to middle) for them to put a foot in unasked
const FEET = 0.3;    // how near where a team-mate will be a pass must be aimed, to be sent to their feet (radians)
const KICK = 1.3;    // how far from them a ball that is theirs can be, and still be struck when they ask (m): a foot's reach
const TOUCH = { grip: 1.15, t: [0.3, 0.5], cut: 0.15, loose: 1.2 };   // the kept ball's touches: how near it must be for a foot to reach it (m); how long a touch is meant to last at a jog and at a sprint (s); how much further off than a foot's reach it may get, knocked on, before it is lost (m)
const MOVE = { jog: 32, close: 46, sprint: 17, brake: 26 };   // how fast their pace can change (m/s each second): at a jog, at a jog with the ball, at a sprint, and slowing from a sprint
export const NET = { k: 115, c: 21.5, drag: 5, slope: 0.28 };   // the goals' nets, to the ball: how hard they push back for each metre it is into them (per s2) and for its speed into them (per s), how they slow it along them (per s), and how far their tops come down by the back (of the goal's height)
export const GOAL = { t: 3.2, hold: 0.5, ease: 0.4, slow: 0.2 };   // after a goal: how long before the kick-off (s); for how long of that the match goes slowly, how long it takes to pick up again, and how slowly
const POKE = { reach: 2.1, wide: 0.7, lead: 0.1, bend: 1.6, missed: 0.65 };
const SLIDE = { reach: 3.4, wide: 0.7, lead: 0.22, bend: 0.5, until: 0.4, round: 0.75 };   // (`round`: how far to either side the leading leg can be swung, radians)
const KNEE = [0, 2.3];                         // how far a loose knee bends, and which way (radians)
const SIZES = [[24, 14], [30, 18], [38, 22], [44, 26], [50, 30]];   // the pitch, by how many a side
// where each of a side stands at the kick-off: how far up their own half (0 their goal, 1 the middle), and how far across (-1 to 1)
const SHAPES = [
  [[0.55, 0]],
  [[0.68, -0.32], [0.3, 0.3]],
  [[0.72, 0], [0.38, -0.5], [0.3, 0.5]],
  [[0.75, -0.3], [0.72, 0.35], [0.32, -0.4], [0.28, 0.42]],
  [[0.78, -0.32], [0.74, 0.36], [0.52, 0], [0.3, -0.42], [0.26, 0.44]],
];

// The loose parts of someone knocked over. For each: where it joins them as they stand (x to their left, y up from
// the grass); where the middle of its solid part is from there (up), half that part's length (0: a ball) and its
// thickness; its weight; and how far it may loll from how it hangs before it is pushed back (radians; 0: freely).
// A head, the arms, the thighs, and then the shins, which hang from the thighs by a knee that bends one way.
export const LOOSE = [
  [0, 1.18, 0.3, 0, 0.29, 5, 0.55],
  [-0.33, 1.12, -0.15, 0.08, 0.09, 2.5, 1.9], [0.33, 1.12, -0.15, 0.08, 0.09, 2.5, 1.9],
  [-0.14, 0.68, -0.14, 0.06, 0.1, 5, 1.6], [0.14, 0.68, -0.14, 0.06, 0.1, 5, 1.6],
  [-0.14, 0.4, -0.17, 0.09, 0.1, 3.5, 0], [0.14, 0.4, -0.17, 0.09, 0.1, 3.5, 0],
];

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// (turns: one after another, one undone, and a line turned by one)
const qmul = (a, b) => ({ x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z });
const qinv = (q) => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
const qrot = (q, v) => { const t = qmul(qmul(q, { x: v.x, y: v.y, z: v.z, w: 0 }), qinv(q)); return { x: t.x, y: t.y, z: t.z }; };
const mix = (a, b, t) => a + (b - a) * t;
const turnTo = (from, to, most) => { let d = to - from; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; return from + clamp(d, -most, most); };
// (chance, the same every time for the same seed)
function dice(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

let ready = null;
/** The physics must be woken before a match is made: `await physics()`. */
export const physics = () => (ready ??= RAPIER.init());

/**
 * A match. `alone`: with no other side at all (for practice: the same pitch, goals and rules, and nobody against you);
 * `minutes` may be Infinity, for one that does not end.
 */
export function createMatch({ sides = 2, minutes = 3, seed = 7, alone = false } = {}) {
  sides = clamp(Math.round(sides), 1, 5);
  const [L, W] = SIZES[sides - 1], roll = dice(seed);
  const goal = { half: sides === 1 ? 2.0 : 2.4, high: 2.2, deep: 1.9 };
  const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
  world.timestep = 1 / 60;
  const MIN = RAPIER.CoefficientCombineRule.Min;

  // --- the ground, the walls and the goals: all solid ---
  const slab = (x, y, z, hx, hy, hz, bounce = 0.5) => world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRestitution(bounce).setFriction(0.8));
  slab(0, -0.5, 0, L / 2 + 6, 0.5, W / 2 + 6, 0.55);
  const HIGH = 14;
  slab(0, HIGH / 2, -W / 2 - 0.5, L / 2 + 3, HIGH / 2, 0.5); slab(0, HIGH / 2, W / 2 + 0.5, L / 2 + 3, HIGH / 2, 0.5);
  slab(0, HIGH + 0.5, 0, L / 2 + 6, 0.5, W / 2 + 6);
  for (const s of [-1, 1]) {
    // (The wall at each end is thick, but thin beside the goal and over it: a ball in the goal's net can push the net
    // out to the side and upward there, behind the wall.)
    const NEAR = 1.2, side = (W / 2 - goal.half - NEAR) / 2;
    for (const z of [-1, 1]) { slab(s * (L / 2 + 0.5), HIGH / 2, z * (goal.half + NEAR + side), 0.5, HIGH / 2, side); slab(s * (L / 2 + 0.15), HIGH / 2, z * (goal.half + NEAR / 2), 0.15, HIGH / 2, NEAR / 2); }
    slab(s * (L / 2 + 0.5), (HIGH + goal.high + 1) / 2, 0, 0.5, (HIGH - goal.high - 1) / 2, goal.half); slab(s * (L / 2 + 0.15), goal.high + 0.5, 0, 0.15, 0.5, goal.half);          // over the bar
    // (The net. To a player it is a wall, where it hangs. To the ball it is a net, which gives: see `net`, below. Far
    // behind it there is a wall for the ball too, which no ball should ever reach.)
    const NOT_BALL = 0xfffffffe;
    slab(s * (L / 2 + goal.deep + 0.25), goal.high / 2, 0, 0.25, goal.high / 2 + 0.3, goal.half + 0.5, 0.05).setCollisionGroups(NOT_BALL);
    for (const z of [-1, 1]) slab(s * (L / 2 + goal.deep / 2), goal.high / 2, z * (goal.half + 0.25), goal.deep / 2 + 0.3, goal.high / 2 + 0.3, 0.25, 0.05).setCollisionGroups(NOT_BALL);
    slab(s * (L / 2 + goal.deep / 2 + 0.5), goal.high + 0.25, 0, goal.deep / 2 + 0.5, 0.25, goal.half + 0.5, 0.05).setCollisionGroups(NOT_BALL);
    slab(s * (L / 2 + goal.deep + 1.2 + 0.25), goal.high / 2, 0, 0.25, goal.high / 2 + 1.5, goal.half + 1.5, 0.05);
    for (const z of [-1, 1]) slab(s * (L / 2 + 0.3 + (goal.deep + 1.2) / 2), goal.high / 2, z * (goal.half + 0.95 + 0.25), (goal.deep + 1.2) / 2, goal.high / 2 + 1.5, 0.25, 0.05);
    slab(s * (L / 2 + 0.3 + (goal.deep + 1.2) / 2), goal.high + 0.75 + 0.25, 0, (goal.deep + 1.2) / 2, 0.25, goal.half + 1.5, 0.05);
    // (the posts and the bar)
    for (const z of [-goal.half, goal.half]) world.createCollider(RAPIER.ColliderDesc.capsule(goal.high / 2, 0.08).setTranslation(s * L / 2, goal.high / 2, z).setRestitution(0.7));
  }

  // --- the ball ---
  const ballBody = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, BALL, 0).setLinearDamping(0.45).setAngularDamping(0.5).setCcdEnabled(true));
  const ballCol = world.createCollider(RAPIER.ColliderDesc.ball(BALL).setMass(1).setRestitution(0.62).setFriction(0.7), ballBody);
  // (A ball that is someone's does not touch bodies: not theirs, since it is kept at their feet and must be free to come
  // round them; and not anyone else's, since it is not taken off them by being walked into. It is taken by a boot.
  // And a ball just struck does not touch whoever struck it, for the moment it takes to leave them.)
  let through = -1;
  const letThrough = (who) => { if (who === through) return; through = who; ballCol.setCollisionGroups((0x0001 << 16) | (0xffff & ~who)); };   // (`who`: the bodies it does not touch, as their bits)
  const ball = { x: 0, y: BALL, z: 0, vx: 0, vy: 0, vz: 0, q: { x: 0, y: 0, z: 0, w: 1 }, owner: -1, to: -1, toT: 0, last: -1, held: 0, round: 0, side: 0, past: -1, since: 0, touches: 0, net: 0 };

  // --- the players ---
  const players = [];
  for (let team = 0; team < (alone ? 1 : 2); team++) for (let slot = 0; slot < sides; slot++) {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, STAND, 0).setLinearDamping(0.1).setAngularDamping(2.2).setCcdEnabled(true));
    body.lockRotations(true, true);
    // (the ball does not spring off them: it is pushed)
    const col = world.createCollider(RAPIER.ColliderDesc.capsule(BODY.half, BODY.r).setMass(60).setFriction(0).setRestitution(0).setRestitutionCombineRule(MIN), body);
    col.setCollisionGroups(((1 << (1 + players.length)) << 16) | 0xffff);
    players.push({
      id: players.length, team, slot, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, q: { x: 0, y: 0, z: 0, w: 1 }, body, col,
      rag: null,      // knocked over: their loose parts, as bodies
      loose: null,    // and how each of those parts lies (a turn each, in the order of LOOSE), for whoever draws them
      boot: null,     // the leading boot in a tackle, while it is out: a solid thing of its own
      foot: null,     // where that boot is ({ x, y, z }), for whoever draws the leg
      side: 1,        // which leg leads in a slide: 1 their left, -1 their right
      swing: null,    // where that leg was swung to, once it has been: [round, out]
      sweep: 0, out: 0,   // that leg, from the hips: how far round to their left it points (radians), and how far out the boot is
      // what it is doing: 'play'; 'poke' (a foot put in); 'slide'; 'rest' (on the grass after a slide); 'down' (knocked
      // over, and falling as a body falls); 'up' (getting to its feet)
      state: 'play', t: 0, dx: 0, dz: 0, hit: false, won: false,
      auto: 0,        // how long before they next go for a ball at their feet unasked
      cool: 0,        // how long before the ball can be theirs again
      stagger: 0,     // how long they are slowed, having had the ball taken off them
      charge: null,   // a pass or shot being wound up: { kind, t }
      due: null,      // one that has been let go and is about to be struck, once they have turned to it: what it will be
      kick: 0,        // how long since they kicked (for the leg's swing), counting down
      whiff: false,   // whether that kick met the ball
      calls: 0,       // how long they go on asking for the ball
      went: 0,        // how far they have run (their legs go by this)
      in: { mx: 0, mz: 0, sprint: false, pass: false, shoot: false, slide: false }, was: { pass: false, shoot: false, slide: false },
    });
  }
  const m = {
    L, W, goal, sides, alone, players, ball, world, score: [0, 0], clock: minutes * 60, phase: 'kickoff', t: 1.2, safe: 0, scorer: -1, scored: 0, events: [],
    /** Which way a team attacks: +1 or -1 along x. */
    way: (team) => (team === 0 ? 1 : -1),
    owner: () => (ball.owner < 0 ? null : players[ball.owner]),
  };
  const say = (what, more = {}) => m.events.push({ what, ...more });
  // A boot put out in a tackle. It is moved by the leg and by nothing else, and the ball (and in a slide, the other
  // side's men) cannot pass through it: so it strikes what it is swung at, at the speed it is swung.
  const bootOut = (p, x, y, z, men) => {
    if (!p.boot) {
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z));
      const col = world.createCollider(RAPIER.ColliderDesc.ball(FOOT).setFriction(0.5).setRestitution(0).setRestitutionCombineRule(MIN), body);
      let meets = 0x0001; if (men) for (const q of players) if (q.team !== p.team) meets |= 1 << (1 + q.id);
      col.setCollisionGroups((0x2000 << 16) | meets);
      p.boot = { body, col };
    } else p.boot.body.setNextKinematicTranslation({ x, y, z });
    p.foot = { x, y, z };
  };
  const bootIn = (p) => { if (p.boot) { world.removeRigidBody(p.boot.body); p.boot = null; } p.foot = null; };
  // Knocked over: their body becomes their trunk alone, and their head, arms and legs are hung on it by joints, each a
  // solid thing that falls, drags and lands as it will. (They meet the ground, the walls and the ball: not each
  // other, and not the other players, who meet the trunk.)
  function ragOut(p) {
    if (p.rag) return;
    const bt = p.body.translation(), bq = p.body.rotation(), bv = p.body.linvel(), bw = p.body.angvel();
    const turn = { x: 0, y: Math.sin(p.yaw / 2), z: 0, w: Math.cos(p.yaw / 2) }, lie = qmul(bq, turn);
    const parts = LOOSE.map(([x, y, mid, half, thick, mass]) => {
      const at = qrot(turn, { x, y: y - STAND, z: 0 }), off = qrot(bq, at);
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(bt.x + off.x, bt.y + off.y, bt.z + off.z).setRotation(lie)
        .setLinvel(bv.x + bw.y * off.z - bw.z * off.y, bv.y + bw.z * off.x - bw.x * off.z, bv.z + bw.x * off.y - bw.y * off.x).setAngvel(bw).setLinearDamping(0.15).setAngularDamping(1.2));
      const col = world.createCollider((half > 0 ? RAPIER.ColliderDesc.capsule(half, thick) : RAPIER.ColliderDesc.ball(thick)).setTranslation(0, mid, 0).setMass(mass).setFriction(0.8).setRestitution(0.15), body);
      col.setCollisionGroups((0x1000 << 16) | 0x8001);
      return { body, at };
    });
    const here = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 5; i++) world.createImpulseJoint(RAPIER.JointData.spherical(parts[i].at, here), p.body, parts[i].body, true);
    for (let i = 5; i < 7; i++) world.createImpulseJoint(RAPIER.JointData.revolute({ x: 0, y: LOOSE[i][1] - LOOSE[i - 2][1], z: 0 }, here, { x: 1, y: 0, z: 0 }), parts[i - 2].body, parts[i].body, true).setLimits(KNEE[0], KNEE[1]);
    p.col.setShape(new RAPIER.Capsule(0.1, 0.26)); p.col.setMass(32);
    p.rag = { parts, turn };
  }
  function ragIn(p) {
    if (!p.rag) return;
    for (const part of p.rag.parts) world.removeRigidBody(part.body);
    p.rag = null; p.loose = null;
    p.col.setShape(new RAPIER.Capsule(BODY.half, BODY.r)); p.col.setMass(60);
  }
  /** A head, an arm and a thigh are not quite free: past a point, each is turned back toward how it hangs. */
  function loll(p, dt) {
    const base = qmul(p.body.rotation(), p.rag.turn), bw = p.body.angvel();
    for (let i = 0; i < 5; i++) {
      const most = LOOSE[i][6]; if (!most) continue;
      const b = p.rag.parts[i].body, r = qmul(qinv(base), b.rotation()), n = Math.hypot(r.x, r.y, r.z), angle = 2 * Math.atan2(n, Math.abs(r.w));
      if (angle <= most || n < 1e-6) continue;
      // (as a change to how fast it turns, whatever it weighs: so that it cannot be overdone)
      const k = (r.w < 0 ? -1 : 1) / n, axis = qrot(base, { x: r.x * k, y: r.y * k, z: r.z * k }), w = b.angvel(), back = -Math.min(angle - most, 1) * 260 * dt, slow = 10 * dt;
      b.setAngvel({ x: w.x + axis.x * back - (w.x - bw.x) * slow, y: w.y + axis.y * back - (w.y - bw.y) * slow, z: w.z + axis.z * back - (w.z - bw.z) * slow }, true);
    }
  }
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const upright = { x: 0, y: 0, z: 0, w: 1 };

  /** Reads where the bodies are into the plain numbers the rest of the game uses. */
  function read() {
    const t = ballBody.translation(), v = ballBody.linvel(), r = ballBody.rotation();
    ball.x = t.x; ball.y = t.y; ball.z = t.z; ball.vx = v.x; ball.vy = v.y; ball.vz = v.z; ball.q = { x: r.x, y: r.y, z: r.z, w: r.w };
    for (const p of players) { const pt = p.body.translation(), pv = p.body.linvel(), pr = p.body.rotation(); p.x = pt.x; p.y = pt.y - STAND; p.z = pt.z; p.vx = pv.x; p.vy = pv.y; p.vz = pv.z; p.q = { x: pr.x, y: pr.y, z: pr.z, w: pr.w }; if (p.rag) p.loose = p.rag.parts.map((part) => { const r = part.body.rotation(); return { x: r.x, y: r.y, z: r.z, w: r.w }; }); }
  }
  function stand(p, x, z) {
    p.body.lockRotations(true, true); p.body.setRotation(upright, true); p.body.setTranslation({ x, y: STAND, z }, true); p.body.setLinvel({ x: 0, y: 0, z: 0 }, true); p.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    p.col.setFriction(0); bootIn(p); ragIn(p);
    p.state = 'play'; p.t = 0; p.cool = 0; p.stagger = 0; p.charge = null; p.due = null; p.kick = 0; p.calls = 0;
  }
  function kickOff(to) {
    for (const p of players) {
      const [up, across] = SHAPES[sides - 1][p.slot], way = m.way(p.team);
      stand(p, -way * (L / 2) * (1 - up), way * across * (W / 2));
      p.yaw = way > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    // (the side that kicks off has one of theirs behind the ball, at the middle)
    const taker = players.find((p) => p.team === to && p.slot === 0) ?? players[0];   // (with no other side, it is always yours)
    stand(taker, -m.way(taker.team) * 0.95, 0);
    ballBody.setTranslation({ x: 0, y: BALL, z: 0 }, true); ballBody.setLinvel({ x: 0, y: 0, z: 0 }, true); ballBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    Object.assign(ball, { owner: taker.id, to: -1, toT: 0, last: taker.id, held: 1, round: taker.yaw });
    m.phase = 'kickoff'; m.t = 1.2; m.safe = 1.6;
    read();
  }

  // --- the ball leaving a foot ---
  /** Which way a player means: where their stick points, or failing that the way they face. */
  const aim = (p) => { const s = Math.hypot(p.in.mx, p.in.mz); return s > 0.35 ? [p.in.mx / s, p.in.mz / s] : [Math.sin(p.yaw), Math.cos(p.yaw)]; };
  /** Which way a tackle goes: where they aimed, or at the ball if it is near enough to that (within `reach` m, and `wide` radians). */
  const tackle = (p, reach, wide, lead) => {
    const [ax, az] = aim(p), bx = ball.x + ball.vx * lead - p.x, bz = ball.z + ball.vz * lead - p.z, d = Math.hypot(bx, bz);
    if (d > reach || d < 0.2 || ball.y > 1.1) return [ax, az];
    return Math.acos(clamp((bx * ax + bz * az) / d, -1, 1)) < wide ? [bx / d, bz / d] : [ax, az];
  };
  /** Whether the ball is where this player's foot can meet it. */
  const canKick = (p) => flat(p, ball) < REACH + 0.15 && ball.y < 1.5 && Math.abs(p.y) < 0.4;
  /** Who a pass from this player would go to as they aim now: the team-mate nearest the line of it (or none). */
  m.passTo = (p, wide = 0.62) => {
    const [ax, az] = aim(p);
    let best = null, least = wide;   // (no wider than about 35 degrees off the line, for a pass to feet)
    for (const q of players) {
      if (q.team !== p.team || q === p || q.state === 'down' || q.state === 'up') continue;
      const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
      if (d < 1.6) continue;
      const off = Math.acos(clamp((dx * ax + dz * az) / d, -1, 1)), score = off + d * 0.006;
      if (score < least) { least = score; best = q; }
    }
    return best;
  };
  /** The ball is struck by this player, from where it is. (It does not touch them as it leaves: see `possession`.) */
  function strike(p, dx, dz, speed, loft, cool) {
    ballBody.setLinvel({ x: dx * speed, y: loft, z: dz * speed }, true);
    ballBody.setAngvel({ x: dz * speed / BALL * 0.6, y: 0, z: -dx * speed / BALL * 0.6 }, true);
    ball.owner = -1; ball.last = p.id; ball.to = -1; ball.toT = 0;
    p.cool = cool; p.charge = null;
  }
  // What a pass or a shot from this player would be, as they aim now: which way, how hard, how high, and who it is
  // for. It is settled when the button is let go, and struck a moment later: once they have turned to it and the ball
  // has come round to the side of them it is going (`p.due`). So a ball played the way they face goes at once, and one
  // played behind them takes them a moment, and nothing jumps.
  //
  // A pass aimed at a team-mate (within about 17 degrees of where they will be) goes to their feet, at a pace that gets
  // it there. Aimed anywhere else it goes where it was aimed, as hard as the button was held: and whoever of theirs is
  // nearest the line of it runs onto it. So a pass aimed ahead of someone is a pass into the space ahead of them.
  function passPlan(p, power) {
    const mate = m.passTo(p, 1.0);
    let [dx, dz] = aim(p), speed = mix(9, 21, power), toT = 2.4;
    if (mate) {
      // (from where the ball is, which may be a stride or two ahead of them)
      const from = flat(p, ball) < KICK ? ball : p, tx = mate.x + mate.vx * 0.35 - from.x, tz = mate.z + mate.vz * 0.35 - from.z, d = Math.hypot(tx, tz) || 1;
      if (Math.acos(clamp((tx * dx + tz * dz) / d, -1, 1)) < FEET) { dx = tx / d; dz = tz / d; speed = clamp(7.5 + d * 1.2, 9, 19) * (0.9 + 0.5 * power); toT = 1.6; }
    }
    return { what: 'pass', power, dx, dz, speed, loft: power > 0.8 ? 3.5 : 0.4, cool: 0.4, to: mate ? mate.id : -1, toT };
  }
  function shotPlan(p, power) {
    let [dx, dz] = aim(p);
    const way = m.way(p.team), gx = way * L / 2 - p.x;
    // (aimed anywhere near the goal, it is drawn toward the part of the goal it was aimed at)
    if (dx * way > 0.25 && gx * way > 0.5) {
      const at = clamp(p.z + dz / (dx * way) * Math.abs(gx), -goal.half + BALL + 0.15, goal.half - BALL - 0.15), tz = at - p.z, d = Math.hypot(gx, tz);
      dx = mix(dx, gx / d, 0.55); dz = mix(dz, tz / d, 0.55);
    }
    // (the harder it is hit, and the faster they were running, the less true it flies)
    const wild = (roll() - 0.5) * 2 * (0.03 + 0.09 * power * power + 0.04 * (Math.hypot(p.vx, p.vz) / SPRINT)), a = Math.atan2(dx, dz) + wild;
    return { what: 'shot', power, dx: Math.sin(a), dz: Math.cos(a), speed: mix(17, 28, power), loft: mix(1.5, 8.5, power * power), cool: 0.5, to: -1, toT: 0 };
  }
  function kick(p, k) {
    strike(p, k.dx, k.dz, k.speed, k.loft, k.cool);
    ball.to = k.to; ball.toT = k.toT;
    p.due = null; p.kick = 0.35; p.whiff = false;
    say(k.what, { by: p.id, power: k.power, to: k.to });
  }
  /**
   * Knocked over: from here they are a body and nothing else, until they get up. Taken `low`, at the legs, their legs
   * go from under them the way they were hit and they go over on their back; hit higher, they go head first that way.
   */
  function floor(q, dx, dz, hard, lift, low = false) {
    if (q.state === 'down') return;
    if (ball.owner === q.id) ball.owner = -1;
    q.state = 'down'; q.t = 1.15; q.charge = null; q.due = null; q.cool = 1.4; bootIn(q);
    q.body.lockRotations(false, true); q.col.setFriction(0.9);
    const part = low ? 0.5 : 1, over = low ? -(3.5 + roll() * 2) : 5 + roll() * 3;
    q.body.setLinvel({ x: dx * hard * part + (roll() - 0.5) * 1.5, y: lift, z: dz * hard * part + (roll() - 0.5) * 1.5 }, true);
    q.body.setAngvel({ x: dz * over, y: (roll() - 0.5) * 5, z: -dx * over }, true);
    ragOut(q);
    if (low) for (const i of [3, 4, 5, 6]) { const leg = q.rag.parts[i].body, v = leg.linvel(); leg.setLinvel({ x: v.x + dx * hard * 1.3, y: v.y + 1, z: v.z + dz * hard * 1.3 }, true); }
    say('floored', { who: q.id });
  }

  function control(p, dt) {
    p.cool = Math.max(0, p.cool - dt); p.stagger = Math.max(0, p.stagger - dt); p.kick = Math.max(0, p.kick - dt); p.calls = Math.max(0, p.calls - dt);
    const has = ball.owner === p.id, i = p.in, pressed = (k) => i[k] && !p.was[k], v = p.body.linvel();
    const drive = (vx, vz, k) => p.body.setLinvel({ x: v.x + (vx - v.x) * k, y: v.y, z: v.z + (vz - v.z) * k }, true);
    if (p.state === 'down') {
      // (a body: nothing is asked of it. It gets up once it has stopped, or after long enough)
      p.t -= dt;
      if (p.t <= 0 && (Math.hypot(v.x, v.y, v.z) < 2.2 || p.t < -1.2)) { p.state = 'up'; p.t = 0.4; ragIn(p); }
    } else if (p.state === 'up') {
      p.t -= dt;
      const r = p.body.rotation(), k = clamp(dt * 12, 0, 1), n = Math.hypot(r.x * (1 - k), r.y * (1 - k), r.z * (1 - k), mix(r.w, Math.sign(r.w) || 1, k)) || 1;
      p.body.setRotation({ x: r.x * (1 - k) / n, y: r.y * (1 - k) / n, z: r.z * (1 - k) / n, w: mix(r.w, Math.sign(r.w) || 1, k) / n }, true);
      p.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      const t = p.body.translation(); if (t.y < STAND) p.body.setTranslation({ x: t.x, y: Math.min(STAND, t.y + dt * 3), z: t.z }, true);
      drive(0, 0, clamp(dt * 8, 0, 1));
      if (p.t <= 0) { const at = p.body.translation(); stand(p, at.x, at.z); p.cool = 0.15; }
    } else if (p.state === 'slide') {
      p.yaw = turnTo(p.yaw, Math.atan2(p.dx, p.dz), dt * 22);   // (they turn into it: quickly, but not in no time)
      // They are helped a little: for the first of it they bend their way so as to pass the ball on the side of their
      // leading leg. That leg is real. Its boot is held out wide of the ball with the knee bent, and then swung in
      // across them at it, to hook it. What the boot meets, it meets (`boots`): nothing else wins the ball.
      const bx = ball.x + ball.vx * 0.1 - p.x, bz = ball.z + ball.vz * 0.1 - p.z, bd = Math.hypot(bx, bz), near = !p.won && ball.y < 1 && bd < 4 && (bx * p.dx + bz * p.dz) > 0;
      if (near && p.t > SLIDE.until && bd > 0.75) { const a = turnTo(Math.atan2(p.dx, p.dz), Math.atan2(bx, bz) - p.side * Math.asin(clamp(PAST / bd, 0, 0.7)), dt * SLIDE.bend); p.dx = Math.sin(a); p.dz = Math.cos(a); }
      const speed = (p.won ? 2.5 : 3.2) + (p.won ? 2 : 5.8) * clamp(p.t / 0.6, 0, 1);
      drive(p.dx * speed, p.dz * speed, 1);
      p.went += speed * dt;
      // (the ball, as seen from their hips: how far, and how far round to their left)
      const lx = p.dz, lz = -p.dx, hx = p.x + p.dx * HIP, hz = p.z + p.dz * HIP, rx = ball.x - hx, rz = ball.z - hz, rb = Math.hypot(rx, rz), tb = Math.atan2(rx * lx + rz * lz, rx * p.dx + rz * p.dz);
      // (the swing, like the slide, is a commitment: it goes to where the ball was when it was begun)
      let round = p.won ? p.sweep : 0, far = p.won ? p.out : FAR;
      if (p.swing) [round, far] = p.swing;
      else if (!p.won && ball.y < 0.95 && rb < 2.8 && Math.abs(tb) < 1.9) {
        if (rb > FAR + FOOT + BALL + 0.35 && p.t > 0.14) { round = clamp(tb + p.side * 0.6, -SLIDE.round, SLIDE.round); far = NEAR + 0.1; }   // (held out wide of it)
        else { round = clamp(tb - p.side * 0.3, -SLIDE.round, SLIDE.round); far = clamp(rb + 0.05, NEAR, FAR); p.swing = [round, far]; }      // (swung in at it)
      }
      p.sweep += clamp(round - p.sweep, -dt * 12, dt * 12); p.out += clamp(far - p.out, -dt * 5, dt * 5);
      const c = Math.cos(p.sweep) * p.out + speed * dt, w = Math.sin(p.sweep) * p.out;
      bootOut(p, hx + p.dx * c + lx * w, FOOT + 0.02, hz + p.dz * c + lz * w, true);
      // (up quickly with the ball won; a miss leaves them down a good while, and longest if it was the man they got)
      // (up at once with the ball won; a miss costs them a moment on the grass, and no more)
      if ((p.t -= dt) <= 0) { p.state = 'rest'; p.t = p.won ? 0.2 : p.hit ? 0.3 : 0.4; bootIn(p); }
    } else if (p.state === 'rest') {
      drive(0, 0, clamp(dt * 7, 0, 1));
      if ((p.t -= dt) <= 0) p.state = 'play';
    } else if (p.state === 'poke') {
      p.yaw = turnTo(p.yaw, Math.atan2(p.dx, p.dz), dt * 22);
      p.t -= dt;
      // (helped, as a slide is: until the foot is out they bend their way toward the ball)
      if (p.t > 0.17 && !p.won && ball.y < 1) { const bx = ball.x + ball.vx * 0.08 - p.x, bz = ball.z + ball.vz * 0.08 - p.z; if (Math.hypot(bx, bz) < 3 && bx * p.dx + bz * p.dz > 0) { const a = turnTo(Math.atan2(p.dx, p.dz), Math.atan2(bx, bz), dt * POKE.bend); p.dx = Math.sin(a); p.dz = Math.cos(a); } }
      drive(p.dx * 4.6, p.dz * 4.6, clamp(dt * 16, 0, 1));
      // (the boot goes out to the length of the leg and comes back. If it meets the ball on the way, the ball is theirs: `boots`)
      const k = p.t > 0.13 ? clamp((0.3 - p.t) / 0.13, 0, 1) : clamp(p.t / 0.13, 0, 1), far = 0.4 + 0.62 * k + 4.6 * dt;
      if (p.t > 0) bootOut(p, p.x + p.dx * far, FOOT + 0.04, p.z + p.dz * far, false);
      else { p.state = 'play'; p.stagger = Math.max(p.stagger, p.hit ? 0 : POKE.missed); bootIn(p); }
    } else {
      // on their feet: they go where the stick says
      const after = has && ball.y < 1.2 && flat(p, ball) > TOUCH.grip;   // (the ball is theirs, but knocked on out of their reach)
      const s = Math.min(1, Math.hypot(i.mx, i.mz)), top = (i.sprint || (after && Math.hypot(ball.vx, ball.vz) > JOG) ? SPRINT : JOG) * (has ? 0.93 : 1) * (p.charge || p.due ? 0.82 : 1) * (p.stagger > 0 ? 0.35 : 1);
      // They carry their pace: it changes only so fast (m/s each second). At a jog they stop and turn quickly, quickest
      // of all with the ball; at a sprint they are carried on, and a sharp turn is a wide one or a slowing down first.
      // (A ball that is theirs but has been knocked on out of their reach they run onto before anything else: it is
      // not going to come to them. The stick only bends their way to it, until they are up to it and can turn it.)
      let mx = i.mx, mz = i.mz;
      if (after) {
        const bx = ball.x + ball.vx * 0.25 - p.x, bz = ball.z + ball.vz * 0.25 - p.z, bd = Math.hypot(bx, bz) || 1, as = Math.max(s, 0.8);
        mx = mx * 0.3 + bx / bd * as * 0.7; mz = mz * 0.3 + bz / bd * as * 0.7;
        const n = Math.hypot(mx, mz) || 1; mx *= as / n; mz *= as / n;
      }
      const ex = mx * top - v.x, ez = mz * top - v.z, e = Math.hypot(ex, ez) || 1, going = Math.hypot(v.x, v.z);
      const push = (going > JOG * 1.15 ? (ex * v.x + ez * v.z < 0 ? MOVE.brake : MOVE.sprint) : has ? MOVE.close : MOVE.jog) * (p.stagger > 0 ? 0.6 : 1), part = Math.min(1, push * dt / e);
      p.body.setLinvel({ x: v.x + ex * part, y: v.y, z: v.z + ez * part }, true);
      p.went += going * dt * Math.sqrt(JOG / Math.max(going, JOG));   // (at a sprint their strides are longer, not only quicker)
      // (they face the way they are going, leaning toward the way they mean to go)
      if (!p.due) { const fx = v.x + mx * top * 0.6, fz = v.z + mz * top * 0.6; if (Math.hypot(fx, fz) > 0.9) p.yaw = turnTo(p.yaw, Math.atan2(fx, fz), dt * 11); }
      // (near someone who has the ball, and not running, they face the ball: holding them up)
      { const o = m.owner(); if (o && o.team !== p.team && going < JOG * 0.8 && flat(p, ball) < 3.5) p.yaw = turnTo(p.yaw, Math.atan2(ball.x - p.x, ball.z - p.z), dt * 20); }
      if (m.phase === 'play') {
        const o = m.owner(), theirs = o && o.team !== p.team;
        // A ball brought right to their feet they go for without being asked, as anyone would: the same foot in, with
        // the same miss. (So the ball is never lost to nothing: there is always a foot to see.)
        p.auto = Math.max(0, p.auto - dt);
        if (theirs && p.auto <= 0 && p.stagger <= 0 && !p.charge && m.safe <= 0 && ball.y < 1) {
          const bx = ball.x - p.x, bz = ball.z - p.z, bd = Math.hypot(bx, bz);
          if (bd < AUTO && bd > 0.2 && (bx * Math.sin(p.yaw) + bz * Math.cos(p.yaw)) / bd > 0.4) { const [ax, az] = tackle(p, POKE.reach, 3.2, POKE.lead); p.state = 'poke'; p.t = 0.3; p.dx = ax; p.dz = az; p.hit = p.won = false; p.auto = 1.1; }
        }
        // A pass or a shot is wound up for as long as its button is held, and struck when it is let go: if the ball is
        // then at their feet. (A ball that is nobody's can be struck as it comes.) Asked for with the ball an
        // opponent's, the same buttons are a foot put in, and going to ground.
        if (p.charge) {
          p.charge.t += dt;
          const key = p.charge.kind, full = key === 'shoot' ? SHOT_FULL : PASS_FULL;
          if (!i[key] || p.charge.t > full + 0.12) {
            const power = clamp(p.charge.t / full, 0, 1);
            p.charge = null;
            if (theirs || !(has || canKick(p))) { p.kick = 0.35; p.whiff = true; }   // (nothing there to strike: a swing at air)
            else p.due = { ...(key === 'pass' ? passPlan : shotPlan)(p, power), t: 0 };
          }
        } else if (p.due) {
          // (turning to what they mean to strike: it goes once the ball is round to that side of them, or after long enough)
          const k = p.due, to = Math.atan2(k.dx, k.dz);
          let off = Math.atan2(ball.x - p.x, ball.z - p.z) - to; off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2;
          k.t += dt; p.yaw = turnTo(p.yaw, to, dt * 14);
          if (!has) { if (!o && canKick(p)) kick(p, k); else { p.due = null; p.kick = 0.35; p.whiff = true; } }   // (a ball that is nobody's is struck as it comes)
          // (A ball that has got out of a foot's reach is not struck from there: they get up to it first, and strike it then.)
          else if (flat(p, ball) > TOUCH.grip) { if (flat(p, ball) < KICK) kick(p, k); else if (k.t > 0.9) { p.due = null; p.kick = 0.35; p.whiff = true; } }
          else if (Math.abs(off) < 0.5 || k.t > 0.5) kick(p, k);
        } else if (pressed('shoot') && theirs && p.stagger <= 0) { const [ax, az] = tackle(p, POKE.reach, POKE.wide, POKE.lead); p.state = 'poke'; p.t = 0.3; p.dx = ax; p.dz = az; p.hit = p.won = false; }
        else if (pressed('shoot') && (has || (!o && canKick(p)))) p.charge = { kind: 'shoot', t: 0 };
        else if (pressed('pass') && (has || (!o && canKick(p)))) p.charge = { kind: 'pass', t: 0 };
        else if (pressed('pass')) p.calls = 0.8;
        else if (pressed('shoot') && p.stagger <= 0) { const [ax, az] = tackle(p, POKE.reach, POKE.wide, POKE.lead); p.state = 'poke'; p.t = 0.3; p.dx = ax; p.dz = az; p.hit = p.won = false; }
        if (pressed('slide') && !has && p.stagger <= 0 && p.state === 'play') {
          // (which leg leads: the one on the side the ball is, or is going)
          const [ox, oz] = aim(p), [ax, az] = tackle(p, SLIDE.reach, SLIDE.wide, SLIDE.lead), left = (ball.x - p.x) * oz - (ball.z - p.z) * ox, going = ball.vx * oz - ball.vz * ox;
          p.side = Math.abs(left) > 0.3 ? Math.sign(left) : Math.abs(going) > 1.2 ? Math.sign(going) : p.id % 2 ? 1 : -1;
          p.state = 'slide'; p.t = 0.6; p.dx = ax; p.dz = az; p.hit = p.won = false; p.sweep = p.side * 0.9; p.out = NEAR; p.swing = null; p.charge = null; p.due = null;
          say('slide', { by: p.id });
        }
      }
    }
    p.was.pass = i.pass; p.was.shoot = i.shoot; p.was.slide = i.slide;
  }

  /** Whose the ball is, if anyone's, and how it is kept. */
  function possession(dt) {
    ball.toT = Math.max(0, ball.toT - dt); if (ball.toT <= 0) ball.to = -1;
    const able = (p) => p.state === 'play' && p.cool <= 0 && Math.abs(p.y) < 0.5;   // (not with a foot still out: the ball is gathered once it is back)
    let o = m.owner();
    // It stays theirs while it is within their reach and they are on their feet. Nobody takes it off them by
    // standing near: it has to be won, with a foot or a slide, or got in the way of until it is out of their reach.
    if (o && (!able(o) || flat(o, ball) > REACH + 0.45 + TOUCH.loose || ball.y > 1.6)) { if (able(o)) say('slipped', { by: o.id, far: flat(o, ball), high: ball.y }); ball.owner = -1; o = null; }
    if (!o && m.phase === 'play') {
      // (nobody's: it becomes whoever's reaches it first, and whoever it was sent to from a little further off)
      let near = null, least = 9;
      for (const p of players) { if (!able(p) || ball.y > 1.3) continue; const d = flat(p, ball) - (p.id === ball.to ? 0.45 : 0); if (d < least) { least = d; near = p; } }
      if (near && least < REACH) { say('taken', { by: near.id }); ball.owner = near.id; ball.last = near.id; ball.to = -1; ball.held = 0; ball.since = 1; ball.round = Math.atan2(ball.x - near.x, ball.z - near.z); o = near; }
    }
    // (nor, for a moment, whoever it has just been taken off: it is not shoved into them by the boot that took it)
    const bit = (id) => (id >= 0 && players[id].cool > 0 ? 1 << (1 + id) : 0);
    letThrough(o ? 0x07fe : bit(ball.last) | bit(ball.past));
    if (!o) return;
    // Kept: but it is moved only by their feet. They take it on in touches, each one a kick: when it is where a foot
    // can reach it, it is sent to where they mean to be, and until the next touch it rolls as a ball rolls, whatever
    // they do. At a jog the touches are small and often, and the ball stays by them. At a sprint each sends it a good
    // way ahead, and it cannot be turned until they have caught up with it.
    ball.held = Math.min(1, ball.held + dt / 0.4); ball.since += dt;
    // It is kept on the side of them away from whoever is closing on them, so that their body is in the way: the
    // nearer that one is, the further round. (Nothing is asked of whoever has the ball but to turn away.)
    let threat = null, near = SHIELD.from + 1.7;
    for (const q of players) { if (q.team === o.team || q.state === 'down' || q.state === 'up' || q.state === 'rest') continue; const d = flat(q, o); if (d < near) { near = d; threat = q; } }
    let round = 0;
    if (threat) {
      let at = Math.atan2(threat.x - o.x, threat.z - o.z) - o.yaw; at -= Math.round(at / (Math.PI * 2)) * Math.PI * 2;
      if (Math.abs(at) > 0.25 || !ball.side) ball.side = at >= 0 ? -1 : 1;
      round = ball.side * SHIELD.round * clamp((SHIELD.from - near) / (SHIELD.from - SHIELD.full), 0, 1) * clamp((2.7 - Math.abs(at)) / 0.6, 0, 1);
    } else ball.side = 0;
    // (with someone that near, their touches are short ones, whatever their pace: the long touch is for open grass)
    const pressed = threat ? clamp((SHIELD.from + 1.7 - near) / 2.2, 0, 1) : 0;
    const bx = ball.x - o.x, bz = ball.z - o.z, far = Math.hypot(bx, bz);
    if (far > TOUCH.grip || ball.y > 0.9) return;
    // (which way they mean to take it, and how fast: where they will be when the touch has run its course)
    const stick = Math.hypot(o.in.mx, o.in.mz), top = (o.in.sprint ? SPRINT : JOG) * 0.93 * (o.charge || o.due ? 0.82 : 1) * (o.stagger > 0 ? 0.35 : 1);
    const wx = stick > 0.15 ? o.in.mx * top : 0, wz = stick > 0.15 ? o.in.mz * top : 0, due = o.due ? Math.atan2(o.due.dx, o.due.dz) : null;
    const way = due ?? (stick > 0.15 ? Math.atan2(o.in.mx, o.in.mz) : o.yaw) + round, dx = Math.sin(way), dz = Math.cos(way);
    const fast = clamp((Math.hypot(wx, wz) - JOG) / (SPRINT * 0.93 - JOG), 0, 1), v = ballBody.linvel(), pace = Math.hypot(v.x, v.z), slip = Math.hypot(v.x - o.vx, v.z - o.vz);
    // (where a touch that takes `T` seconds would send it: to in front of where they will be by then)
    // (they cannot change their pace in no time, so it is where they can be by then, not where they would like to be)
    const going = Math.hypot(o.vx, o.vz), ex = wx - o.vx, ez = wz - o.vz, e = Math.hypot(ex, ez) || 1, can = going > JOG * 1.15 ? (ex * o.vx + ez * o.vz < 0 ? MOVE.brake : MOVE.sprint) : MOVE.close;
    const aimed = (T) => { const k = Math.min(1, can * T / e) * 0.5, tx = o.x + (o.vx + ex * k) * T + dx * AHEAD, tz = o.z + (o.vz + ez * k) * T + dz * AHEAD; return [tx - ball.x, tz - ball.z, Math.hypot(tx - ball.x, tz - ball.z)]; };
    let T = TOUCH.t[0] + (TOUCH.t[1] - TOUCH.t[0]) * fast * (1 - 0.85 * pressed), [ox, oz, d] = aimed(T);
    // A touch is taken when the ball has come back to their feet; or at once (a cut: a short, sharp one) when they mean to
    // go another way than it is going, to stop, or to bring it in front of them or to the side they are about to strike it from.
    const ahead = bx * dx + bz * dz, off = pace > 1.2 && d > 0.2 ? Math.acos(clamp((v.x * ox + v.z * oz) / (pace * d), -1, 1)) : 0;
    const back = ahead <= AHEAD + 0.06, cut = off > 0.4 || (stick <= 0.15 && slip > 1.2) || (far > 0.5 && ahead < far * 0.7) || (due !== null && d > 0.25);
    if (cut) { T = TOUCH.cut; [ox, oz, d] = aimed(T); }
    if (ball.since < (cut ? 0.05 : ahead < 0.55 ? 0.1 : T * 0.5) || !(back || cut) || (d < 0.07 && slip < 0.5)) return;
    // (hard enough to be there when they are: it loses 0.45 of its pace a second as it rolls)
    const send = Math.min(15, d * 0.45 / (1 - Math.exp(-0.45 * T))), nx = ox / (d || 1) * send, nz = oz / (d || 1) * send;
    ballBody.setLinvel({ x: nx, y: Math.min(v.y, 0.6), z: nz }, true);
    ballBody.setAngvel({ x: nz / BALL, y: 0, z: -nx / BALL }, true);
    ball.since = 0; ball.touches++;
  }

  /**
   * What each boot that is out has met. One that touches the ball has won it. And whoever of the other side a
   * slider's boot reaches goes over it, legs first, whether the ball was got or not: there are no fouls. (Taking the
   * man does not give them the ball: it is left where it is, for whoever gets to it.)
   */
  function boots() {
    for (const p of players) {
      if (!p.boot) continue;
      const t = p.boot.body.translation(), slide = p.state === 'slide';
      p.foot = { x: t.x, y: t.y, z: t.z };
      if (!p.won && Math.hypot(ball.x - t.x, ball.y - t.y, ball.z - t.z) <= FOOT + BALL + 0.03 && !(m.safe > 0 && ball.owner >= 0)) {
        const o = m.owner();
        if (o && o !== p) { o.cool = Math.max(o.cool, slide ? 0.9 : 0.8); o.stagger = Math.max(o.stagger, slide ? 0.5 : 0.45); say('won', { by: p.id, off: o.id }); }
        ball.owner = -1; ball.last = p.id; ball.past = o && o !== p ? o.id : -1; ball.to = p.id; ball.toT = slide ? 1.6 : 1.2; p.hit = p.won = true; p.cool = 0;
        // (it goes the way the boot sent it: but no faster than can be got up and gathered, and on ahead of them at least a little)
        const v = ballBody.linvel(), most = slide ? 6.5 : 4.2, least = slide ? 3.5 : 2.4, sp = Math.hypot(v.x, v.z), k = sp > most ? most / sp : 1;
        let vx = v.x * k, vz = v.z * k;
        const on = vx * p.dx + vz * p.dz; if (on < least) { vx += p.dx * (least - on); vz += p.dz * (least - on); }
        ballBody.setLinvel({ x: vx, y: clamp(v.y, 0, 1.5), z: vz }, true);
        if (slide) p.t = Math.min(p.t, 0.22);
        else p.boot.col.setCollisionGroups(0x2000 << 16);   // (a foot that has won it does not go on to kick it away)
      } else if (p.won && slide) {
        // (a slider's boot goes on carrying the ball it has won: but no faster than it can be gathered)
        const v = ballBody.linvel(), sp = Math.hypot(v.x, v.z); if (sp > 6.5) ballBody.setLinvel({ x: v.x * 6.5 / sp, y: Math.min(v.y, 1.5), z: v.z * 6.5 / sp }, true);
      }
      if (slide) for (const q of players) {
        if (q.team === p.team || q.state === 'down' || q.state === 'up') continue;
        if (m.safe > 0 && ball.owner === q.id) continue;   // (whoever kicks off is left alone for a moment)
        // (the boot, or the slider themself coming in behind it: either takes him off his feet)
        if ((Math.hypot(q.x - t.x, q.z - t.z) > FOOT + BODY.r + 0.04 && Math.hypot(q.x - p.x, q.z - p.z) > BODY.r * 2 + 0.1) || Math.abs(q.y - p.y) > 0.8) continue;
        if (!p.won) say('late', { by: p.id, on: q.id });   // (the man before the ball)
        floor(q, p.dx, p.dz, 4.5, 4.2, true); p.hit = true; p.t = Math.min(p.t, 0.3);
      }
    }
  }

  /** A ball hit hard into someone knocks them over. */
  function struck(was) {
    // (how it was going before it met them: by now it has bounced)
    const speed = Math.hypot(was.x, was.y, was.z);
    if (speed < 21) return;   // (a hard one: more than a shot barely wound up)
    for (const p of players) {
      if (p.state === 'down' || p.state === 'up' || p.id === ball.owner || (p.id === ball.last && p.cool > 0)) continue;
      const dx = p.x - ball.x, dz = p.z - ball.z, d = Math.hypot(dx, dz);
      if (d > BODY.r + BALL + 0.18 || ball.y > p.y + STAND * 2 + BALL || (was.x * dx + was.z * dz) / (d || 1) < 13) continue;
      if (p.id === ball.to) continue;   // (it was passed to them: they take it)
      floor(p, was.x / speed, was.z / speed, 3.2, 3.5);
      say('hit', { who: p.id });
    }
  }

  /** A ball sitting on someone's head (or on two heads at once, where it would stay) comes off it. */
  function headed() {
    if (ball.y < STAND + BODY.half || ball.y > STAND * 2 + BALL + 0.3 || Math.hypot(ball.vx, ball.vy, ball.vz) > 4.5) return;
    let under = null, least = BODY.r + BALL * 0.9;
    for (const p of players) { const d = flat(p, ball); if (d < least && p.state !== 'down') { least = d; under = p; } }
    if (!under) return;
    // (off them the way it leans; but by a wall, where that would only hold it there, back toward the middle of the pitch)
    const walled = Math.abs(ball.x) > L / 2 - 1.2 || Math.abs(ball.z) > W / 2 - 1.2;
    const a = walled ? Math.atan2(-ball.x, -ball.z) : least > 0.05 ? Math.atan2(ball.x - under.x, ball.z - under.z) : under.yaw;
    ballBody.applyImpulse({ x: Math.sin(a) * 2.6 + Math.sin(under.yaw) * 1.2, y: 2.2, z: Math.cos(a) * 2.6 + Math.cos(under.yaw) * 1.2 }, true);
    ball.last = under.id;
  }

  // The nets give. A ball that goes into one is slowed by it and held, as a net holds a ball: it sinks in as far as it
  // was going fast (a hard shot about two thirds of a metre), is brought to rest there, and is let back slowly, to
  // drop. A net only ever pushes a ball back toward the goal: it never draws one on. `ball.net`: how far into a net
  // the ball is now (m), for whoever draws the nets; 'net' is said as it goes in, with how fast.
  function net(dt) {
    const s = Math.sign(ball.x), d = Math.abs(ball.x) - L / 2; let deepest = 0;
    if (d > 0.3 && Math.abs(ball.z) < goal.half + 1.4 && ball.y < goal.high + 1.2) {
      const v = ballBody.linvel(); let vx = v.x, vy = v.y, vz = v.z;
      const give = (pen, nx, ny, nz) => {
        if (pen <= 0) return; deepest = Math.max(deepest, pen);
        const a = Math.min(0, -(NET.k * pen + NET.c * (vx * nx + vy * ny + vz * nz))) * dt; vx += nx * a; vy += ny * a; vz += nz * a;
      };
      const tilt = NET.slope * goal.high / goal.deep, len = Math.hypot(1, tilt);   // (its top comes down toward the back)
      give(d + BALL - goal.deep, s, 0, 0);
      give(Math.abs(ball.z) + BALL - goal.half, 0, 0, Math.sign(ball.z));
      give((ball.y - goal.high + tilt * d) / len + BALL, s * tilt / len, 1 / len, 0);
      if (deepest > 0) { const k = Math.max(0, 1 - NET.drag * dt); ballBody.setLinvel({ x: vx * k, y: vy * k, z: vz * k }, true); }
    }
    if (deepest > 0.02 && !ball.net) say('net', { speed: Math.hypot(ball.vx, ball.vy, ball.vz), x: ball.x });
    ball.net = deepest > 0.02 ? deepest : 0;
  }

  function scored(end) {
    const team = end > 0 ? 0 : 1;
    m.score[team]++; m.phase = 'goal'; m.t = GOAL.t; m.scorer = ball.last; m.scored = team; ball.owner = -1;
    ballBody.setLinearDamping(0.9);
    say('goal', { team, by: ball.last });
  }

  /** Moves the match on by a sixtieth of a second. What happened is added to `m.events`, for whoever draws it to take. */
  m.step = (dt = 1 / 60) => {
    if (m.phase === 'over') return;
    if (m.phase === 'kickoff') { if ((m.t -= dt) <= 0) m.phase = 'play'; }
    else if (m.phase === 'goal') { if ((m.t -= dt) <= 0) { ballBody.setLinearDamping(0.45); kickOff(1 - m.scored); return; } }
    else if ((m.clock -= dt) <= 0) { m.clock = 0; m.phase = 'over'; say('over'); return; }
    // (A goal is seen slowly: for half a second after it the match goes at a fifth of its pace, and then picks up
    // again. It is the match that slows, not the picture of it: so it is the same for everyone who is playing.)
    m.slow = 1;
    if (m.phase === 'goal') { const e = GOAL.t - m.t; m.slow = e < GOAL.hold ? GOAL.slow : e < GOAL.hold + GOAL.ease ? GOAL.slow + (1 - GOAL.slow) * (e - GOAL.hold) / GOAL.ease : 1; dt *= m.slow; }
    if (m.phase === 'kickoff') { for (const p of players) { p.was.pass = p.in.pass; p.was.shoot = p.in.shoot; p.was.slide = p.in.slide; } return; }
    if (m.phase === 'play') m.safe = Math.max(0, m.safe - dt);
    for (const p of players) { control(p, dt); if (p.rag) loll(p, dt); }
    possession(dt);
    net(dt);
    const was = ballBody.linvel();
    world.timestep = dt;
    world.step();
    read();
    boots();
    struck(was);
    headed();
    if (m.phase === 'play' && Math.abs(ball.x) > L / 2 + BALL * 0.6 && Math.abs(ball.z) < goal.half && ball.y < goal.high) scored(Math.sign(ball.x));
  };
  /** Puts the ball down somewhere, still (for trying things out). */
  m.putBall = (x, z) => { ballBody.setTranslation({ x, y: BALL, z }, true); ballBody.setLinvel({ x: 0, y: 0, z: 0 }, true); ballBody.setAngvel({ x: 0, y: 0, z: 0 }, true); ball.owner = -1; read(); };
  /** Puts the ball anywhere, going any way (for trying things out). */
  m.throwBall = (at, v) => { ballBody.setTranslation(at, true); ballBody.setLinvel(v, true); ballBody.setAngvel({ x: 0, y: 0, z: 0 }, true); ball.owner = -1; read(); };
  /** Takes a match up where another page left it (the page that was playing it has gone): its score and its clock, from a kick-off. */
  m.resume = ({ score, clock, to = 0 }) => { for (const p of players) { p.loose = null; p.foot = null; p.charge = null; p.due = null; p.kick = 0; p.q = { x: 0, y: 0, z: 0, w: 1 }; } m.score = [score[0], score[1]]; m.clock = clock; m.slow = 1; ball.net = 0; m.events.length = 0; ballBody.setLinearDamping(0.45); kickOff(to); };
  m.restart = () => { m.score = [0, 0]; m.clock = minutes * 60; m.events.length = 0; ballBody.setLinearDamping(0.45); kickOff(0); };
  kickOff(0);
  return m;
}
