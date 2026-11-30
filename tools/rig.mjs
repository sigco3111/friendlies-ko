// Online play on this PC, in one command: puts the built game (dist/) where Patch's own game host looks for games,
// runs that game host (for its rooms), and runs the stand-in play page that frames the game as Patch's play page does.
//   node build.mjs, then: node tools/rig.mjs        then open http://localhost:5552/football/ in two browser windows
// Run it again after each build: it copies dist/ afresh. Players here are guests (nobody is signed in), so rooms work
// and direct links do not: those need Patch itself.
// Needs a checkout of Patch itself with its game host's packages installed, named by PATCH_REPO (Patch's own code is
// not public, so this is for Patch's team; anyone else tries online play on Patch, with a private version). Nothing
// is written there: the game host is run from .rig/ here, which is kept out of the repository.
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = resolve(fileURLToPath(import.meta.url), '..', '..'), rig = resolve(here, '.rig'), games = resolve(rig, 'store/games/football');
if (!process.env.PATCH_REPO) { console.error('PATCH_REPO is not set: this needs a checkout of Patch itself (see the top of this file)'); process.exit(1); }
const host = resolve(process.env.PATCH_REPO, 'product/apps/game-host/scripts/dev.mjs');
if (!existsSync(resolve(here, 'dist/index.html'))) throw new Error('No dist/: node build.mjs first');
if (!existsSync(host)) throw new Error(`No game host at ${host}: set PATCH_REPO to a checkout of Patch`);
rmSync(resolve(games, 'r1'), { recursive: true, force: true });
mkdirSync(games, { recursive: true });
cpSync(resolve(here, 'dist'), resolve(games, 'r1'), { recursive: true });
writeFileSync(resolve(games, 'current'), 'r1');
const run = (file, args, env = {}) => spawn(process.execPath, [file, ...args], { cwd: rig, env: { ...process.env, ...env }, stdio: 'inherit' });
const a = run(host, [], { PATCH_DEV_STORAGE_DIR: './store', PORT: '8792', FRAME_ANCESTORS: 'http://localhost:5552' });
const b = run(resolve(here, 'tools/play-page.mjs'), ['5552', '8792']);
for (const p of [a, b]) p.on('exit', () => { a.kill(); b.kill(); process.exit(); });
console.log('Online play here: http://localhost:5552/football/  (open it in two windows)');
