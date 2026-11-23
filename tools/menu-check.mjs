// The menus, worked as a person would: with the keys, the mouse and a pretend pad. Says ok or FAIL for each thing.
//   node tools/menu-check.mjs
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  // (a pretend pad, which the page takes for a real one: window.__pad says what is held)
  await ctx.addInitScript(() => { window.__pad = { buttons: {}, axes: [0, 0, 0, 0] }; navigator.getGamepads = () => [{ connected: true, mapping: 'standard', axes: window.__pad.axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: Boolean(window.__pad.buttons[i]), value: window.__pad.buttons[i] ? 1 : 0 })) }]; });
  const page = await ctx.newPage(), bad = [];
  page.on('pageerror', (e) => bad.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); });
  const wait = (ms) => page.waitForTimeout(ms), ev = (f, a) => page.evaluate(f, a);
  const kept = () => ev(() => JSON.parse(localStorage.getItem('football-settings') ?? '{}'));
  const soon = (f, ms = 5000) => page.waitForFunction(f, null, { timeout: ms }).then(() => true, () => false);
  const state = () => ev(() => ({ page: window.lab.menu.page, on: document.querySelector('#rows .it.on')?.dataset.do ?? null, ui: document.body.classList.contains('ui'), deep: document.body.classList.contains('deep'), game: window.lab.game?.role ?? null, title: Boolean(window.lab.title), poster: window.lab.poster.closed }));
  const pad = async (b, ms = 90) => { await ev((n) => { window.__pad.buttons[n] = true; }, b); await wait(ms); await ev((n) => { window.__pad.buttons[n] = false; }, b); await wait(90); };
  await page.goto('http://127.0.0.1:5560/');
  await page.waitForFunction(() => window.lab?.ready && window.lab.poster.closed === false, null, { timeout: 90000 }); await wait(1300);
  let s = await state();
  check('it begins at the title, with a match going on behind it', s.page === 'main' && s.title && !s.game && s.ui && !s.deep, JSON.stringify(s));
  check('the poster is gone', await ev(() => document.getElementById('load').style.display === 'none'));
  // --- keys ---
  await page.keyboard.press('ArrowDown'); await wait(120); const a = (await state()).on; await page.keyboard.press('ArrowUp'); await wait(120);
  check('the arrows go from line to line', a === 'controls' && (await state()).on === 'alone', a);
  check('the first press began the sound, and the music', await ev(() => window.lab.uis.counts.move >= 2) && await soon(() => window.lab.uis.playing));
  await page.keyboard.press('Enter'); await wait(250); s = await state();
  check('Enter on Play alone opens its page, on Kick off', s.page === 'alone' && s.on === 'kick' && s.deep, JSON.stringify(s));
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); const sides0 = (await kept()).sides ?? 2;
  await page.keyboard.press('ArrowRight'); await wait(120); const sides1 = (await kept()).sides;
  check('right on Players is one more a side, and is kept', sides1 === Math.min(5, sides0 + 1), `${sides0} -> ${sides1}`);
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Escape'); await wait(250); s = await state();
  check('Esc goes back to the title, on the line it came from', s.page === 'main' && s.on === 'alone', JSON.stringify(s));
  // --- the mouse ---
  const mid = async (sel) => { const r = await page.locator(sel).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  let [x, y] = await mid('#rows [data-do=settings] .nm'); await page.mouse.move(x, y); await wait(120);
  check('the mouse over a line chooses it', (await state()).on === 'settings');
  await page.mouse.click(x, y); await wait(300);
  check('a click opens it', (await state()).page === 'settings');
  const tr = await page.locator('#rows [data-do=sound] .tr').boundingBox();
  await page.mouse.move(tr.x + tr.width * 0.8, tr.y + tr.height / 2); await page.mouse.down(); await page.mouse.move(tr.x + tr.width * 0.3, tr.y + tr.height / 2, { steps: 6 }); await page.mouse.up(); await wait(150);
  const snd = (await kept()).sound;
  check('a setting is dragged along its line', Math.abs(snd - 0.3) < 0.051, String(snd));
  await page.mouse.click(tr.x + tr.width * 0.8, tr.y + tr.height / 2); await wait(120);
  check('and set by a click on it', Math.abs((await kept()).sound - 0.8) < 0.051);
  [x, y] = await mid('#rows [data-do=tune] .pk .ar:last-child'); await page.mouse.move(x, y); await wait(100); await page.mouse.click(x, y); await wait(400);
  check('the other piece of menu music is taken up', (await kept()).tune === 1 && await ev(() => window.lab.uis.playing));
  await page.mouse.click(x, y); await wait(150);
  // --- a pad ---
  await pad(1); await wait(250); s = await state();
  check('the pad: the right button goes back', s.page === 'main' && s.on === 'settings', JSON.stringify(s));
  check('and what the menu says under itself is for a pad now', await ev(() => document.getElementById('foot').querySelector('svg.pad') !== null));
  await pad(12); await pad(12); await wait(100);
  check('up twice is Play alone', (await state()).on === 'alone');
  await pad(0); await wait(250); await pad(0);
  await page.waitForFunction(() => window.lab.game && window.lab.poster.closed === false, null, { timeout: 60000 }); await wait(1300); s = await state();
  check('the bottom button, twice: a match alone', s.game === 'alone' && s.page === 'play' && !s.ui, JSON.stringify(s));
  check('the music stops for the match', await soon(() => !window.lab.uis.playing));
  const t0 = await ev(() => window.lab.match.clock); await wait(1500); const t1 = await ev(() => window.lab.match.clock);
  check('the match is played', t1 < t0 - 0.8, `${t0.toFixed(1)} -> ${t1.toFixed(1)}`);
  // --- the menu over a match ---
  await pad(9); await wait(300); s = await state();
  check('the right middle button: paused', s.page === 'pause' && s.on === 'keep', JSON.stringify(s));
  const c0 = await ev(() => window.lab.match.clock); await wait(1000); const c1 = await ev(() => window.lab.match.clock);
  check('alone, the match is held still meanwhile', c0 === c1, `${c0.toFixed(2)} ${c1.toFixed(2)}`);
  await pad(13); await pad(13); await pad(0); await wait(250);
  check('controls, from the pause', (await state()).page === 'controls' && await ev(() => document.querySelector('.ctl svg.pad') !== null));
  await pad(1); await wait(200); await pad(12); await pad(12); await wait(100); await ev(() => { window.__pad.buttons[0] = true; }); await wait(400);   // (held, as someone would who is slow to let go)
  s = await state(); const kicked = await ev(() => window.lab.match.players[0].charge ? 1 : 0);
  check('resumed with the bottom button: and that press is not a pass', s.page === 'play' && kicked === 0, JSON.stringify(s) + ' ' + kicked);
  await ev(() => { window.__pad.buttons[0] = false; }); await wait(150);
  await page.keyboard.press('Escape'); await wait(250); check('Esc pauses too', (await state()).page === 'pause');
  await page.keyboard.press('Escape'); await wait(250); check('and Esc again resumes', (await state()).page === 'play');
  // --- full time ---
  await ev(() => { window.lab.match.score[0] = 2; window.lab.match.clock = 0.3; }); await soon(() => window.lab.menu.page === 'over', 8000); await wait(300); s = await state();
  check('at full time its page comes by itself', s.page === 'over' && s.on === 'again', JSON.stringify(s));
  await page.keyboard.press('Enter'); await wait(400); s = await state();
  check('play again: nil-nil, and playing', s.page === 'play' && await ev(() => window.lab.match.score.join('-') === '0-0' && window.lab.match.phase !== 'over'), JSON.stringify(s));
  await page.keyboard.press('Escape'); await wait(200); await ev(() => window.lab.menu.press('title'));
  await page.waitForFunction(() => window.lab.title && window.lab.poster.closed === false, null, { timeout: 60000 }); await wait(1300); s = await state();
  check('leave the match: the title again, and its music', s.page === 'main' && !s.game && await soon(() => window.lab.uis.playing), JSON.stringify(s));
  // --- opened as Patch's test opens it, and as the tools do ---
  for (const how of ['patch-test=1', 'capture', 'play']) {
    const p2 = await ctx.newPage(); p2.on('pageerror', (e) => bad.push(how + ': ' + String(e)));
    await p2.goto(`http://127.0.0.1:5560/?${how}`); await p2.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });
    const r = await p2.evaluate(() => ({ game: window.lab.game?.role, ui: document.body.classList.contains('ui'), load: Boolean(document.getElementById('load')), block: window.__block?.ready }));
    check(`?${how}: straight into a match alone, nothing over it`, r.game === 'alone' && !r.ui && !r.load && r.block, JSON.stringify(r));
    await p2.close();
  }
  check('nothing went wrong on the page', bad.length === 0, [...new Set(bad)].join(' | ').slice(0, 600));
} finally { await browser.close(); }
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exitCode = fails ? 1 : 0;
