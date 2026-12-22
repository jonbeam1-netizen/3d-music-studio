// Glow in the dark stars, the plastic sticker kind: put on the ceiling by hand, a bit crooked, some of them forming things of ours,
// two half fallen off. By lamp light they are pale plastic; when the light goes down they slowly come out.
import * as T from '../lib/three.module.min.js';
import { rng, TAU, damp } from '../core/util.js';

const PALE = ['#cdd3a4', '#c3cc9b', '#d6d9b0', '#bcc793'];
export class Stars {
  /** top(x, z): height of the ceiling there, or null where nothing sticks (beams) */
  constructor(top) { this.top = top; this.P = []; this.N = []; this.C = []; this.I = []; this.R = rng(77); this.glow = { value: 0 }; this.charge = 0; }
  shape(pts, x, z, turn, c, fat, tilt = null) { // a flat thing with a low ridge in its middle, seen from below
    const y0 = this.top(x, z); if (y0 === null) return false; const q = new T.Matrix4().makeRotationFromEuler(new T.Euler(tilt ? tilt[0] : this.R.range(-0.04, 0.04), turn, tilt ? tilt[1] : this.R.range(-0.04, 0.04), 'XYZ')), n0 = this.P.length / 3, v = new T.Vector3(), col = new T.Color(c), k = this.R.range(0.62, 1);
    const put = (a, b, y, nx, ny, nz) => { v.set(a, y, b).applyMatrix4(q); this.P.push(x + v.x, y0 - (tilt ? tilt[2] : 0.002) + v.y, z + v.z); v.set(nx, ny, nz).normalize().applyMatrix4(q); this.N.push(v.x, v.y, v.z); this.C.push(col.r * k, col.g * k, col.b * k); };
    for (const [a, b] of pts) { const l = Math.hypot(a, b) || 1; put(a, b, 0, a / l * 0.45, -1, b / l * 0.45); } put(pts.mid?.[0] ?? 0, pts.mid?.[1] ?? 0, -fat, 0, -1, 0);
    for (let i = 0; i < pts.length; i++) this.I.push(n0 + pts.length, n0 + i, n0 + (i + 1) % pts.length, n0 + pts.length, n0 + (i + 1) % pts.length, n0 + i); return true; // from both sides
  }
  star(x, z, r, tilt) { const pts = [], a0 = 0; for (let i = 0; i < 10; i++) { const a = a0 + i / 10 * TAU, q = i % 2 ? r * 0.47 : r; pts.push([Math.sin(a) * q, Math.cos(a) * q]); } return this.shape(pts, x, z, this.R() * TAU, this.R.pick(PALE), r * 0.13, tilt); }
  moon(x, z, r, turn) { // a crescent, in pieces that are each easy to fill
    const at = (k) => { const a = -1.9 + k * 3.8, i = -1.25 + k * 2.5; return [[Math.cos(a) * r, Math.sin(a) * r], [r * 0.42 + Math.cos(i) * r * 0.72 - 0.0, Math.sin(i) * r * 0.80]]; }; const c = Math.cos(turn), s = Math.sin(turn);
    for (let i = 0; i < 9; i++) { const [a, b] = at(i / 9), [d, e] = at((i + 1) / 9), mid = [(a[0] + b[0] + d[0] + e[0]) / 4, (a[1] + b[1] + d[1] + e[1]) / 4], P = [a, d, e, b].map(([u, v]) => [u * c - v * s, u * s + v * c]); P.mid = [mid[0] * c - mid[1] * s, mid[0] * s + mid[1] * c]; const keep = this.R; this.R = Object.assign(() => 0.5, { range: (p, q) => (p + q) / 2, pick: (l) => l[0] }); this.shape(P, x, z, 0, PALE[2], 0.004); this.R = keep; }
  }
  /** pts: [x, z] in metres around (x, z); bigger ones at the corners */
  picture(x, z, turn, pts, r = 0.026) { const c = Math.cos(turn), s = Math.sin(turn); for (const [a, b, k = 1] of pts) this.star(x + a * c - b * s + this.R.range(-0.012, 0.012), z + a * s + b * c + this.R.range(-0.012, 0.012), r * k * this.R.range(0.9, 1.1)); }
  scatter(n, x0, x1, z0, z1, thick) { for (let i = 0, t = 0; i < n && t < n * 6; t++) { const x = this.R.range(x0, x1), z = this.R.range(z0, z1); if (this.R() > thick(x, z)) continue; if (this.star(x, z, this.R() < 0.13 ? this.R.range(0.05, 0.075) : this.R.range(0.015, 0.03))) i++; } }
  mesh() {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.C, 3)); g.setIndex(this.I);
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: '#7dff62', emissiveIntensity: 0 }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.g * vColor.g * 1.6;'); }; m.customProgramCacheKey = () => 'stars';
    this.material = m; const o = new T.Mesh(g, m); o.name = 'glow stars'; o.castShadow = o.receiveShadow = false; return o;
  }
  /** dark: 0 the lamps are on .. 1 they are out */
  update(dt, dark) { this.charge = damp(this.charge, dark, dark > this.charge ? 0.55 : 3, dt); this.material.emissiveIntensity = 0.015 + 1.5 * this.charge; }
}
