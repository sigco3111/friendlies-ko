// The mark over your player: how high each of the six stands (hair and all), where the mark's point is at its
// lowest, and a close picture of yours with the mark over it (mark.png).
//   node tools/mark.mjs
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 520, height: 640 } });
  const problems = [];
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message.slice(0, 300)));
  await page.goto('http://127.0.0.1:5560/?capture&sides=3');
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });
  await page.addStyleTag({ content: 'body > *:not(#view) { display: none !important; }' });
  const told = await page.evaluate(() => {
    const L = window.lab, v = L.view, m = L.match; L.bots.forEach((b, i) => { L.bots[i] = { think() {} }; });
    let low = 9; const arrow = v.scene.children.find((o) => o.isMesh && o.geometry.type === 'ConeGeometry');
    for (let i = 0; i < 120; i++) { L.step(1 / 60, 1); low = Math.min(low, arrow.position.y - 0.16); }
    v.resize(520, 640);
    const p = m.players[0], c = v.camera, a = p.yaw + 0.35;
    c.position.set(p.x + Math.sin(a) * 6.5, 1.6, p.z + Math.cos(a) * 6.5); c.fov = 26; c.aspect = 520 / 640; c.updateProjectionMatrix(); c.lookAt(p.x, 1.3, p.z);
    v.render();
    return { tops: v.figures.map((f) => +f.top.toFixed(2)), low: +low.toFixed(2) };
  });
  await page.screenshot({ path: 'mark.png' });
  console.log(`each stands (m): ${told.tops.join(', ')}`);
  console.log(`the mark's point over yours is never lower than ${told.low} m: ${(told.low - told.tops[0]).toFixed(2)} m clear`);
  if (problems.length) console.log([...new Set(problems)].join('\n'));
} finally { await browser.close(); }
