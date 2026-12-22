// The lounge: sofa and window, wall of shelves, reading corner, and the first gear spot.
import * as T from '../lib/three.module.min.js';
import { rbox, cyl, tube, rod, lathe } from '../core/geo.js';
import { lerp } from '../core/util.js';
import * as P from './props.js';
import { clockFace, meter } from './life.js';

const W = P.WOOD, CREAM = '#e6d5b4';

export function buildLounge(k) {
  const { S, gy, group, frame, R, win } = k, [wz0, wz1, wy0, wy1] = win;
  let B = k.zone('west');
  // ---- window with dusk outside ----
  const zc = (wz0 + wz1) / 2, zw = wz1 - wz0, yc = (wy0 + wy1) / 2, yh = wy1 - wy0;
  const dusk = new T.Mesh(new T.PlaneGeometry(zw * 1.22, yh * 1.35), k.dusk);
  dusk.position.set(-6.3, yc + 0.06, zc); dusk.rotation.y = Math.PI / 2; group.add(dusk);
  for (const [z, l] of [[wz0, 1], [wz1, 1]]) B.add('wood', rbox(0.3, yh + 0.1, 0.07, 0.008), { p: [-6.08, yc, z], c: W.walnut });
  B.add('wood', rbox(0.3, 0.07, zw + 0.1, 0.008), { p: [-6.08, wy1, zc], c: W.walnut }); B.add('wood', rbox(0.46, 0.055, zw + 0.24, 0.012), { p: [-5.98, wy0, zc], c: W.honey });
  for (let i = 1; i < 4; i++) B.add('wood', rbox(0.05, yh, i === 2 ? 0.055 : 0.03, 0.006), { p: [-6.16, yc, wz0 + i * zw / 4], c: W.walnut });
  B.add('wood', rbox(0.05, 0.03, zw, 0.006), { p: [-6.16, wy1 - 0.5, zc], c: W.walnut });
  // curtains
  B.add('metal', rod([-5.86, 2.93, wz0 - 0.5], [-5.86, 2.93, wz1 + 0.5], 0.014, 10), { c: '#c9974e' });
  for (const s of [-1, 1]) {
    const g = new T.PlaneGeometry(0.62, 2.72, 54, 10), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) / 2.72 + 0.5, k = lerp(1.0, 0.8, Math.sin(y * Math.PI)); p.setXYZ(i, x * k, p.getY(i), 0.045 * Math.sin(x * 62 + Math.sin(y * 3) * 0.5) * (0.75 + 0.25 * y)); }
    g.computeVertexNormals(); B.add('fabric', g, { p: [-5.86, 1.56, s < 0 ? wz0 - 0.18 : wz1 + 0.18], r: [0, Math.PI / 2, 0], c: '#7c9088', uv: [0.62, 2.72, 0, 0] });
  }

  // ---- shelf wall, north-west ----
  B.within([-4.35, 0, -4.76], [0, 0, 0], 1, () => {
    const w = 2.9, h = 2.5, d = 0.42;
    for (const x of [-w / 2, -0.48, 0.48, w / 2]) B.add('wood', rbox(0.035, h, d, 0.005), { p: [x, h / 2, 0], c: W.walnut });
    const ys = [0.1, 0.5, 0.9, 1.32, 1.72, 2.1, 2.48];
    for (const y of ys) B.add('wood', rbox(w, 0.034, d, 0.005), { p: [0, y, 0], c: W.walnut, uv: [1, 1, y, y] });
    B.add('wood', rbox(w, 2.4, 0.012, 0.002), { p: [0, 1.3, -d / 2 + 0.008], c: '#6e452d' });
    const bay = (i) => [-w / 2 + 0.03, -0.46, 0.5][i], bw = 0.92;
    let s = 20;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) B.within([bay(i), ys[j] + 0.017, 0.03], [0, 0, 0], 1, () => P.records(B, i === 1 && j === 1 ? bw * 0.62 : bw, s++));
    B.within([bay(1) + 0.76, ys[1] + 0.02, 0.06], [-0.16, -0.12, 0], 1, () => B.add('satin', rbox(0.3, 0.3, 0.006, 0.001), { p: [0, 0.16, 0], c: '#d98a4a' }));
    // third shelf: turntable, tape deck, books
    B.within([bay(1) + 0.44, ys[2] + 0.017, 0.0], [0, 0, 0], 1, () => P.turntable(B));
    B.within([bay(0), ys[2] + 0.017, 0], [0, 0, 0], 1, () => P.books(B, 0.52, 31, 0.29));
    B.within([bay(0) + 0.72, ys[2] + 0.017, 0], [0, 0.1, 0], 1, () => P.snakePlant(B, 6, { h: 0.27, r: 0.065 }));
    B.within([bay(2) + 0.25, ys[2] + 0.017, 0], [0, 0, 0], 0.95, () => P.tapeMachine(B));
    B.within([bay(2) + 0.5, ys[2] + 0.017, 0], [0, 0, 0], 1, () => P.books(B, 0.4, 33, 0.27));
    B.within([bay(0) + 0.24, ys[3] + 0.017, 0.02], [0, 0, 0], 0.8, () => P.speaker(B, 0.26, 0.4, 0.28)); B.within([bay(2) + 0.68, ys[3] + 0.017, 0.02], [0, 0, 0], 0.8, () => P.speaker(B, 0.26, 0.4, 0.28));
    B.within([bay(0) + 0.45, ys[3] + 0.017, 0], [0, 0, 0], 1, () => P.books(B, 0.42, 35, 0.25));
    B.within([bay(1) + 0.02, ys[3] + 0.017, 0], [0, 0, 0], 1, () => P.books(B, 0.26, 36, 0.27));
    B.within([bay(1) + 0.55, ys[3] + 0.017, 0.02], [0, 0, 0], 0.98, () => P.tableLamp(B, { body: '#b4562f', h: 0.13, rb: 0.105 }));
    B.within([bay(2) + 0.12, ys[3] + 0.017, 0.02], [0, 0.3, 0], 1, () => { B.add('satin', rbox(0.2, 0.13, 0.08, 0.02, 2), { p: [0, 0.066, 0], c: '#c9533a' }); B.add('grille', cyl(0.042, 0.042, 0.004, 24), { p: [-0.045, 0.068, 0.041], r: [Math.PI / 2, 0, 0], c: CREAM }); B.add('satin', cyl(0.028, 0.028, 0.01, 20), { p: [0.05, 0.075, 0.042], r: [Math.PI / 2, 0, 0], c: CREAM }); B.add('metal', rod([0.08, 0.13, -0.02], [0.2, 0.34, -0.02], 0.002, 5), { c: '#b9b5ac' }); });
    B.within([bay(2) + 0.32, ys[3] + 0.017, 0], [0, 0, 0], 1, () => P.books(B, 0.2, 39, 0.24));
    for (let i = 0; i < 3; i++) B.within([bay(i), ys[4] + 0.017, 0], [0, 0, 0], 1, () => P.books(B, [0.8, 0.45, 0.62][i], 41 + i, 0.24));
    B.within([bay(1) + 0.7, ys[4] + 0.017, 0.03], [0, 0.2, 0], 1, () => { for (let k = 0; k < 7; k++) B.add('satin', rbox(0.11, 0.018, 0.07, 0.002), { p: [R.range(-0.004, 0.004), 0.009 + k * 0.0185, 0], r: [0, R.range(-0.08, 0.08), 0], c: R.pick(['#d9ccb0', '#2f4a57', '#c8683a', '#e0b04a', '#26262c']) }); });
    B.within([bay(2) + 0.76, ys[4] + 0.017, 0.03], [0, 0, 0], 1, () => P.pot(B, 0.055, 0.12, '#5b7f86', 'gloss'));
    for (let i = 0; i < 2; i++) B.within([bay(i * 2) + 0.1, ys[5] + 0.017, 0.0], [0, 0, 0], 1, () => P.records(B, 0.5, 51 + i, { h: 0.2, d: 0.2, tmin: 0.006, tmax: 0.014 }));
    B.within([bay(1) + 0.4, ys[5] + 0.017, 0.02], [0, 0, 0], 1, () => { B.add('wood', rbox(0.34, 0.2, 0.16, 0.012), { p: [0, 0.1, 0], c: W.honey }); B.add('matte', cyl(0.07, 0.07, 0.004, 30), { p: [0, 0.105, 0.082], r: [Math.PI / 2, 0, 0], c: CREAM }); B.add('matte', rod([0, 0.105, 0.086], [0.03, 0.135, 0.086], 0.002, 4), { c: '#1a1412' }); B.add('matte', rod([0, 0.105, 0.086], [-0.012, 0.155, 0.086], 0.0015, 4), { c: '#1a1412' }); });
    // on top
    B.within([-1.1, h, 0], [0, 0, 0], 1, () => P.trailing(B, 3, { r: 0.12, strands: 9, len: 1.15 }));
    B.within([1.2, h, 0.02], [0, 0, 0], 1, () => P.trailing(B, 9, { r: 0.1, strands: 7, len: 0.85, potC: '#b5694a', front: 0.4 }));
    B.within([0.0, h, 0], [0, 0.15, 0], 1, () => P.flightCase(B, 0.62, 0.26, 0.34, '#5e3a2e'));
  });
  S.box(-4.35, -4.74, 2.95, 0.5, 0, 0, 2.55);

  // ---- sofa corner under the window ----
  B.within([-5.35, 0, -0.55], [0, Math.PI / 2, 0], 1, () => {
    P.sofa(B);
    P.pillow(B, 0.44, '#d8a64f', { p: [-0.86, 0.72, 0.02], r: [-0.35, 0.35, 0.12] }); P.pillow(B, 0.4, '#e2d3b2', { p: [-0.55, 0.69, 0.13], r: [-0.45, 0.1, -0.1] }); P.pillow(B, 0.42, '#3f6f6b', { p: [0.86, 0.71, 0.02], r: [-0.35, -0.4, -0.15] });
    P.throwCloth(B, [[0.45, -0.575], [0.7, -0.555], [0.87, -0.51], [0.92, -0.42], [0.95, -0.33], [0.94, -0.235], [0.86, -0.13], [0.7, -0.075], [0.57, -0.01], [0.54, 0.2], [0.525, 0.40], [0.44, 0.485], [0.24, 0.515]], 0.62, ['#e8dcc0', '#e8dcc0', '#e8dcc0', '#c4703a', '#e8dcc0', '#2f5f63', '#e8dcc0', '#c4703a'], { p: [0.42, 0, 0] });
  });
  S.box(-5.35, -0.55, 1.0, 2.36, 0, 0, 0.85);
  B.within([-5.55, 0, 0.98], [0, 0, 0], 1, () => P.floorLamp(B, 1.66)); S.post(-5.55, 0.98, 0.14, 0, 1.9, { cam: false });
  B.within([-3.7, gy(-3.7, -0.35), -0.35], [0, 0, 0], 1, () => {
    P.roundTable(B, 0.46, 0.4);
    const y = 0.416; P.mug(B, '#d98a4a', { p: [0.18, y, 0.2], r: [0, 1.1, 0] }); P.mug(B, '#e9dfc8', { p: [-0.24, y, 0.05], r: [0, 2.4, 0] });
    B.add('matte', rbox(0.21, 0.012, 0.28, 0.002), { p: [0.05, y + 0.006, -0.14], r: [0, 0.5, 0], c: '#33566a' }); B.add('matte', rbox(0.19, 0.01, 0.26, 0.002), { p: [0.07, y + 0.017, -0.13], r: [0, 0.2, 0], c: '#e0b04a' });
    B.within([-0.1, y, -0.24], [0, 0, 0], 1, () => { B.add('gloss', lathe([[0, 0], [0.03, 0], [0.034, 0.02], [0.03, 0.06], [0.024, 0.06], [0.026, 0.02], [0, 0.015]], 18), { c: '#c9533a' }); B.add('glow', new T.SphereGeometry(0.008, 8, 8), { p: [0, 0.055, 0], s: [1, 2.2, 1], c: '#ffb050', tint: () => 9 }); });
  });
  S.post(-3.7, -0.35, 0.48, 0, 0.46);
  // sill
  B.within([-5.9, 1.05, -1.6], [0, 0, 0], 1, () => P.trailing(B, 14, { r: 0.07, strands: 4, len: 0.42, potC: '#d98a4a', front: 1.5 })); B.within([-5.92, 1.05, -0.2], [0, 0, 0], 1, () => P.snakePlant(B, 15, { h: 0.34, r: 0.07, potC: '#e6d5b4' })); B.within([-5.92, 1.05, 0.35], [0, 0, 0], 1, () => P.pot(B, 0.06, 0.13, '#3e6b66', 'gloss'));

  // ---- reading corner, south-west ----
  B.within([-4.75, gy(-4.75, 3.1), 3.15], [0, 2.15, 0], 1, () => { P.armchair(B); P.pillow(B, 0.36, '#c4703a', { p: [0.04, 0.66, 0.0], r: [-0.4, 0.1, 0.2] }); });
  S.box(-4.75, 3.15, 0.84, 0.86, 2.15, 0, 0.95);
  B.within([-5.55, 0, 2.2], [0, 0, 0], 1, () => { P.roundTable(B, 0.25, 0.52, W.walnut); B.within([-0.03, 0.536, 0], [0, 0, 0], 1, () => P.tableLamp(B, { body: '#3e6b66' })); P.mug(B, '#8d4335', { p: [0.15, 0.536, 0.11], r: [0, 0, 0] }); });
  S.post(-5.55, 2.2, 0.27, 0, 0.9);
  B.within([-5.4, 0, 4.05], [0, 0, 0], 1, () => P.bigPlant(B, 21, { h: 1.9, n: 13, kind: 'oval', size: 0.36, r: 0.21, potC: '#8d4335' })); S.post(-5.4, 4.05, 0.26, 0, 1.2, { cam: false });
  // wall: guitars and pictures
  B.within([-5.93, 2.0, 1.75], [0, Math.PI / 2, 0], 1, () => { P.guitar(B, 'round', '#d89a55'); B.add('wood', rbox(0.12, 0.2, 0.05, 0.01), { p: [0, 0.63, -0.02], c: W.dark }); });
  B.within([-5.95, 1.95, 2.42], [0, Math.PI / 2, 0], 1, () => { P.guitar(B, 'slab', '#4f8f8a'); B.add('wood', rbox(0.12, 0.2, 0.05, 0.01), { p: [0, 0.62, -0.02], c: W.dark }); });
  frame([-6, 2.15, 3.15], [0, Math.PI / 2, 0], 0.46, 0.58, 0); frame([-6, 1.78, 3.74], [0, Math.PI / 2, 0], 0.36, 0.46, 11); frame([-6, 2.4, 3.74], [0, Math.PI / 2, 0], 0.36, 0.46, 10); frame([-2.2, 1.78, -5], [0, 0, 0], 0.46, 0.58, 13); frame([-6, 2.3, -3.25], [0, Math.PI / 2, 0], 0.5, 0.63, 4);
  B = k.zone('west'); B.within([-2.2, 2.48, -5], [0, 0, 0], 1, () => k.ticking.push(clockFace(B, k.place)));

  B = k.zone('north');
  // ---- slatted wall and wooden block diffuser behind the drum machine ----
  B.add('matte', rbox(3.7, 2.02, 0.03, 0.004), { p: [0.4, 2.12, -4.985], c: '#241a17' });
  for (let i = 0; i < 41; i++) if (Math.abs(i - 20) > 10) B.add('wood', rbox(0.045, 2.0, 0.045, 0.006), { p: [0.4 + (i - 20) * 0.088, 2.12, -4.95], c: R.pick(['#b57c4d', '#a86f43', '#bd8757']), uv: [1, 1, R() * 3, R() * 3] });
  for (let j = 0; j < 15; j++) for (let i = 0; i < 14; i++) {
    const d = [0.05, 0.09, 0.14, 0.19, 0.11, 0.07][Math.floor(R() * 6)];
    B.add('wood', rbox(0.121, 0.121, d, 0.005), { p: [0.4 + (i - 6.5) * 0.127, 1.2 + (j + 0.5) * 0.127, -4.97 + d / 2], c: R.pick([W.honey, W.oak, '#a4683f', '#8d5636', '#d3a873']), uv: [1, 1, R() * 3, R() * 3] });
  }
  B.add('wood', rbox(3.76, 0.05, 0.1, 0.01), { p: [0.4, 3.15, -4.95], c: W.dark });

  // ---- the desk with the drum machine (gear itself is added elsewhere) ----
  const deskY = 0.92, dx = 0.4, dz = -4.3;
  B.within([dx, 0, dz], [0, 0, 0], 1, () => {
    B.add('wood', rbox(2.15, 0.055, 0.8, 0.012, 2), { p: [0, deskY - 0.0275, 0], c: W.oak });
    for (const x of [-0.95, 0.95]) { for (const z of [-0.3, 0.3]) B.add('wood', rbox(0.07, deskY - 0.055, 0.07, 0.01), { p: [x, (deskY - 0.055) / 2, z], c: W.walnut }); B.add('wood', rbox(0.05, 0.07, 0.56, 0.008), { p: [x, 0.16, 0], c: W.walnut }); }
    B.add('wood', rbox(1.9, 0.09, 0.03, 0.006), { p: [0, deskY - 0.12, 0.33], c: W.walnut }); B.add('wood', rbox(1.86, 0.03, 0.6, 0.006), { p: [0, 0.2, 0], c: W.oak });
    B.within([-0.6, 0.215, 0.02], [0, 0.05, 0], 1, () => P.crate(B, 61)); B.within([0.62, 0.215, 0.05], [0, 0, 0], 0.78, () => P.amp(B, 0.6, 0.5, 0.26, { body: '#33483f', cloth: '#c8b48c' }));
    B.add('satin', rbox(0.42, 0.09, 0.3, 0.008), { p: [0.02, 0.262, 0], c: '#26272b' }); for (let i = 0; i < 6; i++) { B.add('glow', new T.SphereGeometry(0.0045, 8, 6), { p: [-0.13 + i * 0.05, 0.27, 0.152], c: i < 4 ? '#8effb0' : '#ffb14a', tint: () => 3 }); B.add('satin', cyl(0.011, 0.012, 0.018, 12), { p: [-0.13 + i * 0.05, 0.248, 0.157], r: [Math.PI / 2, 0, 0], c: CREAM }); }
    // speakers on the desk's back corners
    for (const s of [-1, 1]) B.within([s * 0.88, deskY, -0.2], [0, -s * 0.32, 0], 1, () => { B.add('matte', rbox(0.24, 0.03, 0.26, 0.008), { p: [0, 0.015, 0], c: '#201c1c' }); B.within([0, 0.03, 0], [0, 0, 0], 0.96, () => P.speaker(B)); });
    // small things
    P.mug(B, '#5f8f9c', { p: [0.70, deskY, 0.14], r: [0, 0.7, 0] });
    B.within([-0.79, deskY, 0.17], [0, 0.24, 0], 1, () => { B.add('matte', rbox(0.17, 0.014, 0.23, 0.003), { p: [0, 0.007, 0], c: '#7a2f2a' }); B.add('matte', rbox(0.163, 0.004, 0.222, 0.001), { p: [0.004, 0.0155, 0], c: '#efe4cb' }); for (let i = 0; i < 9; i++) B.add('matte', rbox(0.12 * (0.6 + 0.4 * Math.abs(Math.sin(i * 7))), 0.0006, 0.0022, 0.0002), { p: [0, 0.0179, -0.08 + i * 0.02], c: '#8d8574' }); B.add('satin', rod([-0.05, 0.023, 0.07], [0.06, 0.023, -0.03], 0.0042, 8), { c: '#e0a63f' }); });
    B.within([0.60, deskY, -0.28], [0, 0, 0], 1, () => P.snakePlant(B, 12, { h: 0.26, r: 0.06, potC: '#c8683a' }));
    B.within([-0.58, deskY, -0.27], [0, 0, 0], 1, () => { for (let k = 0; k < 4; k++) B.add('satin', rbox(0.11, 0.018, 0.07, 0.002), { p: [0, 0.009 + k * 0.0185, 0], r: [0, k * 0.09, 0], c: ['#2f4a57', '#d9ccb0', '#c8683a', '#40573f'][k] }); });
  });
  S.box(dx, dz, 2.2, 0.84, 0, 0, 1.0); for (const s of [-1, 1]) S.box(dx + s * 0.88, dz - 0.2, 0.3, 0.34, 0, 0.9, 1.4, { walk: false });

  // ---- north-east nook: amp, guitars, plant ----
  B.within([3.15, 0, -4.5], [0, -0.12, 0], 1, () => { P.amp(B, 0.72, 0.62, 0.32, { body: '#6b3b28', cloth: '#d3bf95' }); B.within([-0.08, 0.68, 0], [0, 0.1, 0], 1, () => { P.amp(B, 0.6, 0.2, 0.24, { body: '#6b3b28', cloth: '#6b3b28' }); B.within([0.12, 0.095, 0.126], [0, 0, 0], 1, () => k.meters.push(meter(B, k.place, 0.15))); }); });
  S.box(3.15, -4.5, 0.8, 0.45, -0.12, 0, 0.95);
  B.within([2.25, 0, -4.42], [0, 0.25, 0], 1, () => { P.guitarStand(B); B.within([0, 0.47, 0.06], [-0.12, 0, 0], 1, () => P.guitar(B, 'slab', '#cf5f35')); });
  S.post(2.25, -4.42, 0.26, 0, 1.2, { cam: false });
  B.within([4.0, gy(4, -4.35), -4.35], [0, 0, 0], 1, () => P.bigPlant(B, 5, { h: 1.75, n: 12, size: 0.52, r: 0.22, potC: '#c9b48c' })); S.post(4.0, -4.35, 0.28, 0, 1.2, { cam: false });

  // ---- open middle: microphone, stool with guitar ----
  B.within([2.35, gy(2.35, 1.2), 1.3], [0, -2.5, 0], 1, () => P.micStand(B)); S.post(2.35, 1.3, 0.2, 0, 1.5, { cam: false });
  B.within([1.75, gy(1.75, 2.15), 2.15], [0, 0.4, 0], 1, () => P.stool(B)); S.post(1.75, 2.15, 0.22, 0, 0.65);
  B.within([2.75, gy(2.75, 2.5), 2.65], [0, -2.4, 0], 1, () => { P.guitarStand(B); B.within([0, 0.47, 0.08], [-0.12, 0, 0], 1, () => P.guitar(B, 'round', '#b5653a')); }); S.post(2.75, 2.65, 0.26, 0, 1.2, { cam: false });

  return { x: dx, y: deskY, z: dz };
}
