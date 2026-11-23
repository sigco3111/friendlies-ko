// The title, the room before a match, and the menu over one.
//
// Everything hangs down the left of the window, in the game's own lettering (letters.js), so that the court has
// the rest of it. What is chosen is marked by a ball, which goes from line to line as one moves; the same ball is
// the bead on a setting's line. It is worked with the keys (arrows or W and S, Enter, Esc to go back, left and right
// to change a setting), the mouse (a setting's line can be dragged), or a pad (stick or d-pad, the bottom button to
// choose, the right one to go back).
//
//   main      the title: play with friends, a quick match, play alone, and the controls, settings and credits
//   alone     how many a side and how long, and kick off; or practice
//   joining   being put in a room
//   room      who is on which side, and (for whoever's room it is) how many a side, and the start
//   pause     over a match, asked for: resume, start again, the controls and settings, leave
//   over      full time: the score, and what next
//   settings, controls, credits
//
// Which of these is up follows from what is going on (a match, a room, neither): `host.game()` and the room's state
// say. This only shows and asks; `host.does(what)` does what is chosen.
import { letter, ballMark } from './letters.js';
import { SET, save } from './settings.js';
import { TUNES } from './uisound.js';
import { hands, pad as padInUse, make, glyph, cap, mouse, MAKES } from './pads.js';
import { NAMES as GRAPHICS } from './quality.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const WHY = { room_not_found: 'That room has gone.', room_full: 'That room is full.', room_needs_update: 'That room is on a newer version: reload the page.', lost: 'The connection was lost.', failed: 'Could not connect. Try again.', room_unreachable: 'Could not reach the room. Try again.' };
const MINUTES = [2, 3, 5];
// (what does what: with the keys and mouse, and with a pad, whose buttons are drawn as that make of pad has them)
const or = '<i class="or">or</i>';
const KEYS = [
  [[['W', 'A', 'S', 'D'], 'Move'], [['Shift'], 'Sprint'], [['J', or, mouse(0)], 'Pass (hold for more)'], [['K', or, mouse(2)], 'Shoot, or tackle'], [['L', or, 'E'], 'Slide']],
  [[['C'], 'View'], [['V'], 'Wide view'], [['Esc'], 'Menu'], [['M'], 'Music'], [['N'], 'Next song']],
];
const PADS = (mk) => [
  [[[glyph('move', mk)], 'Move'], [[glyph('sprint', mk)], 'Sprint'], [[glyph('pass', mk)], 'Pass (hold for more)'], [[glyph('shoot', mk)], 'Shoot, or tackle'], [[glyph('slide', mk)], 'Slide']],
  [[[glyph('view', mk)], 'View'], [[glyph('wide', mk)], 'Wide view'], [[glyph('menu', mk)], 'Menu']],
];

export function createMenu({ net, snd, host, kits, tracks, credits }) {
  const $ = (id) => document.getElementById(id), body = document.body;
  const head = $('head'), sub = $('sub'), extra = $('body'), list = $('list'), note = $('note'), foot = $('foot');
  list.innerHTML = `<div class="mark"><div class="jump"><div class="rollin">${ballMark('100%')}</div></div></div><div id="rows"></div>`;
  const mark = list.querySelector('.mark'), rollin = list.querySelector('.rollin'), rows = $('rows');
  let page = 'root', open = false, sel = 0, items = [], shownKey = '', cache = [], parts = {}, lastRoot = '', up = 'main';
  let copied = '', link = '', rolled = 0, drag = null, cameFrom = '', shownMake = '', shownDevice = '';
  let padWas = Array(16).fill(true), padDir = 0, padHeld = 0;

  // --- which page is up ---
  function root() {
    if (!host.titled) return 'play';   // (no title: nothing but the match)
    const g = host.game(), s = net.state;
    return g ? (g.over ? 'over' : open ? 'pause' : 'play') : s.phase === 'joining' ? 'joining' : s.phase === 'lobby' || s.phase === 'match' ? 'room' : 'main';
  }
  function now() {
    const r = root();
    if (r !== lastRoot) { lastRoot = r; page = 'root'; sel = -1; if (r !== 'pause') open = false; }
    if (r === 'play') return 'play';
    if (page !== 'root' && !({ main: ['alone', 'settings', 'controls', 'credits'], pause: ['settings', 'controls'] }[r] ?? []).includes(page)) page = 'root';
    return page === 'root' ? r : page;
  }

  // --- what is on each page ---
  const A = (id, name, act, o = {}) => ({ id, name, act, ...o });
  const go = (to) => () => { cameFrom = page === 'root' ? to : ''; const from = page; page = to; sel = -1; snd(to === 'root' ? 'back' : 'choose'); draw(); if (to === 'root') { const i = items.findIndex((it) => it.id === from); if (i >= 0) { sel = i; draw(); } } };
  const does = (what, kind = 'choose') => () => { snd(kind); host.does(what); };
  const back = A('back', 'Back', go('root'), { gap: true });
  function model(pg) {
    const s = net.state, g = host.game();
    if (pg === 'main') {
      const on = net.available;
      return { note: s.why ? WHY[s.why] ?? WHY.failed : on ? '' : 'Playing with other people is on Patch.', first: on ? 'friend' : 'alone', items: [
        A('friend', 'Play with friends', does('friend'), { off: !on }), A('quick', 'Quick match', does('quick'), { off: !on }), A('alone', 'Play alone', go('alone')),
        A('controls', 'Controls', go('controls'), { small: true, gap: true }), A('settings', 'Settings', go('settings'), { small: true }), A('credits', 'Credits', go('credits'), { small: true }),
      ] };
    }
    if (pg === 'alone') return { head: 'Play alone', vals: true, first: 'kick', note: items[sel]?.id === 'practice' ? 'No clock, and nobody against you.' : '', items: [
      { id: 'sides', name: 'Players', words: [1, 2, 3, 4, 5].map((n) => `${n} a side`), get: () => clamp(SET.sides, 1, 5) - 1, set: (v) => { SET.sides = v + 1; } },
      { id: 'minutes', name: 'Length', words: MINUTES.map((n) => `${n} minutes`), get: () => Math.max(0, MINUTES.indexOf(SET.minutes)), set: (v) => { SET.minutes = MINUTES[v]; } },
      A('kick', 'Kick off', does('kick', 'start'), { gap: true }), A('practice', 'Practice', does('practice', 'start'), { small: true }), back,
    ] };
    if (pg === 'joining') return { head: 'Finding a game', items: [A('leave', 'Cancel', does('leave', 'back'))] };
    if (pg === 'room') {
      const side = (t) => { const mine = s.players.filter((p) => p.team === t), who = mine.map((p) => `<div class="who${p.me ? ' me' : ''}">${esc(p.name)}${p.host ? ' ★' : ''}</div>`); while (who.length < s.sides) who.push('<div class="who bot">Played by the game</div>'); return `<div class="side" style="--kit:${kits[t].shirt}"><h3>${letter(kits[t].name, { size: 17, drop: 0.08 })}</h3>${who.join('')}</div>`; };
      return {
        head: s.quick ? 'Quick match' : 'Your room', sub: `ROOM ${esc(s.code ?? '')}`, body: `<div class="teams">${side(0)}${side(1)}</div>`, first: s.host ? 'start' : 'team',
        note: link ? esc(link) : s.host ? '' : `Waiting for ${esc(s.hostName || 'the host')} to start`,
        items: [
          ...(s.host ? [A('start', 'Start match', does('start', 'start')), { id: 'sides', name: 'Players', words: [1, 2, 3, 4, 5].map((n) => `${n} a side`), get: () => clamp(s.sides, 1, 5) - 1, set: (v) => host.does(v + 1 > s.sides ? 'more' : 'fewer'), arrows: ['fewer', 'more'], small: true }] : []),
          A('team', 'Switch team', does('team'), { small: true }), A('invite', copied || 'Copy invite link', invite, { small: true }), A('leave', 'Leave', does('leave', 'back'), { small: true }),
        ],
      };
    }
    if (pg === 'pause') return { head: g.practice ? 'Practice' : 'Paused', note: g.role === 'alone' ? '' : `The match goes on.${g.line ? ` ${g.line}` : ''}`, items: [
      A('keep', 'Resume', resume), ...(g.role === 'alone' ? [A('again', 'Start again', () => { snd('start'); open = false; host.does('again'); draw(); })] : []),
      A('controls', 'Controls', go('controls'), { small: true, gap: true }), A('settings', 'Settings', go('settings'), { small: true }), A('title', 'Leave the match', does('title', 'back'), { small: true }),
    ] };
    if (pg === 'over') {
      const [a, b] = g.score, won = a === b ? -1 : a > b ? 0 : 1;
      return {
        head: 'Full time', note: g.role === 'shown' ? `Waiting for ${esc(s.hostName || 'the host')}` : '',
        body: `<div class="score"><span class="dot" style="background:${kits[0].shirt}"></span>${letter(`${a} - ${b}`, { size: 62, drop: 0.12 })}<span class="dot" style="background:${kits[1].shirt}"></span></div><div class="result" style="--side:${won < 0 ? '#fff8ea' : kits[won].shirt}">${letter(won < 0 ? 'A draw' : `${kits[won].name}s win`, { size: 30 })}</div>`,
        items: g.role === 'shown' ? [A('title', 'Leave', does('title', 'back'))]
          : [A('again', 'Play again', does('again', 'start')), ...(g.role === 'host' ? [A('lobby', 'Back to the room', does('lobby'))] : []), ...(host.titled ? [A('title', g.role === 'host' ? 'Leave' : 'Menu', does('title', 'back'), { small: true })] : [])],
      };
    }
    if (pg === 'settings') return { head: 'Settings', vals: true, items: [
      { id: 'sound', name: 'Sound', slide: 'sound' }, { id: 'music', name: 'Music', slide: 'music' },
      { id: 'tune', name: 'Menu music', words: TUNES.map((t) => t[1]), get: () => clamp(SET.tune, 0, TUNES.length - 1), set: (v) => { SET.tune = v; }, wrap: true },
      { id: 'matchMusic', name: 'Match music', words: ['Off', ...tracks.map((t) => t[1])], get: () => (SET.matchMusic ? clamp(SET.track, 0, tracks.length - 1) + 1 : 0), set: (v) => { SET.matchMusic = v > 0; if (v > 0) SET.track = v - 1; }, wrap: true },
      { id: 'view', name: 'View', words: ['From the side', 'Wide', 'Behind you'], get: () => clamp(SET.view, 0, 2), set: (v) => { SET.view = v; }, wrap: true },
      { id: 'graphics', name: 'Graphics', words: GRAPHICS, get: () => clamp(SET.graphics, 0, GRAPHICS.length - 1), set: (v) => { SET.graphics = v; }, wrap: true },
      { id: 'full', name: 'Full screen', words: ['Off', 'On'], get: () => (document.fullscreenElement ? 1 : 0), set: (v) => { try { if (v) document.documentElement.requestFullscreen?.()?.catch?.(() => {}); else document.exitFullscreen?.()?.catch?.(() => {}); } catch { /* (not allowed just now) */ } }, live: true },
      back,
    ] };
    if (pg === 'controls') {
      const pad = SET.pad ?? hands.device === 'pad', T = pad ? PADS(make()) : KEYS;
      return {
        head: 'Controls', vals: true,
        body: `<div class="ctl">${T.map((col) => `<div class="keys">${col.map(([caps, what]) => `<b>${caps.map((c) => (c.startsWith('<') ? c : cap(c))).join('')}</b><span>${what}</span>`).join('')}</div>`).join('')}</div>`,
        items: [
          { id: 'pad', name: 'Shown for', words: ['Keyboard', 'Controller'], get: () => (pad ? 1 : 0), set: (v) => { SET.pad = Boolean(v); } },
          ...(pad ? [{ id: 'buttons', name: 'Buttons', words: MAKES, get: () => clamp(SET.buttons, 0, MAKES.length - 1), set: (v) => { SET.buttons = v; }, wrap: true }] : []),
          back,
        ],
      };
    }
    return { head: 'Credits', body: `<div class="credits">${credits}</div>`, items: [back] };
  }
  async function invite() {
    snd('choose');
    const r = await net.invite();
    copied = r ? (r.copied ? 'Link copied' : 'Copy this link') : 'No link'; link = r && !r.copied ? r.link : ''; draw();
    setTimeout(() => { copied = ''; link = ''; draw(); }, 4000);
  }
  function resume() { if (root() !== 'pause') return; snd('choose'); open = false; page = 'root'; draw(); host.resumed?.(); }

  // --- drawing ---
  const size = (it) => (it.small ? 21 : 31);
  function row(it, i) {
    let h = `<span class="nm">${letter(it.name, { size: size(it) })}</span>`;
    if (it.slide) { const t = clamp(SET[it.slide], 0, 1) * 100; h += `<span class="tr" data-tr="${i}"><i class="ln"></i><i class="fl" style="width:${t}%"></i><i class="bd" style="left:${t}%">${ballMark('100%')}</i></span><span class="num">${Math.round(SET[it.slide] * 10)}</span>`; }
    else if (it.words) {
      const v = it.get(), n = it.words.length, ends = n > 2 && !it.wrap, ar = (dir, i2) => `<span class="ar${ends && (dir < 0 ? v <= 0 : v >= n - 1) ? ' end' : ''}" data-dir="${dir}"${it.arrows ? ` data-do="${it.arrows[i2]}"` : ''}>${letter(dir < 0 ? '<' : '>', { size: size(it) * 0.62, wobble: 0 })}</span>`;
      h += `<span class="pk">${ar(-1, 0)}${letter(it.words[v] ?? '', { size: size(it) * 0.82 })}${ar(1, 1)}</span>`;
    }
    return h;
  }
  const put = (el, key, html) => { if (parts[key] !== html) { parts[key] = html; el.innerHTML = html; } };
  function place(moved = 0) {
    const el = rows.children[sel]; if (!el) { mark.style.opacity = 0; return; }
    mark.style.opacity = 1;
    mark.style.transform = `translateY(${el.offsetTop + el.offsetHeight / 2 - mark.offsetHeight / 2 - 1}px)`;
    if (moved) { rolled += moved * 200; rollin.style.transform = `rotate(${rolled}deg)`; mark.classList.remove('hop'); void mark.offsetWidth; mark.classList.add('hop'); }
  }
  function draw() {
    const pg = now(); up = pg;
    body.classList.toggle('ui', pg !== 'play'); body.classList.toggle('deep', pg !== 'main' && pg !== 'play');
    if (pg === 'play') { shownKey = ''; return; }
    let m = model(pg);
    if (sel < 0 || sel >= m.items.length || m.items[sel].off) { sel = Math.max(0, m.items.findIndex((it) => it.id === (m.first ?? '') && !it.off)); if (m.items[sel]?.off) sel = m.items.findIndex((it) => !it.off); }
    items = m.items; m = model(pg); items = m.items;   // (what is said under a page may depend on which line is chosen)
    const key = `${pg}|${items.map((it) => it.id).join(',')}`, fresh = key !== shownKey;
    if (fresh) {
      shownKey = key; cache = items.map(row);
      rows.innerHTML = items.map((it, i) => `<div class="it in${it.gap ? ' gap' : ''}" role="button" data-i="${i}" data-do="${it.id}" style="--i:${i}">${cache[i]}</div>`).join('');
    }
    items.forEach((it, i) => {
      const el = rows.children[i], h = fresh ? cache[i] : row(it, i);
      if (h !== cache[i] && !(drag && drag.i === i)) { cache[i] = h; el.innerHTML = h; }
      else if (drag && drag.i === i && it.slide) { const t = clamp(SET[it.slide], 0, 1) * 100; el.querySelector('.fl').style.width = `${t}%`; el.querySelector('.bd').style.left = `${t}%`; el.querySelector('.num').textContent = Math.round(SET[it.slide] * 10); cache[i] = ''; }
      el.classList.toggle('on', i === sel); el.classList.toggle('off', Boolean(it.off));
    });
    list.classList.toggle('vals', Boolean(m.vals));
    put(head, 'head', m.head ? letter(m.head, { size: 27 }) : ''); put(sub, 'sub', m.sub ?? ''); put(extra, 'body', m.body ?? ''); put(note, 'note', m.note ?? '');
    const deep = page !== 'root' || pg === 'pause' || pg === 'alone';
    shownMake = make(); shownDevice = hands.device;
    put(foot, 'foot', hands.device === 'pad'
      ? `<span>${glyph('move', shownMake)} Move</span><span>${glyph('choose', shownMake)} Choose</span>${deep ? `<span>${glyph('back', shownMake)} Back</span>` : ''}`
      : `<span>${cap('↑')}${cap('↓')} Move</span><span>${cap('Enter')} Choose</span>${deep ? `<span>${cap('Esc')} Back</span>` : ''}`);
    place();
  }

  // --- what the hands do ---
  const step = (dir) => { const n = items.length; if (!n) return; let i = sel; for (let k = 0; k < n; k++) { i = (i + dir + n) % n; if (!items[i].off) break; } if (i !== sel) { sel = i; snd('move', sel); draw(); place(dir); } };
  const pick = (i) => { if (i !== sel && items[i] && !items[i].off) { const dir = Math.sign(i - sel); sel = i; snd('move', sel); draw(); place(dir); } };
  function change(it, dir) {
    if (!it || it.off) return;
    if (it.slide) { const v = clamp(Math.round((SET[it.slide] + dir * 0.1) * 10) / 10, 0, 1); if (v === SET[it.slide]) return; SET[it.slide] = v; save(); host.set(it.slide); snd('set', v); }
    else if (it.words) {
      const n = it.words.length, was = it.get(), v = n === 2 || it.wrap ? (was + dir + n) % n : clamp(was + dir, 0, n - 1); if (v === was) return;
      it.set(v); save(); host.set(it.id); snd(n === 2 ? (v ? 'on' : 'off') : 'set', v / Math.max(1, n - 1));
    } else return;
    draw();
  }
  function choose(it) {
    if (!it) return;
    if (it.off) { snd('no'); return; }
    if (it.words) change(it, 1); else if (it.act) it.act();
  }
  function goBack() { if (up === 'play') return; if (page !== 'root') go('root')(); else if (up === 'pause') resume(); }
  addEventListener('keydown', (e) => {
    if (up === 'play' || !body.classList.contains('ui') || window.poster?.closed) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.code, known = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS', 'KeyA', 'KeyD', 'Enter', 'NumpadEnter', 'Space', 'Escape', 'Backspace'].includes(k);
    host.pressed(); if (hands.device !== 'keys') { hands.device = 'keys'; draw(); }
    if (!known) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat && !k.startsWith('Arrow')) return;
    if (k === 'ArrowUp' || k === 'KeyW') step(-1);
    else if (k === 'ArrowDown' || k === 'KeyS') step(1);
    else if (k === 'ArrowLeft' || k === 'KeyA') change(items[sel], -1);
    else if (k === 'ArrowRight' || k === 'KeyD') change(items[sel], 1);
    else if (k === 'Escape' || k === 'Backspace') goBack();
    else choose(items[sel]);
  }, true);
  const at = (e) => { const el = e.target.closest?.('.it'); return el && rows.contains(el) ? Number(el.dataset.i) : -1; };
  const slideTo = (e) => { const r = drag.el.getBoundingClientRect(), v = clamp(Math.round(((e.clientX - r.left) / r.width) * 10) / 10, 0, 1), it = items[drag.i]; if (v !== SET[it.slide]) { SET[it.slide] = v; save(); host.set(it.slide); snd('set', v); draw(); } };
  rows.addEventListener('pointermove', (e) => { if (drag) { slideTo(e); return; } const i = at(e); if (i >= 0) pick(i); });
  rows.addEventListener('pointerdown', (e) => {
    host.pressed(); if (hands.device !== 'keys') { hands.device = 'keys'; draw(); }
    const tr = e.target.closest?.('.tr'); if (!tr) return;
    const i = Number(tr.dataset.tr); sel = i; drag = { i, el: tr }; try { tr.setPointerCapture(e.pointerId); } catch { /* (no matter) */ } slideTo(e); draw();
  });
  for (const kind of ['pointerup', 'pointercancel']) rows.addEventListener(kind, () => { if (drag) { drag = null; shownKey = ''; draw(); } });
  rows.addEventListener('click', (e) => {
    const i = at(e); if (i < 0 || e.target.closest('.tr')) return;
    if (i !== sel && !items[i]?.off) { sel = i; draw(); }
    const ar = e.target.closest('.ar'); if (ar) change(items[i], Number(ar.dataset.dir)); else choose(items[i]);
  });
  addEventListener('resize', () => place());
  document.addEventListener('fullscreenchange', () => draw());

  /** Once a frame: a pad works the menu too. */
  function frame(dt) {
    if (up === 'play' || window.poster?.closed) { padWas.fill(true); return; }
    const p = padInUse();
    // (what is shown follows the hands: the keys or a pad, and whose pad)
    if (hands.device !== shownDevice || make() !== shownMake) draw();
    if (!p) { padWas.fill(false); return; }
    const held = (i) => Boolean(p.buttons[i]?.pressed), hit = (i) => held(i) && !padWas[i];
    if (p.buttons.some((b, i) => i < 16 && b.pressed) || Math.hypot(p.axes[0] ?? 0, p.axes[1] ?? 0) > 0.5) { host.pressed(); if (hands.device !== 'pad') { hands.device = 'pad'; draw(); } }
    const y = (held(13) ? 1 : 0) - (held(12) ? 1 : 0) || (Math.abs(p.axes[1] ?? 0) > 0.55 ? Math.sign(p.axes[1]) : 0);
    const x = (held(15) ? 1 : 0) - (held(14) ? 1 : 0) || (Math.abs(p.axes[0] ?? 0) > 0.55 ? Math.sign(p.axes[0]) : 0);
    // (held, a way goes on being taken: after a moment, and then steadily)
    const dir = y ? y * 2 : x, take = () => { if (y) step(y); else change(items[sel], x); };
    if (dir !== padDir) { padDir = dir; padHeld = 0; if (dir) take(); }
    else if (dir) { padHeld += dt; if (padHeld > 0.42) { padHeld -= 0.11; take(); } }
    if (hit(0)) choose(items[sel]); else if (hit(1)) goBack(); else if (hit(9) && up === 'pause') resume();
    for (let i = 0; i < 16; i++) padWas[i] = held(i);
  }

  return {
    draw, frame,
    /** Whether a page is up (anything but a match being played with nothing over it). */
    get up() { return up !== 'play'; },
    get page() { return up; },
    get device() { return hands.device; },
    /** Over a match: the menu, asked for (and away again). */
    toggle() { const r = root(); if (r === 'play') { open = true; page = 'root'; sel = -1; padWas.fill(true); snd('open'); draw(); } else if (r === 'pause') { if (page !== 'root') go('root')(); else resume(); } },
    /** What a test would press: the line called `id`. */
    press(id) { const i = items.findIndex((it) => it.id === id); if (i >= 0) { sel = i; choose(items[i]); } return i >= 0; },
  };
}
