// How much of the picture's finish a PC is asked for. The game looks its best at 'high', which is how it was made. On
// a PC that cannot keep up with that, less is drawn: fewer points, lighter houses beyond the court, the soft shading
// at half size or not at all, shade worked out once for the place and not again for every picture.
// It is set by hand in the settings, or left to the game ('Auto'): which begins as high as Patch says this PC should
// (window.patch.quality, where there is one) and as high as it found it could go last time, and goes down a level
// when pictures are coming too slowly. It never goes back up by itself while the game is open.
import { SET, save } from './settings.js';

export const LEVELS = ['low', 'medium', 'high'];
/** What the setting says: the first leaves it to the game. */
export const NAMES = ['Auto', 'High', 'Medium', 'Low'];
/**
 * What each level asks for.
 * `pixels`: the most points a picture is drawn with (a bigger window is drawn at this many and stretched);
 * `ao`: the soft shading's size against the picture's (0: none), and `samples` how carefully it looks;
 * `lens`: the far distance a little out of focus; `bloom`: the glow off bright things; `msaa`: edge smoothing;
 * `shadow`: the size of the sun's shade map, and `live` whether shade follows what moves (if not it is worked out
 * once, for the place alone, and the players have only the soft dark patch under them);
 * `full`: how many of the nearest rings of houses are the full models (2: all that were, 1: only the row behind the
 * court, 0: none: the light models everywhere).
 */
export const WHAT = {
  high: { pixels: 2560 * 1440, ao: 1, samples: 16, lens: true, bloom: true, msaa: 4, shadow: 4096, live: true, full: 2 },
  medium: { pixels: 1920 * 1080, ao: 0.5, samples: 8, lens: true, bloom: true, msaa: 4, shadow: 2048, live: true, full: 1 },
  low: { pixels: 1366 * 768, ao: 0, samples: 0, lens: false, bloom: false, msaa: 2, shadow: 2048, live: false, full: 0 },
};

const q = new URLSearchParams(location.search);
const asked = LEVELS.includes(q.get('quality')) ? q.get('quality') : null;   // (?quality=low: for looking and measuring)
const WEEK = 7 * 24 * 3600e3;
// (what it came down to last time is where it begins, for a week: after that it is tried from the top again, since
// one bad afternoon should not be for good)
let found = LEVELS.includes(SET.found) && Date.now() - SET.foundAt < WEEK ? SET.found : 'high';
const said = () => (LEVELS.includes(window.patch?.quality) ? window.patch.quality : 'high');
const lower = (a, b) => LEVELS[Math.min(LEVELS.indexOf(a), LEVELS.indexOf(b))];

/** Whether the game is choosing (and so may lower it). */
export const auto = () => !asked && SET.graphics === 0;
/** The level to draw at, now. */
export function level() {
  if (asked) return asked;
  return [null, 'high', 'medium', 'low'][SET.graphics] ?? lower(found, said());
}

// --- watching how fast pictures come ---
// Two seconds at a time: the middle one of the gaps between pictures in it (so that one long gap, as something
// loads, counts for nothing). Two such stretches in a row slower than 45 a second, and it goes down a level.
const SLOW = 1000 / 45, SPAN = 2000;
let gaps = [], began = 0, last = 0, slow = 0, wait = 0;
/** Not for a while: something has just been made or changed, and its first pictures are slow whatever the PC. */
export function settle(now, ms = 3000) { wait = now + ms; slow = 0; gaps = []; began = 0; }
/** Told of each picture as it is drawn (`now`: the clock, in thousandths of a second). True when the level has just been lowered. */
export function drawn(now) {
  const gap = now - last; last = now;
  if (!auto() || level() === 'low') return false;
  if (now < wait || gap <= 0 || gap > 1500) { gaps = []; began = 0; return false; }   // (or it was away: another tab, the window put down)
  if (!began) { began = now; return false; }
  gaps.push(gap);
  if (now - began < SPAN) return false;
  const mid = gaps.sort((a, b) => a - b)[gaps.length >> 1]; gaps = []; began = now;
  if (mid <= SLOW) { slow = 0; return false; }
  if (++slow < 2) return false;
  found = LEVELS[Math.max(0, LEVELS.indexOf(level()) - 1)]; SET.found = found; SET.foundAt = Date.now(); save();
  settle(now);
  return true;
}
