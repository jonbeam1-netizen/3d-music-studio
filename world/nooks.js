// The rest of the studio: five more gear spots, each its own little place, and the big desk.
// Every builder works around its own middle, wall behind it at -z, player on the +z side.
import * as T from '../lib/three.module.min.js';
import { rbox, plank, cyl, tube, rod, lathe, blob, extrude, V } from '../core/geo.js';
import { rng, TAU } from '../core/util.js';
import * as P from './props.js';
import { meter } from './life.js';

const W = P.WOOD, CREAM = '#e6d5b4', BRASS = '#c9974e', IRON = '#2c2b2d';
export const TOP = 0.92; // every playing surface has this height, so every piece fits every spot

// ---- 2: the amp den. The gear stands on two flight cases between tall amplifiers, a neon wave above. ----
export function ampDen(B, k) {
  for (const x of [-0.46, 0.46]) B.within([x, 0, 0], [0, 0, 0], 1, () => P.flightCase(B, 0.88, TOP - 0.10, 0.74, x < 0 ? '#27414c' : '#3a2f3f'));
  B.add('wood', rbox(1.94, 0.034, 0.82, 0.010, 2), { p: [0, TOP - 0.017, 0], c: '#7a4a30' });
  for (const s of [-1, 1]) B.add('metal', rbox(0.018, 0.036, 0.83, 0.004), { p: [s * 0.966, TOP - 0.017, 0], c: '#b9bdc2' });
  const stack = (x, r, body, cloth) => B.within([x, 0, -0.10], [0, r, 0], 1, () => { P.amp(B, 0.76, 0.76, 0.34, { body, cloth }); B.within([0, 0.80, 0], [0, 0, 0], 1, () => P.amp(B, 0.76, 0.70, 0.32, { body, cloth })); B.within([0, 1.56, 0], [0, 0, 0], 1, () => P.amp(B, 0.72, 0.26, 0.26, { body, cloth: body })); });
  stack(-1.52, 0.16, '#6b3b28', '#cdb68c'); stack(1.52, -0.16, '#23323b', '#a9a48f');
  for (const s of [-1, 1]) B.within([s * 1.52, 0, -0.10], [0, -s * 0.16, 0], 1, () => B.within([0, 1.70, 0.139], [0, 0, 0], 1, () => k.meters.push(meter(B, k.place, 0.22)))); // needles that move with the music
  B.within([-0.84, TOP, -0.24], [0, 0.4, 0], 1, () => { B.add('satin', rbox(0.16, 0.05, 0.12, 0.008), { p: [0, 0.026, 0], c: '#c8683a' }); for (const x of [-0.045, 0, 0.045]) B.add('satin', cyl(0.012, 0.013, 0.018, 14), { p: [x, 0.060, -0.018], c: CREAM }); B.add('metal', cyl(0.012, 0.014, 0.016, 14), { p: [0, 0.058, 0.032], c: '#b9bdc2' }); });
  P.mug(B, '#c9533a', { p: [0.83, TOP, 0.20], r: [0, 0.6, 0] });
  // neon: one long wave
  const pts = []; for (let i = 0; i <= 46; i++) { const t = i / 46; pts.push(V((t - 0.5) * 2.0, 2.42 + Math.sin(t * TAU * 2.5) * 0.22 * Math.sin(t * Math.PI) ** 0.7, -0.60)); }
  B.add('neon', tube(pts, 0.0125, 120, 7), { c: '#ffffff' }); for (const i of [2, 15, 31, 44]) B.add('metal', cyl(0.009, 0.009, 0.05, 8), { p: [pts[i].x, pts[i].y, -0.63], r: [Math.PI / 2, 0, 0], c: '#b9bdc2' });
}

// ---- 3: the garden window. A honey-coloured table among plants, moonlight from outside. ----
export function garden(B, k) {
  B.add('wood', rbox(1.86, 0.050, 0.76, 0.022, 3), { p: [0, TOP - 0.025, 0], c: W.honey });
  for (const x of [-1, 1]) for (const z of [-1, 1]) B.add('wood', rod([x * 0.76, TOP - 0.05, z * 0.26], [x * 0.86, 0, z * 0.33], 0.026, 12, 0.015), { c: W.walnut });
  B.add('wood', rbox(1.5, 0.05, 0.022, 0.006), { p: [0, TOP - 0.09, 0.27], c: W.walnut }); B.add('wood', rbox(1.42, 0.022, 0.42, 0.006), { p: [0, 0.30, 0], c: W.honey });
  B.within([-0.45, 0.311, 0], [0, 0, 0], 1, () => P.snakePlant(B, 61, { h: 0.42, r: 0.09, potC: '#3e6b66' })); B.within([0.1, 0.311, 0.02], [0, 0.2, 0], 1, () => { for (let i = 0; i < 4; i++) B.add('matte', rbox(0.28 - i * 0.015, 0.028, 0.20, 0.004), { p: [0, 0.015 + i * 0.029, 0], r: [0, i * 0.12, 0], c: ['#2f4a57', '#d9ccb0', '#40573f', '#c8683a'][i] }); }); B.within([0.52, 0.311, 0], [0, 0, 0], 1, () => P.pot(B, 0.085, 0.15, '#c8683a'));
  B.within([-0.80, TOP, -0.22], [0, 0, 0], 1, () => P.snakePlant(B, 62, { h: 0.40, r: 0.075, potC: '#c8683a' })); B.within([0.81, TOP, -0.20], [0, 0, 0], 1, () => P.tableLamp(B, { body: '#c8983a', h: 0.17, rb: 0.12 }));
  // plants all around
  B.within([-1.42, 0, -0.14], [0, 0, 0], 1, () => P.bigPlant(B, 63, { h: 2.0, n: 12, size: 0.54, r: 0.22, potC: '#8d4335' })); B.within([1.42, 0, -0.10], [0, 0.6, 0], 1, () => P.bigPlant(B, 64, { h: 1.55, n: 11, kind: 'oval', size: 0.36, r: 0.20, potC: '#3e6b66' })); B.within([1.92, 0, -0.24], [0, 0, 0], 1, () => P.snakePlant(B, 65, { h: 0.95, r: 0.16, potC: '#d9c7a0' })); B.within([-1.94, 0, -0.2], [0, 0, 0], 1, () => P.snakePlant(B, 66, { h: 0.75, r: 0.14, potC: '#c9b48c' }));
  for (const [x, z, y, s, l] of [[-1.05, -0.38, 2.86, 67, 0.95], [0.10, -0.46, 3.02, 68, 0.55], [1.10, -0.38, 2.90, 69, 0.85]]) B.within([x, y, z], [0, 0, 0], 1, () => { P.trailing(B, s, { r: 0.12, strands: 8, len: l, front: 0.3, potC: ['#d98a4a', '#e6d5b4', '#5b7f86'][s - 67] }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; B.add('matte', rod([Math.sin(a) * 0.12, 0.17, Math.cos(a) * 0.12], [0, k.H - y - 0.12, 0], 0.0025, 4), { c: '#cdb68c' }); } });
}

// ---- 4: the little stage. A curtain, a keyboard stand with crossed legs, footlights. ----
export function stage(B) {
  // curtain in deep folds
  const g = new T.PlaneGeometry(3.5, 2.75, 150, 6), p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) / 2.75 + 0.5, f = Math.sin(x * 21 + Math.sin(x * 3.1) * 1.4); p.setXYZ(i, x + 0.02 * Math.sin(x * 40), p.getY(i), 0.062 * f * (1.1 - 0.35 * y)); const c = 0.72 + 0.34 * f; col.set([c, c, c], i * 3); }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals(); B.add('fabric', g, { p: [0, 1.60, -0.62], c: '#8d3a3c', uv: [3.5, 2.75, 0, 0] });
  B.add('metal', rod([-1.85, 3.0, -0.62], [1.85, 3.0, -0.62], 0.018, 10), { c: BRASS }); for (const s of [-1, 1]) B.add('metal', new T.SphereGeometry(0.036, 14, 10), { p: [s * 1.87, 3.0, -0.62], c: BRASS });
  // crossed-leg stand with a painted board
  B.add('wood', rbox(1.76, 0.034, 0.72, 0.012, 2), { p: [0, TOP - 0.017, 0], c: '#d8b07c' });
  for (const z of [-0.24, 0.24]) { for (const s of [-1, 1]) B.add('metal', rod([s * 0.62, TOP - 0.045, z], [-s * 0.62, 0.028, z], 0.018, 10), { c: IRON }); B.add('metal', cyl(0.034, 0.034, 0.05, 18), { p: [0, 0.475, z], r: [Math.PI / 2, 0, 0], c: BRASS }); }
  for (const x of [-0.62, 0.62]) { B.add('metal', rod([x, 0.028, -0.32], [x, 0.028, 0.32], 0.018, 10), { c: IRON }); B.add('metal', rod([x, TOP - 0.045, -0.30], [x, TOP - 0.045, 0.30], 0.018, 10), { c: IRON }); for (const z of [-0.32, 0.32]) B.add('matte', cyl(0.024, 0.024, 0.03, 12), { p: [x, 0.028, z], r: [Math.PI / 2, 0, 0], c: '#0f0e0e' }); }
  // footlights left and right, and a stool with a hat on it
  for (const s of [-1, 1]) B.within([s * 1.25, 0, 0.02], [0, -s * 0.5, 0], 1, () => { B.add('satin', cyl(0.09, 0.075, 0.17, 20), { p: [0, 0.16, 0], r: [-0.95, 0, 0], c: '#2b2a2f' }); B.add('glow', cyl(0.074, 0.074, 0.004, 20), { p: [0, 0.208, -0.069], r: [-0.95, 0, 0], c: '#ffb867', tint: () => 4 }); B.add('metal', tube([[-0.10, 0.012, 0], [-0.105, 0.10, 0], [-0.09, 0.17, 0]], 0.008, 8, 6), { c: IRON }); B.add('metal', tube([[0.10, 0.012, 0], [0.105, 0.10, 0], [0.09, 0.17, 0]], 0.008, 8, 6), { c: IRON }); B.add('metal', rbox(0.24, 0.014, 0.12, 0.004), { p: [0, 0.008, 0], c: IRON }); });
  B.within([1.62, 0, 0.42], [0, 0.4, 0], 1, () => { P.stool(B, 0.60); B.add('fabric', lathe([[0, 0.12], [0.075, 0.12], [0.085, 0.10], [0.09, 0.012], [0.15, 0.006], [0.155, 0], [0, 0]].reverse(), 28), { p: [0.02, 0.645, 0], r: [0.05, 0, 0.06], c: '#3c3340' }); });
  B.within([-1.66, 0, 0.30], [0, 0.5, 0], 1, () => { P.guitarStand(B); B.within([0, 0.47, 0.06], [-0.12, 0, 0], 1, () => P.guitar(B, 'slab', '#4f8f8a')); });
  B.within([-0.76, TOP, 0.17], [0, 0.3, 0], 1, () => { B.add('matte', rbox(0.15, 0.003, 0.21, 0.001), { p: [0, 0.002, 0], c: '#efe4cb' }); for (let i = 0; i < 7; i++) B.add('matte', plank(0.10 * (0.6 + 0.4 * Math.abs(Math.sin(i * 5))), 0.0006, 0.0024), { p: [0, 0.0038, -0.07 + i * 0.022], c: '#8d8574' }); });
}

// ---- 5: the study. A walnut writing table under book boards on the brick wall. ----
export function study(B) {
  B.add('wood', rbox(1.90, 0.048, 0.78, 0.012, 2), { p: [0, TOP - 0.024, 0], c: W.walnut });
  for (const s of [-1, 1]) { B.add('wood', rbox(0.44, 0.60, 0.68, 0.010), { p: [s * 0.70, 0.575, 0], c: W.walnut, uv: [1, 1, s, 0.4] }); for (let i = 0; i < 3; i++) { B.add('wood', rbox(0.40, 0.175, 0.016, 0.006), { p: [s * 0.70, 0.385 + i * 0.192, 0.344], c: '#b98a5e', uv: [1, 1, i * 0.4, s] }); B.add('metal', cyl(0.012, 0.009, 0.022, 14), { p: [s * 0.70, 0.385 + i * 0.192, 0.360], r: [Math.PI / 2, 0, 0], c: BRASS }); } for (const x of [-0.17, 0.17]) for (const z of [-0.27, 0.27]) B.add('wood', rod([s * 0.70 + x, 0.29, z], [s * 0.70 + x * 1.08, 0, z * 1.05], 0.022, 10, 0.014), { c: W.dark }); }
  // boards with books
  for (const [y, w] of [[1.72, 2.5], [2.18, 2.1]]) { B.add('wood', rbox(w, 0.034, 0.27, 0.006), { p: [0, y, -0.56], c: W.oak }); for (const s of [-1, 1]) B.add('metal', rbox(0.02, 0.14, 0.20, 0.004), { p: [s * (w / 2 - 0.22), y - 0.085, -0.58], c: IRON }); }
  B.within([-1.18, 1.737, -0.60], [0, 0, 0], 1, () => P.books(B, 0.85, 71, 0.27)); B.within([0.40, 1.737, -0.60], [0, 0, 0], 1, () => P.books(B, 0.55, 72, 0.25)); B.within([-0.12, 1.737, -0.56], [0, 0, 0], 1, () => P.pot(B, 0.07, 0.14, '#5b7f86', 'gloss')); B.within([1.08, 1.737, -0.55], [0, 0, 0], 1, () => P.trailing(B, 73, { r: 0.085, strands: 6, len: 0.7, front: 0.3, potC: '#c8683a' })); B.within([0.14, 1.737, -0.56], [0, 0.2, 0], 1, () => { B.add('wood', rbox(0.18, 0.13, 0.10, 0.01), { p: [0, 0.066, 0], c: W.honey }); B.add('matte', cyl(0.045, 0.045, 0.004, 24), { p: [0, 0.07, 0.052], r: [Math.PI / 2, 0, 0], c: CREAM }); });
  B.within([-0.92, 2.197, -0.60], [0, 0, 0], 1, () => P.records(B, 0.62, 74, { h: 0.28, d: 0.22, tmin: 0.008, tmax: 0.018 })); B.within([-0.12, 2.197, -0.60], [0, 0, 0], 1, () => P.books(B, 0.5, 75, 0.24)); B.within([0.72, 2.197, -0.56], [0, 0, 0], 1, () => P.trailing(B, 76, { r: 0.08, strands: 5, len: 0.42, front: 0.2 }));
  // on the table
  B.within([-0.80, TOP, -0.16], [0, 0.3, 0], 1, () => P.tableLamp(B, { body: '#8d4335', h: 0.20, rb: 0.135 })); P.mug(B, '#e9dfc8', { p: [0.80, TOP, 0.16], r: [0, 2.2, 0] });
  B.within([0.80, TOP, -0.20], [0, -0.35, 0], 1, () => { for (let i = 0; i < 5; i++) B.add('matte', rbox(0.17 - i * 0.008, 0.024, 0.23 - i * 0.01, 0.003), { p: [0, 0.012 + i * 0.0245, 0], r: [0, i * 0.09 - 0.1, 0], c: ['#7a2f2a', '#c7a35c', '#2f4a57', '#d9ccb0', '#8a5a7a'][i] }); });
}

// ---- 6: the workbench by the low wall, looking back over the lounge. ----
export function workbench(B) {
  B.add('wood', rbox(1.92, 0.060, 0.72, 0.010, 2), { p: [0, TOP - 0.030, 0], c: '#c79a66' });
  for (const s of [-1, 1]) { B.add('matte', rbox(0.09, TOP - 0.06, 0.09, 0.008), { p: [s * 0.84, (TOP - 0.06) / 2, 0.26], c: '#3e6b66' }); B.add('matte', rbox(0.09, TOP - 0.06, 0.09, 0.008), { p: [s * 0.84, (TOP - 0.06) / 2, -0.26], c: '#3e6b66' }); }
  B.add('matte', rbox(1.60, 0.10, 0.03, 0.006), { p: [0, TOP - 0.115, 0.27], c: '#3e6b66' }); B.add('matte', rbox(1.72, 0.030, 0.62, 0.006), { p: [0, 0.22, 0], c: '#3e6b66' });
  for (const x of [-0.4, 0.4]) { B.add('matte', rbox(0.56, 0.092, 0.018, 0.006), { p: [x, TOP - 0.115, 0.288], c: '#4d7f78' }); B.add('metal', tube([[x - 0.05, TOP - 0.115, 0.298], [x - 0.045, TOP - 0.115, 0.322], [x + 0.045, TOP - 0.115, 0.322], [x + 0.05, TOP - 0.115, 0.298]], 0.006, 12, 6), { c: BRASS }); }
  B.within([-0.55, 0.236, 0], [0, 0, 0], 1, () => P.crate(B, 77)); B.within([0.05, 0.236, 0], [0, 0.1, 0], 1, () => P.flightCase(B, 0.50, 0.26, 0.36, '#6b3b28'));
  // cable drum, small speaker and a soldering lamp
  B.within([0.62, 0.236, 0.02], [0, 0.4, 0], 1, () => { for (const y of [0.01, 0.17]) B.add('wood', cyl(0.13, 0.13, 0.018, 28), { p: [0, y, 0], c: W.oak }); for (let i = 0; i < 7; i++) B.add('matte', new T.TorusGeometry(0.098 + (i % 2) * 0.008, 0.0105, 7, 28), { p: [0, 0.030 + i * 0.0205, 0], r: [Math.PI / 2, 0, 0], c: '#c4622f' }); });
  for (const s of [-1, 1]) B.within([s * 0.80, TOP, -0.17], [0, -s * 0.34, 0], 0.86, () => P.speaker(B, 0.24, 0.36, 0.24, '#c49a6a'));
  P.mug(B, '#d98a4a', { p: [-0.80, TOP, 0.20], r: [0, 1.9, 0] });
}

// ---- the big desk: the heart of the studio, on its own low platform. The screen is still dark. ----
export const DAIS = { x: 8.6, z: 9.62, w: 5.4, d: 2.76, h: 0.09 };
export function mainDesk(B) { // middle of the desk; wall behind at z = -1.0
  const w = 2.9;
  // top in one soft curve, with a leather edge
  const s = new T.Shape(); s.moveTo(-w / 2, -0.46); s.lineTo(w / 2, -0.46); s.lineTo(w / 2, 0.30); s.quadraticCurveTo(w / 2, 0.44, w / 2 - 0.16, 0.44); s.quadraticCurveTo(0.85, 0.44, 0.62, 0.34); s.quadraticCurveTo(0, 0.20, -0.62, 0.34); s.quadraticCurveTo(-0.85, 0.44, -w / 2 + 0.16, 0.44); s.quadraticCurveTo(-w / 2, 0.44, -w / 2, 0.30); s.closePath();
  const top = extrude(s, 0.040, 0.008, 24); top.rotateX(Math.PI / 2); B.add('lacquer', top, { p: [0, 0.755, 0], c: '#8a5231', uv: [1, 1, 0.2, 0.3] });
  const edge = []; for (let i = 0; i <= 40; i++) { const t = i / 40, x = (t - 0.5) * (w - 0.10), a = Math.abs(x); edge.push(V(x, 0.758, a > 0.85 ? 0.452 : 0.452 - 0.225 * (1 - (a / 0.85) ** 2) ** 1.0 * 0.92)); } B.add('satin', tube(edge, 0.021, 70, 8), { c: '#3a2219' });
  for (const x of [-1, 1]) { // drawers and racks with sleeping lights
    B.add('lacquer', rbox(0.62, 0.68, 0.74, 0.010), { p: [x * 1.10, 0.375, -0.04], c: '#7c472b', uv: [1, 1, x * 0.3, 0] }); B.add('satin', rbox(0.52, 0.58, 0.02, 0.004), { p: [x * 1.10, 0.385, 0.330], c: '#16151a' });
    for (let i = 0; i < 4; i++) { B.add('satin', rbox(0.50, 0.120, 0.014, 0.004), { p: [x * 1.10, 0.180 + i * 0.137, 0.340], c: ['#26262d', '#3a3440', '#26262d', '#2f3a3c'][i] }); for (let j = 0; j < 5; j++) B.add('satin', cyl(0.013, 0.014, 0.018, 12), { p: [x * 1.10 - 0.17 + j * 0.055, 0.180 + i * 0.137, 0.355], r: [Math.PI / 2, 0, 0], c: j % 2 ? '#c8b48c' : '#8d8a84' }); for (let j = 0; j < 3; j++) B.add('glow', new T.SphereGeometry(0.0046, 8, 6), { p: [x * 1.10 + 0.13 + j * 0.03, 0.180 + i * 0.137, 0.348], c: j === 0 ? '#ffb14a' : '#5e3a20', tint: () => (j === 0 ? 2.4 : 0.8) }); }
  }
  B.add('lacquer', rbox(1.6, 0.42, 0.024, 0.006), { p: [0, 0.52, -0.38], c: '#7c472b' });
  // raised shelf with two small speakers, on brass feet
  B.add('lacquer', rbox(2.36, 0.032, 0.27, 0.010, 2), { p: [0, 0.945, -0.31], c: '#96603c', uv: [1, 1, 0.5, 0.2] }); for (const x of [-1.05, -0.40, 0.40, 1.05]) B.add('metal', cyl(0.014, 0.014, 0.155, 14), { p: [x, 0.853, -0.31], c: BRASS });
  for (const x of [-1, 1]) { B.within([x * 0.93, 0.961, -0.31], [0, -x * 0.36, 0], 0.80, () => P.speaker(B)); }
  B.within([0.52, 0.961, -0.31], [0, 0, 0], 1, () => P.snakePlant(B, 81, { h: 0.22, r: 0.055, potC: '#3e6b66' })); B.within([-0.55, 0.961, -0.31], [0, 0.2, 0], 1, () => { B.add('gloss', lathe([[0, 0], [0.03, 0], [0.034, 0.02], [0.03, 0.06], [0.024, 0.06], [0.026, 0.02], [0, 0.015]], 18), { c: '#e0a63f' }); B.add('glow', new T.SphereGeometry(0.008, 8, 8), { p: [0, 0.055, 0], s: [1, 2.2, 1], c: '#ffb050', tint: () => 9 }); });
  // keyboard, mouse and a small row of faders
  B.add('satin', rbox(0.46, 0.018, 0.15, 0.007, 2), { p: [0, 0.786, 0.06], r: [0.05, 0, 0], c: '#2b2a31' }); for (let j = 0; j < 4; j++) for (let i = 0; i < 13; i++) B.add('satin', plank(0.028, 0.007, 0.026), { p: [-0.198 + i * 0.033 + (j % 2) * 0.004, 0.7985 - (j - 1.5) * 0.0016, 0.012 + j * 0.032], r: [0.05, 0, 0], c: j === 1 && i === 5 ? '#e2743a' : '#d9cfba' });
  B.add('satin', rbox(0.24, 0.004, 0.20, 0.0018), { p: [0.40, 0.777, 0.10], c: '#6b3b28' }); B.add('gloss', blob(0.058, 0.034, 0.10, 0.75, 18, 10), { p: [0.40, 0.790, 0.09], c: '#d9cfba' });
  B.within([-0.56, 0.775, 0.06], [0.06, 0.12, 0], 1, () => { B.add('satin', rbox(0.40, 0.034, 0.25, 0.008, 2), { p: [0, 0.018, 0], c: '#26262d' }); for (let i = 0; i < 8; i++) { const x = -0.158 + i * 0.045; B.add('matte', plank(0.005, 0.002, 0.13), { p: [x, 0.036, 0.040], c: '#0c0b0f' }); B.add('satin', rbox(0.022, 0.016, 0.034, 0.004), { p: [x, 0.043, 0.020 + 0.040 * Math.sin(i * 1.9)], c: ['#e2743a', '#d9cfba', '#d9cfba', '#d9cfba'][i % 4] }); B.add('satin', cyl(0.0095, 0.0105, 0.016, 12), { p: [x, 0.043, -0.068], c: '#8d8a84' }); B.add('glow', new T.SphereGeometry(0.003, 6, 5), { p: [x, 0.037, -0.045], c: '#5fe0b0', tint: () => 1.2 }); } });
  P.mug(B, '#3e6b66', { p: [0.86, 0.775, 0.16], r: [0, 0.4, 0] });
  // big speakers on stands
  for (const x of [-1, 1]) B.within([x * 1.92, 0, -0.42], [0, -x * 0.42, 0], 1, () => { B.add('matte', rbox(0.40, 0.03, 0.40, 0.010), { p: [0, 0.015, 0], c: '#201c1c' }); for (const q of [-0.1, 0.1]) B.add('metal', cyl(0.028, 0.028, 0.66, 16), { p: [q, 0.36, 0], c: IRON }); B.add('matte', rbox(0.36, 0.026, 0.36, 0.010), { p: [0, 0.70, 0], c: '#201c1c' }); B.within([0, 0.713, 0], [0, 0, 0], 1, () => P.speaker(B, 0.42, 0.72, 0.40, '#8a5231')); });
  // the wall: green felt, slats left and right, and the screen with light behind it
  B.add('knit', rbox(5.0, 2.5, 0.05, 0.016), { p: [0, 1.62, -0.965], c: '#2f4f4b' });
  for (const x of [-1, 1]) for (let i = 0; i < 11; i++) B.add('wood', rbox(0.05, 2.5, 0.055, 0.006), { p: [x * (1.60 + i * 0.090), 1.62, -0.925], c: i % 3 ? '#a86f43' : '#bd8757', uv: [1, 1, i * 0.7, x] });
  B.add('wood', rbox(5.06, 0.06, 0.13, 0.010), { p: [0, 2.90, -0.93], c: W.dark }); B.add('wood', rbox(5.06, 0.06, 0.13, 0.010), { p: [0, 0.36, -0.93], c: W.dark });
  const SW = 2.24, SH = 1.26, sy = 1.86;
  for (const y of [-1, 1]) B.add('glow', rbox(SW - 0.02, 0.016, 0.02, 0.006), { p: [0, sy + y * (SH / 2 + 0.006), -0.905], c: '#ff9a48', tint: () => 5 }); for (const x of [-1, 1]) B.add('glow', rbox(0.016, SH - 0.02, 0.02, 0.006), { p: [x * (SW / 2 + 0.006), sy, -0.905], c: '#ff9a48', tint: () => 5 });
  B.add('satin', rbox(SW, SH, 0.045, 0.016, 2), { p: [0, sy, -0.865], c: '#141218' }); B.add('gloss', rbox(SW - 0.05, SH - 0.05, 0.006, 0.0025), { p: [0, sy, -0.8425], c: '#06080c' }); B.add('metal', rbox(0.16, 0.006, 0.006, 0.002), { p: [0, sy - SH / 2 + 0.012, -0.8415], c: BRASS }); B.add('glow', new T.SphereGeometry(0.005, 8, 6), { p: [SW / 2 - 0.06, sy - SH / 2 + 0.013, -0.840], c: '#ff5a2c', tint: () => 3 });
}
export function deskChair(B) {
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; B.add('metal', rod([0, 0.13, 0], [Math.sin(a) * 0.29, 0.065, Math.cos(a) * 0.29], 0.017, 8, 0.012), { c: '#b9bdc2' }); B.add('matte', new T.SphereGeometry(0.030, 12, 8), { p: [Math.sin(a) * 0.29, 0.032, Math.cos(a) * 0.29], c: '#141212' }); }
  B.add('metal', cyl(0.022, 0.026, 0.32, 14), { p: [0, 0.28, 0], c: '#b9bdc2' }); B.add('fabric', blob(0.50, 0.12, 0.48, 0.42, 26, 12), { p: [0, 0.48, 0], c: '#a2602f' }); B.add('fabric', blob(0.46, 0.48, 0.11, 0.42, 26, 14), { p: [0, 0.82, -0.23], r: [-0.12, 0, 0], c: '#a2602f' });
  for (const x of [-1, 1]) B.add('metal', tube([[x * 0.16, 0.45, -0.18], [x * 0.17, 0.50, -0.29], [x * 0.15, 0.72, -0.30]], 0.011, 14, 6), { c: '#b9bdc2' });
}

// A tall open shelf that parts two places but lets light and looks through.
export function divider(B, w, seed, h = 2.2) {
  const R = rng(seed), d = 0.32, n = Math.max(2, Math.round(w / 0.55));
  for (let i = 0; i <= n; i++) B.add('wood', rbox(0.034, h, d, 0.005), { p: [-w / 2 + i * w / n, h / 2, 0], c: W.walnut, uv: [1, 1, i * 0.3, 0] });
  const ys = [0.08, 0.52, 0.96, 1.40, 1.80, h - 0.015]; for (const y of ys) B.add('wood', rbox(w, 0.032, d, 0.005), { p: [0, y, 0], c: W.walnut, uv: [1, 1, y, y] });
  for (let j = 0; j < 5; j++) for (let i = 0; i < n; i++) {
    const x = -w / 2 + i * w / n + 0.03, b = w / n - 0.07, y = ys[j] + 0.017, q = R();
    if (j < 2 && q < 0.72) B.within([x, y, 0], [0, 0, 0], 1, () => P.records(B, b * (0.5 + 0.5 * R()), seed * 10 + j * 7 + i, { tmin: 0.007, tmax: 0.014 }));
    else if (q < 0.42) B.within([x, y, -0.02], [0, 0, 0], 1, () => P.books(B, b * (0.5 + 0.4 * R()), seed * 11 + j * 5 + i, 0.26));
    else if (q < 0.60) B.within([x + b / 2, y, 0], [0, 0, 0], 1, () => P.trailing(B, seed + i * 3 + j, { r: 0.075, strands: 4, len: 0.35, front: R() < 0.5 ? 0.2 : 3.2, potC: R.pick(['#d98a4a', '#5b7f86', '#e6d5b4']) }));
    else if (q < 0.74) B.within([x + b / 2, y, 0], [0, 0.4, 0], 1, () => P.pot(B, 0.08, 0.17, R.pick(['#c8683a', '#3e6b66', '#c9a14a']), 'gloss'));
  }
}
// A window with the night outside, on the wall at z = 0 looking to +z.
export function nightWindow(k, B, w, h, y) {
  const m = new T.Mesh(new T.PlaneGeometry(w * 1.1, h * 1.1), k.dusk); k.place(m, B, [0, y, -0.16]); k.group.add(m);
  for (const s of [-1, 1]) B.add('wood', rbox(0.07, h + 0.12, 0.26, 0.008), { p: [s * w / 2, y, -0.03], c: W.walnut });
  B.add('wood', rbox(w + 0.12, 0.07, 0.26, 0.008), { p: [0, y + h / 2, -0.03], c: W.walnut }); B.add('wood', rbox(w + 0.24, 0.055, 0.40, 0.012), { p: [0, y - h / 2, 0.05], c: W.honey });
  for (let i = 1; i < 4; i++) B.add('wood', rbox(i === 2 ? 0.05 : 0.03, h, 0.05, 0.006), { p: [-w / 2 + i * w / 4, y, -0.09], c: W.walnut }); B.add('wood', rbox(w, 0.03, 0.05, 0.006), { p: [0, y + h * 0.18, -0.09], c: W.walnut });
}
