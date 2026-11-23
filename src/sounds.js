// The game's recordings (public/sound/*.ogg): each fetched once and made ready to play once, for whatever plays
// them (the menus, each match), and as early as they are asked for: making one ready needs nothing to have been
// pressed, only hearing it does. So they can be ready before the first press, and a second match has them at once.
const made = new Map(), asked = new Map();
let maker = null;
const one = (name) => {
  if (!asked.has(name)) asked.set(name, (async () => {
    try {
      const r = await fetch(`./sound/${name}.ogg`); if (!r.ok) return null;
      maker ??= new (globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext)(2, 1, 48000);
      const b = await maker.decodeAudioData(await r.arrayBuffer()); made.set(name, b); return b;
    } catch { return null; }   // (that one is not there, or would not open: it is not heard, and nothing else minds)
  })());
  return asked.get(name);
};
/** Asks for these recordings; done when all of them are ready (or cannot be had). */
export const want = (names) => Promise.all(names.map(one));
/** One of them, if it is ready. */
export const got = (name) => made.get(name);
