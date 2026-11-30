// The game's build: index.html at the top of dist, every path relative, nothing from other hosts.
import { fileURLToPath } from 'node:url';
import { letter, ballMark } from './src/letters.js';

const here = fileURLToPath(new URL('.', import.meta.url));

// (the game's name and its ball are set into the page as it is built, in the game's own lettering, so that they are
// there on the poster before any of the game's code has been fetched)
const NAME = 'FR\u00a1ENDLIES';
const drawn = {
  name: 'drawn',
  transformIndexHtml: (html) => html.replaceAll('<!--logo-->', letter(NAME, { size: 100, drop: 0.13, wobble: 1.2, bare: true })).replaceAll('<!--ball-->', ballMark('100%').replace('width="100%" height="100%"', 'width="100%" height="100%" style="--edge:#17243a"')),
};

export default {
  root: here,
  plugins: [drawn],
  base: './',
  build: {
    target: 'es2022',
    outDir: `${here}dist`,
    emptyOutDir: true,
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    chunkSizeWarningLimit: 4000,
    // three's notice, and any other library's, into the release
    license: { fileName: 'THIRD-PARTY-NOTICES.md' },
  },
};
