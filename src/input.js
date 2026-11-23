// What the person at the controls is asking for, from a pad or the keys and mouse: which way (as they see it on the
// screen), and which buttons are down. A pad is what the game is made for; the keys do the same.
//   pad:  left stick moves, the right trigger (or the button above it) sprints, the bottom button passes, the right
//         one shoots or puts a foot in, the left one slides, the left middle button or a click of the right stick
//         changes the view, a click of the left stick goes wide, the right middle button brings up the menu
//         (what each is called on the pad in the hands: pads.js)
//   keys: WASD or the arrows move, Shift sprints, J, Space or the left mouse button passes, K or the right mouse
//         button shoots or puts a foot in, L or E slides,
//         C changes the view, V goes between the near view from the side and the wide one, R starts again,
//         Esc or Backspace brings up the menu,
//         P turns practice on and off, M the music, N plays the next piece of it, comma turns all sound on and off
import { hands, pad as padInUse } from './pads.js';

export function createInput({ pads = true } = {}) {
  const down = new Set(), hit = new Set(), mouse = new Set();
  addEventListener('keydown', (e) => { if (!e.repeat) hit.add(e.code); down.add(e.code); if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => { down.clear(); mouse.clear(); });
  // (the mouse plays only over the match itself: not over a menu, nor the button that brings one up)
  const playing = () => document.body.classList.contains('match') && !document.body.classList.contains('ui');
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && playing() && !e.target.closest?.('#ui, #out, button')) mouse.add(e.button); });
  for (const kind of ['pointerup', 'pointercancel']) addEventListener(kind, (e) => { if (kind === 'pointercancel') mouse.clear(); else mouse.delete(e.button); });
  addEventListener('contextmenu', (e) => { if (playing()) e.preventDefault(); });   // (the right button shoots: it brings up nothing)
  const was = { view: false, wide: false, again: false };
  const input = {
    get device() { return hands.device; }, set device(v) { hands.device = v; },
    override: null,
    read() {
      if (input.override) return input.override();
      const k = (...codes) => codes.some((c) => down.has(c));
      let sx = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0), sy = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0);
      const len = Math.hypot(sx, sy); if (len > 1) { sx /= len; sy /= len; }
      const s = { sx, sy, sprint: k('ShiftLeft', 'ShiftRight'), pass: k('KeyJ', 'Space') || mouse.has(0), shoot: k('KeyK') || mouse.has(2), slide: k('KeyL', 'KeyE'), view: hit.has('KeyC'), wide: hit.has('KeyV'), again: hit.has('KeyR') || hit.has('Enter'), practice: hit.has('KeyP'), menu: hit.has('Backspace') || hit.has('Escape'), music: hit.has('KeyM'), next: hit.has('KeyN'), mute: hit.has('Comma'), any: down.size > 0 || mouse.size > 0 };
      if (s.any) hands.device = 'keys';
      hit.clear();
      const pad = pads ? padInUse() : null;
      if (pad) {
        const b = (i) => Boolean(pad.buttons[i]?.pressed) || (pad.buttons[i]?.value ?? 0) > 0.35;
        let px = pad.axes[0] ?? 0, py = -(pad.axes[1] ?? 0);
        const d = Math.hypot(px, py), live = d > 0.18;
        if (live) { const out = Math.min(1, (d - 0.18) / 0.72); px = px / d * out; py = py / d * out; } else px = py = 0;
        const any = live || pad.buttons.some((x) => x.pressed);
        if (any) hands.device = 'pad';
        if (hands.device === 'pad') {
          const view = b(8) || b(11), wide = b(10), again = b(9);
          Object.assign(s, { sx: px, sy: py, sprint: b(7) || b(5), pass: b(0), shoot: b(1), slide: b(2), view: s.view || (view && !was.view), wide: s.wide || (wide && !was.wide), again: s.again || (again && !was.again), menu: s.menu || (again && !was.again), any: s.any || any });
          was.view = view; was.wide = wide; was.again = again;
        }
      }
      return s;
    },
  };
  return input;
}
