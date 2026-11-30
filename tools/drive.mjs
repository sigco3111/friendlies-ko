// Checks that the person at the controls can play, in both views: that pushing the stick up the screen and then
// toward goal takes their player that way, that a held pass reaches a team-mate, that a shot leaves their foot,
// and that a slide puts them on the ground. Prints what happened; a still of each view is kept in shots/work.
//   node tools/drive.mjs
// Runs dist/ as served at http://127.0.0.1:5560/ (npm run serve), headless and muted, with the clock stepped by hand.
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..'), out = resolve(here, 'shots/work');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
let failed = 0;
try {
  for (const mode of ['side', 'behind']) {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.on('pageerror', (e) => { failed++; console.log('pageerror: ' + e.message.slice(0, 300)); });
    await page.goto(`http://127.0.0.1:5560/?capture&view=${mode}`);
    await page.waitForFunction(() => window.lab?.ready, null, { timeout: 60000 });
    const told = await page.evaluate((mode) => {
      const L = window.lab, m = L.match, me = m.players[0], out = [], seen = {};
      const press = (s, frames) => { L.input.override = () => ({ sx: 0, sy: 0, sprint: false, pass: false, shoot: false, slide: false, view: false, again: false, any: true, ...s }); for (let i = 0; i < frames; i++) { L.step(1 / 60, 1); for (const e of m.events) seen[e.what] = (seen[e.what] ?? 0) + 1; } };
      // (the others stand still for this, so that what happens is your doing)
      for (let i = 1; i < L.bots.length; i++) L.bots[i] = { think() { Object.assign(m.players[i].in, { mx: 0, mz: 0, sprint: false, pass: false, shoot: false, slide: false }); } };
      const orig = m.events.splice.bind(m.events);
      press({}, 90);
      // toward goal: to the right of the screen from the side, up the screen from behind
      const x0 = me.x, toGoal = mode === 'side' ? { sx: 1 } : { sy: 1 };
      press({ ...toGoal, sprint: true }, 60);
      const front = (m.ball.x - me.x) * Math.sin(me.yaw) + (m.ball.z - me.z) * Math.cos(me.yaw);
      out.push(`ran toward goal ${(me.x - x0).toFixed(1)} m in a second, ball ${m.ball.owner === 0 ? 'at his feet' : 'LOST'}, ${front > 0.5 ? 'in front of him' : 'NOT IN FRONT (' + front.toFixed(2) + ')'}`);
      // turned right round: the ball comes round with him
      const back = mode === 'side' ? { sx: -1 } : { sy: -1 };
      press({ ...back }, 40);
      const front2 = (m.ball.x - me.x) * Math.sin(me.yaw) + (m.ball.z - me.z) * Math.cos(me.yaw);
      out.push(`turned right round: ball ${m.ball.owner === 0 ? 'still his' : 'LOST'}, ${front2 > 0.5 ? 'in front of him' : 'NOT IN FRONT (' + front2.toFixed(2) + ')'}`);
      press({ ...toGoal }, 40);
      // a pass, held a third of a second, with the stick toward his team-mate
      const mate = m.players[1], dx = mate.x - me.x, dz = mate.z - me.z, d = Math.hypot(dx, dz);
      const [fx, fz] = L.view.steer(0, 1), [rx, rz] = L.view.steer(1, 0), stick = { sx: (dx * rx + dz * rz) / d, sy: (dx * fx + dz * fz) / d };
      press({ ...stick, pass: true }, 20); press({ ...stick }, 2);
      for (let i = 0; i < 90 && m.ball.owner !== 1; i++) press({}, 1);
      out.push(`pass ${m.ball.owner === 1 ? 'reached his team-mate' : 'DID NOT ARRIVE (ball with ' + m.ball.owner + ')'}`);
      // given it back, then a shot at goal
      m.putBall(me.x + 0.9, me.z); press({}, 20);
      const gx = m.L / 2 - me.x, gz = -me.z, gd = Math.hypot(gx, gz), aim = { sx: (gx * rx + gz * rz) / gd, sy: (gx * fx + gz * fz) / gd };
      press({ ...aim, shoot: true }, 30); press({ ...aim }, 2);
      const sp = Math.hypot(m.ball.vx, m.ball.vz);
      out.push(`shot left his foot at ${sp.toFixed(0)} m/s ${m.ball.vx > 0 ? 'toward goal' : 'THE WRONG WAY'}`);
      press({}, 120);
      out.push(`score ${m.score.join('-')}`);
      // a slide, with nobody near
      for (let i = 0; i < 200 && m.phase !== 'play'; i++) press({}, 1);
      m.putBall(m.players[1].x + 0.9, m.players[1].z); press({}, 20); press({ slide: true }, 2);
      out.push(`slide: ${me.state === 'slide' ? 'on the ground' : 'DID NOTHING (' + me.state + ')'}`);
      press({}, 100);
      out.push(`then back up: ${me.state}`);
      return out.join('\n');
    }, mode);
    console.log(`--- ${mode} ---\n${told}`);
    if (/[A-Z]{4,}/.test(told)) failed++;
    await page.evaluate(() => { window.lab.input.override = null; });
    await page.screenshot({ path: resolve(out, `view-${mode}.png`) });
    await page.close();
  }
} finally { await browser.close(); }
process.exit(failed ? 1 : 0);
