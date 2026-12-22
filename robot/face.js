// The head of the robot: its shape, the glass with eyes and mouth, and what it wears. Chosen in look.js.
// Everything is measured from the middle of the head ("face" bone). The usual robot comes out exactly as it always was.
import * as T from '../lib/three.module.min.js';
import { cyl, lathe, tube, blob, rbox, V } from '../core/geo.js';
import { TAU, clamp, lerp } from '../core/util.js';
import { hairParts } from './hair.js';

const IRON = '#3b3a3f', STEEL = '#a9adb3', BRASS = '#d0a052', CREAM = '#e0d0b0', INK = '#1c1a1d', ORANGE = '#e2743a';
const X = [0, 0, Math.PI / 2], F = [Math.PI / 2, 0, 0];
const sp = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
export function eulerTo(dir) { const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize())); return [e.x, e.y, e.z]; }

// ---- the shapes ----
// w, h, d: size; e: how round (1) or boxy (0) it is; y: how far the middle sits above the usual one
// glass: half its width, its lower and upper edge as angles, and how much its corners are cut; plain: the glass is nearly flat, like a screen
// eye: how far apart and how high; gap: how flat the glass is there; mouth: how low; hat: where a hat ends in front and behind
const SHAPES = {
  usual: { w: 0.17, h: 0.225, d: 0.19, e: 0.74, y: 0, glass: [1.12, -0.64, 0.68, 0.11], eye: [0.37, 0.075], flat: 0.22, mouth: -0.43, hat: [0.80, 0.30], wide: 1 },
  box: { w: 0.182, h: 0.196, d: 0.178, e: 0.36, y: -0.014, glass: [0.70, -0.62, 0.66, 0.08], eye: [0.40, 0.10], flat: 1.6, plain: true, mouth: -0.40, hat: [0.80, 0.32], wide: 0.86 },
  tv: { w: 0.236, h: 0.188, d: 0.156, e: 0.30, y: -0.018, glass: [0.90, -0.50, 0.80, 0.10], eye: [0.52, 0.25], flat: 0.7, plain: true, mouth: -0.24, hat: [0.88, 0.42], wide: 1.15, bulge: 0.007 },
  dome: { w: 0.204, h: 0.226, d: 0.208, e: 0.96, y: 0, glass: [1.24, -0.52, 0.66, 0.12], eye: [0.36, 0.09], flat: 0.2, mouth: -0.36, hat: [0.80, 0.30], wide: 1 },
};
class Head {
  constructor(id) { Object.assign(this, SHAPES[id], { id, a: SHAPES[id].w / 2, b: SHAPES[id].h / 2, c: SHAPES[id].d / 2, n: 2 / SHAPES[id].e }); }
  /** Where a line from the middle meets the shell; out: metres further. */
  ray(yaw, pitch, out = 0) {
    const k = Math.cos(pitch), x = Math.sin(yaw) * k, y = Math.sin(pitch), z = Math.cos(yaw) * k, n = this.n, r = Math.pow(Math.pow(Math.abs(x) / this.a, n) + Math.pow(Math.abs(y) / this.b, n) + Math.pow(Math.abs(z) / this.c, n), -1 / n) + out;
    return V(x * r, y * r + this.y, z * r);
  }
  /** A point on the glass and what lies on it. k > 1 lifts it off the shell. */
  on(yaw, pitch, k = 1) {
    if (this.id === 'usual') { const c = Math.cos(pitch), e = this.e; return V(sp(Math.sin(yaw) * c, e) * this.a * k, Math.sin(pitch) * this.b * k, sp(Math.cos(yaw) * c, e) * this.c * k); }
    if (this.plain) return this.front(Math.tan(yaw) * this.c, Math.tan(pitch) * this.c, k);
    const p = this.ray(yaw, pitch); p.x *= k; p.y = this.y + (p.y - this.y) * k; p.z *= k;
    return p;
  }
  /** The point on the front that is x beside and y above the middle */
  front(x, y, k = 1) {
    let z = this.c * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x) / this.a), this.n) - Math.pow(Math.min(1, Math.abs(y) / this.b), this.n)), 1 / this.n) * k;
    if (this.bulge) { const [u, lo, hi] = this.glass, q = x / (Math.tan(u) * this.c), v = (y / this.c - (Math.tan(lo) + Math.tan(hi)) / 2) / ((Math.tan(hi) - Math.tan(lo)) / 2); z += this.bulge * Math.max(0, 1 - q * q) * Math.max(0, 1 - v * v); } // an old screen stands out in the middle
    return V(x, y + this.y, z);
  }
  /** The same for any glass: feels its way there */
  find(x, y, k) { if (this.plain) return this.front(x, y, k); let u = Math.atan2(x, this.c), v = y / this.b, p; for (let i = 0; i < 14; i++) { p = this.on(u, v, k); u += (x - p.x) / this.c * 0.7; v += (y + this.y - p.y) / this.b * 0.7; } return p; }
  /** Lays a flat light (made round its own middle) on a nearly flat glass at (x, y) */
  lay(g, x, y) { if (!this.plain) return g; const p = g.attributes.position, z = this.front(x, y, 1.062).z; for (let i = 0; i < p.count; i++) p.setZ(i, this.front(x + p.getX(i), y + p.getY(i), 1.062).z - z); g.computeVertexNormals(); return g; }
  /** Soft balls the hair rests on: [x, y, z, radius] */
  balls(look) {
    const o = []; if (this.id === 'usual') o.push([0, 0.012, 0, 0.102], [0, -0.045, 0, 0.098]); else if (this.id === 'dome') o.push([0, 0.004, 0, 0.112], [0, -0.03, 0, 0.106]);
    else { const r = 0.064, x = this.a - r + 0.010, y = this.b - r + 0.010, z = -this.c + r - 0.010; o.push([0, this.y, 0, Math.min(this.b, this.c) + 0.012]); for (const s of [-1, 1]) for (const t of [-1, 1]) o.push([s * x, this.y + t * y, z, r]); }
    if (look.hat !== 'none') for (const q of o) q[3] += 0.007;
    if (look.ears === 'phones' && (this.id !== 'usual' || !['usual', 'bald'].includes(look.hair))) for (const s of [-1, 1]) o.push([s * (this.a + 0.012), this.y, -0.004, 0.054]);
    return o;
  }
  /** Where an antenna stands: on the cup of the headphones or on the ear */
  foot(s, look) { return look.ears === 'phones' ? V(s * (this.a + 0.019), 0.045 + this.y, -0.005) : V(s * (this.a + 0.010), 0.020 + this.y, -0.005); }
  /** Where the curly cord to the chest is plugged in */
  jack(look) { return look.ears === 'phones' ? V(this.a + 0.023, -0.062 + this.y, -0.004) : V(this.a + 0.012, -0.036 + this.y, -0.004); }
  edge(yaw) { const t = (1 - Math.cos(yaw)) / 2; return lerp(this.hat[0], this.hat[1], t); } // how high a hat ends there
}
const made = {}; export const headOf = (id) => (made[id] ??= new Head(id));

// ---- shapes that are not in the box ----
/** A net of corners: at(u, v) -> Vector3, u and v from 0 to 1. far: how many sides are enough from afar */
function net(nu, nv, at, far) {
  const P = [], I = [], U = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(i / nu, j / nv); P.push(p.x, p.y, p.z); U.push(0, 0); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; I.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); g.parameters = { grid: [nu, nv], far, at: (x, y) => y * (nu + 1) + x }; return g;
}
/** The two ends of a net that goes once round share their normals, or there is a line down the back. */
function closed(g) { const [nu, nv] = g.parameters.grid, n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return g; }
/** A flat light on the glass. edge(i) -> [x, y] all the way round the middle; it bends with the glass. */
function plate(n, rings, flat, edge, far = [16, 2]) {
  const P = [0, 0, 0], I = []; for (let k = 1; k <= rings; k++) for (let i = 0; i < n; i++) { const [x, y] = edge(i, k / rings); P.push(x, y, -(x * x + y * y) / flat); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(0, 1 + i, 1 + j); for (let k = 0; k < rings - 1; k++) { const a0 = 1 + k * n, b0 = a0 + n; I.push(a0 + i, b0 + i, a0 + j, a0 + j, b0 + i, b0 + j); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.parameters = { grid: [n, rings], far, at: (x, y) => (y ? 1 + (y - 1) * n + x % n : 0) }; return g;
}
const pill = (w, h, flat) => { const r = w / 2, y = h / 2 - r; return plate(40, 5, flat, (i, q) => { const t = i / 40 * TAU; return [Math.cos(t) * r * q, (Math.sin(t) * r + (i < 20 ? y : -y)) * q]; }); };
const lying = (w, h, flat) => { const r = h / 2, x = w / 2 - r; return plate(40, 3, flat, (i, q) => { const t = i / 40 * TAU; return [(Math.cos(t) * r + (i <= 10 || i >= 30 ? x : -x)) * q, Math.sin(t) * r * q]; }, [12, 1]); };
/** From a list of corners, rounded a little */
const outline = (pts, n, rings, flat, soft = 0.5) => { const c = new T.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), true, 'catmullrom', soft), e = c.getSpacedPoints(n); return plate(n, rings, flat, (i, q) => [e[i].x * q, e[i].y * q], [Math.min(24, n), 2]); };
/** A light line on the glass, middle at (0, pitch): way(t) -> [yaw, pitch], t from -1 to 1; seen from the bone, which sits on the glass */
function stroke(head, pitch, way, r, n = 28) { const o = head.on(0, pitch, 1.06), l = []; for (let i = 0; i <= n; i++) { const [y, p] = way(i / n * 2 - 1); l.push(head.on(y, p, 1.055).sub(o)); } return tube(l, r, n * 2, 7); }

// ---- eyes and mouth ----
const EYES = {
  pills: (h) => pill(0.027 * h.wide, 0.054 * h.wide, h.flat),
  round: (h) => plate(40, 4, h.flat, (i, q) => { const t = i / 40 * TAU, r = 0.0205 * h.wide * q; return [Math.cos(t) * r, Math.sin(t) * r]; }),
  sleepy: (h, s) => plate(48, 4, h.flat, (i, q) => { const t = i / 48 * TAU, r = 0.0225 * h.wide, x = Math.cos(t) * r, y = Math.sin(t) * r, lid = r * 0.02 - s * x * 0.20; return [x * q, (Math.min(y, lid) + r * 0.30) * q]; }), // the lid hangs, lower towards the outside
  cross: (h) => { const a = 0.0225 * h.wide, b = 0.0068 * h.wide, l = []; for (let k = 0; k < 4; k++) { const t = k * Math.PI / 2 + Math.PI / 4, c = Math.cos(t), s = Math.sin(t), at = (u, v) => l.push([c * u - s * v, s * u + c * v]); for (const v of [-1, -0.5, 0.5, 1]) at(a - (Math.abs(v) === 1 ? b * 0.5 : 0), v * b); at(b * 1.3, b * 1.3 * 0.98); } return outline(l, 80, 4, h.flat, 0.35); },
  heart: (h) => { const l = []; for (let i = 0; i < 40; i++) { const t = -i / 40 * TAU + Math.PI, s = Math.sin(t); l.push([16 * s * s * s, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2]); } return outline(l.map(([x, y]) => [x * 0.00142 * h.wide, y * 0.00142 * h.wide]), 56, 4, h.flat); },
};
/** The one bar follows the glass right round, so it hangs on one bone in the middle. */
function bar(head) {
  const [u] = head.eye, w = u * 1.62, tall = 0.0125 * head.wide, o = head.on(0, head.eye[1], 1.062);
  return net(36, 6, (i, j) => { const x = i * 2 - 1, y = j * 2 - 1, end = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (Math.abs(x) - 0.86) / 0.14), 2))), p = head.on(x * w, head.eye[1], 1.062).sub(o); p.y += y * tall * Math.max(0.02, end); return p; }, [18, 2]);
}
/** on(bone, fn) and a(material, shape, where) put things on the head; index(bone): its number */
export function faceParts(look, on, a, index) {
  const head = headOf(look.head), glass = head.glass, usual = look.head === 'usual', phones = look.ears === 'phones', hat = look.hat !== 'none', dx = head.a - 0.085, y0 = head.y;
  on('face', () => {
    // ---- shell ----
    a('shell', blob(head.w, head.h, head.d, head.e, 40, 28), { c: '#ffffff', p: [0, y0, 0] });
    if (y0) a('metal', cyl(0.03, 0.03, 0.03, 18), { p: [0, y0 - head.b - 0.002, -0.004], c: IRON });
    // ---- dark glass with rounded corners ----
    const n = 26, mid = (glass[1] + glass[2]) / 2 , P = [], U = [], I = [];
    const spot = usual ? (u, v, k) => { const q = 1 - 0.11 * u * u * v * v; return head.on(u * 1.12 * q, lerp(-0.66, 0.66, (v * q + 1) / 2) + 0.02, k); }
      : head.plain ? (u, v, k) => { const lo = Math.tan(glass[1]) * head.c, hi = Math.tan(glass[2]) * head.c, q = 1 - glass[3] * u * u * v * v, r = look.head === 'tv' ? 0.05 : 0.02; return head.front(u * Math.tan(glass[0]) * head.c * q * (1 - r * v * v), (lo + hi) / 2 + (hi - lo) / 2 * v * q * (1 - r * u * u), k); }
      : (u, v, k) => { const q = 1 - glass[3] * u * u * v * v; return head.on(u * glass[0] * q, mid + v * q * (glass[2] - glass[1]) / 2, k); };
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, v = j / n * 2 - 1, m = Math.max(Math.abs(u), Math.abs(v)); const p = spot(u, v, m > 0.999 ? 0.97 : m > 0.92 ? 1.032 : 1.045); P.push(p.x, p.y, p.z); U.push(0, 0); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * (n + 1) + i; I.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); g.parameters = { grid: [n, n], far: [n, n / 2], at: (x, y) => y * (n + 1) + x };
    a('visor', g, { c: '#ffffff' });
    const rim = []; for (let i = 0; i < 72; i++) { const t = i / 72 * TAU, c = Math.cos(t), s = Math.sin(t), m = Math.max(Math.abs(c), Math.abs(s)); rim.push(spot(c / m * 0.99, s / m * 0.99, 1.02)); }
    if (look.head === 'tv') a('satin', tube(rim, 0.0085, 110, 8, true), { c: CREAM }); else if (look.head === 'dome') a('metal', tube(rim, 0.0052, 110, 8, true), { c: BRASS }); else a('matte', tube(rim, 0.0034, 110, 6, true), { c: INK });
    // ---- what only this head has ----
    if (look.head === 'tv') {
      const low = (x) => { const p = head.ray(Math.atan2(x, head.c), -0.80); return [x, y0 - 0.068, p.z]; }, z = head.c - 0.001;
      for (const x of [0.052, 0.079]) { a('metal', cyl(0.0095, 0.0105, 0.010, 20), { p: [x, y0 - 0.0665, z + 0.003], r: F, c: BRASS }); a('matte', rbox(0.0022, 0.013, 0.003, 0.0008), { p: [x, y0 - 0.0665, z + 0.0088], r: [0, 0, x > 0.06 ? 0.6 : -0.3], c: INK }); }
      for (let i = 0; i < 6; i++) a('matte', rbox(0.0045, 0.018, 0.004, 0.0015), { p: [-0.082 + i * 0.0105, y0 - 0.0665, z], c: INK });
      for (let i = 0; i < 5; i++) a('matte', rbox(0.11, 0.0045, 0.004, 0.0015), { p: [0, y0 - 0.02 - i * 0.012, -head.c + 0.0005], c: INK });
    } else if (look.head === 'box') {
      for (const s of [-1, 1]) for (const t of [-1, 1]) { const p = head.ray(s * 0.70, t * 0.70); a('metal', new T.SphereGeometry(0.0062, 12, 8), { p: [s * 0.073, y0 + t * 0.080, head.c - 0.0035], s: [1, 1, 0.55], c: BRASS }); }
      const l = []; for (let k = 0; k <= 40; k++) l.push(head.ray(lerp(1.05, TAU - 1.05, k / 40), -0.42, 0.0002)); a('matte', tube(l, 0.0018, 90, 5), { c: INK });
    } else if (look.head === 'dome') {
      a('metal', new T.TorusGeometry(0.0695, 0.0085, 10, 44), { p: [0, y0 - 0.0815, 0], r: F, c: BRASS }); a('satin', new T.TorusGeometry(0.0600, 0.0070, 8, 40), { p: [0, y0 - 0.0955, 0], r: F, c: CREAM });
      for (let i = 0; i < 10; i++) { const t = (i + 0.5) / 10 * TAU; a('metal', new T.SphereGeometry(0.0046, 8, 6), { p: [Math.sin(t) * 0.0775, y0 - 0.0805, Math.cos(t) * 0.0775], c: IRON }); }
    }
    // ---- headphones, or plain round ears ----
    if (phones) {
      const band = []; for (let i = 0; i <= 16; i++) { const t = -0.06 + (i / 16) * (Math.PI + 0.12); if (usual && !hat) { band.push(V(Math.cos(t) * 0.112, 0.012 + Math.sin(t) * 0.128, -0.008)); continue; } const top = Math.max(0, Math.sin(t)), p = head.ray(Math.PI / 2, t, (hat ? 0.0255 : 0.0165) + 0.006 * (1 - top)); p.z = -0.008; band.push(p); }
      a('matte', tube(band, 0.0075, 40, 8), { c: INK, s: [1, 1, 1] });
      a('satin', tube(usual && !hat ? band.slice(4, 13).map((v) => V(v.x * 0.965, v.y * 0.972, v.z)) : band.slice(4, 13).map((v) => { const l = Math.hypot(v.x, v.y - y0), k = (l - 0.004) / l; return V(v.x * k, y0 + (v.y - y0) * k, v.z); }), 0.0125, 24, 10), { c: ORANGE });
      for (const s of [-1, 1]) {
        a('matte', new T.TorusGeometry(0.036, 0.014, 12, 28), { p: [s * (0.092 + dx), y0, -0.004], r: [0, Math.PI / 2, 0], c: INK });
        a('satin', lathe([[0, 0.034], [0.024, 0.034], [0.038, 0.027], [0.046, 0.012], [0.046, 0], [0, 0]], 32), { p: [s * (0.098 + dx), y0, -0.004], r: [0, 0, -s * Math.PI / 2], c: ORANGE });
        a('metal', new T.TorusGeometry(0.027, 0.0028, 8, 30), { p: [s * (0.1315 + dx), y0, -0.004], r: [0, Math.PI / 2, 0], c: BRASS }); a('satin', cyl(0.022, 0.024, 0.006, 26), { p: [s * (0.133 + dx), y0, -0.004], r: X, c: CREAM });
      }
    } else for (const s of [-1, 1]) {
      a('metal', cyl(0.029, 0.029, 0.016, 28), { p: [s * (head.a + 0.002), y0 - 0.006, -0.004], r: X, c: IRON }); a('satin', cyl(0.021, 0.024, 0.010, 26), { p: [s * (head.a + 0.012), y0 - 0.006, -0.004], r: [0, 0, -s * Math.PI / 2], c: CREAM }); a('metal', cyl(0.009, 0.009, 0.005, 16), { p: [s * (head.a + 0.018), y0 - 0.006, -0.004], r: X, c: BRASS });
    }
    if (look.ant !== 'none') for (const s of look.ant === 'two' ? [-1, 1] : [-1]) { const p = head.foot(s, look); a('metal', cyl(0.009, 0.011, 0.03, 14), { p: [p.x, p.y - 0.003, p.z], c: IRON }); }
    { const j = head.jack(look); a('metal', cyl(0.006, 0.007, 0.022, 10), { p: [j.x, j.y + 0.010, j.z], c: BRASS }); }
    if (hat) (look.hat === 'cap' ? cap : beanie)(head, a, phones);
    hairParts(look, head, a);
  });
  for (const [p, q, s] of look.ant === 'none' ? [] : look.ant === 'two' ? [['ant1', 'ant2', -1], ['ant3', 'ant4', 1]] : [['ant1', 'ant2', -1]]) {
    on(p, () => { a('metal', cyl(0.0024, 0.0036, 0.1, 8), { p: [0, 0.048, 0], c: STEEL }); for (let i = 0; i < 5; i++) a('metal', new T.TorusGeometry(0.0055, 0.0018, 5, 14), { p: [0, 0.018 + i * 0.006, 0], r: F, c: BRASS }); });
    on(q, () => { a('metal', cyl(0.0017, 0.0024, 0.1, 8), { p: [0, 0.046, 0], c: STEEL }); a('glow', new T.SphereGeometry(0.0115, 16, 12), { p: [0, 0.1, 0] }); });
  }
  if (look.eyes === 'bar') on('eyeL', () => a('glow', bar(head))); else for (const [n, s] of [['L', 1], ['R', -1]]) on('eye' + n, () => a('glow', head.lay(EYES[look.eyes](head, s), s * Math.tan(head.eye[0]) * head.c, Math.tan(head.eye[1]) * head.c)));
  const dim = { tint: () => 0.55 }, m = head.mouth, w = head.wide;
  if (look.mouth === 'dots') for (let i = 0; i < 5; i++) on('mouth' + i, () => a('glow', pill(0.0052, 0.013, head.flat), dim));
  else if (look.mouth === 'smile') on('mouth0', () => a('glow', stroke(head, m, (t) => [t * 0.27 * w, m + 0.115 * t * t - 0.05], 0.0030), dim));
  else if (look.mouth === 'cat') on('mouth0', () => a('glow', stroke(head, m, (t) => [t * 0.22 * w, m + 0.055 - 0.085 * Math.abs(Math.sin(t * Math.PI))], 0.0028, 40), dim));
  else if (look.mouth === 'wave') on('face', () => { // one line the five bones pull up and down, so it stays round everywhere
    const l = [], step = WAVE * w; for (let i = 0; i <= 36; i++) l.push(head.find((i / 36 - 0.5) * 5 * step, head.on(0, m, 1.06).y - head.y, 1.058));
    const soft = (x) => { const at = Math.min(4.499, Math.max(-0.5, x / step + 2)), i = Math.round(at), t = at - i + 0.5, k = [[i - 1, (1 - t) ** 2 / 2], [i, 0.75 - (t - 0.5) ** 2], [i + 1, t * t / 2]]; const o = new Map(); for (const [b, q] of k) { const n = Math.min(4, Math.max(0, b)); o.set(n, (o.get(n) || 0) + q); } return [...o].map(([n, q]) => [index('mouth' + n), q]); };
    a('glow', tube(l, 0.0027, 72, 7), { ...dim, bones: soft }); for (const e of [l[0], l[36]]) a('glow', new T.SphereGeometry(0.0027, 8, 6), { ...dim, p: [e.x, e.y, e.z], bones: () => soft(e.x) });
  });
  else if (look.mouth === 'grille') {
    const mid = head.on(0, m, 1.055), sink = (x, y) => head.find(x, mid.y - head.y + y, 1.055).z - mid.z;
    on('mouth0', () => { const g = lying(0.056 * w, 0.0165, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, sink(p.getX(i), p.getY(i))); a('glow', g, { tint: () => 0.42 }); });
    on('mouth1', () => { const l = []; for (let i = 0; i < 40; i++) { const t = i / 40 * TAU, r = 0.0105, x = 0.0205 * w; const px = Math.cos(t) * r + (i <= 10 || i >= 30 ? x : -x), py = Math.sin(t) * r; l.push(V(px, py, 0.0010 + sink(px, py))); } a('metal', tube(l, 0.0021, 80, 6, true), { c: BRASS }); for (let i = -3; i <= 3; i++) { const px = i * 0.0076 * w; a('matte', rbox(0.0030, 0.0195, 0.003, 0.001), { p: [px, 0, 0.0010 + sink(px, 0)], c: INK }); } });
  }
}
const WAVE = 0.0096; // from one bone of the wave to the next

/** Puts eyes, mouth and antennas where they belong right now. l: where the eyes look (ex, ey); shut: 1 open .. 0 closed */
export function moveFace(B, head, look, { l, shut, soft, beat, pulse, time, music, an, as }) {
  const h = head.eye, bar = look.eyes === 'bar', tilt = ['heart', 'cross', 'round', 'bar'].includes(look.eyes) ? 0.04 : 0.10;
  if (bar) { const k = 0.55, p = head.on(l.ex * k, h[1] + l.ey, 1.062); B.eyeL.position.copy(p); B.eyeL.rotation.set(head.plain ? 0 : -0.06 - l.ey * 0.4, l.ex * k * (head.plain ? 0 : 1), 0); B.eyeL.scale.set(1, Math.max(0.10, shut) * (music ? 0.9 + 0.45 * pulse : 1), 1); }
  else for (const [s, n] of [[1, 'eyeL'], [-1, 'eyeR']]) {
    const flat = head.plain ? 0 : 1, p = head.on(s * h[0] + l.ex, h[1] + l.ey, 1.062); B[n].position.copy(p); B[n].rotation.set(head.plain ? 0 : -0.06 - l.ey * 0.6, (s * 0.30 + l.ex) * flat, music ? -s * tilt : 0);
    const beatUp = look.eyes === 'heart' && music ? 0.92 + 0.22 * pulse : 1; B[n].scale.set((1 + 0.12 * (1 - shut)) * beatUp, Math.max(0.05, shut) * (look.eyes === 'pills' || !music ? soft : beatUp), 1);
  }
  const m = head.mouth, w = head.wide, flat = head.plain ? 0 : 1;
  if (look.mouth === 'dots') for (let i = 0; i < 5; i++) { const q = (i - 2) * 0.125 * (head.id === 'usual' ? 1 : w), p = head.on(q, m, 1.06), b = B['mouth' + i]; b.position.copy(p); b.rotation.set(0.3 * flat, q * 0.8 * flat, 0); const level = music ? 0.55 + 1.5 * pulse * (0.5 + 0.5 * Math.sin(beat * 5.1 + i * 1.9)) : 0.55 + 0.25 * Math.sin(time * 2.2 + i * 0.9); b.scale.set(1, Math.max(0.42, level), 1); }
  else if (look.mouth === 'smile' || look.mouth === 'cat') { const b = B.mouth0; b.position.copy(head.on(0, m, 1.06)); b.rotation.set(0, 0, music ? 0.10 * Math.sin(beat * Math.PI) : 0); b.scale.set(1 + (music ? 0.10 * pulse : 0.02 * Math.sin(time * 1.3)), 1 + (music ? 0.55 * pulse : 0.05 * Math.sin(time * 1.3)), 1); }
  else if (look.mouth === 'grille') { const p = head.on(0, m, 1.055); for (const i of [0, 1]) { const b = B['mouth' + i]; b.position.copy(p); b.rotation.set(0, 0, 0); if (i === 0) b.scale.set(1, music ? 0.35 + 0.8 * pulse * (0.75 + 0.25 * Math.sin(beat * 5.1)) : 0.5 + 0.15 * Math.sin(time * 2.2), 1); } }
  else if (look.mouth === 'wave') {
    const high = music ? 0.0040 + 0.0100 * pulse : 0.0036;
    for (let i = 0; i < 5; i++) { const b = B['mouth' + i]; b.position.set(0, high * Math.sin(i * 1.75 + (music ? beat * TAU : time * 2.4)) * (i === 0 || i === 4 ? 0.55 : 1), 0); b.rotation.set(0, 0, 0); b.scale.set(1, 1, 1); }
  }
  B.ant1.rotation.set(an * 0.6 - 0.12, 0, 0.14 + as * 0.6); B.ant2.rotation.set(an * 0.9 - 0.06, 0, as * 0.9); B.ant3.rotation.set(an * 0.6 - 0.12, 0, -0.14 + as * 0.6); B.ant4.rotation.set(an * 0.9 - 0.06, 0, as * 0.9);
}

// ---- hats ----
/** Follows the head from its edge up to the top. thick(t, yaw): metres above the shell, t from 0 (edge) to 1 (top) */
const crown = (head, nu, nv, thick, far, lift = () => 0) => closed(net(nu, nv, (u, v) => { const yaw = u * TAU, e = head.edge(yaw), p = head.ray(yaw, lerp(e, Math.PI / 2, v), thick(v, yaw)); p.y += lift(v); return p; }, far));
function beanie(head, a, phones) {
  const rib = (yaw) => 0.0011 * Math.cos(yaw * 28), WOOL = '#d19a35', CUFF = '#8f5b2c', POM = '#ead9b6';
  a('matte', crown(head, 112, 14, (t, yaw) => 0.0095 + rib(yaw) * (1 - t * 0.7) + (phones ? 0 : 0.010 * Math.sin(t * Math.PI)), [56, 10], phones ? undefined : (t) => 0.006 * t), { c: WOOL });
  a('matte', closed(net(112, 8, (u, v) => { const yaw = u * TAU, q = v * Math.PI, out = 0.004 + 0.0125 * Math.sqrt(Math.sin(Math.min(q, Math.PI - 1e-6))) + rib(yaw) * 1.3 * Math.sin(q); return head.ray(yaw, head.edge(yaw) - 0.05 + 0.30 * v, out); }, [56, 5])), { c: CUFF });
  if (!phones) a('matte', new T.IcosahedronGeometry(0.021, 3), { p: [0, head.y + head.b + 0.030, 0], c: POM });
}
function cap(head, a, phones) {
  const CLOTH = '#2f3d4f', BILL = '#e0a63c';
  a('matte', crown(head, 64, 14, (t, yaw) => 0.0085 + 0.004 * Math.sin(t * Math.PI) - 0.0012 * Math.pow(Math.abs(Math.cos(yaw * 3)), 40), [40, 8], (t) => (phones ? 0 : 0.004 * t)), { c: CLOTH });
  const hem = []; for (let i = 0; i < 48; i++) { const yaw = i / 48 * TAU; hem.push(head.ray(yaw, head.edge(yaw) + 0.012, 0.0075)); } a('matte', tube(hem, 0.0036, 96, 6, true), { c: BILL });
  const U = Math.min(1.0, Math.atan2(head.a * 0.86, head.c)), M = 9; // the peak: out along the top, round the rim and back underneath
  a('matte', net(28, M * 2 + 1, (i, j) => { const u = 1 - i * 2, k = j * (M * 2 + 1), under = k > M, v = under ? (M * 2 + 1 - k) / M : k / M, yaw = u * U, p = head.ray(yaw, head.edge(yaw) + 0.012, 0.004), far = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.3)), 0.6), out = 0.074 * far * v; p.z += out; p.x *= 1 + 0.10 * v * (1 - u * u); p.y += (-0.012 * v * v - 0.022 * u * u * v) * far + (under ? -0.0034 : 0.0012); return p; }, [14, 7]), { c: BILL });
  if (!phones) a('matte', new T.SphereGeometry(0.0075, 12, 8), { p: [0, head.y + head.b + 0.0145, 0], s: [1, 0.6, 1], c: BILL });
}
