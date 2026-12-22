// The patch cables. Each one is a little rope of sixteen points that hangs, swings and lies on the wall; the graphics
// card turns the points into round cables. Near the mouse they get thin and see-through and move aside a little.
import * as T from '../lib/three.module.min.js';
import { clamp, damp, smooth } from '../core/util.js';
import { BOARDS } from './plan.js';

const N = 16, SEG = 44, ROUND = 7, FAR = 0.9;
const POINTS = `uniform highp sampler2D tRope; attribute vec4 aInk; attribute vec4 aWay; varying vec4 vInk; varying vec3 vAt; varying float vLong; varying float vKeep; uniform vec3 uEye; uniform vec3 uRay; uniform float uNear;
  vec3 knot(int i, int r) { return texelFetch(tRope, ivec2(clamp(i, 0, ${N - 1}), r), 0).xyz; }
  vec3 rope(float t, int r) { float f = clamp(t, 0.0, 1.0) * ${N - 1}.0; int i = min(int(f), ${N - 2}); f -= float(i); vec3 a = knot(i - 1, r), b = knot(i, r), c = knot(i + 1, r), d = knot(i + 2, r); if (i == 0) a = b * 2.0 - c; if (i == ${N - 2}) d = c * 2.0 - b; return 0.5 * (2.0 * b + (c - a) * f + (2.0 * a - 5.0 * b + 4.0 * c - d) * f * f + (3.0 * b - a - 3.0 * c + d) * f * f * f); }
  float nearRay(vec3 p) { return length(cross(p - uEye, uRay)); }`;
export class Cables {
  constructor(parent, max = 170) {
    this.max = max; this.list = []; this.by = new Map(); this.free = Array.from({ length: max }, (_, i) => max - 1 - i); this.data = new Float32Array(max * N * 4); this.tex = new T.DataTexture(this.data, N, max, T.RGBAFormat, T.FloatType); this.tex.needsUpdate = true; this.rest = 0; this.time = 0;
    const g = new T.InstancedBufferGeometry(), t = new T.CylinderGeometry(1, 1, 1, ROUND, SEG, true); g.index = t.index; g.setAttribute('position', t.attributes.position); g.setAttribute('normal', t.attributes.normal);
    this.ink = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage); this.way = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('aInk', this.ink); g.setAttribute('aWay', this.way); g.instanceCount = 0; this.geo = g;
    const u = this.u = { tRope: { value: this.tex }, uEye: { value: new T.Vector3(0, 1.5, 2) }, uRay: { value: new T.Vector3(0, 0, -1) }, uNear: { value: 0 }, uTime: { value: 0 }, uThin: { value: 0 } };
    // aInk: colour, how much runs through; aWay: row in the rope list, 1 = stays solid near the mouse, thickness, 1 = faded because others matter now
    const m = this.mat = new T.MeshStandardMaterial({ roughness: 0.42, transparent: true, depthWrite: true });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u); s.vertexShader = POINTS + '\n' + s.vertexShader
        .replace('#include <beginnormal_vertex>', `float along = position.y + 0.5; int row = int(aWay.x + 0.5); vec3 mid = rope(along, row), dir = normalize(rope(along + 0.012, row) - rope(along - 0.012, row)), side = normalize(cross(dir, abs(dir.z) > 0.85 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0))), up = cross(side, dir);
          vec3 objectNormal = normalize(side * normal.x + up * normal.z);`)
        .replace('#include <begin_vertex>', `float close = (1.0 - smoothstep(0.03, 0.17, nearRay(mid))) * uNear * (1.0 - aWay.y); vec3 transformed = mid + objectNormal * aWay.z * mix(1.0, 0.55, close); vInk = aInk; vAt = mid; vLong = along; vKeep = aWay.y - aWay.w * 2.0;`);
      s.fragmentShader = 'varying vec4 vInk; varying vec3 vAt; varying float vLong; varying float vKeep; uniform vec3 uEye; uniform vec3 uRay; uniform float uNear; uniform float uTime; uniform float uThin;\n' + s.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = vInk.rgb; float keep = clamp(vKeep, 0.0, 1.0), close2 = (1.0 - smoothstep(0.035, 0.16, length(cross(vAt - uEye, uRay)))) * uNear; diffuseColor.a = mix(mix(1.0, 0.13, max(close2, uThin * 0.86)), 1.0, keep); if (vKeep < -0.5) diffuseColor.a = min(diffuseColor.a, 0.24);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nfloat run = 0.55 + 0.45 * sin(vLong * 16.0 - uTime * 7.0); totalEmissiveRadiance += vInk.rgb * (0.09 + vInk.a * (0.22 + 0.75 * run));`);
    }; m.customProgramCacheKey = () => 'wall-cable';
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; parent.add(this.mesh);
    // soft shade on the panels under each cable
    const sh = new T.ShaderMaterial({ uniforms: { ...u, uBoards: { value: new T.Vector4(BOARDS.desk.y, BOARDS.desk.z, Math.tan(BOARDS.desk.lean), 0) } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: POINTS + `\nuniform vec4 uBoards; varying float vSide; varying float vFar; void main() { float along = position.y + 0.5; int row = int(aWay.x + 0.5); vec3 mid = rope(along, row), nxt = rope(along + 0.02, row), prv = rope(along - 0.02, row); float lift = max(mid.z, 0.0); vec2 d = normalize((nxt - prv).xy + 1e-5); vSide = normal.x; vFar = lift; vInk = aInk; vAt = mid; vLong = along; vKeep = aWay.w;
        vec2 p = mid.xy + vec2(0.10, -0.42) * lift + vec2(-d.y, d.x) * normal.x * (aWay.z * 1.3 + lift * 0.10); if (p.y < 1.0) vFar = 9.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0028, 1.0); }`,
      fragmentShader: `varying float vSide; varying float vFar; varying vec3 vAt; varying float vKeep; varying vec4 vInk; varying float vLong; uniform vec3 uEye; uniform vec3 uRay; uniform float uNear; uniform float uThin; void main() { float close = (1.0 - smoothstep(0.035, 0.16, length(cross(vAt - uEye, uRay)))) * uNear; float a = (1.0 - vSide * vSide) * 0.34 / (1.0 + vFar * 9.0) * (1.0 - max(close, uThin) * 0.9) * (1.0 - vKeep * 0.8) * step(vFar, 5.0); if (a < 0.004) discard; gl_FragColor = vec4(0.04, 0.015, 0.0, a); }` });
    this.shade = new T.Mesh(g, sh); this.shade.frustumCulled = false; this.shade.renderOrder = 5; parent.add(this.shade); this.c = new T.Color();
  }
  /** key: name of the cable. a, b: { p: [x, y, z], n: [x, y, z] } the socket and where it points to. */
  set(key, a, b, color) {
    let r = this.by.get(key); const fresh = !r; if (fresh) { if (!this.free.length) return null; r = { key, row: this.free.pop(), p: new Float32Array(N * 3), o: new Float32Array(N * 3), still: 0, level: 0, solid: 0, faded: 0, fat: 0.0072, layer: 0.026 + 0.0085 * ((this.count = (this.count || 0) + 1) % 7), slack: 0.10 + 0.13 * ((this.count * 0.618) % 1) }; this.by.set(key, r); this.list.push(r); }
    const moved = !r.a || r.a.p.some((v, i) => v !== a.p[i]) || r.b.p.some((v, i) => v !== b.p[i]); r.a = a; r.b = b; if (color !== r.color) { r.color = color; this.c.set(color); r.rgb = [this.c.r, this.c.g, this.c.b]; }
    if (moved) { r.still = 0; const d = Math.hypot(...a.p.map((v, i) => v - b.p[i])); r.long = d * 1.05 + r.slack + 0.05; } if (fresh) this.lay(r); return r;
  }
  drop(key) { const r = this.by.get(key); if (!r) return; this.by.delete(key); this.list.splice(this.list.indexOf(r), 1); this.free.push(r.row); }
  /** Take a cable over under another name, so that it goes on swinging. */
  rename(key, to) { const r = this.by.get(key); if (!r || this.by.has(to)) return; this.by.delete(key); r.key = to; this.by.set(to, r); r.still = 0; }
  lay(r) { const { a, b } = r, d = Math.hypot(...a.p.map((v, i) => v - b.p[i])), sag = Math.sqrt(Math.max(0, r.long * r.long - d * d)) * 0.52; for (let i = 0; i < N; i++) { const t = i / (N - 1), s = 4 * t * (1 - t); for (let k = 0; k < 3; k++) r.p[i * 3 + k] = a.p[k] + (b.p[k] - a.p[k]) * t + (k === 1 ? -sag * s : k === 2 ? 0.05 * Math.min(1, s * 2) : 0); } r.o.set(r.p); this.pin(r); }
  pin(r) { for (const [e, i, j] of [[r.a, 0, 1], [r.b, N - 1, N - 2]]) for (let k = 0; k < 3; k++) { r.p[i * 3 + k] = r.o[i * 3 + k] = e.p[k] + e.n[k] * 0.026; r.p[j * 3 + k] = r.o[j * 3 + k] = e.p[k] + e.n[k] * 0.066 + (k === 1 ? -0.012 : 0); } }
  /** One hundredth of a second. mouse: { eye, ray, k } */
  swing(r, h, mouse) {
    const { p, o } = r, air = 0.965, seg = (r.long - 0.10) / (N - 3), desk = BOARDS.desk, slope = Math.tan(desk.lean); let most = 0;
    for (let i = 2; i < N - 2; i++) { const j = i * 3; let ax = 0, ay = -7.5, az = -1.6; if (mouse.k > 0.01 && !r.solid) { // moves aside, away from what the mouse points at
        const ex = p[j] - mouse.eye.x, ey = p[j + 1] - mouse.eye.y, ez = p[j + 2] - mouse.eye.z, t = ex * mouse.ray.x + ey * mouse.ray.y + ez * mouse.ray.z, dx = ex - t * mouse.ray.x, dy = ey - t * mouse.ray.y, d = Math.hypot(dx, dy) + 1e-4; if (d < 0.11) { const f = (1 - d / 0.11) * 34 * mouse.k; ax += dx / d * f; ay += dy / d * f; } }
      for (let k = 0; k < 3; k++) { const v = (p[j + k] - o[j + k]) * air; o[j + k] = p[j + k]; p[j + k] += clamp(v, -0.05, 0.05) + (k === 0 ? ax : k === 1 ? ay : az) * h * h; } }
    for (let q = 0; q < 9; q++) {
      for (let i = 1; i < N - 2; i++) { const a = i * 3, b = a + 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z) + 1e-6, fa = i === 1 ? 0 : i + 1 === N - 2 ? 1 : 0.5, fb = i + 1 === N - 2 ? 0 : i === 1 ? 1 : 0.5, f = (d - seg) / d; p[a] += x * f * fa; p[a + 1] += y * f * fa; p[a + 2] += z * f * fa; p[b] -= x * f * fb; p[b + 1] -= y * f * fb; p[b + 2] -= z * f * fb; }
      if (q % 2 === 0) for (let i = 2; i < N - 2; i++) { const a = i * 3 - 3, b = i * 3, c = b + 3; for (let k = 0; k < 3; k++) { const m = (p[a + k] + p[c + k]) / 2 - p[b + k]; p[b + k] += m * 0.055; } } // a cable does not like sharp bends
    }
    for (let i = 2; i < N - 2; i++) { const j = i * 3, y = p[j + 1]; const wall = y > 1.0 ? r.layer : y > 0.885 ? 0.075 + r.layer * 0.4 : -9; if (p[j + 2] < wall) { p[j + 2] = wall; o[j] += (p[j] - o[j]) * 0.25; o[j + 1] += (p[j + 1] - o[j + 1]) * 0.25; } const z = p[j + 2]; if (z < desk.z + 0.26 && y <= 1.0) { const floor = desk.y - (z - desk.z) * slope + r.layer * 0.7; if (y < floor) { p[j + 1] = floor; o[j] = p[j]; o[j + 1] = floor; } }
      most = Math.max(most, Math.abs(p[j] - o[j]) + Math.abs(p[j + 1] - o[j + 1]) + Math.abs(p[j + 2] - o[j + 2])); }
    r.still = most < 0.00012 ? r.still + h : 0;
  }
  /** Once per picture. Every r may carry: level 0..1, solid (stays clear), faded (others matter now). */
  update(dt, mouse, thin = 0) {
    this.time += dt; const u = this.u; u.uTime.value = this.time; u.uEye.value.copy(mouse.eye); u.uRay.value.copy(mouse.ray); u.uNear.value = mouse.k; u.uThin.value = damp(u.uThin.value, thin, 9, dt); this.rest = Math.min(0.05, this.rest + dt); const h = 0.01, moved = this.last ? Math.hypot(mouse.ray.x - this.last.x, mouse.ray.y - this.last.y, mouse.ray.z - this.last.z) > 1e-5 : true; this.last = { x: mouse.ray.x, y: mouse.ray.y, z: mouse.ray.z }; let active = 0;
    const steps = Math.floor(this.rest / h); this.rest -= steps * h; for (const r of this.list) { this.pin(r); if (moved && mouse.k > 0.01) r.still = Math.min(r.still, 0.2); if (r.still < 0.4) { active++; for (let q = 0; q < steps; q++) this.swing(r, h, mouse); } }
    this.active = active; let i = 0; const K = this.ink.array, Y = this.way.array;
    for (const r of [...this.list].sort((a, b) => a.solid - b.solid || a.layer - b.layer)) { for (let k = 0; k < N; k++) { const j = (r.row * N + k) * 4; this.data[j] = r.p[k * 3]; this.data[j + 1] = r.p[k * 3 + 1]; this.data[j + 2] = r.p[k * 3 + 2]; } r.shown = damp(r.shown ?? 0, r.level, r.level > (r.shown ?? 0) ? 40 : 9, dt); r.dim = damp(r.dim ?? 0, r.faded, 12, dt); r.firm = damp(r.firm ?? 0, r.solid, 14, dt); K.set(r.rgb, i * 4); K[i * 4 + 3] = r.shown; Y[i * 4] = r.row; Y[i * 4 + 1] = r.firm; Y[i * 4 + 2] = r.fat; Y[i * 4 + 3] = r.dim; i++; }
    this.geo.instanceCount = i; this.tex.needsUpdate = this.ink.needsUpdate = this.way.needsUpdate = true;
  }
  /** For checks: does anything hang where it should not? */
  worst() { let far = 0, deep = 9; for (const r of this.list) for (let i = 0; i < N * 3; i += 3) { if (!Number.isFinite(r.p[i] + r.p[i + 1] + r.p[i + 2])) return { bad: r.key }; far = Math.max(far, r.p[i + 2]); deep = Math.min(deep, r.p[i + 1] > 1 ? r.p[i + 2] : 9); } return { far, deep, active: this.active }; }
}
export { N as KNOTS, FAR, smooth };
