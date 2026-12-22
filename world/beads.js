// The curtain of beads in the doorway to the basement: wooden tubes, seeds and glass on 25 strings. Whoever walks through pushes
// the strings aside, they slide off behind and swing out. One shape drawn many times; each string is four weights on a line,
// the card bends the beads along. Asleep when nobody is near and nothing swings. Beads close to the camera melt away (core/materials.js).
import * as T from '../lib/three.module.min.js';
import { patch } from '../core/materials.js';
import { rng, clamp } from '../core/util.js';

const S = 25, K = 4, PART = 0.515, WOOD = ['#8a5a36', '#a87444', '#6e4128', '#c08a52'], GLASS = ['#2f8f8a', '#d9892f', '#b8402f', '#7a4a9a'];
const G = 9.81, STEP = 1 / 90;
/** How far a string has to keep from the middle of a robot, at this height above its floor. */
const body = (y) => (y > 1.30 ? 0.25 : y > 0.85 ? 0.30 : 0.23);

export class Beads {
  /** x0, x1: the doorway; y: where the strings hang from; z; robots(): everybody who may walk through; ground(x, z) */
  constructor({ x0, x1, y, z, robots, ground }) {
    Object.assign(this, { robots, ground, z, y, x0, x1 }); this.at = Array.from({ length: S }, (_, i) => x0 + (i + 0.5) * (x1 - x0) / S); this.p = new Float32Array(S * K * 3); this.o = new Float32Array(S * K * 3); this.left = 0; this.awake = 0; /** how hard it was last pushed, 0..1 */ this.force = 0;
    this.node = { value: Array.from({ length: S * (K + 1) }, () => new T.Vector3()) }; for (let i = 0; i < S; i++) { this.node.value[i * (K + 1)].set(this.at[i], y, z); for (let k = 0; k < K; k++) { const j = (i * K + k) * 3; this.p[j] = this.o[j] = this.at[i]; this.p[j + 1] = this.o[j + 1] = y - (k + 1) * PART; this.p[j + 2] = this.o[j + 2] = z; } }
    this.show(); this.build();
  }
  build() {
    const R = rng(12), A = [], C = [], F = [], col = new T.Color(), long = K * PART;
    for (let i = 0; i < S; i++) { // a pattern of two waves that cross, in glass; everything else is wood
      let d = 0.012, n = 0; const u = i / (S - 1), short = 0.10 * Math.abs(Math.sin(u * Math.PI * 3));
      while (d < long - 0.03 - short) {
        const t = d / long, a = 0.36 + 0.13 * Math.sin(u * Math.PI * 2), b = 0.36 - 0.13 * Math.sin(u * Math.PI * 2), c = 0.74 + 0.07 * Math.cos(u * Math.PI * 4), near = Math.min(Math.abs(t - a), Math.abs(t - b), Math.abs(t - c)), glass = near < 0.020, half = glass ? 0.013 : n % 5 === 2 ? 0.036 : n % 2 ? 0.0085 : 0.019, r = glass ? 0.0135 : n % 5 === 2 ? 0.0078 : n % 2 ? 0.0095 : 0.0115;
        A.push(i, d + half, r, half); col.set(glass ? GLASS[near === Math.abs(t - c) ? 1 : near === Math.abs(t - a) ? 0 : 2] : n % 5 === 2 ? WOOD[2] : WOOD[n % 2 ? 3 : Math.floor(R() * 2)]).multiplyScalar(R.range(0.85, 1.1)); C.push(col.r, col.g, col.b); F.push(glass ? 0.12 : 0.55, glass ? 0.35 : 0); d += half * 2 + 0.0015; n++;
      }
      A.push(i, long - short - 0.014, 0.017, 0.021); col.set(GLASS[i % 2 ? 1 : 0]); C.push(col.r, col.g, col.b); F.push(0.12, 0.35); // a drop at the end
    }
    const make = (w, h) => { const s = new T.SphereGeometry(1, w, h), g = new T.InstancedBufferGeometry(); g.index = s.index; for (const n of ['position', 'normal', 'uv']) g.setAttribute(n, s.attributes[n]); g.setAttribute('iA', this.iA ??= new T.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iC', this.iC ??= new T.InstancedBufferAttribute(new Float32Array(C), 3)); g.setAttribute('iF', this.iF ??= new T.InstancedBufferAttribute(new Float32Array(F), 2)); g.instanceCount = A.length / 4; g.boundingSphere = new T.Sphere(new T.Vector3((this.x0 + this.x1) / 2, this.y - 1, this.z), 1.9); return g; };
    this.fine = make(8, 6); this.rough = make(5, 4);
    const m = patch(new T.MeshStandardMaterial({ roughness: 0.5 })), melt = m.ownCompile; m.onBeforeCompile = (s) => {
      melt(s); s.uniforms.node = this.node; s.vertexShader = `attribute vec4 iA; attribute vec3 iC; attribute vec2 iF; varying vec3 vC; varying vec2 vF; uniform vec3 node[ ${S * (K + 1)} ];\n` + s.vertexShader.replace('#include <begin_vertex>', `vC = iC; vF = iF; int on = int(iA.x + 0.5) * ${K + 1}; float d = iA.y / ${PART.toFixed(4)}; int k = min(int(d), ${K - 1}); float t = d - float(k);
        vec3 b = node[on + k], c = node[on + k + 1], a = k > 0 ? node[on + k - 1] : b + vec3(0.0, ${PART.toFixed(4)}, 0.0), e = k < ${K - 1} ? node[on + k + 2] : 2.0 * c - b;
        vec3 line = 0.5 * (2.0 * b + (c - a) * t + (2.0 * a - 5.0 * b + 4.0 * c - e) * t * t + (3.0 * b - a - 3.0 * c + e) * t * t * t), down = normalize(c - b + (b - a) * 0.3 * (1.0 - t));
        vec3 transformed = line + vec3(position.x * iA.z, 0.0, position.z * iA.z) - down * position.y * iA.w;`);
      s.fragmentShader = 'varying vec3 vC; varying vec2 vF;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= vC;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vF.x;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vC * vF.y * 0.5;'); // glass holds a little of the light
    }; m.customProgramCacheKey = () => 'beads';
    this.mesh = new T.Mesh(this.fine, m); this.mesh.name = 'curtain of beads'; this.mesh.receiveShadow = true; this.mesh.frustumCulled = true;
  }
  show() { const v = this.node.value, p = this.p; for (let i = 0; i < S; i++) for (let k = 0; k < K; k++) { const j = (i * K + k) * 3; v[i * (K + 1) + k + 1].set(p[j], p[j + 1], p[j + 2]); } }
  update(dt, camera) {
    const mid = (this.x0 + this.x1) / 2, far = Math.hypot(camera.position.x - mid, camera.position.z - this.z); this.mesh.geometry = far < 4.5 ? this.fine : this.rough; // far: how fine
    const who = this.who ??= []; who.length = 0; for (const r of this.robots()) if (r.object.visible !== false && Math.abs(r.z - this.z) < 0.9 && Math.abs(r.x - mid) < 1.2) who.push(r); if (who.length) this.awake = 5; if (this.awake <= 0) return; this.awake -= dt; this.left = Math.min(this.left + dt, 0.05);
    let push = 0; while (this.left >= STEP) { this.left -= STEP; push = Math.max(push, this.step(who)); } this.force = push; this.show();
  }
  step(who) {
    const { p, o, at, y, z } = this, keep = Math.exp(-1.5 * STEP); let hard = 0;
    for (let i = 0; i < S; i++) {
      for (let k = 0; k < K; k++) {
        const j = (i * K + k) * 3; for (let q = 0; q < 3; q++) { const v = (p[j + q] - o[j + q]) * keep; o[j + q] = p[j + q]; p[j + q] += clamp(v, -0.05, 0.05) - (q === 1 ? G * STEP * STEP : 0); }
        for (const r of who) { const h = p[j + 1] - this.ground(r.x, r.z), dx = p[j] - r.x, dz = p[j + 2] - r.z, rad = h > 2 ? 0 : body(h), d = Math.hypot(dx, dz); if (d < rad) { const side = Math.sign(dx) || (i % 2 ? 1 : -1), l = Math.max(d, 1e-3), nx = (dx / l + side * 0.8), nz = dz / l, m = Math.hypot(nx, nz), g = Math.min(rad - d, 0.02); hard = Math.max(hard, g / 0.02); p[j] += nx / m * g; p[j + 2] += nz / m * g; } }
        p[j] = clamp(p[j], this.x0 + 0.015, this.x1 - 0.015); // not through the door frame
      }
      for (let n = 0; n < 5; n++) for (let k = 0; k < K; k++) { // the string does not stretch
        const j = (i * K + k) * 3, top = k === 0, ax = top ? at[i] : p[j - 3], ay = top ? y : p[j - 2], az = top ? z : p[j - 1], dx = p[j] - ax, dy = p[j + 1] - ay, dz = p[j + 2] - az, l = Math.hypot(dx, dy, dz) || 1, e = (l - PART) / l * (top ? 1 : 0.5); p[j] -= dx * e; p[j + 1] -= dy * e; p[j + 2] -= dz * e; if (!top) { p[j - 3] += dx * e; p[j - 2] += dy * e; p[j - 1] += dz * e; }
      }
    }
    return hard;
  }
}
