// A match, said over a wire. When several people play, one page (the host's) plays the match and the others are shown
// it: many times a second the host says how the match stands (`pack`), and each other page keeps a match of its own
// that it never plays, only sets to what it was told (`unpack`, `show`): somewhere between the last two tellings, a
// little behind the newest, so that it moves smoothly however unevenly the tellings come. Everything that draws and
// sounds the match reads that match, and does not know the difference.
//
// A telling is small numbers in a fixed order (about a hundred bytes a player), not names: it is said thirty times a
// second. Nothing here knows how it is sent.
const STATES = ['play', 'poke', 'slide', 'rest', 'down', 'up'], PHASES = ['kickoff', 'play', 'goal', 'over'];
const r3 = (v) => Math.round(v * 1000) / 1000, r2 = (v) => Math.round(v * 100) / 100;
const q4 = (q) => [r3(q.x), r3(q.y), r3(q.z), r3(q.w)];

/** How the match stands now, to be said: `tick` is how many sixtieths of a second the host has played. */
export function pack(m, tick) {
  const b = m.ball;
  return [
    tick, PHASES.indexOf(m.phase), r2(m.clock === Infinity ? -1 : m.clock), m.score[0], m.score[1], m.scored, r2(m.slow ?? 1),
    [r3(b.x), r3(b.y), r3(b.z), r2(b.vx), r2(b.vy), r2(b.vz), q4(b.q), b.owner, b.touches, r2(b.net ?? 0)],
    m.players.map((p) => [
      r3(p.x), r3(p.y), r3(p.z), r2(p.vx), r2(p.vz), r3(p.yaw), STATES.indexOf(p.state), r2(p.t), r2(p.went), r2(p.kick),
      p.charge ? [p.charge.kind === 'shoot' ? 1 : 0, r2(p.charge.t)] : 0, p.due ? r2(p.due.power ?? 0) : -1,
      p.foot ? [r3(p.foot.x), r3(p.foot.y), r3(p.foot.z)] : 0, p.side, (p.whiff ? 1 : 0) | (p.stagger > 0 ? 2 : 0) | (p.calls > 0 ? 4 : 0),
      Math.abs(p.q.w) > 0.9995 ? 0 : q4(p.q), p.loose ? p.loose.flatMap(q4) : 0,
    ]),
  ];
}

const mix = (a, b, k) => a + (b - a) * k;
const turn = (a, b, k) => { let d = b - a; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; return a + d * k; };
function slerp(out, a, b, k) {   // (near enough, for turns this close together: straight between them, and made whole again)
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = dot < 0 ? -1 : 1;
  let x = mix(a[0], b[0] * s, k), y = mix(a[1], b[1] * s, k), z = mix(a[2], b[2] * s, k), w = mix(a[3], b[3] * s, k);
  const l = Math.hypot(x, y, z, w) || 1; out.x = x / l; out.y = y / l; out.z = z / l; out.w = w / l; return out;
}
const UP = [0, 0, 0, 1];

/**
 * Sets a match to what was told: to `A`, or, with `B` and `k`, to somewhere between two tellings (`k` 0 at A, 1 at B).
 * Where something has jumped between the two (a kick-off puts everyone back), it is not slid across: it is where the
 * nearer telling has it.
 */
export function show(m, A, B = A, k = 0) {
  const J = k < 0.5 ? A : B;   // (what cannot be between two tellings is as the nearer says)
  m.phase = PHASES[J[1]]; m.clock = J[2] < 0 ? Infinity : mix(A[2], B[2], k); m.score[0] = J[3]; m.score[1] = J[4]; m.scored = J[5]; m.slow = J[6];
  const a = A[7], c = B[7], b = m.ball, far = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) > 6, kb = far ? (k < 0.5 ? 0 : 1) : k;
  b.x = mix(a[0], c[0], kb); b.y = mix(a[1], c[1], kb); b.z = mix(a[2], c[2], kb); b.vx = mix(a[3], c[3], kb); b.vy = mix(a[4], c[4], kb); b.vz = mix(a[5], c[5], kb);
  slerp(b.q, a[6], c[6], kb); b.owner = J[7][7]; b.touches = J[7][8]; b.net = mix(a[9], c[9], kb);
  for (let i = 0; i < m.players.length; i++) {
    const p = m.players[i], s = A[8][i], e = B[8][i], j = J[8][i]; if (!s || !e) continue;
    const jumped = Math.hypot(e[0] - s[0], e[2] - s[2]) > 4, kp = jumped ? (k < 0.5 ? 0 : 1) : k;
    p.x = mix(s[0], e[0], kp); p.y = mix(s[1], e[1], kp); p.z = mix(s[2], e[2], kp); p.vx = mix(s[3], e[3], kp); p.vz = mix(s[4], e[4], kp); p.yaw = turn(s[5], e[5], kp);
    p.state = STATES[j[6]]; p.t = j[6] === s[6] && j[6] === e[6] ? mix(s[7], e[7], kp) : j[7]; p.went = mix(s[8], e[8], kp); p.kick = s[9] > 0 && e[9] > 0 ? mix(s[9], e[9], kp) : j[9];
    p.charge = j[10] ? { kind: j[10][0] ? 'shoot' : 'pass', t: s[10] && e[10] ? mix(s[10][1], e[10][1], kp) : j[10][1] } : null;
    p.due = j[11] >= 0 ? { power: j[11], t: 0 } : null;
    p.foot = j[12] ? (s[12] && e[12] ? { x: mix(s[12][0], e[12][0], kp), y: mix(s[12][1], e[12][1], kp), z: mix(s[12][2], e[12][2], kp) } : { x: j[12][0], y: j[12][1], z: j[12][2] }) : null;
    p.side = j[13]; p.whiff = Boolean(j[14] & 1); p.stagger = j[14] & 2 ? 0.2 : 0; p.calls = j[14] & 4 ? 0.2 : 0;
    slerp(p.q, s[15] || UP, e[15] || UP, kp);
    if (j[16]) { const from = s[16] || j[16], to = e[16] || j[16]; p.loose ??= Array.from({ length: 7 }, () => ({ x: 0, y: 0, z: 0, w: 1 })); if (p.loose.length !== 7) p.loose = Array.from({ length: 7 }, () => ({ x: 0, y: 0, z: 0, w: 1 })); for (let n = 0; n < 7; n++) slerp(p.loose[n], from.slice(n * 4, n * 4 + 4), to.slice(n * 4, n * 4 + 4), kp); }
    else p.loose = null;
  }
}

/**
 * Keeps what a page has been told, and says where the match is to be shown now. `delay`: how far behind the newest
 * telling it is shown (s): enough that there is nearly always a later one to go toward.
 */
export function createShown({ delay = 0.1 } = {}) {
  const told = []; let lead = null, shownAt = -1;
  return {
    get delay() { return delay; }, set delay(v) { delay = v; },
    get newest() { return told.length ? told[told.length - 1][0] : -1; },
    /** How the match stood at the host's `tick`, heard at `now` (this page's own clock, s). Ones heard late or twice are let go. */
    hear(snap, now) {
      if (told.length && snap[0] <= told[told.length - 1][0]) { if (snap[0] < told[told.length - 1][0] - 600) { told.length = 0; lead = null; } else return; }   // (far behind the last: a new host has begun counting afresh)
      told.push(snap); if (told.length > 40) told.shift();
      // (how far this page's clock is ahead of the host's count: taken from the tellings that came quickest, and let
      // creep up slowly, so that one slow telling does not set everything back)
      const d = now - snap[0] / 60; lead = lead === null ? d : Math.min(d, lead + 0.002);
    },
    /** Sets `m` to how it is to be shown at `now`; gives the host's time shown (s), or -1 if nothing has been heard. */
    show(m, now) {
      if (!told.length) return -1;
      let t = now - lead - delay; const first = told[0][0] / 60, last = told[told.length - 1][0] / 60;
      t = Math.min(Math.max(t, first), last); if (t < shownAt && shownAt - t < 0.5) t = shownAt; shownAt = t;   // (never backward)
      let i = told.length - 1; while (i > 0 && told[i][0] / 60 > t) i--;
      const A = told[i], B = told[Math.min(i + 1, told.length - 1)], span = (B[0] - A[0]) / 60;
      show(m, A, B, span > 0 ? Math.min(1, Math.max(0, (t - A[0] / 60) / span)) : 0);
      return t;
    },
    forget() { told.length = 0; lead = null; shownAt = -1; },
  };
}

/** What someone at the controls asks, to be said to the host: small. And back again. */
export const packInput = (i) => [r2(i.mx), r2(i.mz), (i.sprint ? 1 : 0) | (i.pass ? 2 : 0) | (i.shoot ? 4 : 0) | (i.slide ? 8 : 0)];
export function takeInput(to, a) {
  if (!Array.isArray(a) || a.length < 3) return;
  let mx = Number(a[0]) || 0, mz = Number(a[1]) || 0; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }   // (nobody runs faster for saying so)
  to.mx = mx; to.mz = mz; to.sprint = Boolean(a[2] & 1); to.pass = Boolean(a[2] & 2); to.shoot = Boolean(a[2] & 4); to.slide = Boolean(a[2] & 8);
}
