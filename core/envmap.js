// A tiny made-up lamp-lit room, only used for what shiny things reflect.
import * as T from '../lib/three.module.min.js';
// colour, strength, middle, size
const BOXES = [
  ['#5a3f2c', 0.55, [0, 0, 0], [12, 5, 12], true], ['#6b3d22', 0.5, [0, -2.4, 0], [12, 0.1, 12]],
  ['#ffbf7a', 16, [1, 2.1, -1], [1.2, 0.1, 1.2]], ['#ffb066', 9, [-4, 0.6, 3], [0.7, 0.8, 0.7]], ['#ffb066', 8, [4.5, 0.4, 2], [0.6, 0.9, 0.6]],
  ['#ffcf98', 6, [0, 1.6, 5.8], [5, 0.25, 0.1]], ['#6f98ff', 3.2, [-5.8, 0.6, -1], [0.1, 1.8, 2.8]], ['#ffb870', 5, [3, 2.2, -5], [2.6, 0.2, 0.1]],
];
export function makeEnv(renderer) {
  const s = new T.Scene(), box = new T.BoxGeometry(1, 1, 1);
  for (const [c, k, p, sc, inside] of BOXES) { const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: inside ? T.BackSide : T.FrontSide })); m.position.set(...p); m.scale.set(...sc); s.add(m); }
  const p = new T.PMREMGenerator(renderer), rt = p.fromScene(s, 0.03);
  p.dispose();
  return rt.texture;
}
/** The same room as six soft colours (light from +x -x +y -y +z -z), for the Low picture. */
export function envSix(out) {
  const N = 900, col = BOXES.map(([c, k]) => new T.Color(c).multiplyScalar(k)), d = [0, 0, 0];
  for (let f = 0; f < 6; f++) {
    const a = f >> 1, s = f & 1 ? -1 : 1; let r = 0, g = 0, b = 0;
    for (let i = 0; i < N; i++) { // evenly spread directions, more of them near the middle
      const q = Math.sqrt((i + 0.5) / N), t = i * 2.399963; d[a] = s * Math.sqrt(1 - q * q); d[(a + 1) % 3] = q * Math.cos(t); d[(a + 2) % 3] = q * Math.sin(t);
      let near = Infinity, hit = 0;
      BOXES.forEach(([, , p, z, inside], n) => { let t0 = -Infinity, t1 = Infinity; for (let k = 0; k < 3; k++) { let u = (p[k] - z[k] / 2) / d[k], v = (p[k] + z[k] / 2) / d[k]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); } const h = inside ? t1 : t0; if (t0 <= t1 && h > 0 && h < near) { near = h; hit = n; } });
      r += col[hit].r; g += col[hit].g; b += col[hit].b;
    }
    out[f].set(r / N, g / N, b / N);
  }
}
