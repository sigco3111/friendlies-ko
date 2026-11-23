// What is in the person's hands: the keys and mouse, or a pad, and whose make of pad, so that what the game shows
// are the buttons that pad really has (a cross and a circle on a PlayStation pad, A and B on an Xbox one).
//
// `hands.device` is whichever was last used ('keys' or 'pad'): input.js and menu.js both say so, and both read it.
// With more than one pad plugged in, the one in use is the one that was last pressed (`pad()`).
// The make is read from the name a browser gives the pad (`makeOf`). A pad that reaches the browser through
// something that makes it look like another (many do, as an Xbox one) is told as that one: so it can also be set by
// hand (the `buttons` setting, on the controls page).
import { SET } from './settings.js';

// `hands.lost` is set when the pad that was in use has gone (unplugged, or out of power): main.js brings up the menu.
export const hands = { device: 'keys', lost: false };

let at = -1;
const usable = (p) => p && p.connected && p.mapping === 'standard';
const busy = (p) => p.buttons.some((b) => b.pressed) || Math.hypot(p.axes[0] ?? 0, p.axes[1] ?? 0) > 0.5;
/** The pad in use, if there is one: the one last pressed. */
export function pad() {
  const all = [...(navigator.getGamepads?.() ?? [])].filter(usable);
  let cur = all.find((p) => p.index === at);
  if (!cur && at !== -1 && hands.device === 'pad') { hands.device = 'keys'; hands.lost = true; }
  if (!all.length) { at = -1; return null; }
  if (!cur || !busy(cur)) cur = all.find(busy) ?? cur ?? all[0];
  at = cur.index;
  return cur;
}

/** Whose make a pad is, from its name: 'ps4', 'ps5', 'xbox', 'switch', or 'other' (not known: shown by where its buttons are). */
export function makeOf(id = '') {
  const s = String(id).toLowerCase();
  // (one browser says "Vendor: 054c Product: 09cc" at the end, another begins "54c-9cc-")
  const m = s.match(/vendor:\s*([0-9a-f]{1,4})\s+product:\s*([0-9a-f]{1,4})/) ?? s.match(/^([0-9a-f]{1,4})-([0-9a-f]{1,4})-/);
  const v = m?.[1].padStart(4, '0'), p = m?.[2].padStart(4, '0');
  if (v === '054c' || /dualsense|dualshock|playstation|\bps[345]\b/.test(s)) return /dualsense/.test(s) || ['0ce6', '0df2', '0e5f'].includes(p) ? 'ps5' : 'ps4';
  if (v === '057e' || /nintendo|joy-con|switch/.test(s)) return 'switch';
  if (v === '045e' || v === '28de' || /xbox|xinput/.test(s)) return 'xbox';
  return 'other';
}
/** What is said when the make is set by hand; the first is to go by the pad itself. */
export const MAKES = ['Auto', 'PlayStation', 'Xbox', 'Nintendo'];
/** The make whose buttons are shown: as set, or else as the pad in use says. */
export function make() {
  const seen = makeOf(pad()?.id);
  if (SET.buttons === 1) return seen === 'ps5' ? 'ps5' : 'ps4';
  return SET.buttons === 2 ? 'xbox' : SET.buttons === 3 ? 'switch' : seen;
}

// --- how each button is drawn ---
// A key is a cream cap with dark letters (`cap`); a pad's round buttons are the same cream, round, with what is
// printed on that button. Where the make is not known, a button is shown by where it is among the four.
const CREAM = '#fff8ea', NAVY = '#17243a', SHADE = '#cfc5ab';
export const cap = (s) => `<span class="cap">${s}</span>`;
const disc = (inner) => `<svg class="pad" viewBox="0 0 24 24"><circle cx="12" cy="13.4" r="9.6" fill="${SHADE}"/><circle cx="12" cy="11.4" r="9.6" fill="${CREAM}"/>${inner}</svg>`;
const say = (t, colour = NAVY, size = 12.5) => disc(`<text x="12" y="${11.4 + size * 0.36}" text-anchor="middle" font-family="system-ui, 'Segoe UI', sans-serif" font-weight="900" font-size="${size}" fill="${colour}">${t}</text>`);
const line = (d, colour = NAVY, w = 2.3) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const SPOTS = { up: [12, 5.2], right: [18.8, 12], down: [12, 18.8], left: [5.2, 12] };
const where = (which) => `<svg class="pad" viewBox="0 0 24 24">${Object.entries(SPOTS).map(([k, [x, y]]) => `<circle cx="${x}" cy="${y}" r="3.7" fill="${k === which ? CREAM : 'none'}" stroke="${CREAM}" stroke-width="1.5" opacity="${k === which ? 1 : 0.45}"/>`).join('')}</svg>`;
const stick = `<svg class="pad" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.2" fill="none" stroke="${CREAM}" stroke-width="1.6" opacity="0.5"/><circle cx="12" cy="12" r="4.8" fill="${CREAM}"/></svg>`;
// (a stick pressed in: the stick, with an arrow down on it)
const click = `<svg class="pad" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.2" fill="none" stroke="${CREAM}" stroke-width="1.6" opacity="0.5"/><circle cx="12" cy="12" r="6.2" fill="${CREAM}"/>${line('M12 8.6v6.2M9.4 12.6l2.6 2.6 2.6-2.6', NAVY, 1.9)}</svg>`;
const PS = {
  down: disc(line('M8.4 7.8l7.2 7.2M15.6 7.8l-7.2 7.2', '#3f74d6')),
  right: disc(`<circle cx="12" cy="11.4" r="4.4" fill="none" stroke="#dc4038" stroke-width="2.3"/>`),
  left: disc(`<rect x="8" y="7.4" width="8" height="8" rx="0.7" fill="none" stroke="#cf5fa6" stroke-width="2.3"/>`),
  up: disc(line('M12 6.7l4.5 7.8h-9z', '#2c9f76')),
};
const XBOX = { down: say('A', '#3a9a34'), right: say('B', '#d43a30'), left: say('X', '#2a6bd2'), up: say('Y', '#c08800') };
const SWITCH = { down: say('B'), right: say('A'), left: say('Y'), up: say('X') };
const FACE = { ps4: PS, ps5: PS, xbox: XBOX, switch: SWITCH };
const REST = {
  ps4: { sprint: cap('R2'), view: cap('Share'), wide: cap('L3'), menu: cap('Options') },
  ps5: { sprint: cap('R2'), view: cap('Create'), wide: cap('L3'), menu: cap('Options') },
  // (an Xbox pad's two middle buttons have pictures on them: two windows, and three lines)
  xbox: { sprint: cap('RT'), view: disc(`<rect x="7.2" y="6.9" width="6.2" height="5" rx="0.8" fill="none" stroke="${NAVY}" stroke-width="1.7"/><rect x="10.4" y="10.3" width="6.4" height="5.2" rx="0.8" fill="${CREAM}" stroke="${NAVY}" stroke-width="1.7"/>`), wide: click, menu: disc(line('M7.8 7.9h8.4M7.8 11.4h8.4M7.8 14.9h8.4', NAVY, 2)) },
  switch: { sprint: cap('ZR'), view: disc(line('M8 11.4h8', NAVY, 2.5)), wide: click, menu: disc(line('M8 11.4h8M12 7.4v8', NAVY, 2.5)) },
  other: { sprint: cap('Right trigger'), view: cap('Left middle'), wide: cap('Stick click'), menu: cap('Right middle') },
};
const SPOT = { pass: 'down', shoot: 'right', slide: 'left', choose: 'down', back: 'right' };
/** How one of a pad's controls is drawn, for a make: `what` is move, sprint, pass, shoot, slide, view, wide, menu, choose or back. */
export function glyph(what, mk = make()) {
  if (what === 'move') return stick;
  if (SPOT[what]) return FACE[mk]?.[SPOT[what]] ?? where(SPOT[what]);
  return (REST[mk] ?? REST.other)[what] ?? '';
}
/** A mouse, with one of its buttons lit: 0 the left, 2 the right. */
export const mouse = (button) => `<svg class="mse" viewBox="0 0 24 24"><rect x="5.6" y="2.6" width="12.8" height="18.8" rx="6.4" fill="${CREAM}" stroke="${SHADE}" stroke-width="1.2"/><path d="${button === 0 ? 'M12 2.6h-0.2a6.2 6.2 0 0 0-6.2 6.2v2.2h6.4z' : 'M12 2.6h0.2a6.2 6.2 0 0 1 6.2 6.2v2.2h-6.4z'}" fill="#e8443a"/><path d="M12 2.8v8.2M5.8 11h12.4" stroke="${NAVY}" stroke-width="1.2" fill="none"/></svg>`;
