// The title, to look at (where there is no online play its two online buttons are off). Writes shots/work/title.png.
//   node tools/title.mjs
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), bad = [];
  page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
  await page.goto(process.argv[2] ?? 'http://127.0.0.1:5560/');
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: resolve(fileURLToPath(import.meta.url), '..', '..', 'shots/work/title.png') });
  console.log('title.png' + (bad.length ? '\n' + bad.join('\n') : ''));
} finally { await browser.close(); }
