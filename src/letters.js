// The game's own lettering: fat round capitals, as painted on a wall with a wide brush and cut round like a sticker.
// Nothing here is taken from a typeface: every letter is a few strokes of one fat pen on a small grid, drawn by the
// browser as SVG (so it is sharp at any size, and its colours are the page's to set and to change).
//
//   letter(text, opts)   gives the markup of one line: three layers of the same strokes (a hard shadow, an edge,
//                        and the paint), which the page colours through --shade, --edge and --paint; an @ in the
//                        text is the ball, and an upside-down ! is an I with the ball for its dot
//   ballMark(size)       the ball by itself
//
// A capital is 1 high, its top at 0 and its foot at 1; each sign is [how wide its strokes reach, its strokes].
const W = 0.25;   // the pen's width, as a part of a capital's height
const O = 'M0.3 0 A0.3 0.3 0 0 1 0.6 0.3 L0.6 0.7 A0.3 0.3 0 0 1 0 0.7 L0 0.3 A0.3 0.3 0 0 1 0.3 0 Z';
const P = 'M0 1 L0 0 L0.3 0 A0.27 0.27 0 0 1 0.3 0.54 L0 0.54';
const dot = (x, y) => `M${x} ${y} L${x} ${y + 0.001}`;
const G = {
  A: [0.64, 'M0 1 L0.32 0 L0.64 1 M0.13 0.68 L0.51 0.68'],
  B: [0.58, 'M0 0 L0 1 M0 0 L0.3 0 A0.25 0.25 0 0 1 0.3 0.5 L0 0.5 M0.3 0.5 L0.33 0.5 A0.25 0.25 0 0 1 0.33 1 L0 1'],
  C: [0.58, 'M0.58 0.25 A0.29 0.29 0 0 0 0 0.29 L0 0.71 A0.29 0.29 0 0 0 0.58 0.75'],
  D: [0.58, 'M0 0 L0.28 0 A0.3 0.3 0 0 1 0.58 0.3 L0.58 0.7 A0.3 0.3 0 0 1 0.28 1 L0 1 Z'],
  E: [0.5, 'M0.5 0 L0 0 L0 1 L0.5 1 M0 0.5 L0.42 0.5'],
  F: [0.5, 'M0.5 0 L0 0 L0 1 M0 0.5 L0.42 0.5'],
  G: [0.6, 'M0.58 0.25 A0.29 0.29 0 0 0 0 0.29 L0 0.71 A0.29 0.29 0 0 0 0.58 0.71 L0.58 0.54 L0.36 0.54'],
  H: [0.58, 'M0 0 L0 1 M0.58 0 L0.58 1 M0 0.5 L0.58 0.5'],
  I: [0, 'M0 0 L0 1'],
  J: [0.46, 'M0.46 0 L0.46 0.74 A0.23 0.26 0 0 1 0 0.74'],
  K: [0.58, 'M0 0 L0 1 M0.56 0 L0 0.58 M0.2 0.42 L0.58 1'],
  L: [0.48, 'M0 0 L0 1 L0.48 1'],
  M: [0.78, 'M0 1 L0 0 L0.39 0.62 L0.78 0 L0.78 1'],
  N: [0.6, 'M0 1 L0 0 L0.6 1 L0.6 0'],
  O: [0.6, O],
  P: [0.57, P],
  Q: [0.6, `${O} M0.38 0.72 L0.64 1.04`],
  R: [0.58, `${P} M0.27 0.54 L0.58 1`],
  S: [0.56, 'M0.54 0.2 A0.26 0.25 0 0 0 0.28 0 A0.26 0.25 0 0 0 0.28 0.5 A0.26 0.25 0 0 1 0.28 1 A0.27 0.25 0 0 1 0 0.8'],
  T: [0.58, 'M0 0 L0.58 0 M0.29 0 L0.29 1'],
  U: [0.6, 'M0 0 L0 0.7 A0.3 0.3 0 0 0 0.6 0.7 L0.6 0'],
  V: [0.62, 'M0 0 L0.31 1 L0.62 0'],
  W: [0.88, 'M0 0 L0.2 1 L0.44 0.32 L0.68 1 L0.88 0'],
  X: [0.58, 'M0 0 L0.58 1 M0.58 0 L0 1'],
  Y: [0.6, 'M0 0 L0.3 0.52 L0.6 0 M0.3 0.52 L0.3 1'],
  Z: [0.54, 'M0 0 L0.54 0 L0 1 L0.54 1'],
  0: [0.54, 'M0.27 0 A0.27 0.3 0 0 1 0.54 0.3 L0.54 0.7 A0.27 0.3 0 0 1 0 0.7 L0 0.3 A0.27 0.3 0 0 1 0.27 0 Z'],
  1: [0.22, 'M0 0.24 L0.22 0 L0.22 1'],
  2: [0.54, 'M0 0.27 A0.27 0.27 0 0 1 0.54 0.27 Q0.54 0.5 0 1 L0.54 1'],
  3: [0.54, 'M0.02 0.14 A0.26 0.25 0 1 1 0.24 0.5 A0.27 0.25 0 1 1 0 0.86'],
  4: [0.58, 'M0.42 1 L0.42 0 L0 0.7 L0.58 0.7'],
  5: [0.54, 'M0.5 0 L0.05 0 L0 0.44 L0.26 0.44 A0.28 0.28 0 0 1 0.26 1 A0.3 0.28 0 0 1 0 0.84'],
  6: [0.54, 'M0.48 0.06 Q0.04 0.1 0 0.72 A0.27 0.27 0 1 0 0.54 0.72 A0.27 0.27 0 1 0 0 0.72'],
  7: [0.54, 'M0 0 L0.54 0 L0.2 1'],
  8: [0.54, 'M0.27 0 A0.23 0.25 0 1 1 0.27 0.5 A0.23 0.25 0 1 1 0.27 0 M0.27 0.5 A0.27 0.25 0 1 1 0.27 1 A0.27 0.25 0 1 1 0.27 0.5'],
  9: [0.54, 'M0.06 0.94 Q0.5 0.9 0.54 0.28 A0.27 0.27 0 1 0 0 0.28 A0.27 0.27 0 1 0 0.54 0.28'],
  '.': [0, dot(0, 1)], ',': [0.06, 'M0.06 1 L0 1.2'], ':': [0, `${dot(0, 0.36)} ${dot(0, 1)}`], '!': [0, `M0 0 L0 0.58 ${dot(0, 1)}`],
  '?': [0.5, `M0 0.25 A0.25 0.25 0 1 1 0.25 0.5 L0.25 0.6 ${dot(0.25, 1)}`], '-': [0.3, 'M0 0.52 L0.3 0.52'], "'": [0, 'M0 0 L0 0.18'],
  '/': [0.4, 'M0 1 L0.4 0'], '+': [0.44, 'M0 0.52 L0.44 0.52 M0.22 0.3 L0.22 0.74'], '<': [0.26, 'M0.26 0.2 L0 0.5 L0.26 0.8'], '>': [0.26, 'M0 0.2 L0.26 0.5 L0 0.8'],
  '·': [0, dot(0, 0.52)],
};
const DOTTED = '\u00a1', DOT = 0.27;   // (an upside-down ! is an I with the ball for its dot: how big the ball is)
const GAP = 0.13, SPACE = 0.34, BALLW = 1.3;   // (the ball is as tall as a letter with its paint)

// The ball, as it is painted: the game's own (cream, with dark blue and orange spots), flat. It is 2 across, about its middle.
export function ballInner() {
  let spots = '<circle r="0.3" fill="#2b3a67"/>';
  for (let i = 0; i < 5; i++) { const a = (-90 + 36 + i * 72) * Math.PI / 180; spots += `<circle cx="${(Math.cos(a) * 0.8).toFixed(3)}" cy="${(Math.sin(a) * 0.8).toFixed(3)}" r="0.3" fill="${i % 2 ? '#2b3a67' : '#ff7a3d'}"/>`; }
  // (its edge is drawn last and broad, over where the spots run out past it)
  return `<g transform="scale(0.877)"><circle r="0.9" fill="#fff8ea"/>${spots}<circle r="1" fill="none" stroke="var(--edge, #17243a)" stroke-width="0.28"/></g>`;
}
/** The ball by itself, as markup: `size` across (px). */
export const ballMark = (size = 24, cls = '') => `<svg class="ball ${cls}" width="${size}" height="${size}" viewBox="-1 -1 2 2">${ballInner()}</svg>`;

/** How wide a line comes out, in capital heights (its paint only, without edge or shadow). */
export function wide(text) {
  let x = 0; for (const c of String(text).toUpperCase()) x += c === ' ' ? SPACE : c === '@' ? BALLW + GAP : c === DOTTED ? DOT * 2 + GAP : (G[c] ? G[c][0] : 0.3) + W + GAP;
  return Math.max(0, x - GAP);
}

/**
 * One line, as markup. `size`: the height of a capital (px); `edge`: how far the edge stands out round the paint, as
 * a part of that height; `drop`: how far below the shadow lies; `wobble`: how unlike each other the letters stand
 * (each a little turned and a little up or down, as painted by hand: the same text, the same way); `cls`: a class of
 * its own; `bare`: with no size of its own (the page sizes it). Sizes are in the page's own unit (--u: 1 on a window
 * 900 high). The page colours it: --paint, --edge and --shade.
 */
// 한글 등 자체 글자표(G)에 없는 문자가 섞이면, 같은 세 겹(그림자·테두리·페인트) 느낌의 SVG <text>로 그린다.
// 폰트는 Jua(OFL): 통통하고 둥근 손그림체와 어울리는 굵은 고딕.
const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3\uFF01-\uFF60]/;
function letterText(s, { size, edge, drop, cls, bare }) {
  const F = 1.18;   // 글자 크기: 대문자 높이 1에 대한 비율 (Jua의 x-높이에 맞춤)
  const pad = W / 2 + edge + 0.03;
  let units = 0;
  for (const c of s) units += HANGUL.test(c) ? 1.04 : c === ' ' ? 0.38 : /[0-9]/.test(c) ? 0.66 : /[A-Z]/.test(c) ? 0.74 : 0.4;
  const w = units * F + pad * 2, h = 1 + pad * 2 + drop + 0.18, base = pad + F * 0.82;
  const body = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const attrs = `x="${pad.toFixed(3)}" y="${base.toFixed(3)}" font-family="'Jua','Noto Sans KR',sans-serif" font-size="${F}" font-weight="400"`;
  const px = (v) => (v * size).toFixed(1);
  return `<svg class="lt lt-ko ${cls}"${bare ? '' : ` style="width:calc(${px(w)}px * var(--u, 1));height:calc(${px(h)}px * var(--u, 1))"`} viewBox="0 0 ${w.toFixed(3)} ${h.toFixed(3)}" aria-label="${s.replace(/[&<>"]/g, '')}" role="img">`
    + `<text ${attrs} fill="var(--shade)" transform="translate(0 ${drop})">${body}</text>`
    + `<text ${attrs} fill="var(--edge)" stroke="var(--edge)" stroke-width="0.16" stroke-linejoin="round">${body}</text>`
    + `<text ${attrs} fill="var(--paint)">${body}</text></svg>`;
}

export function letter(text, { size = 24, edge = 0.09, drop = 0.1, wobble = 1, cls = '', bare = false } = {}) {
  const s = String(text).toUpperCase();
  if ([...s].some((c) => HANGUL.test(c))) return letterText(s, { size, edge, drop, cls, bare });
  const pad = W / 2 + edge + 0.03, w = wide(s) + pad * 2, h = 1 + pad * 2 + drop + 0.06;
  let x = pad + W / 2, inner = '', over = '', seed = 7;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]; if (c === ' ') { x += SPACE; continue; }
    // (an @ is the ball, standing where a letter would: it turns about its own middle, if the page turns it)
    if (c === '@') { const r = BALLW / 2; over += `<circle cx="${(x - W / 2 + r).toFixed(3)}" cy="${(pad + 0.5 + drop).toFixed(3)}" r="${r.toFixed(3)}" fill="var(--shade)"/><g transform="translate(${(x - W / 2 + r).toFixed(3)} ${(pad + 0.5).toFixed(3)}) scale(${r.toFixed(3)})"><g class="lt-ball">${ballInner()}</g></g>`; x += BALLW + GAP; continue; }
    if (c === DOTTED) {
      const cx = (x - W / 2 + DOT).toFixed(3);
      inner += `<path transform="translate(${cx} ${pad.toFixed(3)})" d="M0 0.62 L0 1"/>`;
      over += `<circle cx="${cx}" cy="${(pad + 0.16 + drop).toFixed(3)}" r="${DOT}" fill="var(--shade)"/><g transform="translate(${cx} ${(pad + 0.16).toFixed(3)}) scale(${DOT})"><g class="lt-ball">${ballInner()}</g></g>`;
      x += DOT * 2 + GAP; continue;
    }
    const g = G[c] ?? G['-']; seed = (seed * 31 + c.charCodeAt(0) * 17 + i * 101) % 9973;
    const r = ((seed % 100) / 100 - 0.5) * 5 * wobble, dy = (((seed >> 3) % 100) / 100 - 0.5) * 0.05 * wobble;
    inner += `<path transform="translate(${x.toFixed(3)} ${(pad + dy).toFixed(3)}) rotate(${r.toFixed(2)} ${(g[0] / 2).toFixed(3)} 0.5)" d="${g[1]}"/>`;
    x += g[0] + W + GAP;
  }
  const px = (v) => (v * size).toFixed(1);
  return `<svg class="lt ${cls}"${bare ? '' : ` style="width:calc(${px(w)}px * var(--u, 1));height:calc(${px(h)}px * var(--u, 1))"`} viewBox="0 0 ${w.toFixed(3)} ${h.toFixed(3)}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-label="${s.replace(/[&<>"]/g, '')}" role="img">`
    + `<g class="lt-s" stroke-width="${(W + edge * 2).toFixed(3)}" transform="translate(0 ${drop})">${inner}</g><g class="lt-e" stroke-width="${(W + edge * 2).toFixed(3)}">${inner}</g><g class="lt-p" stroke-width="${W}">${inner}</g>${over}</svg>`;
}
