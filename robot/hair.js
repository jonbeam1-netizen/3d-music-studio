// The hair of the robot is made of cables that are plugged into its head. Here is where they start and what they are like;
// how they hang and swing is cables.js. The usual robot has the first list, exactly as it always was.
import * as T from '../lib/three.module.min.js';
import { cyl, tube, V } from '../core/geo.js';
import { TAU, lerp } from '../core/util.js';
import { DYE } from './look.js';

const IRON = '#3b3a3f', BRASS = '#d0a052', INK = '#1c1a1d', BACK = Math.PI;
const MIX = ['#e2743a', '#efe2c6', '#2b2a30', '#d9a441', '#c9463a', '#2b2a30', '#5f8fa0', '#2b2a30', '#e2743a'];
// one cable: [yaw, pitch, length]. Yaw 0 is the face, 3.14 the back; pitch 1.57 is the top. Between the cups of the headphones runs their band: nothing grows there. Two more numbers, where one is different from the rest: how stiff, and how far it points up.
const USUAL = [[3.14, 1.12, 0.40], [2.45, 0.86, 0.36], [-2.45, 0.86, 0.38], [2.75, 0.48, 0.42], [-2.75, 0.48, 0.40], [3.14, 0.70, 0.46], [3.14, 0.18, 0.38], [1.9, 1.08, 0.33], [-1.9, 1.08, 0.31]];
const CROP = [[3.14, 1.18, 0.10], [2.35, 1.08, 0.10], [-2.35, 1.08, 0.10], [3.14, 0.74, 0.10], [2.50, 0.70, 0.10], [-2.50, 0.70, 0.10], [2.80, 0.30, 0.09], [-2.80, 0.30, 0.09], [2.30, 0.24, 0.085], [-2.30, 0.24, 0.085], [0, 1.12, 0.050, 0.34, 0.1], [0.62, 1.10, 0.046, 0.34, -0.1], [-0.62, 1.10, 0.046, 0.34, -0.1]];
const COMB = [[0, 0.98, 0.040], [0, 1.15, 0.052], [0, 1.32, 0.060], [BACK, 1.22, 0.064], [BACK, 1.02, 0.064], [BACK, 0.82, 0.062], [BACK, 0.62, 0.058], [BACK, 0.42, 0.052], [BACK, 0.22, 0.046], [BACK, 0.02, 0.040]];
const STYLES = {
  usual: { at: USUAL },
  short: { at: CROP, r: 0.0062, stiff: 0.022, up: -0.45 },
  long: { at: [[3.14, 1.12, 0.74], [2.45, 0.92, 0.66], [-2.45, 0.92, 0.68], [2.80, 0.62, 0.74], [-2.80, 0.62, 0.70], [3.14, 0.40, 0.64], [2.35, 0.42, 0.58], [-2.35, 0.42, 0.60], [2.0, 1.12, 0.62], [-2.0, 1.12, 0.60]], n: 13 },
  mohawk: { at: COMB, r: 0.0088, stiff: 0.45, tip: 'big', up: 0.05 },
  tail: { at: Array.from({ length: 7 }, (_, i) => [BACK, 0.62, 0.36 + 0.05 * ((i * 3) % 4) / 3]), tail: true },
  dreads: { at: [[3.14, 1.14, 0.30], [2.40, 1.02, 0.29], [-2.40, 1.02, 0.28], [2.78, 0.72, 0.30], [-2.78, 0.72, 0.31], [2.28, 0.52, 0.27], [-2.28, 0.52, 0.27], [3.14, 0.36, 0.28], [2.66, 0.20, 0.25], [-2.66, 0.20, 0.25], [2.05, 0.92, 0.27], [-2.05, 0.92, 0.27]], r: 0.0105, tip: 'bead', knob: 0.13 },
  curly: { at: [[3.14, 1.10, 0.27], [2.40, 0.90, 0.25], [-2.40, 0.90, 0.26], [2.80, 0.46, 0.27], [-2.80, 0.46, 0.25], [3.14, 0.06, 0.22], [2.25, 0.30, 0.21], [-2.25, 0.30, 0.22]], r: 0.0036, coil: 7, coilR: 0.0135 },
  spikes: { at: [[0, 1.12, 0.050], [0.75, 0.98, 0.046], [-0.75, 0.98, 0.046], [3.14, 1.12, 0.055], [2.35, 0.98, 0.050], [-2.35, 0.98, 0.050], [2.78, 0.58, 0.052], [-2.78, 0.58, 0.052], [2.25, 0.42, 0.046], [-2.25, 0.42, 0.046], [3.14, 0.16, 0.050], [2.60, 0.02, 0.044], [-2.60, 0.02, 0.044]], r: 0.0072, stiff: 0.5, tip: 'big', up: 0 },
  bald: { at: [] },
};
const dyed = (look, i) => (look.dye === 'mix' ? MIX[i % MIX.length] : DYE[look.dye === 'two' && i % 2 ? look.c2 : look.c1]);

/** Every cable of this look: { p, d (start and direction, seen from the face bone), len, c (colour), r, stiff, tip, coil, coilR, knob, yaw, pitch } */
export function hairOf(look, head) {
  const S = STYLES[look.hair], n = S.at.length, hat = look.hat !== 'none', wide = look.ears === 'phones' ? 0.92 : 1.15;
  return S.at.map(([yaw, pitch, len, stiff = S.stiff, up = S.up ?? 0.25], i) => {
    const o = { len, c: dyed(look, i), r: S.r, stiff, tip: S.tip, coil: S.coil, coilR: S.coilR, knob: S.knob, n: S.n, yaw, pitch };
    if (S.tail) { // one knot, a bundle out of it
      const t = i / (n - 1) * TAU, q = i === n - 1 ? 0 : 1, high = hat ? head.edge(BACK) - 0.30 : 0.62, m = head.ray(BACK, high, 0.026), s = V(Math.cos(t) * 0.0095 * q, Math.sin(t) * 0.0095 * q, 0);
      o.p = m.add(s); o.d = V(s.x * 14, (hat ? -0.10 : 0.35) + s.y * 10, -1).normalize(); o.pitch = high; o.bare = true; return o;
    }
    if (hat) { // under a hat it comes out all round the back
      const t = n > 1 ? i / (n - 1) * 2 - 1 : 0; o.yaw = BACK + t * wide; o.pitch = head.edge(o.yaw) - 0.20 - (i % 2) * 0.26; o.p = head.ray(o.yaw, o.pitch, 0.009); o.d = head.ray(o.yaw, o.pitch).setY(S.stiff > 0.1 ? 0.012 : -0.02).normalize(); return o;
    }
    if (look.hair === 'usual' && head.id === 'usual') { o.p = head.on(yaw, pitch, 1.1); o.d = head.on(yaw, pitch, 1).normalize(); o.d.y += 0.25; return o; }
    o.p = head.ray(yaw, pitch, 0.009); o.d = head.ray(yaw, pitch); o.d.y -= head.y; o.d.normalize(); o.d.y += up; return o;
  });
}
/** What sits on the head for it: a socket for every cable, or the knot of a ponytail. a(material, shape, where) */
export function hairParts(look, head, a) {
  const list = hairOf(look, head), hat = look.hat !== 'none', lay = (d) => { const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); return [e.x, e.y, e.z]; };
  if (look.hair === 'tail') {
    const high = list[0].pitch, m = head.ray(BACK, high, 0.010), d = V(0, hat ? -0.10 : 0.35, -1), r = lay(d);
    a('metal', cyl(0.0205, 0.024, 0.026, 26), { p: m, r, c: BRASS }); a('matte', new T.TorusGeometry(0.0205, 0.0050, 8, 26), { p: m.clone().addScaledVector(d.normalize(), 0.012), r: [r[0] + Math.PI / 2, 0, 0], c: INK });
    if (!hat) for (let i = 0; i < 11; i++) { // combed back tightly from all sides into the knot
      const t = lerp(-2.05, 2.05, i / 10), y0 = t * 0.72, p0 = lerp(1.02, 0.36, Math.pow(Math.abs(t) / 2.05, 1.6)), A = head.ray(y0, p0, 0), B = head.ray(BACK, high, 0), l = [], c = V(0, head.y, 0);
      for (let k = 0; k <= 12; k++) { const q = V().lerpVectors(A, B, k / 12).sub(c); l.push(head.ray(Math.atan2(q.x, q.z), Math.atan2(q.y, Math.hypot(q.x, q.z)), k === 0 ? -0.002 : 0.0030)); }
      a('satin', tube(l, 0.0058, 30, 7), { c: dyed(look, i) });
    }
    return;
  }
  list.forEach((h, i) => {
    if (look.hair === 'usual' && head.id === 'usual' && !hat) { a('metal', cyl(0.0105, 0.0125, 0.02, 14), { p: head.on(h.yaw, h.pitch, 1.03), r: lay(head.on(h.yaw, h.pitch, 1)), c: i % 2 ? BRASS : IRON }); return; }
    const w = Math.max(1, (h.r || 0.0058) / 0.0082), n = head.ray(h.yaw, h.pitch); n.y -= head.y; a('metal', cyl(0.0105 * w, 0.0125 * w, 0.02, 14), { p: head.ray(h.yaw, h.pitch, 0.001), r: lay(n), c: i % 2 ? BRASS : IRON });
  });
}
