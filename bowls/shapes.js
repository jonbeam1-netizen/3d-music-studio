// What the table of the singing bowls is made of: the table itself, seven sets of bowls, the water and the sticks. All drawn in code.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, extrude, lathe } from '../core/geo.js';
import { canvas, toTex } from '../core/textures.js';
import { TAU, rng } from '../core/util.js';
import { once, printed } from '../gear/parts.js';
import { turn, SEATS } from '../tables/station.js';
import { BOWL, CENTER, CONTROLS, CUSHION, PLATE, R, SHOW, TOP } from './plan.js';
import { COLORS } from './sets.js';

const WALNUT = '#6b4128', DARK = '#3d2418', BRASS = '#c99a4c';
/** The outline of a control plate: straight towards the bowls, round towards the player. */
function plateShape() {
  const s = new T.Shape(), { z0, r, side } = PLATE, a = z0 - side; let first = true; const go = (x, z) => { if (first) s.moveTo(x, -z); else s.lineTo(x, -z); first = false; };
  // where the side line x = z - side meets the arc
  const zz = (side + Math.sqrt(2 * r * r - side * side)) / 2, xx = zz - side, end = Math.atan2(xx, zz); go(-a, z0); go(a, z0); for (let i = 0; i <= 24; i++) { const g = end - 2 * end * i / 24; go(Math.sin(g) * r, Math.cos(g) * r); } s.closePath(); return s;
}
export function body(materials) {
  const B = new Batch(), g = new T.Group();
  // the top: a thick walnut disc with a brass ring let in, and a soft edge
  B.add('lacquer', lathe([[0, TOP - 0.004], [0.30, TOP - 0.004], [R - 0.016, TOP - 0.004], [R - 0.004, TOP - 0.007], [R, TOP - 0.016], [R, TOP - 0.034], [R - 0.008, TOP - 0.043], [R - 0.05, TOP - 0.050], [0.16, TOP - 0.056]].reverse(), 72), { c: WALNUT });
  B.add('metal', lathe([[R - 0.0125, TOP - 0.0045], [R - 0.0125, TOP - 0.0022], [R - 0.0065, TOP - 0.0022], [R - 0.0065, TOP - 0.0050]].reverse(), 72), { c: BRASS });
  B.add('metal', lathe([[0.3765, TOP - 0.0045], [0.3765, TOP - 0.0022], [0.3715, TOP - 0.0022], [0.3715, TOP - 0.0045]], 72), { c: BRASS });
  // four plates, four cushions, the pegs the sticks lie on
  const plate = extrude(plateShape(), 0.007, 0.0022, 4, 2).rotateX(-Math.PI / 2); for (const a of SEATS) B.add('satin', plate, { p: [0, TOP + 0.0036, 0], r: [0, a, 0], c: '#2b1c26' });
  BOWL.forEach((r, i) => { const [x, z] = CENTER[i]; B.add('knit', lathe([[r * 0.30, 0.001], [r * 0.86, 0.000], [r * 0.99, 0.008], [r * 0.96, 0.018], [r * 0.80, 0.0245], [r * 0.40, 0.022]], 40), { p: [x, TOP - 0.004, z], c: COLORS[i], uv: [0.3, 0.3, 0, 0] }); for (let k = 0; k < 4; k++) { const t = turn([0, 0, r * 0.985], k * Math.PI / 2 + Math.PI / 4); B.add('metal', new T.SphereGeometry(0.0055, 10, 8), { p: [x + t[0], TOP + 0.006, z + t[2]], c: BRASS }); } });
  for (const a of SEATS) for (const d of [0.385, 0.525]) { const p = turn([d * Math.SQRT1_2, TOP, d * Math.SQRT1_2], a); B.add('metal', cyl(0.010, 0.012, 0.006, 16), { p: [p[0], TOP - 0.001, p[2]], c: BRASS }); for (const s of [-1, 1]) { const q = turn([d * Math.SQRT1_2 + s * 0.0105, TOP + 0.008, d * Math.SQRT1_2 - s * 0.0105], a); B.add('metal', cyl(0.0026, 0.0032, 0.018, 8), { p: q, c: BRASS }); } }
  // below: a turned foot, a round shelf with a jug, a folded cloth and spare cushions
  B.add('lacquer', lathe([[0.285, 0], [0.300, 0.008], [0.298, 0.026], [0.235, 0.044], [0.115, 0.066], [0.078, 0.100], [0.070, 0.150], [0.092, 0.200], [0.108, 0.245], [0.092, 0.300], [0.066, 0.360], [0.062, 0.480], [0.082, 0.560], [0.140, 0.640], [0.235, 0.688], [0.245, 0.700]], 44), { c: DARK });
  B.add('metal', lathe([[0.112, 0.238], [0.116, 0.245], [0.112, 0.252]], 40), { c: BRASS }); B.add('metal', lathe([[0.066, 0.352], [0.072, 0.359], [0.066, 0.366]], 32), { c: BRASS });
  // the little moon in the middle sits in a brass ring
  B.add('metal', lathe([[0.066, -0.004], [0.079, 0.000], [0.080, 0.008], [0.071, 0.012], [0.066, 0.010]], 44), { p: [0, TOP - 0.002, 0], c: BRASS });
  B.build(materials, g); return g;
}

// ---- the plates: what is printed on them ----
export const plateGeo = () => new T.PlaneGeometry(PLATE.w, PLATE.d).rotateX(-Math.PI / 2).translate(0, 0, PLATE.z);
export const print = (K) => once('bowls print' + K, () => printed(PLATE.w, PLATE.d, (p) => {
  const z = (v) => v - PLATE.z, ink = '#f6e8cc', soft = '#c9b497', field = (x0, x1, a, b, c) => p.field((x0 + x1) / 2, z((a + b) / 2), x1 - x0, b - a, 0.009, c);
  field(-0.353, -0.094, 0.391, 0.4435, '#4a2f3d'); field(-0.083, 0.253, 0.391, 0.4435, '#3b3052'); field(-0.339, 0.049, 0.451, 0.5125, '#4d3626'); field(0.062, 0.271, 0.451, 0.5125, '#1f4450'); field(0.279, 0.333, 0.451, 0.5125, '#3b3052'); field(-0.212, 0.063, 0.5175, 0.5745, '#523028'); field(0.068, 0.213, 0.5175, 0.5745, '#303a52');
  for (const s of Object.values(SHOW)) p.field(s.x, z(s.z), s.w + 0.006, s.d + 0.006, 0.006, '#120b10');
  for (const c of CONTROLS) if (c.kind === 'knob') { p.ticks(c.x, z(c.z), c.r + 0.0012, 10, soft, { big: 5, len: 0.0018, more: 0.0012, t: 0.0008 }); if (c.print) p.text(c.print, c.x, z(c.z + 0.0245), 0.0088, ink, { sp: 0.2 }); }
  p.text('BOWLS', SHOW.set.x, z(SHOW.set.z + 0.0235), 0.0088, ink, { sp: 1 }); p.text('STICK', SHOW.stick.x, z(SHOW.stick.z + 0.0235), 0.0088, ink, { sp: 1 }); p.text('WATER IN THE BOWLS', 0.167, z(CONTROLS.find((c) => c.id === 'water1').z + 0.0245), 0.0088, '#a8e2ee', { sp: 0.8 });
}, K));
/** Words that change (the names of sound, bowls and stick) are drawn over it; the same for all four seats. */
export class Words {
  constructor(K) { this.K = K; this.c = canvas(Math.round(PLATE.w * K), Math.round(PLATE.d * K)); this.t = toTex(this.c, { repeat: false }); this.was = ''; }
  show(list) { // [{ x, z, w, d, text, color }]
    const key = JSON.stringify(list); if (key === this.was) return; this.was = key; const K = this.K, x = this.c.getContext('2d'); x.clearRect(0, 0, this.c.width, this.c.height); x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const s of list) { let h = s.d * 0.62 * K; do { x.font = `700 ${h}px "Trebuchet MS","Segoe UI",sans-serif`; h *= 0.96; } while (x.measureText(s.text).width > s.w * K * 0.93); x.fillStyle = s.color; x.fillText(s.text, (s.x + PLATE.w / 2) * K, (s.z - PLATE.z + PLATE.d / 2) * K + h * 0.06); } this.t.needsUpdate = true;
  }
}

// ---- seven sets of bowls ----
const round = (list) => list.map(([x, y]) => [x, y]);
/** Outside up, over the rim, inside down. For a rim of radius 1; heights in metres. */
const wall = (out, thick, inner = 0.55) => { const lip = out.at(-1), back = []; for (let i = out.length - 1; i > 0; i--) { const [r, y] = out[i]; back.push([Math.max(0.01, r - thick), i === out.length - 1 ? y : y]); } return round([...out, [lip[0] - thick * 0.25, lip[1] + thick * 0.045], [lip[0] - thick * 0.75, lip[1] + thick * 0.045], ...back, [inner, out[1][1] + 0.006], [0.001, out[1][1] + 0.005]]); };
const PROFILE = [
  wall([[0.001, 0], [0.50, 0], [0.72, 0.010], [0.90, 0.030], [0.985, 0.055], [1, 0.076], [1.01, 0.086]], 0.075),
  wall([[0.001, 0], [0.58, 0], [0.62, 0.004], [0.80, 0.012], [0.955, 0.032], [1.0, 0.052], [0.985, 0.066], [1.02, 0.074]], 0.055),
  [[0.001, 0], [0.52, 0], [0.55, 0.002], [0.30, 0.007], [0.075, 0.014], [0.062, 0.030], [0.10, 0.038], [0.45, 0.046], [0.78, 0.062], [0.95, 0.084], [0.99, 0.104], [0.985, 0.118], [0.965, 0.118], [0.965, 0.104], [0.925, 0.085], [0.76, 0.065], [0.44, 0.050], [0.001, 0.045]],
  wall([[0.001, 0], [0.70, 0], [0.88, 0.006], [0.97, 0.020], [1.0, 0.040], [1.0, 0.098]], 0.075, 0.6),
  [[0.001, 0], [0.93, 0], [0.96, 0.002], [0.96, 0.006], [0.93, 0.009], ...Array.from({ length: 9 }, (_, i) => [0.945 + (i % 2 ? 0.024 : 0), 0.017 + i * 0.0072]), [0.95, 0.080], [0.975, 0.088], [1.0, 0.092], [0.975, 0.0945], [0.93, 0.090], [0.92, 0.010], [0.001, 0.008]],
  wall([[0.001, 0], [0.42, 0], [0.55, 0.008], [0.78, 0.026], [0.93, 0.050], [1.0, 0.074], [1.03, 0.080]], 0.05),
  wall([[0.001, 0], [0.40, 0], [0.62, 0.008], [0.83, 0.024], [0.96, 0.048], [1.0, 0.068], [0.985, 0.084]], 0.09),
];
/** Where the water lies (height, radius) with nothing and with much in it. */
export const WATER = [[0.016, 0.62, 0.070, 0.90], [0.012, 0.62, 0.060, 0.91], [0.054, 0.45, 0.106, 0.945], [0.016, 0.82, 0.084, 0.915], [0.018, 0.905, 0.082, 0.915], [0.016, 0.52, 0.066, 0.90], [0.016, 0.52, 0.066, 0.86]];
const picture = (name, w, h, draw, o) => once('bowls ' + name, () => { const t = toTex(canvas(w, h, draw), o); return t; });
const dents = () => picture('dents', 512, 256, (x, w, h) => { const r = rng(5); x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const a = r() * w, b = r() * h, s = 9 + r() * 12, g = x.createRadialGradient(a, b, 0, a, b, s); g.addColorStop(0, 'rgba(70,70,70,.55)'); g.addColorStop(0.75, 'rgba(150,150,150,.28)'); g.addColorStop(1, 'rgba(128,128,128,0)'); x.fillStyle = g; for (const o of [0, w, -w]) { x.beginPath(); x.arc(a + o, b, s, 0, TAU); x.fill(); } } }, { srgb: false });
const paint = {
  0: () => picture('bronze', 512, 256, (x, w, h) => { const r = rng(8); x.fillStyle = '#b07a3e'; x.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { x.fillStyle = r() < 0.5 ? 'rgba(70,40,22,.10)' : 'rgba(240,190,110,.10)'; x.beginPath(); x.ellipse(r() * w, r() * h, 12 + r() * 50, 6 + r() * 18, 0, 0, TAU); x.fill(); } x.fillStyle = 'rgba(40,22,14,.45)'; x.fillRect(0, h * 0.37, w, 3); x.fillRect(0, h * 0.40, w, 2); }),
  1: () => picture('temple', 1024, 256, (x, w, h) => { x.fillStyle = '#d9a650'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(80,42,14,.75)'; x.lineWidth = 3; for (const y of [0.24, 0.40]) { x.beginPath(); x.moveTo(0, h * y); x.lineTo(w, h * y); x.stroke(); } for (let i = 0; i < 24; i++) { const a = (i + 0.5) / 24 * w; for (let k = -2; k <= 2; k++) { x.beginPath(); x.ellipse(a + k * 6, h * 0.32 + Math.abs(k) * 2, 4, 15 - Math.abs(k) * 3, k * 0.32, 0, TAU); x.stroke(); } x.beginPath(); x.arc((i / 24) * w, h * 0.32, 4, 0, TAU); x.fillStyle = 'rgba(80,42,14,.75)'; x.fill(); } }),
  4: () => picture('tin', 1024, 256, (x, w, h) => { const r = rng(12); x.fillStyle = '#a9b0ac'; x.fillRect(0, 0, w, h); x.fillStyle = '#4f8f6e'; x.fillRect(0, h * 0.10, w, h * 0.36); x.fillStyle = '#efe3c0'; for (let i = 0; i < 20; i++) { const a = (i + 0.5) / 20 * w; x.beginPath(); x.moveTo(a, h * 0.15); x.quadraticCurveTo(a + 22, h * 0.30, a, h * 0.40); x.quadraticCurveTo(a - 22, h * 0.30, a, h * 0.15); x.fill(); } for (let i = 0; i < 190; i++) { x.fillStyle = r() < 0.6 ? 'rgba(130,72,38,.30)' : 'rgba(190,196,190,.55)'; x.beginPath(); x.ellipse(r() * w, r() * h, 2 + r() * 12, 1 + r() * 7, r() * 3, 0, TAU); x.fill(); } }),
  5: () => picture('sea', 1024, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h * 0.5); g.addColorStop(0, '#7fd3c6'); g.addColorStop(0.35, '#1f7f8a'); g.addColorStop(1, '#0f3347'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.lineWidth = 4; for (let k = 0; k < 6; k++) { x.strokeStyle = `rgba(210,250,240,${0.30 - k * 0.04})`; x.beginPath(); for (let i = 0; i <= 256; i++) { const a = i / 256 * w, y = h * (0.07 + k * 0.06) + 7 * Math.sin(i / 256 * TAU * 12 + k * 1.3); x[i ? 'lineTo' : 'moveTo'](a, y); } x.stroke(); } }),
  6: () => picture('planet', 1024, 256, (x, w, h) => { const r = rng(21); x.fillStyle = '#2a1c48'; x.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { x.fillStyle = ['rgba(150,90,210,.35)', 'rgba(255,120,180,.24)', 'rgba(70,110,220,.30)', 'rgba(20,10,40,.4)'][i % 4]; const y = r() * h * 0.55, t = 3 + r() * 12; x.beginPath(); x.moveTo(0, y); for (let k = 0; k <= 32; k++) x.lineTo(k / 32 * w, y + 4 * Math.sin(k / 32 * TAU * 3 + i)); for (let k = 32; k >= 0; k--) x.lineTo(k / 32 * w, y + t + 4 * Math.sin(k / 32 * TAU * 2 + i * 2)); x.fill(); } for (let i = 0; i < 130; i++) { x.fillStyle = `rgba(255,240,255,${0.3 + r() * 0.6})`; x.fillRect(r() * w, r() * h, 2, 2); } }),
};
/** Thin glass: hardly there in the middle, bright at its edges. */
function glass(color, thin) {
  const m = new T.MeshStandardMaterial({ color, roughness: 0.06, metalness: 0, transparent: true, opacity: 1, side: T.DoubleSide, depthWrite: false, envMapIntensity: 1.6 });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float edge = 1.0 - abs(dot(normal, normalize(vViewPosition))); diffuseColor.a = ${thin.toFixed(2)} + 0.75 * pow(edge, 2.2) + clamp(dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(0.5)), 0.0, 0.6);\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'bowl glass' + thin; return m;
}
const MATERIAL = [
  () => new T.MeshStandardMaterial({ map: paint[0](), bumpMap: dents(), bumpScale: 2.4, metalness: 0.80, roughness: 0.38, envMapIntensity: 2.0, emissive: '#5a3412', emissiveMap: paint[0](), emissiveIntensity: 0.35 }),
  () => new T.MeshStandardMaterial({ map: paint[1](), metalness: 0.85, roughness: 0.22, envMapIntensity: 2.1, emissive: '#6a4416', emissiveMap: paint[1](), emissiveIntensity: 0.35 }),
  () => glass('#cdeef4', 0.10),
  () => { const m = glass('#dfe7ff', 0.66); m.roughness = 0.55; m.emissive.set('#7d93d8'); m.emissiveIntensity = 0.32; m.depthWrite = true; return m; },
  () => new T.MeshStandardMaterial({ map: paint[4](), metalness: 0.45, roughness: 0.52, envMapIntensity: 1.1 }),
  () => new T.MeshStandardMaterial({ map: paint[5](), metalness: 0.05, roughness: 0.16, envMapIntensity: 1.4 }),
  () => new T.MeshStandardMaterial({ map: paint[6](), metalness: 0.35, roughness: 0.20, envMapIntensity: 1.5 }),
];
/** One set of four: made when it is first looked at. */
export function bowlSet(n) {
  const g = new T.Group(), geo = lathe(PROFILE[n], 56), uv = geo.attributes.uv, pos = geo.attributes.position; geo.computeVertexNormals(); { const N = geo.attributes.normal, c = PROFILE[n].length; for (let j = 0; j < c; j++) { const a = j, b = 56 * c + j, v = new T.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } }
  // pictures run round the bowl, and from the rim down on both sides
  { const q = PROFILE[n], c = q.length, rim = q.reduce((b, v, i) => (v[1] > q[b][1] ? i : b), 0), way = [0]; for (let i = 1; i < c; i++) way.push(way[i - 1] + Math.hypot((q[i][0] - q[i - 1][0]) * 0.125, q[i][1] - q[i - 1][1])); for (let i = 0; i < pos.count; i++) uv.setY(i, 1 - Math.abs(way[i % c] - way[rim]) / 0.24); }
  const m = new T.InstancedMesh(geo, MATERIAL[n](), 4), M = new T.Matrix4(); BOWL.forEach((r, i) => m.setMatrixAt(i, M.makeScale(r, 1, r).setPosition(CENTER[i][0], CUSHION, CENTER[i][1]))); m.castShadow = n !== 2; m.receiveShadow = true; m.frustumCulled = false; if (n === 2) m.renderOrder = 3; g.add(m);
  if (n === 6) { const ring = new T.InstancedMesh(lathe([[1.06, 0], [1.17, 0.0025], [1.24, 0.0005], [1.17, -0.0012]], 56), new T.MeshStandardMaterial({ color: '#e2b8ff', metalness: 0.7, roughness: 0.3, side: T.DoubleSide }), 4); BOWL.forEach((r, i) => ring.setMatrixAt(i, M.compose(new T.Vector3(CENTER[i][0], CUSHION + 0.040, CENTER[i][1]), new T.Quaternion().setFromEuler(new T.Euler(0.10, 0.6 + i * 1.7, 0.10)), new T.Vector3(r * 0.985, 1, r * 0.985)))); ring.frustumCulled = false; ring.castShadow = true; g.add(ring); }
  return g;
}

// ---- things that move ----
/** Water in the four bowls: it trembles with the hum and makes rings after a strike. One draw for all four. */
export function water() {
  const geo = new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), g = new T.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, geo.attributes[k]); g.setAttribute('aN', new T.InstancedBufferAttribute(new Float32Array([0, 1, 2, 3]), 1));
  /** each bowl: how much it hums, how long ago it was struck, how hard, where the stick is */ const u = { uB: { value: [0, 1, 2, 3].map(() => new T.Vector4()) }, uT: { value: 0 }, uC: { value: new T.Color() } };
  const m = new T.MeshStandardMaterial({ color: '#1f7f95', roughness: 0.05, metalness: 0.1, envMapIntensity: 1.6, transparent: true, opacity: 0.66 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = 'attribute float aN; uniform vec4 uB[4]; varying vec4 vB; varying vec2 vQ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = uB[int(aN + 0.5)]; vQ = position.xz;');
    s.fragmentShader = 'varying vec4 vB; varying vec2 vQ; uniform float uT; uniform vec3 uC; float vH;\n' + `
      float high(vec2 q) { float r = length(q), a = atan(q.x, q.y), hum = vB.x * vB.x;
        float h = hum * pow(r, 3.0) * (0.55 + 0.45 * cos(4.0 * (a - vB.w))) * sin(30.0 * r + 9.0 * sin(uT * 3.1)) * cos(uT * 31.0 + 3.0 * a);
        h += hum * 0.5 * r * r * sin(22.0 * (r - uT * 0.55)); float t = vB.y * 1.9; h += vB.z * exp(-t * 0.9) * smoothstep(t + 0.10, t - 0.05, 1.0 - r) * sin(26.0 * (r + t)); return h; }\n` + s.fragmentShader.replace('#include <normal_fragment_maps>', `
      { float e = 0.012, h = high(vQ); vH = h; vec2 d = vec2(high(vQ + vec2(e, 0.0)) - h, high(vQ + vec2(0.0, e)) - h) / e * 0.034; vec3 up = normalize((viewMatrix * vec4(-d.x, 1.0, -d.y, 0.0)).xyz); normal = up; }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uC * (0.05 + 0.55 * vB.x * (0.35 + smoothstep(0.15, 0.9, vH)) + 0.35 * vB.z * exp(-vB.y * 2.0) * smoothstep(0.2, 0.9, vH));');
  }; m.customProgramCacheKey = () => 'bowl water';
  const mesh = new T.InstancedMesh(g, m, 4); mesh.frustumCulled = false; mesh.renderOrder = 2; return { mesh, u };
}
/** Rings of light that run over the table top from every bowl that hums; where they meet they add up or cancel, as the tones do. */
export function ripples() {
  const u = { uL: { value: new T.Vector4() }, uP: { value: new T.Vector4() }, uA: { value: new T.Color() }, uZ: { value: new T.Color() }, uC: { value: CENTER.map(([x, z], i) => new T.Vector3(x, z, BOWL[i])) } };
  const m = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
    vertexShader: 'varying vec2 vQ; void main() { vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vQ; uniform vec4 uL, uP; uniform vec3 uA, uZ, uC[4];
      void main() { float s = 0.0, b = 0.0; for (int i = 0; i < 4; i++) { float d = length(vQ - uC[i].xy) - uC[i].z * 0.96, l = uL[i] * exp(-max(d, 0.0) * 5.5) * step(0.0, d); s += l * sin(d * 210.0 - uP[i]); b += l * exp(-max(d, 0.0) * 26.0); }
        float w = smoothstep(0.05, 1.0, s); vec3 c = mix(uZ, uA, clamp(s, 0.0, 1.0)) * (w * 0.75 + b * 0.5); c *= smoothstep(0.608, 0.590, length(vQ)); gl_FragColor = linearToOutputTexel(vec4(c, 1.0)); }` });
  const q = new T.Mesh(new T.CircleGeometry(R, 48).rotateX(-Math.PI / 2), m); q.position.y = TOP - 0.0030; q.renderOrder = 1; return { mesh: q, u };
}
/** Knobs in gear/parts.js are made for looking at from close by; here are 64 of them, so they are simpler. */
export function knob() {
  const B = new Batch(), r = 0.0142, h = 0.0165; B.add('a', lathe([[r, 0], [r, h * 0.16], [r * 0.86, h * 0.26], [r * 0.80, h * 0.92], [r * 0.74, h]], 16), { c: '#1c1418' }); B.add('a', new T.CircleGeometry(r * 0.76, 16).rotateX(-Math.PI / 2), { p: [0, h, 0], c: '#ffffff' });
  B.add('a', new T.BoxGeometry(0.0026, 0.0012, r * 0.95), { p: [0, h + 0.0002, -r * 0.42], c: '#1b1412' }); B.add('a', new T.BoxGeometry(0.0026, h * 0.5, 0.0022), { p: [0, h * 0.60, -r * 0.84], c: '#ffffff' }); const g = new T.Group(); B.build({ a: new T.MeshStandardMaterial() }, g, {}); return g.children[0].geometry;
}
/** The stick, in three parts along +y: the grip (0 to 0.13), a thin rod of length 1 to be stretched, the head (its middle at 0). */
export const stickParts = () => ({
  grip: lathe([[0, -0.052], [0.0090, -0.050], [0.0108, -0.040], [0.0100, 0.030], [0.0118, 0.060], [0.0092, 0.070], [0.0092, 0.078], [0, 0.078]], 16), rod: new T.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0),
  head: lathe([[0, -0.036], [0.0085, -0.034], [0.0125, -0.026], [0.0135, 0], [0.0125, 0.026], [0.0085, 0.034], [0, 0.036]], 18),
});
