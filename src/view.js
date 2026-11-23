// What is seen of the match: the players, the ball, the two ways of looking at them, and the light and finish of
// the picture. (Where it is played, the court and everything round it, is `place.js`.) Nothing here decides
// anything: it draws what the match says is so.
//
// The players are modelled, six of them (`public/players/*.glb`): chunky beans with no neck, each taken apart at its
// joints into a body, an upper arm and a forearm for each arm, and a thigh and a shin for each leg, which are moved here as the match says. Their
// kit is white as it comes, and is coloured for their side; their faces are drawn on, here, and change. (If the models
// are not there, players built here of a few rounded blocks stand in for them.)
//
// The look is a well-made toy: few shapes, big and rounded; strong matte colours in soft warm light; and faces that
// are drawn on, and change with what is happening to their owner.
//
// The players are made here from a few rounded blocks. Where their bodies are, and how they lie when they are
// knocked over, is the match's doing. Their legs have a knee, and are bent to put each boot where it should be:
// on the grass as they run, by how far they have run; and in a tackle, where the match says that boot is. Their
// arms hang, and swing with every start, stop and tumble, as loose things do.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { WHAT } from './quality.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BALL, JOG, SPRINT, STAND } from './match.js';
import { buildPlace } from './place.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
export const KITS = [
  { shirt: '#ff5a4d', trim: '#ffe9a8', shorts: '#fff6e6', socks: '#ff5a4d', name: 'Red' },
  { shirt: '#3f8cff', trim: '#bfe3ff', shorts: '#1b2f66', socks: '#f4f7ff', name: 'Blue' },
];
const SKINS = ['#ffcfa3', '#d99a6c', '#8f5b3d', '#ffe0c2', '#b87a52', '#6e4630'], HAIRS = ['#33221a', '#f2b23c', '#a34a24', '#18181d', '#f3ece0', '#e0523a', '#7a4fd0'];

// --- paint ---
// (shade in a few soft steps, not smoothly: the mark of the look)
const steps = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 196, 196, 196, 255, 232, 232, 232, 255, 255, 255, 255, 255]), 4, 1, THREE.RGBAFormat);
steps.minFilter = steps.magFilter = THREE.LinearFilter; steps.needsUpdate = true;
const paint = (colour, more = {}) => new THREE.MeshStandardMaterial({ color: colour, roughness: 0.74, ...more });
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function rolls(seed) { let a = seed; return () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** The ball: cream, with big patches of two colours, like a beach ball that has been taken seriously. */
const ballSkin = () => canvas(512, 256, (g) => {
  g.fillStyle = '#fff8ea'; g.fillRect(0, 0, 512, 256);
  const phi = (1 + Math.sqrt(5)) / 2, v = new THREE.Vector3();
  [[-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0], [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi], [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]].forEach(([x, y, z], i) => {
    v.set(x, y, z).normalize();
    const u = 0.5 + Math.atan2(v.z, v.x) / (Math.PI * 2), w = 0.5 - Math.asin(v.y) / Math.PI, wide = 34 / Math.max(0.35, Math.cos(Math.asin(v.y)));
    g.fillStyle = i % 2 ? '#ff7a3d' : '#2b3a67';
    for (const du of [-1, 0, 1]) { g.beginPath(); g.ellipse((u + du) * 512, w * 256, wide, 34, 0, 0, Math.PI * 2); g.fill(); }
  });
});

// --- faces: drawn, and changed with what is happening ---
// Each is the whites of the eyes, the brows and the mouth; the pupils are a layer of their own, so that they can look.
const FACES = {};
function faces() {
  if (FACES.calm) return FACES;
  const ink = '#2a1c18', W = 256, H = 224, EX = [80, 176], EY = 92;
  const face = (draw) => canvas(W, H, (g) => { g.lineCap = g.lineJoin = 'round'; g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 7; draw(g); });
  const whites = (g, rx, ry, dy = 0) => { for (const x of EX) { g.fillStyle = '#fffdf6'; g.beginPath(); g.ellipse(x, EY + dy, rx, ry, 0, 0, Math.PI * 2); g.fill(); g.stroke(); } g.fillStyle = ink; };
  const brows = (g, tilt, y = 44) => { EX.forEach((x, i) => { const s = i ? 1 : -1; g.beginPath(); g.moveTo(x - 24, y + s * tilt); g.lineTo(x + 24, y - s * tilt); g.stroke(); }); };
  const cheeks = (g) => { g.fillStyle = 'rgba(255,110,110,0.32)'; for (const x of [40, 216]) { g.beginPath(); g.ellipse(x, 140, 18, 11, 0, 0, Math.PI * 2); g.fill(); } g.fillStyle = ink; };
  FACES.calm = face((g) => { cheeks(g); whites(g, 27, 33); brows(g, 2); g.beginPath(); g.arc(128, 150, 26, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); });
  FACES.run = face((g) => { cheeks(g); whites(g, 27, 28, 3); brows(g, 9, 50); g.beginPath(); g.ellipse(128, 166, 14, 10, 0, 0, Math.PI * 2); g.fill(); });
  FACES.effort = face((g) => { cheeks(g); g.lineWidth = 9; EX.forEach((x, i) => { const s = i ? -1 : 1; g.beginPath(); g.moveTo(x - 20 * s, EY - 18); g.lineTo(x + 16 * s, EY); g.lineTo(x - 20 * s, EY + 18); g.stroke(); }); g.lineWidth = 6; g.fillStyle = '#fffdf6'; g.beginPath(); g.roundRect(92, 150, 72, 30, 9); g.fill(); g.stroke(); for (const x of [110, 128, 146]) { g.beginPath(); g.moveTo(x, 150); g.lineTo(x, 180); g.stroke(); } });
  FACES.ouch = face((g) => { g.lineWidth = 10; for (const x of EX) { g.beginPath(); g.moveTo(x - 20, EY - 20); g.lineTo(x + 20, EY + 20); g.moveTo(x + 20, EY - 20); g.lineTo(x - 20, EY + 20); g.stroke(); } g.fillStyle = '#7a2230'; g.beginPath(); g.ellipse(128, 166, 26, 24, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.fillStyle = '#ff8a8a'; g.beginPath(); g.ellipse(128, 178, 14, 9, 0, 0, Math.PI * 2); g.fill(); });
  FACES.joy = face((g) => { cheeks(g); g.lineWidth = 9; for (const x of EX) { g.beginPath(); g.arc(x, EY + 12, 24, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke(); } g.lineWidth = 6; g.fillStyle = '#7a2230'; g.beginPath(); g.moveTo(84, 142); g.quadraticCurveTo(128, 214, 172, 142); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fffdf6'; g.fillRect(98, 143, 60, 11); });
  FACES.sad = face((g) => { whites(g, 26, 24, 8); brows(g, -10, 52); g.beginPath(); g.arc(128, 186, 24, 1.2 * Math.PI, 1.8 * Math.PI); g.stroke(); });
  FACES.shock = face((g) => { whites(g, 31, 37); for (const x of EX) { g.beginPath(); g.arc(x, EY, 7, 0, Math.PI * 2); g.fill(); } brows(g, -6, 34); g.beginPath(); g.ellipse(128, 170, 13, 16, 0, 0, Math.PI * 2); g.fill(); });
  FACES.pupils = canvas(W, H, (g) => { for (const x of EX) { g.fillStyle = ink; g.beginPath(); g.arc(x, EY, 14, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 5, EY - 6, 5, 0, Math.PI * 2); g.fill(); } });
  return FACES;
}
const LOOKS = { calm: true, run: true, sad: true };   // (the faces whose eyes have pupils to turn)
const HEAD = 1.18;   // how high their head sits on them
const HIPS = 0.68, THIGH = 0.28, SHIN = 0.28;   // their legs: how high they join, and how long they are above and below the knee
const GRASS = HIPS - (THIGH + SHIN) * 0.985;    // how high an ankle is with the boot on the ground

const _d = new THREE.Vector3(), _w = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _o = new THREE.Quaternion(), FORE = new THREE.Vector3(0, 0, 1);
/** Bends a leg at the hip and the knee so that its ankle is at `to` (in the space the leg hangs in), knee to the fore. It can stretch, to `most` times its length. */
function reach(leg, to, most, k) {
  _d.copy(to).sub(leg.hip.position);
  const THIGH = leg.thigh, SHIN = leg.shin, far = Math.max(_d.length(), 1e-4), full = THIGH + SHIN, long = clamp(far / full, 1, most), d = clamp(far / long, full * 0.25, full * 0.999);
  _d.divideScalar(far);
  const open = Math.acos(clamp((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d), -1, 1)), bend = Math.PI - Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN), -1, 1));
  _w.copy(FORE).addScaledVector(_d, -FORE.dot(_d)); if (_w.lengthSq() < 1e-5) _w.set(0, 1, 0); _w.normalize();
  _y.copy(_d).multiplyScalar(-Math.cos(open)).addScaledVector(_w, -Math.sin(open));
  _z.copy(_w).addScaledVector(_y, -_w.dot(_y)).normalize();
  _x.crossVectors(_y, _z);
  leg.hip.quaternion.slerp(_q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)), k);
  leg.bend += (bend - leg.bend) * k; leg.knee.rotation.x = leg.bend;
  leg.hip.scale.y += (long - leg.hip.scale.y) * k;
}

const number = (n, kit) => canvas(128, 128, (g) => { g.fillStyle = kit.trim; g.font = '900 96px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 70); });

/** One player: a big rounded head with a drawn face, a small body in its kit, mitts and big boots. */
function makePlayer(p) {
  const kit = KITS[p.team], skin = SKINS[(p.id * 3 + p.team * 2) % SKINS.length], hairC = HAIRS[(p.id * 5 + 3 * p.team + 1) % HAIRS.length], style = (p.id * 2 + p.team) % 5, F = faces();
  const flesh = paint(skin), shirt = paint(kit.shirt), dark = paint('#26232b'), hairM = paint(hairC);
  const spin = new THREE.Group(), rig = new THREE.Group(), tilt = new THREE.Group();
  spin.add(rig); rig.add(tilt); rig.position.y = -STAND;
  const add = (to, geo, material, x, y, z, shadow = true) => { const o = new THREE.Mesh(geo, material); o.position.set(x, y, z); o.castShadow = shadow; to.add(o); return o; };
  // body
  add(tilt, new RoundedBoxGeometry(0.5, 0.4, 0.34, 4, 0.12), shirt, 0, 0.96, 0);
  add(tilt, new RoundedBoxGeometry(0.2, 0.41, 0.345, 2, 0.05), paint(kit.trim), 0, 0.96, 0);
  add(tilt, new RoundedBoxGeometry(0.5, 0.2, 0.345, 3, 0.07), paint(kit.shorts), 0, 0.75, 0);
  const back = add(tilt, new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshBasicMaterial({ map: number(p.slot + 1 + p.team * 0, kit), transparent: true, depthWrite: false }), 0, 0.98, -0.178, false); back.rotation.y = Math.PI;
  // head
  const head = new THREE.Group(); head.position.set(0, HEAD, 0); tilt.add(head);
  add(head, new RoundedBoxGeometry(0.64, 0.56, 0.56, 5, 0.17), flesh, 0, 0.3, 0);
  for (const s of [-1, 1]) add(head, new THREE.SphereGeometry(0.075, 10, 8), flesh, s * 0.33, 0.28, 0);
  const faceMat = new THREE.MeshBasicMaterial({ map: F.calm, transparent: true, depthWrite: false }), pupilMat = new THREE.MeshBasicMaterial({ map: F.pupils, transparent: true, depthWrite: false });
  const face = add(head, new THREE.PlaneGeometry(0.5, 0.4375), faceMat, 0, 0.27, 0.284, false), pupils = add(head, new THREE.PlaneGeometry(0.5, 0.4375), pupilMat, 0, 0.27, 0.287, false);
  face.renderOrder = 1; pupils.renderOrder = 2;
  if (style === 0) add(head, new RoundedBoxGeometry(0.68, 0.26, 0.6, 4, 0.12), hairM, 0, 0.5, -0.02);
  else if (style === 1) for (const [x, z, s] of [[-0.16, 0, 1], [0.02, 0.05, 1.3], [0.18, -0.02, 0.9]]) add(head, new THREE.ConeGeometry(0.11, 0.3 * s, 6), hairM, x, 0.62 + 0.08 * s, z).rotation.z = -x * 1.4;
  else if (style === 2) { add(head, new RoundedBoxGeometry(0.67, 0.12, 0.59, 3, 0.05), paint(kit.trim), 0, 0.43, 0); add(head, new THREE.SphereGeometry(0.15, 12, 10), hairM, 0, 0.66, -0.12); add(head, new RoundedBoxGeometry(0.66, 0.16, 0.58, 3, 0.07), hairM, 0, 0.53, -0.01); }
  else if (style === 3) { add(head, new RoundedBoxGeometry(0.67, 0.2, 0.59, 4, 0.09), shirt, 0, 0.52, 0); add(head, new RoundedBoxGeometry(0.5, 0.05, 0.3, 2, 0.02), shirt, 0, 0.45, 0.36); }
  else { add(head, new RoundedBoxGeometry(0.67, 0.2, 0.3, 4, 0.09), hairM, 0, 0.5, -0.15); for (const s of [-1, 1]) add(head, new THREE.SphereGeometry(0.13, 10, 8), hairM, s * 0.27, 0.56, -0.2); }
  // arms: each hangs from where it joins
  const limb = (x, y, long, thick, material, end) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0); tilt.add(pivot);
    add(pivot, new THREE.CapsuleGeometry(thick, long, 4, 10), material, 0, -long / 2 - thick * 0.3, 0);
    end(pivot, -long - thick * 1.1);
    return pivot;
  };
  const arms = [-1, 1].map((s) => limb(s * 0.33, 1.12, 0.14, 0.085, shirt, (to, y) => add(to, new THREE.SphereGeometry(0.115, 12, 10), flesh, 0, y - 0.03, 0)));
  // legs: a thigh from the hip, and from the knee, which bends, a shin and a boot
  const leg = (x) => {
    const hip = new THREE.Group(), knee = new THREE.Group(); hip.position.set(x, HIPS, 0); knee.position.y = -THIGH; tilt.add(hip); hip.add(knee);
    add(hip, new THREE.CapsuleGeometry(0.1, THIGH - 0.04, 4, 10), flesh, 0, -THIGH / 2, 0);
    add(knee, new THREE.CapsuleGeometry(0.097, SHIN - 0.02, 4, 10), paint(kit.socks), 0, -SHIN / 2, 0);
    add(knee, new RoundedBoxGeometry(0.21, 0.15, 0.36, 3, 0.07), dark, 0, -SHIN - 0.03, 0.07); add(knee, new RoundedBoxGeometry(0.22, 0.05, 0.37, 2, 0.02), paint('#f6f1e6'), 0, -SHIN - 0.1, 0.07);
    return { hip, knee, bend: 0, thigh: THIGH, shin: SHIN };
  };
  const legs = [-1, 1].map((s) => leg(s * 0.14));
  return { hips: HIPS, grass: GRASS, legX: 0.14, size: 1, headY: HEAD, most: 1.45, spin, rig, tilt, head, face: faceMat, pupils, arms, legs, limp: 0, parts: [head, arms[0], arms[1], legs[0].hip, legs[1].hip, legs[0].knee, legs[1].knee], loose: Array.from({ length: 7 }, () => new THREE.Quaternion()), was: { vx: 0, vz: 0 }, swing: [0, 0, 0, 0], swingV: [0, 0, 0, 0], lie: 0, expr: 'calm' };
}

const CAST = ['afro', 'tache', 'dreads', 'bucket', 'bolt', 'pony'];
const SHOULDER = new THREE.SphereGeometry(1, 18, 12);
/** Loads the modelled players: for each, its pieces, its picture, and where its joints and its face are. Null, if there are none. */
let castOnce = null;   // (fetched once, and kept for every match)
async function loadCast() {
  const loader = new GLTFLoader(), cast = [];
  await Promise.all(CAST.map(async (name, i) => {
    try {
      const gltf = await loader.loadAsync(`./players/${name}.glb`), parts = {}; let map = null;
      gltf.scene.traverse((o) => { if (o.isMesh) { o.geometry.computeVertexNormals(); parts[o.name] = o.geometry; map ??= o.material.map; } });
      if (parts.body && parts.foreL && map) cast[i] = { name, parts, map, dims: gltf.scene.userData, kits: {} };
    } catch { /* (that one is not there) */ }
  }));
  const there = cast.filter(Boolean);
  return there.length ? there : null;
}
/** A player's picture with its kit coloured: whatever of it is white (its shirt and socks) becomes their side's colour, shaded as it was. */
function kitted(who, colour) {
  if (who.kits[colour]) return who.kits[colour];
  const img = who.map.image, c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), px = d.data, t = new THREE.Color(colour), team = [t.r, t.g, t.b].map((v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)));
  const step = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], gg = px[i + 1], b = px[i + 2], hi = Math.max(r, gg, b), lo = Math.min(r, gg, b), v = hi / 255, sat = hi ? (hi - lo) / hi : 0;
    const w = step(0.2, 0.11, sat) * step(0.4, 0.52, v);   // (how white it is)
    // (what is not kit is their skin, hair and boots: a little of its colour taken out, which the warm light here puts back)
    const grey = 0.3 * r + 0.59 * gg + 0.11 * b, r1 = r + (grey - r) * 0.2, g1 = gg + (grey - gg) * 0.2, b1 = b + (grey - b) * 0.2;
    const shade = Math.min(1, (v / 0.9) ** 2.4);   // (its folds and its collar kept, and deepened: white hides them, colour does not)
    px[i] = r1 + (team[0] * shade - r1) * w; px[i + 1] = g1 + (team[1] * shade - g1) * w; px[i + 2] = b1 + (team[2] * shade - b1) * w;
  }
  g.putImageData(d, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return (who.kits[colour] = tex);
}
/** One modelled player, put together at its joints: built so that it is moved just as the block ones are. */
function makeBean(p, who) {
  const D = who.dims, F = faces(), mat = (who.mats ??= {})[p.team] ??= new THREE.MeshStandardMaterial({ map: kitted(who, KITS[p.team].shirt), color: '#d9d4cf', roughness: 0.8, side: THREE.DoubleSide });
  const spin = new THREE.Group(), rig = new THREE.Group(), tilt = new THREE.Group();
  spin.add(rig); rig.add(tilt); rig.position.y = -STAND;
  const piece = (name, to) => { const o = new THREE.Mesh(who.parts[name], mat); o.castShadow = true; to.add(o); return o; };
  piece('body', tilt);
  const head = new THREE.Group(); head.position.set(0, D.nose[1], 0); tilt.add(head);   // (it has no neck: its head is its body, and this turns nothing)
  const arms = [-1, 1].map((sd) => { const pivot = new THREE.Group(); pivot.position.set(sd * D.shoulder[0], D.shoulder[1], D.shoulder[2]); tilt.add(pivot); piece(sd < 0 ? 'upperL' : 'upperR', pivot);
    // (its elbow: the forearm, with its hand, turns about it: bent forward, then turned in or out about the upper arm)
    const elbow = new THREE.Group(); elbow.position.fromArray(D.elbow[sd < 0 ? 0 : 1]); elbow.rotation.order = 'YXZ'; pivot.add(elbow); piece(sd < 0 ? 'foreL' : 'foreR', elbow); pivot.userData.elbow = elbow;
    // (a round shoulder, the size of the sleeve and the colour of the shirt: it closes the body where the arm was cut from it, and the top of the arm)
    const round = new THREE.Mesh(SHOULDER, (who.sleeves ??= {})[p.team] ??= new THREE.MeshStandardMaterial({ color: new THREE.Color(KITS[p.team].shirt).multiply(new THREE.Color('#d9d4cf')), roughness: 0.8 })); round.scale.setScalar((D.sleeve ?? 0.1) * 1.14); round.position.copy(pivot.position); round.castShadow = true; tilt.add(round);
    return pivot; });
  const legs = [-1, 1].map((sd) => {
    const hip = new THREE.Group(), knee = new THREE.Group(); hip.position.set(sd * D.legX, D.hip, D.legZ); knee.position.y = -(D.hip - D.knee); tilt.add(hip); hip.add(knee);
    piece(sd < 0 ? 'thighL' : 'thighR', hip); piece(sd < 0 ? 'shinL' : 'shinR', knee);
    return { hip, knee, bend: 0, thigh: D.hip - D.knee, shin: D.knee - D.ankle };
  });
  // Its face is drawn on its body where a face goes: wrapped on, so that it lies on the curve of it. The eyes' pupils
  // are a layer of their own, which slides a little, to look.
  if (!who.face) {
    const wide = (D.faceWide ?? D.faceHalf * 1.5), tall = wide * 224 / 256, form = new THREE.Mesh(who.parts.body); form.updateMatrixWorld(true);
    who.face = new DecalGeometry(form, new THREE.Vector3(0, D.nose[1] + (D.faceUp ?? 0.06) * tall, D.nose[2] - 0.1), new THREE.Euler(0, 0, 0), new THREE.Vector3(wide, tall, 0.34));
  }
  const faceMat = new THREE.MeshBasicMaterial({ map: F.calm, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const look = F.pupils.clone(); look.needsUpdate = true;
  const face = new THREE.Mesh(who.face, faceMat), pupils = new THREE.Mesh(who.face, new THREE.MeshBasicMaterial({ map: look, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }));
  face.renderOrder = 1; pupils.renderOrder = 2; face.userData.unshaded = pupils.userData.unshaded = true; tilt.add(face, pupils);
  // (their number, on their back: wrapped on, as their face is)
  if (D.back) {
    who.backGeo ??= new DecalGeometry(new THREE.Mesh(who.parts.body), new THREE.Vector3(0, D.back[0], D.back[1] + 0.04), new THREE.Euler(0, Math.PI, 0), new THREE.Vector3(0.3, 0.3, 0.2));
    const num = new THREE.Mesh(who.backGeo, new THREE.MeshBasicMaterial({ map: number(p.slot + 1, KITS[p.team]), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); num.renderOrder = 1; num.userData.unshaded = true; tilt.add(num);
  }
  const size = (D.hip - D.ankle) / (THIGH + SHIN);   // (how long its legs are, against the block players': its strides are as much shorter)
  return { bean: true, elbows: arms.map((a) => a.userData.elbow), bend: [0.22, 0.22], look, faceAt: new THREE.Vector3(0, D.nose[1], D.nose[2]), hips: D.hip, grass: D.ankle + 0.006, legX: D.legX, size, headY: D.nose[1], most: clamp(0.9 / (D.hip - D.ankle), 1.45, 2.6), spin, rig, tilt, head, face: faceMat, pupils, arms, legs, limp: 0, parts: [head, arms[0], arms[1], legs[0].hip, legs[1].hip, legs[0].knee, legs[1].knee], loose: Array.from({ length: 7 }, () => new THREE.Quaternion()), was: { vx: 0, vz: 0 }, swing: [0, 0, 0, 0], swingV: [0, 0, 0, 0], lie: 0, expr: 'calm' };
}

export function createView(m, { canvasHost, you = 0 }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  let Q = WHAT.high;   // (how much is drawn: quality.js)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.13;
  canvasHost.appendChild(renderer.domElement);
  // (names, over the players other people are playing: words on the page, set where each player is in the picture)
  const tagBox = document.createElement('div'); tagBox.className = 'tags'; canvasHost.appendChild(tagBox);
  let tags = [], tagKey = ''; const _tag = new THREE.Vector3();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.3, 1400);
  const { L, W, goal } = m;

  // --- where it is played, and the light on it ---
  // (from the side it is looked at as the picture it was drawn from is: from high and far back, the whole court in sight)
  const SIDE = { high: 24.2 * m.L / 30, back: 36.3 * m.L / 30, fov: 26.9, across: -0.43 };
  let place = null;
  const placed = buildPlace(scene, m, { eye: new THREE.Vector3(SIDE.across, SIDE.high, m.W / 2 + SIDE.back), at: new THREE.Vector3(SIDE.across, 0, -m.W / 2 - 0.4), fov: SIDE.fov }).then((made) => { place = made; place.quality(Q); });

  // --- the finish: a little glow off the brightest things, the colours warmed and deepened, the corners darkened ---
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  // (the soft dark where things meet: in corners, under eaves, round feet. Things that are seen through are left out of it.)
  const shade = new GTAOPass(scene, camera, 256, 256);
  shade.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.6, scale: 1.25, samples: 16 }); shade.blendIntensity = 0.6;
  {
    const draw = shade.render.bind(shade); let ghosts = [], counted = -1;
    shade.render = (...args) => {
      if (counted !== scene.children.length) { counted = scene.children.length; ghosts = []; scene.traverse((o) => { if (o.isMesh && (o.userData.unshaded || [].concat(o.material).some((mat) => mat.transparent))) ghosts.push(o); }); }
      const was = ghosts.map((o) => o.visible); for (const o of ghosts) o.visible = false;
      // (it draws the place over again to see how it lies: the sun's shade, made a moment ago for the picture, is not made again for that)
      const again = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      draw(...args);
      renderer.shadowMap.autoUpdate = again;
      ghosts.forEach((o, i) => { o.visible = was[i]; });
    };
  }
  // (it can be made at less than the picture's size: it is soft anyway)
  { const size = shade.setSize.bind(shade); shade.setSize = (w, h) => size(Math.max(2, Math.round(w * (Q.ao || 1))), Math.max(2, Math.round(h * (Q.ao || 1)))); }
  composer.addPass(shade);
  // (what is far off is a little out of focus, as through a lens: the hill's upper rows, the bay. It reads how far each
  // point is from the picture the shading pass has already made.)
  const lens = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, tDepth: { value: shade.depthTexture }, near: { value: camera.near }, far: { value: camera.far }, focus: { value: 52 }, range: { value: 90 }, px: { value: new THREE.Vector2(0.004, 0.004) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform sampler2D tDepth; uniform float near; uniform float far; uniform float focus; uniform float range; uniform vec2 px; varying vec2 vUv;
      float away(vec2 uv) { float d = textureLod(tDepth, uv, 0.0).x; return (near * far) / (far - (far - near) * d); }
      void main() {
        float k = smoothstep(focus, focus + range, away(vUv));
        if (k < 0.03) { gl_FragColor = texture2D(tDiffuse, vUv); return; }
        vec4 c = vec4(0.0); float w = 0.0;
        for (int i = 0; i < 18; i++) {
          float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 18.0); vec2 at = vUv + vec2(cos(a), sin(a)) * r * k * px;
          float ww = 0.12 + smoothstep(focus, focus + range, away(at));   // (what is near and sharp does not smear into it)
          c += textureLod(tDiffuse, at, 0.0) * ww; w += ww;
        }
        gl_FragColor = c / w;
      }`,
  });
  composer.addPass(lens);
  const blur = { w: 16, h: 9 };
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.16, 0.7, 0.92); composer.addPass(bloom);
  composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main() { vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)); c.rgb = mix(vec3(l), c.rgb, 1.14) * vec3(1.03, 1.0, 0.96) + 0.012; vec2 d = vUv - 0.5; c.rgb *= 1.0 - 0.22 * dot(d, d); gl_FragColor = c; }',
  }));
  composer.addPass(new OutputPass());

  // --- the players and the ball ---
  const figures = [];
  // (the modelled ones if they are there: each of a side a different one, and the two sides not the same ones)
  const ready = Promise.all([placed, (castOnce ??= loadCast()).then((cast) => { if (!cast) castOnce = null; for (const p of m.players) { const f = cast ? makeBean(p, cast[(p.slot + p.team * 3) % cast.length]) : makePlayer(p); scene.add(f.spin); { const box = new THREE.Box3().setFromObject(f.spin); f.top = box.max.y - box.min.y; } figures.push(f); } })]);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL, 32, 20), new THREE.MeshStandardMaterial({ map: ballSkin(), roughness: 0.5 }));
  ball.castShadow = true; scene.add(ball);
  // whose player is yours, and who a pass would go to
  const ring = (colour, inner, outer) => { const o = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.9, depthWrite: false })); o.position.y = 0.03; o.renderOrder = 2; scene.add(o); return o; };
  const mine = ring('#ffffff', 0.56, 0.7), mate = ring('#ffe14a', 0.56, 0.68);
  // Paper, thrown up from either side of a goal when one is scored there: in the scorers' colours, and white and
  // yellow. It goes up fast, opens out, and comes down slowly, turning, as paper does; and lies a moment where it lands.
  const PAPER = 240, paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), PAPER);
  const bits = Array.from({ length: PAPER }, (_, i) => ({ t: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), a: i * 1.7, b: i * 2.3, w: 5 + (i * 7 % 9) })), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color();
  paper.frustumCulled = false; paper.visible = false; paper.userData.unshaded = true; scene.add(paper);
  let papering = 0;
  function throwPaper(team, end) {
    const cols = [KITS[team].shirt, KITS[team].trim, '#ffffff', '#ffd84a'];
    bits.forEach((q, i) => {
      const sd = i % 2 ? 1 : -1, r = (k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
      q.p.set(end * (L / 2 + 0.3), 1.1 + r(1) * 0.6, sd * (goal.half + 0.7 + r(2) * 1.6));
      q.v.set(-end * (1.5 + r(3) * 6), 7 + r(4) * 7, -sd * r(5) * 3 + (r(6) - 0.5) * 4); q.t = 2.6 + r(7) * 1.6;
      paper.setColorAt(i, _c.set(cols[i % 4]));
    });
    paper.instanceColor.needsUpdate = true; paper.visible = true; papering = 4.4;
  }
  function movePaper(dt) {
    if (papering <= 0) return; papering -= dt; if (papering <= 0) { paper.visible = false; return; }
    bits.forEach((q, i) => {
      if (q.t > 0) { q.t -= dt; const air = q.p.y > 0.04; if (air) { q.v.y -= 9 * dt; q.v.multiplyScalar(Math.max(0, 1 - 1.9 * dt)); q.v.y = Math.max(q.v.y, -1.6); q.p.addScaledVector(q.v, dt); q.p.x += Math.sin(time * 5 + q.a) * 0.5 * dt; q.p.z += Math.cos(time * 4 + q.b) * 0.5 * dt; q.a += q.w * dt; q.b += q.w * 0.7 * dt; if (q.p.y <= 0.04) { q.p.y = 0.03; q.a = Math.PI / 2; q.b = 0; } } }
      const k = q.t <= 0 ? 0 : Math.min(1, q.t / 0.4);
      paper.setMatrixAt(i, _m.compose(q.p, _q.setFromEuler(_e.set(q.a, q.b, 0)), _s.setScalar(k)));
    });
    paper.instanceMatrix.needsUpdate = true;
  }
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.32, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffffff' })); scene.add(arrow);

  // (the dark that gathers under anything standing on the ground: a soft patch under each of them and under the ball)
  const dusk = canvas(64, 64, (g) => { const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31); grad.addColorStop(0, 'rgba(20,24,40,0.85)'); grad.addColorStop(0.6, 'rgba(20,24,40,0.3)'); grad.addColorStop(1, 'rgba(20,24,40,0)'); g.fillStyle = grad; g.fillRect(0, 0, 64, 64); });
  const under = (size) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dusk, transparent: true, depthWrite: false, opacity: 0.5 })); o.position.y = 0.015; o.renderOrder = 1; scene.add(o); return o; };
  const unders = m.players.map(() => under(1.5)), underBall = under(1.0);
  const tmp = new THREE.Vector3(), local = new THREE.Vector3(), feet = [new THREE.Vector3(), new THREE.Vector3()];
  let time = 0;
  const F = faces();
  function pose(f, p, dt) {
    const speed = Math.hypot(p.vx, p.vz), run = Math.min(1, speed / JOG), fast = clamp((speed - JOG) / (SPRINT - JOG), 0, 1), step = p.went * 4.2, down = p.state === 'down', has = m.ball.owner === p.id;
    f.spin.position.set(p.x, p.y + STAND, p.z); f.spin.quaternion.set(p.q.x, p.q.y, p.q.z, p.q.w);
    f.rig.rotation.y = p.yaw;
    // Their arms hang loose: thrown back by a start, forward by a stop, and all ways by a fall. (As they face: z ahead.)
    if (dt > 0) {
      const ax = clamp((p.vx - f.was.vx) / dt, -60, 60), az = clamp((p.vz - f.was.vz) / dt, -60, 60), sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
      const ahead = ax * sy + az * cy, across = ax * cy - az * sy, wild = down ? 1 : 0;
      const push = [-ahead * 0.045 + wild * Math.sin(time * 23 + p.id) * 9, -ahead * 0.045 + wild * Math.cos(time * 19 + p.id) * 9, across * 0.03 + wild * Math.sin(time * 17) * 6, wild * Math.cos(time * 21 + p.id * 2) * 9];
      for (let i = 0; i < 4; i++) { f.swingV[i] += (push[i] - f.swing[i] * 70 - f.swingV[i] * 9) * dt; f.swing[i] = clamp(f.swing[i] + f.swingV[i] * dt, -2.6, 2.6); }
      f.was.vx = p.vx; f.was.vz = p.vz;
    }
    // Where each ankle should be, as their body stands (x to their left, z ahead): on the grass and going back as it
    // bears them, lifted and brought forward between. Then whatever else they are doing moves a boot from there.
    const HIPS = f.hips, GRASS = f.grass, LX = f.legX, S = f.size;   // (their own: how high their hips are and their ankles stand, how far apart their legs, how long their legs against the block players')
    const sw = Math.sin(step), cw = Math.cos(step), stride = (0.32 + 0.2 * fast) * run * S, lift = (0.17 + 0.14 * fast) * run * S, swing = sw * (0.75 + 0.6 * fast) * run;
    feet[0].set(-LX, GRASS + lift * Math.max(0, -cw), -stride * sw); feet[1].set(LX, GRASS + lift * Math.max(0, cw), stride * sw);
    let lean = 0.08 * run + 0.26 * fast, up = Math.abs(sw) * (0.06 + 0.04 * fast) * run, armA = -swing * 0.9, armB = swing * 0.9, armOut = 0.18, elbow = 0.22, lie = 0, lunge = 0, lead = 1, most = 1, expr = fast > 0.5 || has ? 'run' : 'calm';
    // (With elbows, they run as runners do: their arms bent, more the faster they go, to a right angle and past it; the
    // upper arm going less far than a straight arm would, and further back than forward; the forearm coming up as the
    // arm comes forward and opening as it goes back.)
    let bendA = elbow, bendB = elbow;
    if (f.elbows) { armA = -swing * 0.58 + 0.2 * run; armB = swing * 0.58 + 0.2 * run; elbow = 0.22 + 1.05 * run + 0.3 * fast; bendA = elbow + 0.32 * run * sw; bendB = elbow - 0.32 * run * sw; armOut = 0.18 + 0.06 * run; }
    const celebrating = m.phase === 'goal' && p.state === 'play';
    if (down) { expr = 'ouch'; armOut = 1.3; armA = armB = -1.6; bendA = 0.5 + Math.abs(f.swing[3]) * 0.5; bendB = 0.5 + Math.abs(f.swing[0]) * 0.5; feet[0].set(-LX, GRASS + 0.12 * S, Math.sin(f.swing[3]) * 0.36 * S); feet[1].set(LX, GRASS + 0.12 * S, -Math.sin(f.swing[3]) * 0.36 * S); lean = 0; up = 0; }
    else if (p.state === 'up') { expr = 'ouch'; armOut = 0.6; bendA = bendB = 0.9; lean = 0.2; up = 0; }
    else if (p.state === 'slide' || p.state === 'rest') {
      // (down on their hips, lying back: the leading leg goes to where its boot is, the other is tucked up; then up again)
      lie = p.state === 'slide' ? 1 : clamp(p.t / 0.3, 0, 1); armA = armB = -2.2 * lie; armOut = 0.7 * lie;
      if (f.elbows) { armA = 1.5 * lie; armB = 1.25 * lie; armOut = 0.5 * lie; bendA = 0.22 + 0.15 * lie; bendB = 0.22 + 0.4 * lie; }   // (with elbows: their hands go down behind them, to the ground, as a slider's do, and their face is seen) expr = p.state === 'slide' ? 'effort' : 'calm'; up = 0;
      if (p.state === 'slide') { lead = p.side > 0 ? 1 : 0; most = f.most; feet[1 - lead].set(lead ? -LX : LX, HIPS - 0.24 * S, 0.3 * S); }
    } else if (p.state === 'poke') { lunge = Math.sin(Math.PI * clamp(1 - p.t / 0.3, 0, 1)); lean = 0.3; most = Math.max(1.7, f.most); expr = 'effort'; }
    // (winding up: only with the ball at their feet; after one knocked on ahead, they run)
    else if ((p.charge || p.due) && Math.hypot(m.ball.x - p.x, m.ball.z - p.z) < 1.3) { const c = p.charge ? clamp(p.charge.t / 0.5, 0, 1) : 0.4 + 0.6 * p.due.power; lean -= 0.22 * c; feet[1].set(LX, GRASS + 0.24 * c * S, -0.44 * c * S); armOut = 0.5 + 0.3 * c; bendA = bendB = 0.5 + 0.3 * c; if (f.elbows) { armA = 0.5 * c; armB = -0.3 * c; } expr = 'effort'; }
    else if (p.kick > 0) { const k = Math.sin(Math.PI * clamp((1 - p.kick / 0.35) * 1.5, 0, 1)); feet[1].set(LX, GRASS + (0.04 + 0.3 * k) * S, 0.68 * k * S); most = 1.3; lean -= 0.12; if (f.elbows) { armA = -0.9 * k; armB = 0.7 * k; armOut = 0.45; bendA = 0.7; bendB = 0.5; } expr = p.whiff ? 'shock' : 'effort'; }
    else if (celebrating) { const won = m.scored === p.team; if (won) { up = Math.abs(Math.sin(time * 9 + p.id)) * 0.45; armA = armB = -2.9; armOut = 0.5; bendA = bendB = 0.15 + 0.55 * Math.abs(Math.sin(time * 9 + p.id)); expr = 'joy'; } else { lean = 0.3; armA = armB = 0.1; bendA = bendB = 0.12; expr = 'sad'; } }
    else if (p.stagger > 0) expr = 'shock';
    // (lying back, they turn about their hips, which come down to the grass and a little forward)
    f.lie += (lie - f.lie) * ease(dt, 16);
    const back = f.lie, hips = HIPS + (Math.min(0.27, HIPS * 0.62) - HIPS) * f.lie;
    f.tilt.rotation.x = lean * (1 - f.lie) - back;
    f.tilt.position.set(0, hips - HIPS * Math.cos(back) + up * (1 - f.lie) - 0.08 * lunge, 0.15 * f.lie + HIPS * Math.sin(back) + 0.22 * lunge);
    f.spin.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) {
      const there = i === lead && p.foot ? f.tilt.worldToLocal(local.set(p.foot.x, p.foot.y, p.foot.z)) : feet[i];
      reach(f.legs[i], there, i === lead ? most : 1, dt > 0 ? ease(dt, 38) : 0);
    }
    f.arms[0].rotation.x = armA + f.swing[0]; f.arms[1].rotation.x = armB + f.swing[1]; f.arms[0].rotation.z = -armOut - Math.abs(f.swing[2]) * 0.6; f.arms[1].rotation.z = armOut + Math.abs(f.swing[2]) * 0.6;
    if (f.elbows) { const k = dt > 0 ? ease(dt, 16) : 1; if (p.loose) { bendA = 0.45 + Math.abs(f.swing[3]) * 0.5; bendB = 0.45 + Math.abs(f.swing[0]) * 0.5; } f.bend[0] += (bendA - f.bend[0]) * k; f.bend[1] += (bendB - f.bend[1]) * k; f.elbows[0].rotation.x = -clamp(f.bend[0], 0.05, 2.3); f.elbows[1].rotation.x = -clamp(f.bend[1], 0.05, 2.3); }
    f.head.rotation.x = -lean * 0.45 * (1 - f.lie) + 0.5 * f.lie + f.swing[0] * 0.12; f.head.rotation.z = f.swing[2] * 0.15;
    f.head.position.y = f.headY + Math.abs(Math.sin(step + 0.6)) * 0.02 * run;
    if (expr !== f.expr) { f.expr = expr; f.face.map = F[expr]; f.face.needsUpdate = true; }
    // Knocked over, their head, arms and legs are loose things on joints, and lie as the match says they lie. (As they
    // rise they are taken up again, smoothly.)
    if (p.loose) {
      _q.copy(f.spin.quaternion).multiply(f.rig.quaternion).multiply(f.tilt.quaternion).invert();
      for (let i = 0; i < 5; i++) f.loose[i].copy(_q).multiply(_o.copy(p.loose[i]));
      for (let i = 5; i < 7; i++) f.loose[i].copy(p.loose[i - 2]).invert().multiply(_o.copy(p.loose[i]));
    }
    f.limp += ((p.loose ? 1 : 0) - f.limp) * ease(dt, p.loose ? 30 : 9);
    if (f.limp > 0.003) for (let i = 0; i < 7; i++) f.parts[i].quaternion.slerp(f.loose[i], f.limp);
    // their eyes are on the ball
    f.pupils.visible = Boolean(LOOKS[expr]);
    if (f.pupils.visible && f.bean) { f.tilt.worldToLocal(local.set(m.ball.x, m.ball.y, m.ball.z)).sub(f.faceAt).normalize(); f.look.offset.set(-clamp(local.x, -1, 1) * 0.05, -clamp(local.y, -1, 1) * 0.05 + (expr === 'run' ? 0.012 : expr === 'sad' ? 0.03 : 0)); }
    else if (f.pupils.visible) { f.head.worldToLocal(local.set(m.ball.x, m.ball.y, m.ball.z)); local.y -= 0.27; local.normalize(); f.pupils.position.set(clamp(local.x, -1, 1) * 0.028, 0.27 + clamp(local.y, -1, 1) * 0.026 + (expr === 'run' ? -0.006 : expr === 'sad' ? -0.016 : 0), 0.287); }
  }

  // --- the two ways of looking ---
  let far = 0;   // how much of the wide view from the side is in use (0: the near one; 1: the wide one)
  const cam = { wide: false, mode: 'side', yaw: Math.PI / 2, at: new THREE.Vector3(), eye: new THREE.Vector3(), look: new THREE.Vector3(), fov: 27, fresh: true, goal: 0, shake: 0 };
  function aimCamera(dt) {
    const me = m.players[you], b = m.ball, k = cam.fresh ? 1 : ease(dt, cam.mode === 'title' ? 1.3 : 5);
    let fov;
    if (cam.mode === 'side') {
      // From the side, as a match is shown: along the pitch with the ball, a little toward your own player. Or, when it
      // is asked for (`wide`), the whole court and the place round it, from high and far back. It eases from one to the other.
      far += ((cam.wide ? 1 : 0) - far) * (cam.fresh ? 1 : ease(dt, 4));
      const w = far * far * (3 - 2 * far), fx = clamp(b.x * 0.72 + me.x * 0.28, -L / 2 + 11, L / 2 - 11), fz = (b.z * 0.6 + me.z * 0.4) * 0.38, wx = SIDE.across + clamp(b.x * 0.12, -1.6, 1.6);
      cam.goal += ((m.phase === 'goal' ? 1 : 0) - cam.goal) * (cam.fresh ? 1 : ease(dt, 3));   // (to a goal, when there is one: nearer, and along to it)
      const gk = cam.goal * (1 - w), gx = fx + (Math.sign(b.x) * (L / 2 - 6) - fx) * 0.8 * gk;
      cam.at.set(gx, 0.7 + 0.3 * gk, fz - 1.6).lerp(local.set(wx, 0, -W / 2 - 0.4), w); tmp.set(gx, 13.4, W / 2 + 20.5).lerp(local.set(wx, SIDE.high, W / 2 + SIDE.back), w); fov = 29 + (SIDE.fov - 29) * w - 4.5 * gk;
      lens.uniforms.focus.value = 60 + 18 * w; lens.uniforms.range.value = 90 - 15 * w; lens.uniforms.px.value.set((0.0052 + 0.0058 * w) * blur.h / blur.w, 0.0052 + 0.0058 * w);
    } else if (cam.mode === 'title') {
      // At the title: from low by the near side, drifting slowly along it and back, looking where the play is. The
      // picture is set over to the right (see `shift`), so that the menu has the left of the window.
      const fx = clamp(b.x * 0.34, -5, 5), sway = Math.sin(time * 0.06);
      cam.at.set(fx, 0.9, clamp(b.z * 0.3, -3, 3) - 1.2); tmp.set(fx * 0.4 + sway * 7.5, 5.2 + 0.5 * Math.sin(time * 0.1 + 1), W / 2 + 12.5); fov = 37;
      lens.uniforms.focus.value = 40; lens.uniforms.range.value = 70; lens.uniforms.px.value.set(0.0062 * blur.h / blur.w, 0.0062);
    } else {
      // from behind your own player: toward the goal you attack while you have the ball, toward the ball when you have not
      const has = b.owner === me.id, way = m.way(me.team);
      let tx = has ? way * L / 2 - me.x : b.x - me.x, tz = has ? -me.z * 0.6 : b.z - me.z;
      if (!has && Math.hypot(tx, tz) < 2.2) { tx = Math.sin(cam.yaw); tz = Math.cos(cam.yaw); }
      let d = Math.atan2(tx, tz) - cam.yaw; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
      cam.yaw += d * (cam.fresh ? 1 : ease(dt, has ? 2.2 : 3.2));
      const sx = Math.sin(cam.yaw), sz = Math.cos(cam.yaw);
      tmp.set(me.x - sx * 6.6, 3.6, me.z - sz * 6.6); cam.at.set(me.x + sx * 5, 0.9, me.z + sz * 5); fov = 58;
      lens.uniforms.focus.value = 52; lens.uniforms.range.value = 90; lens.uniforms.px.value.set(0.0052 * blur.h / blur.w, 0.0052);
    }
    cam.eye.lerp(tmp, k); cam.look.lerp(cam.at, k); cam.fov += (fov - cam.fov) * k; cam.fresh = false;
    camera.position.copy(cam.eye); camera.lookAt(cam.look);
    if (cam.shake > 0.004) { camera.position.x += Math.sin(time * 71) * cam.shake * 0.22; camera.position.y += Math.sin(time * 93 + 1) * cam.shake * 0.22; cam.shake *= Math.exp(-7 * dt); }
    if (Math.abs(camera.fov - cam.fov) > 0.01) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
    shift();
  }
  // (at the title the middle of the picture is put to the right of the middle of the window)
  let shifted = '';
  function shift() {
    const want = cam.mode === 'title' ? `${blur.w}x${blur.h}` : '';
    if (want === shifted) return; shifted = want;
    if (want) camera.setViewOffset(blur.w, blur.h, -0.15 * blur.w, 0, blur.w, blur.h); else camera.clearViewOffset();
  }

  const view = {
    renderer, scene, camera, cam, figures, passes: { shade, lens, bloom },
    /** Nobody here is playing (the match behind the title): no player is marked as yours. */
    nobody: false,
    /** Done when the place has been built (its models are fetched). */
    ready,
    get mode() { return cam.mode; },
    setMode(mode) { cam.mode = mode; cam.fresh = true; },
    /** Takes it all down: the picture is gone from the page, and what it held on the graphics card is given back. */
    dispose() {
      const seen = new Set(), drop = (t) => { if (t?.isTexture && !seen.has(t)) { seen.add(t); t.dispose(); } };
      scene.traverse((o) => { o.geometry?.dispose(); for (const mat of [].concat(o.material ?? [])) { for (const v of Object.values(mat)) drop(v); mat.dispose(); } });
      for (const p of composer.passes) p.dispose?.(); composer.dispose?.(); renderer.dispose(); renderer.forceContextLoss?.(); renderer.domElement.remove(); tagBox.remove();
    },
    /** What the match says has happened, where it is something to be seen: paper for a goal, a shake as the net takes the ball. */
    event(e) { if (e.what === 'goal') throwPaper(e.team, e.team === 0 ? 1 : -1); else if (e.what === 'net' && m.phase === 'goal') cam.shake = clamp(e.speed / 20, 0.2, 1); },
    /** Whether the view from the side is the wide one (the whole place) or the near one (following the ball). */
    get wide() { return cam.wide; },
    setWide(on) { cam.wide = Boolean(on); },
    /** A stick's push (sx to the right, sy up the screen) as a way to go on the pitch, for the view in use. */
    steer(sx, sy) {
      if (cam.mode === 'side') return [sx, -sy];
      const f = [Math.sin(cam.yaw), Math.cos(cam.yaw)];
      return [f[0] * sy - f[1] * sx, f[1] * sy + f[0] * sx];
    },
    resize(w, h) {
      // (drawn with no more points than the level allows: a bigger window is the same picture stretched)
      const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(Q.pixels / Math.max(1, w * h)));
      renderer.setPixelRatio(ratio); renderer.setSize(w, h); composer.setPixelRatio(ratio); composer.setSize(w, h); blur.w = w; blur.h = h; camera.aspect = w / h; camera.updateProjectionMatrix();
    },
    /** How much is drawn from now on: 'high', 'medium' or 'low' (quality.js). */
    get quality() { return Object.keys(WHAT).find((k) => WHAT[k] === Q); },
    setQuality(name) {
      Q = WHAT[name] ?? WHAT.high;
      shade.enabled = Q.ao > 0; if (Q.ao > 0) shade.updateGtaoMaterial({ samples: Q.samples });
      lens.enabled = Q.lens && Q.ao > 0; bloom.enabled = Q.bloom;
      for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== Q.msaa) { t.samples = Q.msaa; t.dispose(); }
      // (shade that is worked out once is the place's alone: nobody is to be left in it where they stood)
      for (const f of figures) f.spin.traverse((o) => { if (!o.isMesh) return; o.userData.casts ??= o.castShadow; o.castShadow = o.userData.casts && Q.live; });
      ball.castShadow = Q.live;
      place?.quality(Q);
      view.resize(blur.w, blur.h);
    },
    /** What is there now, as a small picture (to be shown, gone soft, while this is taken down and something else made). */
    snap(wide = 640) {
      try { composer.render(); const c = document.createElement('canvas'); c.width = wide; c.height = Math.max(1, Math.round(wide * blur.h / blur.w)); c.getContext('2d').drawImage(renderer.domElement, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.8); } catch { return ''; }
    },
    /** Draws what is there now, as it stands, through another camera if one is given (for looking closely). */
    render(through = camera) { place?.sight(through); composer.passes[0].camera = through; composer.render(); composer.passes[0].camera = camera; },
    draw(dt) {
      time += dt;
      if (figures.length) m.players.forEach((p, i) => { pose(figures[i], p, dt); unders[i].position.set(p.x, 0.015, p.z); unders[i].material.opacity = 0.5 * clamp(1 - p.y / 1.6, 0, 1); });
      const b = m.ball;
      ball.position.set(b.x, b.y, b.z); ball.quaternion.set(b.q.x, b.q.y, b.q.z, b.q.w);
      underBall.position.set(b.x, 0.015, b.z); underBall.material.opacity = 0.5 * clamp(1 - (b.y - BALL) / 2.5, 0, 1);
      place?.update(dt, cam.mode !== 'behind', cam.mode === 'side' ? far * far * (3 - 2 * far) : cam.mode === 'title' ? 0 : 1);
      const me = m.players[you], to = b.owner === me.id ? m.passTo(me) : null;
      mine.position.set(me.x, 0.03, me.z);
      mine.material.color.set(me.charge ? (me.charge.kind === 'shoot' ? '#ff5a3c' : '#ffe14a') : me.calls > 0 ? '#7dffb0' : '#ffffff');
      mine.scale.setScalar(1 + (me.charge ? clamp(me.charge.t / 0.8, 0, 1) * 0.6 : 0));
      arrow.position.set(me.x, me.y + (figures[you]?.top ?? 1.7) + 0.34 + Math.sin(time * 4) * 0.06, me.z);   // (clear of its hair, however tall that is)
      arrow.visible = me.state !== 'down' && !view.nobody; mine.visible = !view.nobody;
      mate.visible = Boolean(to) && !view.nobody; if (to) mate.position.set(to.x, 0.03, to.z);
      movePaper(dt * (m.slow ?? 1));
      aimCamera(dt);
      place?.sight(camera);
      composer.render();
      // (each name stands just over its player's head, lower when they are on the ground; out of the picture, it is not there)
      for (const t of tags) {
        const p = m.players[t.i], f = figures[t.i]; if (!p || !f) { t.el.style.display = 'none'; continue; }
        _tag.set(p.x, p.y + (f.top ?? 1.8) * (1 - 0.5 * clamp(f.lie ?? 0, 0, 1)) + 0.2, p.z).project(camera);
        const seen = _tag.z < 1 && Math.abs(_tag.x) < 1.05 && Math.abs(_tag.y) < 1.1;
        t.el.style.display = seen ? '' : 'none';
        if (seen) t.el.style.transform = `translate(${((_tag.x * 0.5 + 0.5) * blur.w).toFixed(1)}px, ${((-_tag.y * 0.5 + 0.5) * blur.h).toFixed(1)}px) translate(-50%, -100%)`;
      }
    },
    /** Whose name goes over each player: one for each player of the match, or nothing for a player with none. */
    setNames(list = []) {
      const key = list.map((n, i) => (n && m.players[i] ? `${i}:${m.players[i].team}:${n}` : '')).join('|'); if (key === tagKey) return; tagKey = key;
      tagBox.textContent = ''; tags = [];
      list.forEach((name, i) => { if (!name || !m.players[i]) return; const el = document.createElement('div'); el.className = 'tag'; el.textContent = name; el.style.setProperty('--kit', KITS[m.players[i].team].shirt); el.style.display = 'none'; tagBox.appendChild(el); tags.push({ i, el }); });
    },
  };
  return view;
}
