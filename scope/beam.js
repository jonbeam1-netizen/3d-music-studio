// The picture tube. The page only hands over a list of points where the beam was, one per sample; the
// graphics card does the rest: it fills in the smooth curve between the samples, and sweeps a soft
// round spot along it, worked out exactly, so slow parts glow and fast parts are faint. The light stays
// in a texture and fades like a real phosphor. Our own code; the idea of the exact spot is known from
// woscope (see CREDITS.md).
import * as T from '../lib/three.module.min.js';
import { clamp } from '../core/util.js';

export const POINTS = 4096;
const SUBS = 16; // the most pieces between two samples

/** Where the beam goes: fill xy and z, then n. The curve needs 3 points before and 4 after the part that is lit. */
export class Pen {
  constructor() {
    this.xy = new Float32Array(POINTS * 2); this.z = new Float32Array(POINTS); this.n = 0; this.lit = 0; this.far = 0;
    const b = new T.InstancedInterleavedBuffer(this.xy, 2).setUsage(T.DynamicDrawUsage), z = new T.InstancedInterleavedBuffer(this.z, 1).setUsage(T.DynamicDrawUsage), g = this.geo = new T.InstancedBufferGeometry();
    this.bufs = [b, z]; this.ranges = [{ start: 0, count: 0 }, { start: 0, count: 0 }];
    const p = [], ix = []; for (let i = 0; i < SUBS; i++) { for (const e of [0, 1]) for (const s of [-1, 1]) p.push(i, s, e); const o = i * 4; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    for (let k = 0; k < 4; k++) g.setAttribute('p' + k, new T.InterleavedBufferAttribute(b, 4, k * 4)); g.setAttribute('zz', new T.InterleavedBufferAttribute(z, 2, 3));
    g.instanceCount = 0; g._maxInstanceCount = POINTS;
    this.m = null;
  }
  start() { this.n = 0; this.lit = 0; this.far = 0; return this; }
  to(x, y, z) {
    const n = this.n; if (n >= POINTS) return; const a = this.xy; a[n * 2] = x; a[n * 2 + 1] = y; this.z[n] = z;
    if (z > 0 && n && this.z[n - 1] > 0) { this.lit++; const d = Math.abs(x - a[n * 2 - 2]) + Math.abs(y - a[n * 2 - 1]); if (d > this.far) this.far = d; }
    this.n = n + 1;
  }
}

const HEAD = (fine) => `
  attribute vec4 p0, p1, p2, p3; attribute vec2 zz; uniform vec2 view; uniform vec4 clip; uniform float sub, sigma, energy; varying vec4 q;
  ${fine ? `vec2 at(float t) { // short windowed sinc: the true curve between the samples
    if (t < 1e-4) return p1.zw; if (t > 0.9999) return p2.xy;
    float s = sin(3.14159265 * t); vec4 a = vec4(t + 3.0, t + 2.0, t + 1.0, t), b = a - 4.0, wa = cos(a * 0.39269908), wb = cos(b * 0.39269908);
    wa = wa * wa * vec4(-s, s, -s, s) / a; wb = wb * wb * vec4(-s, s, -s, s) / b;
    return (p0.xy * wa.x + p0.zw * wa.y + p1.xy * wa.z + p1.zw * wa.w + p2.xy * wb.x + p2.zw * wb.y + p3.xy * wb.z + p3.zw * wb.w) / (dot(wa, vec4(1.0)) + dot(wb, vec4(1.0)));
  }` : `vec2 at(float t) { vec2 a = p1.xy, b = p1.zw, c = p2.xy, d = p2.zw; return b + 0.5 * t * (c - a + t * (2.0 * a - 5.0 * b + 4.0 * c - d + t * (3.0 * (b - c) + d - a))); }`}`;
const VERT = `
  void main() {
    float i = position.x, k = zz.x * zz.y > 0.0 ? mix(zz.x, zz.y, (i + 0.5) / sub) : 0.0; vec2 a = at(i / sub), b = at((i + 1.0) / sub), m = 0.5 * (a + b);
    if (i >= sub || k <= 0.0 || m.x < clip.x || m.x > clip.y || abs(m.y) > view.y * 1.2) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec2 e = b - a; float l = length(e), s = sigma * (1.0 + 0.35 * dot(m / view, m / view)); e = l > 1e-5 ? e / l : vec2(1.0, 0.0); // the spot grows a little towards the edge
    l = max(l, 0.04 * s); float r = 3.1 * s, along = position.z > 0.5 ? l + r : -r, side = position.y * r;
    q = vec4(along / s, side / s, l / s, k * energy / sub / (s * s)); gl_Position = vec4((a + e * along + vec2(-e.y, e.x) * side) / view, 0.0, 1.0);
  }`;
const FRAG = `
  varying vec4 q; uniform vec2 give;
  float erf(float x) { float a = abs(x), t = 1.0 + a * (0.278393 + a * (0.230389 + a * (0.000972 + a * 0.078108))); t *= t; return sign(x) * (1.0 - 1.0 / (t * t)); }
  void main() { float v = q.w * 0.39894228 * exp(-0.5 * q.y * q.y) * 0.5 * (erf(q.x * 0.70710678) - erf((q.x - q.z) * 0.70710678)) / q.z; gl_FragColor = vec4(v * give, 0.0, 1.0); }`;
const FULL = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const flat = (o) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, transparent: true, side: T.DoubleSide, ...o });
const ADD = { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor };

/** What is left after dt seconds of a light that fades with time constant t. */
const CLEAR = new T.Color(), left = (dt, t) => (t === Infinity ? 1 : Math.exp(-dt / t));

export class Tube {
  /** view: half width and half height of the glass in squares of the scale. pens: how many separate lines. */
  constructor({ view, pens = 1 }) {
    this.view = new T.Vector2(...view); this.scene = new T.Scene(); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.target = null; this.size = 0; this.clear = true;
    this.sigma = 0.03; this.power = 1; this.fast = 0.03; this.slow = 0.2; this.level = 'high'; this.wipe = false;
    this.u = { view: { value: this.view }, clip: { value: new T.Vector4(-99, 99, 0, 0) }, sub: { value: 1 }, sigma: { value: 0.03 }, energy: { value: 1 }, give: { value: new T.Vector2(1, 1) } };
    const quad = new T.PlaneGeometry(2, 2);
    this.keep = flat({ vertexShader: FULL, fragmentShader: 'uniform sampler2D old; varying vec2 u; void main() { gl_FragColor = vec4(texture2D(old, u).rg, 0.0, 1.0); }', uniforms: { old: { value: null } }, blending: T.NoBlending });
    this.fade = flat({ vertexShader: FULL, fragmentShader: 'uniform vec2 k; void main() { gl_FragColor = vec4(k, 1.0, 1.0); }', uniforms: { k: { value: new T.Vector2(1, 1) } }, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor });
    this.copy = new T.Mesh(quad, this.keep); this.dim = new T.Mesh(quad, this.fade); this.copy.renderOrder = -2; this.dim.renderOrder = -1; this.copy.visible = false;
    const line = (fine) => { const m = flat({ vertexShader: HEAD(fine) + VERT, fragmentShader: FRAG, uniforms: this.u, ...ADD }); return m; };
    this.fine = line(true); this.rough = line(false);
    this.pens = Array.from({ length: pens }, () => { const p = new Pen(); p.m = new T.Mesh(p.geo, this.fine); p.m.onBeforeRender = () => { this.u.sub.value = p.sub; this.u.energy.value = p.energy; this.fine.uniformsNeedUpdate = this.rough.uniformsNeedUpdate = true; }; return p; });
    for (const m of [this.copy, this.dim, ...this.pens.map((p) => p.m)]) { m.frustumCulled = false; m.matrixAutoUpdate = false; this.scene.add(m); } this.scene.matrixAutoUpdate = false;
  }
  get texture() { return this.target?.texture || null; }

  /** Pick a texture that fits how tall the glass is on the screen right now. */
  fit(pixels, level) {
    this.level = level; const top = { low: 256, medium: 512, high: 1024 }[level]; let s = this.size || 128;
    while (s < top && pixels > s * 1.1) s *= 2; while (s > 128 && (pixels < s * 0.42 || s > top)) s /= 2;
    if (s === this.size) return; const k = this.view.x / this.view.y, w = Math.round(s * Math.max(1, k)), h = Math.round(s / Math.min(1, k)), was = this.target;
    this.target = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); this.size = s; this.px = h / (2 * this.view.y);
    this.old?.dispose(); this.old = was; if (was) { this.keep.uniforms.old.value = was.texture; this.copy.visible = true; }
  }

  /** Draw what the pens hold, and let everything older fade by dt seconds. seconds[i] = how long the beam took for pen i. */
  draw(r, dt, seconds) {
    if (!this.target) return; const u = this.u, soft = Math.max(this.sigma, 0.62 / this.px), low = this.level === 'low', most = low ? 3 : this.level === 'medium' ? 8 : SUBS, budget = low ? 2600 : this.level === 'medium' ? 6000 : 12000;
    u.sigma.value = soft; u.give.value.set(this.power * (1 - left(dt, this.fast)) / Math.max(dt, 1e-4), this.power * (1 - left(dt, this.slow)) / Math.max(dt, 1e-4)); // the light also fades while it is being drawn: the same brightness at every picture rate
     this.fade.uniforms.k.value.set(this.wipe ? 0 : left(dt, this.fast), this.wipe ? 0 : left(dt, this.slow)); this.wipe = false;
    this.pens.forEach((p, i) => {
      const lines = p.n - 7, on = p.lit > 0 && lines > 0 && seconds[i] > 0; p.m.visible = on; if (!on) return;
      p.m.material = low ? this.rough : this.fine; p.sub = clamp(Math.ceil(p.far / (1.6 * soft)), 1, Math.max(1, Math.min(most, Math.floor(budget / lines)))); p.energy = seconds[i] / p.lit;
      p.geo.instanceCount = lines; p.geo.setDrawRange(0, p.sub * 6);
      this.bufs(p);
    });
    const auto = r.autoClear, was = r.getRenderTarget(); r.setRenderTarget(this.target); r.autoClear = false; if (!this.old && this.clear) { r.getClearColor(CLEAR); const a = r.getClearAlpha(); r.setClearColor(0, 0); r.clear(true, false, false); r.setClearColor(CLEAR, a); } this.clear = false;
    r.render(this.scene, this.cam); r.autoClear = auto; r.setRenderTarget(was);
    if (this.copy.visible) { this.copy.visible = false; this.old.dispose(); this.old = null; }
  }
  bufs(p) { for (let i = 0; i < 2; i++) { const b = p.bufs[i], r = p.ranges[i]; r.count = p.n * (2 - i); b.updateRanges.length = 0; b.updateRanges.push(r); b.needsUpdate = true; } }
  /** Out of sight: give the texture back. */
  sleep() { this.target?.dispose(); this.old?.dispose(); this.target = this.old = null; this.size = 0; this.clear = true; this.copy.visible = false; }
}

// ---- the glass in front ----
/** A gently domed glass. round: a circle of radius w / 2, else w by h with soft corners cut by the frame. Lies flat, looking up (+y), like a panel. */
export function glassGeo(w, h, bulge, round) {
  const g = round ? new T.CircleGeometry(0.5, 56, 0, Math.PI * 2) : new T.PlaneGeometry(1, 1, 20, 20);
  if (round) { const r = new T.RingGeometry(0, 0.5, 56, 12); g.copy(r); }
  const p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 2, y = p.getY(i) * 2, d = round ? 1 - (x * x + y * y) : (1 - x * x) * 0.5 + (1 - y * y) * 0.5; uv.setXY(i, (x + 1) / 2, (y + 1) / 2); p.setXYZ(i, x * w / 2, bulge * d, -y * h / 2); const s = round ? 4 : 2; n.setXYZ(i, bulge * s * x / w, 1, -bulge * s * y / h); }
  g.normalizeNormals(); return g;
}

/** The glass: phosphor behind, light of the beam, engraved scale with its own lamp, and reflections of the room.
    scale: a texture whose red is the engraving. colours: flash, tail = the two lights of the phosphor; body = how it looks when dark. */
export function glassMaterial({ scale, flash, tail, body, lamp, filter = '#ffffff', ink = 0.5, wash = 0.03 }) {
  const m = new T.MeshStandardMaterial({ color: body, roughness: 0.09, metalness: 0 }), C = (c) => new T.Color(c), u = m.userData.u = { tBeam: { value: null }, tScale: { value: scale }, flash: { value: C(flash) }, tail: { value: C(tail) }, lamp: { value: C(lamp) }, filt: { value: C(filter) }, light: { value: 1 }, which: { value: 0 }, heat: { value: new Float32Array(12) }, on: { value: 0 }, glowK: { value: 1 }, turn: { value: 0 }, ink: { value: ink }, wash: { value: wash } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec2 vTube; varying vec3 vTanX, vTanZ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTube = uv; vTanX = normalMatrix * vec3(1.0, 0.0, 0.0); vTanZ = normalMatrix * vec3(0.0, 0.0, 1.0);');
    s.fragmentShader = `varying vec2 vTube; varying vec3 vTanX, vTanZ; uniform sampler2D tBeam, tScale; uniform vec3 flash, tail, lamp, filt; uniform float wash, light, on, glowK, turn, ink, which, heat[12]; float engraved = 0.0, warm = 1.0;
      vec3 shine(vec2 e) { // a phosphor saturates: the brightest parts turn pale instead of ever brighter
        float a = e.r / (1.0 + 0.22 * e.r), b = e.g / (1.0 + 0.40 * e.g); vec3 c = flash * a + tail * b; float hot = max(0.0, max(c.r, max(c.g, c.b)) - 1.1); return c * (1.0 + 0.35 * hot / (1.0 + hot)) + vec3(hot * 0.30 / (1.0 + 0.3 * hot)); }
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec2 tilt = vec2(dot(normalize(vViewPosition), vTanX), dot(normalize(vViewPosition), vTanZ)), c2 = vTube - 0.5; float ct = cos(turn), st = sin(turn);
        vec2 su = vec2(c2.x * ct - c2.y * st, c2.x * st + c2.y * ct) + 0.5; vec4 marks = texture2D(tScale, su); engraved = mix(marks.r, marks.g, which);
        { vec2 q = su - 0.5; int k = int(mod(floor(atan(q.x, q.y) * 1.90985932 + 12.5), 12.0)); if (which < 0.5 && dot(q, q) > 0.176) for (int i = 0; i < 12; i++) if (i == k) warm += heat[i]; }
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.15, engraved * ink);`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n        reflectedLight.directSpecular *= 0.012;') // a lamp in the glass is a glint, not a hole in the picture
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (on > 0.0) { // the picture sits a little behind the engraving
          vec2 b = vTube + vec2(-tilt.x, tilt.y) * 0.012; vec2 e = texture2D(tBeam, b).rg, h = vec2(0.0); const float o = 0.016;
          h += textureLod(tBeam, b, 3.0).rg * 0.30; for (int i = 0; i < 6; i++) { float a = float(i) * 1.0472 + 0.4; vec2 d = vec2(cos(a), sin(a)); h += textureLod(tBeam, b + d * o, 3.0).rg * 0.055 + textureLod(tBeam, b + d * o * 3.4, 5.0).rg * 0.060; }
          vec2 edge = smoothstep(vec2(0.0), vec2(0.01), b) * smoothstep(vec2(0.0), vec2(0.01), 1.0 - b);
          totalEmissiveRadiance += (shine(e) + (flash * h.r + tail * h.g) * 0.20 * glowK) * edge.x * edge.y * filt;
        }
        float rim = dot(c2, c2) * 4.0; totalEmissiveRadiance += lamp * light * (engraved * (0.55 + 0.75 * rim) * warm + wash * (0.45 + 0.55 * rim));`);
  };
  m.customProgramCacheKey = () => 'scope-glass'; return m;
}
