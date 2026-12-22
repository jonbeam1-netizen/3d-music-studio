// HARBOUR, the mixing desk: one strip for everything that makes sound in the studio, and the studio's own part
// with starting mixes and the loudness screen on the right. The shape of a piece of gear (gear/gear.js).
// It owns no sound: strips.js says what each strip turns, book.js remembers every change.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, extrude, lathe, rbox, tube } from '../core/geo.js';
import { canvas, toTex } from '../core/textures.js';
import { clamp, damp } from '../core/util.js';
import { CREAM, Many, Screen, face, knobGeo, once, printed } from '../gear/parts.js';
import { Kit, cap, faderCap } from '../gear/kit.js';
import { screw, tail } from '../scope/case.js';
import { TARGETS, advice, drawMeter, lamp, level as decibel, levelBar, say as number, verdict, zone } from '../meter/draw.js';
import { MIXES, mixOf } from './mixes.js';
import { Book } from './book.js';
import { wholeStrip } from './strips.js';

export const info = { id: 'harbour', name: 'mixing desk', short: 'Mixing desk' };
/** Where it stands: beside the big desk, its back to the book shelf. rot = the way the front looks. */
export const PLACE = { x: 5.44, z: 9.0, rot: Math.PI / 2 };

const SW = 0.158, MW = 0.482, D = 0.690, TILT = 0.27, BD = 0.236, BTILT = 0.82, RIM = 0.014;
const FACE = { p: [0, 0.985, 0.02], r: TILT };
const INK = '#17110f', BODY = '#ecd6a8', LEG = '#2b6076', DARK = '#1f191f', FONT = '"Trebuchet MS","Segoe UI",sans-serif';
// one colour for one job, the same on every strip
const HUE = { tone: '#f4dfae', dirt: '#ec6a3c', grip: '#e9b638', air: '#6fc7a2', echo: '#a994ea', send: '#ee94b4', place: '#ffffff' };
const CELLS = [['low', 'tone'], ['mid', 'tone'], ['high', 'tone'], ['drive', 'dirt'], ['squeeze', 'grip'], ['width', 'grip'], ['room', 'air'], ['space', 'air'], ['echo', 'echo'], ['pedals', 'send'], ['pan', 'place']];
const ROW = 0.0585, TOP = -D / 2 + 0.030, KR = 0.0142, NAMES = 0.040, KEYS = 0.0795, FADE = { z: 0.2215, travel: 0.176 };
const cellX = (i) => (i % 2 ? 1 : -1) * SW * 0.243, cellZ = (i) => TOP + Math.floor(i / 2) * ROW;
const MAIN = [['warmth', 'WARMTH', 'dirt'], ['glue', 'GLUE', 'grip'], ['roomSize', 'ROOM SIZE', 'air'], ['echoTime', 'ECHO TIME', 'echo'], ['echoAgain', 'ECHO REPEATS', 'echo']];
const LEVELS = 24, GAUGE = { w: 0.136, h: 0.106, z: 0.052, reach: 0.070 };
const DB = (v) => (v > 1e-5 ? 20 * Math.log10(v) : -100);

// ---- the lights beside the faders: one shape for all, how high each stands is a number ----
function lights(spots) { // [[x, z, w, h], ...]
  const n = spots.length, P = new Float32Array(n * 12), U = new Float32Array(n * 8), C = new Float32Array(n * 4), I = [];
  spots.forEach(([x, z, w, h], i) => { [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([a, b], k) => { P.set([x + a * w / 2, 0.0012, z + b * h / 2], (i * 4 + k) * 3); U.set([(a + 1) / 2, (1 - b) / 2], (i * 4 + k) * 2); C[i * 4 + k] = i; }); I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('aI', new T.BufferAttribute(C, 1)); g.setIndex(I);
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { uL: { value: new Float32Array(LEVELS) }, uP: { value: new Float32Array(LEVELS) } },
    vertexShader: `attribute float aI; uniform float uL[${LEVELS}]; uniform float uP[${LEVELS}]; varying vec2 vUv; varying float vL; varying float vP; void main(){ vUv = uv; int i = int(aI + 0.5); vL = uL[i]; vP = uP[i]; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    // yellow from -6 dB, red from -1 dB, as everywhere (meter/peaks.js); the bar is 42 dB long
    fragmentShader: `varying vec2 vUv; varying float vL; varying float vP; void main(){
      float n = 22.0, y = vUv.y * n, s = floor(y), at = (s + 0.5) / n, f = fract(y), e = fwidth(y);
      float shape = smoothstep(0.0, e + 0.02, f - 0.12) * smoothstep(0.0, e + 0.02, 0.88 - f); shape = mix(shape, 0.76, clamp(e * 1.5 - 0.3, 0.0, 1.0));
      vec3 c = at > 0.976 ? vec3(1.0, 0.16, 0.07) : at > 0.857 ? vec3(1.0, 0.55, 0.10) : vec3(0.12, 0.80, 0.55);
      float on = clamp((vL - s / n) * n, 0.0, 1.0); on = max(on, (vP > 0.02 && abs(at - vP) < 0.55 / n) ? 0.9 : 0.0);
      gl_FragColor = vec4(mix(vec3(0.010, 0.007, 0.008), c * (0.05 + 1.65 * on), shape), 1.0); }` })); m.frustumCulled = false; return m;
}
const gaugeAngle = (v) => (v - 0.5) * 1.62; // 0..1 -> turn of the needle

/** o: { mixer, strips, meter?, send?, materials, outputOf? } ; strips from strips.js, meter = meter/meter.js */
export function build(o) {
  const { materials, strips, meter = null } = o, whole = wholeStrip(o.mixer), book = new Book({ mixer: o.mixer, strips, whole, send: o.send }), N = strips.length;
  const W = N * SW + 0.012 + MW, X0 = -W / 2, stripX = (i) => X0 + SW * (i + 0.5), MX = W / 2 - MW / 2, group = new T.Group(), panel = new T.Group(), bridge = new T.Group(); group.name = info.name;
  const far = [FACE.p[1] + Math.sin(TILT) * D / 2, FACE.p[2] - Math.cos(TILT) * D / 2], BR = { p: [0, far[0] + 0.006 + Math.sin(BTILT) * (BD / 2 + 0.012), far[1] - 0.004 - Math.cos(BTILT) * (BD / 2 + 0.012)], r: BTILT };
  panel.position.set(...FACE.p); panel.rotation.x = FACE.r; bridge.position.set(...BR.p); bridge.rotation.x = BR.r; group.add(panel, bridge);

  // ---- the case ----
  const B = new Batch(), at = (y, z) => [0, FACE.p[1] + y * Math.cos(TILT) - z * Math.sin(TILT), FACE.p[2] + y * Math.sin(TILT) + z * Math.cos(TILT)]; // a point over the panel -> the desk
  B.within(FACE.p, [FACE.r, 0, 0], 1, () => { B.add('satin', rbox(W + RIM * 2, 0.115, D + 0.02, 0.012, 2), { p: [0, -0.0615, 0], c: BODY }); B.add('satin', rbox(W + 0.004, 0.012, D + 0.004, 0.003), { p: [0, -0.0062, 0], c: DARK }); B.add('metal', rbox(0.006, 0.007, D - 0.01, 0.002), { p: [MX - MW / 2 - 0.006, 0.0015, 0], c: '#c9a86a' }); });
  B.within(BR.p, [BR.r, 0, 0], 1, () => {
    B.add('satin', rbox(W + RIM * 2, 0.085, BD + 0.020, 0.012, 2), { p: [0, -0.0465, 0], c: BODY }); B.add('satin', rbox(W + 0.004, 0.012, BD + 0.004, 0.003), { p: [0, -0.0062, 0], c: DARK });
    B.add('metal', rbox(W + RIM * 2 - 0.004, 0.008, 0.006, 0.0025, 2), { p: [0, 0.001, -BD / 2 - 0.005], c: '#c9a86a' }); // brass lip
    for (let i = 0; i < N; i++) for (const s of [-1, 1]) { B.add('satin', rbox(GAUGE.w + 0.010, 0.012, 0.006, 0.0025, 2), { p: [stripX(i), 0.003, GAUGE.z + s * (GAUGE.h / 2 + 0.002)], c: '#0f0c10' }); B.add('satin', rbox(0.006, 0.012, GAUGE.h + 0.010, 0.0025, 2), { p: [stripX(i) + s * (GAUGE.w / 2 + 0.002), 0.003, GAUGE.z], c: '#0f0c10' }); }
    const sw = 0.386, sh = 0.2172; for (const s of [-1, 1]) { B.add('satin', rbox(sw + 0.018, 0.016, 0.009, 0.004, 2), { p: [MX, 0.003, s * (sh / 2 + 0.0035)], c: '#0f0c10' }); B.add('satin', rbox(0.009, 0.016, sh + 0.016, 0.004, 2), { p: [MX + s * (sw / 2 + 0.0045), 0.003, 0], c: '#0f0c10' }); }
    for (const x of [-W / 2 + 0.010, W / 2 - 0.010]) for (const z of [-BD / 2 + 0.010, BD / 2 - 0.010]) screw(B, x, z, 0.001, 0.0042, '#d6bf8d', x * 9 + z * 30);
  });
  B.add('satin', rbox(W + RIM * 2, 0.10, 0.10, 0.004), { p: [0, far[0] - 0.056, far[1] - 0.052], c: DARK });
  // wooden cheeks, a leather rest for the hands, two legs with a rail to put a foot on
  const top = BR.p[1] + Math.sin(BTILT) * BD / 2 + 0.028, zb = BR.p[2] - Math.cos(BTILT) * BD / 2, near = at(0, D / 2), c = new T.Shape();
  c.moveTo(-(near[2] + 0.052), near[1] - 0.118); c.lineTo(-(near[2] + 0.058), near[1] + 0.006); c.quadraticCurveTo(-(near[2] + 0.052), near[1] + 0.024, -(near[2] + 0.020), near[1] + 0.028); c.lineTo(-(far[1] + 0.030), far[0] + 0.024); c.lineTo(-(zb + 0.026), top); c.quadraticCurveTo(-(zb - 0.006), top + 0.014, -(zb - 0.030), top - 0.012); c.lineTo(-(far[1] - 0.125), far[0] - 0.115); c.quadraticCurveTo(-(far[1] - 0.110), far[0] - 0.175, -(far[1] - 0.03), far[0] - 0.180); c.closePath();
  const cheek = extrude(c, 0.034, 0.005, 10, 2); for (const s of [-1, 1]) B.add('lacquer', cheek, { p: [s * (W / 2 + RIM + 0.019), 0, 0], r: [0, Math.PI / 2, 0], c: '#9a5f38' });
  B.add('fabric', rbox(W + RIM * 2, 0.050, 0.085, 0.022, 4), { p: [0, near[1] - 0.010, near[2] + 0.032], r: [0.10, 0, 0], c: '#4a2a22' }); for (let x = -W / 2 + 0.14; x < W / 2; x += 0.28) B.add('metal', cyl(0.004, 0.004, 0.004, 12), { p: [x, near[1] + 0.0145, near[2] + 0.030], c: '#d6bf8d' });
  B.add('satin', rbox(W + RIM * 2, 0.30, 0.05, 0.012, 2), { p: [0, far[0] - 0.12, zb - 0.026], c: BODY }); for (let i = 0; i < 26; i++) B.add('matte', rbox(0.026, 0.006, 0.004, 0.001), { p: [(i - 12.5) * 0.052, far[0] - 0.02, zb - 0.052], c: '#0d0b0c' }); // its back, with slots for air
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.20); B.add('satin', rbox(0.115, 0.80, 0.30, 0.018, 3), { p: [x, 0.44, -0.075], c: LEG }); B.add('satin', rbox(0.16, 0.055, 0.62, 0.020, 3), { p: [x, 0.0285, 0.0], c: '#241a1e' });
    B.add('metal', rbox(0.121, 0.012, 0.306, 0.003), { p: [x, 0.10, -0.075], c: '#c9a86a' }); B.add('satin', rbox(0.15, 0.05, 0.44, 0.012, 2), { p: [x, 0.845, -0.05], c: '#241a1e' });
  }
  B.add('metal', cyl(0.017, 0.017, W - 0.42, 18), { p: [0, 0.19, 0.02], r: [0, 0, Math.PI / 2], c: '#c9a86a' }); B.add('satin', rbox(W - 0.5, 0.11, 0.045, 0.01, 2), { p: [0, 0.76, -0.16], c: '#1d4454' });
  for (let i = 0; i < 9; i++) B.add('matte', tube([[-0.22 + i * 0.055, 0.86, -0.36], [-0.20 + i * 0.05, 0.62, -0.42], [-0.05 + i * 0.012, 0.34, -0.40], [0.0 + i * 0.012, 0.05, -0.36 - (i % 3) * 0.012], [0.10 + i * 0.03, 0.008, -0.40]], 0.0062, 28, 6), { c: ['#2a2427', '#8c3b2f', '#c08a3e', '#2f5f63', '#2a2427', '#6f5a8a', '#2a2427', '#c4703a', '#3a4f7a'][i] });
  void tail; B.build(materials, group);

  // ---- what is printed on it ----
  const key = (n) => `harbour${N}${n}${strips.map((s) => s.color + [...s.controls.keys()].join()).join()}`;
  const paper = once(key('panel'), () => printed(W, D, (p) => {
    p.x.fillStyle = DARK; p.x.fillRect(0, 0, 8192, 8192); p.grain(16000, 'rgba(255,220,220,.022)', 'rgba(0,0,0,.10)');
    strips.forEach((s, i) => {
      const x = stripX(i); p.field(x, 0, SW - 0.006, D - 0.012, 0.007, s.color + '3a'); p.frame(x, 0, SW - 0.006, D - 0.012, 0.007, s.color + 'b0', 0.0013); p.field(x, -D / 2 + 0.0085, SW - 0.006, 0.005, 0.0025, s.color);
      CELLS.forEach(([id], k) => {
        const kx = x + cellX(k), kz = cellZ(k), q = s.controls.get(id); if (!q) return; const both = q.min < 0;
        p.ticks(kx, kz, KR + 0.0032, 10, 'rgba(250,232,205,.62)', { big: 5, len: 0.0020, more: 0.0014, t: 0.0008 }); void both;
        p.text(id === 'pan' ? 'LEFT  RIGHT' : q.label, kx, kz + 0.0268, id === 'pan' ? 0.0088 : 0.0104, CREAM, { sp: 0.1 });
      });
      if (s.art) ART[s.art]?.(p, x, TOP + 2.5 * ROW + 0.004); if (s.looks && !s.oneLook) p.text('LOOK', x + cellX(11), cellZ(11) + 0.0268, 0.0104, CREAM, { sp: 0.1 });
      // the fader's scale: three quarters up is as it was made
      const fx = x - 0.022, zOf = (u) => FADE.z + FADE.travel * (0.5 - u); p.field(fx, FADE.z, 0.0052, FADE.travel + 0.012, 0.0026, '#050406');
      for (let k = 0; k <= 8; k++) { const z = zOf(k / 8), m = k === 6; p.line(fx - 0.020 - (k % 2 ? 0 : 0.003) - (m ? 0.003 : 0), z, fx - 0.013, z, m ? '#ffd98a' : 'rgba(250,232,205,.65)', m ? 0.0022 : 0.0011); p.line(fx + 0.013, z, fx + 0.020 + (m ? 0.002 : 0), z, m ? '#ffd98a' : 'rgba(250,232,205,.4)', m ? 0.0022 : 0.0010); }
      p.text('LOUD', fx - 0.036, zOf(1) + 0.001, 0.0068, CREAM, { sp: 0, w: 600 }); p.text('OFF', fx - 0.036, zOf(0), 0.0068, CREAM, { sp: 0, w: 600 }); p.field(x + 0.036, FADE.z, 0.022, FADE.travel + 0.012, 0.004, '#0a0709'); scaleOf(p, x + 0.0235, FADE);
    });
    // the studio's own part
    const L = MX - MW / 2 + 0.012; p.field(MX + 0.002, 0, MW - 0.006, D - 0.012, 0.008, '#3a2430'); p.frame(MX + 0.002, 0, MW - 0.006, D - 0.012, 0.008, '#c9a86a99', 0.0011);
    MAIN.forEach(([id, label], i) => { const [x, z] = mainAt(i, MX), k = whole.controls.get(id), n = k.steps ? k.steps.length - 1 : 10; if (k.steps) { for (let q = 0; q <= n; q++) { const [a, b] = p.around(x, z, 0.0345, q, n), [a1, b1] = p.around(x, z, 0.0250, q, n), [a2, b2] = p.around(x, z, 0.0275, q, n); p.line(a1, b1, a2, b2, CREAM, 0.0012); p.text(k.steps[q].replace('1 1/2', '1\u00bd'), a, b, 0.0084, CREAM, { sp: 0 }); } } else p.ticks(x, z, 0.0256, 10, 'rgba(250,232,205,.7)', { big: 5, len: 0.0026, more: 0.0016, t: 0.0010 }); p.text(label, x, z + 0.0400, 0.0116, CREAM, { sp: 0.1 }); });
    p.text('HELPERS', MX - 0.125, -0.1005, 0.0090, '#ffd98a', { sp: 0.8 }); p.text('LOUDNESS SCREEN', MX + 0.079, -0.1005, 0.0090, '#ffd98a', { sp: 0.8 });
    p.text('STARTING MIXES', L + 0.150, 0.0175, 0.0098, '#ffd98a', { sp: 0.8 }); p.line(L, 0.0175, L + 0.072, 0.0175, '#c9a86a88', 0.001); p.line(L + 0.228, 0.0175, L + 0.300, 0.0175, '#c9a86a88', 0.001);
    const fx = MX + MF.x, zOf = (u) => MF.z + MF.travel * (0.5 - u); p.field(MX + 0.172, 0.168, 0.118, 0.318, 0.007, '#241620'); p.text('STUDIO', MX + 0.172, 0.0265, 0.0124, CREAM, { sp: 0.3 }); p.text('only for you', MX + 0.172, 0.0435, 0.0086, '#dcc3a4', { sp: 0, w: 600 });
    p.field(fx, MF.z, 0.0062, MF.travel + 0.014, 0.003, '#050406'); for (let k = 0; k <= 10; k++) { const z = zOf(k / 10), m = k === 8; p.line(fx - 0.026 - (k % 2 ? 0 : 0.003), z, fx - 0.016, z, m ? '#ffd98a' : 'rgba(250,232,205,.65)', m ? 0.0022 : 0.0011); p.line(fx + 0.016, z, fx + 0.024, z, m ? '#ffd98a' : 'rgba(250,232,205,.4)', m ? 0.0022 : 0.001); }
    scaleOf(p, MX + ML.x - 0.0095, MF); for (const s of [0, 1]) p.field(MX + ML.x + s * 0.017, MF.z, 0.0165, MF.travel + 0.014, 0.004, '#0a0709');
  }, 1900));
  panel.add(face(paper, W, D, 0.52));
  // the upright part: lit gauges behind glass, one per strip
  bridge.add(face(once(key('bridge'), () => printed(W, BD, (p) => {
    p.x.fillStyle = DARK; p.x.fillRect(0, 0, 8192, 8192); p.grain(8000, 'rgba(255,220,220,.022)', 'rgba(0,0,0,.10)'); p.text('H A R B O U R', X0 + 0.072, -0.0890, 0.0165, '#ffd98a', { align: 'left', sp: 0.6 }); p.text('every instrument in the studio comes in here', X0 + 0.300, -0.0875, 0.0102, '#d9bfa2', { align: 'left', sp: 0.1, w: 600 });
    p.line(X0 + 0.018, -0.0700, X0 + N * SW - 0.012, -0.0700, '#c9a86a88', 0.0012);
    for (let i = 0; i < N; i++) p.text('TOO LOUD', stripX(i) + 0.012, -0.0380, 0.0100, '#cbb294', { sp: 0.2 });
  }, 1700)), W, BD, 0.52));
  const dials = new T.Mesh(new T.PlaneGeometry(N * SW, GAUGE.h), new T.MeshBasicMaterial({ map: once('harbourDials' + N, () => gaugeSheet(N)), color: new T.Color(1.12, 1.02, 0.88) })); dials.rotation.x = -Math.PI / 2; dials.position.set(X0 + N * SW / 2, 0.0010, GAUGE.z); bridge.add(dials);
  const needles = new Many(bridge, once('harbourNeedle', () => { const g = new T.BoxGeometry(0.0019, 0.0016, GAUGE.reach).translate(0, 0, -GAUGE.reach / 2); return g; }), N, { cast: false, roughness: 0.6 }), hubs = new Many(bridge, once('harbourHub', () => cyl(0.013, 0.014, 0.006, 24)), N, { roughness: 0.4 });
  for (let i = 0; i < N; i++) { needles.color(i, '#1c1210'); hubs.color(i, '#120e10').put(i, stripX(i), 0.004, GAUGE.z + GAUGE.h / 2 - 0.006); }
  const lamps = new Many(bridge, once('harbourLamp', () => new T.SphereGeometry(0.0075, 16, 8, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.7, 1)), N, { glow: true, cast: false, roughness: 0.3 }); for (let i = 0; i < N; i++) lamps.put(i, stripX(i) - 0.043, 0.0004, -0.0380).color(i, '#7a2a1e');

  // ---- lit things: names, the small screen, the loudness screen ----
  const names = new Screen(panel, N * SW, 0.036, { px: Math.min(2300, 4000 / (N * SW)), back: '#0f0b0d', bright: 1.12 }); names.mesh.position.set(X0 + N * SW / 2, 0.0014, NAMES);
  const small = new Screen(panel, 0.446, 0.060, { px: 1700, color: '#ffd08a', back: '#190e0c', bright: 1.45 }); small.mesh.position.set(MX + 0.002, 0.0014, -0.0265);
  const big = new Screen(bridge, 0.386, 0.2172, { px: 960 / 0.386, bright: 1.18 }); big.mesh.position.set(MX, 0.0014, 0);
  const led = lights([...strips.map((_, i) => [stripX(i) + 0.036, FADE.z, 0.0145, FADE.travel]), [MX + ML.x, MF.z, 0.0125, MF.travel], [MX + ML.x + 0.017, MF.z, 0.0125, MF.travel]]); panel.add(led); const uL = led.material.uniforms.uL.value, uP = led.material.uniforms.uP.value;

  // ---- everything that can be turned or pressed ----
  const kit = new Kit('harbour', { panel, group, values: { k: new Map(), v: {}, unit: () => 0 } }), KB = { size: 62, w: 216, h: 77, cols: 6 };
  kit.kind('small', { geo: () => knobGeo(KR, 0.0165, 14, { skirt: '#141013', ridge: '#0c090b' }), look: 'knob' }).kind('large', { geo: () => knobGeo(0.0225, 0.0235, 18, { skirt: '#141013', ridge: '#0c090b' }), look: 'knob' })
    .kind('fader', { geo: faderCap(0.030, 0.0145, 0.0215), look: 'fader', y: 0.0085 }).kind('main', { geo: faderCap(0.040, 0.0165, 0.0260), look: 'fader', y: 0.0095 })
    .kind('key', { geo: cap(0.0475, 0.0095, 0.0215, 0.0028), y: 0.0045, sink: 0.0028, words: { rect: [0, 0, 0.0450, 0.0160], ...KB } }).kind('look', { geo: cap(0.0400, 0.0095, 0.0190, 0.0028), y: 0.0045, sink: 0.0028 })
    .kind('mix', { geo: cap(0.1470, 0.0100, 0.0232, 0.0030), y: 0.0048, sink: 0.0028, words: { rect: [0, 0, 0.143, 0.0180], w: 640, h: 80, size: 66, cols: 2 } }).kind('wide', { geo: cap(0.0960, 0.0100, 0.0250, 0.0030), y: 0.0048, sink: 0.0028, words: { rect: [0, 0, 0.093, 0.0185], w: 400, h: 80, size: 60, cols: 3 } });
  const PALE = '#d3bf98', OFF = '#8a7a66', turned = (s, id, more) => { const k = s.controls.get(id), span = k.max - k.min; return { id: s.id + '.' + id, who: s.id, what: id, s, k, label: k.label, tip: k.tip, get: () => (s.get(id) - k.min) / span, put: (u) => { let v = k.min + u * span; if (k.min < 0 && Math.abs(v) < 0.035) v = 0; if (Math.abs(v - s.start(id)) < 0.012 * span) v = s.start(id); book.set(s.id, id, k.steps ? Math.round(v) : Math.round(v * 1000) / 1000); }, ...more }; };
  const press = (s, id, more) => { const k = s.controls.get(id); return { id: s.id + '.' + id, who: s.id, what: id, s, k, label: k.label, tip: k.tip, act: () => book.set(s.id, id, s.get(id) ? 0 : 1), lit: () => (s.get(id) ? 0.95 : 0), ...more }; };
  const caps = [], blanks = [], extra = [];
  strips.forEach((s, i) => {
    const x = stripX(i);
    CELLS.forEach(([id, job], k) => { if (!s.controls.has(id)) { if (!s.art) blanks.push([x + cellX(k), cellZ(k)]); return; } caps.push(kit.add('small', turned(s, id, { x: x + cellX(k), z: cellZ(k), w: 0.054, d: 0.050, h: 0.018, color: HUE[job] }))); });
    if (s.looks && !s.oneLook) kit.add('look', { id: s.id + '.look', who: s.id, what: 'look', s, label: 'LOOK', tip: 'Goes through the ready-made sounds for this gear', x: x + cellX(11), z: cellZ(11), w: 0.040, d: 0.024, h: 0.012, color: s.color, act: () => { const n = book.nextLook(s.id); say(s.name(), n ? n.toUpperCase() : 'NO GEAR HERE'); } });
    else if (!s.art) blanks.push([x + cellX(11), cellZ(11)]);
    kit.add('key', press(s, 'mute', { x: x - 0.0505, z: KEYS, w: 0.0475, d: 0.0215, h: 0.012, text: 'MUTE', tint: () => (s.get('mute') ? '#ff5a3a' : PALE) }));
    if (s.controls.has('solo')) kit.add('key', press(s, 'solo', { x, z: KEYS, w: 0.0475, d: 0.0215, h: 0.012, text: 'SOLO', tint: () => (s.get('solo') ? '#ffc53d' : PALE) }));
    kit.add('key', { id: s.id + '.fresh', who: s.id, s, label: 'RESET', tip: 'Puts this strip back to how its gear likes to sound. Volume and place stay', x: x + 0.0505, z: KEYS, w: 0.0475, d: 0.0215, h: 0.012, text: 'RESET', color: OFF, act: () => { say(s.name(), book.fresh(s.id) ? 'AS IT LIKES TO SOUND' : 'IS AS IT LIKES TO SOUND'); } });
    kit.add('fader', turned(s, 'volume', { x: x - 0.022, z: FADE.z, w: 0.050, d: FADE.travel + 0.022, h: 0.016, travel: FADE.travel, color: s.color }));
    extra.push({ id: s.id + '.name', kind: 'button', who: s.id, s, label: 'NAME', get tip() { return lean?.who === s.id ? 'Step back and see the whole desk' : 'Come closer to this strip'; }, x, z: NAMES, w: SW - 0.008, d: 0.034, h: 0.002, on: panel, act: () => closer(s.id) });
  });
  MAIN.forEach(([id, , job], i) => { const [x, z] = mainAt(i, MX); kit.add('large', turned(whole, id, { x, z, w: 0.052, d: 0.052, h: 0.025, color: HUE[job] })); });
  const row = -0.0785; kit.add('wide', press(whole, 'level', { x: MX - 0.176, z: row, w: 0.096, d: 0.025, h: 0.013, text: 'AUTO LEVEL', tint: () => (whole.get('level') ? '#67d6a4' : PALE) })); kit.add('wide', press(whole, 'limiter', { x: MX - 0.074, z: row, w: 0.096, d: 0.025, h: 0.013, text: 'SAFETY', tint: () => (whole.get('limiter') ? '#67d6a4' : PALE) }));
  const goal = () => meter?.target || TARGETS[0]; kit.add('wide', { id: 'target', label: 'MEASURE FOR', tip: 'How loud the whole song should be, in LUFS: streaming, a loud club, a podcast or TV', x: MX + 0.028, z: row, w: 0.096, d: 0.025, h: 0.013, texts: TARGETS.map((t) => t.name.toUpperCase()), says: () => goal().name.toUpperCase(), color: '#f0cf93', act: () => { if (!meter) return; const i = TARGETS.indexOf(goal()); meter.setTarget(TARGETS[(i + 1) % TARGETS.length].id); say('MEASURE FOR', `${goal().name.toUpperCase()} ${number(goal().lufs, 0)}`); drawn = null; } });
  kit.add('wide', { id: 'again', label: 'NEW SONG', tip: 'Forgets the level and loudness so far, switches the red light off and measures from here', x: MX + 0.130, z: row, w: 0.096, d: 0.025, h: 0.013, text: 'NEW SONG', color: '#f0cf93', act: () => { meter?.reset(); drawn = null; say('LOUDNESS', 'MEASURES FROM HERE'); } });
  MIXES.forEach((m, i) => { kit.add('mix', { id: 'mix.' + m.id, label: m.name, tip: m.tip, x: MX - MW / 2 + 0.012 + 0.0735 + (i % 2) * 0.1525, z: 0.0420 + Math.floor(i / 2) * 0.0292, w: 0.147, d: 0.0232, h: 0.013, text: m.name, tint: () => (book.mix === m.id ? '#ffb347' : PALE), lit: () => (book.mix === m.id ? (book.touched ? 0.30 : 0.95) : 0), act: () => { book.choose(m.id); say('STARTING MIX', m.name); } }); });
  const zb1 = 0.2155, zb2 = 0.2540, Lx = MX - MW / 2 + 0.012;
  kit.add('mix', { id: 'before', label: 'BEFORE', tip: 'Hear the studio without any mixing. Press AFTER, or turn anything, and your mix is back', x: Lx + 0.0735, z: zb1, w: 0.147, d: 0.0232, h: 0.013, text: 'BEFORE', tint: () => (book.before ? '#ff8a5c' : PALE), lit: () => (book.before ? 0.95 : 0), act: () => { book.compare(true); say('BEFORE', 'WITHOUT MIXING'); } });
  kit.add('mix', { id: 'after', label: 'AFTER', tip: 'Your mix', x: Lx + 0.2260, z: zb1, w: 0.147, d: 0.0232, h: 0.013, text: 'AFTER', tint: () => (book.before ? PALE : '#67d6a4'), lit: () => (book.before ? 0 : 0.6), act: () => { book.compare(false); say('AFTER', 'YOUR MIX'); } });
  const steps = (n, w) => say(w, n ? `${n} ${n === 1 ? 'CHANGE' : 'CHANGES'}` : 'NOTHING LEFT');
  kit.add('wide', { id: 'undo', label: 'UNDO', tip: 'Takes back your last change, also a whole starting mix. Key Z', x: Lx + 0.0480, z: zb2, w: 0.096, d: 0.025, h: 0.013, text: 'UNDO', tint: () => (book.back.length ? PALE : OFF), act: () => steps(book.undo(), 'UNDO') });
  kit.add('wide', { id: 'redo', label: 'REDO', tip: 'Makes the change again that you took back. Key Y', x: Lx + 0.1498, z: zb2, w: 0.096, d: 0.025, h: 0.013, text: 'REDO', tint: () => (book.forth.length ? PALE : OFF), act: () => steps(book.redo(), 'REDO') });
  kit.add('wide', { id: 'hear', label: 'HEAR ALL', tip: 'Turns off every MUTE and every SOLO', x: Lx + 0.2515, z: zb2, w: 0.096, d: 0.025, h: 0.013, text: 'HEAR ALL', tint: () => (strips.some((s) => s.get('mute') || s.get('solo')) ? '#ffc53d' : OFF), lit: () => (strips.some((s) => s.get('mute') || s.get('solo')) ? 0.6 : 0), act: () => { const n = book.many(strips.flatMap((s) => ['mute', 'solo'].filter((c) => s.controls.has(c)).map((id) => ({ who: s.id, id, value: 0 })))); say('HEAR ALL', n ? 'EVERYTHING IS ON' : 'ALL ON ALREADY'); } });
  kit.add('main', turned(whole, 'volume', { x: MX + MF.x, z: MF.z, w: 0.060, d: MF.travel + 0.026, h: 0.018, travel: MF.travel, color: '#fff0cf' }));
  extra.push({ id: 'loudness', kind: 'button', label: 'LEVEL', get tip() { return meter?.peaks.over ? 'It got too loud. Press to switch the red light off' : lean?.who === 'loudness' ? 'Step back and see the whole desk' : 'Come closer to the level screen'; }, x: MX, z: 0, w: 0.386, d: 0.2172, h: 0.002, on: bridge, act: () => { if (!meter?.calm()) closer('loudness'); } }, { id: 'info', kind: 'button', label: 'STUDIO', get tip() { return lean?.who === 'whole' ? 'Step back and see the whole desk' : 'Come closer to the studio part'; }, x: MX, z: -0.0265, w: 0.446, d: 0.060, h: 0.002, on: panel, act: () => closer('whole') });
  kit.done().more(extra); const { by, controls } = kit;
  // plain covers where a strip has nothing to turn; a small light on each knob's ring where the gear likes it best
  if (blanks.length) { const m = new Many(panel, once('harbourBlank', () => lathe([[0.0102, 0], [0.0102, 0.0016], [0.0086, 0.0030], [0, 0.0032]], 24)), blanks.length, { roughness: 0.6 }); blanks.forEach(([x, z], i) => m.color(i, '#2c2329').put(i, x, 0.0002, z)); }
  const marked = [...caps, ...MAIN.map(([id]) => by['whole.' + id])], dots = new Many(panel, once('harbourDot', () => new T.SphereGeometry(0.0021, 10, 6, 0, 6.2832, 0, Math.PI / 2)), marked.length, { cast: false, material: new T.MeshBasicMaterial() }); marked.forEach((_, i) => dots.rgb(i, 2.1, 1.25, 0.42));

  // ---- using it ----
  let told = null, left = 0, touched = null, touch = 0, hover = null, lastId = '', lastAt = -9, moved = 0, time = 0, sel = -1, lean = null, drawn = null, drawnAt = 0, level = 'high', pull = 0;
  const say = (label, text, unit = null) => { told = { label, text, unit }; left = 2.2; };
  const shown = (c) => {
    const v = c.s.get(c.what), k = c.k; if (k.steps) return k.steps[v] + (c.what === 'echoTime' ? (v === 4 ? ' BEAT' : ' BEATS') : ''); if (c.what === 'volume' && c.who !== 'whole') return v <= 0.001 ? 'SILENT' : Math.abs(v - 0.75) < 0.004 ? 'AS IT WAS MADE' : `${v > 0.75 ? '+' : '\u2212'}${Math.abs(50 * Math.log10(v / 0.75)).toFixed(1)} dB`;
    if (k.min < 0) { const n = Math.round(Math.abs(v) * 100), e = k.ends || ['', '']; return n ? `${n} ${v < 0 ? e[0] : e[1]}` : 'MIDDLE'; } return String(Math.round(v * 100));
  };
  const tell = (c) => say(c.who === 'whole' ? c.label : `${c.s.name()}: ${c.label}`, shown(c), c.get());
  const touchIt = (c) => { touched = c; touch = 5; const i = strips.findIndex((s) => s.id === c.who); if (i >= 0) sel = i; };
  const closer = (who) => { lean = lean?.who === who ? null : { who }; };
  /** Leans the camera: null = the whole desk, a strip's id, 'whole' or 'loudness'. */
  const view = () => {
    const i = lean ? strips.findIndex((s) => s.id === lean.who) : -1, up = 0.985, eye = 1.23; let x = 0, w = W + 0.13, L = [-0.012, -0.083], tall = 0;
    if (i >= 0) { w = Math.min(W, 5.3 * SW); x = clamp(stripX(i), X0 + w / 2 - 0.02, W / 2 - w / 2); L = [0, -0.112]; } else if (lean?.who === 'whole') { w = 0.86; x = MX - 0.02; L = [0, 0.055]; } else if (lean?.who === 'loudness') { w = 0.52; x = MX; }
    void up; const fov = 27, d = Math.max(w / 1.7778, tall) / 2 / Math.tan(fov * Math.PI / 360);
    if (lean?.who === 'loudness') { const a = Math.PI / 2 - BR.r, p = BR.p; return { eye: [x, p[1] + Math.sin(a + 0.10) * d, p[2] + Math.cos(a + 0.10) * d], look: [x, p[1] - 0.006, p[2]], fov }; }
    const q = at(L[0], L[1]); return { eye: [x, q[1] + Math.sin(eye + 0.13) * d, q[2] + Math.cos(eye + 0.13) * d], look: [x, q[1] + (lean ? 0 : 0.012), q[2]], fov };
  };
  const camera = view();
  // hands: they lie on the leather and follow along its length, so they never cover a control
  const stand = { x: 0, z: near[2] + 0.48, heading: Math.PI }, H = { l: -0.24, r: 0.24, y: 0 }, hands = { L: { p: [0, 0, 0], dir: [0.10, -0.30, -0.95], palm: [0.05, -0.95, 0.30], curl: 0.35 }, R: { p: [0, 0, 0], dir: [-0.10, -0.30, -0.95], palm: [-0.05, -0.95, 0.30], curl: 0.35 }, look: [0, 0, 0] };
  const reach = (dt) => {
    const to = touch > 0 ? touched : null, x = to ? clamp(to.x, -0.62, 0.62) : 0, right = x > 0; H.l = damp(H.l, to && !right ? Math.min(x, -0.10) : -0.24, 8, dt); H.r = damp(H.r, to && right ? Math.max(x, 0.10) : 0.24, 8, dt); H.y = damp(H.y, to?.held ? 0.012 : 0, 14, dt);
    const y = near[1] + 0.024, z = near[2] + 0.030; hands.L.p[0] = H.l; hands.L.p[1] = y + (right ? 0 : H.y); hands.L.p[2] = z; hands.R.p[0] = H.r; hands.R.p[1] = y + (right ? H.y : 0); hands.R.p[2] = z;
    const lx = to ? to.x : 0, lz = to ? to.z : -0.05; if (to?.on === bridge) { hands.look[0] = lx; hands.look[1] = BR.p[1]; hands.look[2] = BR.p[2]; } else { hands.look[0] = lx; hands.look[1] = FACE.p[1] - lz * Math.sin(TILT); hands.look[2] = FACE.p[2] + lz * Math.cos(TILT); }
  };
  reach(1);

  // ---- the levels, about 30 times a second from the sound ----
  const chan = strips.map(() => 0), autoDb = strips.map(() => 0), mixPeak = [0, 0], shownL = new Float32Array(N + 2), hold = new Float32Array(N + 2), holdT = new Float32Array(N + 2), needle = new Float32Array(N), needleAt = new Float32Array(N).fill(-1), hot = new Float32Array(N), hotWas = new Float32Array(N).fill(-1), startWas = new Float32Array(marked.length).fill(99); let catching = 0;
  /** v: what sound.watchLevels gives, or null when there is no sound. */
  const levels = (v) => { mixPeak[0] = v ? v[0] : 0; mixPeak[1] = v ? v[1] : 0; catching = v ? v[2] : 0; strips.forEach((s, i) => { if (s.channels) { chan[i] = 0; for (const c of s.channels) if (v && c >= 0 && 4 + 2 * c < v.length) chan[i] = Math.max(chan[i], v[4 + 2 * c]); return; } const k = s.channel >= 0 || s.level || !o.outputOf ? s.channel : o.outputOf(s.id) - 1; chan[i] = v && k >= 0 && 4 + 2 * k < v.length ? v[4 + 2 * k] : 0; autoDb[i] = v && k >= 0 && 5 + 2 * k < v.length ? v[5 + 2 * k] : 0; }); };
  const meters = (dt) => {
    for (let i = 0; i < N + 2; i++) {
      const p = i < N ? (strips[i].level ? strips[i].level() || 0 : chan[i]) : mixPeak[i - N], to = clamp(DB(p) / 42 + 1, 0, 1), was = shownL[i]; shownL[i] = to > was ? damp(was, to, 60, dt) : damp(was, to, 9, dt); if (shownL[i] < 0.002) shownL[i] = 0;
      if (to >= hold[i]) { hold[i] = to; holdT[i] = 1.1; } else if ((holdT[i] -= dt) < 0) hold[i] = Math.max(0, hold[i] - dt * 0.5); uL[i] = shownL[i]; uP[i] = hold[i];
      if (i >= N) continue;
      const a = damp(needle[i], clamp((DB(p) + 36) / 37, 0, 1), 7.5, dt); needle[i] = a < 0.001 ? 0 : a; if (Math.abs(needle[i] - needleAt[i]) > 5e-4) { needleAt[i] = needle[i]; needles.put(i, stripX(i), 0.0042, GAUGE.z + GAUGE.h / 2 - 0.006, -gaugeAngle(needle[i])); }
      hot[i] = p > 0.89 ? 1 : Math.max(0, hot[i] - dt * 0.9); const h = Math.min(1, hot[i] * 2); if (h !== hotWas[i]) { hotWas[i] = h; lamps.color(i, h > 0.02 ? '#ff4a26' : '#7a2a1e').glow(i, h * 3); }
    }
  };

  // ---- the screens ----
  const paintNames = () => { let k = sel + '|'; for (const s of strips) k += s.name() + (s.get('mute') ? '-' : '') + '|'; names.paint(k, (x, w, h) => { const cw = w / N; strips.forEach((s, i) => { const quiet = s.get('mute'); x.fillStyle = quiet ? '#4a3d3c' : s.color; x.beginPath(); x.roundRect(i * cw + cw * 0.030, h * 0.07, cw * 0.94, h * 0.86, h * 0.16); x.fill(); if (i === sel) { x.strokeStyle = '#fff6e0'; x.lineWidth = h * 0.07; x.stroke(); } const t = s.name().toUpperCase(), fits = (l, z) => { x.font = `700 ${z}px ${FONT}`; return l.every((q) => x.measureText(q).width < cw * 0.90); }; x.fillStyle = quiet ? '#cdb9a4' : INK; x.textAlign = 'center'; x.textBaseline = 'middle';
    let l = [t], z = h * 0.50; if (!fits(l, h * 0.44) && t.includes(' ')) { const at = [...t.matchAll(/ /g)].map((m) => m.index).sort((p, q) => Math.abs(p - t.length / 2) - Math.abs(q - t.length / 2))[0]; l = [t.slice(0, at), t.slice(at + 1)]; z = h * 0.455; } while (!fits(l, z) && z > 6) z *= 0.96; l.forEach((q, k) => x.fillText(q, (i + 0.5) * cw, h * (l.length === 1 ? 0.535 : 0.315 + k * 0.41))); }); }); };
  const paintSmall = () => { const m = mixOf(book.mix); if (told && left > 0) small.show([[told.label.toUpperCase(), 0.5, told.unit === null ? 0.27 : 0.23, 0.30, 'center', '#e6b98a'], [told.text, 0.5, told.unit === null ? 0.68 : 0.57, 0.40, 'center', '#ffe9cc']], told.unit); else small.show([[book.before ? 'BEFORE: WITHOUT MIXING' : 'STARTING MIX', 0.5, 0.27, 0.27, 'center', '#e6b98a'], [book.before ? 'PRESS AFTER FOR YOUR MIX' : m.name + (book.touched ? ' + YOURS' : ''), 0.5, 0.68, 0.38, 'center']]); };
  // far away: a few big words. Close: the whole loudness meter
  const paintBig = () => {
    const close = lean?.who === 'loudness', k = meter ? meter.now : 'none'; if (drawn === k && big.close === close) return; const wait = level === 'low' ? 0.25 : 0.095; if (big.close === close && drawn && time - drawnAt < wait) return; drawn = k; drawnAt = time; big.close = close;
    const x = big.c.getContext('2d'), w = big.c.width, h = big.c.height; big.t.needsUpdate = true; if (close && meter) { drawMeter(x, w, h, meter); return; }
    const u = h / 540, SOFT = '#e0bfa6', C = { good: '#3fd0bd', near: '#ffc15a', over: '#ff7359', soft: '#fdeedd' }, t = (s, a, b, z, c, al = 'left', fw = 700) => { x.font = `${fw} ${z * u}px ${FONT}`; x.fillStyle = c; x.textAlign = al; x.textBaseline = 'alphabetic'; x.fillText(s, a * u, b * u); };
    const p = meter?.peaks, a = meter ? advice(meter) : { text: 'No sound yet', tone: 'soft' }, v = meter ? verdict(meter.now, meter.target) : a, live = p ? p.live : -Infinity;
    x.fillStyle = '#1b100e'; x.fillRect(0, 0, w, h); t('LEVEL NOW', 40, 82, 44, SOFT); x.textBaseline = 'alphabetic'; lamp(x, 414 * u, 34 * u, 286 * u, 64 * u, p?.over > 0, FONT);
    t(decibel(live), 540, 272, 200, C[zone(live)], 'right'); t('dB', 560, 272, 64, SOFT); wrap(x, a.text, 740 * u, `600 ${50 * u}px ${FONT}`).forEach((s, i) => t(s, 40, 352 + i * 56, 50, a.tone === 'over' ? C.over : '#fdeedd', 'left', 600));
    t('Whole song ' + (meter ? number(meter.now.integrated, 0) : '\u2013') + ' LUFS', 40, 498, 40, C[v.tone], 'left', 600); t('Aim ' + number(goal().lufs, 0), 500, 498, 40, SOFT, 'left', 600);
    for (const i of [0, 1]) { const bx = 760 + i * 92; levelBar(x, bx * u, 34 * u, 76 * u, 420 * u, p ? (i ? p.right : p.left) : -Infinity, p ? (i ? p.topRight : p.topLeft) : -Infinity, { upright: true, r: 8 * u }); t('LR'[i], bx + 38, 500, 38, SOFT, 'center'); }
  };

  const desk = {
    name: info.name, info, group, panel, bridge, controls, by, kit, book, strips, whole, camera, stand, hands, tall: top, running: false, levels, start() {}, plug() {}, repeats: ['ArrowUp', 'ArrowDown'],
    /** Boxes to walk around, for a holder that stands at p. */
    solids(S, p = PLACE) { S.box(p.x, p.z, W + 0.09, 0.82, p.rot, 0, 1.2); }, width: W,
    press(id) {
      const c = by[id]; if (!c) return; book.begin(); desk.busy = true; c.held = true; c.down = Math.max(c.down || 0, 0.6); touchIt(c); const again = lastId === id && time - lastAt < 0.38 && moved < 4; lastId = id; lastAt = time; moved = 0; pull = 0;
      if (c.act) { c.act(c); if (c.k) say(`${c.who === 'whole' ? '' : c.s.name() + ': '}${c.label}`, c.k.steps[c.s.get(c.what)]); return; }
      if (again) { book.set(c.who, c.what, c.s.start(c.what)); c.raw = undefined; lastId = ''; tell(c); return; }
      if (c.kind === 'slider' && c.hz !== undefined) { const u = 0.5 - c.hz / c.travel; if (Math.abs(u - c.get()) * c.travel > 0.015) c.put(clamp(u, 0, 1)); } tell(c);
    },
    release(id) { const c = by[id]; if (!c?.held) return; if (c.k?.steps && c.kind === 'knob' && moved < 4 && lastId === id) { const v = c.s.get(c.what); book.set(c.who, c.what, v >= c.k.max ? c.k.min : v + 1); tell(c); } c.held = false; c.hz = undefined; if (desk.busy) { desk.busy = false; book.end(); } },
    letGo() { for (const c of controls) c.held = false; if (desk.busy) { desk.busy = false; book.end(); } },
    stop() { desk.letGo(); lean = null; },
    turn(id, amount, dx = 0, dy = 0) {
      const c = by[id]; if (!c?.get) return; moved += Math.abs(dx) + Math.abs(dy) || Math.abs(amount) * 190; pull += Math.abs(dy); if (moved < 2) return; const now = c.get(); if (c.raw === undefined || c.rawOf !== now) c.raw = now; touchIt(c);
      const px = (globalThis.innerHeight || 800) / (2 * Math.tan(camera.fov * Math.PI / 360) * Math.hypot(camera.eye[1] - camera.look[1], camera.eye[2] - camera.look[2])); // pixels per metre as the desk is seen now
      c.raw = clamp(c.raw + (c.kind === 'slider' ? -dy / (c.travel * px) : amount * (c.k.steps ? 1.3 : 1)), 0, 1); c.put(c.raw); c.rawOf = c.get(); tell(c);
    },
    /** The mouse is over this control (or over none): its tip shows at the bottom. */
    over(id) { hover = id ? by[id] : null; },
    key(code, down) {
      const s = strips[Math.max(0, sel)], n = /^Digit([1-9])$/.exec(code); if (n) { if (down && strips[n[1] - 1]) { sel = n[1] - 1; touched = by[strips[sel].id + '.volume']; touch = 5; tell(touched); } return !!strips[n[1] - 1]; }
      const P = { KeyM: s.id + '.mute', KeyO: s.id + '.solo', KeyR: s.id + '.fresh', KeyL: s.id + '.look', KeyB: book.before && down ? 'after' : 'before', KeyZ: 'undo', KeyY: 'redo', KeyC: lean ? idOf(lean.who) : s.id + '.name' }[code];
      if (code === 'ArrowLeft' || code === 'ArrowRight') { if (down) { sel = clamp(sel + (code === 'ArrowRight' ? 1 : -1), 0, N - 1); touched = by[strips[sel].id + '.volume']; touch = 5; tell(touched); if (lean && strips.some((q) => q.id === lean.who)) lean = { who: strips[sel].id }; } return true; }
      if (code === 'ArrowUp' || code === 'ArrowDown') { if (down) { const c = by[s.id + '.volume']; sel = Math.max(0, sel); c.put(clamp(c.get() + (code === 'ArrowUp' ? 0.02 : -0.02), 0, 1)); touchIt(c); tell(c); } return true; }
      if (!P || !by[P]) return false; if (down) desk.press(P); else { for (const c of controls) if (c.held) desk.release(c.id); } return P;
    },
    get hint() { const c = hover || (touch > 0 ? touched : null); if (!c) return lean ? 'Press the lit name again to step back. Drag to turn, double click puts a control back. Leave: Esc' : 'Drag to turn, double click puts a control back. Press a name to come closer. Keys: 1 to ' + Math.min(9, N) + ' and arrows, M mute, O solo, B before, Z undo. Leave: Esc'; return `${c.label}${c.get ? ': ' + shown(c) : ''}. ${c.tip}`; },
    get telling() { return left > 0 ? told : null; }, get lean() { return lean?.who || null; }, set lean(who) { lean = who ? { who } : null; },
    data: () => book.data(), load(d) { desk.letGo(); book.load(d); }, setQuality(q) { level = q; }, chan, get catching() { return catching; }, mixPeak, needle, shownL, autoDb, small, names, big,
    /** Once per picture. eye = where the camera is (world), so a desk nobody is near costs almost nothing. */
    update(dt, eye = null) {
      time += dt; touch -= dt; left -= dt; let near = true; if (eye) { group.getWorldPosition(P3); const d = P3.distanceTo(eye); near = d < 9; if (d > 13) return; }
      for (let i = 0; i < marked.length; i++) { const c = marked[i], u = (c.s.start(c.what) - c.k.min) / (c.k.max - c.k.min); if (u !== startWas[i]) { startWas[i] = u; const a = (u * 270 - 135) * Math.PI / 180, r = c.set.name === 'large' ? 0.0262 : KR + 0.0040; dots.put(i, c.x + Math.sin(a) * r, 0.0006, c.z - Math.cos(a) * r, 0, c.set.name === 'large' ? 1.25 : 1, 1, c.set.name === 'large' ? 1.25 : 1); } }
      kit.update(dt); meters(dt); paintNames(); paintSmall(); if (near) paintBig(); reach(dt);
      const v = view(); for (let k = 0; k < 3; k++) { camera.eye[k] = damp(camera.eye[k], v.eye[k], 7, dt); camera.look[k] = damp(camera.look[k], v.look[k], 7, dt); }
    },
  };
  const idOf = (who) => (who === 'loudness' ? 'loudness' : who === 'whole' ? 'info' : who + '.name');
  desk.update(1); return desk;
}
/** Small dB numbers beside a light bar; 0 is the ceiling. */
function scaleOf(p, x, F) { for (const v of [0, -6, -12, -24, -36]) p.text(number(v, 0), x, F.z + F.travel * (0.5 - (v + 42) / 42) + (v ? 0 : 0.003), 0.0062, '#cbb294', { sp: 0, w: 600, align: 'right' }); }
const P3 = new T.Vector3(), MF = { x: 0.152, z: 0.1930, travel: 0.248 }, ML = { x: 0.200 };
const mainAt = (i, MX) => (i < 3 ? [MX - 0.150 + i * 0.150, -0.2930] : [MX - 0.078 + (i - 3) * 0.156, -0.1930]);
function wrap(x, text, w, font) { x.font = font; const out = ['']; for (const s of text.split(' ')) { const t = out.at(-1) ? out.at(-1) + ' ' + s : s; if (x.measureText(t).width > w && out.at(-1)) out.push(s); else out[out.length - 1] = t; } return out; }
/** The faces of the gauges: warm paper, a scale, three words. */
function gaugeSheet(n) {
  const K = 1900, cw = SW * K, h = GAUGE.h * K, c = canvas(Math.round(cw * n), Math.round(h), (x) => {
    x.fillStyle = '#120d0f'; x.fillRect(0, 0, cw * n, h);
    for (let i = 0; i < n; i++) {
      const w = GAUGE.w * K, cx = (i + 0.5) * cw, cy = h - 0.006 * K, r = GAUGE.reach * K, g = x.createRadialGradient(cx, h * 1.05, h * 0.1, cx, h * 0.8, h * 1.05); g.addColorStop(0, '#ffe9b4'); g.addColorStop(0.7, '#f3cf8c'); g.addColorStop(1, '#c98f4c'); x.fillStyle = g; x.beginPath(); x.roundRect(cx - w / 2, 0, w, h, 8); x.fill();
      const a = (v) => gaugeAngle(v) - Math.PI / 2, arc = (v0, v1, q, t, col) => { x.strokeStyle = col; x.lineWidth = t * K; x.beginPath(); x.arc(cx, cy, r * q, a(v0), a(v1)); x.stroke(); }; arc(0, 0.76, 1.03, 0.0016, '#2a1a14'); arc(0.76, 1, 1.05, 0.0050, '#c8321c');
      for (let k = 0; k <= 20; k++) { const v = k / 20, m = k % 5 === 0, q0 = 1.03, q1 = m ? 1.15 : 1.09; x.strokeStyle = v > 0.77 ? '#c8321c' : '#2a1a14'; x.lineWidth = (m ? 0.0016 : 0.0009) * K; x.beginPath(); x.moveTo(cx + Math.cos(a(v)) * r * q0, cy + Math.sin(a(v)) * r * q0); x.lineTo(cx + Math.cos(a(v)) * r * q1, cy + Math.sin(a(v)) * r * q1); x.stroke(); }
      x.textAlign = 'center'; x.textBaseline = 'middle'; const word = (t, v, q, z, col) => { x.save(); x.translate(cx + Math.cos(a(v)) * r * q, cy + Math.sin(a(v)) * r * q); x.rotate(gaugeAngle(v)); x.font = `700 ${z * K}px ${FONT}`; x.fillStyle = col; x.fillText(t, 0, 0); x.restore(); }; word('SOFT', 0.15, 0.82, 0.0112, '#2a1a14'); word('GOOD', 0.51, 0.82, 0.0112, '#2a1a14'); word('HOT', 0.885, 0.82, 0.0112, '#b32a16');
    }
  }); return toTex(c, { repeat: false });
}
// What fills a strip that has no knobs up there: a picture of the thing it belongs to.
const ART = {
  cables(p, x, z) { // sockets and hanging cables
    const S = [[-1, -0.150], [0, -0.150], [1, -0.150], [-1, -0.045], [0, -0.045], [1, -0.045], [-1, 0.060], [0, 0.060], [1, 0.060]].map(([a, b]) => [x + a * 0.045, z + b]);
    for (const [a, b] of S) { p.field(a, b, 0.026, 0.026, 0.013, '#c9b48a'); p.field(a, b, 0.016, 0.016, 0.008, '#0d0a0c'); }
    [[0, 5, '#ff8a4c', 0.07], [1, 3, '#5fc9b8', 0.05], [2, 7, '#f2c14e', 0.075], [4, 8, '#b99bff', 0.045], [6, 1, '#ff7fae', 0.06]].forEach(([f, t, c, d]) => { const [a, b] = S[f], [a2, b2] = S[t], g = p.x; for (const [w, col] of [[0.0092, 'rgba(0,0,0,.45)'], [0.0068, c]]) { g.strokeStyle = col; g.lineWidth = p.S(w); g.lineCap = 'round'; g.beginPath(); g.moveTo(p.X(a), p.Z(b)); g.bezierCurveTo(p.X(a), p.Z(b + d + 0.03), p.X(a2), p.Z(Math.max(b, b2) + d + 0.03), p.X(a2), p.Z(b2)); g.stroke(); } p.field(a, b, 0.011, 0.011, 0.0055, c); p.field(a2, b2, 0.011, 0.011, 0.0055, c); });
  },
  pedals(p, x, z) { // four little boxes with a foot switch
    [['#e0a04a', -1, -1], ['#58b3a2', 1, -1], ['#d97a94', -1, 1], ['#7f9fe0', 1, 1]].forEach(([c, a, b]) => { const X = x + a * 0.036, Z = z - 0.040 + b * 0.068; p.field(X + 0.002, Z + 0.004, 0.056, 0.112, 0.008, 'rgba(0,0,0,.45)'); p.field(X, Z, 0.056, 0.112, 0.008, c); for (const k of [-1, 0, 1]) { p.field(X + k * 0.0165, Z - 0.038, 0.0125, 0.0125, 0.0063, '#1b1518'); p.line(X + k * 0.0165, Z - 0.038, X + k * 0.0165 + 0.003, Z - 0.0425, CREAM, 0.0012); } p.field(X, Z - 0.012, 0.040, 0.018, 0.003, 'rgba(20,12,14,.55)'); p.field(X, Z + 0.012, 0.007, 0.007, 0.0035, '#ff5a3a'); p.field(X, Z + 0.034, 0.018, 0.018, 0.009, '#e8dcc2'); p.field(X, Z + 0.034, 0.011, 0.011, 0.0055, '#a99c86'); });
  },
};
