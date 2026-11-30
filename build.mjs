// Builds the game into dist/ (index.html at the top): `npm install`, then `npm run build`.
import { execSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
copyFileSync(path.join(here, 'CREDITS.md'), path.join(here, 'public/CREDITS.md'));   // (the credits go out with the game)
// (which recordings are there, for the game to ask only for those: the music is always there and is not listed)
const sound = path.join(here, 'public/sound'); mkdirSync(sound, { recursive: true });
writeFileSync(path.join(sound, 'have.json'), JSON.stringify(readdirSync(sound).filter((n) => n.endsWith('.ogg') && !n.startsWith('music-')).map((n) => n.slice(0, -4)).sort()));
execSync(`node "${path.join(here, 'node_modules/vite/bin/vite.js')}" build --config vite.config.mjs`, { cwd: here, stdio: 'inherit' });
