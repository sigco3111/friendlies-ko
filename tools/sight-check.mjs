// Only the houses in sight are drawn (place.js, `sight`). This checks that nothing which can be seen was left out:
// the same moments drawn both ways (`?every` draws them all), from each view, and the two pictures set against each
// other. The soft shading has a grain that differs from one load to the next, so small differences everywhere are
// expected; a house or a shadow missing shows as a patch of big ones.
//   node tools/sight-check.mjs [--q high]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const arg = (name, d) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? d : process.argv[i + 1]; };
const quality = arg('q', 'high'), OUT = 'shots/sight'; mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
let fails = 0;
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const shoot = async (how, steps, every) => {
    const page = await ctx.newPage();
    await page.goto(`http://127.0.0.1:5560/?capture&sides=3&quality=${quality}${how}${every ? '&every' : ''}`);
    await page.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
    await page.addStyleTag({ content: '#toast { display: none !important; }' });   // (the words over a goal bounce by the clock: not the same in two pictures)
    const shots = [];
    for (const n of steps) { await page.evaluate((k) => { window.lab.step(1 / 60, k); }, n); await page.waitForTimeout(150); shots.push((await page.screenshot({ type: 'png' })).toString('base64')); }
    await page.close(); return shots;
  };
  const judge = await ctx.newPage(); await judge.goto('about:blank');
  for (const [name, how] of [['near', ''], ['wide', '&wide'], ['behind', '&view=behind']]) {
    const steps = [120, 600, 900, 900];
    const a = await shoot(how, steps, false), b = await shoot(how, steps, true);
    for (let i = 0; i < a.length; i++) {
      const r = await judge.evaluate(async ([x, y]) => {
        const load = (d) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = `data:image/png;base64,${d}`; });
        const [p, q] = await Promise.all([load(x), load(y)]), w = p.width, h = p.height, c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
        c.drawImage(p, 0, 0); const A = c.getImageData(0, 0, w, h).data; c.drawImage(q, 0, 0); const B = c.getImageData(0, 0, w, h).data;
        // (blocks of 16 by 16: the most any one differs, on average over the block)
        let worst = 0, at = '', sum = 0;
        for (let by = 0; by < h; by += 16) for (let bx = 0; bx < w; bx += 16) { let d = 0, n = 0; for (let yy = by; yy < Math.min(h, by + 16); yy++) for (let xx = bx; xx < Math.min(w, bx + 16); xx++) { const k = (yy * w + xx) * 4; d += Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2]); n += 3; } d /= n; sum += d; if (d > worst) { worst = d; at = `${bx},${by}`; } }
        return { worst, at, mean: sum / (Math.ceil(w / 16) * Math.ceil(h / 16)) };
      }, [a[i], b[i]]);
      const ok = r.worst < 9; if (!ok) fails++;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${i}: the block that differs most by ${r.worst.toFixed(1)} of 255 (at ${r.at}); over the picture ${r.mean.toFixed(2)}`);
      if (!ok) { const fs = await import('node:fs'); fs.writeFileSync(`${OUT}/${name}-${i}-sight.png`, Buffer.from(a[i], 'base64')); fs.writeFileSync(`${OUT}/${name}-${i}-every.png`, Buffer.from(b[i], 'base64')); }
    }
  }
} finally { await browser.close(); }
console.log(fails ? `${fails} FAILED (pictures in shots/sight)` : 'all ok');
process.exit(fails ? 1 : 0);
