// Friendlies: football on a small pitch, a few funny players a side, and the heart of the game with none of its rule book.
//
// It begins at a title, with a match going on behind it that the game plays by itself: play with friends (a room of
// your own, and a link to send them), a quick match with whoever else is looking, or play alone against players the
// game plays. With other people, one page plays the match (the room's host) and the rest are shown it and say what
// their own player asks (net.js, wire.js). Playing with other people is on Patch; anywhere else those two are off.
// While it is fetched and made, a picture of the pitch is there (index.html) until the real one is; between one
// place and the next, the last of what was there, gone soft.
//   ?play          no title: straight into a match alone (as the two below do)
//   ?hold=1500     the loading picture stays that long at each step (to look at it)
//   ?still         the title's match is not played: it stands at its kick-off (for the loading picture, tools/still.mjs)
//   ?capture       no clock: window.lab.step(dt, n) moves it on (for stills)
//   ?patch-test=1  as Patch's test opens it: alone, at once, and nothing waits to be clicked
//   ?sides=2       how many a side (1 to 5), alone; you are one of the reds, the rest are played for you
//   ?practice      just you and your team-mates, with nobody against you and no clock: they do not shoot, they
//                  give you the ball (P turns it on and off)
//   ?view=behind   begins looking from behind your own player (C, or the left middle button, changes the view)
//   ?wide          begins with the wide view from the side (V, or a click of the left stick, goes between it and the near one)
import * as THREE from 'three';
import { createMatch, physics, PASS_FULL, SHOT_FULL } from './match.js';
import { createBot } from './bots.js';
import { createView, KITS } from './view.js';
import { createInput } from './input.js';
import { createSound, preload, MUSIC } from './sound.js';
import { createNet } from './net.js';
import { createMenu } from './menu.js';
import { hands as padHands, make as padMake, makeOf, glyph } from './pads.js';
import { level, drawn, settle } from './quality.js';
import { createUISound } from './uisound.js';
import { SET, save } from './settings.js';

const q = new URLSearchParams(location.search), capture = q.has('capture'), test = q.has('patch-test');
const titled = !capture && !test && !q.has('play');   // whether there is a title (and so a menu over a match, and somewhere to go back to)
const poster = window.poster;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hold = Number(q.get('hold') ?? 0);   // (?hold=1500: the poster stays that long at each step, to be looked at)

// --- what is being made ready, told on the poster ---
const SAYS = [[0, 'Pumping up the ball'], [0.3, 'Painting the lines'], [0.55, 'Hanging the bunting'], [0.8, 'Waking the players']], still = q.has('still');
let far = 0;
const along = (v) => { if (v <= far) return; far = v; poster.to(v); let line = SAYS[0][1]; for (const [at, text] of SAYS) if (v >= at) line = text; poster.say(line); };
along(0.06);
// (everything three fetches says so as it comes: that is how far along it is)
THREE.DefaultLoadingManager.onProgress = (url, done, of) => along(0.14 + 0.82 * (done / Math.max(of, 24)));
await physics(); along(0.14); if (hold) await sleep(hold);

const input = createInput({ pads: !capture && !test });
const uis = createUISound();
const $ = (id) => document.getElementById(id);
const score = $('score'), clock = $('clock'), toast = $('toast'), power = $('power'), bar = $('bar'), hint = $('hint'), camName = $('cam');
// (how it is played is on the menu's own page; over the match there is only where the menu is)
const hintFor = (device) => `${device === 'pad' ? glyph('menu') : '<span class="cap">Esc</span>'} Menu and controls`;
let told = '', toastT = 0, pressed = false, hintT = 0;
// (`colour`: for a goal, which is told large, in the scorers' colour, and comes in with a bounce)
const tell = (text, seconds = 1.6, colour = null) => { toast.textContent = text; toast.classList.remove('goal'); if (colour) { void toast.offsetWidth; toast.classList.add('goal'); toast.style.setProperty('--side', colour); } toast.classList.add('on'); toastT = seconds; };

// --- a match: played here, shown here, or going on by itself behind the title ---
// `game`: the one there is now, if any: { match, view, sound, bots, you, role, practice, tick }. `role`: 'alone' (nobody
// else), 'host' (played here, and told to the others), 'shown' (played on another page, and shown here as it is
// told) or 'title' (nobody's: the game plays both sides, behind the title). `ghost`: one that is over and done with,
// whose picture stays up until the poster is across it.
let game = null, ghost = null, making = 0;
const real = () => (game && game.role !== 'title' ? game : null);
const VIEWS = ['View: from the side', 'View: from the side, wide', 'View: behind your player'];
// (`keep`: it was changed by a key or a button in the match, and is how matches are looked at from now on)
const nameCam = (keep = false) => { if (!game || game.role === 'title') return; const v = game.view.mode !== 'side' ? 2 : game.view.wide ? 1 : 0; camName.textContent = VIEWS[v]; camName.classList.remove('gone'); game.camT = 3; if (keep && titled && SET.view !== v) { SET.view = v; save(); } };
const look = () => { if (!game || game.role === 'title') return; game.view.setMode(SET.view === 2 ? 'behind' : 'side'); game.view.setWide(SET.view === 1); };
function drop() {
  making++;
  if (!game) return;
  game.sound?.close(); ghost?.view.dispose(); ghost = game; game = null;
  toast.classList.remove('on'); document.body.classList.remove('match');
}
async function make({ sides = 2, you = 0, role = 'alone', practice = false, minutes = 3 }) {
  const was = poster.off || poster.closed ? '' : game?.view.snap() ?? '';   // (the last of what is there now)
  drop(); const mine = making;
  menu.draw();
  await poster.close('', was);
  if (mine !== making) return null;   // (something else was asked for meanwhile)
  ghost?.view.dispose(); ghost = null;
  const match = createMatch({ sides, seed: Number(q.get('seed') ?? (role === 'title' ? 1 + Math.floor(Math.random() * 900) : 7)), alone: practice, minutes: practice || role === 'title' ? Infinity : minutes });
  const view = createView(match, { canvasHost: $('view'), you: Math.max(0, you) });
  await view.ready;
  view.setQuality(level()); settle(performance.now(), 4000);
  if (mine !== making) { view.dispose(); return null; }
  const sound = role === 'title' ? null : createSound(match, { you: Math.max(0, you) });
  sound?.unlock();   // (tried at once: if the browser will not have it yet, the next press begins it)
  game = { match, view, sound, bots: match.players.map(() => null), you, role, practice, tick: role === 'host' ? net.resumeTick : 0, over: false, hush: true, camT: 0 };
  crew();
  view.resize(innerWidth, innerHeight);
  if (role === 'title') { view.nobody = true; view.setMode('title'); }
  else if (titled) look();
  else { if (q.get('view') === 'behind') view.setMode('behind'); if (q.has('wide')) view.setWide(true); }
  nameCam(); told = ''; hintT = 9;
  document.body.classList.toggle('match', role !== 'title');
  uis.music(role === 'title');
  menu.draw();
  if (!poster.off) {
    // (drawn a few times behind the poster first: the first pictures are slow to come, and are not to be seen coming)
    if (hold) { await sleep(hold); along(0.7); await sleep(hold); }
    along(1);
    for (let i = 0; i < 3 && mine === making; i++) { view.draw(0); await sleep(30); }
    if (mine !== making) return null;
    poster.open();
  }
  return game;
}
/** Who plays each player of the match: here, whoever is not played by a person is played by the game. */
function crew() {
  if (!game) return;
  const { match, bots, you, role, practice } = game;
  match.players.forEach((p, i) => {
    const byGame = role === 'title' ? true : role === 'alone' ? i !== you || q.has('watch') : role === 'host' ? net.plays(i) === 'host' : false;
    if (byGame && !bots[i]) bots[i] = createBot(match, p, { seed: 5 + i + (role === 'title' ? match.seed ?? 0 : 0), feeds: practice ? match.players[you] : null, rowdy: role === 'title' });
    else if (!byGame && bots[i]) { bots[i] = null; Object.assign(p.in, { mx: 0, mz: 0, sprint: false, pass: false, shoot: false, slide: false }); }
  });
  // (with other people: each of them has their name over their player)
  game.view.setNames(role === 'host' || role === 'shown' ? net.names() : []);
}
/** The title: a match that plays itself, behind the menu. */
const title = () => make({ sides: 3, role: 'title' });
const alone = (practice) => make({ sides: titled ? SET.sides : Number(q.get('sides') ?? 2), practice, minutes: titled ? SET.minutes : 3 });
addEventListener('resize', () => (game ?? ghost)?.view.resize(innerWidth, innerHeight));
// (a browser lets nothing be heard until something has been pressed)
const press = () => { pressed = true; uis.unlock(); game?.sound?.unlock(); };
for (const kind of ['pointerdown', 'keydown']) addEventListener(kind, press);

// --- with other people ---
const net = createNet({
  onChange: () => menu.draw(),
  onStage(stage, d) {
    if (stage === 'match') make({ sides: d.sides, you: d.you, role: d.host ? 'host' : 'shown' });
    else if (stage === 'seats') crew();                       // (someone has come or gone while it is being played)
    else if (real() || !game) { if (titled) title(); else { drop(); menu.draw(); } }   // (back in the room: the title's own match goes on behind it)
    else menu.draw();
  },
  // (the page that was playing the match has gone: this one takes it up, from a kick-off, with its score and its clock)
  onHost() { if (!game || game.role !== 'shown') return; const m = game.match; game.role = 'host'; game.tick = net.resumeTick; if (m.phase !== 'over') m.resume({ score: m.score, clock: Number.isFinite(m.clock) ? m.clock : 180 }); crew(); tell('The host left: kick-off', 2); menu.draw(); },
});

// --- the title, the room, and the menu over a match (menu.js) ---
// (who made what is in it: said in the game, as well as in the files that come with it)
const CREDITS = '<b>Music</b> by Kevin MacLeod (incompetech.com), licensed Creative Commons Attribution 4.0 (creativecommons.org/licenses/by/4.0): "Casa Bossa Nova", "BossaBossa", "Beachfront Celebration", "Samba Isobel", "Blobby Samba". Converted to Ogg Vorbis.<br><br><b>Sounds</b> from the Sonniss GDC Game Audio Bundles: Stuart Duffield, Sound Ex Machina, The Chris Alan, Red Libraries, Gamemaster Audio, SoundBits, Levan Nadashvili, Studio 23, DsoundE, Game Audio Factory, Monte Sound, GainWalkers.<br><br><b>Pictures and models</b> were generated by AI for this game.<br><br><b>Built with</b> three.js (MIT) and Rapier (Apache 2.0). The full notices come with the game: CREDITS.md, THIRD-PARTY-NOTICES.md.';
const menu = createMenu({
  net, kits: KITS, tracks: MUSIC, credits: CREDITS, snd: (kind, n) => uis.snd(kind, n),
  host: {
    titled,
    /** The match there is, as the menu needs to know it (none, while the title's own goes on). */
    game() { const g = real(); return g ? { role: g.role, practice: g.practice, over: g.match.phase === 'over', score: g.match.score, line: lineSays(g) } : null; },
    pressed: press,
    /** A setting was changed. */
    set(key) { uis.refresh(); game?.sound?.refresh(); if (key === 'view') { look(); nameCam(); } if (key === 'graphics') requality(); },
    /** The menu over a match was put away: nothing that is still held down from it is taken as play. */
    resumed() { if (game) { game.hush = true; game.shut = 3; } },
    does(what) {
      if (what === 'friend') net.friend();
      else if (what === 'quick') net.quick();
      else if (what === 'kick') alone(false);
      else if (what === 'practice') alone(true);
      else if (what === 'fewer') net.setSides(net.state.sides - 1);
      else if (what === 'more') net.setSides(net.state.sides + 1);
      else if (what === 'start') net.start();
      else if (what === 'team') net.switchTeam();
      else if (what === 'leave') net.leave();
      else if (what === 'again') { const g = real(); if (g && g.role !== 'shown') { g.match.restart(); g.hush = true; g.over = false; toast.classList.remove('on'); toastT = 0; menu.draw(); } }
      else if (what === 'lobby') net.toLobby();
      else if (what === 'title') { if (net.room) net.leave(); else title(); }
    },
  },
});
$('out').addEventListener('click', (e) => { menu.toggle(); e.currentTarget.blur(); });

const NOTHING = { mx: 0, mz: 0, sprint: false, pass: false, shoot: false, slide: false };
/** With other people: how the match is reaching this page, in a few words (for the menu over it, when something seems off). */
function lineSays(g) {
  if (g.role === 'host') return 'You are the host.';
  const l = g.role === 'shown' ? net.line : null; if (!l) return '';
  return `${l.direct ? 'Direct link' : 'Through the room'}, ${l.behind} ms behind${l.stood ? `, ${l.stood} ${l.stood === 1 ? 'stall' : 'stalls'}` : ''}.`;
}
/** How much is drawn has been changed (in the settings, by Patch, or because pictures were coming too slowly). */
function requality() { (game ?? ghost)?.view.setQuality(level()); settle(performance.now()); }
try { window.patch?.addEventListener?.('qualitychange', requality); } catch { /* (no such thing here) */ }
/**
 * One sixtieth of a second of whatever match there is. `seen`: whether a picture is to be drawn of it (not when the
 * page cannot be seen, and not for every step when several are taken to catch up: one picture then, after the last).
 * `since`: how long it is since the last picture.
 */
function tick(dt, seen = true, since = dt) {
  const { match, view, sound, bots, you, role } = game;
  if (role === 'title') {   // (nobody's: it plays itself, and is only looked at)
    if (still) { view.draw(0); return; }
    for (const b of bots) b?.think(dt);
    match.step(dt);
    for (const e of match.events.splice(0)) view.event(e);
    if (seen) view.draw(since);
    return;
  }
  const s = input.read(), me = match.players[Math.max(0, you)], held = menu.up;
  if (s.any) press();
  if (!held) {
    if (s.music) tell(sound.toggleMusic()); if (s.next) tell(sound.nextTrack()); if (s.mute) tell(sound.toggleAll());
    if (s.view) { view.setMode(view.mode === 'side' ? 'behind' : 'side'); nameCam(true); }
    if (s.wide) { view.setMode('side'); view.setWide(!view.wide); nameCam(true); }
  }
  // (what was held down as the menu was put away is not a pass or a shot: not until it has been let go)
  if (game.hush) { if (s.pass || s.shoot || s.slide) Object.assign(s, { pass: false, shoot: false, slide: false }); else game.hush = false; }
  const [mx, mz] = view.steer(s.sx, s.sy), asks = held ? NOTHING : { mx, mz, sprint: s.sprint, pass: s.pass, shoot: s.shoot, slide: s.slide };
  let happened;
  if (role === 'shown') {
    if (you >= 0) net.ask(asks);
    happened = net.show(match);
  } else {
    if (s.again && !held && !titled && (match.phase === 'over' || q.has('again'))) match.restart();
    if (s.practice && role === 'alone' && !capture && !held) { alone(!game.practice); return; }
    if (you >= 0 && !bots[you]) Object.assign(me.in, asks);
    if (role === 'host') match.players.forEach((p, i) => { if (i !== you && !bots[i]) { const a = net.asked(i); Object.assign(p.in, a ? { mx: a.mx, mz: a.mz, sprint: a.sprint, pass: a.pass, shoot: a.shoot, slide: a.slide } : NOTHING); } });
    for (const b of bots) b?.think(dt);
    match.step(dt);
    happened = match.events.splice(0);
    if (role === 'host') net.said(match, game.tick++, happened);
  }
  for (const e of happened) {
    sound.event(e); view.event(e);
    if (e.what === 'goal') tell(`Goal for ${KITS[e.team].name}!`, 2.6, KITS[e.team].shirt);
    else if (e.what === 'over' && !titled) tell(match.score[0] === match.score[1] ? 'A draw' : `${KITS[match.score[0] > match.score[1] ? 0 : 1].name} win`, 600);
  }
  sound.frame(dt, view.camera.position.x);
  if (seen) view.draw(since);
  // what is written over the picture
  score.textContent = `${match.score[0]}  –  ${match.score[1]}`;
  const left = Math.ceil(match.clock); clock.textContent = game.practice ? 'Practice' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const c = you >= 0 ? me.charge : null; power.classList.toggle('on', Boolean(c)); if (c) { bar.style.width = `${Math.min(1, c.t / (c.kind === 'shoot' ? SHOT_FULL : PASS_FULL)) * 100}%`; bar.className = c.kind === 'shoot' ? 'shoot' : 'pass'; }
  const inHand = `${input.device} ${input.device === 'pad' ? padMake() : ''}`;
  if (inHand !== told) { told = inHand; hint.innerHTML = titled ? hintFor(input.device) : ''; hint.style.display = titled ? '' : 'none'; hint.classList.remove('gone'); hintT = 9; }
  if (hintT > 0 && (hintT -= dt) <= 0) hint.classList.add('gone');
  if (game.camT > 0 && (game.camT -= dt) <= 0) camName.classList.add('gone');
  if (toastT > 0 && (toastT -= dt) <= 0) toast.classList.remove('on');
  // (the menu: asked for; and at full time it comes by itself)
  if (titled) {
    // (the press of a pad's menu button that put the menu away is not also one that asks for it)
    if (game.shut > 0) game.shut--; else if (s.menu && match.phase !== 'over' && !held) menu.toggle();
    const over = match.phase === 'over';
    if (over !== game.over) { game.over = over; if (over) toast.classList.remove('on'); menu.draw(); }
  }
}

window.lab = {
  // (`game`, `match` and the rest are a match someone is in; the one behind the title is `title`)
  get match() { return real()?.match; }, get view() { return real()?.view; }, get bots() { return real()?.bots; }, get sound() { return real()?.sound; }, get game() { return real(); },
  get title() { return game?.role === 'title' ? game : null; },
  input, net, menu, uis, poster, pads: { hands: padHands, make: padMake, makeOf }, step(dt = 1 / 60, n = 1) { for (let i = 0; i < n && game; i++) tick(dt); }, ready: false,
};
// --- how it begins ---
if (titled) {
  await title();
  // (sound is tried at once: where the page this is set in has been pressed and says it may, the music is there with
  // the title; and what a match will play is fetched now, behind the title, to be there when one begins)
  uis.unlock(); preload();
  // (opened from a friend's invite link: straight into their room)
  net.launched().then((code) => { if (code && !real() && net.state.phase === 'idle') net.join(code); });
} else await alone(q.has('practice'));
window.lab.ready = true;
if (!capture) {
  let last = performance.now(), owed = 0;
  const pump = (now, seen) => {
    // (the match is moved on in sixtieths of a second, however often the picture is drawn)
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); owed = Math.min(0.1, owed + dt); last = now;
    let n = 0; while (owed >= 1 / 60 && n < 4) { owed -= 1 / 60; n++; }
    if (seen) menu.frame(dt);
    // (the pad that was being played with has gone: the menu comes up, as it would if it had been asked for)
    if (padHands.lost) { padHands.lost = false; const g = real(); if (g && !menu.up && g.match.phase !== 'over') menu.toggle(); }
    // (a match alone is held still while its menu is up: the others go on, since the other people do)
    const still = game && game.role === 'alone' && menu.up && game.match.phase !== 'over';
    if (game && still !== Boolean(game.still)) { game.still = still; game.sound?.hold(still); }
    // (A match that is only shown here is not played here: it is set to where the host has it now at every picture,
    // however often pictures come, and not in sixtieths.)
    if (game && game.role === 'shown') { if (seen) tick(dt || 1 / 60, true, dt); }
    else if (game) { if (n === 0 || still) { if (still) { const s = input.read(); if (s.any) press(); } if (seen) game.view.draw(0); } else for (let i = 0; i < n && game; i++) tick(1 / 60, seen && i === n - 1, n / 60); }
  };
  // (pictures coming too slowly, with how much is drawn left to the game: less is drawn from here on)
  const frame = (now) => { pump(now, true); if (game && !test && drawn(now)) requality(); requestAnimationFrame(frame); };
  // Out of sight (another tab, the window put away) a browser stops drawing a page, and this with it. A match
  // played here for other people must go on all the same: it is moved on by a worker's clock until the page is
  // seen again. A match alone is held still instead, with its menu up; one that is only shown here catches up.
  let beat = null;
  try { beat = new Worker(new URL('./beat.js', import.meta.url), { type: 'module' }); beat.onmessage = () => { if (document.hidden && game?.role === 'host') pump(performance.now(), false); }; } catch { /* (no worker: then it stops while it is out of sight) */ }
  document.addEventListener('visibilitychange', () => {
    last = performance.now(); owed = 0;
    if (document.hidden && game?.role === 'alone' && !menu.up && game.match.phase !== 'over') menu.toggle();
  });
  requestAnimationFrame(frame);
} else if (game) tick(1 / 60);
window.__block = { ready: true };
