// The poster, the title and every page of the menu, to look at: stills into shots/menus/ (or the folder given).
//   node tools/menus.mjs [folder] [--size 1600x900]
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const args = process.argv.slice(2), sizeAt = args.indexOf('--size'), [w, h] = (sizeAt >= 0 ? args[sizeAt + 1] : '1600x900').split('x').map(Number);
const out = resolve(fileURLToPath(import.meta.url), '..', '..', 'shots', args[0] && !args[0].startsWith('--') ? args[0] : 'menus'); mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: w, height: h } }), bad = [];
  page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
  page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); });
  page.on('pageerror', (e) => bad.push(String(e)));
  const shot = async (name) => { await page.screenshot({ path: resolve(out, `${name}.jpg`), quality: 88 }); console.log(name); };
  const press = (id) => page.evaluate((id) => window.lab.menu.press(id), id);
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto('http://127.0.0.1:5560/?hold=900', { waitUntil: 'commit' });
  await wait(700); await shot('01-load-a'); await wait(1300); await shot('02-load-b');
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });
  await shot('03-load-in'); await wait(350); await shot('04-opening'); await wait(1600); await shot('05-title');
  await page.keyboard.press('ArrowDown'); await wait(350); await shot('06-title-moved'); await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter'); await wait(600); await shot('07-alone');
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowRight'); await wait(300); await shot('08-alone-sides');
  await page.keyboard.press('Escape'); await wait(400);
  await press('settings'); await wait(600); await shot('09-settings');
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight'); await wait(300); await shot('10-settings-tune');
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowRight');
  await press('back'); await wait(300); await press('controls'); await wait(600); await shot('11-controls');
  await press('pad'); await wait(300); await shot('12-controls-pad'); await press('pad');
  await press('back'); await wait(300); await press('credits'); await wait(600); await shot('13-credits');
  await press('back'); await wait(300); await press('alone'); await wait(300); await press('kick');
  await wait(250); await shot('14-curtain');
  await page.waitForFunction(() => window.lab.game && !window.lab.poster.closed, null, { timeout: 60000 }); await wait(1800); await shot('15-match');
  await page.keyboard.press('Escape'); await wait(600); await shot('16-pause');
  await press('keep'); await wait(300);
  await page.evaluate(() => { window.lab.match.score[0] = 3; window.lab.match.score[1] = 1; window.lab.match.clock = 0.4; }); await wait(1600); await shot('17-full-time');
  await press('title'); await page.waitForFunction(() => window.lab.title && !window.lab.poster.closed, null, { timeout: 60000 }); await wait(1500); await shot('18-title-again');
  console.log('counts ' + JSON.stringify(await page.evaluate(() => window.lab.uis.counts)));
  console.log(bad.length ? 'PROBLEMS\n' + [...new Set(bad)].join('\n') : 'no errors');
} finally { await browser.close(); }
