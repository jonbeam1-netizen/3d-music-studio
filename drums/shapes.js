// The drum set as a thing: shells, hoops, stands, stool and pedals in one mesh; what moves (heads, cymbals, pedal boards,
// beater, plates of the hi-hat) in a few more.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, lathe, rbox, rod, tube } from '../core/geo.js';
import { canvas, toTex } from '../core/textures.js';
import { TAU } from '../core/util.js';
import { CYMBALS, DRUMS, KICK, PEDALS, STOOL, WINE, up } from './plan.js';

const STEEL = '#c9ccd2', DARK = '#1d1a1f', RUBBER = '#17151a', SKIN = '#ebe3d2', UP = new T.Vector3(0, 1, 0);
/** Turns "up" to n: as angles for the Batch. */
const lean = (q) => { const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(UP, new T.Vector3(...up(q)))); return [e.x, e.y, e.z]; };
const hoop = (r) => lathe([[r + 0.0005, -0.013], [r + 0.0095, -0.013], [r + 0.0095, -0.0105], [r + 0.0035, -0.009], [r + 0.0035, 0.007], [r + 0.0060, 0.0095], [r + 0.0045, 0.0115], [r + 0.0005, 0.0110], [r - 0.0010, 0.0080], [r + 0.0005, -0.013]], 40);

/** A drum standing upright around the origin; its upper head is not in here, it moves. */
function shell(B, r, d, lugs, c = WINE) {
  B.add('gloss', cyl(r, r, d - 0.012, 44, true), { c }); B.add('metal', lathe([[r - 0.001, -0.004], [r + 0.0022, -0.003], [r + 0.0022, 0.003], [r - 0.001, 0.004]], 44), { c: STEEL });
  for (const s of [-1, 1]) B.add('metal', hoop(r), { p: [0, s * (d / 2 - 0.002), 0], r: [s < 0 ? Math.PI : 0, 0, 0], c: STEEL });
  B.add('satin', new T.CircleGeometry(r * 0.99, 36), { p: [0, -d / 2 + 0.003, 0], r: [Math.PI / 2, 0, 0], c: '#d8d2c6' });
  for (let i = 0; i < lugs; i++) {
    const a = (i + 0.5) / lugs * TAU, at = (q) => [Math.sin(a) * q, 0, Math.cos(a) * q], y = d / 2 - 0.004, l = Math.min(0.030, d * 0.18);
    for (const s of [-1, 1]) { const [x, , z] = at(r + 0.0070), [x2, , z2] = at(r + 0.0072); B.add('metal', rod([x, s * y, z], [x, s * (y - 0.050 < l ? l * 0.7 : y - 0.050), z], 0.0021, 6), { c: STEEL }); B.add('metal', cyl(0.0040, 0.0040, 0.0060, 6), { p: [x2, s * (y + 0.0055), z2], c: STEEL });
      B.within([0, 0, 0], [0, a, 0], 1, () => B.add('metal', rbox(0.013, l, 0.012, 0.004, 1), { p: [0, s * (d > 0.15 ? y - 0.055 : d * 0.13), r + 0.0055], c: '#d6d8dd' })); }
  }
  B.within([0, 0, 0], [0, Math.PI + 0.5, 0], 1, () => B.add('metal', cyl(0.013, 0.013, 0.003, 20), { p: [0, 0, r + 0.001], r: [Math.PI / 2, 0, 0], s: [0.75, 1, 1.15], c: '#d9a94e' }));
}
/** Three braced legs with rubber feet, and the tube going up. */
function tripod(B, [x, z], h, { r = 0.0105, reach = 0.25, turn = 0, y = 0.30, arm = 0 } = {}) {
  B.add('metal', rod([x, 0.055, z], [x, h * 0.62, z], r, 14), { c: STEEL }); B.add('metal', rod([x, h * 0.6, z], [x, h, z], r * 0.68, 12), { c: STEEL });
  for (const [q, s] of [[y, 1], [h * 0.62, 0.95], [0.085, 0.9]]) B.add('metal', cyl(r * 1.75 * s, r * 1.75 * s, 0.026, 16), { p: [x, q, z], c: '#aeb2ba' });
  B.add('metal', rbox(0.030, 0.007, 0.005, 0.002, 1), { p: [x + r * 1.9 + 0.012, h * 0.62, z], c: STEEL });
  for (let i = 0; i < 3; i++) { const a = turn + i / 3 * TAU, s = Math.sin(a), c = Math.cos(a), f = [x + s * reach, 0.016, z + c * reach], side = [c * 0.008, 0, -s * 0.008];
    for (const k of [-1, 1]) { B.add('metal', rod([x + s * 0.014 + side[0] * k, y, z + c * 0.014 + side[2] * k], [f[0] + side[0] * k, f[1] + 0.002, f[2] + side[2] * k], 0.0040, 7), { c: STEEL }); B.add('metal', rod([x + s * 0.014 + side[0] * k, 0.085, z + c * 0.014 + side[2] * k], [x + s * reach * 0.52 + side[0] * k, 0.158 * y / 0.30, z + c * reach * 0.52 + side[2] * k], 0.0034, 6), { c: STEEL }); }
    B.add('matte', cyl(0.011, 0.014, 0.024, 12), { p: [f[0], 0.013, f[2]], r: [c * 0.3, 0, -s * 0.3], c: RUBBER }); }
  if (arm) B.add('metal', rod([x, h - 0.02, z], [x, h + arm, z], r * 0.5, 10), { c: STEEL });
}

/** All that stands still. */
export function standing(materials, parent) {
  const B = new Batch();
  for (const [id, q] of Object.entries(DRUMS)) B.within(q.c, lean(q), 1, () => shell(B, q.r, q.d, id === 'snare' ? 10 : id === 'floorTom' ? 8 : 6));
  // the bass drum lies on its side, with wooden hoops and claws
  B.within(KICK.c, [Math.PI / 2, 0, 0], 1, () => {
    const { r, d } = KICK; B.add('gloss', cyl(r, r, d - 0.03, 56, true), { c: WINE });
    for (const s of [-1, 1]) { const y = s * (d / 2 - 0.006); B.add('gloss', lathe([[r + 0.001, -0.021], [r + 0.013, -0.019], [r + 0.013, 0.019], [r + 0.001, 0.021], [r - 0.003, 0.018], [r - 0.003, -0.018], [r + 0.001, -0.021]], 56), { p: [0, y, 0], c: '#4a1b1a' }); B.add('satin', lathe([[r + 0.0132, -0.0055], [r + 0.0139, 0], [r + 0.0132, 0.0055]], 56), { p: [0, y, 0], c: '#d9c08a' }); }
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; B.within([0, 0, 0], [0, a, 0], 1, () => { B.add('metal', rbox(0.018, 0.052, 0.016, 0.006, 1), { p: [0, 0, r + 0.007], c: STEEL }); for (const s of [-1, 1]) { B.add('metal', rod([0, s * 0.02, r + 0.019], [0, s * (d / 2 + 0.018), r + 0.019], 0.0026, 6), { c: STEEL }); B.add('metal', rbox(0.022, 0.010, 0.026, 0.003, 1), { p: [0, s * (d / 2 + 0.014), r + 0.011], c: STEEL }); B.add('metal', rbox(0.016, 0.004, 0.018, 0.0015, 1), { p: [0, s * (d / 2 + 0.024), r + 0.019], r: [0, 0.6, 0], c: STEEL }); } }); }
  });
  for (const s of [-1, 1]) { B.add('metal', rod([s * 0.262, 0.215, 0.115], [s * 0.345, 0.014, 0.225], 0.0065, 10), { c: STEEL }); B.add('matte', new T.SphereGeometry(0.012, 12, 10), { p: [s * 0.346, 0.012, 0.226], c: RUBBER }); B.add('metal', rbox(0.030, 0.034, 0.040, 0.006, 1), { p: [s * 0.262, 0.222, 0.112], c: '#aeb2ba' }); }
  // the post on it that carries the two toms
  const px = -0.006, pz = 0.085; B.add('metal', rbox(0.056, 0.012, 0.070, 0.005, 1), { p: [px, 0.584, pz], c: '#aeb2ba' }); B.add('metal', rod([px, 0.575, pz], [px, 0.760, pz], 0.0125, 16), { c: STEEL }); B.add('metal', cyl(0.019, 0.019, 0.034, 16), { p: [px, 0.752, pz], c: '#aeb2ba' });
  for (const id of ['smallTom', 'bigTom']) { const q = DRUMS[id], s = Math.sign(q.c[0]), e = [q.c[0] - s * (q.r + 0.004), q.c[1] - 0.012, q.c[2] + 0.018]; B.add('metal', rod([px, 0.752, pz], e, 0.0085, 12), { c: STEEL }); }
  // snare stand: a basket of three arms
  { const q = DRUMS.snare, [x, y, z] = q.c, b = y - q.d / 2; tripod(B, [x, z], b - 0.075, { reach: 0.215, turn: 0.45, y: 0.20 }); for (let i = 0; i < 3; i++) { const a = 0.3 + i / 3 * TAU, s = Math.sin(a), c = Math.cos(a); B.add('metal', tube([[x, b - 0.085, z], [x + s * 0.09, b - 0.050, z + c * 0.09], [x + s * (q.r + 0.016), b - 0.012, z + c * (q.r + 0.016)], [x + s * (q.r + 0.017), b + 0.016, z + c * (q.r + 0.017)]], 0.0052, 14, 7), { c: STEEL }); B.add('matte', cyl(0.009, 0.009, 0.026, 10), { p: [x + s * (q.r + 0.016), b + 0.006, z + c * (q.r + 0.016)], c: RUBBER }); }
    B.add('metal', rbox(0.020, 0.062, 0.016, 0.004, 1), { p: [x + q.r + 0.009, y, z], c: STEEL }); B.add('metal', rbox(0.010, 0.040, 0.008, 0.002, 1), { p: [x + q.r + 0.022, y + 0.008, z], r: [0, 0, -0.35], c: '#aeb2ba' }); }
  // legs of the floor tom
  { const q = DRUMS.floorTom; for (let i = 0; i < 3; i++) { const a = 0.35 + i / 3 * TAU, s = Math.sin(a), c = Math.cos(a), x = q.c[0] + s * (q.r + 0.016), z = q.c[2] + c * (q.r + 0.016); B.add('metal', tube([[x, 0.500, z], [x, 0.10, z], [x + s * 0.028, 0.014, z + c * 0.028]], 0.0058, 12, 8), { c: STEEL }); B.add('matte', cyl(0.011, 0.013, 0.026, 12), { p: [x + s * 0.028, 0.013, z + c * 0.028], c: RUBBER }); for (const y of [0.36, 0.43]) B.add('metal', rbox(0.030, 0.026, 0.026, 0.006, 1), { p: [q.c[0] + s * (q.r + 0.010), y, q.c[2] + c * (q.r + 0.010)], r: [0, a, 0], c: '#aeb2ba' }); } }
  // stands of the cymbals: a tilter under each
  for (const [id, turn, reach] of [['crash', 0.2, 0.27], ['ride', 0.9, 0.28]]) { const q = CYMBALS[id], [x, y, z] = q.p, n = up(q), u = (k) => [x + n[0] * k, y + n[1] * k, z + n[2] * k], foot = u(-0.045); tripod(B, [foot[0], foot[2]], foot[1], { turn, reach, y: 0.33 }); B.add('metal', cyl(0.012, 0.012, 0.024, 16), { p: foot, r: [0, 0, Math.PI / 2], c: '#aeb2ba' }); B.add('metal', rod(foot, u(0.052), 0.0036, 8), { c: STEEL }); B.add('matte', rod(u(-0.012), u(-0.001), 0.0150, 16), { c: '#b8452f' }); B.add('metal', rod(u(-0.018), u(-0.012), 0.0165, 16), { c: STEEL }); }
  { const [x, y, z] = CYMBALS.hat.p; tripod(B, [x, z], y - 0.055, { turn: 0.6, reach: 0.235, y: 0.27 }); B.add('metal', lathe([[0.004, -0.030], [0.013, -0.028], [0.016, -0.018], [0.031, -0.012], [0.031, -0.008], [0.004, -0.008]], 20), { p: [x, y - 0.010, z], c: '#aeb2ba' }); B.add('matte', cyl(0.022, 0.022, 0.010, 18), { p: [x, y - 0.0145, z], c: '#b8452f' }); }
  // pedals: heel plates, the frame of the beater, the chain to the hi-hat
  for (const p of Object.values(PEDALS)) { const a = Math.atan2(p.toe[0] - p.heel[0], p.toe[2] - p.heel[2]); B.within(p.heel, [0, a, 0], 1, () => { B.add('metal', rbox(0.074, 0.010, 0.056, 0.003, 1), { p: [0, -0.014, -0.022], c: '#aeb2ba' }); B.add('matte', rbox(0.060, 0.003, 0.040, 0.001, 1), { p: [0, -0.008, -0.022], c: RUBBER }); B.add('metal', cyl(0.0055, 0.0055, 0.074, 10), { p: [0, -0.006, 0.006], r: [0, 0, Math.PI / 2], c: STEEL }); for (const s of [-1, 1]) B.add('metal', rod([s * 0.030, -0.017, 0], [s * 0.030, -0.017, 0.300], 0.0030, 6), { c: STEEL }); }); }
  { const x = PEDALS.kick.toe[0], z = AXLE[2]; for (const s of [-1, 1]) { B.add('metal', rod([x + s * 0.050, 0.008, z], [x + s * 0.050, AXLE[1] + 0.012, z], 0.0085, 10), { c: STEEL }); B.add('metal', rbox(0.026, 0.010, 0.080, 0.004, 1), { p: [x + s * 0.050, 0.006, z - 0.01], c: '#aeb2ba' }); } B.add('metal', rod([x - 0.062, AXLE[1], z], [x + 0.062, AXLE[1], z], 0.0055, 12), { c: '#aeb2ba' }); B.add('metal', tube(Array.from({ length: 34 }, (_, i) => [x + 0.066 + Math.sin(i * 1.55) * 0.006, 0.045 + i * 0.0022, z + Math.cos(i * 1.55) * 0.006]), 0.0011, 100, 5), { c: STEEL }); }
  // the stool: a soft round seat on a screw
  { const z = STOOL.z, h = STOOL.h, r = STOOL.r; tripod(B, [0, z], h - 0.085, { r: 0.0135, reach: 0.225, turn: Math.PI / 3, y: 0.24 }); B.add('metal', rod([0, h - 0.10, z], [0, h - 0.055, z], 0.020, 16), { c: '#aeb2ba' }); B.add('matte', lathe([[0, -0.062], [r * 0.72, -0.060], [r - 0.008, -0.052], [r, -0.040], [r + 0.001, -0.022], [r - 0.004, -0.010], [r - 0.020, -0.002], [r * 0.6, 0.001], [r * 0.25, -0.003], [0, -0.004]], 40), { p: [0, h, z], c: '#29262d' }); B.add('gloss', new T.TorusGeometry(r - 0.001, 0.0034, 8, 48), { p: [0, h - 0.0125, z], r: [Math.PI / 2, 0, 0], c: '#b43a30' }); B.add('gloss', new T.TorusGeometry(r - 0.001, 0.0030, 8, 48), { p: [0, h - 0.0480, z], r: [Math.PI / 2, 0, 0], c: '#b43a30' }); B.add('matte', cyl(0.012, 0.012, 0.004, 16), { p: [0, h - 0.001, z], c: '#b43a30' }); }
  return B.build(materials, parent);
}
/** The axle of the beater. */ export const AXLE = [PEDALS.kick.toe[0], 0.118, -0.262];

/** Something that moves as one piece: a group with its own mesh. */
const piece = (materials, parent, draw) => { const g = new T.Group(), B = new Batch(); draw(B); B.build(materials, g); parent.add(g); return g; };
export function moving(materials, parent) {
  const len = Math.hypot(PEDALS.kick.toe[0] - PEDALS.kick.heel[0], PEDALS.kick.toe[2] - PEDALS.kick.heel[2]), board = (B) => {
    B.add('metal', rbox(0.070, 0.0075, len, 0.003, 1), { p: [0, 0, len / 2], c: '#a9adb6' }); B.add('matte', rbox(0.050, 0.003, len * 0.80, 0.001, 1), { p: [0, 0.0040, len * 0.50], c: '#2b2126' }); for (let i = 0; i < 9; i++) for (const s of [-1, 0, 1]) B.add('metal', cyl(0.0038, 0.0044, 0.0026, 8), { p: [s * 0.015 + (i % 2 - 0.5) * 0.007, 0.0064, len * (0.17 + 0.082 * i)], c: STEEL }); B.add('metal', rbox(0.050, 0.020, 0.007, 0.003, 1), { p: [0, 0.008, len - 0.004], c: '#a9adb6' }); };
  const kickBoard = piece(materials, parent, board), hatBoard = piece(materials, parent, board);
  const beater = piece(materials, parent, (B) => { B.add('metal', cyl(0.013, 0.013, 0.030, 16), { r: [0, 0, Math.PI / 2], c: STEEL }); B.add('metal', rod([0, 0, 0], [0, 0.200, 0], 0.0036, 8), { c: STEEL }); B.add('matte', lathe([[0, -0.026], [0.014, -0.025], [0.022, -0.016], [0.0235, 0], [0.022, 0.016], [0.014, 0.025], [0, 0.026]], 20), { p: [0, 0.200, 0.004], r: [Math.PI / 2, 0, 0], c: '#e6dcc6' }); });
  const clutch = piece(materials, parent, (B) => { B.add('metal', rod([0, -0.20, 0], [0, 0.090, 0], 0.0032, 8), { c: STEEL }); B.add('metal', cyl(0.0085, 0.0085, 0.030, 14), { p: [0, 0.047, 0], c: '#aeb2ba' }); B.add('metal', rbox(0.026, 0.007, 0.004, 0.0015, 1), { p: [0.016, 0.052, 0], c: STEEL }); B.add('matte', cyl(0.0140, 0.0140, 0.007, 16), { p: [0, 0.029, 0], c: '#b8452f' }); });
  // the heads: a cap that is one metre high in its own axes, so its height is how far it bends
  const N = 10, cap = lathe(Array.from({ length: N + 1 }, (_, i) => { const r = 1 - i / N; return [Math.max(r, 1e-4), (1 - r * r) ** 1.4]; }), 40), heads = new T.InstancedMesh(cap, headMaterial(), 5); heads.receiveShadow = true; heads.castShadow = false; parent.add(heads);
  // cymbals: one turned shape for all, as wide as it is told. Bell, bow and a fine edge, from below and from above
  const above = [[1, -0.052], [0.985, -0.049], [0.80, -0.022], [0.60, -0.001], [0.42, 0.013], [0.27, 0.020], [0.235, 0.024], [0.205, 0.040], [0.155, 0.062], [0.09, 0.075], [0.025, 0.078]], plate = lathe([...above.map(([r, y]) => [r, y - 0.006]).reverse(), ...above], 48), dishes = new T.InstancedMesh(plate, bronze(), 4); dishes.castShadow = dishes.receiveShadow = true; parent.add(dishes);
  const emblem = new T.Mesh(new T.CircleGeometry(KICK.r - 0.002, 56), new T.MeshStandardMaterial({ map: front(), roughness: 0.55 })); emblem.position.set(KICK.c[0], KICK.c[1], KICK.c[2] + KICK.d / 2 - 0.006); emblem.receiveShadow = true; parent.add(emblem);
  return { kickBoard, hatBoard, beater, clutch, heads, dishes, emblem, len };
}
/** Rough white skin with a brighter spot that many hits have worn, and a dark edge under the hoop. */
function headMaterial() {
  const t = toTex(canvas(512, 256, (x) => { x.fillStyle = SKIN; x.fillRect(0, 0, 512, 256); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(120,96,80,.30)'); g.addColorStop(0.35, 'rgba(150,130,110,.10)'); g.addColorStop(0.9, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(90,70,60,.55)'); x.fillStyle = g; x.fillRect(0, 0, 512, 256); for (let i = 0; i < 900; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.10)' : 'rgba(90,70,60,.05)'; x.fillRect(Math.random() * 512, Math.random() * 256, 5, 1.5); } }), { repeat: false });
  return new T.MeshStandardMaterial({ map: t, roughness: 0.72, side: T.DoubleSide });
}
/** Hammered bronze: fine turned rings, warmer at the bell. The shape's v runs from below (0) over the edge to the bell on top (1). */
function bronze() {
  const t = toTex(canvas(256, 1024, (x) => { for (let y = 0; y < 1024; y++) { const k = 0.80 + 0.12 * Math.sin(y * 0.9) + 0.10 * Math.random() + (y % 37 < 2 ? -0.18 : 0), q = Math.abs(y / 1024 - 0.5) < 0.02 ? 1.15 : 1; x.fillStyle = `rgb(${226 * k * q | 0},${176 * k * q | 0},${92 * k * q | 0})`; x.fillRect(0, y, 256, 1); } for (let i = 0; i < 260; i++) { x.fillStyle = i % 2 ? 'rgba(255,226,160,.13)' : 'rgba(80,46,16,.12)'; x.beginPath(); x.ellipse(Math.random() * 256, Math.random() * 1024, 3 + Math.random() * 4, 9 + Math.random() * 10, 0, 0, 7); x.fill(); } }));
  return new T.MeshStandardMaterial({ map: t, roughness: 0.30, metalness: 1, envMapIntensity: 1.15, side: T.DoubleSide });
}
/** The front of the bass drum: our own sign, a friendly robot with a beat in its mouth. */
function front() {
  return toTex(canvas(1024, 1024, (x) => {
    x.fillStyle = '#e8ddc6'; x.fillRect(0, 0, 1024, 1024); x.translate(512, 512); x.strokeStyle = '#7d2f2b'; x.lineWidth = 12; x.beginPath(); x.arc(0, 0, 440, 0, 7); x.stroke(); x.lineWidth = 4; x.beginPath(); x.arc(0, 0, 418, 0, 7); x.stroke();
    x.fillStyle = '#d99a45'; for (let i = 0; i < 24; i++) { x.save(); x.rotate(i / 24 * TAU); x.beginPath(); x.moveTo(-16, -300); x.lineTo(16, -300); x.lineTo(0, i % 2 ? -355 : -392); x.fill(); x.restore(); }
    x.fillStyle = '#7d2f2b'; x.beginPath(); x.roundRect(-205, -165, 410, 340, 130); x.fill(); x.fillStyle = '#241b22'; x.beginPath(); x.roundRect(-160, -112, 320, 236, 92); x.fill(); for (const s of [-1, 1]) { x.fillStyle = '#7d2f2b'; x.beginPath(); x.roundRect(s * 226 - 26, -60, 52, 128, 22); x.fill(); x.fillStyle = '#ffd98c'; x.beginPath(); x.ellipse(s * 66, -26, 24, 36, 0, 0, 7); x.fill(); }
    [26, 52, 78, 44, 66, 34, 20].forEach((h, i) => { x.fillStyle = '#d99a45'; x.beginPath(); x.roundRect(-84 + i * 25, 72 - h / 2, 15, h, 6); x.fill(); }); x.strokeStyle = '#7d2f2b'; x.lineWidth = 12; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, -165); x.lineTo(0, -222); x.stroke(); x.fillStyle = '#d99a45'; x.beginPath(); x.arc(0, -238, 22, 0, 7); x.fill();
    const g = x.createRadialGradient(0, 0, 300, 0, 0, 512); g.addColorStop(0, 'rgba(70,40,30,0)'); g.addColorStop(1, 'rgba(70,40,30,.28)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 512, 0, 7); x.fill();
  }), { repeat: false });
}
