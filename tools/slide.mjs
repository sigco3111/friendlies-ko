// One tackle seen from close by, a few frames at a time, to check by eye that the leg goes to the ball and that
// what is drawn is what happens: someone has the ball, you go in from `far` metres, facing a line `off` degrees
// to one side of it.
//   node tools/slide.mjs [--kind slide|foot] [--far 3] [--off 20] [--run] [--every 3] [--frames 11] [--name slide] [--top]
// (--far -3 goes in from behind him, which takes the man: for looking at a fall)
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
const W = 480, H = 360, name = flag('name', 'slide'), files = [], set = { kind: flag('kind', 'slide'), far: Number(flag('far', 3)), off: Number(flag('off', 20)), run: args.includes('--run'), top: args.includes('--top') };
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message.slice(0, 300) + ' ' + (e.stack ?? '').split('\n').slice(1, 3).join(' | ').slice(0, 300)));
  await page.goto('http://127.0.0.1:5560/?capture&sides=1');
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 60000 });
  await page.addStyleTag({ content: '#hud, #hint, #cam, #toast, #power, #score, #clock { display: none !important; }' });
  await page.evaluate((set) => {
    const L = window.lab, m = L.match, [him, me] = m.players, still = { mx: 0, mz: 0, sprint: false, pass: false, shoot: false, slide: false };
    // (nobody is at the controls but this)
    L.bots[0] = L.bots[1] = { think() {} };
    L.go = (n, mine = {}) => { for (let i = 0; i < n; i++) { Object.assign(him.in, still, set.run ? { mz: 1 } : {}); Object.assign(me.in, still, mine); L.step(1 / 60, 1); } };
    for (let i = 0; i < 200; i++) { Object.assign(him.in, still); Object.assign(me.in, still); L.step(1 / 60, 1); }
    L.go(30);
    me.body.setTranslation({ x: m.ball.x + set.far, y: me.body.translation().y, z: m.ball.z }, true);
    me.yaw = (set.far < 0 ? Math.PI / 2 : -Math.PI / 2) + (set.off * Math.PI) / 180;   // (a `far` below nothing: from behind him)
    L.go(1);
    // (the picture: from close by, a little above, the two of them and the ball in it)
    L.see = () => {
      const c = L.view.camera, x = (me.x + m.ball.x) / 2, z = (me.z + m.ball.z) / 2;
      if (set.top) c.position.set(x, 6.5, z + 0.01); else c.position.set(x + 0.6, 2.3, z + 4.2);
      c.fov = 38; c.updateProjectionMatrix(); c.lookAt(x, 0.4, z); L.view.render();
    };
  }, set);
  const shot = async () => { await page.evaluate(() => window.lab.see()); const f = resolve(out, `.${name}-${files.length}.png`); await page.screenshot({ path: f }); files.push(f); };
  const every = Number(flag('every', 3)), told = [];
  await shot();
  for (let i = 0; i < Number(flag('frames', 11)); i++) {
    told.push(await page.evaluate(([n, first, kind]) => {
      const L = window.lab, m = L.match, me = m.players[1];
      L.go(n, first ? (kind === 'slide' ? { slide: true } : { shoot: true }) : {});
      const d = me.foot ? Math.hypot(m.ball.x - me.foot.x, m.ball.y - me.foot.y, m.ball.z - me.foot.z) : null;
      return `${me.state}${me.won ? ' WON' : ''} boot-ball ${d === null ? '-' : d.toFixed(2)} body-ball ${Math.hypot(m.ball.x - me.x, m.ball.z - me.z).toFixed(2)} owner ${m.ball.owner}`;
    }, [every, i === 0, set.kind]));
    await shot();
  }
  console.log(told.map((t, i) => `${i + 1}: ${t}`).join('\n'));
  if (problems.length) console.log('problems:\n' + [...new Set(problems)].slice(0, 10).join('\n'));
} finally { await browser.close(); }
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap((f) => ['-i', f]), '-filter_complex', `xstack=inputs=${files.length}:layout=${files.map((_, i) => `${(i % 4) * W}_${Math.floor(i / 4) * H}`).join('|')}`, resolve(out, `${name}.png`)]);
console.log(`${name}.png: every ${flag('every', 3)} steps, left to right, top to bottom`);
