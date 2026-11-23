// The keys, the mouse and pads of each make, worked as a person would. Says ok or FAIL for each thing, and leaves
// pictures of the controls page for each make in shots/pads.
//   node tools/pads-check.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const OUT = 'shots/pads'; mkdirSync(OUT, { recursive: true });
// (the names browsers give these pads)
const IDS = {
  ps4: 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)',
  ps5: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',
  xbox: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)',
  switch: 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)',
  other: 'Twin USB Joystick (STANDARD GAMEPAD Vendor: 0810 Product: 0001)',
};
const MORE = [
  ['54c-9cc-Wireless Controller', 'ps4'], ['054c-05c4-Wireless Controller', 'ps4'], ['DUALSHOCK 4 Wireless Controller Extended Gamepad', 'ps4'], ['054c-0ce6-DualSense Wireless Controller', 'ps5'],
  ['Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', 'xbox'], ['xinput', 'xbox'], ['045e-02ea-Xbox One S Controller', 'xbox'], ['Xbox Wireless Controller Extended Gamepad', 'xbox'],
  ['Joy-Con L+R (STANDARD GAMEPAD Vendor: 057e Product: 200e)', 'switch'], ['8BitDo Pro 2 (STANDARD GAMEPAD Vendor: 2dc8 Product: 6003)', 'other'], ['', 'other'],
];
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  // (pretend pads, which the page takes for real ones: window.__pads says which are plugged in and what is held)
  await ctx.addInitScript((ids) => {
    window.__pads = Object.entries(ids).map(([make, id], index) => ({ make, id, index, on: false, buttons: {}, axes: [0, 0, 0, 0] }));
    navigator.getGamepads = () => window.__pads.map((p) => (p.on ? { id: p.id, index: p.index, connected: true, mapping: 'standard', axes: p.axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: Boolean(p.buttons[i]), value: p.buttons[i] ? 1 : 0 })) } : null));
  }, IDS);
  const page = await ctx.newPage(), bad = [];
  page.on('pageerror', (e) => bad.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); });
  const wait = (ms) => page.waitForTimeout(ms), ev = (f, a) => page.evaluate(f, a);
  const plug = (make, on = true) => ev(([m, o]) => { window.__pads.find((p) => p.make === m).on = o; }, [make, on]);
  const pad = async (make, b, ms = 90) => { await ev(([m, n]) => { window.__pads.find((p) => p.make === m).buttons[n] = true; }, [make, b]); await wait(ms); await ev(([m, n]) => { window.__pads.find((p) => p.make === m).buttons[n] = false; }, [make, b]); await wait(110); };
  const state = () => ev(() => ({ page: window.lab.menu.page, device: window.lab.pads.hands.device, make: window.lab.pads.make(), foot: document.getElementById('foot').innerHTML, ctl: document.querySelector('.ctl')?.innerHTML ?? '', hint: document.getElementById('hint').innerHTML, on: document.querySelector('#rows .it.on')?.dataset.do ?? null }));
  const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
  await page.goto('http://127.0.0.1:5560/');
  await page.waitForFunction(() => window.lab?.ready && window.lab.poster.closed === false, null, { timeout: 90000 }); await wait(1300);
  await ev(() => { localStorage.removeItem('football-settings'); });

  // --- whose pad it is, from its name ---
  const told = await ev((list) => list.map(([id]) => window.lab.pads.makeOf(id)), [...Object.entries(IDS).map(([m, id]) => [id, m]), ...MORE]);
  const want = [...Object.keys(IDS), ...MORE.map((x) => x[1])];
  check('each pad is known by its name', told.join() === want.join(), told.map((t, i) => (t === want[i] ? '' : `${i}: ${t} not ${want[i]}`)).filter(Boolean).join('; '));

  // --- the keys and the mouse ---
  await page.keyboard.press('ArrowDown'); await wait(150); let s = await state();
  check('with no pad: the keys are shown', s.device === 'keys' && s.foot.includes('Enter') && !s.foot.includes('svg'), s.device);
  await ev(() => window.lab.menu.press('controls')); await wait(300); s = await state();
  check('the controls page is the keys and mouse', s.page === 'controls' && s.ctl.includes('class="mse"') && s.ctl.includes('>E<') && !s.ctl.includes('class="pad"'));
  await shot('keys');

  // --- each make of pad ---
  const SIGNS = { ps4: ['Share', 'Options', 'R2', '#3f74d6'], ps5: ['Create', 'Options', 'R2', '#dc4038'], xbox: ['RT', '>A<', '>B<', '>X<'], switch: ['ZR', '>B<', '>A<', '>Y<'], other: ['Right trigger', 'Right middle', 'opacity="0.45"'] };
  let before = 'keys';
  for (const make of Object.keys(IDS)) {
    await plug(make); await pad(make, 12); await wait(150); s = await state();
    const miss = SIGNS[make].filter((t) => !s.ctl.includes(t));
    check(`${make}: pressed, it is the pad in use (it was ${before}), and its own buttons are shown`, s.device === 'pad' && s.make === make && miss.length === 0 && s.foot.includes('class="pad"'), `${s.device} ${s.make} missing ${miss.join(' ')}`);
    await shot(make); before = make;
  }
  // (all five are plugged in now: whichever is pressed is the one that is shown)
  await pad('xbox', 13); await wait(150); check('with several plugged in, the one last pressed is the one shown', (await state()).make === 'xbox');
  // --- set by hand ---
  await ev(() => { const r = document.querySelector('#rows [data-do=buttons]'); r.querySelector('.ar[data-dir="1"]').click(); }); await wait(200); s = await state();
  check('set to PlayStation by hand, an Xbox pad is shown as one', s.make === 'ps4' && s.ctl.includes('Share') && s.foot.includes('#3f74d6'), s.make);
  await ev(() => { const r = document.querySelector('#rows [data-do=buttons]'); r.querySelector('.ar[data-dir="-1"]').click(); }); await wait(200);
  check('and back to as the pad says', (await state()).make === 'xbox');
  await page.keyboard.press('ArrowUp'); await wait(150); s = await state();
  check('a key pressed: the keys are shown again', s.device === 'keys' && s.foot.includes('Enter') && s.ctl.includes('class="mse"'), s.device);
  await page.keyboard.press('Escape'); await wait(250);

  // --- in a match ---
  for (const m of ['ps5', 'switch', 'other']) await plug(m, false);
  await pad('ps4', 12); await wait(120);
  await ev(() => window.lab.menu.press('alone')); await wait(300); await ev(() => window.lab.menu.press('kick'));
  await page.waitForFunction(() => window.lab.game && window.lab.poster.closed === false, null, { timeout: 60000 }); await wait(1200);
  const me = () => ev(() => { const g = window.lab.game, p = g.match.players[g.you]; return { ...p.in, charge: p.charge?.kind ?? null }; });
  await ev(() => { window.__pads[0].axes[0] = 1; }); await wait(300); let i = await me();
  check('the stick moves the player', Math.hypot(i.mx, i.mz) > 0.8, JSON.stringify(i));
  await ev(() => { window.__pads[0].axes[0] = 0; }); await wait(200); s = await state();
  check('over the match, where the menu is is told with that pad\'s own button', s.hint.includes('Options') && s.hint.includes('Menu'), s.hint);
  await pad('xbox', 2); await wait(200); s = await state();
  check('another pad taken up: told with its button', s.make === 'xbox' && s.hint.includes('class="pad"') && !s.hint.includes('Options'), s.hint);
  // (the mouse)
  await page.mouse.move(700, 420); await page.mouse.down(); await wait(150); i = await me();
  check('the left mouse button passes', i.pass === true && i.shoot === false, JSON.stringify(i));
  await page.mouse.up(); await wait(120);
  await ev(() => { window.__menu = null; addEventListener('contextmenu', (e) => { setTimeout(() => { window.__menu = e.defaultPrevented; }, 0); }); });
  await page.mouse.down({ button: 'right' }); await wait(150); i = await me();
  check('the right mouse button shoots', i.shoot === true && i.pass === false, JSON.stringify(i));
  await page.mouse.up({ button: 'right' }); await wait(150); i = await me();
  check('and brings up no menu of the browser\'s', await ev(() => window.__menu) === true && i.shoot === false);
  s = await state(); check('the mouse used: the keys are what is told', s.device === 'keys' && s.hint.includes('Esc'), s.hint);
  await page.keyboard.down('KeyE'); await wait(120); i = await me(); await page.keyboard.up('KeyE');
  check('E slides', i.slide === true);
  await page.keyboard.down('KeyL'); await wait(120); i = await me(); await page.keyboard.up('KeyL');
  check('L slides too', i.slide === true);
  // (the button that brings up the menu is not a pass)
  const out = await page.locator('#out').boundingBox();
  if (out) { await page.mouse.move(out.x + out.width / 2, out.y + out.height / 2); await page.mouse.down(); await wait(100); i = await me(); await page.mouse.up(); await wait(250); check('a click on the menu button is not a pass, and brings up the menu', i.pass === false && (await state()).page === 'pause', JSON.stringify(i)); await page.keyboard.press('Escape'); await wait(250); }
  // (a click on a line of the menu is not a pass either, when it puts the menu away)
  await page.keyboard.press('Escape'); await wait(250);
  const r = await page.locator('#rows [data-do=keep] .nm').boundingBox(); await page.mouse.move(r.x + 20, r.y + r.height / 2); await page.mouse.down(); await page.mouse.up(); await wait(200); i = await me();
  check('resumed with a click: that click is not a pass', (await state()).page === 'play' && i.pass === false, JSON.stringify(i));
  // --- the pad in use goes ---
  await pad('ps4', 0); await wait(150); check('the pad taken up again', (await state()).device === 'pad');
  const c0 = await ev(() => window.lab.match.clock);
  await plug('ps4', false); await wait(400); s = await state();
  const c1 = await ev(() => window.lab.match.clock); await wait(600); const c2 = await ev(() => window.lab.match.clock);
  check('the pad in use unplugged: the menu comes up, the match is held, and the keys are shown', s.page === 'pause' && s.device === 'keys' && c1 === c2 && s.foot.includes('Enter'), `${s.page} ${s.device} ${c0.toFixed(2)} ${c1.toFixed(2)} ${c2.toFixed(2)}`);
  await plug('ps4'); await pad('ps4', 9); await wait(300); s = await state();
  check('plugged back in, its menu button resumes', s.page === 'play' && s.device === 'pad', `${s.page} ${s.device}`);
  check('nothing went wrong on the page', bad.length === 0, bad.slice(0, 3).join(' | '));
} finally { await browser.close(); }
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
