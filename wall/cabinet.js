// The body of the giant cable synth: walnut, brass, speaker cloth, five little lamps on top.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, lathe, plank, rbox, tube } from '../core/geo.js';
import { BOARDS, STATION, W, stationX } from './plan.js';

const WAL = '#8a5636', DARK = '#5f3a26', HONEY = '#b27a4c', BRASS = '#d9a856';
export const SIZE = { w: W + 0.20, back: -0.345, front: 0.56, top: 2.745 };
export function cabinet(materials) {
  const B = new Batch(), g = new T.Group(), D = BOARDS.desk, half = W / 2, wood = (w, h, d, p, c = WAL, r = 0.008, o = {}) => B.add('lacquer', rbox(w, h, d, r, 2), { p, c, uv: [1, 1, p[0] * 0.7, p[1]], ...o });
  // tall side cheeks with a curved front edge, and three thin posts that part the four places
  const cheek = new T.Shape(); cheek.moveTo(-0.34, 0); cheek.lineTo(0.50, 0); cheek.lineTo(0.50, 0.08); cheek.quadraticCurveTo(0.40, 0.12, 0.40, 0.30); cheek.lineTo(0.42, 0.62); cheek.quadraticCurveTo(0.44, 0.69, 0.585, 0.70); cheek.lineTo(0.585, 0.775); cheek.quadraticCurveTo(0.42, 0.86, 0.17, 0.915); cheek.quadraticCurveTo(0.075, 0.96, 0.070, 1.10); cheek.lineTo(0.070, 2.60); cheek.quadraticCurveTo(0.075, 2.68, 0.13, 2.72); cheek.lineTo(-0.34, 2.72); cheek.closePath();
  for (const s of [-1, 1]) { const e = new T.ExtrudeGeometry(cheek, { depth: 0.066, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 10 }); e.rotateY(-Math.PI / 2); e.translate(0.033, 0, 0); B.add('lacquer', e, { p: [s * (half + 0.052), 0, 0], c: WAL, uv: [1.2, 1.2, s * 0.3, 0.1] }); }
  wood(W + 0.10, 0.12, 0.40, [0, 2.592, -0.115], WAL, 0.012); wood(W + 0.22, 0.040, 0.50, [0, 2.722, -0.095], HONEY, 0.014); B.add('metal', rbox(W, 0.007, 0.006, 0.002), { p: [0, 2.655, 0.088], c: BRASS });
  // the back can be seen from the lounge: walnut frame, four doors of speaker cloth and wood, so it is a nice piece of furniture from there too
  B.add('matte', plank(W, 2.5, 0.02), { p: [0, 1.30, -0.300], c: '#2a1a13' }); for (const [y, h] of [[2.56, 0.20], [2.20, 0.10], [1.06, 0.10], [0.10, 0.20]]) wood(W + 0.02, h, 0.030, [0, y, -0.320], WAL, 0.006);
  for (let s = 0; s < 5; s++) wood(0.085, 2.5, 0.032, [(s - 2) * (STATION - 0.012), 1.32, -0.321], WAL, 0.006);
  for (let s = 0; s < 4; s++) { const x = stationX(s); B.add('grille', plank(STATION - 0.10, 1.04, 0.012), { p: [x, 1.63, -0.313], r: [0, Math.PI, 0], c: '#b98f5c', uv: [1, 1, s * 0.3, 0] }); for (let i = 0; i < 6; i++) wood(STATION - 0.10, 0.118, 0.014, [x, 0.262 + i * 0.140, -0.318], i % 2 ? HONEY : WAL, 0.004); } B.add('matte', plank(W + 0.02, 1.62, 0.03), { p: [0, 1.76, -0.022], c: '#17110f' });
  for (let s = 0; s < 3; s++) { const x = (s - 1) * STATION; B.add('lacquer', rbox(0.011, 1.50, 0.013, 0.003), { p: [x, 1.75, 0.004], c: HONEY }); }
  for (const y of [1.5, 2.0]) B.add('lacquer', rbox(W, 0.0095, 0.010, 0.003), { p: [0, y, 0.003], c: WAL });
  // the desk: slab under the slanted panels, rounded lip in front, legs with speaker cloth between them
  B.within([0, D.y, D.z], [D.lean, 0, 0], 1, () => { B.add('lacquer', rbox(W + 0.03, 0.050, D.d + 0.024, 0.008, 2), { p: [0, -0.028, 0], c: WAL, uv: [1, 1, 0.3, 0.8] }); B.add('lacquer', rbox(W + 0.04, 0.060, 0.045, 0.020, 3), { p: [0, -0.020, D.d / 2 + 0.022], c: HONEY, uv: [1, 1, 0.1, 0.4] }); for (let s = 0; s < 3; s++) B.add('lacquer', rbox(0.011, 0.012, D.d, 0.003), { p: [(s - 1) * STATION, 0.002, 0], c: HONEY }); });
  B.add('matte', plank(W, 0.13, 0.03), { p: [0, 0.944, 0.022], c: '#17110f' });
  wood(W + 0.02, 0.10, 0.50, [0, 0.05, 0.02], DARK, 0.010); wood(W + 0.02, 0.055, 0.42, [0, 0.655, 0.10], WAL, 0.008);
  for (let s = 0; s < 4; s++) { const x = stationX(s); B.add('grille', rbox(STATION - 0.124, 0.536, 0.03, 0.006), { p: [x, 0.360, 0.235], c: '#c9a673', uv: [1, 1, s * 0.31, 0] }); for (const a of [-1, 1]) wood(0.040, 0.53, 0.06, [x + a * (STATION / 2 - 0.045), 0.365, 0.245], WAL); B.add('metal', rbox(0.17, 0.030, 0.006, 0.002), { p: [x, 0.655, 0.314], c: BRASS }); }
  for (let s = 0; s < 3; s++) wood(0.05, 0.545, 0.05, [(s - 1) * STATION, 0.3625, 0.235], DARK); B.add('matte', plank(W, 0.56, 0.10), { p: [0, 0.37, 0.165], c: '#17110f' }); // dark behind the cloth: no lamp shines through a gap
  // five little lamps lean over the top and shine on the panels
  const L = []; for (let i = 0; i < 5; i++) { const x = (i - 2) * 1.06, h = [x, 2.86, 0.335]; B.add('metal', cyl(0.030, 0.034, 0.014, 18), { p: [x, 2.748, 0.02], c: BRASS }); B.add('metal', tube([[x, 2.75, 0.02], [x, 2.84, 0.03], [x, 2.905, 0.13], [x, 2.905, 0.25], [x, 2.885, 0.315]], 0.0075, 26, 8), { c: BRASS }); B.within(h, [0.42, 0, 0], 1, () => { B.add('metal', lathe([[0.012, 0.055], [0.020, 0.050], [0.036, 0.024], [0.062, -0.018], [0.066, -0.026], [0.060, -0.022], [0.034, 0.018], [0.014, 0.040]], 26), { c: '#c98f3f' }); B.add('bulb', new T.SphereGeometry(0.026, 14, 10), { p: [0, -0.012, 0], c: '#ffcf8a', tint: () => 5 }); }); L.push([x, 2.84, 0.32]); }
  B.build(materials, g); g.userData.lamps = L; return g;
}
