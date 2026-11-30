// Stills of a match played by itself (a bot on your player too), to check by eye what is drawn: the same moments
// from the side and from behind your player, and the moments worth seeing (someone sent flying, a goal).
//   node tools/look.mjs [--sides 2] [--size 800x450] [--name look]
// Runs dist/ as served at http://127.0.0.1:5560/ (npm run serve), headless and muted, with the clock stepped by hand.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..'), out = resolve(here, 'shots/work');
const args = process.argv.slice(2), flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const [W, H] = flag('size', '800x450').split('x').map(Number), name = flag('name', 'look'), files = [];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message.slice(0, 300) + ' ' + (e.stack ?? '').split('\n').slice(1, 3).join(' | ').slice(0, 300)));
  await page.goto(`http://127.0.0.1:5560/?capture&watch&sides=${flag('sides', 2)}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 60000 });
  const shot = async (label) => { const f = resolve(out, `.${name}-${files.length}.png`); await page.screenshot({ path: f }); files.push(f); console.log(`${files.length}: ${label}`); };
  const both = async (label) => { for (const mode of ['side', 'behind']) { await page.evaluate((mode) => { const L = window.lab; L.view.setMode(mode); L.view.draw(0); }, mode); await shot(`${label}, ${mode}`); } };
  // steps on until something is so (or a time is up), and says whether it came
  const until = (what, most = 40) => page.evaluate(([what, most]) => {
    const L = window.lab, m = L.match, test = { flying: () => m.players.some((p) => p.state === 'down' && p.t < 0.85 && p.t > 0.5), sliding: () => m.players.some((p) => p.state === 'slide'), goal: () => m.phase === 'goal' && m.t < 2.2, shooting: () => m.players.some((p) => p.charge?.kind === 'shoot' && p.charge.t > 0.15), passing: () => m.ball.owner < 0 && m.ball.to >= 0 }[what];
    for (let i = 0; i < most * 60; i++) { L.step(1 / 60, 1); if (test()) return true; }
    return false;
  }, [what, most]);
  await page.evaluate(() => window.lab.step(1 / 60, 30)); await both('the kick-off');
  await page.evaluate(() => window.lab.step(1 / 60, 150)); await both('in play');
  if (await until('passing')) await both('a pass on its way');
  if (await until('sliding')) { await page.evaluate(() => window.lab.step(1 / 60, 9)); await both('a slide'); }
  if (await until('flying')) await both('someone sent flying');
  if (await until('goal', 90)) await both('a goal');
  console.log(await page.evaluate(() => { const m = window.lab.match; return `score ${m.score.join('-')}, clock ${m.clock.toFixed(0)} s`; }));
  if (problems.length) console.log('problems:\n' + [...new Set(problems)].slice(0, 10).join('\n'));
} finally { await browser.close(); }
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap((f) => ['-i', f]), '-filter_complex', `xstack=inputs=${files.length}:layout=${files.map((_, i) => `${(i % 2) * W}_${Math.floor(i / 2) * H}`).join('|')}`, resolve(out, `${name}.png`)]);
console.log(`${name}.png: left column from the side, right column from behind your player`);
