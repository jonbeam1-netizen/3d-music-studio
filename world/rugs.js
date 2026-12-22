// Rugs that really lie on the floor and on each other.
import * as T from '../lib/three.module.min.js';
import { rugTex } from '../core/textures.js';
import { rng, smooth, clamp } from '../core/util.js';

const THICK = 0.013;
export class Rugs {
  /** floor(x, z) = height of the bare floor */
  constructor(group, floor = () => 0, mats = null) {
    this.group = group; this.list = []; this.floor = floor;
    this.mats = mats || [0, 1, 2, 3, 4].map(rugTex).map((t) => new T.MeshStandardMaterial({ ...t, roughness: 1, normalScale: new T.Vector2(0.9, 0.9), vertexColors: true }));
  }
  inside(r, x, z) {
    const dx = x - r.x, dz = z - r.z, u = dx * r.c - dz * r.s, v = dx * r.s + dz * r.c;
    return Math.min(r.w / 2 - Math.abs(u), r.d / 2 - Math.abs(v));
  }
  height(x, z, upto = this.list.length) {
    let y = this.floor(x, z);
    for (let i = 0; i < upto; i++) y += THICK * smooth(-0.045, 0.02, this.inside(this.list[i], x, z));
    return y;
  }
  add(B, kind, x, z, w, d, rot, fringe = 'x', seed = 1) {
    const r = { x, z, w, d, c: Math.cos(rot), s: Math.sin(rot) }, index = this.list.length, R = rng(seed);
    const nx = Math.round(w * 8), nz = Math.round(d * 8), P = [], U = [], C = [], I = [];
    const put = (u, v, y, a, b, c) => { P.push(x + u * r.c + v * r.s, y + this.height(x + u * r.c + v * r.s, z - u * r.s + v * r.c, index), z - u * r.s + v * r.c); U.push(a, b); C.push(...c); return P.length / 3 - 1; };
    const ripple = (u, v) => 0.0025 * Math.sin(u * 3.1 + seed) * Math.sin(v * 2.7 + seed * 2) + 0.0025;
    for (let j = 0; j <= nz + 2; j++) for (let i = 0; i <= nx + 2; i++) {
      const edge = i === 0 || j === 0 || i === nx + 2 || j === nz + 2;
      const a = clamp((i - 1) / nx, 0, 1), b = clamp((j - 1) / nz, 0, 1), u = (a - 0.5) * w, v = (b - 0.5) * d, k = edge ? 0.45 : 1;
      put(u, v, edge ? 0.0008 : THICK + ripple(u, v), a, 1 - b, [k, k, k]);
    }
    const n = nx + 3;
    for (let j = 0; j < nz + 2; j++) for (let i = 0; i < n - 1; i++) { const q = j * n + i; I.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); }
    if (fringe && B) { // knotted ends
      const FP = [], FC = [], FI = [];
      const along = fringe === 'x' ? d : w, m = Math.round(along / 0.026), e = (fringe === 'x' ? w : d) / 2;
      for (const side of [-1, 1]) for (let i = 0; i < m; i++) {
        const t = ((i + 0.5) / m - 0.5) * along, l = R.range(0.05, 0.08), sk = R.range(-0.012, 0.012), hw = 0.005, k = R.range(0.75, 1.05), base = FP.length / 3;
        for (const [o, q, y] of [[e - 0.004, t - hw, THICK * 0.7], [e - 0.004, t + hw, THICK * 0.7], [e + l * 0.5, t + sk * 0.6 - hw * 0.8, 0.004], [e + l * 0.5, t + sk * 0.6 + hw * 0.8, 0.004], [e + l, t + sk - hw * 1.3, 0.003], [e + l, t + sk + hw * 1.3, 0.003]]) {
          const [u, v] = fringe === 'x' ? [side * o, q] : [q, side * o], X = x + u * r.c + v * r.s, Z = z - u * r.s + v * r.c;
          FP.push(X, y + this.height(X, Z, index), Z); FC.push(k, k * 0.93, k * 0.76);
        }
        for (const [a, b, c] of [[0, 1, 2], [1, 3, 2], [2, 3, 4], [3, 5, 4]]) (fringe === 'x') === (side > 0) ? FI.push(base + a, base + c, base + b) : FI.push(base + a, base + b, base + c);
      }
      const f = new T.BufferGeometry();
      f.setAttribute('position', new T.Float32BufferAttribute(FP, 3)); f.setAttribute('color', new T.Float32BufferAttribute(FC, 3)); f.setIndex(FI); f.computeVertexNormals();
      if (f.attributes.normal.getY(0) < 0) { for (let i = 0; i < FI.length; i += 3) [FI[i], FI[i + 1]] = [FI[i + 1], FI[i]]; f.setIndex(FI); f.computeVertexNormals(); }
      B.add('matte', f, { c: '#ddcba6' });
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    g.setIndex(I); g.computeVertexNormals();
    const m = new T.Mesh(g, this.mats[kind]); m.receiveShadow = true; m.name = 'rug'; m.renderOrder = 40;
    this.group.add(m); this.list.push(r);
    return this;
  }
}
