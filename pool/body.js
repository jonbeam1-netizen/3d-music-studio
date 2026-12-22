// What stands under the table and hangs over it. In Jon's game the table has no legs that anybody sees; these are made for this room,
// in the same dark wood and the same teal copper as his rails and pockets.
import * as T from '../lib/three.module.min.js';
import { Batch, rbox, cyl, lathe, rod } from '../core/geo.js';

export const TOP = 0.80; // the cloth over the floor
const GRAIN = [1 / 2.4, 1 / 0.3]; // his wood picture is 2.4 m long and 0.3 m high
const TEAL = '#ffffff';
/** Cabinet, legs, foot plates: into the materials `side` and `metal` of the table. y = 0 is the cloth. */
export function body(parent, looks) {
  const B = new Batch(), wood = (g, p, o = {}) => B.add('side', g, { p, uv: [...GRAIN, o.u || 0, o.v || 0], c: o.c || '#ffffff', ...o }), teal = (g, p, o = {}) => B.add('metal', g, { p, c: TEAL, uv: [4, 4, 0, 0], ...o });
  const X = 0.655, Z = 1.215; // the cabinet's faces, a hand's breadth inside the rails
  for (const s of [-1, 1]) {
    wood(rbox(0.036, 0.235, Z * 2 - 0.02, 0.006), [s * X, -0.158, 0], { u: s * 0.3, c: '#d8d0cc' }); wood(rbox(X * 2 - 0.02, 0.235, 0.036, 0.006), [0, -0.158, s * Z], { u: s * 0.7, c: '#d8d0cc' });
    // a raised strip below the rails and one along the bottom, with a thin teal line between them
    for (const [y, h, d] of [[-0.052, 0.022, 0.02], [-0.272, 0.034, 0.026]]) { wood(rbox(d, h, Z * 2 + 0.02, 0.007), [s * (X + 0.018), y, 0], { v: 0.3 }); wood(rbox(X * 2 + 0.056, h, d, 0.007), [0, y, s * (Z + 0.018)], { v: 0.6 }); }
    teal(rbox(0.006, 0.005, Z * 2 - 0.12, 0.002), [s * (X + 0.0185), -0.092, 0]); teal(rbox(X * 2 - 0.12, 0.005, 0.006, 0.002), [0, -0.092, s * (Z + 0.0185)]);
    teal(rbox(0.006, 0.005, Z * 2 - 0.12, 0.002), [s * (X + 0.0185), -0.232, 0]); teal(rbox(X * 2 - 0.12, 0.005, 0.006, 0.002), [0, -0.232, s * (Z + 0.0185)]);
  }
  wood(rbox(X * 2, 0.012, Z * 2, 0.002), [0, -0.284, 0], { c: '#806f68' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.within([sx * (X - 0.055), 0, sz * (Z - 0.06)], [0, 0, 0], 1, () => {
    // the stepped diamond of his cloth is the pattern: the legs step in twice towards the foot
    const step = (w, y0, y1, v) => wood(rbox(w, y0 - y1, w, 0.008, 1, 1), [0, (y0 + y1) / 2, 0], { uv: [1 / 0.6, 1 / 0.3, v, v * 0.7] });
    step(0.150, -0.02, -0.345, 0.1); step(0.126, -0.34, -0.40, 0.3); step(0.102, -0.395, -0.72, 0.5); step(0.128, -0.715, -0.752, 0.8);
    teal(rbox(0.134, 0.007, 0.134, 0.002), [0, -0.345, 0]); teal(rbox(0.110, 0.007, 0.110, 0.002), [0, -0.402, 0]); teal(rbox(0.136, 0.05, 0.136, 0.008), [0, -0.775, 0]);
    for (const r of [0, 1]) for (const s of [-1, 1]) { const q = [[0, 0.7071, 0], [1, 0, 0]][r]; teal(new T.OctahedronGeometry(1), r ? [0, -0.185, s * 0.0765] : [s * 0.0765, -0.185, 0], { s: r ? [0.018, 0.034, 0.005] : [0.005, 0.034, 0.018], c: '#ffffff' }); void q; }
  });
  B.build(looks, parent, { lod: false });
}
/** The low lamp over the table: a long dark bar with three teal bells, warm inside. y = 0 is the cloth, top: the ceiling. Uses the room's own materials. */
export function lamp(parent, materials, top = 1.9) {
  const B = new Batch(), Y = 0.98, r = 0.17, wood = '#2a211e', teal = '#4a98b6', brass = '#a98a52'; const bar = Y + 0.31;
  B.add('lacquer', rbox(0.05, 0.036, 1.34, 0.012), { p: [0, bar, 0], c: wood }); for (const s of [-1, 1]) { B.add('metal', cyl(0.028, 0.028, 0.014, 18), { p: [0, bar, s * 0.677], r: [Math.PI / 2, 0, 0], c: brass }); B.add('matte', rod([0, bar, s * 0.45], [0, top, s * 0.45], 0.004, 6), { c: '#1b1514' }); }
  for (const z of [-0.5, 0, 0.5]) B.within([0, Y, z], [0, 0, 0], 1, () => {
    B.add('satin', lathe([[r, 0], [r * 1.005, 0.008], [r * 0.95, 0.03], [r * 0.8, 0.078], [r * 0.56, 0.128], [r * 0.34, 0.165], [r * 0.24, 0.2], [r * 0.2, 0.225], [0.0, 0.23]], 32), { c: teal });
    B.add('shade', lathe([[r * 0.985, 0.001], [r * 0.93, 0.029], [r * 0.78, 0.076], [r * 0.54, 0.124], [r * 0.3, 0.158], [0, 0.17]], 32), { c: '#ff9a48', uv: [0.01, 0.01, 0, 0], tint: (x, y) => 1.1 + y * 11 });
    B.add('metal', cyl(0.012, 0.02, 0.085, 12), { p: [0, 0.265, 0], c: brass }); B.add('bulb', new T.SphereGeometry(0.032, 12, 10), { p: [0, 0.055, 0], c: '#ffdfae', tint: () => 9 });
  });
  const made = B.build(materials, parent, { lod: false, cast: false }); for (const m of Object.values(made)) m.receiveShadow = false; return { height: Y, meshes: Object.values(made) }; // so near its own light every shadow would be a pattern of dots
}
/** The light of that lamp, in the words of world/room.js spot(p, to, color, i, angle, pen, dist, shadow, decay); from the floor at the table's middle, along its length */
export const LIGHTS = [-0.5, 0.5].map((z) => [[0, TOP + 1.03, z], [0, 0, z * 1.15], '#ffdcb4', 5.2, 1.22, 0.9, 7, 1024, 1.3]);
