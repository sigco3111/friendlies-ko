// How long sound takes to come, as a person meets it for the first time: nothing kept from before, over a network
// of a given speed, the browser letting nothing be heard until something is pressed. Says, from the title being
// seen and from the first press: when the menu's own sounds can be played, when the music is playing and how loud;
// and from a match being seen: when its sounds can be played, and when all of them can.
//   node tools/sound-time.mjs [megabits a second, default 30] [http://127.0.0.1:5560/]
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const args = process.argv.slice(2), mbps = Number(args.find((a) => !a.startsWith('http')) ?? 30), url = args.find((a) => a.startsWith('http')) ?? 'http://127.0.0.1:5560/';
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--autoplay-policy=document-user-activation-required'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: mbps * 125000, uploadThroughput: 5 * 125000 });
  const t0 = Date.now(); await page.goto(url);
  await page.waitForFunction(() => window.lab?.ready && window.lab.poster.closed === false, null, { timeout: 240000 });
  const seen = Date.now(); console.log(`${mbps} Mbit/s, nothing kept: the title is seen after ${((seen - t0) / 1000).toFixed(1)} s`);
  const heard = () => page.evaluate(() => window.lab.uis.heard);
  console.log('before anything is pressed: ' + JSON.stringify(await heard()));
  await page.waitForTimeout(400);
  const pressed = Date.now(); await page.keyboard.press('ArrowDown');
  const first = await page.evaluate(() => window.lab.uis.counts);
  let menuAt = null, musicAt = null, loudAt = null, h;
  for (let i = 0; i < 400 && (menuAt === null || musicAt === null || loudAt === null); i++) {
    h = await heard(); const now = Date.now() - pressed;
    if (menuAt === null && h.ready) menuAt = now;
    if (musicAt === null && h.at > 0.02) musicAt = now;
    if (loudAt === null && h.at > 0.02 && h.level > h.full * 0.7) loudAt = now;
    await page.waitForTimeout(25);
  }
  console.log(`after the first press: the menu's sounds can be played after ${menuAt} ms (was that press itself heard: ${h.played > 0 ? 'yes' : 'no'}); the music is playing after ${musicAt} ms, and most of the way up after ${loudAt} ms  ${JSON.stringify(first)}`);
  await page.evaluate(() => window.lab.menu.press('alone')); await page.waitForTimeout(200); await page.evaluate(() => window.lab.menu.press('kick'));
  const asked = Date.now();
  await page.waitForFunction(() => window.lab.game && window.lab.poster.closed === false, null, { timeout: 240000 });
  const match = Date.now(); let someAt = null, allAt = null;
  for (let i = 0; i < 2400 && allAt === null; i++) {
    const s = await page.evaluate(() => ({ have: window.lab.sound.have, ready: window.lab.sound.ready })), now = Date.now() - match;
    if (someAt === null && s.have >= 10) someAt = now;
    if (s.ready) allAt = now;
    await page.waitForTimeout(25);
  }
  console.log(`a match: seen ${((match - asked) / 1000).toFixed(1)} s after it was asked for; its sounds can be played ${someAt} ms after it is seen, all of them (the street, the people) after ${allAt} ms`);
} finally { await browser.close(); }
