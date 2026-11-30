// What the menus sound like, and the music at the title.
//
// The menus are worked with a ball (it is what marks the line that is chosen), so they sound of one: a touch of the
// ball to go from one line to the next, a kick to choose, a softer and lower touch to go back, and touches that rise
// as a setting is turned up. They are the game's own recordings (sounds.js), played a little higher or lower.
// A match begins with the whistle.
//
// A browser lets nothing be heard until a key or a button has been pressed in the page (or, where the page is set
// in another that says it may, in that one). So everything is made ready beforehand: the recordings, and the music
// fetched and waiting; it is tried as soon as the title is up, and again at every press until it is let.
// How loud it is, how loud the music is and which piece are settings (settings.js).
import { SET } from './settings.js';
import { want, got } from './sounds.js';

export const TUNES = [['casa_bossa_nova', 'Casa Bossa Nova'], ['bossabossa', 'BossaBossa']];
const NAMES = ['bounce2', 'bounce4', 'kick', 'thump', 'whistle1', 'hit2'];
const LEVEL = { sfx: 0.9, music: 0.5 };

export function createUISound() {
  let ctx = null, sfx = null, mus = null, wanted = true, stop = 0, played = 0;
  const counts = {};
  const src = () => `./sound/music-${TUNES[SET.tune]?.[0] ?? TUNES[0][0]}.ogg`;
  // (the music is fetched from the start, so that it is there to play the moment it may)
  const tune = new Audio(); tune.loop = true; tune.preload = 'auto'; tune.crossOrigin = 'anonymous'; tune.src = src();

  function level() {
    if (!ctx) return;
    const t = ctx.currentTime, on = wanted && SET.music > 0;
    sfx.gain.setTargetAtTime(LEVEL.sfx * SET.sound / 0.8, t, 0.03);
    mus.gain.setTargetAtTime(on ? LEVEL.music * SET.music / 0.7 : 0, t, on ? 0.12 : 0.25);
    clearTimeout(stop);
    if (on) {
      if (!tune.src.endsWith(src().slice(1))) tune.src = src();
      if (tune.paused && ctx.state === 'running') tune.play().catch(() => {});   // (not let yet: it is tried again at the next press)
    } else stop = setTimeout(() => tune.pause(), 900);   // (it fades, and then is still)
  }
  /** Tries to begin it all. Safe to call again and again: at the title, and at every press until the browser lets it. */
  function unlock() {
    if (!ctx) {
      const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!AC) return;
      ctx = new AC();
      sfx = ctx.createGain(); sfx.connect(ctx.destination); mus = ctx.createGain(); mus.gain.value = 0; mus.connect(ctx.destination);
      ctx.createMediaElementSource(tune).connect(mus);
      ctx.onstatechange = level;
    }
    if (ctx.state === 'suspended') ctx.resume().then(level, () => {});
    level();
  }
  function play(name, vol = 1, rate = 1, wait = 0) {
    const b = got(name); if (!ctx || ctx.state !== 'running' || !b || SET.sound <= 0) return;
    played++;
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(sfx); s.start(ctx.currentTime + wait);
  }
  const ui = {
    ready: false, counts, unlock,
    /** A sound of the menu: `kind` what was done; `n` which line, or how far up a setting is (0 to 1). */
    snd(kind, n = 0) {
      counts[kind] = (counts[kind] ?? 0) + 1;
      if (kind === 'move') play(n % 2 ? 'bounce4' : 'bounce2', 0.5, 1.3 + (n % 4) * 0.05);
      else if (kind === 'choose') { play('kick', 0.6, 1.12); play('bounce2', 0.35, 0.9); }
      else if (kind === 'back') play('bounce2', 0.5, 0.82);
      else if (kind === 'set') play('bounce4', 0.48, 1.05 + 0.75 * n);
      else if (kind === 'on') play('bounce4', 0.5, 1.5);
      else if (kind === 'off') play('bounce2', 0.5, 1.0);
      else if (kind === 'no') play('hit2', 0.3, 0.7);
      else if (kind === 'open') play('thump', 0.4, 1.5);
      else if (kind === 'start') { play('kick', 0.7, 0.9); play('thump', 0.6, 0.9); play('whistle1', 0.5, 1, 0.12); }
    },
    /** Whether the title's music is wanted now (it is not, during a match). */
    music(on) { wanted = Boolean(on); level(); },
    /** A setting was changed: how loud things are, or which piece. */
    refresh: level,
    get playing() { return Boolean(ctx && ctx.state === 'running' && !tune.paused); },
    /** How it stands, for measuring (tools/sound-time.mjs). */
    get heard() { return { ctx: ctx?.state ?? 'none', at: tune.currentTime, level: mus?.gain.value ?? 0, full: LEVEL.music * SET.music / 0.7, ready: ui.ready, played, fetched: tune.readyState }; },
  };
  want(NAMES).then(() => { ui.ready = true; });
  return ui;
}
