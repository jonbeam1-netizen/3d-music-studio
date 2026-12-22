// Lava lamps: a glass with warm wax that rises, melts together, parts and sinks again, slowly. One small shader on the glass alone:
// it walks a few steps into the glass and finds the wax there, so it is right from every side. No light of its own, only a soft
// glow on what is behind. Nothing is worked out while the lamp is not drawn.
import * as T from '../lib/three.module.min.js';
import { lathe, cyl } from '../core/geo.js';
import { glowTex } from '../core/textures.js';
import { rng, lerp, smooth, TAU } from '../core/util.js';

const N = 7, BRASS = '#b98a4a';
// [part of the height, part of the width]: three glasses of our own
const SHAPES = { bulb: [[0, 0.60], [0.10, 0.80], [0.26, 0.97], [0.40, 1.0], [0.58, 0.90], [0.78, 0.66], [0.92, 0.50], [1, 0.46]], tall: [[0, 0.70], [0.12, 0.90], [0.30, 1.0], [0.55, 0.95], [0.80, 0.78], [1, 0.60]], pear: [[0, 0.74], [0.14, 0.95], [0.30, 1.0], [0.46, 0.86], [0.62, 0.66], [0.80, 0.56], [1, 0.54]] };
const wideAt = (S, t) => { for (let i = 1; i < S.length; i++) if (t <= S[i][0]) return lerp(S[i - 1][1], S[i][1], (t - S[i - 1][0]) / (S[i][0] - S[i - 1][0])); return S.at(-1)[1]; };
const VERT = 'varying vec3 at, eye, out3; void main(){ at = position; out3 = normal; eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG = `varying vec3 at, eye, out3; uniform vec4 wax[ ${N} ]; uniform vec3 hot, deep, water; uniform float high, wide, bright;
float field(vec3 p, out vec3 n) { float s = 0.0; n = vec3(0.0); for (int i = 0; i < ${N}; i++) { vec3 d = p - wax[i].xyz; d.y *= 0.86; float q = wax[i].w * wax[i].w / max(dot(d, d), 1e-7), f = q * q; s += f; n += d * f / max(dot(d, d), 1e-7); } return s; }
void main() {
  vec3 dir = normalize(at - eye), n; float go = 2.0 * wide / float(STEPS), t = go * 0.35, was = 0.0; vec3 p = at; float hit = 0.0;
  for (int i = 0; i < STEPS; i++) { p = at + dir * t; if (length(p.xz) > wide * 1.02 || p.y < 0.0 || p.y > high) break; float f = field(p, n); if (f > 1.0) { t -= go * clamp((f - 1.0) / max(f - was, 1e-3), 0.0, 1.0); p = at + dir * t; field(p, n); hit = 1.0; break; } was = f; t += go; }
  float y = clamp(at.y / high, 0.0, 1.0), side = 1.0 - abs(dot(normalize(out3), dir)); // light comes from below
  vec3 c = water * (0.30 + 0.85 * pow(1.0 - y, 1.6) + 0.18 * pow(y, 3.0)) * (1.0 - 0.45 * side);
  if (hit > 0.5) { n = normalize(n); float up = clamp(p.y / high, 0.0, 1.0), lit = 0.42 + 0.58 * clamp(-n.y * 0.75 + 0.45, 0.0, 1.0); c = mix(hot, deep, smoothstep(0.05, 0.95, up)) * lit * (1.45 - 0.75 * up); c += hot * 0.22 * pow(1.0 - abs(dot(n, dir)), 2.0); c = mix(c, water * 0.6, 0.20 * clamp(t / (2.0 * wide), 0.0, 1.0)); }
  c += vec3(1.0, 0.92, 0.82) * (0.10 * pow(side, 4.0) + 0.10 * smoothstep(0.90, 0.97, dot(normalize(out3), normalize(vec3(0.55, 0.35, 0.75)))));
  gl_FragColor = vec4(c * bright, 1.0);
}`;

export class LavaLamps {
  constructor(group) { this.group = group; this.list = []; this.tex = null; }
  /** at: [x, y, z] of its foot; h: whole height; r: widest radius of the glass; hot, deep: the wax below and above; water: the liquid; glow: [[x, y, z], size, strength, turn] soft light on the wall or table there */
  add(B, { at, h, r, kind = 'bulb', hot, deep, water, metal = BRASS, seed = 1, glow = [] }) {
    const S = SHAPES[kind], foot = h * 0.27, cap = h * 0.13, high = h - foot - cap, w0 = r * S[0][1], w1 = r * S.at(-1)[1], R = rng(seed);
    B.within(at, [0, 0, 0], 1, () => {
      B.add('metal', lathe([[0, 0], [w0 * 1.28, 0], [w0 * 1.32, h * 0.012], [w0 * 0.86, foot * 0.46], [w0 * 0.80, foot * 0.56], [w0 * 1.05, foot * 0.97], [w0 * 1.02, foot], [0, foot]], 32), { c: metal });
      B.add('metal', lathe([[w1 * 1.04, 0], [w1 * 1.07, cap * 0.08], [w1 * 0.62, cap * 0.82], [w1 * 0.5, cap], [0, cap]], 28), { p: [0, foot + high, 0], c: metal });
    });
    const g = lathe(Array.from({ length: 25 }, (_, i) => [r * wideAt(S, i / 24), high * i / 24]), 36); g.computeVertexNormals();
    const m = new T.ShaderMaterial({ defines: { STEPS: 14 }, vertexShader: VERT, fragmentShader: FRAG, toneMapped: false, uniforms: { wax: { value: Array.from({ length: N }, () => new T.Vector4()) }, hot: { value: new T.Color(hot) }, deep: { value: new T.Color(deep) }, water: { value: new T.Color(water) }, high: { value: high }, wide: { value: r }, bright: { value: 1.6 } } });
    const mesh = new T.Mesh(g, m); mesh.position.set(at[0], at[1] + foot, at[2]); mesh.name = 'lava lamp'; this.group.add(mesh);
    // each blob has its own slow way up and down: [seconds for one round, where in it, size, how far aside]
    const blobs = Array.from({ length: N - 2 }, (_, i) => ({ T: R.range(38, 74), at: R(), size: r * R.range(0.30, 0.46), out: r * R.range(0.05, 0.26), a: R() * TAU, w: R.range(-0.09, 0.09) }));
    const lamp = { mesh, S, r, high, blobs, sprites: [], base: r * 0.62, seen: -9 }; mesh.onBeforeRender = () => { lamp.seen = this.now; };
    for (const [p, s, k = 0.2, turn = [0, 0, 0]] of glow) { this.tex ??= glowTex(2.0); const q = new T.Mesh(this.flat ??= new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: this.tex, color: new T.Color(hot).lerp(new T.Color(deep), 0.3), transparent: true, opacity: k, blending: T.AdditiveBlending, depthWrite: false })); q.position.set(...p); q.rotation.set(...turn); q.scale.set(s, s, 1); q.renderOrder = 60; q.userData.k = k; this.group.add(q); lamp.sprites.push(q); }
    this.list.push(lamp); this.wax(lamp, 0); return lamp;
  }
  wax(L, time) {
    const u = L.mesh.material.uniforms.wax.value, { high, r, S } = L;
    L.blobs.forEach((b, i) => {
      const q = (time / b.T + b.at) % 1; // rests below while it gets warm, rises, hangs under the cap, sinks
      const y = q < 0.22 ? 0 : q < 0.52 ? smooth(0.22, 0.52, q) : q < 0.66 ? 1 : 1 - smooth(0.66, 0.98, q), t = lerp(0.07, 0.90, y) + 0.012 * Math.sin(time * 0.5 + i), size = b.size * (0.86 + 0.14 * Math.sin(time * 0.23 + i * 2)) * (1 - 0.18 * y), room = Math.max(0, r * wideAt(S, t) - size * 0.95), a = b.a + time * b.w;
      const out = Math.min(b.out + 0.02 * r * Math.sin(time * 0.31 + i), room); u[i].set(Math.cos(a) * out, t * high, Math.sin(a) * out, size);
    });
    u[N - 2].set(0, high * 0.0, 0, L.base * (0.92 + 0.05 * Math.sin(time * 0.17))); u[N - 1].set(0, high * 1.0, 0, r * S.at(-1)[1] * 0.62); // the warm heap below never leaves, and a little stays under the cap
  }
  update(time) { this.now = time; for (const L of this.list) { if (time - L.seen > 0.5) continue; this.wax(L, time); const k = 0.92 + 0.08 * Math.sin(time * 0.37 + L.r * 90); for (const s of L.sprites) s.material.opacity = s.userData.k * k; } }
}
