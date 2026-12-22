// The bean bags of the basement. A bag is a heap that somebody has already sat in: a hollow for the hips, a low front for the legs
// and a back that leans away. Its front looks to +z. Measures (metres from the middle of the bag, floor = 0): hips at z -0.06,
// 0.26 high, body leaning back 0.46 rad, feet 0.54 in front. tv/station.js and the places to sit rely on these.
import * as T from '../lib/three.module.min.js';
import { tube } from '../core/geo.js';
import { clamp, smooth, lerp, rng } from '../core/util.js';

export const SEAT = { hips: [0, 0.26, -0.06], lean: -0.46, feet: [0.13, 0.075, 0.54] };
const N = 64, PANELS = 8;
/** Height of the edge all around, a: 0 = front, pi = back. */
const rim = (a) => { const b = Math.cos(a); return 0.245 + 0.095 * smooth(0.75, 0.1, b) + 0.33 * smooth(0.05, -0.8, b); };
const wide = (a) => { const b = Math.cos(a), s = Math.abs(Math.sin(a)); return 0.44 + 0.045 * s + 0.085 * smooth(0.1, -0.9, b); };

export function beanBag(B, c, seed = 1, { shade = 0.86 } = {}) {
  const R = rng(seed), wave = Array.from({ length: 5 }, (_, i) => [i + 2, R() * 6.28, R.range(0.004, 0.012)]), P = [], rows = [];
  const add = (r, a, y) => P.push(Math.sin(a) * r, y, Math.cos(a) * r);
  const seam = (a) => Math.pow(Math.abs(Math.sin(a * PANELS / 2)), 0.35); // 0 on a seam .. 1 between two
  // from below outside over the edge into the hollow: [part of the way, kind]
  for (let i = 0; i <= 9; i++) rows.push([i / 9, 0]); for (let i = 1; i <= 12; i++) rows.push([i / 12, 1]);
  for (const [t, inside] of rows) for (let j = 0; j <= N; j++) {
    const a = j / N * Math.PI * 2, H = rim(a), W = wide(a) + wave.reduce((s, [k, p, m]) => s + m * Math.sin(k * a + p), 0), b = Math.cos(a), top = W * (0.76 + 0.02 * b), puff = seam(a);
    if (!inside) { // the side: resting broad on the floor, round belly, in to the edge
      const u = t * Math.PI * 0.86, r = lerp(W * 0.86, W, Math.sin(Math.min(u * 1.5, Math.PI / 2))) - (W - top) * smooth(0.45, 1, t) ** 1.35, y = H * (0.5 - 0.5 * Math.cos(Math.PI * Math.pow(t, 0.92)));
      add(r - 0.014 * (1 - puff) * Math.sin(t * Math.PI), a, y + 0.004 * Math.sin(a * 11 + t * 9) * t * (1 - t) * 4);
    } else { // over the edge, down into the hollow
      const r = top * (1 - t), x = Math.sin(a) * r, z = Math.cos(a) * r, d = Math.hypot(x / 0.30, (z + 0.05) / (z < -0.05 ? 0.27 : 0.40)), low = 0.205 + 0.02 * smooth(0, 0.4, z), k = smooth(0.42, 1.12, d) ** 1.1;
      const y = lerp(low, H, k) + 0.022 * Math.sin(Math.PI * clamp(t * 3.2, 0, 1)) - 0.010 * (1 - puff) * Math.sin(t * Math.PI) + 0.006 * Math.sin(a * 7 + seed) * Math.sin(t * Math.PI) * k;
      add(r, a, y);
    }
  }
  const w = N + 1, idx = []; for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < N; j++) { const q = i * w + j; idx.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal, uv = []; for (let i = 0; i < rows.length; i++) { const A = i * w, Z = A + N, v = [n.getX(A) + n.getX(Z), n.getY(A) + n.getY(Z), n.getZ(A) + n.getZ(Z)], l = Math.hypot(...v) || 1; for (const q of [A, Z]) n.setXYZ(q, v[0] / l, v[1] / l, v[2] / l); for (let j = 0; j < w; j++) uv.push(j / N * 8, i / rows.length * 3); }
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  const dark = '#' + new T.Color(c).multiplyScalar(shade).getHexString();
  for (const odd of [0, 1]) { const part = g.clone(), list = []; for (let k = 0; k < idx.length; k += 6) { const j = (k / 6) % N; if (Math.floor(j / (N / PANELS)) % 2 === odd) list.push(...idx.slice(k, k + 6)); } part.setIndex(list); B.add('fabric', part, { c: odd ? dark : c }); }
  // the loop to carry it by, behind the back
  B.add('fabric', tube([[-0.055, rim(Math.PI) - 0.015, -0.41], [-0.05, rim(Math.PI) + 0.055, -0.445], [0.05, rim(Math.PI) + 0.055, -0.445], [0.055, rim(Math.PI) - 0.015, -0.41]], 0.011, 18, 8), { c: dark });
}
