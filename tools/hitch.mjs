// Two people in one match through Patch's rooms on this PC, watched for a while: on each page, how often a picture
// came late; and on the page that is shown the match (not the host's), how evenly the host's tellings came, how far
// behind them the match is shown, and how often the match shown stood still though pictures were being drawn.
//   node tools/hitch.mjs [seconds 40] [http://localhost:5552/football/]
// Needs `node tools/rig.mjs` running, after a build. Headless and muted.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const secs = Number(process.argv[2] ?? 40), url = process.argv.slice(2).find((a) => a.startsWith('http')) ?? 'http://localhost:5552/football/';
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  const open = async (at = url) => { const p = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); await p.goto(at); await p.waitForFunction(() => document.querySelector('iframe')?.src); const f = p.frames().find((x) => x !== p.mainFrame()); await f.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 }); return { p, f }; };
  const A = await open();
  await A.f.evaluate(() => document.querySelector('[data-do=friend]')?.click()); await A.f.waitForFunction(() => window.lab.net.state.phase === 'lobby');
  const link = await A.f.evaluate(async () => (await window.lab.net.invite()).link);
  const B = await open(link); await A.f.waitForFunction(() => window.lab.net.state.players.length === 2);
  await A.f.evaluate(() => document.querySelector('[data-do=start]')?.click());
  for (const x of [A, B]) await x.f.waitForFunction(() => window.lab.game && window.lab.net.state.phase === 'match' && window.lab.poster.closed === false, null, { timeout: 90000 });
  await sleep(3000);
  const watch = (x) => x.f.evaluate(() => {
    const L = window.lab, W = (window.__w = { gaps: [], late: 0, frames: 0, heard: [], still: 0, stillRuns: [], behind: [], last: performance.now(), run: 0, was: null, on: true });
    const sh = L.net.shown, hear = sh.hear.bind(sh); let lastHeard = 0;
    sh.hear = (snap, now) => { const t = performance.now(); if (lastHeard) W.heard.push(t - lastHeard); lastHeard = t; return hear(snap, now); };
    const tick = (now) => {
      if (!W.on) return; const gap = now - W.last; W.last = now; W.frames++; W.gaps.push(gap); if (gap > 34) W.late++;
      const g = L.game;
      if (g && g.role === 'shown' && L.match.phase === 'play') {
        const b = L.match.ball, key = `${b.x.toFixed(4)},${b.z.toFixed(4)},${L.match.players.map((p) => p.x.toFixed(4)).join()}`;
        if (key === W.was) { W.still++; if (!W.run) W.began = { ahead: Math.round((sh.newest / 60 - sh.at) * 1000), since: Math.round(now - lastHeard), lead: Math.round(sh.lead * 1000), clock: L.match.clock.toFixed(1), ball: `${b.x.toFixed(1)},${b.z.toFixed(1)}`, owner: b.owner }; W.run++; } else { if (W.run) { W.stillRuns.push(W.run); if (W.run >= 4) (W.long ??= []).push({ pictures: W.run, ...W.began }); } W.run = 0; }
        W.was = key;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await watch(A); await watch(B);
  // (B runs about, as a person would, so that there is something of its own to see moving)
  const t0 = Date.now(); let k = 0; const keys = ['KeyD', 'KeyW', 'KeyA', 'KeyS'];
  while (Date.now() - t0 < secs * 1000) { const key = keys[k++ % 4]; await B.p.keyboard.down(key); await sleep(900); await B.p.keyboard.up(key); }
  const read = (x) => x.f.evaluate(() => {
    const W = window.__w; W.on = false; const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };
    return { role: window.lab.game?.role, direct: window.lab.net.state.direct, frames: W.frames, late: W.late, worst: Math.round(Math.max(...W.gaps)), over50: W.gaps.filter((g) => g > 50).length, heard: W.heard.length, heardMid: Math.round(q(W.heard, 0.5)), heard95: Math.round(q(W.heard, 0.95)), heardMax: Math.round(Math.max(0, ...W.heard)), still: W.still, runs: W.stillRuns.length, longest: Math.max(0, ...W.stillRuns), delay: window.lab.net.shown.delay, line: window.lab.net.line, away: (W.long ?? []).filter((l) => l.ball !== '0.0,0.0').length, long: W.long ?? [], sizes: W.stillRuns.reduce((o, n) => { const k = n >= 10 ? '10+' : n >= 4 ? '4-9' : n >= 2 ? '2-3' : '1'; o[k] = (o[k] ?? 0) + 1; return o; }, {}) };
  });
  for (const [name, x] of [['A', A], ['B', B]]) { const r = await read(x); console.log(`${name} (${r.role}${r.direct ? ', direct link' : ', through the room'}): ${r.frames} pictures, ${r.late} late (over 34 ms), ${r.over50} over 50 ms, the worst ${r.worst} ms` + (r.role === 'shown' ? `\n   told ${r.heard} times: usually ${r.heardMid} ms apart, 95% within ${r.heard95} ms, the longest wait ${r.heardMax} ms; shown ${Math.round(r.delay * 1000)} ms behind (${JSON.stringify(r.line)})\n   long spells that were not everyone waiting at a kick-off: ${r.away}\n   the match stood still for ${r.still} pictures, in ${r.runs} spells, the longest ${r.longest} pictures
   spells by length: ${JSON.stringify(r.sizes)}
   the long ones: ${r.long.slice(0, 12).map((l) => JSON.stringify(l)).join(' | ')}` : '')); }
} finally { await browser.close(); }
