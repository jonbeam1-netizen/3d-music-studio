// What makes the basement a place to hang out: rugs, the low table, records, blankets, posters, warm lamps, strings of light,
// lava lamps and the stars on the ceiling. The room itself is world/basement.js, sitting down is stations/bags.js.
import * as T from '../lib/three.module.min.js';
import { rbox, cyl, lathe, rod, tube, plank } from '../core/geo.js';
import { rng, TAU } from '../core/util.js';
import * as P from './props.js';
import { Wall } from './art.js';
import { framedRecord } from './life.js';
import { LOWER } from './posters.js';
import { LavaLamps } from './lava.js';
import { Stars } from './stars.js';

const W = P.WOOD, BRASS = '#b98a4a', NORTH = [0, 0, 0], SOUTH = [0, Math.PI, 0], EAST = [0, -Math.PI / 2, 0], WEST = [0, Math.PI / 2, 0];
/** The dimmer: on the post to the right when one comes down, its side to the stairs. */
export const DIMMER = { x: 0.155, z: -9.15, y: 1.22 };

/** k: { zone(name) -> Batch, below, rugs, group, FLOOR, TOP, DOWN, point(x, y, z, colour, strength, reach), pace() } */
export async function furnish(k) {
  const { zone, below, rugs, group, FLOOR: F, TOP, DOWN: D } = k, S = below.solids, R = rng(8), solid = (x, z, w, d, turn, h, o) => S.box(x, z, w, d, turn, F, F + h, o); let B;
  // ---- rugs ----
  B = zone('bagrug'); rugs.add(B, 3, -5.95, -11.7, 4.7, 4.5, 0.02, 'x', 21); rugs.add(B, 0, -2.17, -11.55, 1.5, 2.5, 0.03, 'z', 22);
  B = zone('poolrug'); rugs.add(B, 2, 2.75, -12.4, 3.5, 4.7, 0, 'z', 23);
  await k.pace(); // ---- the low table: a slab of a tree on three feet ----
  B = zone('table'); const at = [-5.72, F + 0.012, -11.7];
  B.within(at, [0, 0.4, 0], 1, () => {
    const pts = []; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; pts.push(new T.Vector2(Math.cos(a) * (0.52 + 0.035 * Math.sin(a * 3 + 1) + 0.018 * Math.sin(a * 7)), Math.sin(a) * (0.40 + 0.03 * Math.sin(a * 2) + 0.012 * Math.sin(a * 9 + 2)))); }
    const g = new T.ExtrudeGeometry(new T.Shape(pts), { depth: 0.045, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.010, bevelSegments: 3, curveSegments: 1 }); B.add('lacquer', g, { p: [0, 0.335, 0], r: [-Math.PI / 2, 0, 0], c: '#a4693f', uv: [1.1, 1.1, 0.2, 0.3] });
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; B.add('wood', rod([Math.sin(a) * 0.22, 0.335, Math.cos(a) * 0.18], [Math.sin(a) * 0.36, 0, Math.cos(a) * 0.29], 0.024, 12, 0.017), { c: W.dark }); }
    P.mug(B, '#3f8b93', { p: [0.27, 0.388, 0.16], r: [0, 0.8, 0] }); P.mug(B, '#cf7f98', { p: [0.02, 0.388, 0.27], r: [0, 2.6, 0] });
    for (const [x, z, t, c, y] of [[-0.24, -0.12, 0.35, '#2f4a57', 0], [-0.21, -0.14, 0.62, '#c8683a', 0.005]]) B.add('satin', rbox(0.31, 0.005, 0.31, 0.001), { p: [x, 0.391 + y, z], r: [0, t, 0], c });
    B.add('satin', cyl(0.085, 0.085, 0.0012, 30), { p: [-0.21, 0.3995, -0.14], c: '#efe0c2' }); B.add('satin', cyl(0.045, 0.045, 0.0016, 24), { p: [-0.21, 0.4, -0.14], c: '#2a2230' });
  });
  S.post(at[0], at[2], 0.44, F, F + 0.42, { cam: false });
  await k.pace(); // ---- the low cupboard at the brick wall: records below, the player and two speakers on top ----
  B = zone('player'); const cw = 1.9, ch = 0.50, cd = 0.44, cx = D.x0 + 0.24, cz = -9.30;
  B.within([cx, F, cz], WEST, 1, () => {
    for (const y of [0.06, ch]) B.add('wood', rbox(cw, 0.028, cd, 0.005), { p: [0, y, 0], c: W.walnut }); for (let i = 0; i <= 4; i++) B.add('wood', rbox(0.026, ch - 0.06, cd - 0.02, 0.004), { p: [(i / 4 - 0.5) * (cw - 0.026), ch / 2 + 0.03, 0], c: W.walnut }); B.add('matte', plank(cw - 0.03, ch - 0.08, 0.01), { p: [0, ch / 2 + 0.03, -cd / 2 + 0.01], c: '#2b1d16' });
    for (const x of [-0.8, 0.8]) for (const z of [-0.14, 0.14]) B.add('wood', cyl(0.018, 0.013, 0.05, 10), { p: [x, 0.025, z], c: W.dark });
    for (let i = 0; i < 4; i++) B.within([(i / 4 - 0.5) * (cw - 0.026) + 0.02, 0.076, 0.02], [0, 0, 0], 1, () => P.records(B, i === 2 ? 0.26 : 0.42, 300 + i));
    B.within([0.10, ch + 0.014, 0], [0, 0, 0], 1, () => P.turntable(B)); for (const x of [-0.78, 0.78]) B.within([x, ch + 0.014, 0], [0, x > 0 ? -0.16 : 0.16, 0], 1, () => P.speaker(B, 0.23, 0.36, 0.25));
  }); solid(cx, cz, cd + 0.03, cw, 0, 0.9, { cam: false });
  // records leaning in a crate, and folded blankets on a second one
  B = zone('crates'); B.within([-3.62, F, -12.95], [0, -1.35, 0], 1, () => P.crate(B, 41)); solid(-3.62, -12.95, 0.42, 0.42, 0, 0.35, { cam: false });
  B.within([-3.72, F, -10.18], [0, -1.8, 0], 1, () => { P.crate(B, 42); [['#6d3b52', 0.05, 0.02], ['#d9b98a', 0.042, -0.05], ['#35524b', 0.05, 0.06]].reduce((y, [c, h, t]) => { B.add('knit', rbox(0.40, h, 0.33, h * 0.46, 3), { p: [0, y + h / 2, 0], r: [0, t, 0], c, uv: [0.5, 0.5, 0, 0] }); return y + h - 0.002; }, 0.335); }); solid(-3.72, -10.18, 0.42, 0.42, 0, 0.45, { cam: false });
  // a blanket thrown over the yellow bag, one half on the floor beside the green one
  B = zone('blankets'); const [yx, yz, yt] = below.bags[2]; B.within([yx, F, yz], [0, yt, 0], 1, () => P.throwCloth(B, [[0.30, 0.02], [0.33, -0.13], [0.46, -0.23], [0.62, -0.31], [0.695, -0.385], [0.665, -0.475], [0.50, -0.545], [0.30, -0.575], [0.12, -0.60]], 0.46, ['#b8c4bd', '#b8c4bd', '#b8c4bd', '#35524b', '#b8c4bd', '#b8c4bd', '#8d4335'], { p: [0.03, 0.018, 0] }));
  await k.pace(); // ---- lamps one can see for every light there is ----
  B = zone('lights'); const sconce = (x, z, r) => { B.within([x, F + 1.62, z], r, 1, () => {
    B.add('metal', cyl(0.05, 0.05, 0.018, 20), { p: [0, 0, 0.009], r: [Math.PI / 2, 0, 0], c: BRASS }); B.add('metal', tube([[0, 0, 0.01], [0, -0.03, 0.09], [0, 0.03, 0.13]], 0.008, 12, 8), { c: BRASS }); B.add('metal', cyl(0.022, 0.03, 0.03, 14), { p: [0, 0.04, 0.13], c: BRASS }); B.within([0, 0, 0.13], [0, 0, 0], 0.62, () => P.lampShade(B, 0.24, 0.10, 0.165, 0.24)); }); };
  sconce(D.x0, -7.35, WEST); sconce(D.x1, -7.35, EAST); sconce(D.x0, -17.9, WEST); sconce(D.x1, -17.9, EAST); for (const x of [-5.3, 1.35]) { sconce(x, D.z0, NORTH); k.point(x, 1.72, D.z0 + 0.42, '#ffb070', 11, 6.5); }
  B.within([-9.12, F, -13.55], [0, 0.5, 0], 1, () => P.floorLamp(B, 1.55)); S.post(-9.12, -13.55, 0.16, F, F + 1.7, { cam: false }); k.point(-9.0, 1.50, -13.5, '#ffb478', 15, 6.5);
  B.within([4.92, F, -16.0], [0, -0.4, 0], 1, () => P.floorLamp(B, 1.62)); S.post(4.92, -16.0, 0.16, F, F + 1.7, { cam: false }); k.point(4.8, 1.56, -15.9, '#ffc692', 15, 6.5);
  // strings of light under the beams, around the bags and along the far wall
  const y = TOP - 0.18; for (const [a, b, sag, n] of [[[-9.42, y, -8.95], [-6.6, y, -8.95], 0.13, 11], [[-6.6, y, -8.95], [-3.6, y, -8.95], 0.14, 12], [[-9.42, y, -14.2], [-6.5, y, -14.2], 0.14, 12], [[-6.5, y, -14.2], [-3.62, y, -14.2], 0.13, 11], [[-3.6, y, -8.95], [-3.62, y, -14.2], 0.16, 19]]) P.stringLights(B, a, b, sag, n, 5, 0.015);
  for (let i = 0; i < 4; i++) P.stringLights(B, [-6.4 + i * 2.2, TOP - 0.14, D.z0 + 0.05], [-4.2 + i * 2.2, TOP - 0.14, D.z0 + 0.05], 0.16, 9, 5, 0.015);
  k.point(-7.9, 2.02, -11.5, '#ffbf80', 4.5, 5); k.point(-4.3, 2.02, -12.2, '#ffbf80', 4.5, 5);
  await k.pace(); // ---- dark boards along the lower half of the plain walls ----
  B = zone('boards'); const board = (x, z, w, r, seed) => B.within([x, F, z], r, 1, () => { const q = rng(seed), n = Math.round(w / 0.155), s = w / n; for (let i = 0; i < n; i++) B.add('wood', plank(s - 0.006, 0.86, 0.018), { p: [(i + 0.5) * s - w / 2, 0.47, 0.009], c: q.pick(['#5f3f2b', '#573926', '#674630', '#523522']), uv: [1, 1, q() * 3, q() * 3] }); B.add('wood', rbox(w, 0.05, 0.036, 0.006), { p: [0, 0.915, 0.018], c: W.dark }); B.add('wood', rbox(w, 0.08, 0.026, 0.005), { p: [0, 0.04, 0.013], c: W.dark }); });
  board((D.x0 + D.x1) / 2, D.z0, D.x1 - D.x0, NORTH, 1); board(D.x1, (D.z0 + D.z1) / 2, D.z1 - D.z0, EAST, 2); board((D.x0 - 2.96) / 2, D.z1, -2.96 - D.x0, SOUTH, 3); board((D.x1 - 1.38) / 2, D.z1, D.x1 + 1.38, SOUTH, 4);
  // pipes, as in every basement: along the brick wall and down in the corner
  for (const [x, yy, r, c] of [[D.x0 + 0.09, TOP - 0.24, 0.034, '#b0673f'], [D.x0 + 0.075, TOP - 0.345, 0.021, '#a89d8c']]) { B.add('metal', rod([x, yy, D.z1], [x, yy, D.z0], r, 12), { c }); for (let z = D.z1 - 0.8; z > D.z0; z -= 2.3) B.add('metal', cyl(r * 1.28, r * 1.28, 0.05, 14), { p: [x, yy, z], r: [Math.PI / 2, 0, 0], c }); }
  await k.pace(); // ---- the dimmer ----
  B = zone('table'); B.within([DIMMER.x, F + DIMMER.y, DIMMER.z], [0, -Math.PI / 2, 0], 1, () => { B.add('metal', rbox(0.10, 0.15, 0.010, 0.004), { p: [0, 0, 0.004], c: BRASS }); for (const s of [-1, 1]) B.add('metal', cyl(0.005, 0.005, 0.004, 10), { p: [0, s * 0.062, 0.010], r: [Math.PI / 2, 0, 0], c: '#7a5a2c' }); for (let i = 0; i < 9; i++) { const a = -2.2 + i * 0.55; B.add('matte', rbox(0.003, 0.008, 0.001, 0.0003), { p: [Math.sin(a) * 0.041, Math.cos(a) * 0.041, 0.0095], r: [0, 0, -a], c: '#2b1d16' }); } });
  await k.pace(); // ---- posters, held with tape ----
  const wall = new Wall(false, LOWER, 5, 2), T4 = '#d9cfae'; B = zone('boards'); const poster = (i, p, r, w, tilt = 0) => { const h = w * 1.25; B.within(p, [0, r[1], 0], 1, () => B.within([0, 0, 0.004], [0, 0, tilt], 1, () => { B.add('matte', plank(w + 0.012, h + 0.012, 0.003), { p: [0, 0, 0], c: '#e9e1cd' }); for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) B.add('matte', plank(0.085, 0.026, 0.0012), { p: [a * (w / 2 - 0.008), b * (h / 2 - 0.008), 0.0045], r: [0, 0, a * b * -0.75 + R.range(-0.15, 0.15)], c: T4 }); }));
    const q = new T.Quaternion().setFromEuler(new T.Euler(0, r[1], 0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(0, 0, tilt))), e = new T.Euler().setFromQuaternion(q), out = new T.Vector3(0, 0, 0.0065).applyQuaternion(q); wall.hang(i, new T.Vector3(...p).add(out), [e.x, e.y, e.z], w, h); };
  poster(0, [-3.95, F + 1.58, D.z1], SOUTH, 0.58, 0.012); poster(2, [D.x0, F + 1.55, -14.75], WEST, 0.62, -0.02); poster(1, [D.x0, F + 1.50, -15.65], WEST, 0.56, 0.03); poster(3, [D.x1, F + 1.60, -13.4], EAST, 0.64, 0.015); poster(5, [D.x1, F + 1.56, -11.5], EAST, 0.56, -0.025); poster(4, [-0.72, F + 1.55, D.z1], SOUTH, 0.52, -0.015);
  // framed ones all the way down the stairs, and a painted board where the ceiling comes close
  const hung = (i, x, y, z, r, w, h) => { B.within([x, y, z], r, 1, () => { for (const s of [-1, 1]) { B.add('wood', rbox(w + 0.05, 0.03, 0.03, 0.005), { p: [0, s * (h / 2 + 0.01), 0.015], c: W.dark }); B.add('wood', rbox(0.03, h + 0.05, 0.03, 0.005), { p: [s * (w / 2 + 0.01), 0, 0.015], c: W.dark }); } }); wall.hang(i, new T.Vector3(x, y, z).add(new T.Vector3(0, 0, 0.012).applyEuler(new T.Euler(...r))), r, w, h); };
  hung(8, -2.82, 1.02, -6.15, WEST, 0.42, 0.525); hung(7, -2.82, 0.42, -7.15, WEST, 0.42, 0.525); hung(9, -1.52, 0.12, -7.85, EAST, 0.42, 0.525); hung(6, -2.17, TOP + 0.33, -9.45, NORTH, 0.98, 0.27);
  await k.pace(); // ---- what hangs on the plain walls: coiled cables on their pegs, headphones, records behind glass, a shelf ----
  const CABLE = ['#1d1a1a', '#c8553d', '#3f8b93', '#dba63f', '#2b2326', '#7d9b52', '#8f62a8'];
  B.within([-7.6, F + 1.62, D.z0], NORTH, 1, () => { B.add('wood', rbox(2.0, 0.10, 0.024, 0.005), { p: [0, 0, 0.012], c: W.walnut }); for (let i = 0; i < 7; i++) { const a = -0.87 + i * 0.29; B.add('wood', rod([a, 0, 0.02], [a, 0.02, 0.10], 0.011, 8), { c: W.oak }); const n = 3 + (i * 5) % 3, rr = 0.115 + 0.012 * (i % 3); for (let j = 0; j < n; j++) B.add('satin', new T.TorusGeometry(rr + (j % 2) * 0.007, 0.0052, 6, 30), { p: [a + R.range(-0.006, 0.006), 0.012 - rr * 1.08, 0.042 + j * 0.011], r: [R.range(-0.05, 0.05), R.range(-0.08, 0.08), 0], s: [0.86, 1.08, 1], c: CABLE[i] }); B.add('satin', rbox(0.024, 0.045, 0.05, 0.008), { p: [a, 0.012 - rr * 2.1, 0.06], c: '#e8dcc0' }); } });
  B.within([1.9, F + 1.60, D.z1], SOUTH, 1, () => { B.add('wood', rbox(1.5, 0.10, 0.024, 0.005), { p: [0, 0, 0.012], c: W.walnut }); for (let i = 0; i < 4; i++) { const a = -0.54 + i * 0.36, c = ['#2b2326', '#8d4335', '#35524b', '#2b2326'][i]; B.add('wood', rod([a, 0, 0.02], [a, 0.02, 0.11], 0.012, 8), { c: W.oak }); B.within([a, 0.026, 0.07], [0, R.range(-0.25, 0.25), 0], 1, () => { B.add('satin', new T.TorusGeometry(0.082, 0.008, 8, 24, Math.PI), { p: [0, -0.094, 0], c }); for (const s of [-1, 1]) { B.add('metal', rod([s * 0.082, -0.094, 0], [s * 0.080, -0.150, 0], 0.004, 8), { c: '#a8a29a' }); B.add('matte', cyl(0.040, 0.040, 0.030, 24), { p: [s * 0.068, -0.165, 0], r: [0, 0, Math.PI / 2], c }); B.add('fabric', cyl(0.036, 0.040, 0.016, 24), { p: [s * 0.046, -0.165, 0], r: [0, 0, s * Math.PI / 2], c: '#1d1a1a' }); } }); } });
  for (const [i, c, l] of [[0, '#d9c7a0', '#c8553d'], [1, '#5d7f74', '#dba63f'], [2, '#8d4335', '#e8dcc0']]) B.within([-8.3 + i * 0.62, F + 1.58, D.z1], SOUTH, 1, () => framedRecord(B, c, l));
  B.within([3.5, F + 1.42, D.z0], NORTH, 1, () => { B.add('wood', rbox(1.7, 0.03, 0.26, 0.005), { p: [0, 0, 0.13], c: W.walnut }); for (const x of [-0.7, 0, 0.7]) B.add('metal', tube([[x, -0.17, 0.008], [x, -0.03, 0.02], [x, -0.018, 0.21]], 0.007, 12, 6), { c: '#2b2326' }); B.within([-0.82, 0.015, 0.13], [0, 0, 0], 1, () => P.books(B, 0.5, 61, 0.22)); B.within([-0.02, 0.015, 0.13], [0, -0.1, 0], 1, () => P.amp(B, 0.34, 0.27, 0.17, { body: '#35524b' })); B.within([0.30, 0.015, 0.13], [0, 0, 0], 1, () => P.books(B, 0.24, 62, 0.20)); P.mug(B, '#dba63f', { p: [0.68, 0.015, 0.14], r: [0, 0.5, 0] }); });
  await k.pace(); // ---- every lamp has its cord and its socket ----
  const socket = (x, y0, z, r) => B.within([x, F + y0, z], r, 1, () => { B.add('satin', rbox(0.075, 0.115, 0.008, 0.003), { p: [0, 0, 0.004], c: '#d9cfae' }); B.add('matte', rbox(0.028, 0.030, 0.026, 0.006), { p: [0, 0.022, 0.018], c: '#2b1d16' }); }), cord = (pts, c = '#2b1d16') => B.add('matte', tube(pts, 0.0035, pts.length * 9, 5), { c }), fl = F + 0.004;
  socket(D.x0, 0.30, -13.15, WEST); cord([[-9.12, fl + 0.01, -13.55], [-9.02, fl, -13.35], [-9.2, fl, -13.12], [-9.44, fl, -13.2], [-9.462, F + 0.15, -13.15], [-9.47, F + 0.32, -13.15]]);
  socket(D.x1 - 0.02, 0.30, -15.6, EAST); cord([[4.92, fl + 0.01, -16.0], [4.78, fl, -15.8], [4.95, fl, -15.55], [5.2, fl, -15.66], [5.238, F + 0.15, -15.6], [5.24, F + 0.32, -15.6]]);
  socket(D.x1 - 0.02, 0.30, -8.62, EAST); cord([[4.97, F + 0.58, -8.90], [4.99, F + 0.585, -8.78], [5.01, F + 0.50, -8.755], [5.06, F + 0.12, -8.74], [5.14, fl, -8.70], [5.225, F + 0.06, -8.63], [5.24, F + 0.32, -8.62]]);
  socket(D.x0, 0.30, -12.55, WEST); cord([[-5.50, F + 0.405, -11.98], [-5.40, F + 0.40, -12.05], [-5.335, F + 0.385, -12.02], [-5.33, F + 0.20, -12.04], [-5.36, F + 0.018, -12.10], [-5.55, F + 0.004, -12.2]]); cord([[-8.2, F + 0.006, -12.72], [-8.6, fl, -12.80], [-9.0, fl, -12.62], [-9.40, fl, -12.60], [-9.462, F + 0.12, -12.55], [-9.47, F + 0.32, -12.55]]); // the middle of it lies under the rug
  socket(D.x0, 0.30, -8.20, WEST); cord([[-9.42, TOP - 0.18, -8.95], [-9.465, TOP - 0.30, -8.90], [-9.47, F + 1.2, -8.26], [-9.47, F + 0.34, -8.20]]); cord([[cx - 0.17, F + 0.52, -8.6], [cx - 0.18, F + 0.40, -8.33], [-9.462, F + 0.30, -8.24]]);
  socket(-6.42, 0.30, D.z0 + 0.02, NORTH); cord([[-6.4, TOP - 0.14, D.z0 + 0.05], [-6.405, F + 1.4, D.z0 + 0.022], [-6.42, F + 0.95, D.z0 + 0.046], [-6.42, F + 0.34, D.z0 + 0.05]]);
  const pictures = wall.mesh(); pictures.name = 'posters below'; group.add(pictures);
  await k.pace(); // ---- lava lamps ----
  const lava = new LavaLamps(group); B = zone('table'); lava.add(B, { at: [-5.52, F + 0.40, -11.92], h: 0.37, r: 0.056, kind: 'bulb', hot: '#ffb03a', deep: '#e8392a', water: '#5a1a4c', seed: 3, glow: [[[-5.52, F + 0.408, -11.92], 0.62, 0.34, [-Math.PI / 2, 0, 0]]] });
  B = zone('player'); lava.add(B, { at: [cx + 0.02, F + ch + 0.014, cz + 0.42], h: 0.46, r: 0.062, kind: 'pear', hot: '#ff7ac0', deep: '#8a3fd0', water: '#1e2a70', metal: '#a8a29a', seed: 9, glow: [[[D.x0 + 0.02, F + 0.86, cz + 0.42], 1.7, 0.30, WEST]] });
  B = zone('pooltable'); const lx = 4.95, lz = -8.98; B.within([lx, F, lz], [0, 0, 0], 1, () => { B.add('wood', cyl(0.19, 0.19, 0.028, 32), { p: [0, 0.56, 0], c: W.honey }); B.add('wood', rod([0, 0.55, 0], [0, 0.05, 0], 0.022, 12), { c: W.dark }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; B.add('wood', rod([0, 0.10, 0], [Math.sin(a) * 0.17, 0.012, Math.cos(a) * 0.17], 0.014, 8), { c: W.dark }); } }); S.post(lx, lz, 0.2, F, F + 1.1, { cam: false });
  lava.add(B, { at: [lx, F + 0.574, lz], h: 0.62, r: 0.078, kind: 'tall', hot: '#b8ff5a', deep: '#1fa88a', water: '#0f3a5c', seed: 5, glow: [[[D.x1 - 0.045, F + 0.98, lz], 2.0, 0.30, EAST]] });
  await k.pace(); // ---- stars ----
  const beams = []; for (let z = D.z1 - 1.3; z > D.z0 + 0.5; z -= 1.75) beams.push(z); const stars = new Stars((x, z) => (beams.some((b) => Math.abs(b - z) < 0.115) || (x > -3 && x < -1.35 && z > -9.6) || Math.abs(x) > 40 ? null : TOP));
  stars.moon(-7.55, -13.35, 0.17, 0.6);
  stars.picture(-7.7, -11.55, 0, [[-0.36, -0.34, 1.5], [-0.12, -0.38], [0.12, -0.38], [0.36, -0.34, 1.5], [0.42, -0.10], [0.40, 0.16], [0.30, 0.38, 1.5], [0, 0.42], [-0.30, 0.38, 1.5], [-0.40, 0.16], [-0.42, -0.10], [-0.15, -0.06, 1.9], [0.15, -0.06, 1.9], [-0.14, 0.19], [0, 0.22], [0.14, 0.19], [0, -0.52], [0, -0.66, 1.7]]); // a robot
  stars.picture(-5.0, -9.85, 0, Array.from({ length: 17 }, (_, i) => { const t = i / 16; return [-0.95 + t * 1.9, 0.34 * Math.sin(t * 9.4) * (0.5 + 0.5 * t), i === 0 || i === 16 ? 2.1 : 0.9]; }).concat([[1.05, 0.05], [1.05, -0.09], [-1.08, 0.0]])); // a cable with its two plugs
  stars.picture(-4.6, -13.3, 0.15, [[-0.30, 0.40, 1.9], [-0.18, 0.36, 1.2], [-0.20, 0.18], [-0.20, 0], [-0.20, -0.18], [-0.20, -0.36, 1.3], [0, -0.42], [0.20, -0.48, 1.3], [0.20, -0.30], [0.20, -0.12], [0.20, 0.06], [0.22, 0.24, 1.2], [0.10, 0.28, 1.9]]); // two notes on one beam
  stars.scatter(150, -9.3, -3.2, -14.9, -8.2, () => 0.9); stars.scatter(95, D.x0 + 0.2, D.x1 - 0.2, D.z0 + 0.3, D.z1 - 0.3, (x, z) => Math.max(0.12, 1 - Math.hypot(x + 6, z + 11.7) / 9));
  stars.star(-6.55, -10.25, 0.066, [0.95, 0.2, 0.045]); stars.star(-4.2, -11.35, 0.055, [0.3, -1.05, 0.04]); // coming loose
  const sky = stars.mesh(); group.add(sky);
  return { lava, stars };
}
