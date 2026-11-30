// A goal, seen: the ball is struck at the goal and the net takes it. Four moments, from close by the goal (or, with
// --game 1, as the game shows it). Writes shots/work/<name>.png.
//   node tools/goal.mjs [--name goal] [--speed 22] [--up 2] [--across 3] [--every 4]
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const flag = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : isNaN(Number(process.argv[i + 1])) ? process.argv[i + 1] : Number(process.argv[i + 1]); };
const out = resolve(fileURLToPath(import.meta.url), '..', '..', 'shots/work'), name = flag('name', 'goal'), W = 960, H = 600, files = [];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
try {
  const game = Boolean(flag('game', 0)), page = await browser.newPage({ viewport: game ? { width: 1920, height: 1080 } : { width: W, height: H } });
  const problems = [];
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message.slice(0, 300) + ' ' + (e.stack ?? '').split('\n').slice(1, 4).join(' | ').slice(0, 300)));
  await page.goto('http://127.0.0.1:5560/?capture&sides=2');
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });
  await page.addStyleTag({ content: '#hint { display: none !important; }' });
  for (const close of flag('game', 0) ? [false] : [true]) {
    await page.evaluate(([speed, up, across]) => {
      const L = window.lab, m = L.match; L.bots.forEach((b, i) => { L.bots[i] = { think() {} }; });
      if (m.phase === 'goal') L.step(1 / 60, 230);
      L.step(1 / 60, 100);
      for (let i = 0; i < 90; i++) { m.throwBall({ x: m.L / 2 - 2.2, y: 0.5, z: -across * 0.1 }, { x: 0, y: 0, z: 0 }); L.step(1 / 60, 1); }   // (so that the game's own view has come to it)
      m.throwBall({ x: m.L / 2 - 2.2, y: 0.5, z: -across * 0.1 }, { x: speed, y: up, z: across });
    }, [flag('speed', 22), flag('up', 2), flag('across', 3)]);
    for (let k = 0; k < 4; k++) {
      await page.evaluate(([close, n, FRONT]) => {
        const L = window.lab, v = L.view, m = L.match, TOP = !FRONT; L.step(1 / 60, n);
        if (close) { const c = v.camera; if (TOP) { c.position.set(m.L / 2 - 1.2, 7.5, 3.4); c.fov = 36; } else { c.position.set(m.L / 2 - 4.2, 1.5, 2.6); c.fov = 38; } c.updateProjectionMatrix(); c.lookAt(m.L / 2 + 1.2, 0.8, 0); v.render(); }
        return `ball ${(m.ball.x - m.L / 2).toFixed(2)} m behind the line, ${m.ball.net.toFixed(2)} m into the net, slow ${m.slow}`;
      }, [close, String(flag('at', '30,8,8,40')).split(',').map(Number)[k], Boolean(flag('front', 0))]).then((t) => console.log(t));
      const f = resolve(out, `.${name}-${files.length}.png`); await page.screenshot({ path: f, ...(game && !flag('full', 0) ? { clip: { x: 1920 - W, y: 330, width: W, height: H } } : {}) }); files.push(f);
    }
  }
  if (problems.length) console.log([...new Set(problems)].join('\n'));
} finally { await browser.close(); }
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap((f) => ['-i', f]), '-filter_complex', flag('full', 0) ? 'xstack=inputs=4:layout=0_0|1920_0|0_1080|1920_1080,scale=1920:-1' : `xstack=inputs=4:layout=0_0|${W}_0|0_${H}|${W}_${H}`, resolve(out, `${name}.png`)]);
console.log(`${name}.png`);
