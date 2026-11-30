// A first visit, as someone with an ordinary line and PC gets it: how much is fetched, and how long, until the title
// is there; and until a first match is. Nothing kept from before, the line and the processor slowed.
//   node tools/load.mjs [--mbit 30] [--slow 4]
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const arg = (name, d) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? d : process.argv[i + 1]; };
const mbit = Number(arg('mbit', 30)), slow = Number(arg('slow', 4));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } }), page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: mbit * 125000, uploadThroughput: 5 * 125000 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
  const got = new Map(), url = new Map(); let bytes = 0;
  cdp.on('Network.requestWillBeSent', (e) => url.set(e.requestId, e.request.url));
  cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; const u = (url.get(e.requestId) ?? '').split('/').slice(3).join('/').split('?')[0] || 'index.html'; const kind = u.startsWith('place/') ? 'place' : u.startsWith('players/') ? 'players' : u.startsWith('sound/music') ? 'music' : u.startsWith('sound/') ? 'sounds' : u.startsWith('assets/') ? 'code' : 'other'; got.set(kind, (got.get(kind) ?? 0) + e.encodedDataLength); });
  const mb = (n) => `${(n / 1e6).toFixed(1)} MB`, t0 = Date.now(), parts = () => [...got].map(([k, v]) => `${k} ${mb(v)}`).join(', ');
  await page.goto('http://127.0.0.1:5560/');
  await page.waitForFunction(() => document.body.classList.contains('ui') || window.lab?.ready, null, { timeout: 300000 });
  await page.waitForFunction(() => window.lab?.ready && window.lab.poster.closed === false, null, { timeout: 300000 });
  console.log(`at ${mbit} Mbit/s, the processor ${slow} times slower`);
  console.log(`  the title is there after ${((Date.now() - t0) / 1000).toFixed(1)} s, ${mb(bytes)} fetched (${parts()})`);
  await page.waitForTimeout(6000); const t1 = Date.now();
  await page.evaluate(() => window.lab.menu.press('alone')); await page.waitForTimeout(400); await page.evaluate(() => window.lab.menu.press('kick'));
  await page.waitForFunction(() => window.lab.game && window.lab.poster.closed === false, null, { timeout: 300000 });
  console.log(`  a first match ${((Date.now() - t1) / 1000).toFixed(1)} s after it is asked for; ${mb(bytes)} fetched by then (${parts()})`);
} finally { await browser.close(); }
