// Furniture and small things. Every function adds shapes to the batch it is given, around the
// current origin, standing on y = 0 and facing +z.
import * as T from '../lib/three.module.min.js';
import { rbox, cyl, lathe, tube, rod, extrude, blob, V } from '../core/geo.js';
import { rng, lerp, smooth, TAU } from '../core/util.js';

export const WOOD = { walnut: '#a27550', dark: '#6e4c36', oak: '#d8b07c', honey: '#cb985f', red: '#96603f' };
const BRASS = '#c9974e', STEEL = '#9aa0a6', IRON = '#2c2b2d', CREAM = '#e6d5b4';

export const leafGeo = (() => {
  const cache = new Map();
  return (kind) => {
    if (cache.has(kind)) return cache.get(kind);
    const nu = kind === 'split' ? 22 : kind === 'heart' ? 5 : 8, nv = kind === 'split' ? 6 : 4;
    const g = new T.PlaneGeometry(1, 1, nv, nu), p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const v = p.getX(i) * 2, u = p.getY(i) + 0.5; // u: stem to tip, v: -1..1 across
      let w;
      if (kind === 'blade') w = 0.055 * Math.pow(1 - u, 0.45) * (0.75 + 0.6 * u);
      else if (kind === 'heart') w = 0.46 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 0.8);
      else if (kind === 'split') { w = 0.52 * Math.pow(Math.sin(Math.PI * Math.pow(u * 0.985 + 0.012, 0.6)), 0.75); const s = Math.round(u * nu); if (s % 4 === 2 && s > 3 && s < nu - 2) w *= Math.abs(v) > 0.6 ? 0.46 : 1; }
      else w = 0.24 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.85)), 0.8);
      const droop = kind === 'blade' ? 0.04 : 0.34, fold = kind === 'blade' ? 0.5 : 0.24;
      p.setXYZ(i, v * w, u - droop * 0.4 * u * u, -droop * u * u + Math.abs(v) * w * fold + (kind === 'blade' ? 0 : 0.03 * Math.sin(u * 14) * v * v));
      const k = (Math.abs(v) < 0.1 ? 1.45 : 0.88 + 0.2 * Math.abs(v)) * (kind === 'blade' ? 0.8 + 0.35 * Math.sin(u * 46 + v) ** 2 : 1);
      col.fill(k, i * 3, i * 3 + 3);
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.computeVertexNormals();
    cache.set(kind, g);
    return g;
  };
})();

export function pot(B, r, h, c = '#b5694a', mat = 'matte') {
  B.add(mat, lathe([[0, 0], [r * 0.72, 0], [r * 0.76, 0.01], [r, h * 0.86], [r * 1.06, h * 0.87], [r * 1.06, h], [r * 0.95, h], [r * 0.93, h * 0.88], [0, h * 0.88]], 24), { c });
  B.add('matte', cyl(r * 0.92, r * 0.92, 0.01, 20), { p: [0, h * 0.89, 0], c: '#2a1d15' });
}
const GREENS = ['#4d7a3a', '#5c8a43', '#3d6a38', '#6d9449'];
export const greens = []; // where big leaves are, for the camera
export function bigPlant(B, seed, { h = 1.5, n = 11, kind = 'split', size = 0.5, r = 0.2, potC, potM } = {}) {
  const R = rng(seed), ph = r * 1.75;
  pot(B, r, ph, potC, potM); const e = B.top.elements; greens.push([e[12], e[14], size * 0.9, e[13] + h * 0.35, e[13] + h + 0.1]);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R() * 0.5, t = (i + 1) / n, out = lerp(0.42, 0.10, t) * h * 0.62 + 0.05, y = ph + lerp(0.28, 1, t) * (h - ph) * R.range(0.9, 1.05);
    const tip = V(Math.sin(a) * out, y, Math.cos(a) * out);
    B.add('matte', tube([V(Math.sin(a) * 0.03, ph * 0.85, Math.cos(a) * 0.03), V(tip.x * 0.3, lerp(ph, y, 0.62), tip.z * 0.3), tip], 0.007, 8, 5), { c: '#6a7a3c' });
    const s = size * R.range(0.72, 1.1);
    const m = new T.Euler(lerp(1.15, 0.25, t) + R.range(-0.2, 0.2), a, R.range(-0.25, 0.25), 'YXZ');
    const q = new T.Quaternion().setFromEuler(m), e = new T.Euler().setFromQuaternion(q);
    B.add('leaf', leafGeo(kind), { p: tip, r: [e.x, e.y, e.z], s, c: R.pick(GREENS) });
  }
}
export function snakePlant(B, seed, { h = 0.7, r = 0.13, potC = CREAM } = {}) {
  const R = rng(seed); pot(B, r, r * 1.6, potC, 'gloss');
  for (let i = 0; i < 13; i++) { const a = R() * TAU, d = R() * r * 0.6; B.add('leaf', leafGeo('blade'), { p: [Math.sin(a) * d, r * 1.3, Math.cos(a) * d], r: [R.range(-0.16, 0.16), R() * TAU, R.range(-0.16, 0.16)], s: h * R.range(0.6, 1), c: R.pick(['#5d7f4a', '#4a6d40', '#7c9a58']) }); }
}
export function trailing(B, seed, { r = 0.09, strands = 7, len = 0.8, potC = '#d8cbb2', front = 0 } = {}) {
  const R = rng(seed); pot(B, r, r * 1.5, potC, 'gloss');
  const put = (p, s) => B.add('leaf', leafGeo('heart'), { p, r: [R.range(0.6, 1.5), R() * TAU, R.range(-0.4, 0.4)], s, c: R.pick(['#6c9a48', '#7fa953', '#568340']) });
  for (let i = 0; i < 16; i++) { const a = R() * TAU, d = R.range(0.2, 1.1) * r; put([Math.sin(a) * d, r * 1.5 + R.range(0.01, 0.09), Math.cos(a) * d], R.range(0.06, 0.1)); }
  for (let k = 0; k < strands; k++) {
    const a = front + R.range(-1, 1), l = len * R.range(0.35, 1), pts = [];
    const ox = Math.sin(a), oz = Math.cos(a);
    for (let i = 0; i <= 8; i++) { const t = i / 8; const o = r * (0.7 + 0.65 * smooth(0, 0.25, t)) + 0.015 * Math.sin(t * 9 + k); pts.push(V(ox * o + 0.02 * Math.sin(t * 6 + k * 2), r * 1.55 + 0.02 * Math.sin(Math.min(t * 6, 3.1)) - l * Math.max(0, t - 0.12), oz * o)); }
    B.add('matte', tube(pts, 0.0025, 14, 4), { c: '#5d7a3a' });
    for (let i = 1; i <= 8; i++) for (let j = 0; j < 2; j++) { const q = pts[i]; B.add('leaf', leafGeo('heart'), { p: [q.x + R.range(-0.015, 0.015), q.y + j * l * 0.05, q.z + 0.008], r: [2.4 + R.range(-0.4, 0.4), a + R.range(-0.9, 0.9), 0], s: R.range(0.05, 0.085), c: R.pick(['#6c9a48', '#7fa953', '#568340']) }); }
  }
}

export function speaker(B, w = 0.26, h = 0.42, d = 0.3, c = WOOD.walnut) {
  B.add('wood', rbox(w, h, d, 0.008), { p: [0, h / 2, 0], c });
  B.add('matte', rbox(w - 0.02, h - 0.02, 0.01, 0.004), { p: [0, h / 2, d / 2 + 0.002], c: '#201d1d' });
  const cone = (y, r, cap) => {
    B.add('metal', new T.TorusGeometry(r, 0.006, 6, 28), { p: [0, y, d / 2 + 0.008], c: '#77706a' });
    B.add('matte', lathe([[r, 0], [r * 0.9, 0.006], [r * 0.82, 0], [r * 0.34, -0.03], [0, -0.03]], 28), { p: [0, y, d / 2 + 0.008], r: [Math.PI / 2, 0, 0], c });
    B.add('satin', new T.SphereGeometry(r * 0.32, 14, 8, 0, TAU, 0, 1.3), { p: [0, y, d / 2 - 0.028], r: [Math.PI / 2, 0, 0], c: cap });
  };
  c = '#cdb48a';
  cone(h * 0.36, w * 0.36, '#3a3331'); c = '#2c2a2b'; cone(h * 0.78, w * 0.15, BRASS);
  B.add('glow', cyl(0.003, 0.003, 0.004, 8), { p: [w * 0.38, 0.03, d / 2 + 0.009], r: [Math.PI / 2, 0, 0], c: '#ffb45a', tint: () => 5 });
}

export function amp(B, w = 0.6, h = 0.5, d = 0.26, { body = '#5a3b2c', cloth = '#c9b083', panel = '#d6c39a' } = {}) {
  B.add('matte', rbox(w, h, d, 0.022, 2), { p: [0, h / 2 + 0.03, 0], c: body });
  B.add('grille', rbox(w - 0.07, h - 0.15, 0.012, 0.005), { p: [0, h / 2 - 0.005, d / 2 + 0.002], c: cloth });
  B.add('metal', rbox(w - 0.07, 0.055, 0.012, 0.004), { p: [0, h - 0.025, d / 2 + 0.002], c: panel });
  for (let i = 0; i < 7; i++) { B.add('satin', cyl(0.013, 0.015, 0.022, 14), { p: [-w * 0.36 + i * w * 0.105, h - 0.025, d / 2 + 0.018], r: [Math.PI / 2, 0, 0], c: '#1d1a1a' }); B.add('matte', rbox(0.002, 0.011, 0.002, 0.0005), { p: [-w * 0.36 + i * w * 0.105, h - 0.02, d / 2 + 0.03], c: CREAM }); }
  B.add('glow', new T.SphereGeometry(0.008, 10, 8), { p: [w * 0.4, h - 0.025, d / 2 + 0.013], c: '#ff5a2c', tint: () => 6 });
  B.add('matte', tube([[-0.09, h + 0.028, 0], [-0.07, h + 0.055, 0], [0.07, h + 0.055, 0], [0.09, h + 0.028, 0]], 0.009, 12, 6), { c: '#241a16' });
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    B.add('matte', cyl(0.018, 0.016, 0.03, 12), { p: [x * w * 0.42, 0.015, z * d * 0.36], c: '#151313' });
    for (const y of [0.045, h + 0.015]) B.add('metal', rbox(0.035, 0.035, 0.035, 0.012, 2), { p: [x * (w / 2 - 0.013), y, z * (d / 2 - 0.013)], c: BRASS });
  }
}

function guitarShape(kind) {
  const s = new T.Shape();
  if (kind === 'round') { // hollow wooden guitar
    s.moveTo(0, -0.24); s.bezierCurveTo(0.20, -0.24, 0.235, -0.12, 0.19, -0.02); s.bezierCurveTo(0.165, 0.03, 0.115, 0.045, 0.125, 0.10); s.bezierCurveTo(0.17, 0.17, 0.13, 0.245, 0, 0.245);
    s.bezierCurveTo(-0.13, 0.245, -0.17, 0.17, -0.125, 0.10); s.bezierCurveTo(-0.115, 0.045, -0.165, 0.03, -0.19, -0.02); s.bezierCurveTo(-0.235, -0.12, -0.20, -0.24, 0, -0.24);
  } else { // our own lopsided electric
    s.moveTo(-0.02, -0.21); s.bezierCurveTo(0.14, -0.25, 0.20, -0.13, 0.165, -0.04); s.bezierCurveTo(0.14, 0.02, 0.15, 0.06, 0.19, 0.13); s.bezierCurveTo(0.20, 0.17, 0.15, 0.165, 0.11, 0.12); s.bezierCurveTo(0.07, 0.08, 0.05, 0.085, 0.03, 0.10);
    s.lineTo(-0.03, 0.10); s.bezierCurveTo(-0.06, 0.12, -0.07, 0.20, -0.13, 0.245); s.bezierCurveTo(-0.18, 0.27, -0.185, 0.21, -0.17, 0.14); s.bezierCurveTo(-0.15, 0.06, -0.15, 0.02, -0.18, -0.05); s.bezierCurveTo(-0.22, -0.17, -0.13, -0.20, -0.02, -0.21);
  }
  return s;
}
export function guitar(B, kind, c) { // body centre at the origin, neck up, facing +z
  const round = kind === 'round', d = round ? 0.09 : 0.038, z = d / 2 + 0.008;
  B.add(round ? 'lacquer' : 'gloss', extrude(guitarShape(kind), d, 0.008, 14), { c, uv: [1, 1, 0, 0] });
  if (round) {
    B.add('matte', cyl(0.052, 0.052, 0.002, 28), { p: [0, 0.06, z + 0.001], r: [Math.PI / 2, 0, 0], c: '#140d0a' });
    B.add('satin', new T.TorusGeometry(0.058, 0.004, 6, 32), { p: [0, 0.06, z], c: '#3a2418' });
    B.add('wood', rbox(0.15, 0.022, 0.012, 0.004), { p: [0, -0.1, z + 0.004], c: WOOD.dark });
  } else {
    B.add('satin', rbox(0.11, 0.2, 0.004, 0.0015), { p: [0.05, -0.03, z], r: [0, 0, -0.12], c: CREAM });
    for (const y of [0.05, -0.05]) B.add('satin', rbox(0.085, 0.026, 0.014, 0.004), { p: [0, y, z + 0.006], c: '#171414' });
    B.add('metal', rbox(0.08, 0.03, 0.014, 0.004), { p: [0, -0.115, z + 0.005], c: STEEL });
    for (let i = 0; i < 3; i++) B.add('satin', cyl(0.011, 0.012, 0.014, 14), { p: [0.10 - i * 0.012, -0.09 - i * 0.035, z + 0.009], r: [Math.PI / 2, 0, 0], c: '#171414' });
  }
  const y0 = round ? 0.12 : 0.02, y1 = round ? 0.62 : 0.60;
  B.add('wood', rbox(0.052, y1 - y0, 0.022, 0.006), { p: [0, (y0 + y1) / 2, z], c: WOOD.oak });
  B.add('wood', rbox(0.05, y1 - y0, 0.006, 0.002), { p: [0, (y0 + y1) / 2, z + 0.013], c: WOOD.dark });
  for (let i = 0; i < 12; i++) B.add('metal', rbox(0.05, 0.0025, 0.002, 0.0006), { p: [0, y1 - 0.05 * i * (1 - i * 0.018), z + 0.0168], c: '#8d8474' });
  B.add('wood', rbox(0.075, 0.15, 0.016, 0.006), { p: [0, y1 + 0.07, z - 0.008], r: [-0.18, 0, 0], c: round ? WOOD.dark : WOOD.oak });
  for (const x of [-1, 1]) for (let i = 0; i < 3; i++) B.add('metal', rbox(0.02, 0.014, 0.008, 0.003), { p: [x * 0.048, y1 + 0.03 + i * 0.042, z - 0.008 - i * 0.008], c: STEEL });
  for (let i = 0; i < 6; i++) B.add('matte', rbox(0.0013, y1 + 0.1, 0.0012, 0.0003), { p: [(i - 2.5) * 0.0075, (y1 - 0.1) / 2, z + 0.02], c: '#8a7a66' });
}
export function guitarStand(B) {
  for (const a of [-0.5, 0.5, Math.PI]) B.add('metal', rod([0, 0.16, 0], [Math.sin(a) * 0.24, 0.012, Math.cos(a) * 0.24], 0.008), { c: IRON });
  B.add('metal', rod([0, 0.15, 0], [0, 0.72, -0.03], 0.008), { c: IRON });
  for (const x of [-1, 1]) B.add('matte', tube([[x * 0.02, 0.2, 0], [x * 0.09, 0.19, 0.02], [x * 0.10, 0.2, 0.13], [x * 0.10, 0.24, 0.14]], 0.009, 10, 6), { c: '#1b1919' });
}

export function lampShade(B, y, rt, rb, h, c = '#ff7a26', k = 1, seg = 28) { // cloth shade lit from inside
  B.add('shade', new T.CylinderGeometry(rt, rb, h, seg, 6, true), { p: [0, y, 0], c, uv: [3, 1.2, 0, 0], tint: (x, yy) => k * (1.15 + 2.4 * Math.exp(-((yy / h + 0.12) ** 2) * 9)) });
  B.add('matte', new T.TorusGeometry(rb, 0.004, 5, seg), { p: [0, y - h / 2, 0], r: [Math.PI / 2, 0, 0], c: '#7a4a26' });
  B.add('matte', new T.TorusGeometry(rt, 0.004, 5, seg), { p: [0, y + h / 2, 0], r: [Math.PI / 2, 0, 0], c: '#7a4a26' });
  B.add('bulb', new T.SphereGeometry(0.035, 12, 10), { p: [0, y - h * 0.12, 0], c: '#ffd9a0', tint: () => 9 });
}
export function floorLamp(B, h = 1.62) {
  B.add('metal', lathe([[0, 0], [0.15, 0], [0.15, 0.012], [0.03, 0.03], [0.014, 0.06], [0, 0.06]], 28), { c: BRASS });
  B.add('metal', rod([0, 0.04, 0], [0, h - 0.05, 0], 0.011, 10), { c: BRASS });
  B.add('metal', new T.SphereGeometry(0.02, 12, 10), { p: [0, h * 0.55, 0], c: BRASS });
  lampShade(B, h, 0.16, 0.25, 0.3);
}
export function tableLamp(B, { body = '#3e6b66', h = 0.24, rb = 0.16, c } = {}) {
  B.add('gloss', lathe([[0, 0], [0.05, 0], [0.055, 0.01], [0.075, h * 0.35], [0.06, h * 0.65], [0.02, h * 0.86], [0.015, h], [0, h]], 24), { c: body });
  B.add('metal', cyl(0.007, 0.007, 0.1, 8), { p: [0, h + 0.03, 0], c: BRASS });
  lampShade(B, h + 0.12, rb * 0.66, rb, 0.19, c);
}
export function pendant(B, y, top, r = 0.26, c = '#23413e') { // metal bell hanging from the ceiling
  B.add('satin', lathe([[r, 0], [r * 0.97, 0.018], [r * 0.9, 0.04], [r * 0.76, 0.083], [r * 0.55, 0.13], [r * 0.3, 0.172], [0.05, 0.192], [0.03, 0.2]], 40), { p: [0, y, 0], c });
  B.add('shade', lathe([[r * 0.99, 0], [r * 0.955, 0.017], [r * 0.88, 0.036], [r * 0.74, 0.078], [r * 0.53, 0.122], [r * 0.28, 0.16], [0.0, 0.17]], 40), { p: [0, y, 0], c: '#ff9a48', uv: [0.01, 0.01, 0, 0], tint: (x, yy) => 1.3 + yy * 16 });
  B.add('metal', cyl(0.03, 0.045, 0.06, 16), { p: [0, y + 0.21, 0], c: BRASS });
  B.add('bulb', new T.SphereGeometry(0.045, 14, 12), { p: [0, y + 0.045, 0], c: '#ffdfae', tint: () => 14 });
  B.add('matte', rod([0, y + 0.23, 0], [0, top, 0], 0.005, 6), { c: '#1b1514' });
}

export function sofa(B, c = '#a2602f', cc = '#b06c38') {
  const w = 2.3, d = 0.95;
  B.add('fabric', rbox(w, 0.2, d - 0.08, 0.05, 3), { p: [0, 0.24, 0], c });
  for (const x of [-1, 1]) B.add('fabric', rbox(0.2, 0.42, d, 0.085, 4), { p: [x * (w / 2 - 0.09), 0.42, 0], c });
  B.add('fabric', rbox(w - 0.1, 0.62, 0.22, 0.09, 4), { p: [0, 0.56, -d / 2 + 0.12], r: [-0.12, 0, 0], c });
  for (let i = -1; i <= 1; i++) {
    B.add('fabric', blob(0.655, 0.2, 0.72, 0.28, 32, 16), { p: [i * 0.645, 0.41, 0.09], c: cc });
    B.add('fabric', blob(0.64, 0.46, 0.22, 0.34, 32, 16), { p: [i * 0.645, 0.68, -0.23], r: [-0.2, 0, 0], c: cc });
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) B.add('wood', cyl(0.028, 0.018, 0.15, 12), { p: [x * (w / 2 - 0.12), 0.075, z * (d / 2 - 0.13)], c: WOOD.dark });
}
export function pillow(B, s, c, o = {}, mat = 'knit') {
  const g = new T.SphereGeometry(1, 28, 18), p = g.attributes.position;
  const e = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.42);
  for (let i = 0; i < p.count; i++) {
    const x = e(p.getX(i)), y = e(p.getY(i)), q = Math.max(Math.abs(x), Math.abs(y)), pinch = 1 + 0.12 * Math.abs(x * y);
    p.setXYZ(i, x * s / 2 * pinch, y * s / 2 * pinch, p.getZ(i) * s * 0.2 * (1 - 0.5 * q * q));
  }
  g.computeVertexNormals();
  B.add(mat, g, { c, uv: [s * 3, s * 2, 0, 0], ...o });
}
// A cloth laid over a path of [y, z] points, as wide as w.
export function throwCloth(B, path, w, stripes, o = {}) {
  const nu = 60, nv = 26, c = new T.CatmullRomCurve3(path.map(([y, z]) => V(0, y, z)), false, 'centripetal');
  const g = new T.PlaneGeometry(1, 1, nv, nu), p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), k = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const u = 0.5 - p.getY(i), v = p.getX(i), q = c.getPointAt(u), t = c.getTangentAt(u);
    const wob = 0.008 * Math.sin(v * 21 + u * 4) * smooth(0, 0.5, u) + 0.004 * Math.sin(v * 47);
    p.setXYZ(i, v * w * (1 + 0.03 * Math.sin(u * 7)) + u * 0.06, q.y + Math.abs(t.z) * 0.012 + wob * Math.abs(t.z), q.z - t.y * (0.012 + wob));
    uv.setXY(i, v * w, u * c.getLength());
    k.set(stripes[Math.floor(u * 46) % stripes.length]); k.toArray(col, i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
  B.add('knit', g, o);
}

export function armchair(B, c = '#40695f') {
  B.add('fabric', rbox(0.72, 0.18, 0.72, 0.06, 3), { p: [0, 0.3, 0], c });
  B.add('fabric', blob(0.6, 0.2, 0.62, 0.3, 28, 14), { p: [0, 0.44, 0.05], c: '#4a786d' });
  B.add('fabric', rbox(0.72, 0.72, 0.17, 0.08, 4), { p: [0, 0.68, -0.31], r: [-0.18, 0, 0], c });
  B.add('fabric', blob(0.56, 0.5, 0.18, 0.34, 28, 14), { p: [0, 0.74, -0.2], r: [-0.18, 0, 0], c: '#4a786d' });
  for (const x of [-1, 1]) {
    B.add('fabric', rbox(0.13, 0.3, 0.68, 0.06, 4), { p: [x * 0.38, 0.48, 0.0], c });
    for (const z of [-1, 1]) B.add('wood', rod([x * 0.27, 0.23, z * 0.26], [x * 0.33, 0, z * 0.33], 0.02, 10, 0.014), { c: WOOD.honey });
  }
}
export function roundTable(B, r = 0.45, h = 0.38, c = WOOD.honey) {
  const top = cyl(r, r - 0.012, 0.032, 40);
  const u = top.attributes.uv, p = top.attributes.position; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), p.getZ(i));
  B.add('wood', top, { p: [0, h, 0], c });
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.4; B.add('wood', rod([Math.sin(a) * r * 0.5, h - 0.01, Math.cos(a) * r * 0.5], [Math.sin(a) * r * 0.85, 0, Math.cos(a) * r * 0.85], 0.019, 10, 0.013), { c: WOOD.dark }); }
}
export function mug(B, c = '#d98a4a', o = {}) {
  B.within(o.p, o.r, 1, () => {
    B.add('gloss', lathe([[0, 0], [0.036, 0], [0.04, 0.004], [0.041, 0.09], [0.038, 0.092], [0.036, 0.086], [0.035, 0.07], [0, 0.07]], 22), { c });
    B.add('gloss', cyl(0.0345, 0.0345, 0.002, 18), { p: [0, 0.071, 0], c: '#2b150b' });
    B.add('gloss', new T.TorusGeometry(0.024, 0.0055, 8, 16, Math.PI), { p: [0.04, 0.046, 0], r: [0, 0, -Math.PI / 2], c });
  });
}
const SPINES = ['#7a2f2a', '#c7a35c', '#2f4a57', '#d9ccb0', '#40573f', '#8a5a7a', '#c8683a', '#26262c', '#9a9a86', '#4a6f86', '#e0b04a', '#5a2f3a', '#b8b0a4', '#35524b'];
export function records(B, w, seed, { h = 0.305, d = 0.3, tmin = 0.004, tmax = 0.009, colors = SPINES, wobble = 0.012 } = {}) { // along +x from 0
  const R = rng(seed); let x = 0, lean = 0;
  while (x < w - tmax) {
    const t = R.range(tmin, tmax), hh = h * R.range(1 - wobble * 2, 1), c = R.pick(colors);
    if (R() < 0.03) lean = R.range(-0.09, 0.02);
    B.add('satin', new T.BoxGeometry(t, hh, d), { p: [x + t / 2, hh / 2, R.range(-0.012, 0.002)], r: [0, 0, lean * 0.4], c, tint: (a, b, z) => (z > 0 ? 1 : 0.7) });
    if (R() < 0.6) B.add('satin', new T.PlaneGeometry(t * 0.5, hh * R.range(0.1, 0.3)), { p: [x + t / 2, hh * R.range(0.35, 0.75), d / 2 + 0.0035], c: R.pick(['#efe3c8', '#e0b04a', '#1d1a1a']) });
    x += t + 0.0008;
  }
}
export function books(B, w, seed, hMax = 0.26) {
  const R = rng(seed); let x = 0;
  while (x < w) {
    const t = R.range(0.016, 0.045), h = hMax * R.range(0.72, 1), d = R.range(0.15, 0.2);
    if (x + t > w) break;
    B.add('matte', rbox(t, h, d, 0.003), { p: [x + t / 2, h / 2, 0.09 - d / 2 + 0.02], c: R.pick(SPINES) });
    for (const k of [0.16, 0.8]) if (R() < 0.6) B.add('matte', rbox(t * 0.96, 0.006, 0.002, 0.0005), { p: [x + t / 2, h * k, 0.1115], c: '#d8b56a' });
    x += t + 0.001;
  }
}
export function crate(B, seed) {
  const w = 0.42, h = 0.3, d = 0.36, c = WOOD.oak;
  for (let i = 0; i < 3; i++) { for (const z of [-1, 1]) B.add('wood', rbox(w, 0.08, 0.014, 0.003), { p: [0, 0.05 + i * 0.1, z * d / 2], c }); for (const x of [-1, 1]) B.add('wood', rbox(0.014, 0.08, d - 0.014, 0.003), { p: [x * (w / 2 - 0.007), 0.05 + i * 0.1, 0], c }); }
  B.add('wood', rbox(w - 0.03, 0.012, d - 0.02, 0.002), { p: [0, 0.012, 0], c });
  B.within([-w / 2 + 0.02, 0.02, 0], [0, 0, 0], 1, () => records(B, w - 0.05, seed, { h: 0.31, d: 0.31 }));
}
export function micStand(B) {
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; B.add('metal', rod([0, 0.13, 0], [Math.sin(a) * 0.29, 0.015, Math.cos(a) * 0.29], 0.009), { c: IRON }); B.add('matte', new T.SphereGeometry(0.016, 8, 6), { p: [Math.sin(a) * 0.29, 0.016, Math.cos(a) * 0.29], c: '#141212' }); }
  B.add('metal', rod([0, 0.1, 0], [0, 1.45, 0], 0.011), { c: IRON }); B.add('metal', cyl(0.018, 0.018, 0.08, 12), { p: [0, 0.95, 0], c: '#141212' });
  B.add('metal', cyl(0.022, 0.022, 0.05, 12), { p: [0, 1.45, 0], r: [Math.PI / 2, 0, 0], c: '#141212' });
  B.add('metal', rod([0, 1.35, -0.3], [0, 1.66, 0.62], 0.008), { c: IRON }); B.add('matte', cyl(0.028, 0.028, 0.1, 14), { p: [0, 1.36, -0.28], r: [1.246, 0, 0], c: '#141212' });
  B.within([0, 1.6, 0.68], [0.35, 0, 0], 1, () => {
    B.add('metal', cyl(0.027, 0.027, 0.1, 22), { p: [0, -0.09, 0], c: '#b9b2a6' });
    B.add('metal', blob(0.062, 0.1, 0.05, 0.7, 20, 14), { p: [0, 0.0, 0], c: '#d8c7a0' });
    for (let i = -3; i <= 3; i++) B.add('metal', new T.TorusGeometry(0.029, 0.0016, 5, 24), { p: [0, i * 0.012, 0], r: [Math.PI / 2, 0, 0], s: [1.06, 0.84, 1], c: '#6d665c' });
    B.add('metal', new T.TorusGeometry(0.06, 0.003, 6, 30), { p: [0, -0.03, 0], c: IRON });
    B.add('metal', new T.TorusGeometry(0.075, 0.003, 6, 30), { p: [0, 0, 0.13], c: '#141212' });
    B.add('matte', cyl(0.073, 0.073, 0.002, 28), { p: [0, 0, 0.13], r: [Math.PI / 2, 0, 0], c: '#2b2626' });
    B.add('metal', tube([[0, -0.075, 0.13], [0, -0.14, 0.12], [0, -0.16, 0.05], [0, -0.13, 0.02]], 0.0035, 12, 5), { c: '#141212' });
  });
}
export function stool(B, h = 0.62) {
  B.add('fabric', blob(0.36, 0.08, 0.36, 0.55, 28, 12), { p: [0, h, 0], c: '#7b3b2a' });
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.78; B.add('wood', rod([Math.sin(a) * 0.12, h - 0.03, Math.cos(a) * 0.12], [Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2], 0.017, 10, 0.013), { c: WOOD.walnut }); }
  B.add('metal', new T.TorusGeometry(0.168, 0.006, 6, 32), { p: [0, 0.2, 0], r: [Math.PI / 2, 0, 0], c: BRASS });
}
export function flightCase(B, w, h, d, c = '#2a3a45') {
  B.add('matte', rbox(w, h, d, 0.01), { p: [0, h / 2 + 0.06, 0], c });
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    B.add('metal', rbox(0.024, h + 0.004, 0.024, 0.004), { p: [x * (w / 2 - 0.009), h / 2 + 0.06, z * (d / 2 - 0.009)], c: STEEL });
    for (const y of [0.065, h + 0.055]) B.add('metal', new T.SphereGeometry(0.026, 10, 8), { p: [x * (w / 2 - 0.01), y, z * (d / 2 - 0.01)], c: '#b9bdc2' });
    B.add('matte', cyl(0.03, 0.03, 0.022, 14), { p: [x * (w / 2 - 0.07), 0.03, z * (d / 2 - 0.07)], r: [0, 0, Math.PI / 2], c: '#141212' });
  }
  for (const y of [0.07, h * 0.72 + 0.06, h + 0.05]) for (const z of [-1, 1]) B.add('metal', rbox(w, 0.02, 0.012, 0.003), { p: [0, y, z * (d / 2)], c: STEEL });
  for (const x of [-0.3, 0.3]) B.add('metal', rbox(0.07, 0.07, 0.012, 0.004), { p: [x * w, h * 0.72 + 0.06, d / 2 + 0.006], c: '#d5d8db' });
}
export function turntable(B) {
  B.add('wood', rbox(0.44, 0.09, 0.35, 0.01), { p: [0, 0.055, 0], c: WOOD.walnut });
  B.add('metal', cyl(0.152, 0.152, 0.014, 40), { p: [-0.045, 0.108, 0], c: '#b9b5ac' });
  B.add('gloss', cyl(0.15, 0.15, 0.004, 48), { p: [-0.045, 0.118, 0], c: '#121012' });
  for (const r of [0.075, 0.1, 0.125, 0.14]) B.add('satin', new T.TorusGeometry(r, 0.0007, 4, 48), { p: [-0.045, 0.1202, 0], r: [Math.PI / 2, 0, 0], c: '#3a363a' });
  B.add('matte', cyl(0.05, 0.05, 0.002, 28), { p: [-0.045, 0.121, 0], c: '#d9813f' }); B.add('metal', cyl(0.004, 0.004, 0.02, 8), { p: [-0.045, 0.128, 0], c: STEEL });
  B.add('metal', cyl(0.022, 0.024, 0.04, 16), { p: [0.165, 0.115, -0.11], c: STEEL });
  B.add('metal', tube([[0.165, 0.137, -0.11], [0.17, 0.137, 0.04], [0.125, 0.13, 0.1]], 0.005, 14, 6), { c: '#d8d5ce' }); B.add('satin', rbox(0.022, 0.014, 0.04, 0.003), { p: [0.115, 0.127, 0.113], r: [0, -0.9, 0], c: '#171414' });
  B.add('satin', cyl(0.014, 0.014, 0.012, 14), { p: [0.175, 0.106, 0.12], c: CREAM });
}
export function tapeMachine(B) { // small reel deck standing on a shelf
  B.add('wood', rbox(0.4, 0.36, 0.17, 0.008), { p: [0, 0.18, 0], c: WOOD.walnut }); B.add('metal', rbox(0.375, 0.335, 0.01, 0.004), { p: [0, 0.18, 0.086], c: '#a8a49a' });
  for (const x of [-1, 1]) {
    B.add('metal', cyl(0.078, 0.078, 0.005, 32), { p: [x * 0.093, 0.245, 0.105], r: [Math.PI / 2, 0, 0], c: '#d9d5cb' }); B.add('gloss', cyl(x < 0 ? 0.066 : 0.045, x < 0 ? 0.066 : 0.045, 0.008, 32), { p: [x * 0.093, 0.245, 0.1], r: [Math.PI / 2, 0, 0], c: '#3a2118' });
    for (let i = 0; i < 3; i++) B.add('matte', cyl(0.017, 0.017, 0.0065, 14), { p: [x * 0.093 + Math.sin(i * 2.094 + x) * 0.045, 0.245 + Math.cos(i * 2.094 + x) * 0.045, 0.105], r: [Math.PI / 2, 0, 0], c: '#3a2a22' });
    B.add('glow', new T.PlaneGeometry(0.075, 0.038), { p: [x * 0.06, 0.1, 0.0925], c: '#ffc27a', tint: () => 1.1 }); B.add('matte', rod([x * 0.06, 0.084, 0.094], [x * 0.06 - 0.02, 0.114, 0.094], 0.001, 4), { c: '#1b1210' });
  }
  for (let i = 0; i < 5; i++) B.add('satin', rbox(0.026, 0.02, 0.014, 0.004), { p: [-0.07 + i * 0.035, 0.04, 0.095], c: i === 4 ? '#b8452e' : CREAM });
}
// Hanging bulbs between two points.
export function stringLights(B, a, b, sag = 0.3, n = 12, k = 7) {
  a = V(...a); b = V(...b); const pts = [];
  for (let i = 0; i <= 20; i++) { const t = i / 20, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); pts.push(p); }
  B.add('matte', tube(pts, 0.0035, 30, 4), { c: '#1a1412' });
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); B.add('matte', cyl(0.009, 0.009, 0.028, 8), { p: [p.x, p.y - 0.012, p.z], c: '#1a1412' }); B.add('strings', new T.SphereGeometry(0.02, 8, 6), { p: [p.x, p.y - 0.045, p.z], s: [1, 1.25, 1], c: i % 5 === 2 ? '#ffb765' : '#ffc987', tint: () => k }); }
}
export function drumKit(B, c = '#7d2f2b') {
  const shell = (r, d, p, rot) => B.within(p, rot, 1, () => { B.add('gloss', cyl(r, r, d, 30, true), { c }); for (const y of [-1, 1]) { B.add('matte', cyl(r * 0.985, r * 0.985, 0.004, 30), { p: [0, y * d * 0.49, 0], c: '#e4dccb' }); B.add('metal', new T.TorusGeometry(r, 0.011, 6, 32), { p: [0, y * d / 2, 0], r: [Math.PI / 2, 0, 0], c: STEEL }); } });
  shell(0.28, 0.4, [0, 0.29, 0], [Math.PI / 2, 0, 0]); shell(0.15, 0.2, [-0.17, 0.72, 0.05], [0.3, 0, 0]); shell(0.165, 0.22, [0.19, 0.72, 0.05], [0.3, 0, 0]); shell(0.2, 0.36, [0.55, 0.42, -0.32], [0, 0, 0]); shell(0.175, 0.13, [-0.48, 0.6, -0.3], [0.08, 0, 0]);
  for (const [x, y, z, r, t] of [[-0.72, 1.0, 0.05, 0.2, 0.05], [0.66, 1.22, 0.12, 0.26, 0.25], [-0.35, 1.3, 0.25, 0.23, 0.2]]) { B.add('metal', rod([x, 0, z], [x, y, z], 0.01), { c: STEEL }); for (let i = 0; i < 3; i++) B.add('metal', rod([x, 0.2, z], [x + Math.sin(i * 2.1) * 0.22, 0.01, z + Math.cos(i * 2.1) * 0.22], 0.008), { c: STEEL }); B.add('metal', lathe([[0, 0.02], [0.03, 0.018], [0.05, 0.004], [r, -0.012], [r, -0.014], [0, 0]], 36), { p: [x, y, z], r: [t, 0, 0], c: '#d8ab55' }); }
}
