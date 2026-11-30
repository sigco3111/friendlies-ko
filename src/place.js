// Where the match is played: a street football court on a terrace high in a hillside favela, on a bright afternoon.
//
// The court is painted concrete, worn and cracked, with a low wall round it covered in murals and a wire cage above
// that. Up the hill behind it and at both ends are little houses stacked on one another, every one a different
// colour; on the open side the roofs fall away below the court to a bay, with green hills across the water.
//
// The houses are a handful of modelled, painted pieces (`public/place/*.glb`: a stack of three, a terrace, a house
// and a low one, each in a near and a far version), set out by the hundred, turned and sized a little differently
// each time. If the pieces are not there, plain blocks built here stand in for them. The court, its walls and the
// paintings on them are made here. None of it decides anything: the match's own walls are where they always were.
import * as THREE from 'three';
import { BALL, NET } from './match.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function rolls(seed) { let a = seed; return () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296); }

// the paint the houses are done in, their roofs, their doors, and the paint on the walls of the court
const PAINT = ['#f6a5b8', '#ffd87a', '#6fd0cc', '#ffb07a', '#a5dba0', '#f8e8c4', '#f08a80', '#93c4ea', '#f6a5b8', '#f4c493', '#7fcab0', '#ffe59a', '#fff3dc', '#ffcf6b'];
const ROOFS = ['#b5613c', '#c96a45', '#8fa3b0', '#a0553a', '#6f8f86', '#9a8f84'];
const DOORS = ['#2f6f8f', '#8a4b2f', '#3c7a52', '#b0413e', '#5a4a8a'];
const VIVID = ['#ffcf33', '#19a974', '#2f7fe0', '#ff5d8f', '#ff7f32', '#8f5fe8', '#12b5c9', '#e63946'];
const SOFT = ['#f9a9c9', '#ffe08a', '#c9a8f2', '#f9a9c9', '#ffe08a', '#a8dcc0'];   // the little flags
const WORDS = ['GOL!', 'BOLA', 'GINGA', 'ALEGRIA', 'CRAQUE', 'VAI!', 'OLÉ', 'RUA 10'];
const SEA = -30;     // how far below the court the bay lies
// the modelled pieces: how wide each is made (m), and how far it is turned so that its front faces the way it is set
// (and `often`: how often it is chosen; `low`: whether it is low enough to stand in the first row on the open side)
const PIECES = {
  stack: { wide: 10.2, often: 3 }, row: { wide: 13.6, often: 3 }, house: { wide: 6.7, often: 2 }, low: { wide: 8.2, often: 1, low: true },
  tall: { wide: 6.9, often: 2 }, bar: { wide: 8.2, often: 1.5 }, twin: { wide: 10.7, often: 2.5 }, climb: { wide: 9.9, often: 2.5 }, brick: { wide: 6.9, often: 2 }, shed: { wide: 11.2, often: 1, low: true },
  corner: { wide: 7.7, often: 2 }, shop: { wide: 7.7, often: 2 }, long: { wide: 14.3, often: 1.5 }, tower: { wide: 6.7, often: 2 },
  // (what fills the hill between houses, and what grows on it: never chosen as a house)
  stairs: { wide: 6.4, fill: true },
  tree: { wide: 7, plant: true }, palms: { wide: 5.4, plant: true }, banana: { wide: 3.6, plant: true },
};
/** Loads the pieces, each made the size it is to be, standing on the ground at its middle. Nothing, if they are not there. */
// (fetched and taken apart once, and kept: the match after the title stands the same pieces up again)
let kitOnce = null;
async function loadKit() {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const kit = {};
  await Promise.all(Object.keys(PIECES).map(async (name) => {
    try {
      const made = {};
      await Promise.all(['near', 'far'].map(async (lod) => {
      const gltf = await loader.loadAsync(`./place/${name}${lod === 'far' ? '-far' : ''}.glb`), found = [];
      gltf.scene.updateMatrixWorld(true); gltf.scene.traverse((o) => { if (o.isMesh) found.push(o); });
      // (as they are stored, their points are whole numbers to be scaled: made plain numbers before they are moved about)
      const plain = (o) => { const g = o.geometry.clone(); for (const key of ['position', 'normal']) { const at = g.attributes[key]; if (!at) continue; const arr = new Float32Array(at.count * 3); for (let i = 0; i < at.count; i++) for (let c = 0; c < 3; c++) arr[i * 3 + c] = at.getComponent(i, c); g.setAttribute(key, new THREE.BufferAttribute(arr, 3)); } return g.applyMatrix4(o.matrixWorld); };
      const g = found.length === 1 ? plain(found[0]) : mergeGeometries(found.map(plain));
      g.computeBoundingBox(); const b = g.boundingBox, k = PIECES[name].wide / Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
      g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2).scale(k, k, k).rotateY(PIECES[name].turn ?? 0); g.computeBoundingBox();
      const mat = found[0].material; mat.roughness = 0.9; mat.metalness = 0;
      made[lod] = { g, mat, wide: g.boundingBox.max.x - g.boundingBox.min.x, deep: g.boundingBox.max.z - g.boundingBox.min.z, high: g.boundingBox.max.y };
      }));
      kit[name] = made;
    } catch { /* (that piece is not there: the others do) */ }
  }));
  if (!Object.keys(kit).length) return null;
  // (in the order they are listed, whichever came first: so that the place is set out the same way every time)
  return Object.fromEntries(Object.keys(PIECES).filter((name) => kit[name]).map((name) => [name, kit[name]]));
}
const TALL = 4.4;    // how high the cage stands
const LAYOUT = 2026; // which setting-out of the houses is used

/** Shapes gathered up and drawn as one: each is put where it goes and given its colour, a little darker toward its foot. */
function gather() {
  const parts = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), v = new THREE.Vector3(), s = new THREE.Vector3();
  return {
    add(geo, x, y, z, { sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0, colour = '#ffffff', foot = 0 } = {}) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), s.set(sx, sy, sz)));
      const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3); c.set(colour);
      let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) { const yy = p.getY(i); if (yy < lo) lo = yy; if (yy > hi) hi = yy; }
      for (let i = 0; i < n; i++) { const k = 1 - foot * (1 - (p.getY(i) - lo) / Math.max(0.001, hi - lo)); col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv');
      parts.push(g);
    },
    mesh(material) { const o = new THREE.Mesh(mergeGeometries(parts), material); for (const g of parts) g.dispose(); return o; },
  };
}

/** The court's lines. */
function marks(g, m, px, X, Z) {
  const { L, W, goal } = m;
    g.strokeStyle = g.fillStyle = 'rgba(250,248,238,0.96)'; g.lineWidth = 0.13 * px; g.lineJoin = 'round';
  const edge = 0.35;
  g.strokeRect(X(-L / 2 + edge), Z(-W / 2 + edge), (L - 2 * edge) * px, (W - 2 * edge) * px);
  g.beginPath(); g.moveTo(X(0), Z(-W / 2 + edge)); g.lineTo(X(0), Z(W / 2 - edge)); g.stroke();
  g.beginPath(); g.arc(X(0), Z(0), W * 0.17 * px, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(X(0), Z(0), 0.2 * px, 0, Math.PI * 2); g.fill();
  for (const s of [-1, 1]) {
    const deep = L * 0.13, half = goal.half + 2.2, x0 = s > 0 ? L / 2 - edge - deep : -L / 2 + edge;
    g.strokeRect(X(x0), Z(-half), deep * px, 2 * half * px);
    g.beginPath(); g.arc(X(s * (L / 2 - edge - deep)), Z(0), half * 0.55 * px, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2); g.stroke();
  }
}

/** The court's surface: painted concrete in a sun-faded green, mottled, worn through in patches, cracked, with the lines on it. */
function court(m, painted) {
  const { L, W, goal } = m, px = painted ? Math.min(128, Math.floor(4096 / L)) : Math.min(64, Math.floor(2048 / L));
  return canvas(Math.round(L * px), Math.round(W * px), (g, w, h) => {
    const X = (x) => (x + L / 2) * px, Z = (z) => (z + W / 2) * px, roll = rolls(4321);
    if (painted) {
      // (the painted surface, and on it the lines, a little rubbed away; and the dark at the foot of the wall)
      g.drawImage(painted, 0, 0, w, h);
      marks(g, m, px, X, Z);
      for (let i = 0; i < L * W * 14; i++) { const x = roll() * w, y = roll() * h; g.drawImage(painted, x / w * painted.width, y / h * painted.height, 6, 6, x, y, 2 + roll() * 3, 2 + roll() * 3); }
      for (const [x0, y0, x1, y1] of [[0, 0, 0, 0.9 * px], [0, h, 0, h - 0.9 * px], [0, 0, 0.9 * px, 0], [w, 0, w - 0.9 * px, 0]]) { const grad = g.createLinearGradient(x0, y0, x1, y1); grad.addColorStop(0, 'rgba(20,40,45,0.4)'); grad.addColorStop(1, 'rgba(20,40,45,0)'); g.fillStyle = grad; g.fillRect(0, 0, w, h); }
      return;
    }
    g.fillStyle = '#6fb09d'; g.fillRect(0, 0, w, h);
    // (the paint is never one colour: broad soft clouds of lighter and darker)
    for (let i = 0; i < 520; i++) { g.fillStyle = roll() < 0.5 ? 'rgba(140,205,180,0.07)' : 'rgba(30,90,80,0.07)'; g.beginPath(); g.ellipse(roll() * w, roll() * h, 30 + roll() * 110, 20 + roll() * 60, roll() * 3, 0, Math.PI * 2); g.fill(); }
    marks(g, m, px, X, Z);
    // (where the paint has worn through to the concrete: ragged patches, most where feet go most, over the lines too)
    // (each a wandering trail of small flakes, sharp at the edge, with a darker lip where the paint has lifted)
    const patch = (x, y, big, alpha) => { let a = roll() * 6.3; const n = 26 + Math.floor(roll() * 30); for (const [grow, colour] of [[1.12, `rgba(60,110,98,${alpha * 0.55})`], [1, `rgba(188,180,160,${alpha})`]]) { let cx = x, cy = y, aa = a; const r2 = rolls(Math.floor(x * 7 + y * 13)); g.fillStyle = colour; for (let k = 0; k < n; k++) { aa += (r2() - 0.5) * 4.4; cx += Math.cos(aa) * big * 0.085; cy += Math.sin(aa) * big * 0.06; if (Math.hypot(cx - x, cy - y) > big * 0.6) { cx = x + (cx - x) * 0.4; cy = y + (cy - y) * 0.4; } const r = big * (0.1 + r2() * 0.22) * grow; g.beginPath(); g.ellipse(cx, cy, r, r * (0.5 + r2() * 0.5), r2() * 3, 0, Math.PI * 2); g.fill(); } } };
    for (let i = 0; i < 10; i++) patch(roll() * w, roll() * h, (0.8 + roll() * 1.3) * px, 0.62 + roll() * 0.25);
    for (const s of [-1, 1]) patch(X(s * (L / 2 - 2.0)), Z((roll() - 0.5) * 2), 2.0 * px, 0.7);
    patch(X(0.4), Z(0.3), 1.3 * px, 0.5);
    // (and the dark that gathers at the foot of the wall, all round)
    for (const [x0, y0, x1, y1] of [[0, 0, 0, 0.9 * px], [0, h, 0, h - 0.9 * px], [0, 0, 0.9 * px, 0], [w, 0, w - 0.9 * px, 0]]) { const grad = g.createLinearGradient(x0, y0, x1, y1); grad.addColorStop(0, 'rgba(20,40,45,0.42)'); grad.addColorStop(1, 'rgba(20,40,45,0)'); g.fillStyle = grad; g.fillRect(0, 0, w, h); }
    // (cracks: thin, wandering, forking)
    g.lineCap = 'round';
    const crack = (x, y, a, long, wide) => { g.strokeStyle = 'rgba(28,52,48,0.55)'; g.lineWidth = wide; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < long; k++) { a += (roll() - 0.5) * 1.1; x += Math.cos(a) * (6 + roll() * 12); y += Math.sin(a) * (6 + roll() * 12); g.lineTo(x, y); if (wide > 1 && roll() < 0.16) { g.stroke(); crack(x, y, a + (roll() < 0.5 ? 0.9 : -0.9), 3 + Math.floor(roll() * 4), 1); g.strokeStyle = 'rgba(28,52,48,0.55)'; g.lineWidth = wide; g.beginPath(); g.moveTo(x, y); } } g.stroke(); };
    for (let i = 0; i < 13; i++) crack(roll() * w, roll() * h, roll() * 6.3, 7 + Math.floor(roll() * 9), 1.8);
    // (and grit all over it)
    for (let i = 0; i < 26000; i++) { g.fillStyle = roll() < 0.5 ? 'rgba(20,60,55,0.16)' : 'rgba(215,235,220,0.14)'; g.fillRect(roll() * w, roll() * h, 1 + roll() * 1.6, 1 + roll() * 1.6); }
  });
}

/** Bare concrete, to be laid like tiles: pale, stained, speckled. */
const concrete = () => { const t = canvas(256, 256, (g) => { const roll = rolls(77); g.fillStyle = '#cbc3b2'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 60; i++) { g.fillStyle = roll() < 0.5 ? 'rgba(255,250,235,0.10)' : 'rgba(90,80,65,0.08)'; g.beginPath(); g.ellipse(roll() * 256, roll() * 256, 14 + roll() * 40, 10 + roll() * 26, roll() * 3, 0, Math.PI * 2); g.fill(); } for (let i = 0; i < 3500; i++) { g.fillStyle = roll() < 0.5 ? 'rgba(70,60,50,0.18)' : 'rgba(255,255,245,0.16)'; g.fillRect(roll() * 256, roll() * 256, 1.3, 1.3); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

/** A stretch of the court's wall, painted: panel after panel of patterns, words and a flag, grimy at the foot and chipped. */
/** How many painted stretches a wall this long takes. */
const stretches = (len, high = 0.95) => Math.max(1, Math.round(len / high / 8.5));
function mural(len, seed, strips, high = 0.95) {
  if (strips) {
    // Painted stretches of wall, each seven times as long as it is high, laid end to end from the `seed`th on: each is
    // the bare wall with a few murals painted on it by hand, so nothing is cut and nothing comes twice on a wall.
    // (Where two meet, one is faded into the other.)
    const tall = 256, wide = Math.min(8192, Math.round(len * tall / high)), n = stretches(len, high), each = wide / n, lap = 40;
    return canvas(wide, tall, (g) => {
      for (let i = 0; i < n; i++) {
        const img = strips[(seed + i) % strips.length];
        // (the middle of each, from top to bottom: so that what is painted on it nearly fills the wall's height)
        const y0 = img.height * 0.09, hh = img.height * 0.82;
        if (!i) { g.drawImage(img, 0, y0, img.width, hh, 0, 0, each + 1, tall); continue; }
        const c = document.createElement('canvas'); c.width = Math.ceil(each + lap); c.height = tall; const h = c.getContext('2d');
        h.drawImage(img, 0, y0, img.width, hh, 0, 0, c.width, tall); h.globalCompositeOperation = 'destination-in';
        const fade = h.createLinearGradient(0, 0, lap, 0); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)'); h.fillStyle = fade; h.fillRect(0, 0, c.width, tall);
        g.drawImage(c, i * each - lap, 0);
      }
      // (dirt risen from the ground, and light along the top)
      const dirt = g.createLinearGradient(0, 0, 0, tall); dirt.addColorStop(0, 'rgba(255,250,235,0.14)'); dirt.addColorStop(0.5, 'rgba(60,45,35,0)'); dirt.addColorStop(1, 'rgba(60,45,35,0.38)'); g.fillStyle = dirt; g.fillRect(0, 0, wide, tall);
    });
  }
  const wide = Math.min(4096, Math.round(len * 120)), tall = 128;
  return canvas(wide, tall, (g) => {
    const roll = rolls(seed);
    g.save(); g.scale(wide / len, tall / high);   // (from here, drawn in metres)
    let x = 0, last = -1, word = Math.floor(roll() * WORDS.length), flagged = false;
    while (x < len - 0.01) {
      const w = Math.min(len - x, len - x < 3.4 ? len - x : 1.7 + roll() * 2.3);
      let ci; do ci = Math.floor(roll() * VIVID.length); while (ci === last); last = ci;
      const a = VIVID[ci], b = VIVID[(ci + 2 + Math.floor(roll() * 3)) % VIVID.length], c = VIVID[(ci + 5) % VIVID.length];
      g.save(); g.beginPath(); g.rect(x, 0, w, high); g.clip();
      g.fillStyle = a; g.fillRect(x, 0, w, high);
      let kind = Math.floor(roll() * 8); if (kind === 6 && flagged) kind = 0; if (kind === 5 && w < 2) kind = 3;
      if (kind === 0) { g.lineWidth = 0.09; g.lineJoin = 'miter'; [b, '#fffaf0', c].forEach((col, k) => { g.strokeStyle = col; g.beginPath(); for (let i = 0; i <= w / 0.3 + 1; i++) g.lineTo(x + i * 0.3, 0.2 + k * 0.24 + (i % 2 ? 0.16 : 0)); g.stroke(); }); }
      else if (kind === 1) { [b, c].forEach((col, k) => { g.fillStyle = col; g.beginPath(); g.moveTo(x, high); for (let i = 0; i <= 24; i++) g.lineTo(x + w * i / 24, 0.38 + k * 0.26 + Math.sin(i * 0.9 + k * 2) * 0.1); g.lineTo(x + w, high); g.fill(); }); }
      else if (kind === 2) { g.strokeStyle = c; g.lineWidth = 0.07; for (let i = 0; i < 14; i++) { const t = i / 14 * Math.PI * 2; g.beginPath(); g.moveTo(x + w / 2 + Math.cos(t) * 0.36, 0.5 + Math.sin(t) * 0.36); g.lineTo(x + w / 2 + Math.cos(t) * 0.75, 0.5 + Math.sin(t) * 0.75); g.stroke(); } g.fillStyle = b; g.beginPath(); g.arc(x + w / 2, 0.5, 0.3, 0, Math.PI * 2); g.fill(); }
      else if (kind === 3) { for (let i = 0; i < w / 0.34; i++) for (let k = 0; k < 3; k++) { g.fillStyle = (i + k) % 2 ? b : '#fffaf0'; g.beginPath(); g.arc(x + 0.2 + i * 0.34, 0.17 + k * 0.3, 0.1, 0, Math.PI * 2); g.fill(); } }
      else if (kind === 4) { g.strokeStyle = b; g.lineWidth = 0.16; for (let i = -3; i < w / 0.42 + 3; i++) { g.beginPath(); g.moveTo(x + i * 0.42, high + 0.1); g.lineTo(x + i * 0.42 + 0.7, -0.1); g.stroke(); } }
      else if (kind === 5) {
        g.save(); g.translate(x + w / 2, high * 0.55); g.scale(1 / 200, 1 / 200); g.rotate(-0.05);
        g.font = 'italic 900 130px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const text = WORDS[word++ % WORDS.length], fit = Math.min(1, (w * 200 * 0.84) / g.measureText(text).width); g.scale(fit, fit);
        g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = '#1d1b2a'; g.strokeText(text, 0, 0); g.fillStyle = '#1d1b2a'; g.fillText(text, 7, 9); g.fillStyle = '#fffaf0'; g.fillText(text, 0, 0);
        g.restore();
      } else if (kind === 6) { flagged = true; g.fillStyle = '#12a150'; g.fillRect(x, 0, w, high); const cx = x + w / 2; g.fillStyle = '#ffd400'; g.beginPath(); g.moveTo(cx - 0.72, 0.48); g.lineTo(cx, 0.08); g.lineTo(cx + 0.72, 0.48); g.lineTo(cx, 0.88); g.fill(); g.fillStyle = '#1f3fa8'; g.beginPath(); g.arc(cx, 0.48, 0.24, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 0.045; g.beginPath(); g.arc(cx, 0.76, 0.36, Math.PI * 1.22, Math.PI * 1.78); g.stroke(); }
      else { for (let i = 0; i < w / 0.44 + 1; i++) { g.fillStyle = i % 2 ? b : c; g.beginPath(); g.moveTo(x + i * 0.44 - 0.22, high); g.lineTo(x + i * 0.44, 0.3); g.lineTo(x + i * 0.44 + 0.22, high); g.fill(); g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(x + i * 0.44 + 0.22, 0.2, 0.06, 0, Math.PI * 2); g.fill(); } }
      g.restore(); x += w;
    }
    g.restore();
    // (old paint: dirt risen from the ground, light along the top, and chips where the concrete shows)
    const dirt = g.createLinearGradient(0, 0, 0, tall); dirt.addColorStop(0, 'rgba(255,250,235,0.10)'); dirt.addColorStop(0.5, 'rgba(60,45,35,0)'); dirt.addColorStop(1, 'rgba(50,38,30,0.5)'); g.fillStyle = dirt; g.fillRect(0, 0, wide, tall);
    for (let i = 0; i < len * 5; i++) { g.fillStyle = 'rgba(205,196,178,0.9)'; g.beginPath(); g.ellipse(roll() * wide, roll() < 0.6 ? tall - roll() * 22 : roll() * tall, 3 + roll() * 9, 2 + roll() * 5, roll() * 3, 0, Math.PI * 2); g.fill(); }
  });
}

/** Wire, woven in diamonds. */
const wire = () => { const t = canvas(64, 64, (g) => { g.strokeStyle = 'rgba(128,78,54,1)'; g.lineWidth = 6.5; g.beginPath(); g.moveTo(-4, 32); g.lineTo(32, -4); g.lineTo(68, 32); g.lineTo(32, 68); g.closePath(); g.stroke(); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const netting = () => { const t = canvas(128, 128, (g) => { g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 5; for (let i = 0; i <= 128; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

/** Builds the place into the scene. What it gives back moves the few things that move (`update`). */
/** `side`: where the view from the side looks from ({ eye, at, fov }), for the painting of the bay that is set up for it. */
export async function buildPlace(scene, m, side = null) {
  const kit = await (kitOnce ??= loadKit()); if (!kit) kitOnce = null;
  const image = (file) => new THREE.ImageLoader().loadAsync(`./place/${file}`).catch(() => null);
  const painted = await image('court.jpg'), strips = (await Promise.all(Array.from({ length: 15 }, (_, i) => image(`mural-${i}.jpg`)))).filter(Boolean);
  // (how it is set out comes of one number: the same number, the same place. `?place=<n>` in the address tries another.)
  const { L, W, goal } = m, roll = rolls(Number(new URLSearchParams(globalThis.location?.search ?? '').get('place') ?? LAYOUT));
  const TX = L / 2 + 1.9, TZ = W / 2 + 1.9, TN = W / 2 + 1.2;   // (and how far its near edge is: close under the wall)   // the terrace the court stands on: half its length and half its width
  const pick = (list) => list[Math.floor(roll() * list.length)];

  // --- the sky, the haze, and the light: a high warm sun out over the bay, and a sky that fills the shade ---
  // (The sky, the bay and the hills across it are a painting, on the inside of a great drum round everything: twice round,
  // the second the mirror of the first, so that it has no join. Its horizon is set at the height of the eye.)
  scene.background = new THREE.Color('#7fb2ea');
  scene.fog = new THREE.Fog('#e6eef2', 110, 700);
  try {
    const far = await new THREE.TextureLoader().loadAsync('./place/backdrop.jpg'); far.colorSpace = THREE.SRGBColorSpace; far.wrapS = THREE.MirroredRepeatWrapping; far.repeat.x = 2; far.anisotropy = 8;
    const R = 700, tall = Math.PI * R * far.image.height / far.image.width, drum = new THREE.Mesh(new THREE.CylinderGeometry(R, R, tall, 96, 1, true), new THREE.MeshBasicMaterial({ map: far, side: THREE.BackSide, fog: false, depthWrite: false }));
    drum.position.y = 7 - 0.42 * tall + tall / 2; drum.rotation.y = -Math.PI * 0.75; drum.renderOrder = -2; scene.add(drum);
  } catch { /* (no painting: the plain sky does) */ }
  scene.add(new THREE.HemisphereLight('#f2f4ff', '#ffe6c4', 2.5));
  const sun = new THREE.DirectionalLight('#ffe8c2', 2.6), swaps = [], stands = [];
  sun.position.set(-44, 66, 40); sun.target.position.set(0, 0, -6); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; sun.shadow.radius = 3; sun.shadow.intensity = 0.55;   // (shade is light and warm here: never dark)
  const reach = Math.max(L / 2 + 36, W / 2 + 40);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 190 });
  scene.add(sun);

  // --- the lie of the land: level where the court is, up the hill behind and at the ends, down to the bay in front ---
  // The court's terrace is cut into a hillside. Behind it, from its left corner rightward, and round its right end,
  // the hill goes on up, steep: nearly a storey for each row of houses. Its left end and its near side are open: there
  // the land falls away, to the bay far below. (A lane's width of level ground lies between the court and the hill.)
  const LANE = 0.5, STEEP = 0.85, ENDS = 0.6, XL = -L / 2 - 1;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lie = (x, z) => {
    const left = Math.max(0, -x - TX), right = Math.max(0, x - TX - LANE), back = Math.max(0, -z - TZ), near = Math.max(0, z - TN);
    const hill = smooth(XL - 3.6, XL - 1.6, x);   // (how much of the hill behind there is, this far along: it ends, as a wall ends, at the court's left corner)
    const up = Math.max(0, back - LANE) * STEEP * hill, round = right * ENDS * (near ? Math.max(0, 1 - near / 14) : 1);
    return { up: Math.max(up, round) + 0.3 * Math.min(up, round), out: Math.max(near, left, back * (1 - hill)) };
  };
  const ground = (x, z) => {
    let { up: h, out } = lie(x, z);
    if (h > 40) h = 40 + (h - 40) * 0.25;
    if (out) h -= Math.min(1.3, out * 1.5) + out * 0.5;
    return clamp(h, SEA - 1.2, 58);
  };
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  {
    // (Clean pale concrete where it is built on; green where it falls away or is too far up to build. What lies far
    // out on the open sides is a thing of its own, with the sea: left out of the view from the side, which has a
    // painting of the bay there instead.)
    const g = new THREE.PlaneGeometry(520, 360, 160, 110).rotateX(-Math.PI / 2).translate(0, 0, -10), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), green = new THREE.Color('#5f9a4e'), paved = new THREE.Color('#e2d8c6'), shade = new THREE.Color('#e2d6c0'), sand = new THREE.Color('#e6d6a4'), away = new Uint8Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), on = Math.abs(x) < TX && z > -TZ && z < TN, h = on ? -0.5 : ground(x, z), { out } = lie(x, z);
      p.setY(i, h); away[i] = out > 34 ? 1 : 0;
      const built = clamp(1 - Math.max((-z - TZ - 52) / 10, (x - TX - 40) / 10, (out - 16) / 12, 0), 0, 1), wild = -z > TZ + 1 && x < XL - 4 ? 0 : 1;   // (beyond the hill's left edge, behind the court: green, far below)
      c.copy(green).lerp(h > 0.4 ? shade : paved, built * wild); if (h < SEA + 2.5) c.lerp(sand, clamp((SEA + 2.5 - h) / 2, 0, 1));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const slabs = concrete(); slabs.repeat.set(86, 60);
    const here = [], there = [], idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) (away[idx[i]] && away[idx[i + 1]] && away[idx[i + 2]] ? there : here).push(idx[i], idx[i + 1], idx[i + 2]);
    const ground2 = g.clone(); g.setIndex(here); ground2.setIndex(there);
    const earth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: slabs });
    const land = new THREE.Mesh(g, earth); land.name = 'land'; land.receiveShadow = true; scene.add(land);
    var beyond = new THREE.Group(); scene.add(beyond);
    const far = new THREE.Mesh(ground2, earth); far.receiveShadow = true; beyond.add(far);
    const disc = new THREE.CircleGeometry(696, 72, 0, Math.PI * 2).rotateX(-Math.PI / 2), dp = disc.attributes.position, dc = new Float32Array(dp.count * 3), deep = new THREE.Color('#3d86c6'), pale = new THREE.Color('#82b6da');
    for (let i = 0; i < dp.count; i++) { c.copy(deep).lerp(pale, clamp(Math.hypot(dp.getX(i), dp.getZ(i)) / 696, 0, 1) ** 0.6); dc[i * 3] = c.r; dc[i * 3 + 1] = c.g; dc[i * 3 + 2] = c.b; }
    disc.setAttribute('color', new THREE.BufferAttribute(dc, 3));
    const sea = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); sea.position.y = SEA; beyond.add(sea);
  }
  // (the bay far below, as the view from the side sees it past the open corner: a painting, stood far off, facing that view)
  let bay = null;
  if (side) {
    const tex = await new THREE.TextureLoader().loadAsync('./place/bay.jpg').catch(() => null);
    if (tex) {
      tex.colorSpace = THREE.SRGBColorSpace;
      const eye = new THREE.PerspectiveCamera(side.fov, 16 / 9, 1, 3000); eye.position.copy(side.eye); eye.lookAt(side.at); eye.updateMatrixWorld(true);
      const far = 420, halfH = far * Math.tan(side.fov * Math.PI / 360), halfW = halfH * 16 / 9;
      // (it fills the picture's upper left: from beyond the left edge to a little right of the middle, from just above the far wall to above the top)
      bay = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 1.24, halfH * 1.16), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
      bay.position.set(-0.5 * halfW, 0.56 * halfH, -far).applyMatrix4(eye.matrixWorld); bay.quaternion.copy(eye.quaternion); scene.add(bay);
    }
  }

  // --- the court and the terrace it stands on ---
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(L, W).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: court(m, painted), roughness: 0.93, color: new THREE.Color(1.02, 1.04, 1.04) }));
  pitch.receiveShadow = true; scene.add(pitch);
  const slab = concrete(); slab.repeat.set(TX / 2, TZ / 2);
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(TX * 2, TZ + TN).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: slab, roughness: 0.95 })); apron.position.set(0, -0.012, (TN - TZ) / 2); apron.receiveShadow = true; scene.add(apron);

  const B = gather(), box = new THREE.BoxGeometry(1, 1, 1), tube = new THREE.CylinderGeometry(1, 1, 1, 10), leaf = new THREE.IcosahedronGeometry(1, 1);
  // (the walls that hold the terrace up, on its open sides)
  B.add(box, 0, -3.6, TN + 0.25, { sx: TX * 2 + 0.6, sy: 7.2, sz: 0.5, colour: '#b9ae9a', foot: 0.35 });
  B.add(box, -TX - 0.25, -3.6, (TN - TZ) / 2, { sx: 0.5, sy: 7.2, sz: TZ + TN + 0.6, colour: '#b9ae9a', foot: 0.35 });

  // --- the wall round the court, painted, and the cage above it ---
  const bare = new THREE.MeshStandardMaterial({ color: '#cdc5b4', roughness: 0.95 }), top = new RoundedBoxGeometry(1, 0.14, 0.44, 2, 0.06);
  let seed = 11, first = 0;
  const wall = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), art = new THREE.MeshStandardMaterial({ map: strips.length ? mural(len, (first += stretches(len)) - stretches(len), strips) : mural(len, seed++ * 97, null), roughness: 0.9 });
    const o = new THREE.Mesh(new THREE.BoxGeometry(len, 0.95, 0.3), [bare, bare, bare, bare, art, art]);
    o.position.set((x0 + x1) / 2, 0.475, (z0 + z1) / 2); o.rotation.y = Math.atan2(-(z1 - z0), x1 - x0); o.castShadow = o.receiveShadow = true; scene.add(o);
    B.add(top, (x0 + x1) / 2, 0.99, (z0 + z1) / 2, { sx: len + 0.1, ry: o.rotation.y, colour: '#d9d2c2' });
  };
  const chain = wire();
  const fence = (x0, z0, x1, z1, y0, y1, opacity) => {
    const len = Math.hypot(x1 - x0, z1 - z0), t = chain.clone(); t.repeat.set(len * 2.3, (y1 - y0) * 2.3); t.needsUpdate = true;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(len, y1 - y0), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity }));
    o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.rotation.y = Math.atan2(-(z1 - z0), x1 - x0); scene.add(o);
    return o;
  };
  // The cage is panels: each a frame of rusty pipe with wire in it, standing on the wall. All along the far side and
  // both ends; on the near side only a short one at each corner, so that the court is looked into over the wall.
  const RUST = '#8a4b30';
  let G = B; const nearWire = [];   // (the short panels on the near side are a thing of their own: they are taken away when they would be in the way)
  const post = (x, z, high = TALL) => G.add(tube, x, high / 2, z, { sx: 0.07, sy: high, sz: 0.07, colour: RUST, foot: 0.25 });
  const rail = (x0, z0, x1, z1, y) => G.add(box, (x0 + x1) / 2, y, (z0 + z1) / 2, { sx: Math.hypot(x1 - x0, z1 - z0), sy: 0.09, sz: 0.09, ry: Math.atan2(-(z1 - z0), x1 - x0), colour: RUST });
  const panels = (x0, z0, x1, z1, high = TALL, low = 1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 3.9));
    const wired = fence(x0, z0, x1, z1, low, high, 1); if (G !== B) nearWire.push(wired);
    for (let i = 0; i <= n; i++) post(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, high);
    for (const y of [high, low + 0.04, (high + low) / 2]) rail(x0, z0, x1, z1, y);
  };
  const zf = -W / 2 - 0.15, zn = W / 2 + 0.15, xe = L / 2 + 0.15, CORNER = Math.min(7, L * 0.235);
  wall(-xe, zf, xe, zf); wall(xe, zn, -xe, zn);
  panels(-xe, zf, xe, zf);
  const nearG = gather(); G = nearG; panels(-xe, zn, -xe + CORNER, zn); panels(xe - CORNER, zn, xe, zn); G = B;
  for (const s of [-1, 1]) {
    const x = s * xe, g0 = goal.half + 0.12;
    wall(x, s * zf, x, -s * g0); wall(x, s * g0, x, s * zn);
    panels(x, zf, x, -g0); G = nearG; panels(x, g0, x, zn); G = B;   // (the near half of each end goes with the near side: it stands between the eye and the goal)
    fence(x, -g0, x, g0, goal.high + 0.1, TALL, 0.9); rail(x, -g0, x, g0, TALL); rail(x, -g0, x, g0, goal.high + 0.14);
  }
  const nearFrame = nearG.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, transparent: true })); nearFrame.castShadow = true; scene.add(nearFrame);
  // --- the goals ---
  const white = new THREE.MeshStandardMaterial({ color: '#f7f4ea', roughness: 0.55 }), net = netting();
  // The nets give where the ball is in them, and shake after it. Each side of a net is a sheet of small squares, held
  // all round by the frame: where the ball is through where the sheet hangs, the sheet is on the ball; from there it is
  // drawn tight to its edges, as a net is, and when the ball is gone it springs back and shakes itself still.
  const nets = [], CELL = 0.15, _d = new THREE.Vector3();
  const panel = (a, b, c, d, out) => {   // (its four corners, in order round it; and which way is out of the goal)
    const w = (a.distanceTo(b) + d.distanceTo(c)) / 2, h = (a.distanceTo(d) + b.distanceTo(c)) / 2, nu = Math.max(4, Math.round(w / CELL)), nv = Math.max(4, Math.round(h / CELL)), n = (nu + 1) * (nv + 1);
    const rest = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [], p = new THREE.Vector3(), q = new THREE.Vector3();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * (nu + 1) + i; p.copy(a).lerp(b, i / nu); q.copy(d).lerp(c, i / nu); p.lerp(q, j / nv); rest.set([p.x, p.y, p.z], k * 3); uv.set([i / nu, j / nv], k * 2); if (i < nu && j < nv) idx.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1); }
    const geo = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(rest.slice(), 3); geo.setAttribute('position', at); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
    const t = net.clone(); t.repeat.set(w * 1.5, h * 1.5); t.needsUpdate = true;
    const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.95 })); o.frustumCulled = false; scene.add(o);
    nets.push({ rest, at, out: out.clone().normalize(), nu, nv, u: new Float32Array(n), v: new Float32Array(n), live: 0 });
  };
  const netsMove = (dt) => {
    const b = m.ball, R = BALL * 1.04, by = Math.abs(b.x) > L / 2 - 1.5;
    for (const N of nets) {
      if (!by && N.live <= 0) continue;
      const { rest, u, v, nu, nv, out } = N, W1 = nu + 1, steps = 3, h = Math.min(dt, 1 / 30) / steps; let moved = false;
      for (let s2 = 0; s2 < steps && h > 0; s2++) {
        for (let j = 1; j < nv; j++) for (let i = 1; i < nu; i++) { const k = j * W1 + i; v[k] += ((u[k - 1] + u[k + 1] + u[k - W1] + u[k + W1] - 4 * u[k]) * 2600 - u[k] * 30 - v[k] * 7) * h; }
        for (let j = 1; j < nv; j++) for (let i = 1; i < nu; i++) {
          const k = j * W1 + i; u[k] += v[k] * h;
          if (by) { _d.set(b.x - rest[k * 3], b.y - rest[k * 3 + 1], b.z - rest[k * 3 + 2]); const dn = _d.dot(out), r2 = _d.lengthSq() - dn * dn; if (r2 < R * R && dn > -R) { const need = dn + Math.sqrt(R * R - r2); if (need > u[k]) { u[k] = need; if (v[k] < 0) v[k] = 0; } } }
          if (Math.abs(u[k]) > 0.002 || Math.abs(v[k]) > 0.02) moved = true;
        }
      }
      N.live = moved ? 1 : N.live - dt;
      const pos = N.at.array; for (let k = 0; k < u.length; k++) { pos[k * 3] = rest[k * 3] + out.x * u[k]; pos[k * 3 + 1] = rest[k * 3 + 1] + out.y * u[k]; pos[k * 3 + 2] = rest[k * 3 + 2] + out.z * u[k]; }
      N.at.needsUpdate = true;
    }
  };
  const pipe = (ax, ay, az, bx, by, bz, thick = 0.1) => { const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz), o = new THREE.Mesh(new THREE.CapsuleGeometry(thick, a.distanceTo(b), 4, 10), white); o.position.copy(a).lerp(b, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); o.castShadow = true; scene.add(o); };
  for (const s of [-1, 1]) {
    const x0 = s * L / 2, x1 = s * (L / 2 + goal.deep), h = goal.high, g = goal.half;
    for (const z of [-g, g]) { pipe(x0, 0, z, x0, h, z, 0.13); pipe(x1, 0, z, x1, h * (1 - NET.slope), z); pipe(x0, h, z, x1, h * (1 - NET.slope), z); pipe(x0, 0.06, z, x1, 0.06, z); }
    pipe(x0, h, -g, x0, h, g, 0.13); pipe(x1, h * (1 - NET.slope), -g, x1, h * (1 - NET.slope), g); pipe(x1, 0.06, -g, x1, 0.06, g);
    const V = (x, y, z) => new THREE.Vector3(x, y, z), low = h * (1 - NET.slope);
    panel(V(x1, 0, -g), V(x1, 0, g), V(x1, low, g), V(x1, low, -g), V(s, 0, 0));                                     // its back
    for (const z of [-g, g]) panel(V(x0, 0, z), V(x1, 0, z), V(x1, low, z), V(x0, h, z), V(0, 0, z));               // its sides
    panel(V(x0, h, -g), V(x0, h, g), V(x1, low, g), V(x1, low, -g), V(s * NET.slope * h / goal.deep, 1, 0));        // its top
  }

  // --- the houses: a block or two or three, one on another, each its own colour, with what a house has ---
  const body = (w, d) => new RoundedBoxGeometry(w, 2.7, d, 1, 0.16), tank = new THREE.CylinderGeometry(0.55, 0.6, 0.95, 12), lid = new THREE.CylinderGeometry(0.62, 0.62, 0.1, 12);
  function house(x, z, ry, floors, detail) {
    const y = ground(x, z), cs = Math.cos(ry), sn = Math.sin(ry), at = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
    let w = 3.5 + roll() * 1.2, d = 3.3 + roll() * 1.1, ox = 0, oz = 0, colour = pick(PAINT);
    B.add(box, x, y - 2.6, z, { sx: w - 0.1, sy: 5.4, sz: d - 0.1, ry, colour: pick(['#a89c88', '#b9ad98', '#c7b79b', '#9e9484']) });   // (what it stands on, down into the hill)
    for (let f = 0; f < floors; f++) {
      if (f) { w -= roll() * 0.5; d -= roll() * 0.4; ox += (roll() - 0.5) * 0.5; oz += (roll() - 0.5) * 0.4; if (roll() < 0.7) colour = pick(PAINT); }
      const [bx, bz] = at(ox, oz), by = y + f * 2.7;
      B.add(body(w, d), bx, by + 1.35, bz, { ry, colour, foot: 0.3 });
      if (!detail) continue;
      const trim = roll() < 0.6 ? '#f6eedc' : '#e4d5b8', hole = (lx, ly, lz, turn, ww = 0.72, hh = 0.8, glass = '#33506e') => { const [px, pz] = at(ox + lx, oz + lz); B.add(box, px, by + ly, pz, { sx: ww + 0.24, sy: hh + 0.24, sz: 0.1, ry: ry + turn, colour: trim }); const [qx, qz] = at(ox + lx * 1.012 + (turn ? Math.sign(lx) * 0.04 : 0), oz + lz * 1.012 + (turn ? 0 : 0.04)); B.add(box, qx, by + ly, qz, { sx: ww, sy: hh, sz: 0.1, ry: ry + turn, colour: glass }); };
      const door = f === 0 ? (roll() - 0.5) * w * 0.4 : null;
      if (door !== null) hole(door, 0.95, d / 2, 0, 0.8, 1.7, pick(DOORS));
      for (const side of [-1, 1]) { const lx = side * w * 0.27; if (door === null || Math.abs(lx - door) > 0.95) hole(lx, 1.55, d / 2, 0); if (roll() < 0.75) hole(side * w / 2, 1.55, (roll() - 0.5) * d * 0.4, Math.PI / 2); }
      if (f === 0 && roll() < 0.3) { const [ax, az] = at(ox + door, oz + d / 2 + 0.45); B.add(box, ax, by + 2.15, az, { sx: 1.7, sy: 0.08, sz: 1.0, ry, rx: 0.32, colour: pick(VIVID) }); }
    }
    const [rx0, rz0] = at(ox, oz), ry0 = y + floors * 2.7;
    if (roll() < 0.45) {
      B.add(box, rx0, ry0 + 0.08, rz0, { sx: w + 0.3, sy: 0.2, sz: d + 0.3, ry, colour: '#cfc8b8' });
      if (roll() < 0.75) { const [tx, tz] = at(ox + (roll() - 0.5) * (w - 1.6), oz + (roll() - 0.5) * (d - 1.6)); B.add(tank, tx, ry0 + 0.66, tz, { colour: roll() < 0.8 ? '#2f6fd0' : '#4a8fe0', foot: 0.25 }); B.add(lid, tx, ry0 + 1.18, tz, { colour: '#1f4f9c' }); }
      if (detail && roll() < 0.3) { const [dx, dz] = at(ox + w * 0.3, oz - d * 0.3); B.add(tube, dx, ry0 + 0.75, dz, { sx: 0.42, sy: 0.05, sz: 0.42, ry, rx: 1.0, colour: '#eceae4' }); B.add(tube, dx, ry0 + 0.4, dz, { sx: 0.04, sy: 0.6, sz: 0.04, colour: '#8a8a8a' }); }
    } else B.add(box, rx0, ry0 + 0.26, rz0, { sx: w + 0.6, sy: 0.12, sz: d + 0.7, ry, rx: (roll() < 0.5 ? 1 : -1) * (0.12 + roll() * 0.1), colour: pick(ROOFS) });
  }
  const steps = [-L * 0.3, L * 0.33];   // (where stairs go up the hill behind: no house stands there)
  if (kit) {
    // Row on row of the pieces, their fronts in line: up the hill behind, at both ends, and down the open side. Each row
    // stands most of a storey above the one in front, so they are seen stacked, one above another. Between houses,
    // here and there, is something that fills a hillside: a stairway, a lane, a holding wall, a yard. The rows
    // nearest the court are the pieces in full ('near'); behind them, the same pieces made of a tenth as much ('far');
    // and further off still the same again, casting no shadow ('dist').
    const put = {}, o = new THREE.Object3D(); let nth = 0;
    const names = Object.keys(kit), houses = names.filter((n) => !PIECES[n].fill && !PIECES[n].plant), lows = houses.filter((n) => PIECES[n].low), fills = names.filter((n) => PIECES[n].fill), plants = names.filter((n) => PIECES[n].plant), total = houses.reduce((t, n) => t + PIECES[n].often, 0);
    let before = '';
    const any = (low) => { for (let tries = 0; ; tries++) { let name; if (low && lows.length) name = lows[Math.floor(roll() * lows.length)]; else { let r = roll() * total; name = houses.find((n) => (r -= PIECES[n].often) < 0) ?? houses[0]; } if (name !== before || tries > 4 || houses.length < 2) return (before = name); } };
    const tints = [[1.22, 1.2, 1.15], [1.13, 1.21, 1.22], [1.24, 1.17, 1.11], [1.15, 1.23, 1.16], [1.24, 1.22, 1.09], [1.19, 1.14, 1.22]];
    // (`top`: if given, it is stood so that its roof is at this height, whatever the ground does: for what stands just
    // below the court on its open sides. A plain footing goes under it, down into the slope.)
    const set = (name, x, z, ry, s, lod, plain, top) => {
      // (Every other house stands a little further back than its neighbours. They overlap one another, and two walls
      // in one plane flicker through each other; set apart like this, one is plainly in front.)
      if (!PIECES[name].plant) { const back = (nth++ % 2) * 0.45; x -= Math.sin(ry) * back; z -= Math.cos(ry) * back; }
      const P = kit[name][lod === 'near' || lod === 'mid' ? 'near' : 'far'], hw = P.wide * s / 2, hd = P.deep * s / 2, c = Math.cos(ry), sn = Math.sin(ry);
      let y = Infinity; for (const [lx, lz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0]]) y = Math.min(y, ground(x + lx * c + lz * sn, z - lx * sn + lz * c));
      if (top !== undefined) { y = top - P.high * s + 0.15; B.add(box, x, y - 5, z, { sx: P.wide * s * 0.94, sy: 10, sz: P.deep * s * 0.94, ry, colour: '#a2927c', foot: 0.3 }); }
      o.position.set(x, y - 0.15, z); o.rotation.set(0, ry, 0); o.scale.setScalar(s); o.updateMatrix(); (put[`${name} ${lod}`] ??= []).push([o.matrix.clone(), plain ? [1.16, 1.16, 1.14] : tints[Math.floor(roll() * tints.length)]]);
    };
    // (along a row: `at` is given each piece, how far along the row its middle is, half its depth, its size and which make of it)
    const run = (from, to, at, lod, low, gaps = 0) => {
      let t = from;
      while (t < to) {
        const fill = !low && fills.length && roll() < gaps, name = fill ? fills[Math.floor(roll() * fills.length)] : any(low), s = fill ? 0.95 + roll() * 0.12 : 0.9 + roll() * 0.22, P = kit[name].near, w = P.wide * s;
        at(name, t + w / 2, P.deep * s / 2, s, lod, fill);
        t += w - 0.75 - roll() * 0.35;   // (shoulder into shoulder: no ground shows between)
      }
    };
    // (Rows stand close behind one another, so that each hides the foot of the next: what lies between them is never seen.)
    // ('near' and 'mid' are both the pieces in full: 'mid' are those a PC that is short of strength gets the light ones for)
    const STEP = 3.5, tier = (r, a, b, first = 0) => (r < first ? 'near' : r < a ? 'mid' : r < b ? 'far' : 'dist');
    // up the hill behind, from the court's left corner rightward
    for (let r = 0; r < 14; r++) run(XL - 1.5 - (r % 2 ? 0 : 0.01), TX + 46, (name, x, hd, s, lod, fill) => set(name, x, -(TZ - 0.45 + r * STEP + hd) + (roll() - 0.5) * 0.3, (roll() - 0.5) * 0.1, s, lod, fill), tier(r, 2, 6, 1), false, r === 0 ? 0.1 : 0);
    // round the right end
    for (let r = 0; r < 11; r++) run(-TZ - 2, TZ + 14, (name, z, hd, s, lod, fill) => set(name, TX - 0.3 + r * STEP + hd + (roll() - 0.5) * 0.3, z, -Math.PI / 2 + (roll() - 0.5) * 0.1, s, lod, fill), tier(r, 1, 5));
    // below the court: along its near side, at its left end, and down the open slope beyond the left corner
    for (let r = 0; r < 7; r++) run(-TX - 36, TX + 30, (name, x, hd, s, lod) => set(name, x, TN + 0.6 + hd + r * 5.2 + (roll() - 0.5) * 0.3, (r < 2 ? Math.PI : 0) + (roll() - 0.5) * 0.2, s * (r === 0 ? 1.25 : 1), lod, false, r === 0 ? 0.2 : r === 1 ? -1.8 : undefined), tier(r, 1, 3), r === 0);
    for (let r = 0; r < 4; r++) run(-TZ - 4, TN + 3, (name, z, hd, s, lod) => set(name, -(TX + 0.4 + hd + r * 5.2) + (roll() - 0.5) * 0.4, z, Math.PI / 2 + (roll() - 0.5) * 0.2, s, lod, false, r === 0 ? 1.9 : undefined), tier(r, 1, 3), r === 0);
    // (low: their roofs about the court's height by the corner and lower the further off, so that the bay is seen over them)
    for (let r = 0; r < 6; r++) run(-TX - 30, XL - 3.2, (name, x, hd, s, lod) => set(name, x, -(TZ - 0.5 + r * 4.6) + (roll() - 0.5) * 0.5, (roll() - 0.5) * 0.24, s, lod, false, 2.6 - r * 1.5 - Math.max(0, XL - 3.2 - x) * 0.4), tier(r, 1, 3), false);
    // (things growing: a tree by the near right corner and a few more below the court; and the hill above the houses thick with them)
    if (plants.length) {
      const wood = plants.includes('tree') ? 'tree' : plants[0];
      set(wood, L / 2 + 0.5, TN + 2.6, 0.6, 1.25, 'near', true, 2.6);
      for (let i = 0; i < 16; i++) { const left = roll() < 0.5, x = left ? -(TX + 4 + roll() * 30) : -TX + roll() * (TX * 2 + 20), z = left ? -TZ - 26 + roll() * (TZ * 2 + 40) : TZ + 9 + roll() * 26; set(plants[Math.floor(roll() * plants.length)], x, z, roll() * 6.3, 0.8 + roll() * 0.5, 'far', true); }
      for (let i = 0; i < 110; i++) { const x = XL - 10 + roll() * (TX + 100), z = -TZ - 50 - roll() * 55; set(roll() < 0.85 ? wood : plants[Math.floor(roll() * plants.length)], x, z, roll() * 6.3, 1.0 + roll() * 0.9, 'dist', true); }
    }
    for (const [key, list] of Object.entries(put)) {
      const [name, lod] = key.split(' '), full = lod === 'near' || lod === 'mid', tint = new THREE.Color();
      const stand = (P) => {
        const inst = new THREE.InstancedMesh(P.g, P.mat, list.length); list.forEach(([mat4, t], i) => { inst.setMatrixAt(i, mat4); inst.setColorAt(i, tint.setRGB(t[0], t[1], t[2])); }); inst.castShadow = lod !== 'dist'; inst.receiveShadow = true; inst.frustumCulled = false; scene.add(inst);
        // (where each one stands and how big it is, kept: only those that can be seen are drawn, `sight` below)
        P.g.boundingSphere ?? P.g.computeBoundingSphere(); const ball = P.g.boundingSphere, at = new THREE.Vector3(), round = new Float32Array(list.length * 4);
        list.forEach(([mat4], i) => { at.copy(ball.center).applyMatrix4(mat4); round.set([at.x, at.y, at.z, ball.radius * mat4.getMaxScaleOnAxis()], i * 4); });
        stands.push({ inst, n: list.length, mats: inst.instanceMatrix.array.slice(), tints: inst.instanceColor.array.slice(), round, slot: Int32Array.from(list, (_, i) => i) });
        return inst;
      };
      const made = stand(kit[name][full ? 'near' : 'far']);
      // (each piece in full has its light one standing in the same place, out of sight until it is wanted)
      if (full) { const light = stand(kit[name].far); light.visible = false; swaps.push({ full: made, light, lod }); }
    }
  } else {
  for (let r = 0; r < 7; r++) for (let x = -TX - 31; x <= TX + 31; x += 4.75) {
    const hx = x + (roll() - 0.5) * 1.0, hz = -(TZ + 2.5 + r * 4.7) + (roll() - 0.5) * 0.9;
    if (roll() < 0.07 || (r < 4 && steps.some((s) => Math.abs(hx - s) < 3.1))) continue;
    house(hx, hz, (roll() - 0.5) * 0.24, 1 + (roll() < 0.6 ? 1 : 0) + (roll() < 0.22 ? 1 : 0), r < 5);
  }
  for (const s of [-1, 1]) for (let r = 0; r < 6; r++) for (let z = -TZ + 1.2; z <= TZ + 1; z += 4.75) {
    if (roll() < 0.07) continue;
    house(s * (TX + 2.6 + r * 4.7) + (roll() - 0.5) * 0.9, z + (roll() - 0.5) * 1.0, -s * Math.PI / 2 + (roll() - 0.5) * 0.24, 1 + (roll() < 0.6 ? 1 : 0) + (roll() < 0.2 ? 1 : 0), r < 4);
  }
  for (let r = 0; r < 9; r++) for (let x = -TX - 30; x <= TX + 30; x += 4.9) {
    if (roll() < 0.1) continue;
    house(x + (roll() - 0.5) * 1.1, TZ + 4.2 + r * 5 + (roll() - 0.5) * 0.9, (roll() - 0.5) * 0.3, 1 + (r && roll() < 0.45 ? 1 : 0), r < 3);   // (the nearest row low, to be looked over)
  }
  }
  // (the stairs, and what else stands about: poles and their wires, pots, washing)
  if (!kit?.stairs) for (const s of steps) for (let i = 0; i < 34; i++) { const z = -TZ - 0.4 - i * 0.6; B.add(box, s, ground(s, z) + 0.05, z, { sx: 2.3, sy: 0.5, sz: 0.62, colour: i % 2 ? '#c9c1af' : '#beb5a2' }); }
  const poles = [[-TX - 1.6, -TZ - 1.1], [-L * 0.18, -TZ - 1.2], [L * 0.16, -TZ - 1.3], [TX + 1.5, -TZ - 1.0], [TX + 1.8, TZ * 0.15], [-TX - 1.7, TZ * 0.2], [-L * 0.3 - 2.2, -TZ - 13], [L * 0.33 + 2.2, -TZ - 15]].map(([x, z]) => { const y = ground(x, z); B.add(tube, x, y + 3.6, z, { sx: 0.09, sy: 7.2, sz: 0.09, colour: '#6e4a35', foot: 0.3 }); B.add(box, x, y + 6.7, z, { sx: 1.5, sy: 0.1, sz: 0.1, ry: 0.4, colour: '#6e4a35' }); return new THREE.Vector3(x, y + 6.7, z); });
  const cable = (a, b, sag, thick = 0.02, colour = '#5a4a44') => { const mid = a.clone().lerp(b, 0.5); mid.y -= sag; B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, mid, b]), 12, thick, 4), 0, 0, 0, { colour }); };
  for (const [i, j] of [[1, 2], [2, 3], [1, 6], [2, 7], [6, 7]]) for (let k = 0; k < 2; k++) cable(poles[i].clone().add(new THREE.Vector3((k - 1) * 0.5, 0, 0)), poles[j].clone().add(new THREE.Vector3((k - 1) * 0.5, 0, 0)), 0.6 + k * 0.35);
  for (let i = 0; i < 5; i++) {
    const x = -TX - 6 + roll() * (TX * 2 + 12), z = roll() < 0.5 ? -TZ - 4.6 - Math.floor(roll() * 3) * 4.7 : TZ + 6.5 + Math.floor(roll() * 2) * 5, y = ground(x, z) + 6.1 + roll(), a = new THREE.Vector3(x - 2.6, y, z), b = new THREE.Vector3(x + 2.6, y + (roll() - 0.5) * 0.5, z);
    cable(a, b, 0.25, 0.018, '#e9e4d6');
    for (let k = 1; k < 6; k++) { const t = k / 6; B.add(box, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - 0.25 * Math.sin(t * Math.PI) - 0.36, z, { sx: 0.5, sy: 0.6, sz: 0.04, colour: pick(['#ffffff', '#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c', '#f783ac']) }); }
  }
  if (!kit) for (let i = 0; i < 14; i++) { const far = i < 9, x = far ? -TX + 1 + roll() * (TX * 2 - 2) : (i % 2 ? 1 : -1) * (TX - 0.7), z = far ? -TZ + 0.7 + roll() * 0.6 : -TZ + 2 + roll() * (TZ * 2 - 4); if (!far && Math.abs(z) < goal.half + 2.6) continue; B.add(tube, x, 0.22, z, { sx: 0.3, sy: 0.44, sz: 0.3, colour: '#c0623f', foot: 0.2 }); B.add(leaf, x, 0.85, z, { sx: 0.5, sy: 0.6, sz: 0.5, ry: roll() * 6, colour: pick(['#2f9a4c', '#49b35a', '#237a45']), foot: 0.35 }); }
  // (the hill above the houses, thick with trees)
  if (!kit?.tree) for (let i = 0; i < 260; i++) { const x = -TX - 70 + roll() * (TX * 2 + 140), band = roll(), z = band < 0.62 ? -TZ - 34 - roll() * 44 : -TZ + roll() * (TZ * 2 + 20), ex = Math.abs(x) - TX; if (band >= 0.62 && ex < 31) continue; const s = 2.2 + roll() * 2.6; B.add(leaf, x, ground(x, z) + s * 0.55, z, { sx: s, sy: s * 0.8, sz: s, ry: roll() * 6, colour: pick(['#3f9a50', '#4fae58', '#2f8548', '#63ba62']), foot: 0.4 }); }
  const all = B.mesh(solid); all.castShadow = all.receiveShadow = true; scene.add(all);

  // --- flags on lines, and kites ---
  {
    const pos = [], col = [], c = new THREE.Color();
    const line = (a, b, sag) => { const n = Math.round(a.distanceTo(b) / 0.62), dx = (b.x - a.x), dz = (b.z - a.z), d = Math.hypot(dx, dz) || 1, ux = dx / d * 0.22, uz = dz / d * 0.22; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = a.x + dx * t, y = a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag, z = a.z + dz * t; pos.push(x - ux, y, z - uz, x + ux, y, z + uz, x, y - 0.5, z); c.set(SOFT[(i + n) % SOFT.length]); for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b); } };
    const P = (x, y, z) => new THREE.Vector3(x, y, z), hi = TALL + 0.62, xi = xe - 0.12;
    line(P(-xe, hi, zf + 0.12), P(xe, hi, zf + 0.12), 0.3); line(P(-xi, hi, zf), P(-xi, hi, zn), 0.3); line(P(xi, hi, zf), P(xi, hi, zn), 0.3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const flags = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); flags.userData.unshaded = true; scene.add(flags);
  }
  const kites = [[-L * 0.2, 21, -TZ - 16, '#ff5d8f', '#ffcf33'], [L * 0.34, 26, -TZ - 24, '#2f7fe0', '#ff7f32'], [L * 0.05, 30, -TZ - 34, '#19a974', '#ffcf33']].map(([x, y, z, a, b], i) => {
    const o = new THREE.Group(), diamond = new THREE.BufferGeometry();
    diamond.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.1, 0, -0.75, 0, 0, 0.75, 0, 0, -0.75, 0, 0, 0, -1.3, 0, 0.75, 0, 0], 3));
    o.add(new THREE.Mesh(diamond, new THREE.MeshBasicMaterial({ color: a, side: THREE.DoubleSide })));
    for (let k = 0; k < 4; k++) { const bow = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2), new THREE.MeshBasicMaterial({ color: k % 2 ? a : b, side: THREE.DoubleSide })); bow.position.set(Math.sin(k) * 0.2, -1.7 - k * 0.5, 0); o.add(bow); }
    o.position.set(x, y, z); o.rotation.set(-0.5, 0.3 - i * 0.4, 0.25); scene.add(o);
    return { o, x, y, z, i };
  });

  let time = 0, live = true, cast = true;
  // Most of the houses are out of the picture at any moment (from the side and near, four fifths of them), and a
  // graphics card is asked to draw every one all the same unless it is told otherwise. So, before each picture, each
  // kind's list is made over with only those in sight of the camera, or near enough to it that their shade could be.
  const EVERY = new URLSearchParams(location.search).has('every'), REACH = 12, _pv = new THREE.Matrix4(), _fr = new THREE.Frustum(), _ball = new THREE.Sphere();
  function sight(camera) {
    // (`?every` in the address draws them all regardless: for checking that nothing seen is left out)
    const all = EVERY || (!live && sun.shadow.needsUpdate);   // (or shade is about to be worked out once, for good: all of it is there for that)
    camera.updateMatrixWorld(); _pv.multiplyMatrices(camera.projectionMatrix, _pv.copy(camera.matrixWorld).invert()); _fr.setFromProjectionMatrix(_pv);
    for (const s of stands) {
      if (!s.inst.visible) continue;
      const M = s.inst.instanceMatrix.array, C = s.inst.instanceColor.array; let n = 0, moved = false;
      for (let i = 0; i < s.n; i++) {
        if (!all) { _ball.center.set(s.round[i * 4], s.round[i * 4 + 1], s.round[i * 4 + 2]); _ball.radius = s.round[i * 4 + 3] + REACH; if (!_fr.intersectsSphere(_ball)) continue; }
        if (s.slot[n] !== i) { s.slot[n] = i; M.set(s.mats.subarray(i * 16, i * 16 + 16), n * 16); C.set(s.tints.subarray(i * 3, i * 3 + 3), n * 3); moved = true; }
        n++;
      }
      if (moved) { s.inst.instanceMatrix.needsUpdate = true; s.inst.instanceColor.needsUpdate = true; }
      s.inst.count = n;
    }
  }
  return {
    sun, sight,
    /** How much of it is drawn (quality.js): which houses are the full models, and how the sun's shade is made. */
    quality(Q) {
      for (const s of swaps) { const on = Q.full >= (s.lod === 'near' ? 1 : 2); s.full.visible = on; s.light.visible = !on; }
      if (sun.shadow.mapSize.x !== Q.shadow) { sun.shadow.mapSize.set(Q.shadow, Q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
      live = Q.live; sun.shadow.autoUpdate = live; sun.shadow.needsUpdate = true;
    },
    /**
     * `fromSide`: whether it is being looked at from the side (which has its own painting of the bay, in place of the land and sea far out).
     * `cage`: how much of the near side's corner panels is there (1: all; 0: none, so that the court is seen past where they stand).
     */
    update(dt, fromSide = true, cage = 1) {
      time += dt; netsMove(dt * (m.slow ?? 1)); if (bay) { bay.visible = fromSide; beyond.visible = !fromSide; }
      // (where the shade is worked out once, it is worked out again when what casts it changes)
      if (!live && (cage > 0.5) !== cast) sun.shadow.needsUpdate = true;
      cast = cage > 0.5; nearFrame.visible = cage > 0.02; nearFrame.castShadow = cast; nearFrame.material.opacity = cage; for (const w of nearWire) { w.visible = cage > 0.02; w.material.opacity = cage; }
      for (const k of kites) { k.o.position.set(k.x + Math.sin(time * 0.5 + k.i * 2) * 1.6, k.y + Math.sin(time * 0.8 + k.i) * 0.9, k.z); k.o.rotation.z = 0.25 + Math.sin(time * 1.1 + k.i * 3) * 0.2; }
    },
  };
}
