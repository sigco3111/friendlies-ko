// The loading picture: the pitch exactly as the title first shows it (the players at their kick-off, the title's own
// camera), so that when the real pitch is ready it takes the picture's place without a jump. Writes public/ui/pitch.jpg.
// Make it again whenever the place, the players or the title's camera change; then build again.
//   node tools/still.mjs
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const root = resolve(fileURLToPath(import.meta.url), '..', '..');
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:5560/?still');
  await page.waitForFunction(() => window.lab?.ready && window.lab.poster.closed === false, null, { timeout: 90000 });
  await page.addStyleTag({ content: '#ui, #load { display: none !important; } #view canvas { filter: none !important; }' });
  await page.waitForTimeout(700);
  mkdirSync(resolve(root, 'public/ui'), { recursive: true });
  await page.screenshot({ path: resolve(root, 'public/ui/pitch.jpg'), quality: 90 });
  console.log('pitch.jpg');
} finally { await browser.close(); }
