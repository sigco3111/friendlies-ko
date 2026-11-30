// Names over players, with other people, through Patch's rooms on this PC: that each person's name stands over
// their own player on everyone else's page (and not over your own, nor over a player the game plays), in the
// picture where that player is; that the names go when a menu is up and when their person leaves. With two stills.
//   node tools/tags-check.mjs [http://localhost:5552/football/]
// Needs `node tools/rig.mjs` running, after a build (as tools/net-check.mjs does). Headless and muted.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const url = process.argv.slice(2).find((a) => a.startsWith('http')) ?? 'http://localhost:5552/football/', OUT = 'shots/tags'; mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0; const all = [];
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
try {
  const open = async (name, at = url) => {
    const p = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), problems = [];
    p.on('pageerror', (e) => problems.push(`${name} pageerror: ${e.message.slice(0, 300)}`));
    await p.goto(at); await p.waitForFunction(() => document.querySelector('iframe')?.src);
    const f = p.frames().find((x) => x !== p.mainFrame()); await f.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
    const x = { name, p, f, problems }; all.push(x); return x;
  };
  const until = async (x, fn, arg = null, ms = 30000) => { try { await x.f.waitForFunction(fn, arg, { timeout: ms }); return true; } catch { return false; } };
  // (every name on a page: whose player it is over, what it says, and how far it stands from where that player's head is in the picture)
  const tags = (x) => x.f.evaluate(() => {
    const L = window.lab, v = L.view, m = L.match, s = L.net.state, cam = v.camera, out = [];
    const mine = s.you, names = L.net.names();
    const els = [...document.querySelectorAll('.tags .tag')], shown = getComputedStyle(document.querySelector('.tags')).display !== 'none';
    for (const el of els) {
      const i = names.indexOf(el.textContent), p = m.players[i], f = v.figures[i], r = el.getBoundingClientRect();
      let off = null;
      if (p && f && el.style.display !== 'none') { const q = new cam.position.constructor(p.x, p.y + f.top + 0.2, p.z).project(cam); off = Math.hypot((q.x * 0.5 + 0.5) * innerWidth - (r.left + r.width / 2), (-q.y * 0.5 + 0.5) * innerHeight - r.bottom); }
      out.push({ says: el.textContent, seat: i, team: p?.team, kit: el.style.getPropertyValue('--kit'), off: off === null ? null : Math.round(off), wide: Math.round(r.width) });
    }
    return { shown, mine, names, tags: out, people: s.players.map((p) => ({ name: p.name, me: p.me })) };
  });
  const A = await open('A');
  await A.f.evaluate(() => document.querySelector('[data-do=friend]')?.click());
  await until(A, () => window.lab.net.state.phase === 'lobby');
  const link = await A.f.evaluate(async () => (await window.lab.net.invite()).link);
  const B = await open('B', link), C = await open('C', link);
  await until(A, () => window.lab.net.state.players.length === 3);
  await A.f.evaluate(() => document.querySelector('[data-do=start]')?.click());
  for (const x of [A, B, C]) await until(x, () => window.lab.game && window.lab.net.state.phase === 'match' && window.lab.poster.closed === false, null, 90000);
  await sleep(2500);
  for (const x of [A, B, C]) {
    const t = await tags(x), others = t.people.filter((p) => !p.me).map((p) => p.name).sort(), said = t.tags.map((g) => g.says).sort();
    check(`${x.name}: a name over each of the other two, and no others`, said.join('|') === others.join('|') && t.tags.length === 2, `others ${others.join(', ')}; names ${said.join(', ')}; played by people ${t.names.map((n) => (n ? 'P' : '-')).join('')}`);
    check(`${x.name}: none over their own player`, !t.tags.some((g) => g.seat === t.mine), `own seat ${t.mine}`);
    check(`${x.name}: each stands over its own player's head, in that side's colour`, t.tags.every((g) => g.seat >= 0 && (g.off === null || g.off < 6) && g.kit), JSON.stringify(t.tags));
  }
  await A.p.screenshot({ path: `${OUT}/near.png` });
  await A.f.evaluate(() => { window.lab.view.setWide(true); }); await sleep(1800); await A.p.screenshot({ path: `${OUT}/wide.png` });
  let t = await tags(A); check('A, from the wide view: still over their heads', t.tags.every((g) => g.off === null || g.off < 6), JSON.stringify(t.tags.map((g) => g.off)));
  await A.f.evaluate(() => { window.lab.view.setMode('behind'); }); await sleep(1800); await A.p.screenshot({ path: `${OUT}/behind.png` });
  t = await tags(A); check('A, from behind their player: still over their heads (or out of the picture)', t.tags.every((g) => g.off === null || g.off < 6), JSON.stringify(t.tags.map((g) => g.off)));
  await A.f.evaluate(() => { window.lab.view.setMode('side'); window.lab.view.setWide(false); });
  // (a menu up: the names are put away with the rest of what is written over the match)
  await B.f.evaluate(() => window.lab.menu.toggle()); await sleep(400);
  check('B, with the menu up: no names', (await tags(B)).shown === false);
  await B.f.evaluate(() => window.lab.menu.toggle()); await sleep(400);
  check('B, the menu put away: the names are back', (await tags(B)).shown === true);
  // (a long name is cut short, not let run across the picture)
  await A.f.evaluate(() => { window.lab.view.setNames(window.lab.net.names().map((x) => (x ? 'A very long name indeed, far too long for a player' : null))); }); await sleep(500);
  const wide = await A.f.evaluate(() => Math.round(Math.max(...[...document.querySelectorAll('.tags .tag')].map((e) => e.getBoundingClientRect().width))));
  await A.p.screenshot({ path: `${OUT}/long.png` });
  await A.f.evaluate(() => { window.lab.view.setNames(window.lab.net.names()); }); await sleep(300);
  check('a very long name is cut short', wide > 40 && wide < 200, `${wide} px`);
  // (someone leaves: their player is played by the game, and has no name)
  await C.f.evaluate(() => window.lab.net.leave());
  check('C leaves: on A their name is gone', await until(A, () => document.querySelectorAll('.tags .tag').length === 1, null, 20000), JSON.stringify((await tags(A)).tags.map((g) => g.says)));
  for (const x of all) check(`nothing went wrong on ${x.name}'s page`, x.problems.length === 0, x.problems.slice(0, 2).join(' | '));
} finally { await browser.close(); }
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
