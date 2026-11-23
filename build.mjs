// Builds the game into dist/ (index.html at the top): `npm install`, then `npm run build`.
import { execSync } from 'node:child_process';
import { copyFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
copyFileSync(path.join(here, 'CREDITS.md'), path.join(here, 'public/CREDITS.md'));   // (the credits go out with the game)
execSync(`node "${path.join(here, 'node_modules/vite/bin/vite.js')}" build --config vite.config.mjs`, { cwd: here, stdio: 'inherit' });
