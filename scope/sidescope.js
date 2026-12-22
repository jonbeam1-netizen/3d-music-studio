// Scope 3, "Seesaw": the small stereo monitor. Up and down is what both speakers share, sideways is
// where they differ. Bars show how loud left, right and both together are.
import * as T from '../lib/three.module.min.js';
import { Machine, LISTEN, LONG, hz, noteOf, scaleTex } from './machine.js';
import { Screen } from '../gear/parts.js';
import { box, feet, frame, handle, screw, tail } from './case.js';
import { across } from './sweep.js';
import { MASK } from './feed.js';
import { kWeighting } from '../meter/loudness.js';
import { clamp } from '../core/util.js';

export const info = { id: 'scopeSides', name: 'stereo picture monitor', short: 'Stereo picture monitor' };
const W = 0.44, D = 0.262, LIFT = 0.016, TILT = 0.12, DEPTH = 0.24, VIEW = 1.62, GX = -0.1210, GZ = -0.0360, G = 0.166;
const INK = '#eee3cd', DIM = '#9d968c', TEAL = '#4fd6bd', AMBER = '#ffbe55', CORAL = '#ff6d55';
const BAR = { x: 0.0360, z: -0.0360, w: 0.0900, h: 0.1600 }, STRIP = { x: -0.0420, z: 0.0640, w: 0.2480, h: 0.0110 }, FLOOR = -48, R2 = Math.SQRT1_2;
const long = LONG, KX = 0.1550;

const dials = [
  { id: 'source', x: KX, z: -0.0870, s: 0, label: 'LISTEN TO', h: 0.0060, th: 0.0060, steps: LISTEN, long, def: 0, tip: 'What you look at: all, a gear spot, or a test tone' },
  { id: 'gain', x: KX - 0.031, z: -0.0120, s: 1, label: 'SIZE', h: 0.0058, def: 0.5, tip: 'Makes the picture bigger. AUTO does it for you' },
  { id: 'after', x: KX + 0.031, z: -0.0120, s: 1, label: 'AFTERGLOW', h: 0.0058, def: 0.3, tip: 'How long the light stays on the glass' },
  { id: 'bright', x: KX - 0.031, z: 0.0320, s: 1, label: 'BRIGHT', h: 0.0058, def: 0.5, tip: 'How strong the beam is' },
  { id: 'light', x: KX + 0.031, z: 0.0320, s: 1, label: 'SCALE LIGHT', h: 0.0058, def: 0.5, tip: 'The lamp behind the lines' },
  { id: 'tone', x: KX - 0.031, z: 0.0760, s: 1, label: 'TEST PITCH', h: 0.0058, steps: Array.from({ length: 73 }, (_, i) => noteOf(i + 24)), plain: true, def: 28, tip: 'Pitch of the test tone', show: (v) => noteOf(v + 24) },
  { id: 'sharp', x: KX + 0.031, z: 0.0760, s: 1, label: 'FOCUS', h: 0.0058, def: 0.5, old: ['focus', 0.85], tip: 'Left: soft and puffy. Right: thinner and finer, down to a hair. Double click: as it was' },
];
const row = 0.0985, keys = [
  { id: 'auto', x: -0.1710, z: row, w: 0.0720, d: 0.0125, text: 'AUTO SIZE', kind: 'toggle', def: 1, c: AMBER, tip: 'Keeps the picture nicely big, loud or soft' },
  { id: 'hold', x: -0.0945, z: row, w: 0.0720, d: 0.0125, text: 'HOLD PEAKS', kind: 'toggle', def: 1, c: AMBER, tip: 'The highest light of a bar waits a moment' },
  { id: 'ear', x: -0.0180, z: row, w: 0.0720, d: 0.0125, text: 'LIKE EARS', kind: 'toggle', c: AMBER, tip: 'Bars show how loud it feels, not just the peaks' },
  { id: 'hear', x: 0.0585, z: row, w: 0.0720, d: 0.0125, text: 'HEAR TEST', kind: 'toggle', c: '#ff9d4a', tip: 'Plays the test tone out loud' },
];
const V = { ...Object.fromEntries(dials.map((d) => [d.id, d.def])), shape: 0, auto: 1, hold: 1, ear: 0, hear: 0 };
const views = [
  { name: 'STRING', tip: 'One long string. Up and down = both sides alike, flat = they cancel', params: { ...V } },
  { name: 'FAN', tip: 'Each ray points to where a sound sits between the speakers', params: { ...V, shape: 1, after: 0.45 } },
  { name: 'LOUDNESS', tip: 'Bars like ears hear it', params: { ...V, ear: 1, after: 0.6 } },
  { name: 'SHOW ME', tip: 'A test tone goes from alike, to wide, to cancelling', params: { ...V, source: 7 } },
];

const print = (p) => {
  p.text('SEESAW', -0.1820, -0.1235, 0.0062, INK, { sp: 4 }); p.text('LEFT AGAINST RIGHT', -0.0900, -0.1235, 0.0048, DIM, { sp: 1.6 });
  p.field(BAR.x, BAR.z, BAR.w + 0.008, BAR.h + 0.008, 0.004, '#0b0b0e');
  for (const [t, i] of [['L', 0], ['R', 1], ['BOTH', 2]]) p.text(t, BAR.x + [-0.0310, -0.0065, 0.0285][i], BAR.z - BAR.h / 2 - 0.0095, 0.0062, INK, { sp: 0.3 });
  for (const db of [0, -6, -12, -18, -24, -36, -48]) { const z = BAR.z + BAR.h / 2 - (db - FLOOR) / -FLOOR * BAR.h * 0.985 - 0.001; p.text(String(db).replace('-', '\u2212'), BAR.x + 0.0118, clamp(z, BAR.z - BAR.h / 2 + 0.003, BAR.z + BAR.h / 2 - 0.003), 0.0050, '#b8ae9e', { sp: 0 }); }
  p.field(STRIP.x, STRIP.z, STRIP.w + 0.006, STRIP.h + 0.006, 0.003, '#0b0b0e');
  p.field(KX, -0.0090, 0.120, 0.2280, 0.007, 'rgba(255,255,255,.035)'); p.frame(KX, -0.0090, 0.120, 0.2280, 0.007, 'rgba(238,227,205,.16)', 0.0007);
};
const scale = () => scaleTex([VIEW, VIEW], 1024, (s) => {
  const x = s.x, S = Math.SQRT2; x.globalCompositeOperation = 'lighter'; x.strokeStyle = x.fillStyle = '#f00';
  x.lineWidth = 0.014; x.beginPath(); x.moveTo(0, S); x.lineTo(S, 0); x.lineTo(0, -S); x.lineTo(-S, 0); x.closePath(); x.stroke(); s.line(0, -S, 0, S, 0.010, 0.8); s.line(-S, 0, S, 0, 0.010, 0.8); s.line(-0.707, 0.707, 0.707, -0.707, 0.008, 0.55); s.line(0.707, 0.707, -0.707, -0.707, 0.008, 0.55);
  for (let i = -4; i <= 4; i++) { const a = i / 4 * S; s.line(-0.03, a, 0.03, a, 0.010, 0.9); s.line(a, -0.03, a, 0.03, 0.010, 0.9); }
  s.text('L', -0.94, 0.94, 0.24); s.text('R', 0.94, 0.94, 0.24); s.text('ALIKE', 0.36, 1.43, 0.115, 0.85); s.text('CANCELS', 1.17, -0.62, 0.105, 0.85); s.text('CANCELS', -1.17, -0.62, 0.105, 0.85);
  x.strokeStyle = x.fillStyle = '#0f0'; const y0 = -1.12; for (const r of [0.8, 1.6, 2.4]) { x.globalAlpha = r > 2 ? 1 : 0.6; x.lineWidth = 0.012; x.beginPath(); x.arc(0, y0, r, 0.0, Math.PI); x.stroke(); } x.globalAlpha = 1;
  for (let i = -4; i <= 4; i++) { const a = i / 4 * Math.PI / 2; s.line(0, y0, Math.sin(a) * 2.4, y0 + Math.cos(a) * 2.4, 0.008, i % 2 ? 0.4 : 0.8); } s.text('L', -1.40, 1.10, 0.24); s.text('R', 1.40, 1.10, 0.24); s.text('MIDDLE', 0, 1.42, 0.115, 0.9);
});
function shell(B, at) {
  box(B, at, { W, D, depth: DEPTH, edge: 0.010, body: '#2c2a33', plate: '#1c1b20', metal: '#6d675f' });
  B.within(at.p, [at.r, 0, 0], 1, () => { frame(B, GX, GZ, G, G, 0.0075, 0.0100, '#26252c', '#08080a'); for (const x of [-1, 1]) for (const z of [-1, 1]) screw(B, x * (W / 2 - 0.007), z * (D / 2 - 0.007), 0.0006, 0.0028, '#8d877a', x + z); });
  const top = at.p[1] + D / 2 * Math.cos(TILT) + 0.010; handle(B, top + 0.004, at.p[2] - 0.10, 0.20, '#4a464a', '#1d1b20', 0.026); feet(B, W, DEPTH, LIFT); tail(B, 0.12, 0.09, -DEPTH / 2 - 0.02, 0.004, '#c9a14a');
}

// ---- rows of lights: the bars and the strip below, one flat shape each ----
const lights = (strip) => new T.ShaderMaterial({ toneMapped: false, uniforms: { lv: { value: new T.Vector3() }, pk: { value: new T.Vector3() }, at: { value: 1 }, k: { value: 1 } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 u; uniform vec3 lv, pk; uniform float at, k;
    vec3 tint(float y) { return y > 0.9375 ? vec3(1.0, 0.13, 0.07) : y > 0.75 ? vec3(1.0, 0.47, 0.07) : vec3(0.06, 0.78, 0.52); }
    float cell(float v, float g) { float w = fwidth(v) * 1.2; return smoothstep(0.5 * g, 0.5 * g + w, v) * (1.0 - smoothstep(1.0 - 0.5 * g - w, 1.0 - 0.5 * g, v)); }
    void main() { ${strip ? `
      float n = 31.0, i = floor(u.x * n), c = cell(fract(u.x * n), 0.22) * cell(u.y, 0.24), x = (i + 0.5) / n, d = abs(x - (at * 0.5 + 0.5)) * n; vec3 col = x < 0.42 ? vec3(1.0, 0.13, 0.07) : x < 0.80 ? vec3(0.06, 0.78, 0.52) : vec3(1.0, 0.62, 0.22);
      gl_FragColor = vec4(col * c * (0.045 + k * (1.6 * exp(-d * d * 0.42) + 0.25 * exp(-d * 0.35))) + 0.004, 1.0);` : `
      float x = u.x * 0.090, b = -1.0, l = 0.0, p = 0.0, v = 0.0; if (x > 0.0040 && x < 0.0240) { v = (x - 0.0040) / 0.0200; l = lv.x; p = pk.x; b = 0.0; } else if (x > 0.0285 && x < 0.0485) { v = (x - 0.0285) / 0.0200; l = lv.y; p = pk.y; b = 1.0; } else if (x > 0.0640 && x < 0.0840) { v = (x - 0.0640) / 0.0200; l = lv.z; p = pk.z; b = 2.0; }
      if (b < 0.0) discard; float n = 32.0, i = floor(u.y * n), y = (i + 0.5) / n, c = cell(fract(u.y * n), 0.24) * cell(v, 0.06), on = smoothstep(y - 0.5 / n, y + 0.2 / n, l), top = p > 0.02 && abs(i - floor(min(p, 0.999) * n)) < 0.5 ? 1.0 : 0.0; vec3 col = b > 1.5 ? mix(tint(y), vec3(0.35, 0.62, 1.0), y > 0.75 ? 0.0 : 0.65) : tint(y);
      gl_FragColor = vec4(col * c * (0.040 + 1.15 * max(on, top)) + 0.004, 1.0);`} }` });

export class SideScope extends Machine {
  constructor(ctx) {
    super({
      info, W, D, lift: LIFT, tilt: TILT, depth: DEPTH, dials, keys, views, print, shell, view: [VIEW, VIEW], modes: ['shape'], backlit: '#4a443c', source: 'source', space: 'hold', near: 1.88,
      viewKeys: (i) => ({ x: -0.1560 + i * 0.1040, z: 0.1180, w: 0.1000, d: 0.0150 }),
      knobs: [{ r: 0.0135, h: 0.016, ridges: 18, skirt: '#4b4640', ridge: '#34302b', cap: '#d9c9a8' }, { r: 0.0088, h: 0.013, ridges: 14, skirt: '#4b4640', ridge: '#34302b', cap: '#d9c9a8' }],
      colours: { panel: '#222127', ink: INK, light: 'rgba(255,255,255,.02)', key: '#4a4650', on: TEAL, inkOn: '#0c1f1b', inkKey: '#efe4cc' },
      glass: { x: GX, z: GZ, w: G, h: G, y: 0.0022, bulge: 0.0050, round: false, scale, flash: '#3dffa0', tail: '#18d06a', body: '#121d19', lamp: '#ffb45c', ink: 0.35, wash: 0.010 },
      hint: 'Drag the knobs, click the keys. 1-4: ways to look. Arrows: what to listen to. Esc: walk away',
    }, ctx);
    const plane = (B, strip) => { const m = new T.Mesh(new T.PlaneGeometry(B.w, B.h), lights(strip)); m.rotation.x = -Math.PI / 2; m.position.set(B.x, 0.0009, B.z); this.panel.add(m); return m.material.uniforms; };
    this.bars = plane(BAR, false); this.strip = plane(STRIP, true); this.lv = new Float32Array(3); this.pk = new Float32Array(3); this.age = new Float32Array(3); this.pw = new Float32Array(3); this.match = 1; this.big = 0.3; this.ll = this.rr = this.lr = 0; this.setRate(48000); this.says = ''; this.zoom = 1;
    this.window = new Screen(this.panel, 0.2480, 0.0140, { px: 3600, color: '#ffcf8a', back: '#0e0b0a', bright: 1.2 }); this.window.mesh.position.set(STRIP.x, 0.0009, 0.0805);
  }
  setRate(rate) { this.rate = rate; const [a, b] = kWeighting(rate), [c, d] = kWeighting(rate); this.f = [a, b, c, d]; }
  update(dt) { super.update(dt); const { v } = this; this.gu.light.value = v.light * v.light * 2.2; this.gu.which.value = v.shape; this.voice(!!v.hear, 'sides', hz(v.tone + 24)); }
  /** How loud, and how alike the two sides are, from the same samples the beam draws. */
  measure(src, a, b, dt) {
    const { L, R } = src, { v, f, lv, pk, age, pw } = this; if (this.rate !== this.feed.rate) this.setRate(this.feed.rate); let pl = 0, pr = 0, pb = 0, ll = 0, rr = 0, lr = 0, el = 0, er = 0, eb = 0; const ear = !!v.ear;
    for (let i = a; i < b; i++) { const k = i & MASK, l = L[k], r = R[k], m = (l + r) * 0.5; ll += l * l; rr += r * r; lr += l * r; if (Math.abs(l) > pl) pl = Math.abs(l); if (Math.abs(r) > pr) pr = Math.abs(r); if (Math.abs(m) > pb) pb = Math.abs(m); if (ear) { const x = f[1].run(f[0].run(l, 0), 0), y = f[1].run(f[0].run(r, 1), 1); el += x * x; er += y * y; eb += (x + y) * (x + y) * 0.25; } }
    const n = Math.max(1, b - a), slow = 1 - Math.exp(-dt / 0.25), q = 1 - Math.exp(-dt / 0.4); this.ll += (ll / n - this.ll) * slow; this.rr += (rr / n - this.rr) * slow; this.lr += (lr / n - this.lr) * slow; const both = Math.sqrt(this.ll * this.rr), loud = Math.max(this.ll, this.rr);
    this.quiet = loud < 1e-7; this.match = this.quiet ? 0 : both > loud * 1e-3 ? clamp(this.lr / both, -1, 1) : 0; this.one = !this.quiet && both <= loud * 0.15;
    for (let i = 0; i < 3; i++) {
      let to; if (ear) { pw[i] += ((i === 0 ? el : i === 1 ? er : eb) / n - pw[i]) * q; to = 2.3 + 10 * Math.log10(pw[i] + 1e-12); } else to = 20 * Math.log10((i === 0 ? pl : i === 1 ? pr : pb) + 1e-9);
      const u = clamp((to - FLOOR) / -FLOOR, 0, 1); lv[i] = ear ? u : Math.max(u, lv[i] - dt * 0.5); if (lv[i] >= pk[i]) { pk[i] = lv[i]; age[i] = 0; } else if ((age[i] += dt) > 1.6) pk[i] = Math.max(lv[i], pk[i] - dt * 0.35);
    }
    this.bars.lv.value.fromArray(lv); if (v.hold) this.bars.pk.value.fromArray(pk); else this.bars.pk.value.set(0, 0, 0); this.strip.at.value = this.match; this.strip.k.value = this.quiet ? 0 : 1; this.big = Math.max(Math.max(pl, pr), this.big * Math.exp(-dt / 1.8), 0.004);
    const m = this.match, w = this.quiet ? 'QUIET' : this.one ? (this.ll > this.rr ? 'ONLY LEFT' : 'ONLY RIGHT') : m > 0.95 ? 'MONO: BOTH SIDES ALIKE' : m > 0.55 ? 'STEREO, STRONG IN THE MIDDLE' : m > 0.12 ? 'WIDE STEREO' : m > -0.3 ? 'VERY WIDE: CHECK IT ON ONE SPEAKER' : 'CANCELS: GOES MISSING ON ONE SPEAKER';
    if (w !== this.says) { this.next = (this.nextWord === w ? this.next : 0) + dt; this.nextWord = w; if (this.next > 0.35 || !this.says) { this.says = w; this.next = 0; this.window.show([[w, 0.5, 0.5, 0.66, 'center', m < -0.3 && !this.quiet ? '#ff8a6a' : '#ffcf8a']]); } } else this.next = 0;
  }
  trace(dt) {
    const { v, feed, tube } = this, pen = tube.pens[0].start(), a = this.from, b = feed.head; if (v.source === 7) this.own.set('sides', hz(v.tone + 24), 0.6); const src = this.source(v.source); this.measure(src, a, b, dt);
    const by = v.auto ? clamp(0.86 / this.big, 0.8, 24) : 1; this.zoom += (by - this.zoom) * (1 - Math.exp(-dt / (by < this.zoom ? 0.05 : 0.8))); const g = this.zoom * 0.25 * Math.pow(16, v.gain) * R2;
    tube.power = 0.26 * Math.pow(18, v.bright - 0.5) * (v.bright < 0.02 ? 0 : 1); this.line(0.85, 0.0085, 0.05, 0.003); tube.fast = 0.022; tube.slow = 0.04 * Math.pow(70, v.after);
    if (!v.shape) across(pen, src, a, b, -g, g, g, g);
    else for (let k = a - 3; k <= b + 4; k++) { const i = k & MASK, m = (src.L[i] + src.R[i]) * g, s = (src.R[i] - src.L[i]) * g, r = Math.hypot(m, s) * 1.68, t = Math.atan2(s * Math.sign(m || 1), Math.abs(m)); pen.to(Math.sin(t) * r, Math.cos(t) * r - 1.12, k >= a && k <= b ? 1 : 0); }
    this.seconds[0] = pen.lit ? (b - a) / feed.rate : 0;
  }
}
export const build = (ctx) => new SideScope(ctx);
