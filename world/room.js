// The whole studio: one big L-shaped room of small cozy places around a middle to walk through.
//   lounge     x -6..4.5, z -5..4.5   sofa, shelves, reading corner, gear spot 1
//   amp den    north-east             gear spot 2, drum kit
//   garden     east wall              gear spot 3 at a second window
//   big desk   south-east             on its platform, kept ready for the main desk
//   stage      south                  gear spot 4
//   study      south-west             gear spot 5
//   workbench  south of the lounge    gear spot 6
// All sizes in metres; walls at x -6 and 12.5, z -5 and 11.
import * as T from '../lib/three.module.min.js';
import { Batch, rbox, plank, cyl, tube, rod, V } from '../core/geo.js';
import { rng, smooth, TAU } from '../core/util.js';
import { makeMaterials } from '../core/materials.js';
import { duskTex, glowTex } from '../core/textures.js';
import { Wall } from './art.js';
import * as L from './life.js';
import { Solids } from './collide.js';
import { Rugs } from './rugs.js';
import * as P from './props.js';
import { buildLounge } from './lounge.js';
import * as N from './nooks.js';
import { Below, DOOR } from './basement.js';

const W = P.WOOD, H = 3.7;
export const BOUNDS = { x0: -6, x1: 12.5, z0: -5, z1: 11 };
const GREEN = '#6d8570';

/** pace(): lets the page breathe and shows how far it is. small: smaller pictures for weak computers */
export async function buildRoom(scene, { pace = async () => {}, small = false } = {}) {
  const group = new T.Group(); scene.add(group);
  const DA = N.DAIS, step = (x, z) => DA.h * smooth(-0.03, 0.03, Math.min(DA.w / 2 - Math.abs(x - DA.x), DA.d / 2 - Math.abs(z - DA.z)));
  const M = makeMaterials(), S = new Solids(), rugs = new Rugs(group, step), R = rng(4), below = new Below(S), gy = (x, z) => rugs.height(x, z);
  const { x0, x1, z0, z1 } = BOUNDS, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, wx = x1 - x0, wz = z1 - z0;
  // Shapes are gathered per place, so places out of sight are not drawn.
  const zones = {}, zone = (name) => (zones[name] ??= new Batch());
  let B = zone('shell');
  const dusk = L.cityMaterial(duskTex()), wall = new Wall(small), meters = [], ticking = [];

  // ---- shell: floor, walls, ceiling ----
  const plane = (mat, w, h, p, r, c, uvs) => { const g = new T.PlaneGeometry(w, h); B.add(mat, g, { p, r, c, uv: uvs || [w, h, 0, 0] }); };
  plane('floor', wx, wz, [cx, 0, cz], [-Math.PI / 2, 0, 0], '#ffffff');
  plane('wood', wx, wz, [cx, H, cz], [Math.PI / 2, 0, 0], '#8a684c');
  const north = (a, b, y0, y1) => plane('plaster', b - a, y1 - y0, [(a + b) / 2, (y0 + y1) / 2, z0], [0, 0, 0], GREEN, [b - a, y1 - y0, a - x0, y0]); north(x0, DOOR.x0, 0, H); north(DOOR.x1, x1, 0, H); north(DOOR.x0, DOOR.x1, DOOR.h, H); // the hole is the door to the basement
  plane('plaster', wx, H, [cx, H / 2, z1], [0, Math.PI, 0], '#90a293');
  // west wall is brick with a window hole
  const win = [-2.0, 0.8, 1.02, 2.75], [wz0, wz1, wy0, wy1] = win;
  const brick = (a, b, y0, y1) => plane('brick', b - a, y1 - y0, [x0, (y0 + y1) / 2, (a + b) / 2], [0, Math.PI / 2, 0], '#f0e4cf', [b - a, y1 - y0, -b, y0]);
  brick(z0, wz0, 0, H); brick(wz1, z1, 0, H); brick(wz0, wz1, 0, wy0); brick(wz0, wz1, wy1, H);
  // east wall with the garden window
  const g0 = 0.35, g1 = 2.85, gy0 = 1.30, gy1 = 2.85, east = (a, b, y0, y1) => plane('plaster', b - a, y1 - y0, [x1, (y0 + y1) / 2, (a + b) / 2], [0, -Math.PI / 2, 0], '#8ba199', [b - a, y1 - y0, a, y0]);
  east(z0, g0, 0, H); east(g1, z1, 0, H); east(g0, g1, 0, gy0); east(g0, g1, gy1, H);
  S.box(cx, z1 + 0.5, 30, 1, 0, 0, H); for (const x of [x0 - 0.5, x1 + 0.5]) S.box(x, cz, 1, 17, 0, 0, H); // not further north: there is the basement
  S.box(cx, cz, 30, 30, 0, H - 0.22, H + 1, { walk: false });
  for (let i = 0; i < 9; i++) B.add('wood', plank(wx, 0.2, 0.14), { p: [cx, H - 0.1, -4.2 + i * 1.8], c: '#8a684c', uv: [1, 1, i * 0.37, i * 0.21] }); // beams

  // ---- wooden boards along the walls ----
  const wains = (p, r, len, seed, fine) => B.within(p, r, 1, () => {
    const q = rng(seed), n = Math.round(len / 0.13), w = len / n;
    for (let i = 0; i < n; i++) B.add('wood', (fine ? rbox : plank)(w - 0.006, 0.92, 0.02, 0.005), { p: [-len / 2 + (i + 0.5) * w, 0.56, 0.012], c: q.pick([W.walnut, '#99704e', '#ad805a', '#946a49']), uv: [1, 1, q() * 3, q() * 3] });
    B.add('wood', rbox(len, 0.12, 0.034, 0.006), { p: [0, 0.06, 0.017], c: W.dark }); B.add('wood', rbox(len, 0.05, 0.05, 0.01), { p: [0, 1.035, 0.025], c: W.dark });
  });
  wains([(x0 + DOOR.x0 - 0.1) / 2, 0, z0], [0, 0, 0], DOOR.x0 - 0.1 - x0, 3, true); wains([(DOOR.x1 + 0.1 + 4.5) / 2, 0, z0], [0, 0, 0], 4.4 - DOOR.x1, 5, true); wains([8.5, 0, z0], [0, 0, 0], 8, 4);
  wains([x0, 0, -3.5], [0, Math.PI / 2, 0], 3, 8, true); wains([x0, 0, -0.6], [0, Math.PI / 2, 0], 2.8, 10, true); wains([x0, 0, 2.65], [0, Math.PI / 2, 0], 3.7, 9, true); wains([x0, 0, 7.75], [0, Math.PI / 2, 0], 6.5, 11);
  wains([x1, 0, cz], [0, -Math.PI / 2, 0], wz, 12); wains([cx, 0, z1], [0, Math.PI, 0], wx, 13);

  // ---- the frame of the door to the basement: black behind it until the stairs are built ----
  { const m = (DOOR.x0 + DOOR.x1) / 2, w = DOOR.x1 - DOOR.x0, o = { c: W.dark }; B = zone('west'); for (const x of [DOOR.x0 - 0.045, DOOR.x1 + 0.045]) B.add('wood', rbox(0.11, DOOR.h + 0.02, 0.36, 0.008), { p: [x, DOOR.h / 2, z0 - 0.135], ...o }); B.add('wood', rbox(w + 0.24, 0.11, 0.38, 0.010), { p: [m, DOOR.h + 0.045, z0 - 0.135], ...o }); B.add('wood', rbox(w, 0.016, 0.34, 0.005), { p: [m, 0.002, z0 - 0.15], c: W.walnut }); B = zone('shell'); }

  // ---- things that hang on walls: cloth panels, pictures ----
  const panel = (p, r, w, h, c) => B.within(p, r, 1, () => { B.add('knit', rbox(w - 0.05, h - 0.05, 0.05, 0.016), { p: [0, 0, 0.045], c }); B.add('wood', rbox(w, h, 0.045, 0.006), { p: [0, 0, 0.022], c: W.dark }); });
  const PC = ['#b97a4c', '#c99a4b', '#d9c7a0', '#5d7f74', '#8d4335'], NORTH = [0, 0, 0], SOUTH = [0, Math.PI, 0], EAST = [0, -Math.PI / 2, 0], WEST = [0, Math.PI / 2, 0];
  const frame = (p, r, w, h, kind) => {
    B.within(p, r, 1, () => { for (const s of [-1, 1]) { B.add('wood', rbox(w + 0.05, 0.03, 0.03, 0.005), { p: [0, s * (h / 2 + 0.01), 0.015], c: W.dark }); B.add('wood', rbox(0.03, h + 0.05, 0.03, 0.005), { p: [s * (w / 2 + 0.01), 0, 0.015], c: W.dark }); } });
    wall.hang(kind, new T.Vector3(...p).add(new T.Vector3(0, 0, 0.012).applyEuler(new T.Euler(...r))), r, w, h);
  };
  const discs = (p, r, list) => list.forEach(([dx, dy, c, label]) => B.within(p, r, 1, () => B.within([dx, dy, 0], [0, 0, 0], 1, () => L.framedRecord(B, c, label))));
  B = zone('north'); panel([3.0, 2.55, z0], NORTH, 0.68, 0.72, PC[0]); panel([3.75, 1.75, z0], NORTH, 0.68, 0.72, PC[1]); frame([3.75, 2.55, z0], NORTH, 0.56, 0.70, 2); discs([3.0, 1.78, z0], NORTH, [[0, 0, '#d9c7a0', '#d8442f']]);
  B = zone('den'); for (const [x, y, w, h, c] of [[5.15, 2.2, 0.85, 1.5, 3], [10.35, 2.35, 0.9, 1.1, 1], [11.45, 2.35, 0.9, 1.1, 4]]) panel([x, y, z0], NORTH, w, h, PC[c]); for (const [z, c] of [[-3.9, 3], [-2.6, 1]]) panel([x1, 2.35, z], EAST, 1.05, 1.1, PC[c]); frame([x1, 2.1, -1.25], EAST, 0.6, 0.76, 1); frame([5.98, 2.42, z0], NORTH, 0.52, 0.65, 5);
  B = zone('garden'); frame([x1, 2.18, 3.62], EAST, 0.56, 0.70, 8); panel([x1, 2.3, 4.35], EAST, 0.62, 1.2, PC[2]); frame([x1, 2.2, -0.35], EAST, 0.56, 0.70, 6);
  B = zone('desk'); frame([x1, 2.2, 5.35], EAST, 0.56, 0.70, 16); panel([x1, 2.2, 6.4], EAST, 1.0, 1.4, PC[0]); discs([x1, 2.2, 7.75], EAST, [[-0.24, 0.24, '#d9c7a0', '#d8442f'], [0.24, 0.24, '#2f4a57', '#eda22a'], [-0.24, -0.24, '#8d4335', '#e0d4bb'], [0.24, -0.24, '#c99a4b', '#27817c']]); panel([x1, 2.2, 9.1], EAST, 1.0, 1.4, PC[1]); frame([5.42, 2.15, z1], SOUTH, 0.62, 0.78, 14);
  B = zone('stage'); frame([-2.15, 2.15, z1], SOUTH, 0.52, 0.65, 7); frame([2.72, 2.2, z1], SOUTH, 0.54, 0.68, 9); frame([3.40, 1.92, z1], SOUTH, 0.40, 0.50, 18); frame([3.98, 2.28, z1], SOUTH, 0.46, 0.58, 3);
  B = zone('study'); frame([x0, 2.32, 5.55], WEST, 0.48, 0.60, 17); frame([x0, 2.0, 6.22], WEST, 0.38, 0.48, 15); frame([x0, 2.2, 10.35], WEST, 0.5, 0.63, 12); frame([-4.62, 2.12, z1], SOUTH, 0.52, 0.65, 19); panel([-3.75, 2.2, z1], SOUTH, 0.85, 1.2, PC[1]);
  B = zone('west');
  for (const [x, z, n] of [[-3.6, -2.9, 'west'], [0.4, 1.7, 'north'], [8.6, 8.9, 'desk']]) { B = zone(n); B.add('knit', rbox(1.9, 0.07, 1.15, 0.025), { p: [x, 3.12, z], c: '#cdbb95' }); B.add('wood', rbox(1.96, 0.05, 1.21, 0.01), { p: [x, 3.16, z], c: W.dark }); for (const a of [-1, 1]) for (const b of [-1, 1]) B.add('matte', rod([x + a * 0.8, 3.18, z + b * 0.45], [x + a * 0.8, H - 0.02, z + b * 0.45], 0.004, 4), { c: '#1a1412' }); }

  // ---- the platform of the big desk, with a line of light under its lip ----
  B = zone('desk');
  { const { x, z, w, d, h } = DA, n = 18; for (let i = 0; i < n; i++) B.add('wood', plank(w, h - 0.004, d / n - 0.004), { p: [x, h / 2 + 0.001, z - d / 2 + (i + 0.5) * d / n], c: R.pick(['#b98a5e', '#c2936a', '#ad8058']), uv: [1, 1, R() * 3, R() * 3] });
    B.add('wood', rbox(w + 0.05, 0.030, 0.05, 0.010, 2), { p: [x, h - 0.013, z - d / 2 - 0.005], c: W.walnut }); for (const s of [-1, 1]) B.add('wood', rbox(0.05, 0.030, d, 0.010, 2), { p: [x + s * (w / 2 + 0.005), h - 0.013, z], c: W.walnut });
    B.add('glow', plank(w - 0.06, 0.010, 0.008), { p: [x, h - 0.036, z - d / 2 - 0.008], c: '#ff9a48', tint: () => 4 }); for (const s of [-1, 1]) B.add('glow', plank(0.008, 0.010, d - 0.06), { p: [x + s * (w / 2 + 0.008), h - 0.036, z], c: '#ff9a48', tint: () => 4 }); }

  // ---- rugs ----
  B = zone('west'); rugs.add(B, 0, -1.9, -0.25, 4.3, 3.05, 0.03, 'x', 1); rugs.add(B, 2, -3.10, 2.80, 2.7, 2.1, 0.42, 'x', 3);
  B = zone('north'); rugs.add(B, 1, 0.35, -2.75, 3.3, 1.75, -0.02, 'x', 2); rugs.add(B, 2, 1.9, 2.1, 2.9, 2.2, -0.35, 'x', 4);
  B = zone('den'); rugs.add(B, 4, 8.0, -2.85, 3.0, 1.8, 0.02, 'x', 7); rugs.add(B, 0, 11.0, -3.05, 2.5, 2.0, -0.35, 'x', 8);
  B = zone('garden'); rugs.add(B, 2, 10.6, 1.6, 2.3, 2.9, 0.03, 'x', 9); rugs.add(B, 3, 7.35, 2.35, 3.7, 2.7, 0.10, 'x', 5);
  B = zone('desk'); rugs.add(B, 3, 8.6, 9.05, 3.6, 1.45, 0, 'x', 10);
  B = zone('stage'); rugs.add(B, 1, 0.3, 8.9, 2.9, 1.7, 0.03, 'x', 6);
  B = zone('study'); rugs.add(B, 0, -3.95, 8.0, 2.3, 3.1, 0, 'x', 11);
  B = zone('bench'); rugs.add(B, 4, 2.4, 6.15, 2.8, 1.35, -0.02, 'x', 12);

  // ---- the places ----
  await pace('Building the walls');
  const k = { S, gy, group, frame, R, win, H, zone, dusk, meters, ticking, place(m, b, p) { m.position.set(...p); m.updateMatrix(); m.applyMatrix4(b.top); group.add(m); } };
  B = zone('west'); const first = buildLounge({ ...k, frame: (...a) => { B = zone('west'); frame(...a); } });
  const spots = [{ name: 'Lounge', x: first.x, y: first.y, z: first.z + 0.07, rot: 0 }], NAMES = { den: 'Amp den', garden: 'Garden', stage: 'Stage', study: 'Study', bench: 'Workbench' };
  const add = (name, x, z, rot, build, solid) => { B = zone(name); B.within([x, 0, z], [0, rot, 0], 1, () => build(B, k)); S.box(x, z, solid[0], solid[1], rot, 0, N.TOP); const p = { name: NAMES[name], x: x + 0.05 * Math.sin(rot), y: N.TOP, z: z + 0.05 * Math.cos(rot), rot }; spots.push(p); return p; };
  // things beside a spot, in its own directions
  const beside = (x, z, rot, list) => { const s = Math.sin(rot), c = Math.cos(rot); for (const [a, b, w, d, h, o] of list) { const X = x + a * c + b * s, Z = z - a * s + b * c; d === null ? S.post(X, Z, w, 0, h, o) : S.box(X, Z, w, d, rot, 0, h, o); } };
  await pace('Setting up the lounge');
  add('den', 8.0, -4.22, 0, N.ampDen, [2.0, 0.84]); beside(8.0, -4.22, 0, [[-1.52, -0.10, 0.84, 0.50, 1.95], [1.52, -0.10, 0.84, 0.50, 1.95]]);
  add('garden', 11.82, 1.6, -Math.PI / 2, N.garden, [1.92, 0.80]); beside(11.82, 1.6, -Math.PI / 2, [[-1.42, -0.14, 0.27, null, 1.2, { cam: false }], [1.42, -0.10, 0.25, null, 1.2, { cam: false }], [1.92, -0.24, 0.20, null, 0.8], [-1.94, -0.2, 0.18, null, 0.7]]);
  B.within([x1, 0, 1.6], EAST, 1, () => N.nightWindow(k, B, 2.5, 1.55, 2.075));
  add('stage', 0.3, 10.18, Math.PI, N.stage, [1.80, 0.76]); beside(0.3, 10.18, Math.PI, [[0, -0.66, 3.5, 0.16, 3], [1.62, 0.42, 0.22, null, 0.8], [-1.66, 0.30, 0.26, null, 1.2, { cam: false }], [-1.25, 0.02, 0.15, null, 0.35], [1.25, 0.02, 0.15, null, 0.35]]);
  add('study', -5.28, 8.0, Math.PI / 2, N.study, [1.96, 0.82]); beside(-5.28, 8.0, Math.PI / 2, [[0, -0.56, 2.5, 0.27, 2.5, { walk: false }]]); S.list.at(-1).y0 = 1.6;
  add('bench', 2.4, 5.12, 0, N.workbench, [1.96, 0.74]);
  B = zone('desk'); B.within([DA.x, DA.h, 9.96], SOUTH, 1, () => N.mainDesk(B)); S.box(DA.x, 9.92, 2.95, 0.98, 0, 0, 1.15); S.box(DA.x, 10.27, 2.4, 0.3, 0, 0, 1.5); for (const x of [-1, 1]) S.box(DA.x + x * 1.92, 10.38, 0.5, 0.5, 0, 0, 1.6);
  B.within([7.55, gy(7.55, 8.80), 8.80], [0, 2.5, 0], 1, () => N.deskChair(B)); S.post(7.55, 8.80, 0.30, 0, 1.1);

  await pace('Placing the gear corners');
  // ---- between the places ----
  // the couch behind the big desk
  B = zone('desk'); B.within([8.6, 0, 6.35], NORTH, 1, () => { P.sofa(B, '#48646a', '#527079'); P.pillow(B, 0.42, '#c4703a', { p: [-0.84, 0.72, 0.02], r: [-0.35, 0.35, 0.12] }); P.pillow(B, 0.40, '#d8a64f', { p: [0.82, 0.71, 0.03], r: [-0.35, -0.4, -0.15] }); }); S.box(8.6, 6.35, 2.36, 1.0, 0, 0, 0.85);
  B.within([10.18, 0, 6.25], NORTH, 1, () => { P.roundTable(B, 0.24, 0.50, W.walnut); B.within([0, 0.516, 0], NORTH, 1, () => P.tableLamp(B, { body: '#c8683a' })); }); S.post(10.18, 6.25, 0.26, 0, 0.9);
  B.within([12.2, 0, 10.7], NORTH, 1, () => P.bigPlant(B, 91, { h: 2.0, n: 12, size: 0.54, r: 0.24, potC: '#c9b48c' })); S.post(12.2, 10.7, 0.28, 0, 1.2, { cam: false });
  // the drum set in the corner of the den is a station: drums/station.js
  B = zone('den');
  B.within([5.15, 0, -4.4], [0, 0.35, 0], 1, () => P.guitarStand(B, 'round', '#c98a4a')); S.post(5.15, -4.4, 0.26, 0, 1.2, { cam: false });
  // open shelves part the places without closing them
  const part = (name, x, z, w, rot, seed) => { B = zone(name); B.within([x, 0, z], [0, rot, 0], 1, () => N.divider(B, w, seed)); S.box(x, z, w, 0.34, rot, 0, 2.2); };
  part('garden', 11.45, -1.55, 2.0, 0, 5); part('stage', 4.75, 9.95, 2.0, Math.PI / 2, 6); part('study', -2.95, 10.15, 1.6, Math.PI / 2, 7);
  // reading chair in the study
  B = zone('study'); B.within([-4.9, 0, 10.2], [0, 2.4, 0], 1, () => { P.armchair(B, '#7b4a3a'); P.pillow(B, 0.36, '#d8a64f', { p: [0.04, 0.66, 0], r: [-0.4, 0.1, 0.2] }, 'knit'); }); S.box(-4.9, 10.2, 0.84, 0.86, 2.4, 0, 0.95); B.within([-5.6, 0, 9.55], NORTH, 1, () => P.floorLamp(B, 1.6)); S.post(-5.6, 9.55, 0.14, 0, 1.9, { cam: false });
  B.within([4.35, 0, 11.0], NORTH, 1, () => P.bigPlant(B, 92, { h: 1.8, n: 12, size: 0.48, r: 0.22, potC: '#c8683a' })); S.post(4.35, 11.0, 0.26, 0, 1.2, { cam: false });
  // cases and a lamp in the middle
  B = zone('garden'); B.within([5.0, 0, 3.6], [0, Math.PI / 2, 0], 1, () => { P.flightCase(B, 0.95, 0.5, 0.45, '#27414c'); B.within([-0.12, 0.6, 0], [0, 0.12, 0], 1, () => P.flightCase(B, 0.6, 0.24, 0.36, '#6b3b28')); }); S.box(5.0, 3.6, 0.52, 1.0, 0, 0, 0.9);

  // ---- low walls and posts around the lounge, with two wide openings ----
  const part4 = (x, z) => (B = zone('walls' + (x < 4 ? 'w' : 'e') + (z < 2 ? 'n' : 's')));
  const lowWall = (x, z, len, rot, seed) => {
    part4(x, z);
    B.within([x, 0, z], [0, rot, 0], 1, () => {
      const q = rng(seed), n = Math.round(len / 0.16), w = len / n;
      for (const s of [-1, 1]) for (let i = 0; i < n; i++) B.add('wood', rbox(w - 0.006, 0.76, 0.02, 0.005), { p: [-len / 2 + (i + 0.5) * w, 0.47, s * 0.08], c: q.pick([W.walnut, '#99704e', '#ad805a']), uv: [1, 1, q() * 3, q() * 3] });
      B.add('wood', rbox(len, 0.1, 0.2, 0.006), { p: [0, 0.05, 0], c: W.dark }); B.add('wood', rbox(len + 0.02, 0.05, 0.3, 0.012), { p: [0, 0.875, 0], c: W.honey });
    });
    S.box(x, z, len, 0.3, rot, 0, 0.92);
  };
  const post = (x, z) => { part4(x, z); B.add('wood', rbox(0.18, H, 0.18, 0.014), { p: [x, H / 2, z], c: '#99704e', uv: [1, 1, x, z] }); S.box(x, z, 0.2, 0.2, 0, 0, H); };
  const E = 4.5, Nz = 4.5;
  lowWall(E, -2.8, 4.1, Math.PI / 2, 71); lowWall(E, 3.15, 2.5, Math.PI / 2, 72); lowWall(-3.9, Nz, 4.0, 0, 73); lowWall(2.4, Nz, 4.0, 0, 74);
  for (const [x, z] of [[E, -4.9], [E, -0.65], [E, 1.8], [E, Nz], [-1.85, Nz], [0.35, Nz], [-5.9, Nz], [8.4, 4.6]]) post(x, z);
  part4(E, -0.2); B.add('wood', rbox(0.2, 0.24, 9.6, 0.014), { p: [E, 3.36, -0.2], c: '#7d5236' }); B.add('wood', rbox(18.4, 0.24, 0.2, 0.014), { p: [cx, 3.36, Nz + 0.1], c: '#7d5236' });
  const onWall = (x, z, r, f) => part4(x, z).within([x, 0.9, z], [0, r, 0], 1, f);
  onWall(E, -3.6, 0, () => P.trailing(B, 31, { r: 0.1, strands: 6, len: 0.6, front: -1.5 })); onWall(E, -1.4, -1.5, () => P.snakePlant(B, 32, { h: 0.5, r: 0.1, potC: '#3e6b66' })); onWall(E, -2.5, -Math.PI / 2, () => P.books(B, 0.5, 33, 0.22));
  onWall(E, 2.6, 0, () => P.tableLamp(B, { body: '#c8683a', h: 0.2 })); onWall(E, 3.7, 0, () => P.trailing(B, 34, { r: 0.09, strands: 6, len: 0.55, front: -1.5, potC: '#5b7f86' }));
  onWall(-2.6, Nz, 0, () => P.trailing(B, 35, { r: 0.1, strands: 7, len: 0.6, front: Math.PI })); onWall(-4.0, Nz, Math.PI, () => P.books(B, 0.7, 36, 0.24)); onWall(0.85, Nz, 0, () => P.snakePlant(B, 37, { h: 0.46, r: 0.1, potC: '#c8683a' })); onWall(3.9, Nz, 0, () => P.trailing(B, 38, { r: 0.1, strands: 6, len: 0.5, front: Math.PI }));

  await pace('Hanging the lamps');
  for (const g of P.greens.splice(0)) S.leaf(...g);
  // ---- lamps ----
  const lamps = [], shades = [];
  const spot = (p, to, color, i, angle, pen, dist, shadow, decay = 1.7) => {
    const l = new T.SpotLight(color, i, dist, angle, pen, decay); l.position.set(...p); l.target.position.set(...to); group.add(l, l.target);
    if (shadow) { // shadows are only drawn again while something moves in this lamp's light
      l.castShadow = true; l.shadow.mapSize.set(shadow, shadow); l.shadow.camera.near = 0.12; l.shadow.camera.far = dist; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.018; l.shadow.radius = 5;
      shades.push({ l, x: to[0], z: to[2], reach: Math.min(5.4, p[1] * Math.tan(angle)) + 0.5 });
    }
    l.userData.kind = shadow ? 'lamp' : 'moon'; lamps.push(l); return l;
  };
  const point = (p, color, i, dist, kind = 'lamp') => { const l = new T.PointLight(color, i, dist, 1.8); l.userData.kind = kind; l.position.set(...p); group.add(l); lamps.push(l); return l; };
  // a hanging lamp and its light
  const hang = (name, x, y, z, r, c, light) => { B = zone(name); B.within([x, 0, z], NORTH, 1, () => P.pendant(B, y, H, r, c)); S.post(x, z, r, y - 0.05, y + 0.25, { walk: false }); if (light) { const [i, angle, size, dx = 0, dz = 0, color = '#ffd6a8'] = light; spot([x, y - 0.03, z], [x + dx, 0, z + dz], color, i, angle, 0.75, 9.5, size, 1.35); } };
  spot([-1.75, 2.52, -0.2], [-1.75, 0, -0.2], '#ffd2a0', 40, 1.2, 0.8, 11, 2048, 1.35);
  hang('west', -1.75, 2.55, -0.2, 0.3);
  hang('north', 0.4, 2.55, -3.75, 0.24, '#8d4335', [13, 1.12, 1024, 0, -0.2]);
  hang('den', 8.0, 2.50, -3.55, 0.26, '#7a2f45', [13.5, 1.10, 1024, 0, -0.15, '#ffc9a0']);
  hang('garden', 11.10, 2.50, 1.6, 0.26, '#c8983a', [12, 1.10, 1024, 0.2, 0, '#ffdcaa']);
  hang('garden', 7.35, 2.62, 2.35, 0.32, '#23413e', [30, 1.15, 1024]);
  hang('stage', 0.3, 2.62, 9.40, 0.24, '#2b2a2f', [13.5, 1.08, 1024, 0, 0.2, '#ffcf9c']);
  hang('study', -4.55, 2.50, 8.0, 0.26, '#3e6b66', [12.5, 1.10, 1024, -0.2, 0]);
  hang('bench', 2.4, 2.45, 5.75, 0.24, '#d99b3a', [12, 1.10, 1024, 0, -0.1]);
  hang('desk', 7.35, 2.45, 8.95, 0.20, '#8a5231'); hang('desk', 9.85, 2.45, 8.95, 0.20, '#8a5231'); spot([8.6, 2.75, 8.75], [8.6, 0, 9.2], '#ffd2a0', 27, 1.12, 0.8, 9.5, 1024, 1.35);
  spot([-9.4, 4.0, -0.6], [-3.0, 0, -0.4], '#7ea2ff', 95, 0.42, 1, 15, 0); // the moon
  spot([12.1, 3.0, 1.6], [9.1, 0, 1.75], '#7ea2ff', 26, 0.44, 1, 7, 0);
  point([-5.35, 1.62, 1.0], '#ffbb78', 15, 7); point([-5.45, 1.0, 2.2], '#ffbb78', 7, 5); point([-4.35, 1.62, -4.45], '#ffbf80', 2.6, 3); point([4.3, 1.3, 2.6], '#ffbb78', 9, 6.5);
  point([3.2, 1.9, -3.7], '#ffb878', 7, 5); point([0.4, 2.9, -4.35], '#ffc890', 5, 4, 'string');
  point([8.0, 2.35, -4.55], '#ff5f8e', 5, 4.5, 'neon'); point([10.9, 2.2, -2.2], '#ffb878', 12, 6, 'string'); point([11.88, 1.25, 2.41], '#ffbb78', 4, 4);
  point([10.18, 1.0, 6.25], '#ffbb78', 9, 6.5); point([0.3, 0.75, 9.55], '#ffb070', 4, 4);
  point([-5.45, 1.55, 9.5], '#ffbb78', 11, 6); point([-5.28, 1.25, 8.80], '#ffbb78', 4, 4); point([5.4, 2.3, 6.6], '#ffc890', 14, 7, 'string'); point([-1.4, 2.3, 6.6], '#ffc890', 14, 7, 'string');
  const air = new T.HemisphereLight('#ffe0bd', '#8a6a52', 0.95); group.add(air);
  const strings = (a, b, ...o) => P.stringLights(part4((a[0] + b[0]) / 2, (a[2] + b[2]) / 2), a, b, ...o);
  strings([E, 3.22, -4.85], [E, 3.22, -0.5], 0.2, 13); strings([E, 3.22, -0.4], [E, 3.22, 4.4], 0.2, 14); strings([4.4, 3.22, Nz], [0.3, 3.22, Nz], 0.2, 12); strings([-1.7, 3.22, Nz], [-5.8, 3.22, Nz], 0.2, 13);
  strings([4.6, 3.2, 4.5], [12.3, 3.2, 4.5], 0.26, 18, 6); strings([4.6, 3.3, -0.6], [12.3, 3.2, -0.9], 0.34, 18, 5); strings([4.4, 3.3, 7.4], [-5.8, 3.2, 6.4], 0.42, 20, 5);
  B = zone('stage'); P.stringLights(B, [-1.7, 2.92, 10.72], [2.3, 2.92, 10.72], 0.34, 15, 7);

  // ---- cables over the floor ----
  const cable = (pts, c, r = 0.0065) => { const q = new T.CatmullRomCurve3(pts.map(([x, z, y]) => V(x, y ?? 0, z)), false, 'centripetal').getSpacedPoints(pts.length * 9).map((v) => { v.y = Math.max(v.y, gy(v.x, v.z)) + r; return v; }); B.add('matte', tube(q, r, Math.round(q.length * 1.1), 5), { c }); };
  const coil = (x, z, r, n, c) => { const pts = []; for (let i = 0; i <= n * 14; i++) { const a = i / 14 * TAU, q = r * (1 + 0.07 * Math.sin(a * 0.37)); const X = x + Math.sin(a) * q + 0.012 * Math.sin(i), Z = z + Math.cos(a) * q; pts.push(V(X, gy(X, Z) + 0.008 + (i / 14) * 0.007, Z)); } B.add('matte', tube(pts, 0.0062, n * 22, 5), { c }); };
  B = zone('north');
  cable([[1.1, -4.3, 0.24], [1.45, -4.2, 0.05], [1.8, -3.9], [2.3, -3.72], [2.8, -3.95], [2.95, -4.3], [2.9, -4.75, 0.03]], '#1d1a1b');
  cable([[0.1, -4.55, 0.25], [-0.2, -4.7, 0.02], [-1.2, -4.45], [-1.9, -3.9], [-2.5, -3.2], [-2.3, -2.4], [-1.4, -2.05], [-0.4, -1.55], [0.6, -1.2], [1.5, -0.2], [2.0, 0.7], [2.32, 1.22]], '#23201f', 0.006);
  cable([[2.5, -4.2, 0.1], [2.3, -3.6], [1.9, -2.6], [2.3, -1.5], [3.1, -0.7], [3.3, 0.6], [3.2, 1.8], [2.85, 2.5]], '#c4622f', 0.0055);
  cable([[-2.75, -4.7, 0.03], [-2.6, -4.2], [-2.0, -4.35], [-1.0, -4.62], [-0.5, -4.6, 0.12]], '#c9a14a', 0.005);
  cable([[3.4, -4.75, 0.05], [3.75, -3.7], [3.6, -3.0], [3.4, -2.2], [3.5, -1.0], [4.2, -0.45], [4.85, -0.9], [5.05, -1.7], [5.7, -2.2], [6.8, -2.3], [7.0, -3.7, 0.02], [7.2, -4.75, 0.05]], '#1d1a1b');
  coil(-1.55, -3.95, 0.15, 5, '#c4622f'); coil(3.25, -0.05, 0.17, 6, '#23201f');
  B = zone('west'); cable([[-5.75, 0.95, 0.02], [-5.8, 1.6], [-5.85, 2.2, 0.02]], '#3a2a20', 0.004); coil(3.95, 3.95, 0.16, 5, '#3f6f6b');
  B = zone('den'); cable([[9.1, -4.5, 0.05], [9.75, -3.9], [9.85, -2.7], [9.3, -2.25], [7.6, -2.2], [5.9, -2.12], [5.1, -1.5]], '#c4622f', 0.006); coil(6.2, -3.4, 0.17, 6, '#c9a14a'); coil(9.95, -2.0, 0.15, 5, '#23201f');
  B = zone('desk'); cable([[7.1, 10.3, 0.1], [6.5, 9.9], [6.0, 9.2], [5.6, 8.0], [5.2, 6.8], [4.2, 6.3], [3.3, 5.9], [3.0, 5.3, 0.05]], '#1d1a1b'); coil(5.55, 9.0, 0.17, 6, '#c4622f');
  B = zone('stage'); cable([[-0.4, 10.4, 0.03], [-1.0, 10.0], [-1.7, 9.2], [-1.9, 8.0], [-2.6, 7.2], [-3.6, 6.6], [-4.7, 6.8], [-5.2, 7.3, 0.03]], '#23201f'); cable([[1.4, 10.3, 0.02], [2.4, 9.5], [3.2, 9.7], [4.1, 9.2], [5.0, 8.4], [5.9, 8.2], [6.4, 9.1], [6.6, 10.2]], '#c9a14a', 0.0055); coil(1.05, 9.75, 0.16, 5, '#3f6f6b');
  B = zone('north'); B.within([2.55, 0.0, -3.72], [0, 0.35, 0], 1, () => { B.add('satin', rbox(0.34, 0.045, 0.06, 0.01), { p: [0, 0.024, 0], c: '#e0d4bb' }); for (let i = 0; i < 4; i++) B.add('matte', cyl(0.018, 0.018, 0.02, 14), { p: [-0.11 + i * 0.065, 0.05, 0], c: i % 2 ? '#1c1a1a' : '#8d8a84' }); B.add('glow', rbox(0.018, 0.006, 0.014, 0.002), { p: [0.145, 0.048, 0], c: '#ff5a2c', tint: () => 4 }); });

  await pace('Rolling out the cables');
  for (const [name, b] of Object.entries(zones)) { await pace('Polishing the wood'); const out = b.build(M, group, { noCast: ['plaster', 'brick', 'floor'], lod: true }); for (const m of Object.values(out)) { m.name = name + ' ' + m.name; m.matrixAutoUpdate = false; } if (name === 'shell') for (const m of Object.values(out)) { m.castShadow = false; m.userData.shell = true; m.renderOrder = m.name === 'shell floor' ? 50 : 60; } }

  // ---- warm haze around the lamps and dust in the air ----
  const haze = new T.SpriteMaterial({ map: glowTex(2.2), color: '#ff9a48', transparent: true, opacity: 0.13, blending: T.AdditiveBlending, depthWrite: false });
  for (const [x, y, z, s] of [[-5.5, 1.66, 0.98, 1.7], [-5.58, 0.95, 2.2, 1.3], [4.5, 1.25, 2.6, 1.3], [-4.0, 1.5, -4.5, 0.9], [-5.55, 1.6, 9.55, 1.7], [10.18, 0.98, 6.25, 1.3], [12.02, 1.2, 2.41, 1.0], [-5.44, 1.22, 8.8, 0.9]]) { const m = new T.Sprite(haze); m.position.set(x, y, z); m.scale.setScalar(s); group.add(m); }
  { const m = new T.Mesh(new T.PlaneGeometry(4.6, 3.2), new T.MeshBasicMaterial({ map: glowTex(1.3), color: new T.Color('#ff8a3c').multiplyScalar(1.5), transparent: true, blending: T.AdditiveBlending, depthWrite: false })); m.position.set(DA.x, DA.h + 1.86, 9.96 + 0.925); m.rotation.y = Math.PI; group.add(m); }
  const pictures = wall.mesh(); pictures.renderOrder = 45; group.add(pictures);
  const dust = L.dust(BOUNDS, shades); group.add(dust);
  /** level: how loud the gear is right now, 0..1 */
  const update = (t, dt = 0, level = 0) => { L.pass(t); for (const m of meters) m.update(dt, level); for (const c of ticking) c.update(dt); };
  return { group, below, dais: DA, bounds: BOUNDS, materials: M, solids: S, rugs, groundY: (x, z) => (z < DOOR.z - 0.02 ? below.ground(x, z) : gy(x, z)), slopeY: (x, z) => (z < DOOR.z - 0.02 ? below.slope(x, z) : gy(x, z)), lamps, shades, air, haze, dust, city: dusk, update, spots, zones: Object.keys(zones) };
}
