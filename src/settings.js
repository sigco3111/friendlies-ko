// What the person has set, kept between visits: how loud, what music, how the match is looked at, and what kind of
// match they last played alone. Everything that needs one of these reads it here, each time it needs it.
const KEEP = 'football-settings';
const DEF = {
  sound: 0.8,          // everything but music: 0 to 1
  music: 0.7,          // music: 0 to 1
  tune: 0,             // which piece is played at the title
  matchMusic: false,   // whether there is music during a match
  track: 0,            // which piece, during a match
  view: 0,             // how a match is looked at: 0 from the side, 1 from the side and wide, 2 from behind your player
  sides: 2,            // alone: how many a side
  minutes: 3,          // alone: how long a match is
  pad: null,           // the controls page: shown for a pad (true), the keys (false), or whichever was last used (null)
  buttons: 0,          // whose pad's buttons are shown: 0 as the pad itself says, 1 PlayStation, 2 Xbox, 3 Nintendo
  graphics: 0,         // how much is drawn: 0 left to the game, 1 high, 2 medium, 3 low (quality.js)
  found: '',           // left to the game: the level it came down to, and when (foundAt)
  foundAt: 0,
};
export const SET = { ...DEF };
try {
  const old = JSON.parse(localStorage.getItem('football-sound') ?? 'null');   // (what was kept before there were settings)
  if (old) { if (old.on === false) SET.sound = 0; if (old.music === true) SET.matchMusic = true; if (Number.isInteger(old.track)) SET.track = old.track; }
  const kept = JSON.parse(localStorage.getItem(KEEP) ?? '{}');
  for (const k in DEF) if (k in kept && (typeof kept[k] === typeof DEF[k] || DEF[k] === null)) SET[k] = kept[k];
} catch { /* (nothing kept: as it comes) */ }
export function save() { try { localStorage.setItem(KEEP, JSON.stringify(SET)); } catch { /* (kept for now only) */ } }
