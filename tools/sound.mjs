// The game's sound, with nobody listening (the browser is muted): that every recording is fetched and opens, that
// the sound begins at a press, and what is played, and how often, in a minute and a half of a match the bots play.
// It cannot say how any of it sounds: only that it is there, and when.
//   node tools/sound.mjs
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const problems = [], missing = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message.slice(0, 300) + ' ' + (e.stack ?? '').split('\n').slice(1, 3).join(' | ').slice(0, 240)));
  page.on('response', (r) => { if (r.status() >= 400 && /sound\//.test(r.url())) missing.push(r.url().split('/').pop()); });
  await page.goto('http://127.0.0.1:5560/?capture&watch&sides=2');
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });
  await page.evaluate(() => window.lab.sound.unlock());
  await page.waitForFunction(() => window.lab.sound.ready, null, { timeout: 30000 });
  const told = await page.evaluate(async () => {
    const L = window.lab;
    for (let i = 0; i < 90 * 60; i++) L.step(1 / 60, 1);
    const tell = [L.sound.toggleMusic(), L.sound.toggleMusic(), L.sound.nextTrack(), L.sound.nextTrack(), L.sound.nextTrack(), L.sound.toggleAll(), L.sound.toggleAll()];
    await new Promise((r) => setTimeout(r, 1500));
    const tune = [...document.querySelectorAll('audio')];
    return { counts: L.sound.counts, score: L.match.score.join('-'), tell };
  });
  const c = told.counts, names = Object.keys(c).sort((a, b) => c[b] - c[a]);
  console.log(`in 90 seconds of a match (${told.score}):`);
  console.log(names.map((n) => `  ${n.padEnd(9)} ${String(c[n]).padStart(4)}`).join('\n'));
  console.log('the keys say: ' + told.tell.join(' | '));
  console.log(missing.length ? `NOT FOUND: ${[...new Set(missing)].join(', ')}` : 'every recording asked for was found');
  const real = problems.filter((p) => !/deprecated|404|glTexStorage/.test(p));
  console.log(real.length ? 'problems:\n' + [...new Set(real)].join('\n') : 'no errors');
} finally { await browser.close(); }
