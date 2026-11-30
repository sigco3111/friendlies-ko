// Makes the game's sounds from the recordings they are cut from: each is cut out of its recording, faded at its ends,
// levelled, and written small (Ogg Vorbis) into public/sound/. The recordings are libraries of the Sonniss GDC Game
// Audio Bundles, which may be used inside a game but not passed on as files: so neither they nor what is cut from
// them is in this repository. MISSING_ASSETS.md says where to get them and how they are to be laid out.
//   SONNISS_DIR=<the folder of bundles> node tools/sounds.mjs      (writes public/sound/*.ogg and sounds.json)
//   SONNISS_DIR=<the folder of bundles> node tools/sounds.mjs --list   (says which recording each sound is cut from)
// It needs ffmpeg and ffprobe, with libvorbis. Without SONNISS_DIR it looks in a folder named sonniss/ here.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('..', import.meta.url)).replaceAll('\\', '/').replace(/\/$/, '');
const S = `${(process.env.SONNISS_DIR ?? `${here}/sonniss`).replaceAll('\\', '/').replace(/\/$/, '')}/`, out = `${here}/public/sound/`;
const LIST = process.argv.includes('--list'), listed = [];
if (!existsSync(S)) { console.error(`No recordings at ${S}: see MISSING_ASSETS.md`); process.exit(1); }
mkdirSync(out, { recursive: true });
const lib = (year, start) => { const d = readdirSync(S + year).find((n) => n.startsWith(start)); if (!d) throw new Error(`no library ${year}/${start}`); return `${S}${year}/${d}/`; };
const file = (dir, part) => { const f = readdirSync(dir).find((n) => n.includes(part)); if (!f) throw new Error(`no file ${part} in ${dir}`); return dir + f; };
const soccer = lib(2016, 'Stuart Duffield - Soccer'), bball = lib(2017, 'Sound Ex Machina -  BASKETBALL'), whoosh = lib(2016, 'SoundBits -  Just Whoosh 3'), odd = lib(2018, 'The Chris Alan - Musical Oddities'), fall = lib(2019, 'Red Libraries - Bodyfall'), punch = lib(2017, 'Gamemaster Audio -  Punch'), steps23 = lib(2019, 'Studio 23'), kids = lib(2018, 'DsoundE - Babies'), cheer = lib(2016, 'Game Audio Factory - GAFSFX03'), rio = lib(2016, 'Monte Sound - Atmospheres of Rio'), beach = lib(2018, 'GainWalkers - Spanish Crowd'), walk = lib(2016, 'Levan Nadashvili - Civilian Footsteps');
const dribble = file(bball, 'dribbles on cement'), board = file(bball, 'hits backboard'), whistle = file(odd, 'WHISTLE'), group = file(kids, 'Group kids');

const run = (args) => execFileSync('ffmpeg', ['-hide_banner', '-y', ...args], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const peak = (src, ss, t, af) => { const r = spawnSync('ffmpeg', ['-hide_banner', ...(ss !== null ? ['-ss', String(ss), '-t', String(t)] : []), '-i', src, '-af', `${af ? af + ',' : ''}volumedetect`, '-f', 'null', '-']); const mt = /max_volume: ([-0-9.]+)/.exec(String(r.stderr)); return mt ? Number(mt[1]) : 0; };

// one at a time: [name, recording, from (s) or null for all of it, how long (s), { to: the loudest it is to be (dB), out: its fade out (s), more: other filters, stereo }]
const SHOTS = [
  ['kick', file(soccer, 'Ball_Pass'), null, 0, {}],
  ['thump', file(soccer, 'Keeper_Punch'), null, 0, {}],
  ['board', file(soccer, 'Ad_Board'), null, 0, {}],
  ['net', file(soccer, 'Ball_Net'), null, 0, {}],
  ['post1', board, 0, 0.58, {}], ['post2', board, 2.2, 0.57, {}], ['post3', board, 4.11, 0.58, {}],
  ['bounce1', dribble, 0.725, 0.2, {}], ['bounce2', dribble, 1.385, 0.2, {}], ['bounce3', dribble, 1.905, 0.2, {}], ['bounce4', dribble, 5.645, 0.17, {}],
  ['scrape', dribble, 6.33, 0.44, {}],
  ['whoosh1', file(whoosh, 'Cloth_Leather'), null, 0, {}], ['whoosh2', file(whoosh, 'Rod_Pole'), null, 0, {}],
  ['fall1', file(fall, 'Concrete'), null, 0, {}], ['fall2', file(fall, 'Dirt'), null, 0, {}],
  ['hit1', file(punch, 'general_body'), null, 0, {}], ['hit2', file(punch, 'blocked'), null, 0, {}],
  ['whistle1', whistle, 2.8, 1.36, {}], ['whistle2', whistle, 11.24, 2.1, {}], ['whistle3', whistle, 0, 1.7, {}],
  ['ooh1', group, 11.6, 2.8, { out: 0.9, stereo: true }], ['ooh2', group, 0.45, 2.8, { out: 0.9, stereo: true }],
  ['cheer', file(cheer, 'Cheer Applause'), 0.2, 6.5, { out: 2.5, stereo: true }],
  ['drums', file(bball, 'drum beat, excited'), 0.3, 7.5, { out: 2, stereo: true }],
];
const made = [];
const write = (name, src, ss, t, { to = -2, out: fadeOut = 0.03, more = '', stereo = false } = {}) => {
  if (LIST) { listed.push([name, src, ss, t]); return; }
  const length = t || Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src]).stdout);
  const gain = to - peak(src, ss, t, more);
  const af = [more, `volume=${gain.toFixed(1)}dB`, 'afade=t=in:d=0.004', `afade=t=out:st=${Math.max(0, length - fadeOut).toFixed(3)}:d=${fadeOut}`].filter(Boolean).join(',');
  run([...(ss !== null ? ['-ss', String(ss), '-t', String(t)] : []), '-i', src, '-af', af, '-ac', stereo ? '2' : '1', '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '5', `${out}${name}.ogg`]);
  made.push([name, length, statSync(`${out}${name}.ogg`).size]);
};
for (const [name, src, ss, t, more] of SHOTS) write(name, src, ss, t, more);

// footsteps (each recording is one step on hard ground), and a slide: a long scrape
write('step1', file(walk, 'Ground Civilian Walk N03'), 0, 0.5, { to: -6, out: 0.12 });
write('step2', file(walk, 'Ground Civilian Walk N05'), 0, 0.5, { to: -6, out: 0.12 });
write('slide', file(steps23, 'Doormat_Scrapes'), 0.05, 0.75, { out: 0.25, to: -4 });
// what goes on all the time, made to go round without a join: its last three seconds are faded out under its first
// three, faded in (which are then left off its beginning). Levelled by how loud it is on the whole, with its loudest
// moments (a dog, a shout) held down.
const mean = (src, ss, t) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-ss', String(ss), '-t', String(t), '-i', src, '-af', 'volumedetect', '-f', 'null', '-']); return Number(/mean_volume: ([-0-9.]+)/.exec(String(r.stderr))[1]); };
const loop = (name, src, ss, t, to) => {
  if (LIST) { listed.push([name, src, ss, t]); return; }
  const x = 3, gain = to - mean(src, ss, t), ms = (t - 2 * x) * 1000;
  run(['-ss', String(ss + x), '-t', String(t - x), '-i', src, '-ss', String(ss), '-t', String(x), '-i', src, '-filter_complex', `[0]afade=t=out:st=${t - 2 * x}:d=${x}[b];[1]afade=t=in:d=${x},adelay=${ms}|${ms}[h];[b][h]amix=inputs=2:normalize=0,volume=${gain.toFixed(1)}dB,alimiter=limit=0.4:attack=3:release=120:level=false`, '-ac', '2', '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '4', `${out}${name}.ogg`]);
  made.push([name, t - x, statSync(`${out}${name}.ogg`).size]);
};
loop('amb-street', file(rio, 'Subburb'), 20, 63, -24);
loop('amb-play', file(beach, 'Football'), 1, 61, -24);
if (LIST) { console.log(listed.map(([n, src, ss, t]) => `${n}\t${src.slice(S.length)}\t${ss === null ? 'all of it' : `${ss} s to ${Math.round((ss + t) * 1000) / 1000} s`}`).join('\n')); process.exit(0); }
console.log(made.map(([n, l, sz]) => `${n.padEnd(11)} ${l.toFixed(2).padStart(6)} s ${(sz / 1024).toFixed(0).padStart(5)} KB`).join('\n'));
console.log(`${made.length} sounds, ${(made.reduce((s, m) => s + m[2], 0) / 1048576).toFixed(1)} MB`);
writeFileSync(`${out}sounds.json`, JSON.stringify(Object.fromEntries(made.map(([n, l]) => [n, Math.round(l * 1000) / 1000]))));
