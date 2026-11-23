// The menus while playing with other people, through Patch's rooms on this PC: that a match goes on whoever has a
// menu up; that it goes on when the page that plays it is out of sight; that full time, the way back to the room and
// someone leaving all find a page in a sensible place whatever menu it had up; and that a match alone is held when
// its page is put away. Says ok or FAIL for each.
//   node tools/online-menu.mjs [http://localhost:5552/football/]
// Needs `node tools/rig.mjs` running, after a build copied to .rig/store/games/football/r1. Headless and muted.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const url = process.argv.slice(2).find((a) => a.startsWith('http')) ?? 'http://localhost:5552/football/';
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const all = [];
try {
  const open = async (name, at = url) => {
    const p = await (await browser.newContext({ viewport: { width: 800, height: 450 } })).newPage(), problems = [];
    p.on('pageerror', (e) => problems.push(`${name} pageerror: ` + e.message.slice(0, 300)));
    p.on('console', (m) => { if (m.type() === 'error' && !/404|GPU stall|glTexStorage|deprecated|Content-Security-Policy.*webrtc/.test(m.text())) problems.push(`${name}: ` + m.text().slice(0, 300)); });
    await p.goto(at);
    await p.waitForFunction(() => document.querySelector('iframe')?.src);
    const f = p.frames().find((x) => x !== p.mainFrame());
    await f.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
    const x = { name, p, f, problems }; all.push(x); return x;
  };
  const until = async (x, fn, arg = null, ms = 20000) => { try { await x.f.waitForFunction(fn, arg, { timeout: ms }); return true; } catch { return false; } };
  const press = (x, what) => x.f.evaluate((w) => document.querySelector(`[data-do=${w}]`)?.click(), what);
  const at = (x) => x.f.evaluate(() => ({ page: window.lab.menu.page, role: window.lab.game?.role ?? null, lines: [...document.querySelectorAll('#rows .it')].map((b) => b.dataset.do).join(' '), note: document.getElementById('note').textContent, clock: window.lab.match?.clock ?? null, phase: window.lab.net.state.phase }));
  const falls = async (x, ms = 2000) => { const a = (await at(x)).clock; await sleep(ms); const b = (await at(x)).clock; return [a - b, `${a?.toFixed(1)} -> ${b?.toFixed(1)}`]; };
  const inMatch = (x) => until(x, () => window.lab.game && window.lab.net.state.phase === 'match' && window.lab.poster.closed === false && window.lab.match.phase === 'play', null, 60000);
  const esc = (x) => x.f.evaluate(() => window.lab.menu.toggle());

  const A = await open('A');
  await press(A, 'friend'); await until(A, () => window.lab.net.state.phase === 'lobby');
  const link = await A.f.evaluate(async () => (await window.lab.net.invite()).link);
  const B = await open('B', link); await until(A, () => window.lab.net.state.players.length === 2);
  let s = await at(B);
  check('in the room, the one whose room it is not can switch sides, copy the link and leave, and is told who they wait for', s.page === 'room' && s.lines === 'team invite leave' && /Waiting for/.test(s.note), JSON.stringify(s));
  s = await at(A);
  check('and the one whose room it is can start it and say how many a side', s.lines === 'start sides team invite leave', s.lines);
  await press(A, 'start'); check('a match, both', (await inMatch(A)) && (await inMatch(B)));

  // --- a menu up, and the match goes on ---
  await esc(B); await sleep(300); s = await at(B);
  check('B asks for the menu: it is up, with no way to start the match again, and says the match goes on', s.page === 'pause' && s.lines === 'keep controls settings title' && /goes on/.test(s.note), JSON.stringify(s));
  let [d, how] = await falls(B);
  check('and it does, on B', d > 1.4, how);
  await press(B, 'settings'); await sleep(300);
  await esc(A); await sleep(300); s = await at(A);
  check('the host asks for the menu too', s.page === 'pause' && s.lines === 'keep controls settings title', JSON.stringify(s));
  [d, how] = await falls(B);
  check('and still it goes on, for everyone', d > 1.4, how);

  // --- full time, with menus up ---
  await A.f.evaluate(() => { window.lab.match.clock = 0.4; });
  check('full time finds both, whatever they had up', await until(A, () => window.lab.menu.page === 'over') && await until(B, () => window.lab.menu.page === 'over'));
  s = await at(B); const sa = await at(A);
  check('the host may play again or go back to the room; the other waits, or leaves', sa.lines === 'again lobby title' && s.lines === 'title' && /Waiting for/.test(s.note), `${sa.lines} | ${s.lines} | ${s.note}`);
  await press(A, 'again');
  check('played again: both playing, nothing over the match', await until(A, () => window.lab.menu.page === 'play') && await until(B, () => window.lab.menu.page === 'play' && window.lab.match.phase !== 'over'));
  await until(B, () => window.lab.match.phase === 'play');

  // --- back to the room while someone has a menu up ---
  await esc(B); await press(B, 'controls'); await sleep(300);
  await A.f.evaluate(() => window.lab.net.toLobby());
  check('the host takes everyone back to the room: B, who was reading the controls, is in the room', await until(B, () => window.lab.menu.page === 'room' && !window.lab.game) && await until(A, () => window.lab.menu.page === 'room'), JSON.stringify(await at(B)));
  await sleep(1500); await press(A, 'start'); check('and a second match', (await inMatch(A)) && (await inMatch(B)));

  // --- the page that plays the match, out of sight ---
  await A.f.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); window.requestAnimationFrame = () => 0; document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(500); [d, how] = await falls(B, 3000);
  check("the host's page is out of sight, and draws nothing: the match goes on for B all the same", d > 2.3, how);
  const moved = await B.f.evaluate(async () => { const p = window.lab.match.players[window.lab.game.you], x = p.x; window.lab.input.override = () => ({ sx: 1, sy: 0, sprint: true, pass: false, shoot: false, slide: false, any: false }); await new Promise((r) => setTimeout(r, 1200)); window.lab.input.override = null; return Math.abs(window.lab.match.players[window.lab.game.you].x - x); });
  check('and B can still play in it', moved > 2, `${moved.toFixed(1)} m`);

  // --- the host leaves while B has a menu up ---
  await esc(B); await sleep(200);
  await A.p.close();
  check('the host goes: B, with the menu up, plays the match now', await until(B, () => window.lab.game?.role === 'host', null, 20000));
  await until(B, () => window.lab.match.phase === 'play');   // (it is taken up from a kick-off)
  [d, how] = await falls(B); s = await at(B);
  check('and it goes on, with the menu still up', d > 1.4 && s.page === 'pause', how + ' ' + s.page);
  await press(B, 'title');
  check('B leaves: the title', await until(B, () => window.lab.menu.page === 'main' && window.lab.title && window.lab.net.state.phase === 'idle'));

  // --- alone: put away, it waits ---
  await press(B, 'alone'); await sleep(300); await press(B, 'kick');
  await until(B, () => window.lab.game?.role === 'alone' && window.lab.poster.closed === false && window.lab.match.phase === 'play', null, 60000);
  await B.f.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(300); [d, how] = await falls(B, 1200); s = await at(B);
  check('a match alone, its page put away: paused, and held', s.page === 'pause' && d === 0, how + ' ' + s.page);
  for (const x of all) if (x.problems.length) { fails++; console.log('problems:\n' + [...new Set(x.problems)].join('\n')); }
} finally { await browser.close(); }
console.log(fails ? `${fails} FAILED` : 'all as it should be');
process.exit(fails ? 1 : 0);
