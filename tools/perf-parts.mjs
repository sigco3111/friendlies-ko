// The graphics card's own time for a picture (as the browser tells it), with one thing at a time left out or changed:
// for finding what is dear. Each is the middle of many readings, since other things use the card too.
//   node tools/perf-parts.mjs [--q high] [--w 1920] [--h 1080]
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const arg = (name, d) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? d : process.argv[i + 1]; };
const W = Number(arg('w', 1920)), H = Number(arg('h', 1080)), quality = arg('q', 'high');
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
try {
  const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
  await page.goto(`http://127.0.0.1:5560/?capture&sides=5&quality=${quality}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
  await page.evaluate(() => { window.lab.step(1 / 60, 240); });
  const out = await page.evaluate(async () => {
    const v = window.lab.view, r = v.renderer, gl = r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (!ext) return null;
    const card = async (n = 30) => {
      for (let i = 0; i < 4; i++) v.draw(0);
      const qs = [];
      for (let i = 0; i < n; i++) { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); v.draw(0); gl.endQuery(ext.TIME_ELAPSED_EXT); qs.push(q); await new Promise((res) => setTimeout(res, 12)); }
      await new Promise((res) => setTimeout(res, 250));
      const got = qs.filter((q) => gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)).map((q) => gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6).sort((a, b) => a - b);
      for (const q of qs) gl.deleteQuery(q);
      return got.length ? got[Math.floor(got.length * 0.3)] : NaN;
    };
    const rows = [], P = v.passes, sc = v.scene;
    const tris = () => { r.info.autoReset = false; r.info.reset(); v.draw(0); const t = r.info.render.triangles, c = r.info.render.calls; r.info.autoReset = true; return `${(t / 1e6).toFixed(2)}M tris, ${c} calls`; };
    rows.push(['as it is', await card(), tris()]);
    for (const [name, p] of Object.entries(P)) { if (!p.enabled) continue; p.enabled = false; rows.push([`no ${name}`, await card(), '']); p.enabled = true; }
    const suns = []; sc.traverse((o) => { if (o.isLight && o.castShadow) suns.push(o); });
    for (const s of suns) s.castShadow = false; rows.push(['no shade from the sun', await card(), tris()]); for (const s of suns) s.castShadow = true;
    // (no houses at all: what the place's models cost, in every pass)
    const inst = []; sc.traverse((o) => { if (o.isInstancedMesh && o.visible && o.count > 1 && o.geometry.attributes.position.count > 500) inst.push(o); });
    for (const o of inst) o.visible = false; rows.push(['no houses or trees', await card(), tris()]); for (const o of inst) o.visible = true;
    // (nothing after the picture itself: no shading, focus or glow)
    for (const p of Object.values(P)) p.was = p.enabled, p.enabled = false; rows.push(['only the picture', await card(), '']);
    for (const s of suns) s.castShadow = false; rows.push(['only the picture, no shade', await card(), '']);
    for (const o of inst) o.visible = false; rows.push(['only the picture, no shade, no houses', await card(), tris()]);
    for (const o of inst) o.visible = true; for (const s of suns) s.castShadow = true; for (const p of Object.values(P)) p.enabled = p.was;
    return { rows, size: `${gl.drawingBufferWidth}x${gl.drawingBufferHeight}` };
  });
  if (!out) console.log('the browser does not tell the card\'s time here');
  else { console.log(`${quality}, drawn ${out.size}`); for (const [name, t, more] of out.rows) console.log(`  ${name.padEnd(40)} ${t.toFixed(2)} ms   ${more}`); }
} finally { await browser.close(); }
