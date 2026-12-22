// The knob of the effects board: dark skirt, ridges for the fingers, pale cap, pointer line.
// It looks like the other knobs (gear/parts.js), but there are 83 of them side by side, so nothing is
// drawn that nobody can see: no undersides, no insides of the ridges, no top below the cap.
import * as T from '../lib/three.module.min.js';
import { TAU } from '../core/util.js';

export function boardKnob(r, h, ridges, { skirt = '#1b1719', ridge = '#100d0f', cap = '#ffffff', mark = '#17131a', side = '#ffffff', around = 16 } = {}) {
  const P = [], N = [], C = [], I = [], col = new T.Color(), k = r / 0.019;
  const v = (x, y, z, nx, ny, nz) => { const l = Math.hypot(nx, ny, nz); P.push(x, y, z); N.push(nx / l, ny / l, nz / l); C.push(col.r, col.g, col.b); return P.length / 3 - 1; };
  // the round body: rings of [radius, height, slope sideways, slope upwards], two and two make a band
  col.set(skirt); const bands = [[[r, 0, 1, 0.1], [r, h * 0.16, 1, 0.45]], [[r, h * 0.16, 0.55, 1], [r * 0.86, h * 0.26, 0.6, 0.8]], [[r * 0.86, h * 0.26, 1, 0.12], [r * 0.80, h * 0.92, 1, 0.3]], [[r * 0.80, h * 0.92, 0.8, 0.6], [r * 0.74, h, 0.3, 1]], [[r * 0.74, h, 0, 1], [r * 0.63, h, 0, 1]]];
  for (const [a, b] of bands) for (let i = 0; i <= around; i++) { const t = i / around * TAU, s = Math.sin(t), c = Math.cos(t), low = v(s * a[0], a[1], c * a[0], s * a[2], a[3], c * a[2]), up = v(s * b[0], b[1], c * b[0], s * b[2], b[3], c * b[2]); if (i) I.push(low - 2, low, up - 2, low, up, up - 2); }
  // the cap: its rim and its flat top
  col.set(cap); const rc = r * 0.64, hc = h + 0.0008; let first = P.length / 3;
  for (let i = 0; i <= around; i++) { const t = i / around * TAU, s = Math.sin(t), c = Math.cos(t), low = v(s * rc, h, c * rc, s, 0, c), up = v(s * rc, hc, c * rc, s, 0, c); if (i) I.push(low - 2, low, up - 2, low, up, up - 2); }
  first = P.length / 3; for (let i = 0; i < around; i++) { const t = i / around * TAU; v(Math.sin(t) * rc, hc, Math.cos(t) * rc, 0, 1, 0); if (i > 1) I.push(first, first + i - 1, first + i); }
  // a small block without its underside; turned by a, its middle at (x, y, z); inside: also without the side that points to the middle
  const block = (w, hh, d, x, y, z, a, inside) => {
    const s = Math.sin(a), c = Math.cos(a), at = (px, py, pz, nx, ny, nz) => v(x + px * c + pz * s, y + py, z - px * s + pz * c, nx * c + nz * s, ny, -nx * s + nz * c);
    const face = (q, n) => { const i = P.length / 3; for (const p of q) at(p[0] * w / 2, p[1] * hh / 2, p[2] * d / 2, ...n); I.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    face([[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [0, 1, 0]); face([[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [1, 0, 0]); face([[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [-1, 0, 0]);
    if (inside !== 1) face([[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [0, 0, 1]); if (inside !== -1) face([[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [0, 0, -1]);
  };
  col.set(ridge); for (let i = 0; i < ridges; i++) { const a = i / ridges * TAU; block(0.0022 * k, h * 0.62, 0.0022 * k, Math.sin(a) * r * 0.825, h * 0.58, Math.cos(a) * r * 0.825, a, -1); }
  col.set(mark); block(0.0034 * k, 0.0022, r * 0.98, 0, h + 0.0004, -r * 0.46, 0, 0);
  col.set(side); block(0.0034 * k, h * 0.5, 0.0024, 0, h * 0.62, -r * 0.83, 0, 1); block(0.0034 * k, 0.003, r * 0.2, 0, h * 0.2, -r * 0.90, 0, 1);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
