// Playing with other people, on Patch. Patch's rooms bring players together (by an invite link, or a quick match of
// whoever else is looking) and pass their messages on; a direct link between two players, where there is one, carries
// what is said many times a second without waiting on anything.
//
// One page plays the match: the room's host (Patch says who; the first to come, and someone else if they go). Every
// other page says what its player asks for (which way, which buttons) and is shown the match as the host tells it
// (wire.js). The host's own player is played there and then; everyone else's is a little behind, by the time it
// takes to say it both ways.
//
// What everyone in the room has to agree on is kept as the room's data, which the host sets and Patch gives to
// whoever comes: { stage: 'lobby' or 'match', sides, teams: { player's id: 0 or 1 }, seats: [who plays each player
// of the match, by id, or null for one the host plays itself], n: which match this is, quick }.
//
// `window.patch` is only there when the game is played on Patch (or on a test link): anywhere else there is no
// online play. Nothing here knows the rules of football: main.js makes the matches and is told when (`onStage`).
import { pack, createShown, packInput, takeInput } from './wire.js';

const MOST = 10;            // players in a room: five a side
const ROOM_EVERY = 3;       // through the room, the match is told every so many sixtieths of a second (20 a second: a room takes 30 messages a second from a player)
// (over direct links it is told every sixtieth while there are few of them, and every other one to more: the closer
// together the tellings come, the closer behind the host everyone else can be shown)
const linkEvery = (links) => (links <= 4 ? 1 : 2);

export function createNet({ onChange = () => {}, onStage = () => {}, onHost = () => {} } = {}) {
  const patch = globalThis.patch?.rooms ? globalThis.patch : null;
  // what the page is told of it: off (no Patch), idle, joining, lobby, match
  const state = { phase: patch ? 'idle' : 'off', code: null, why: null, host: false, quick: false, sides: 2, players: [], seats: [], you: -1, n: 0, direct: false, hostName: '' };
  let room = null, data = null, mode = null, auto = null;
  const links = new Map();                       // direct links, by the other player's id
  const inputs = new Map();                      // the host's: what each other player last asked, by their id
  const shown = createShown();                   // everyone else's: what they have been told of the match
  let events = [], heard = 0, said = 0;          // the match's events: waiting to be shown; the last one heard; the last one said
  let waiting = [];                              // the host's: events not yet told to those who are told through the room
  let lastIn = null, lastInAt = 0;

  const now = () => performance.now() / 1000;
  const others = () => (room ? room.players.filter((p) => p.id !== room.me.id) : []);
  const fewer = (teams, ids) => { const c = [0, 0]; for (const id of ids) if (teams[id] !== undefined) c[teams[id]]++; return c[1] < c[0] ? 1 : 0; };

  function tell() {
    if (!room) { Object.assign(state, { phase: patch ? 'idle' : 'off', code: null, host: false, players: [], seats: [], you: -1, direct: false }); onChange(state); return; }
    const d = data ?? { stage: 'lobby', sides: 2, teams: {}, seats: [], n: 0 };
    Object.assign(state, {
      phase: d.stage === 'match' ? 'match' : 'lobby', code: room.code, host: room.isHost, quick: Boolean(d.quick), sides: d.sides, n: d.n ?? 0, seats: d.seats ?? [],
      players: room.players.map((p) => ({ id: p.id, name: p.name, team: d.teams?.[p.id] ?? 0, host: p.id === room.host, me: p.id === room.me.id })),
      you: (d.seats ?? []).indexOf(room.me.id), direct: links.has(room.host), hostName: room.players.find((p) => p.id === room.host)?.name ?? '',
    });
    onChange(state);
  }
  // --- the host's: the room's data ---
  function set(next) {
    data = { v: 1, ...data, ...next };
    try { room.setData(data); } catch { /* (not the host's to say any more: whoever is will) */ }
    took(data);
  }
  /** What the room's data would be with everyone who is here given a side, and nobody who is not. */
  function tidy(d) {
    const ids = room.players.map((p) => p.id), teams = {};
    for (const id of ids) teams[id] = d.teams?.[id] ?? fewer(teams, Object.keys(teams));
    const count = [0, 1].map((t) => ids.filter((id) => teams[id] === t).length);
    const sides = Math.min(5, Math.max(d.sides ?? 2, count[0], count[1], 1));
    let seats = d.seats ?? [];
    if (d.stage === 'match') {
      seats = seats.map((id) => (ids.includes(id) ? id : null));
      // (someone who has come while it is being played takes a player the host was playing, on their side if it has one)
      for (const id of ids) if (!seats.includes(id)) { let at = -1; for (const t of [teams[id], 1 - teams[id]]) { for (let s = 0; s < d.sides && at < 0; s++) if (seats[t * d.sides + s] === null) at = t * d.sides + s; if (at >= 0) { teams[id] = t; break; } } if (at >= 0) seats[at] = id; }
    }
    return { ...d, teams, sides: d.stage === 'match' ? d.sides : sides, seats };
  }
  const seated = (d) => { const seats = Array(d.sides * 2).fill(null), at = [0, 0]; for (const p of room.players) { const t = d.teams[p.id] ?? 0; if (at[t] < d.sides) seats[t * d.sides + at[t]++] = p.id; } return seats; };
  function took(d) {
    data = d; const stage = d?.stage === 'match' ? 'match' : 'lobby', key = stage === 'match' ? `${d.n}` : null;
    tell();
    if (key !== took.key) { took.key = key; shown.forget(); events = []; heard = 0; onStage(stage, { sides: d.sides, seats: d.seats ?? [], you: state.you, host: room.isHost }); }
    else if (stage === 'match') onStage('seats', { sides: d.sides, seats: d.seats ?? [], you: state.you, host: room.isHost });
    clearTimeout(auto); auto = null;
    // (strangers brought together need nobody to say go: it begins a few seconds after the second of them comes)
    if (room.isHost && d.quick && stage === 'lobby' && room.players.length > 1) auto = setTimeout(() => { if (room?.isHost && data?.stage !== 'match') api.start(); }, 4000);
  }
  // --- everyone: what is heard ---
  function hear(m, from) {
    if (!m || typeof m !== 'object') return;
    if (m.k === 's') { if (from !== room.host) return; shown.hear(m.s, now()); if (m.e) for (const e of m.e) event(e); }
    else if (m.k === 'e') { if (from === room.host) event(m.e); }
    else if (m.k === 'i') { if (room.isHost) { let to = inputs.get(from); if (!to) inputs.set(from, to = { mx: 0, mz: 0, sprint: false, pass: false, shoot: false, slide: false, at: 0 }); takeInput(to, m.a); to.at = now(); } }
    else if (m.k === 'team') { if (room.isHost && data?.stage !== 'match' && data.teams?.[from] !== undefined) set(tidy({ ...data, teams: { ...data.teams, [from]: 1 - data.teams[from] } })); }
  }
  function event(e) { if (!Array.isArray(e) || e[0] <= heard) return; heard = e[0]; events.push({ t: e[1], e: e[2] }); if (events.length > 200) events.shift(); }
  function use(l) {
    links.set(l.id, l); tell();
    l.on('message', (m) => hear(m, l.id));
    l.on('close', () => { if (links.get(l.id) === l) { links.delete(l.id); tell(); } });
  }
  const linkTo = (id) => { if (!links.has(id)) room.link(id).then(use, () => {}); };

  function end(why) {
    const r = room; room = null; data = null; took.key = undefined; links.clear(); inputs.clear(); clearTimeout(auto);
    try { r?.leave(); } catch { /* gone already */ }
    state.why = why ?? null; tell(); onStage('none', {});
  }
  function enter(joined, how) {
    room = joined; mode = how; took.key = undefined; state.why = null;
    room.on('message', (m, from) => hear(m, from));
    room.on('data', (d) => took(d));
    room.on('join', (p) => { if (room.isHost) { set(tidy(data ?? first())); linkTo(p.id); } else tell(); });
    room.on('leave', (p) => { links.delete(p.id); inputs.delete(p.id); if (room.isHost) set(tidy(data ?? first())); else tell(); });
    room.on('link', use);
    room.on('host', () => {
      // (the page that was playing it has gone, or been put away: if it is this one's now, this one carries on)
      shown.forget();
      if (room.isHost) { const was = data ?? first(); for (const p of others()) linkTo(p.id); onHost(); set(tidy(was)); } else tell();
    });
    room.on('close', (why) => { if (room === joined) end(why?.code === 'left' ? null : 'lost'); });
    if (room.isHost) { set(tidy(room.data ?? first())); for (const p of others()) linkTo(p.id); }
    else if (room.data) took(room.data); else tell();
  }
  const first = () => ({ v: 1, stage: 'lobby', sides: 2, teams: {}, seats: [], n: 0, quick: mode === 'quick' });
  const attempt = async (how, make) => {
    if (!patch || room) return;
    state.phase = 'joining'; state.why = null; onChange(state);
    try { enter(await make(), how); } catch (e) { state.phase = 'idle'; state.why = e?.code ?? 'failed'; onChange(state); }
  };

  const api = {
    state, shown,
    get available() { return Boolean(patch); },
    get room() { return room; },
    /** The room an invite link opened the game with, if any. */
    async launched() { try { return patch ? (await patch.getLaunch()).room : null; } catch { return null; } },
    /** A room of your own, for friends to be sent the link to. */
    friend: () => attempt('friend', () => patch.rooms.create({ max: MOST })),
    /** Whoever else is looking for a game, or a room to wait in until someone is. */
    quick: () => attempt('quick', () => patch.rooms.quickMatch({ max: MOST })),
    join: (code) => attempt('friend', () => patch.rooms.join(code)),
    /** The link to send a friend (Patch copies it, where it can): { link, copied }. */
    invite: async () => { try { return room ? await room.invite() : null; } catch { return null; } },
    leave: () => end(null),

    // --- before a match ---
    /** To the other side (anyone, of themselves, while no match is being played). */
    switchTeam() { if (!room || data?.stage === 'match') return; if (room.isHost) hear({ k: 'team' }, room.me.id); else try { room.send({ k: 'team' }, { to: room.host }); } catch { /* (said too fast: let go) */ } },
    /** How many a side (the host's to say). */
    setSides(n) { if (room?.isHost && data?.stage !== 'match') set(tidy({ ...data, sides: Math.min(5, Math.max(1, Math.round(n))) })); },
    /** The match begins (the host's to say): everyone here is given a player, and the host plays the rest. */
    start() { if (!room?.isHost) return; const d = tidy({ ...(data ?? first()), stage: 'lobby' }); set({ ...d, stage: 'match', seats: seated(d), n: (d.n ?? 0) + 1 }); },
    /** Back to choosing sides (the host's to say). */
    toLobby() { if (room?.isHost) set(tidy({ ...data, stage: 'lobby', seats: [] })); },

    // --- while a match is played: the host's ---
    /** What a player of the match is being asked to do by whoever plays them from another page (or null: nobody, or nothing heard lately). */
    asked(seat) { const id = data?.seats?.[seat]; if (!id || id === room?.me.id) return null; const i = inputs.get(id); return i && now() - i.at < 1.5 ? i : null; },
    /** The name of whoever plays each player of the match from another page (null: you, or nobody). */
    names() { return (data?.seats ?? []).map((id) => (id && id !== room?.me.id ? room?.players.find((p) => p.id === id)?.name ?? null : null)); },
    /** Who plays a player of the match: 'me', 'them' (someone on another page) or 'host' (nobody: the host plays them). */
    plays(seat) { const id = data?.seats?.[seat]; return !id ? 'host' : id === room?.me.id ? 'me' : 'them'; },
    /** Once a sixtieth of a second, after the match has been moved on: says the match, and what has happened in it, to everyone else. */
    said(m, tick, happened) {
      if (!room?.isHost) return;
      const them = others(); if (!them.length) { waiting.length = 0; return; }
      const news = happened.map((e) => [++said, tick, e]);
      const unlinked = them.some((p) => !links.has(p.id));
      for (const e of news) { for (const l of links.values()) try { l.send({ k: 'e', e }); } catch { /* (more than it can carry: they will see it in the match as told) */ } if (unlinked) waiting.push(e); }
      const LINK_EVERY = linkEvery(links.size), snap = tick % LINK_EVERY === 0 || tick % ROOM_EVERY === 0 ? pack(m, tick) : null;
      if (snap && tick % LINK_EVERY === 0) for (const l of links.values()) try { l.send({ k: 's', s: snap }, { reliable: false }); } catch { /* (let go: the next one replaces it) */ }
      if (snap && unlinked && tick % ROOM_EVERY === 0) { try { room.send(waiting.length ? { k: 's', s: snap, e: waiting } : { k: 's', s: snap }); } catch { /* (too big or too fast: the next) */ } waiting = []; }
    },
    /** The host's count of sixtieths, taken up from where the last host left it, so that nobody is told an older time. */
    get resumeTick() { return Math.max(0, shown.newest) + 1; },
    /** How the match is reaching this page (not the host's): by a direct link or through the room, how far behind it is shown (ms), and how often the tellings ran out. */
    get line() { if (!room || room.isHost) return null; const s = shown.stats; return { direct: links.has(room.host), behind: Math.round(s.delay * 1000), rate: Math.round(s.rate), uneven: Math.round(s.uneven * 1000), coasted: s.coasted, stood: s.stood }; },

    // --- while a match is played: everyone else's ---
    /** Says what this page's player asks, to the host. Through a room, only when it changes, and now and then. */
    ask(input) {
      if (!room || room.isHost) return;
      const a = packInput(input), t = now(), l = links.get(room.host);
      const same = lastIn && a[0] === lastIn[0] && a[1] === lastIn[1] && a[2] === lastIn[2], buttons = lastIn && a[2] !== lastIn[2];
      // (over a direct link: at once when it changes, and sixty times a second besides, however often pictures are drawn)
      if (l) { if (same && t - lastInAt < 1 / 60 - 0.002) return; lastIn = a; lastInAt = t; try { l.send({ k: 'i', a }, { reliable: false }); } catch { /* (let go) */ } return; }
      if ((same && t - lastInAt < 0.2) || (!same && !buttons && t - lastInAt < 0.05)) return;
      lastIn = a; lastInAt = t;
      try { room.send({ k: 'i', a }, { to: room.host }); } catch { /* (said too fast: let go) */ }
    },
    /** Sets `m` to the match as it is to be shown now; gives what has happened in it up to then, to be shown and heard. */
    show(m) {
      const t = shown.show(m, now()), due = [];
      if (t < 0) return due;
      while (events.length && events[0].t / 60 <= t + 0.001) due.push(events.shift().e);
      return due;
    },
  };
  return api;
}
