// What a picture of the match costs to draw, and what makes it cost that: for finding what an ordinary PC cannot
// afford. It draws the same moment many times with the graphics card made to finish each one, so the time is the
// whole cost (this PC's; a laptop's is many times more), then again with one thing at a time left out.
//   node tools/perf.mjs [--sides 5] [--w 1920] [--h 1080] [--dpr 1] [--slow 4] [--q high]
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const arg = (name, d) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? d : process.argv[i + 1]; };
const sides = Number(arg('sides', 5)), W = Number(arg('w', 1920)), H = Number(arg('h', 1080)), dpr = Number(arg('dpr', 1)), slow = Number(arg('slow', 4)), quality = arg('q', '');
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', `--force-device-scale-factor=${dpr}`, '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dpr });
  const page = await ctx.newPage(), bad = [];
  page.on('pageerror', (e) => bad.push(String(e)));
  await page.goto(`http://127.0.0.1:5560/?capture&sides=${sides}${quality ? `&quality=${quality}` : ''}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
  // (a few seconds of the match, so that players are spread about and running)
  await page.evaluate(() => { window.lab.step(1 / 60, 240); });
  const measure = () => page.evaluate(() => {
    const v = window.lab.view, r = v.renderer, gl = r.getContext(), px = new Uint8Array(4), m = window.lab.match;
    const done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const time = (n, f) => { for (let i = 0; i < 5; i++) { f(); done(); } const t0 = performance.now(); for (let i = 0; i < n; i++) { f(); done(); } return (performance.now() - t0) / n; };
    const cpu = (n, f) => { const t0 = performance.now(); for (let i = 0; i < n; i++) f(); const t = (performance.now() - t0) / n; done(); return t; };
    const draw = () => v.draw(0);
    const out = { gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER), size: `${gl.drawingBufferWidth}x${gl.drawingBufferHeight}` };
    r.info.autoReset = false; r.info.reset(); draw(); out.calls = r.info.render.calls; out.triangles = r.info.render.triangles; r.info.autoReset = true;
    out.all = time(40, draw);
    out.submit = cpu(40, draw);
    // (one thing at a time left out)
    const passes = v.passes ?? {};
    out.without = {};
    for (const [name, p] of Object.entries(passes)) { if (!p || !p.enabled) continue; p.enabled = false; out.without[name] = time(25, draw); p.enabled = true; }
    const suns = []; v.scene.traverse((o) => { if (o.isLight && o.castShadow) suns.push(o); });
    if (suns.length) { for (const s of suns) s.castShadow = false; out.without.shadows = time(25, draw); for (const s of suns) s.castShadow = true; }
    // (the match itself: the rules and the players the game plays)
    const keep = v.draw; v.draw = () => {}; const t0 = performance.now(); for (let i = 0; i < 300; i++) window.lab.step(1 / 60, 1); out.step = (performance.now() - t0) / 300; v.draw = keep;
    out.players = m.players.length;
    return out;
  });
  const a = await measure();
  // (the graphics card's own time for a picture, where the browser will say: asked for, and read a moment later)
  a.card = await page.evaluate(async () => {
    const v = window.lab.view, gl = v.renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!ext) return null;
    const qs = [];
    for (let i = 0; i < 12; i++) { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); v.draw(0); gl.endQuery(ext.TIME_ELAPSED_EXT); qs.push(q); await new Promise((r) => setTimeout(r, 30)); }
    await new Promise((r) => setTimeout(r, 300));
    const got = qs.filter((q) => gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)).map((q) => gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6).sort((x, y) => x - y);
    return got.length ? got[got.length >> 1] : null;
  });
  console.log(`${a.gpu}\n${W}x${H} at ${dpr} (drawn ${a.size}), ${a.players} players${quality ? `, quality ${quality}` : ''}`);
  console.log(`  ${a.calls} draw calls, ${(a.triangles / 1e6).toFixed(2)} million triangles a picture`);
  console.log(`  a picture, finished:        ${a.all.toFixed(2)} ms   (${(1000 / a.all).toFixed(0)} a second here)`);
  console.log(`  of that, the page's own work: ${a.submit.toFixed(2)} ms`);
  console.log(`  the graphics card's own time: ${a.card == null ? 'not told' : `${a.card.toFixed(2)} ms`}`);
  for (const [k, t] of Object.entries(a.without)) console.log(`  without ${k.padEnd(10)} ${t.toFixed(2)} ms   (it costs ${(a.all - t).toFixed(2)})`);
  console.log(`  a step of the match:        ${a.step.toFixed(3)} ms`);
  if (slow > 1) {
    const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
    const b = await page.evaluate(() => {
      const v = window.lab.view, gl = v.renderer.getContext(), px = new Uint8Array(4);
      const t0 = performance.now(); for (let i = 0; i < 20; i++) v.draw(0); const submit = (performance.now() - t0) / 20; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const keep = v.draw; v.draw = () => {}; const t1 = performance.now(); for (let i = 0; i < 120; i++) window.lab.step(1 / 60, 1); const step = (performance.now() - t1) / 120; v.draw = keep;
      return { submit, step };
    });
    console.log(`  on a processor ${slow} times slower: the page's work for a picture ${b.submit.toFixed(1)} ms, a step of the match ${b.step.toFixed(2)} ms`);
  }
  if (bad.length) console.log('page errors:', bad.slice(0, 3).join(' | '));
} finally { await browser.close(); }
