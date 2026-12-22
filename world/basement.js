// The basement: a big, low, dark and cozy room, reached by stairs through the door between the bookshelf and the first machine.
// It lies north of the studio and 2.88 m lower, not under it: so every x, z in the game belongs to exactly one floor, and walking,
// solids, friends and "what is near me" need to know nothing about floors. core/floors.js draws only the floor that is seen.
// Built after the first picture. Where the big things stand: PLACES here, with all measures in stations/PLACES.md.
import * as T from '../lib/three.module.min.js';
import { Batch, rbox, plank, rod } from '../core/geo.js';
import { rng, clamp, damp } from '../core/util.js';
import { light } from '../core/light.js';
import { Rugs } from './rugs.js';
import * as P from './props.js';
import { beanBag } from './beanbags.js';
import { furnish } from './hangout.js';
import { patch } from '../core/materials.js';

export const DOOR = { x0: -2.72, x1: -1.62, h: 2.15, z: -5, back: -5.3 };
export const STAIRS = { x0: -2.82, x1: -1.52, z: -5.35, deep: 0.29, high: 0.18, n: 16, end: -9.70 };
export const FLOOR = -STAIRS.high * STAIRS.n, TOP = FLOOR + 2.46;
export const DOWN = { x0: -9.5, x1: 5.3, z0: -19.9, z1: -5.9, y0: FLOOR, y1: TOP };
/** Free floor for big things: middle, and half its width and depth. */
export const PLACES = {
  drums: { x: -2.0, z: -18.0, w: 5.0, d: 3.4 }, pool: { x: 2.75, z: -12.4, w: 4.8, d: 6.1 }, bags: { x: -6.5, z: -11.7, w: 5.6, d: 5.0 }, tv: { x: -9.05, z: -11.7, w: 1.0, d: 0.56, turn: Math.PI / 2 },
  later: [{ x: 1.95, z: -7.6, w: 6.0, d: 3.0 }, { x: -6.3, z: -7.5, w: 5.6, d: 2.8 }, { x: -7.1, z: -17.6, w: 4.2, d: 4.0 }, { x: 3.2, z: -18.0, w: 3.6, d: 3.4 }],
};
/** The six bean bags: middle, which way they look (0 = to +z), colour. The first two belong to the old TV. */
export const BAGS = [[-7.30, -11.20, -Math.PI / 2, '#d0603c'], [-7.30, -12.20, -Math.PI / 2, '#3f8b93'], [-6.05, -13.55, -0.35, '#dba63f'], [-6.05, -9.85, Math.PI + 0.35, '#7d9b52'], [-4.45, -12.55, -1.25, '#8f62a8'], [-4.45, -10.85, -1.89, '#cf7f98']];
const { x0: SX0, x1: SX1 } = STAIRS, onStairs = (x, z) => z > STAIRS.end && x > SX0 - 0.09 && x < SX1 + 0.09;
const count = (z) => clamp((STAIRS.z - z) / STAIRS.deep, 0, STAIRS.n);

/** Everything that has to be known before the room stands: heights and solids. */
export class Below {
  constructor(solids) { this.solids = solids; /** what belongs downstairs goes in here, from the start; it is only drawn when the room stands */ this.group = new T.Group(); this.group.name = 'basement'; this.group.visible = false; /** lamps that others bring along: [[x, y, z], [x, y, z] it shines at, colour, strength, angle, soft edge, reach, shadow size, fall-off], all in the game's metres */ this.lights = []; this.rugs = null; this.open = false; this.bags = BAGS; /** the light here: 1 full .. nearly 0 */ this.bright = 1; this.want = 1; this.bagSolids = BAGS.map(([x, z]) => { solids.post(x, z, 0.38, FLOOR, FLOOR + 0.5, { cam: false }); return solids.list.at(-1); }); this.shut = { ...DOOR }; this.wall(); }
  /** Is this place downstairs, or on the stairs? */
  inside(x, z) { return z < DOOR.z - 0.02; }
  /** Height of the floor. Only for z beyond the door. */
  ground(x, z) { return onStairs(x, z) ? -STAIRS.high * (z > STAIRS.z ? 0 : Math.min(STAIRS.n, Math.floor(count(z)) + 1)) : this.rugs ? this.rugs.height(x, z) : FLOOR; }
  /** The same, but the stairs are a smooth ramp: for hips and camera. */
  slope(x, z) { return onStairs(x, z) ? -STAIRS.high * clamp((STAIRS.z - z) / STAIRS.deep + 0.5, 0, STAIRS.n) : this.ground(x, z); }
  /** Where a foot fits at x, z: { z: the middle of the step, n: which one, counted from the top, deep } or null away from the stairs. 0 and the last one are the floors above and below, right at the stairs. */
  tread(x, z) { const n = Math.floor((STAIRS.z - z) / STAIRS.deep) + 1; return n < 0 || n > STAIRS.n || x < SX0 || x > SX1 ? null : { n, z: STAIRS.z - (n - 0.5) * STAIRS.deep, deep: STAIRS.deep }; }
  /** 0 in the studio .. 1 in the basement, and what lies between on the stairs: for the sound */
  depth(x, z) { return this.inside(x, z) ? clamp(this.slope(x, z) / FLOOR, 0, 1) : 0; }
  /** The camera stays below this. */
  top(x, z) { if (z > -5.05) return 3.3; if (x > SX0 && x < SX1 && z > -9.45) return Math.min(2.2, 2.2 - (-6.4 - z) * 0.656); return TOP - 0.2; }
  /** level: 0 on, 1 low, 2 off but for the stars */
  dim(level) { this.want = [1, 0.36, 0.07][level] ?? 1; }
  /** The north wall of the studio, with the door in it. */
  wall() {
    const S = this.solids, z = DOOR.z - 0.15; S.box((DOOR.x0 - 12) / 2, z, DOOR.x0 + 12, 0.3, 0, 0, 3.7); S.box((DOOR.x1 + 18) / 2, z, 18 - DOOR.x1, 0.3, 0, 0, 3.7); S.box((DOOR.x0 + DOOR.x1) / 2, z, 1.2, 0.3, 0, DOOR.h, 3.7, { walk: false });
    S.box((DOOR.x0 + DOOR.x1) / 2, z - 0.1, 1.2, 0.3, 0, 0, DOOR.h); this.shut = S.list.at(-1); // until the room stands
  }
  unlock() {
    if (this.open) return; this.open = true; const S = this.solids, { x0, x1, z0, z1 } = DOWN, mid = (a, b) => (a + b) / 2, slab = (a, b, c, d, y0, y1, o = { walk: false }) => S.box(mid(a, b), mid(c, d), b - a, d - c, 0, y0, y1, o);
    S.list.splice(S.list.indexOf(this.shut), 1);
    for (const [a, b] of [[SX0 - 0.2, SX0], [SX1, SX1 + 0.2]]) { slab(a, b, -9.6, -5.3, TOP, 2.6, {}); slab(a, b, -9.62, -5.9, FLOOR, TOP - 0.9, { cam: false }); } // the walls of the shaft, and below them the sides of the stairs
    slab(x0, SX0, z1, -5.3, FLOOR, TOP, {}); slab(SX1, x1, z1, -5.3, FLOOR, TOP, {}); slab(x0 - 0.5, x1 + 0.5, z0 - 0.5, z0, FLOOR, TOP, {}); slab(x0 - 0.5, x0, z0, z1, FLOOR, TOP, {}); slab(x1, x1 + 0.5, z0, z1, FLOOR, TOP, {});
    const over = { walk: false, over: true }; slab(x0, SX0, z0, z1, TOP - 0.06, TOP + 0.3, over); slab(SX1, x1, z0, z1, TOP - 0.06, TOP + 0.3, over); slab(SX0, SX1, z0, -9.45, TOP - 0.06, 0.6, over); // over: from the stairs the camera looks through its edge like through a wall
    slab(SX0, SX1, -6.6, -5.0, 2.35, 2.7); for (let i = 0; i < 6; i++) { const a = -6.4 - i * 0.51; slab(SX0, SX1, a - 0.51, a, 2.35 - (i + 0.5) * 0.334, 2.8 - i * 0.334); }
    for (let i = 0; i < STAIRS.n - 1; i += 2) slab(SX0, SX1, STAIRS.z - (i + 2) * STAIRS.deep, STAIRS.z - i * STAIRS.deep, FLOOR, -(i + 1.5) * STAIRS.high); // the steps, for the camera
  }
}

const WOOD = { dark: '#3b2519', board: ['#6d4830', '#64422c', '#755036', '#5c3c28'], beam: '#7d5438', step: ['#a87a52', '#9c7049', '#b08259'] };
/** Builds the room into its own group. pace: lets the game breathe between the pieces. */
export async function buildBasement({ below, materials: upstairs, rugMaterials, pace = async () => {} }) {
  const own = (n, o = {}) => patch(new T.MeshBasicMaterial({ vertexColors: true, map: upstairs[n].map, side: upstairs[n].side })), M = { ...upstairs, shade: own('shade'), bulb: own('bulb'), strings: own('strings') }; // lamps that can be turned down on their own
  const group = below.group, { x0, x1, z0, z1 } = DOWN, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, wx = x1 - x0, wz = z1 - z0, R = rng(31), H = TOP - FLOOR, zones = {}, zone = (n) => (zones[n] ??= new Batch());
  const rugs = new Rugs(group, () => FLOOR, rugMaterials); below.rugs = rugs;
  let B = zone('shell'); const plane = (mat, w, h, p, r, c, uv) => { const g = new T.PlaneGeometry(w, h); B.add(mat, g, { p, r, c, uv: uv || [w, h, 0, 0] }); };
  // ---- floor, walls, ceiling with the hole of the stairs ----
  const UP = [-Math.PI / 2, 0, 0], DN = [Math.PI / 2, 0, 0], WALL = '#7d868c', SHAFT = '#98a597';
  plane('floor', wx, wz, [cx, FLOOR, cz], UP, '#c9b5a4');
  const lid = (a, b, c, d) => plane('wood', b - a, d - c, [(a + b) / 2, TOP, (c + d) / 2], DN, '#8a6248'); lid(x0, SX0, z0, z1); lid(SX1, x1, z0, z1); lid(SX0, SX1, z0, -9.45);
  plane('plaster', wx, H, [cx, FLOOR + H / 2, z0], [0, 0, 0], WALL); plane('brick', wz, H, [x0, FLOOR + H / 2, cz], [0, Math.PI / 2, 0], '#b7a493'); plane('plaster', wz, H, [x1, FLOOR + H / 2, cz], [0, -Math.PI / 2, 0], WALL);
  plane('plaster', SX0 - x0, H, [(x0 + SX0) / 2, FLOOR + H / 2, z1], [0, Math.PI, 0], WALL); plane('plaster', x1 - SX1, H, [(SX1 + x1) / 2, FLOOR + H / 2, z1], [0, Math.PI, 0], WALL);
  // ---- the shaft ----
  for (const [x, r] of [[SX0, Math.PI / 2], [SX1, -Math.PI / 2]]) { plane('plaster', 0.9, 3.35, [x, 0.675, -5.45], [0, r, 0], SHAFT); plane('plaster', 3.55, 2.77, [x, (TOP + 2.35) / 2, -7.675], [0, r, 0], SHAFT); }
  plane('wood', 1.3, 1.4, [-2.17, 2.35, -5.7], DN, '#6b4a34'); plane('wood', 1.3, Math.hypot(3.05, 2.0), [-2.17, 1.35, -7.925], [Math.PI / 2 - Math.atan2(2.0, 3.05), 0, 0], '#6b4a34'); plane('plaster', 1.3, 0.77, [-2.17, TOP + 0.385, -9.45], [0, 0, 0], SHAFT);
  plane('floor', 1.3, 0.35, [-2.17, 0, -5.175], UP, '#ffffff');
  await pace();
  // ---- steps: oak treads, dark risers, boards at the sides, a rail ----
  B = zone('stairs'); const at = (i) => STAIRS.z - i * STAIRS.deep, width = SX1 - SX0;
  for (let i = 0; i < STAIRS.n; i++) {
    const y = -i * STAIRS.high; if (i < STAIRS.n - 1) B.add('wood', rbox(width, 0.036, STAIRS.deep + 0.022, 0.007), { p: [-2.17, y - STAIRS.high - 0.018, at(i + 0.5) - 0.011], c: R.pick(WOOD.step), uv: [1, 1, R() * 3, R() * 3] });
    B.add('wood', plank(width, STAIRS.high - 0.034, 0.02), { p: [-2.17, y - STAIRS.high / 2 - 0.018, at(i) - 0.01], c: WOOD.dark });
    if (i > 1 && i < STAIRS.n - 1) for (const x of [SX0 - 0.03, SX1 + 0.03]) B.add('wood', plank(0.05, y - STAIRS.high - FLOOR, STAIRS.deep - 0.006), { p: [x, (y - STAIRS.high + FLOOR) / 2, at(i + 0.5)], c: R.pick(WOOD.board), uv: [1, 1, R() * 3, R() * 3] });
  }
  const ramp = (z) => -STAIRS.high * ((STAIRS.z - z) / STAIRS.deep + 0.5);
  for (const x of [SX0 - 0.03, SX1 + 0.03]) {
    B.add('wood', rod([x, ramp(-6.6) + 0.92, -6.6], [x, FLOOR + 0.92, -9.70], 0.030, 12), { c: '#a4693f' }); B.add('wood', rbox(0.10, 1.10, 0.10, 0.012), { p: [x, FLOOR + 0.55, -9.72], c: '#8a5a38' });
    for (let z = -6.9; z > -9.6; z -= 0.29) B.add('matte', rod([x, ramp(z) - 0.09, z], [x, ramp(z) + 0.90, z], 0.009, 8), { c: '#211a17' });
  }
  // ---- beams and posts ----
  B = zone('beams'); for (let z = z1 - 1.3; z > z0 + 0.5; z -= 1.75) for (const [a, b] of z > -9.6 ? [[x0, SX0 - 0.1], [SX1 + 0.1, x1]] : [[x0, x1]]) B.add('wood', plank(b - a, 0.17, 0.15), { p: [(a + b) / 2, TOP - 0.085, z], c: WOOD.beam, uv: [1, 1, z * 0.37, z * 0.21] });
  for (const [x, z] of [[-3.55, -14.2], [0.25, -9.15], [0.25, -15.75]]) { B.add('wood', rbox(0.17, H, 0.17, 0.014), { p: [x, FLOOR + H / 2, z], c: WOOD.beam, uv: [1, 1, x, z] }); below.solids.box(x, z, 0.19, 0.19, 0, FLOOR, TOP); }
  // ---- bean bags ----
  below.bagMeshes = BAGS.map(([x, z, turn, c], i) => { const b = new Batch(); beanBag(b, c, 5 + i); const m = Object.values(b.build(M, group))[0]; m.name = 'bean bag'; m.position.set(x, FLOOR + 0.008, z); m.rotation.y = turn; m.updateMatrix(); m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = true; return m; });
  await pace();
  // ---- lamps ----
  const lamps = [], shades = [];
  const spot = (x, y, z, dx, dz, color, i, angle, size) => { const l = new T.SpotLight(color, i, 8, angle, 0.8, 1.35); l.position.set(x, FLOOR + y, z); l.target.position.set(x + dx, FLOOR, z + dz); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.camera.near = 0.1; l.shadow.camera.far = 8; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.018; l.shadow.radius = 5; l.userData.kind = 'lamp'; l.visible = false; group.add(l, l.target); lamps.push(l); shades.push({ l, x: x + dx, z: z + dz, reach: Math.min(4.6, y * Math.tan(angle)) + 0.5 }); };
  const point = (x, y, z, color, i, far, kind = 'lamp') => { const l = new T.PointLight(color, i, far, 1.8); l.position.set(x, FLOOR + y, z); l.userData.kind = kind; l.visible = false; group.add(l); lamps.push(l); };
  const hang = (x, y, z, r, c, i, angle = 1.12, size = 1024, color = '#ffca94') => { B = zone('lamps'); B.within([x, FLOOR, z], [0, 0, 0], 1, () => P.pendant(B, y, H, r, c)); spot(x, y - 0.03, z, 0, 0, color, i, angle, size); };
  hang(-5.9, 1.86, -11.7, 0.28, '#7a2f45', 24); hang(-0.45, 1.98, -10.9, 0.20, '#8a5231', 20); hang(-2.0, 2.02, -16.6, 0.20, '#2b2a2f', 14);
  for (const x of [x0 + 0.42, x1 - 0.42]) for (const z of [-7.35, -17.9]) point(x, 1.72, z, '#ffb070', 13, 7); point(-2.17, 3.9, -8.6, '#ffc088', 7, 6); point(-2.17, 4.75, -6.0, '#ffc088', 5, 4.5);
  const { lava, stars } = await furnish({ zone, below, rugs, group, FLOOR, TOP, DOWN, point, pace }); await pace();
  for (const [p, to, color, i, angle, pen, dist, size, decay = 1.35] of below.lights) { const l = new T.SpotLight(color, i, dist, angle, pen, decay); l.position.set(...p); l.target.position.set(...to); if (size) { l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.camera.near = 0.1; l.shadow.camera.far = dist; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.018; l.shadow.radius = 5; shades.push({ l, x: to[0], z: to[2], reach: Math.min(4.6, (p[1] - FLOOR) * Math.tan(angle)) + 0.5 }); } l.userData.kind = 'lamp'; l.visible = false; group.add(l, l.target); lamps.push(l); }
  await pace();
  for (const [name, b] of Object.entries(zones)) { await pace(); const out = b.build(M, group, { noCast: ['plaster', 'brick', 'floor'], lod: true }); for (const m of Object.values(out)) { m.name = 'below ' + name + ' ' + m.name; m.matrixAutoUpdate = false; } if (name === 'shell') for (const m of Object.values(out)) { m.castShadow = false; m.userData.shell = true; m.renderOrder = 55; } await pace(); }
  group.updateMatrixWorld(true); return { group, lamps, shades, rugs, bounds: DOWN, shaft: { x0: SX0, x1: SX1, z0: -9.45, y: TOP }, box: { x0, x1, y0: FLOOR, y1: 2.4, z0, z1: DOOR.z - 0.05 }, 
    lava, stars, materials: M,
    /** The mood upstairs has changed: these lamps go along. */
    lit() { for (const l of lamps) if (!l.userData.of) l.userData.want = l.intensity; for (const n of ['shade', 'bulb', 'strings']) M[n].userData.want = upstairs[n].color.r; this.shown = -1; },
    update(time, dt) { below.bright = damp(below.bright, below.want, 2.2, dt); if (Math.abs(below.bright - below.want) < 0.002) below.bright = below.want; const k = below.bright; if (k !== this.shown) { this.shown = k; for (const l of lamps) if (!l.userData.of && l.userData.want !== undefined) l.intensity = l.userData.want * k; for (const n of ['shade', 'bulb', 'strings']) M[n].color.setScalar(M[n].userData.want * (n === 'strings' ? Math.min(1, k * 1.8) : k)); light.uniforms.keptDim.value = k; } lava.update(time); stars.update(dt, clamp((0.42 - k) / 0.35, 0, 1)); } };
}
