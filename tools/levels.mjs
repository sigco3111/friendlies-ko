// The same moment of a match at each level of graphics, for looking at them side by side: shots/levels/<level>-<view>.png
//   node tools/levels.mjs [--w 1600] [--h 900]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const arg = (name, d) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? d : process.argv[i + 1]; };
const W = Number(arg('w', 1600)), H = Number(arg('h', 900)), OUT = 'shots/levels'; mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  for (const q of ['high', 'medium', 'low']) for (const [name, how] of [['near', ''], ['wide', '&wide'], ['behind', '&view=behind']]) {
    const page = await ctx.newPage();
    await page.goto(`http://127.0.0.1:5560/?capture&sides=3&quality=${q}${how}`);
    await page.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
    await page.evaluate(() => { window.lab.step(1 / 60, 420); }); await page.waitForTimeout(200);
    await page.screenshot({ path: `${OUT}/${q}-${name}.png` }); await page.close();
  }
} finally { await browser.close(); }
console.log(`in ${OUT}`);
