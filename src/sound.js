// What is heard of the match: the ball being kicked, bouncing, hitting the wall, the cage, the posts and the net;
// feet, slides, tackles and falls; a samba whistle for the kick-off and for goals; people cheering; the street the
// court stands in; and music.
//
// Nothing here decides anything: it listens to what the match says happened (its events) and watches the ball, and
// plays recordings (`public/sound/*.ogg`). A browser lets nothing be heard until a key or a button has been pressed,
// so it is all begun at the first press. Each sound is played a little higher or lower each time, so that no two
// kicks are quite the same; and from a little to the left or the right, as it is on the screen. (One sound is made
// here and not recorded: the rush of a net taking the ball.)
//
// How loud it is, whether there is music during a match (M) and which piece (N) are settings (settings.js); comma
// turns all sound off and on.
import { BALL, JOG } from './match.js';
import { SET, save } from './settings.js';
import { want, got } from './sounds.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ONE = ['kick', 'thump', 'board', 'net', 'post1', 'post2', 'post3', 'bounce1', 'bounce2', 'bounce3', 'bounce4', 'scrape', 'whoosh1', 'whoosh2', 'fall1', 'fall2', 'hit1', 'hit2', 'whistle1', 'whistle2', 'whistle3', 'ooh1', 'ooh2', 'cheer', 'drums', 'step1', 'step2', 'slide'];
const LOOPS = { 'amb-street': 0.55, 'amb-play': 0.3 };   // (what goes on all the time, and how loud)
export const MUSIC = [['beachfront_celebration', 'Beachfront Celebration'], ['samba_isobel', 'Samba Isobel'], ['blobby_samba', 'Blobby Samba']];
const LEVEL = { sfx: 0.9, amb: 0.8, music: 0.34 };

const ALL = () => [...ONE, ...Object.keys(LOOPS)];
/** Has every recording a match plays fetched and made ready, ahead of the first match (it is done once, and kept). */
export const preload = () => want(ALL());

export function createSound(m, { you = 0 } = {}) {
  let ctx = null, out = null, buses = null, started = false, time = 0;
  const counts = {}, last = {};
  const state = { get on() { return SET.sound > 0; }, get music() { return SET.matchMusic && SET.music > 0; }, get track() { return clamp(SET.track, 0, MUSIC.length - 1); } };
  // (the recordings are asked for at once, if they have not been already: sounds.js keeps them from one match to the next)
  const fetched = preload();
  let tune = null, tuneNode = null;

  const level = () => { if (!ctx) return; const t = ctx.currentTime; out.gain.setTargetAtTime(1, t, 0.05); buses.sfx.gain.setTargetAtTime(LEVEL.sfx * SET.sound / 0.8, t, 0.05); buses.amb.gain.setTargetAtTime(LEVEL.amb * SET.sound / 0.8, t, 0.05); buses.music.gain.setTargetAtTime(state.music ? LEVEL.music * SET.music / 0.7 : 0, t, 0.3); };
  function playTune() {
    if (!ctx) return;
    if (!tune) { tune = new Audio(); tune.loop = true; tune.preload = 'auto'; tune.crossOrigin = 'anonymous'; tuneNode = ctx.createMediaElementSource(tune); tuneNode.connect(buses.music); }
    const src = `./sound/music-${MUSIC[state.track][0]}.ogg`;
    if (!tune.src.endsWith(src.slice(1))) tune.src = src;
    if (state.music) tune.play().catch(() => {}); else tune.pause();
  }
  /** Begins it all, at a press of something (a browser allows nothing before that). Safe to call again and again. */
  function unlock() {
    if (started) { if (ctx?.state === 'suspended') ctx.resume().then(playTune, () => {}); return; }
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!AC) return;
    started = true; ctx = new AC();
    // (everything goes through one gate that holds the loudest moments down, so that a goal does not deafen)
    const squash = ctx.createDynamicsCompressor(); squash.threshold.value = -14; squash.ratio.value = 5; squash.attack.value = 0.004; squash.release.value = 0.25;
    out = ctx.createGain(); out.connect(squash); squash.connect(ctx.destination);
    buses = Object.fromEntries(Object.entries(LEVEL).map(([name, v]) => { const g = ctx.createGain(); g.gain.value = v; g.connect(out); return [name, g]; }));
    level();
    // (what goes on all the time begins as soon as it is there; the rest is played from whenever it is)
    for (const [name, v] of Object.entries(LOOPS)) want([name]).then(([buffer]) => { if (!ctx || !buffer) return; const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buffer; src.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(v, ctx.currentTime, 1.5); src.connect(g); g.connect(buses.amb); src.start(0, Math.random() * 20); });
    fetched.then(() => { sound.ready = true; });
    playTune();
  }
  /**
   * Plays one of the recordings: `vol` how loud (0 to 1 and a little over), `rate` how fast (and so how high), `spread`
   * how much that is varied by chance, `x` where along the pitch it is (heard to the left or the right of where the
   * eye is, `at`), `gap` the least time before the same one is played again (s).
   */
  function play(name, { vol = 1, rate = 1, spread = 0.06, x = null, gap = 0, wait = 0 } = {}) {
    counts[name] = (counts[name] ?? 0) + 1;
    const buffer = got(name); if (!ctx || !buffer || !state.on || vol <= 0.01) return;
    if (gap && time - (last[name] ?? -9) < gap) return;
    last[name] = time;
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffer; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * spread); g.gain.value = Math.min(1.6, vol);
    s.connect(g);
    if (x !== null && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp((x - sound.at) / 16, -0.85, 0.85); g.connect(p); p.connect(buses.sfx); } else g.connect(buses.sfx);
    s.start(ctx.currentTime + wait);
  }
  // A net taking a ball: the rush of it through the mesh, which no recording here has. It is made: a breath of noise
  // that starts bright and sudden and falls away darker over half a second, and a second, softer one after it as the
  // net shakes itself out. `vol`: how loud; `x`: where along the pitch.
  let hiss = null;
  function swish(vol, x, wait = 0) {
    counts.swish = (counts.swish ?? 0) + 1;
    if (!ctx || !state.on || vol <= 0.01) return;
    if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const breath = (at, from, to, long, loud) => {
      const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), high = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + wait + at;
      src.buffer = hiss; src.loop = true; band.type = 'bandpass'; band.Q.value = 0.9; band.frequency.setValueAtTime(from, t); band.frequency.exponentialRampToValueAtTime(to, t + long);
      high.type = 'highpass'; high.frequency.value = 350;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.018); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
      src.connect(band); band.connect(high); high.connect(g);
      if (x !== null && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp((x - sound.at) / 16, -0.85, 0.85); g.connect(p); p.connect(buses.sfx); } else g.connect(buses.sfx);
      src.start(t, Math.random() * 0.5); src.stop(t + long + 0.05);
    };
    breath(0, 4200, 650, 0.55, 0.9 * vol); breath(0.2, 1700, 450, 0.5, 0.3 * vol);
  }
  const any = (...names) => names[Math.floor(Math.random() * names.length)];

  let was = null, kicked = 0, phase = m.phase, touches = m.ball.touches, feet = m.players.map((p) => Math.floor(p.went * 4.2 / (Math.PI * 2)));
  const sound = {
    ready: false, at: 0, counts, state,
    /** How many of its recordings can be played yet (for measuring). */
    get have() { return ALL().filter((name) => got(name)).length; },
    unlock,
    /** What the match says has happened: each is given here as it is taken from the match's events. */
    event(e) {
      const p = e.by !== undefined ? m.players[e.by] : e.who !== undefined ? m.players[e.who] : null, x = p ? p.x : m.ball.x;
      if (e.what === 'pass') { play('kick', { vol: 0.6 + 0.4 * e.power, rate: 1.05 - 0.12 * e.power, x }); kicked = 0.12; }
      else if (e.what === 'shot') { play('thump', { vol: 0.75 + 0.5 * e.power, rate: 1 - 0.1 * e.power, x }); play('kick', { vol: 0.7, rate: 0.82, x }); play('whoosh2', { vol: 0.25 + 0.45 * e.power, x, wait: 0.03 }); kicked = 0.12; }
      else if (e.what === 'won') { play(any('hit2', 'kick'), { vol: 0.7, rate: 0.9, x }); play('scrape', { vol: 0.35, x }); kicked = 0.12; }
      else if (e.what === 'slide') { play('slide', { vol: 0.8, x }); play('whoosh1', { vol: 0.4, x }); }
      else if (e.what === 'floored') { play(any('fall1', 'fall2'), { vol: 0.95, x, wait: 0.12 }); play('hit1', { vol: 0.7, x }); play(any('ooh1', 'ooh2'), { vol: 0.3, gap: 5, wait: 0.15 }); }
      else if (e.what === 'hit') play('hit1', { vol: 0.8, rate: 1.1, x });
      else if (e.what === 'goal') { play('whistle2', { vol: 0.5, wait: 0.45 }); play('cheer', { vol: 0.9, wait: 0.3 }); play('drums', { vol: 0.6, wait: 0.7 }); }
      // (the net takes the ball: the knock of the ball in it, as it was recorded, lower and longer than it was; the rush of
      // the mesh; a breath of cloth; and something low under it all, for a hard one)
      else if (e.what === 'net') { const hard = clamp(e.speed / 18, 0, 1); if (hard > 0.1 && time - (last.netted ?? -9) > 0.5) { last.netted = time; play('net', { vol: 0.5 + 0.7 * hard, rate: 0.84, x: e.x }); swish(0.35 + 0.65 * hard, e.x); play('whoosh1', { vol: 0.5 * hard, rate: 0.62, x: e.x }); play('thump', { vol: 0.55 * hard, rate: 0.6, x: e.x }); kicked = 0.3; } }
      else if (e.what === 'over') { play('whistle3', { vol: 0.55 }); play('whistle2', { vol: 0.55, wait: 1.5 }); }
    },
    /** Once a step of the match: what is heard of the ball and of feet, which the match does not say. `at`: where along the pitch the eye is. */
    frame(dt, at = 0) {
      time += dt; kicked = Math.max(0, kicked - dt); sound.at = at;
      const b = m.ball, v = { x: b.vx, y: b.vy, z: b.vz };
      if (phase === 'kickoff' && m.phase === 'play') play('whistle1', { vol: 0.5 });
      phase = m.phase;
      // (the ball: a sudden change in the way it is going, that was not a kick, is its meeting something)
      if (was && kicked <= 0 && m.phase !== 'kickoff') {
        const dx = v.x - was.x, dy = v.y - was.y, dz = v.z - was.z, jolt = Math.hypot(dx, dy, dz);
        if (b.owner < 0 && jolt > 2.4) {
          const hard = clamp(jolt / 16, 0, 1), end = Math.abs(b.x) > m.L / 2 - BALL - 0.5, side = Math.abs(b.z) > m.W / 2 - BALL - 0.5, flat = Math.hypot(dx, dz);
          if (end && Math.abs(Math.abs(b.z) - m.goal.half) < 0.5 && b.y < m.goal.high + 0.4 && flat > 2) play(any('post1', 'post2', 'post3'), { vol: 0.5 + 0.7 * hard, x: b.x, gap: 0.12 });
          else if ((end || side) && flat > Math.abs(dy)) { if (b.y > 1.25) play('board', { vol: 0.3 + 0.7 * hard, rate: 1.05, x: b.x, gap: 0.15 }); else play(any('bounce1', 'bounce2', 'bounce3'), { vol: 0.5 + 0.7 * hard, rate: 0.72, x: b.x, gap: 0.08 }); }
          else if (b.y < BALL + 0.25 && dy > 1.2) play(any('bounce1', 'bounce2', 'bounce3', 'bounce4'), { vol: 0.25 + 0.9 * hard, rate: 0.95, x: b.x, gap: 0.07 });
          else if (jolt > 4) play('hit2', { vol: 0.3 + 0.5 * hard, rate: 1.15, x: b.x, gap: 0.12 });   // (someone's body)
        }
      }
      was = v;
      // (the little touches of whoever has it)
      if (b.touches !== touches) { touches = b.touches; const o = m.owner(); if (o) play(any('bounce2', 'bounce4'), { vol: 0.13 + 0.14 * clamp(Math.hypot(o.vx, o.vz) / 8, 0, 1), rate: 1.35, spread: 0.1, x: b.x, gap: 0.2 }); }
      // (feet: about three steps a second at a jog, as feet are heard, which is half as often as these legs go round; yours plainly, the others' faintly)
      m.players.forEach((p, i) => {
        const n = Math.floor(p.went * 4.2 / (Math.PI * 2));
        if (n !== feet[i]) { feet[i] = n; const pace = Math.hypot(p.vx, p.vz); if ((p.state === 'play' || p.state === 'poke') && pace > 1.2 && Math.abs(p.y) < 0.2) play(n % 2 ? 'step1' : 'step2', { vol: (i === you ? 0.34 : 0.14) * clamp(pace / JOG, 0.5, 1.5), rate: 1.05 + 0.1 * clamp(pace / JOG - 1, 0, 1), spread: 0.09, x: p.x }); }
      });
    },
    /** Music on and off; the next piece; and everything on and off. Each says what it has done, in words to show. */
    toggleMusic() { SET.matchMusic = !SET.matchMusic; if (SET.matchMusic && SET.music <= 0) SET.music = 0.7; save(); level(); playTune(); return state.music ? `Music: ${MUSIC[state.track][1]}` : 'Music off'; },
    nextTrack() { SET.track = (state.track + 1) % MUSIC.length; SET.matchMusic = true; if (SET.music <= 0) SET.music = 0.7; save(); level(); playTune(); return `Music: ${MUSIC[state.track][1]}`; },
    toggleAll() { SET.sound = SET.sound > 0 ? 0 : 0.8; save(); level(); playTune(); return state.on ? 'Sound on' : 'Sound off'; },
    /** A setting was changed elsewhere (the menu): how loud things are, the music. */
    refresh() { level(); playTune(); },
    /** Held still (the match is, while its menu is up) and let go again: nothing is heard meanwhile. */
    hold(on) { try { if (on) { ctx?.suspend(); tune?.pause(); } else { ctx?.resume(); playTune(); } } catch { /* (closed already) */ } },
    /** Stops it all, for good (the match it was the sound of is over and gone). */
    close() { try { tune?.pause(); ctx?.close(); } catch { /* (closed already) */ } ctx = null; sound.ready = false; },
  };
  return sound;
}
