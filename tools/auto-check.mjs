// Graphics left to the game ('Auto'): that it stays high on a PC that keeps up, comes down a level at a time on one
// that cannot (the processor is slowed for it here), keeps what it found for next time, and that a picture is drawn
// once for each the screen shows, however many steps of the match were owed.
//   node tools/auto-check.mjs
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage(), bad = [];
  page.on('pageerror', (e) => bad.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); });
  const cdp = await ctx.newCDPSession(page);
  await page.goto('http://127.0.0.1:5560/?play&sides=5');
  await page.waitForFunction(() => window.lab?.ready && window.lab.game, null, { timeout: 120000 });
  await page.evaluate(() => { localStorage.removeItem('football-settings'); });
  await page.reload(); await page.waitForFunction(() => window.lab?.ready && window.lab.game, null, { timeout: 120000 });
  const q = () => page.evaluate(() => window.lab.view.quality);
  // (pictures and steps counted for a while)
  const count = (ms) => page.evaluate(async (t) => {
    const v = window.lab.view, m = window.lab.match, draw = v.draw, step = m.step; let draws = 0, steps = 0, frames = 0, on = true;
    v.draw = (...a) => { draws++; return draw.apply(v, a); }; m.step = (...a) => { steps++; return step.apply(m, a); };
    const tick = () => { if (!on) return; frames++; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    await new Promise((r) => setTimeout(r, t)); on = false; v.draw = draw; m.step = step;
    return { draws, steps, frames, per: frames / (t / 1000) };
  }, ms);
  await page.waitForTimeout(9000);
  check('a PC that keeps up stays high', await q() === 'high', await q());
  let c = await count(3000);
  check('at full pace: a picture for each the screen shows', Math.abs(c.draws - c.frames) <= 3, JSON.stringify(c));
  // (slowed until it cannot keep up)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 20 });
  await page.waitForTimeout(2500); c = await count(4000);
  check('slowed: still one picture for each the screen shows, with more steps than pictures', c.draws <= c.frames + 2 && c.steps > c.draws * 1.2, JSON.stringify(c));
  const seen = [await q()], t0 = Date.now();
  while (Date.now() - t0 < 40000 && seen.at(-1) !== 'low') { await page.waitForTimeout(1000); const now = await q(); if (now !== seen.at(-1)) seen.push(now); }
  check('slowed: it comes down a level at a time, to low', seen.join(' ') === 'high medium low' || seen.join(' ') === 'medium low', seen.join(' '));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.waitForTimeout(8000);
  check('it does not go back up by itself', await q() === 'low', await q());
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('football-settings') ?? '{}'));
  check('what it found is kept', kept.found === 'low' && kept.graphics === 0, JSON.stringify({ found: kept.found, graphics: kept.graphics }));
  await page.reload(); await page.waitForFunction(() => window.lab?.ready && window.lab.game, null, { timeout: 120000 });
  check('and is where it begins next time', await q() === 'low', await q());
  // (set by hand: that is what it is, and it is left alone)
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('football-settings')); s.graphics = 1; localStorage.setItem('football-settings', JSON.stringify(s)); });
  await page.reload(); await page.waitForFunction(() => window.lab?.ready && window.lab.game, null, { timeout: 120000 });
  check('set to high by hand: high', await q() === 'high', await q());
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 20 }); await page.waitForTimeout(12000);
  check('and left alone, however slow', await q() === 'high', await q());
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  check('nothing went wrong on the page', bad.length === 0, bad.slice(0, 3).join(' | '));
} finally { await browser.close(); }
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
