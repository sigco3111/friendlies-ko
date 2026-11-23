// Clean pictures of the game for its cover to be made from (nothing written over them, nobody marked as yours):
// a slide tackle from close and low, the whole place from the side, and the low view the title has.
//   node tools/cover-stills.mjs      -> shots/cover/*.png, 2560 x 1440
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const OUT = 'shots/cover'; mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
const BARE = '#hud, #hint, #cam, #toast, #power, #score, #clock, #out, #ui { display: none !important; }';
try {
  const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 } });
  const open = async (how) => { const page = await ctx.newPage(); await page.goto(`http://127.0.0.1:5560/?capture&quality=high${how}`); await page.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 }); await page.addStyleTag({ content: BARE }); await page.evaluate(() => { window.lab.view.nobody = true; }); return page; };
  // --- the tackle: he has the ball, the slide comes in from behind him, and he goes over it ---
  for (const [name, far, off] of [['tackle', -3, 0], ['tackle-front', 3, 15]]) {
    const page = await open('&sides=1');
    await page.evaluate(([far, off]) => {
      const L = window.lab, m = L.match, [him, me] = m.players, still = { mx: 0, mz: 0, sprint: false, pass: false, shoot: false, slide: false };
      L.bots[0] = L.bots[1] = { think() {} };
      L.go = (n, mine = {}) => { for (let i = 0; i < n; i++) { Object.assign(him.in, still, { mz: 0 }); Object.assign(me.in, still, mine); L.step(1 / 60, 1); } };
      L.go(230);
      me.body.setTranslation({ x: m.ball.x + far, y: me.body.translation().y, z: m.ball.z }, true);
      me.yaw = (far < 0 ? Math.PI / 2 : -Math.PI / 2) + (off * Math.PI) / 180;
      L.go(1);
      L.see = () => { const c = L.view.camera, x = (me.x + him.x) / 2, z = (me.z + him.z) / 2; c.position.set(x - 1.4, 1.05, z + 5.2); c.fov = 34; c.updateProjectionMatrix(); c.lookAt(x, 1.0, z); L.view.render(); };
    }, [far, off]);
    for (let i = 0; i < 9; i++) {
      await page.evaluate(([n, first]) => { window.lab.go(n, first ? { slide: true } : {}); window.lab.see(); }, [i === 0 ? 10 : 5, i === 0]);
      await page.waitForTimeout(120); await page.screenshot({ path: `${OUT}/${name}-${i}.png` });
    }
    await page.close();
  }
  // --- the place, whole, with a match on ---
  { const page = await open('&sides=5&wide'); await page.evaluate(() => { window.lab.step(1 / 60, 420); }); await page.waitForTimeout(200); await page.screenshot({ path: `${OUT}/place.png` }); await page.close(); }
  // --- as the title sees it: low, by the court ---
  { const page = await open('&sides=3'); for (const [i, n] of [[0, 200], [1, 260], [2, 300]]) { await page.evaluate((k) => { window.lab.view.setMode('title'); window.lab.step(1 / 60, k); }, n); await page.waitForTimeout(200); await page.screenshot({ path: `${OUT}/low-${i}.png` }); } await page.close(); }
} finally { await browser.close(); }
console.log(`in ${OUT}`);
