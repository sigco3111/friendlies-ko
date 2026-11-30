// Several players in one match, each in a browser of their own, through Patch's rooms on this PC: that they find each
// other in a room, take sides, and are put into a match together; that what one asks for moves their player on the
// host's page and is shown on their own; that a goal is told to everyone; that someone leaving is played by the game
// and someone coming late is given a player; that the match goes on when the host leaves; and that it can be played
// again and gone back from. With stills from two of the pages.
//   node tools/net-check.mjs [http://localhost:5552/football/] [--size 800x450]
// Needs `node tools/rig.mjs` running (Patch's game host and the stand-in play page), after a build. Headless and
// muted; every page runs on its own clock, as played. Nobody is signed in here, so players are guests and there are
// no direct links: what is tried is play through the room.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..'), out = resolve(here, 'shots/work');
const args = process.argv.slice(2), flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const url = args.find((a) => a.startsWith('http')) ?? 'http://localhost:5552/football/', [W, H] = flag('size', '800x450').split('x').map(Number), files = [];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const all = [];
try {
  const open = async (name, at = url) => {
    const p = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage(), problems = [];
    p.on('pageerror', (e) => problems.push(`${name} pageerror: ` + e.message.slice(0, 300) + ' ' + (e.stack ?? '').split('\n').slice(1, 3).join(' | ').slice(0, 300)));
    p.on('console', (m) => { if (m.type() === 'error' && !/404|GPU stall|glTexStorage|deprecated|Content-Security-Policy/.test(m.text())) problems.push(`${name}: ` + m.text().slice(0, 300)); });
    await p.goto(at);
    await p.waitForFunction(() => document.querySelector('iframe')?.src);
    const f = p.frames().find((x) => x !== p.mainFrame());
    await f.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
    const x = { name, p, f, problems }; all.push(x); return x;
  };
  const shot = async (who, label) => { const f = resolve(out, `.net-${files.length}.png`); await who.p.screenshot({ path: f }); files.push(f); console.log(`  still ${files.length}: ${who.name}, ${label}`); };
  const until = async (x, fn, arg = null, ms = 20000) => { try { await x.f.waitForFunction(fn, arg, { timeout: ms }); return true; } catch { return false; } };
  const net = (x) => x.f.evaluate(() => { const s = window.lab.net.state; return { phase: s.phase, code: s.code, host: s.host, sides: s.sides, you: s.you, players: s.players.map((p) => `${p.me ? '*' : ''}${p.team ? 'blue' : 'red'}`).join(' '), seats: s.seats.map((id) => (id ? 'P' : '-')).join('') }; });
  const press = (x, what) => x.f.evaluate((w) => document.querySelector(`[data-do=${w}]`)?.click(), what);
  const inMatch = (x) => until(x, () => window.lab.game && window.lab.net.state.phase === 'match', null, 60000);

  // --- a room, and sides ---
  const A = await open('A');
  console.log('the title offers: ' + await A.f.evaluate(() => [...document.querySelectorAll('#rows .it')].map((b) => b.dataset.do + (b.classList.contains('off') ? ' (off)' : '')).join(' | ')));
  await shot(A, 'the title');
  await press(A, 'friend');
  check('A has a room of their own', await until(A, () => window.lab.net.state.phase === 'lobby'), JSON.stringify(await net(A)));
  const link = await A.f.evaluate(async () => (await window.lab.net.invite()).link);
  console.log('the invite link: ' + link);
  const B = await open('B', link), C = await open('C', link);
  check('B and C, opening the link, are in the room', await until(B, () => window.lab.net.state.players.length === 3) && await until(C, () => window.lab.net.state.players.length === 3) && await until(A, () => window.lab.net.state.players.length === 3), JSON.stringify(await net(B)));
  const before = (await net(A)).players;
  await press(B, 'team');
  check('B goes to the other side, and A sees it', await until(A, (was) => window.lab.net.state.players.map((p) => `${p.me ? '*' : ''}${p.team ? 'blue' : 'red'}`).join(' ') !== was, before), `${before} -> ${(await net(A)).players}`);
  await press(B, 'team'); await sleep(500);
  const sidesWas = (await net(A)).sides;
  await press(A, 'more');
  check('A says one more a side, and C is told', await until(C, (n) => window.lab.net.state.sides === n, sidesWas + 1), `${sidesWas} -> ${(await net(C)).sides}`);
  await press(B, 'start'); await sleep(400);
  check('only the host can start it', (await net(B)).phase === 'lobby');
  await shot(A, 'the room, three in it');
  await press(A, 'start');
  check('A starts it, and all three are in the match', (await inMatch(A)) && (await inMatch(B)) && (await inMatch(C)), `seats ${(await net(A)).seats}; A plays ${(await net(A)).you}, B ${(await net(B)).you}, C ${(await net(C)).you}`);
  const roles = await Promise.all([A, B, C].map((x) => x.f.evaluate(() => window.lab.game.role)));
  check('A plays the match, B and C are shown it', roles.join(' ') === 'host shown shown', roles.join(' '));

  // --- playing ---
  // (B runs toward the far goal: no hands on it, the page is told what its player asks)
  await sleep(2500);
  const bSeat = (await net(B)).you;
  const where = (x, i) => x.f.evaluate((i) => { const p = window.lab.match.players[i]; return [p.x, p.z]; }, i);
  const [b0, t0] = [await where(A, bSeat), Date.now()];
  await B.f.evaluate(() => { window.lab.input.override = () => ({ sx: -1, sy: 0, sprint: true, pass: false, shoot: false, slide: false, any: false }); });
  let heardAfter = -1; for (let i = 0; i < 40 && heardAfter < 0; i++) { await sleep(25); const now = await where(A, bSeat); if (Math.hypot(now[0] - b0[0], now[1] - b0[1]) > 0.15) heardAfter = Date.now() - t0; }
  await sleep(1200);
  const [bA, bB] = [await where(A, bSeat), await where(B, bSeat)];
  check("B's player runs on the host's page when B asks", Math.hypot(bA[0] - b0[0], bA[1] - b0[1]) > 3, `${Math.hypot(bA[0] - b0[0], bA[1] - b0[1]).toFixed(1)} m in ${Date.now() - t0} ms; first moved ${heardAfter} ms after asking`);
  check("and on B's own page, as it is shown", Math.hypot(bB[0] - b0[0], bB[1] - b0[1]) > 2.5, `${Math.hypot(bB[0] - b0[0], bB[1] - b0[1]).toFixed(1)} m; ${Math.hypot(bB[0] - bA[0], bB[1] - bA[1]).toFixed(2)} m behind the host's`);
  await B.f.evaluate(() => { window.lab.input.override = null; });
  const rate = await B.f.evaluate(async () => { const n0 = window.lab.net.shown.newest; await new Promise((r) => setTimeout(r, 2000)); return (window.lab.net.shown.newest - n0) / 2; });
  check('B is told the match steadily', rate > 50 && rate < 70, `${rate.toFixed(0)} sixtieths of the host's time a second`);
  await shot(B, 'in the match, shown what the host plays');
  // a goal, on the host's page: everyone is told
  await A.f.evaluate(() => { const m = window.lab.match; m.throwBall({ x: m.L / 2 - 2.5, y: 0.5, z: 0 }, { x: 22, y: 1.5, z: 0.4 }); });
  check('a goal on the host is the score on B and C', await until(B, () => window.lab.match.score[0] === 1) && await until(C, () => window.lab.match.score[0] === 1));
  await sleep(1500);
  const heard = await C.f.evaluate(() => { const c = window.lab.sound.counts; return { cheer: c.cheer ?? 0, swish: c.swish ?? 0, net: c.net ?? 0 }; });
  check('C hears the goal: the net and the cheer', heard.cheer >= 1 && heard.swish >= 1, JSON.stringify(heard));
  await shot(C, 'the goal, as C is shown it');

  // --- coming and going ---
  const cSeat = (await net(C)).you;
  await C.p.context().close(); all.splice(all.indexOf(C), 1);
  check("C leaves: the game plays C's player", await until(A, (i) => !window.lab.net.state.seats[i] && Boolean(window.lab.game.bots[i]), cSeat), `seats ${(await net(A)).seats}`);
  const D = await open('D', link);
  check('D comes late, and is given a player in the match', (await inMatch(D)) && (await net(D)).you >= 0 && await until(A, (i) => window.lab.game.bots[i] === null, (await net(D)).you), `D plays ${(await net(D)).you}; seats ${(await net(A)).seats}`);
  check('D is shown the score so far', await until(D, () => window.lab.match.score[0] === 1));
  // the host leaves: someone else carries the match on
  await A.p.context().close(); all.splice(all.indexOf(A), 1);
  const took = (await until(B, () => window.lab.game?.role === 'host', null, 15000)) ? B : (await until(D, () => window.lab.game?.role === 'host', null, 3000)) ? D : null, other = took === B ? D : B;
  check('the host leaves: another page takes the match up', Boolean(took), took ? `${took.name} plays it now` : '');
  if (took) {
    const c0 = await other.f.evaluate(() => window.lab.match.clock); await sleep(3000); const c1 = await other.f.evaluate(() => window.lab.match.clock);
    check('with its score, and its clock going on', (await other.f.evaluate(() => window.lab.match.score.join('-'))) === '1-0' && c1 < c0 - 1, `clock ${c0.toFixed(0)} -> ${c1.toFixed(0)} on ${other.name}`);
    // --- the end, again, and back to the room ---
    await took.f.evaluate(() => { window.lab.match.clock = 0.5; });
    check('full time is told', await until(other, () => window.lab.match.phase === 'over'));
    await sleep(600); await shot(took, 'full time, for the host'); await shot(other, 'full time, for the other');
    await press(took, 'again');
    check('played again: nil-nil on both', await until(other, () => window.lab.match.phase !== 'over' && window.lab.match.score.join('-') === '0-0'));
    await took.f.evaluate(() => { window.lab.match.clock = 0.5; }); await until(took, () => window.lab.match.phase === 'over'); await sleep(300);
    await press(took, 'lobby');
    check('back to the room, both', await until(other, () => !window.lab.game && window.lab.net.state.phase === 'lobby') && await until(took, () => !window.lab.game && window.lab.net.state.phase === 'lobby'), JSON.stringify(await net(other)));
    await sleep(300); await shot(other, 'the room again');
    await press(took, 'start');
    check('and a second match, made afresh on both', (await inMatch(took)) && (await inMatch(other)) && await until(other, () => window.lab.match.phase === 'play' && window.lab.net.shown.newest > 30));
    await sleep(800); await shot(other, 'the second match');
    await other.f.evaluate(() => document.querySelector('#out').click()); await sleep(300); await shot(other, 'asked whether to leave');
    await press(other, 'title');
    check('one leaves by the menu: back at the title', await until(other, () => window.lab.net.state.phase === 'idle' && !window.lab.game));
    await press(took, 'title'); await sleep(300);
  }
  // --- strangers: a quick match begins of itself ---
  {
    const X = await open('X'), Y = await open('Y');
    await press(X, 'quick'); await until(X, () => window.lab.net.state.phase === 'lobby');
    await press(Y, 'quick');
    check('two looking for a quick match are put in one room', await until(Y, () => window.lab.net.state.players.length === 2) && (await net(X)).code === (await net(Y)).code, `${(await net(X)).code} ${(await net(Y)).code}`);
    check('and it begins without anyone saying so', (await inMatch(X)) && (await inMatch(Y)), `X plays ${(await net(X)).you}, Y ${(await net(Y)).you}`);
  }
  for (const x of all) if (x.problems.length) { fails++; console.log('problems:\n' + [...new Set(x.problems)].join('\n')); }
} finally { await browser.close(); }
if (files.length) { const cols = 3, rows = Math.ceil(files.length / cols); while (files.length < cols * rows) files.push(files[files.length - 1]); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap((f) => ['-i', f]), '-filter_complex', `xstack=inputs=${files.length}:layout=${files.map((_, i) => `${(i % cols) * W}_${Math.floor(i / cols) * H}`).join('|')}`, resolve(out, 'net.png')]); console.log('net.png'); }
console.log(fails ? `${fails} FAILED` : 'all as it should be');
process.exit(fails ? 1 : 0);
