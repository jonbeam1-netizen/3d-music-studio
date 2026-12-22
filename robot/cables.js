// Loose cables that swing: free ones hanging from the head, and ones running between joints.
// All of them share one mesh that is refreshed every frame.
import * as T from '../lib/three.module.min.js';
import { V } from '../core/geo.js';
import { TAU, clamp, lerp } from '../core/util.js';
import { partOf } from './clear.js';
import { shadowFar } from './far.js';

const RAD = 6, FR = 26; // corners per ring, rings per free cable
const FEW = [0, 2, 3, 5, 6], ALL = [0, 1, 2, 3, 4, 5, 6];
const a = V(), b = V(), c = V(), d = V(), m = V();
// All sums work on these numbers over and over, so a picture leaves nothing behind for the browser to clean up.
const COS = new Float64Array(RAD + 1), SIN = new Float64Array(RAD + 1); for (let j = 0; j <= RAD; j++) { COS[j] = Math.cos(j / RAD * TAU); SIN[j] = Math.sin(j / RAD * TAU); }
const K = new Float64Array(3 * 18), TIP = [[0, 0.0092], [0.026, 0.0092], [0.0275, 0.0062], [0.0275, 0.0042], [0.047, 0.0042], [0.052, 0.0008]];
const ENDS = { plug: TIP, big: [[0, 0.0125], [0.026, 0.0125], [0.028, 0.0088], [0.028, 0.0056], [0.050, 0.0056], [0.057, 0.0010]], bead: [[-0.004, 0.0128], [0.012, 0.0128], [0.0135, 0.0105], [0.019, 0.0095], [0.024, 0.0070], [0.027, 0.0008]] }; // bead: a brass ring round the end of a thick strand

export class Cables {
  constructor(bones) { this.bones = bones; this.free = []; this.links = []; this.rings = 0; this.left = 0; }
  // Free cable: starts in a socket (pos, dir in the bone's space) and ends in a plug.
  // stiff: 0 hangs, 1 stands up like a brush; tip: which end it has; knob: how knotty it is; coil: number of curls, coilR wide
  addFree(bone, pos, dir, len, color, r = 0.0058, { stiff = 0, tip = 'plug', knob = 0, coil = 0, coilR = 0.012, n = 8 } = {}) { // n: points that swing
    const fr = coil ? coil * 9 : n > 8 ? 34 : FR; this.free.push({ bone: this.bones[bone], pos, dir: dir.clone().normalize(), n, seg: len / (n - 1), p: new Float64Array(n * 3), q: new Float64Array(n * 3), root: V(), rd: V(), live: false, color: new T.Color(color), r, at: this.rings, stiff, tip: ENDS[tip], bead: tip === 'bead', knob, coil, coilR, fr, way: curve(n, fr) });
    this.rings += fr + 6;
  }
  /** Other hair: the free cables are taken off, add() puts new ones on, and the links stay. */
  change(add) { this.free = []; this.rings = 0; add(this); for (const l of this.links) { l.at = this.rings; this.rings += l.n; } this.shape(); }
  // Link: from bone A to bone B; k = how far it bulges out. coil = number of curls.
  addLink(A, pa, da, Bn, pb, db, color, { r = 0.0045, k = 0.5, coil = 0, coilR = 0.011 } = {}) {
    const n = coil ? coil * 9 : 14;
    this.links.push({ A: this.bones[A], pa: V(...pa), da: V(...da).normalize(), B: this.bones[Bn], pb: V(...pb), db: V(...db).normalize(), color: new T.Color(color), r, k, coil, coilR, n, at: this.rings, lag: V(), vel: V(), has: false });
    this.rings += n;
  }
  finish(material) {
    this.mesh = new T.Mesh(new T.BufferGeometry(), material); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.name = 'robot cables'; this.shape(); return this.mesh;
  }
  /** The list of triangles for the cables there are. */
  shape() {
    const nv = this.rings * (RAD + 1);
    this.P = new Float32Array(nv * 3); this.N = new Float32Array(nv * 3); const C = new Float32Array(nv * 3), I = [];
    const paint = (at, n, col) => { for (let i = 0; i < n; i++) for (let j = 0; j <= RAD; j++) { const k = ((at + i) * (RAD + 1) + j) * 3, q = col(i); C[k] = q.r; C[k + 1] = q.g; C[k + 2] = q.b; } for (let i = 0; i < n - 1; i++) for (let j = 0; j < RAD; j++) { const k = (at + i) * (RAD + 1) + j; I.push(k, k + 1, k + RAD + 1, k + 1, k + RAD + 2, k + RAD + 1); } };
    const gold = new T.Color('#d9a84e'), ink = new T.Color('#1d1b20');
    for (const f of this.free) paint(f.at, f.fr + 6, f.bead ? (i) => (i < f.fr || i > f.fr + 1 ? f.color : gold) : (i) => (i < f.fr ? f.color : i < f.fr + 3 ? ink : gold));
    for (const l of this.links) paint(l.at, l.n, () => l.color);
    const g = new T.BufferGeometry(), near = I.length, link = (at, n, by, few = FEW) => { for (let i = 0; i < n - 1; i += by) for (let j = 0; j < few.length - 1; j++) { const o = (at + i) * (RAD + 1), u = (at + Math.min(n - 1, i + by)) * (RAD + 1), x = few[j], y = few[j + 1]; I.push(o + x, o + y, u + x, o + y, u + y, u + x); } };
    for (const f of this.free) { link(f.at, f.fr, f.coil ? 1 : 2, f.coil ? FEW : ALL); link(f.at + f.fr, 6, 1); } for (const l of this.links) link(l.at, l.n, l.coil ? 1 : 2, l.coil ? FEW : ALL); // far away: every second ring, thin ones with four corners
    g.setAttribute('position', new T.BufferAttribute(this.P, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', new T.BufferAttribute(this.N, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(I);
    // which part of the robot every ring belongs to (see clear.js)
    const Q = new Float32Array(nv * 2), part = (at, n, from, to) => { for (let i = 0; i < n; i++) { const t = i / (n - 1), z = from[1] >= to[1] ? from[0] : to[0]; for (let j = 0; j <= RAD; j++) { const k = ((at + i) * (RAD + 1) + j) * 2; Q[k] = z; Q[k + 1] = lerp(from[1], to[1], t); } } };
    for (const f of this.free) part(f.at, f.fr + 6, [3, 1], [3, 1]);
    for (const l of this.links) part(l.at, l.n, partOf(l.A.name, l.pa.y), partOf(l.B.name, l.pb.y));
    g.setAttribute('aPart', new T.BufferAttribute(Q, 2));
    this.mesh.geometry.dispose(); this.mesh.geometry = g; this.mesh.userData.lod = { near, far: false, sizes: new Float32Array([9]), nearEnd: new Uint32Array([near]), farEnd: new Uint32Array([I.length]) }; g.setDrawRange(0, near); shadowFar(this.mesh);
  }
  /** One circle of points around (px, py, pz), across the direction (tx, ty, tz), which has length 1. */
  ring(i, px, py, pz, tx, ty, tz, r) {
    const { P, N } = this; let nx = 0.31, ny = 0.05, nz = 0.95; if (Math.abs(nx * tx + ny * ty + nz * tz) > 0.9) { nx = 1; ny = 0; nz = 0; }
    let bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx; const l = 1 / (Math.sqrt(bx * bx + by * by + bz * bz) || 1); bx *= l; by *= l; bz *= l;
    nx = by * tz - bz * ty; ny = bz * tx - bx * tz; nz = bx * ty - by * tx;
    for (let j = 0, k = i * (RAD + 1) * 3; j <= RAD; j++, k += 3) {
      const x = COS[j], y = SIN[j], ux = nx * x + bx * y, uy = ny * x + by * y, uz = nz * x + bz * y;
      N[k] = ux; N[k + 1] = uy; N[k + 2] = uz; P[k] = px + ux * r; P[k + 1] = py + uy * r; P[k + 2] = pz + uz * r;
    }
  }
  reset() { for (const f of this.free) f.live = false; for (const l of this.links) l.has = false; this.left = 0; }
  // balls: [{p, r}] soft body parts the free cables rest on (world space)
  update(dt, balls) {
    const H = 1 / 120; this.left = Math.min(this.left + dt, 0.1); const steps = Math.floor(this.left / H + 1e-6); this.left -= steps * H;
    const nb = this.nb = balls.length, S = this.S ??= new Float64Array(64); for (let i = 0; i < nb; i++) { const s = balls[i]; S[i * 4] = s.p.x; S[i * 4 + 1] = s.p.y; S[i * 4 + 2] = s.p.z; S[i * 4 + 3] = s.r; }
    for (let i = 0; i < this.free.length; i++) this.hang(this.free[i], steps, H);
    for (let i = 0; i < this.links.length; i++) this.link(this.links[i], dt);
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.normal.needsUpdate = true;
  }
  hang(f, steps, H) {
    const M = f.bone.matrixWorld, { p, q, n } = f; a.copy(f.pos).applyMatrix4(M); d.copy(f.dir).transformDirection(M);
    if (!f.live) {
      f.live = true; f.root.copy(a); f.rd.copy(d);
      for (let i = 0; i < n; i++) { const along = Math.min(i, 1.4) * f.seg; q[i * 3] = p[i * 3] = a.x + d.x * along; q[i * 3 + 1] = p[i * 3 + 1] = a.y + d.y * along - Math.max(0, i - 1.4) * f.seg; q[i * 3 + 2] = p[i * 3 + 2] = a.z + d.z * along; }
      for (let s = 0; s < 240; s++) this.step(f, a, d, H);
    }
    for (let s = 1; s <= steps; s++) { const t = s / steps; b.lerpVectors(f.root, a, t); c.lerpVectors(f.rd, d, t).normalize(); this.step(f, b, c, H); }
    if (steps) { f.root.copy(a); f.rd.copy(d); }
    // draw: a smooth curve through the points, one more in front and one behind; the socket end follows the head exactly
    const mx = a.x - p[0], my = a.y - p[1], mz = a.z - p[2], e = (n - 1) * 3, z = (n + 1) * 3;
    for (let i = 0; i < n * 3; i++) K[i + 3] = p[i];
    K[3] += mx; K[4] += my; K[5] += mz; K[6] += mx; K[7] += my; K[8] += mz; // the first two
    for (let k = 0; k < 3; k++) { K[k] = 2 * p[k] - p[k + 3] + (k === 0 ? mx : k === 1 ? my : mz); K[z + k] = 2 * p[e + k] - p[e - 3 + k]; }
    let x = 0, y = 0, w = 0, tx = 0, ty = 0, tz = 1;
    const { MIX, AT } = f.way, FR = f.fr, TIP = f.tip;
    for (let i = 0; i < FR; i++) {
      const k = AT[i] * 3, o = i * 8, m0 = MIX[o], m1 = MIX[o + 1], m2 = MIX[o + 2], m3 = MIX[o + 3], d0 = MIX[o + 4], d1 = MIX[o + 5], d2 = MIX[o + 6], d3 = MIX[o + 7];
      x = K[k] * m0 + K[k + 3] * m1 + K[k + 6] * m2 + K[k + 9] * m3; y = K[k + 1] * m0 + K[k + 4] * m1 + K[k + 7] * m2 + K[k + 10] * m3; w = K[k + 2] * m0 + K[k + 5] * m1 + K[k + 8] * m2 + K[k + 11] * m3;
      tx = K[k] * d0 + K[k + 3] * d1 + K[k + 6] * d2 + K[k + 9] * d3; ty = K[k + 1] * d0 + K[k + 4] * d1 + K[k + 7] * d2 + K[k + 10] * d3; tz = K[k + 2] * d0 + K[k + 5] * d1 + K[k + 8] * d2 + K[k + 11] * d3;
      const l = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1); tx *= l; ty *= l; tz *= l;
      if (f.coil) this.curl(f, i, x, y, w, tx, ty, tz); else this.ring(f.at + i, x, y, w, tx, ty, tz, f.knob ? f.r * (1 + f.knob * (i % 2 ? 1 : -1)) : f.r);
    }
    for (let i = 0; i < 6; i++) { const o = TIP[i][0]; this.ring(f.at + FR + i, x + tx * o, y + ty * o, w + tz * o, tx, ty, tz, TIP[i][1]); } // the plug
  }
  /** One ring of a curly cord round the way the free cable takes. */
  curl(f, i, x, y, w, tx, ty, tz) {
    const t = i / (f.fr - 1), at = t * f.coil * TAU, k = f.coilR * Math.min(1, Math.min(t, 1 - t) * 9), co = Math.cos(at), si = Math.sin(at), s = k * f.coil * TAU / (f.seg * (f.n - 1));
    let ux = ty * 0.95 - tz * 0.05, uy = tz * 0.31 - tx * 0.95, uz = tx * 0.05 - ty * 0.31, q = 1 / (Math.sqrt(ux * ux + uy * uy + uz * uz) || 1); ux *= q; uy *= q; uz *= q;
    const vx = uy * tz - uz * ty, vy = uz * tx - ux * tz, vz = ux * ty - uy * tx;
    x += (vx * co + ux * si) * k; y += (vy * co + uy * si) * k; w += (vz * co + uz * si) * k; tx += (ux * co - vx * si) * s; ty += (uy * co - vy * si) * s; tz += (uz * co - vz * si) * s; q = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1);
    this.ring(f.at + i, x, y, w, tx * q, ty * q, tz * q, f.r);
  }
  link(l, dt) {
    const A = l.A.matrixWorld, B = l.B.matrixWorld; a.copy(l.pa).applyMatrix4(A); c.copy(l.da).transformDirection(A); b.copy(l.pb).applyMatrix4(B); d.copy(l.db).transformDirection(B);
    const len = a.distanceTo(b) * l.k * 3; c.multiplyScalar(len); d.multiplyScalar(-len); m.copy(a).add(b).multiplyScalar(0.5);
    if (!l.has) { l.has = true; l.lag.copy(m); l.vel.set(0, 0, 0); }
    const w = 26, z = 0.32, parts = Math.max(1, Math.ceil(dt / 0.009)), h = dt / parts, { lag, vel } = l; // loose spring pulling the middle after the body
    for (let s = 0; s < parts; s++) { vel.x += (w * w * (m.x - lag.x) - 2 * z * w * vel.x) * h; vel.y += (w * w * (m.y - lag.y) - 2 * z * w * vel.y) * h; vel.z += (w * w * (m.z - lag.z) - 2 * z * w * vel.z) * h; lag.addScaledVector(vel, h); }
    const ox = clamp(lag.x - m.x, -0.05, 0.05), oy = clamp(lag.y - m.y, -0.05, 0.05), oz = clamp(lag.z - m.z, -0.05, 0.05);
    const ax = a.x, ay = a.y, az = a.z, bx = b.x, by = b.y, bz = b.z, cx = c.x, cy = c.y, cz = c.z, dx = d.x, dy = d.y, dz = d.z;
    for (let i = 0; i < l.n; i++) {
      const t = i / (l.n - 1), t2 = t * t, t3 = t2 * t, h1 = 2 * t3 - 3 * t2 + 1, h2 = t3 - 2 * t2 + t, h3 = -2 * t3 + 3 * t2, h4 = t3 - t2, bell = Math.sin(t * Math.PI) * 0.6;
      let px = ax * h1 + cx * h2 + bx * h3 + dx * h4 + ox * bell, py = ay * h1 + cy * h2 + by * h3 + dy * h4 + oy * bell, pz = az * h1 + cz * h2 + bz * h3 + dz * h4 + oz * bell;
      const e1 = 6 * t2 - 6 * t, e2 = 3 * t2 - 4 * t + 1, e4 = 3 * t2 - 2 * t; let tx = (ax - bx) * e1 + cx * e2 + dx * e4, ty = (ay - by) * e1 + cy * e2 + dy * e4, tz = (az - bz) * e1 + cz * e2 + dz * e4;
      let q = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1); tx *= q; ty *= q; tz *= q;
      if (l.coil) {
        const w1 = t * l.coil * TAU, k = l.coilR * Math.min(1, Math.min(t, 1 - t) * 12), co = Math.cos(w1), si = Math.sin(w1), f = k * 7 / 0.05;
        let ux = ty * 0.95 - tz * 0.05, uy = tz * 0.31 - tx * 0.95, uz = tx * 0.05 - ty * 0.31; q = 1 / (Math.sqrt(ux * ux + uy * uy + uz * uz) || 1); ux *= q; uy *= q; uz *= q;
        const vx = uy * tz - uz * ty, vy = uz * tx - ux * tz, vz = ux * ty - uy * tx;
        px += (vx * co + ux * si) * k; py += (vy * co + uy * si) * k; pz += (vz * co + uz * si) * k;
        tx += (ux * co - vx * si) * f; ty += (uy * co - vy * si) * f; tz += (uz * co - vz * si) * f; q = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1); tx *= q; ty *= q; tz *= q;
      }
      this.ring(l.at + i, px, py, pz, tx, ty, tz, l.r);
    }
  }
  step(f, root, dir, h) {
    const { p, q, n, seg } = f, g = 14 * h * h, e3 = n * 3, S = this.S, nb = this.nb;
    for (let i = 6; i < e3; i++) { const v = (p[i] - q[i]) * 0.98; q[i] = p[i]; p[i] += v; } for (let i = 7; i < e3; i += 3) p[i] -= g;
    p[0] = root.x; p[1] = root.y; p[2] = root.z; p[3] = root.x + dir.x * seg; p[4] = root.y + dir.y * seg; p[5] = root.z + dir.z * seg;
    if (f.stiff) for (let i = 2; i < n; i++) { const k = f.stiff * (1 - 0.6 * i / n), j = i * 3; p[j] += (root.x + dir.x * seg * i - p[j]) * k; p[j + 1] += (root.y + dir.y * seg * i - p[j + 1]) * k; p[j + 2] += (root.z + dir.z * seg * i - p[j + 2]) * k; }
    for (let it = 0; it < 5; it++) {
      for (let i = 6; i < e3; i += 3) { // the length of every piece
        const dx = p[i] - p[i - 3], dy = p[i + 1] - p[i - 2], dz = p[i + 2] - p[i - 1], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, w = i === 6 ? 1 : 0.5, e = (l - seg) / l * w; p[i] -= dx * e; p[i + 1] -= dy * e; p[i + 2] -= dz * e;
        if (i > 6) { p[i - 3] += dx * e; p[i - 2] += dy * e; p[i - 1] += dz * e; }
      }
      const min = seg * 1.72; for (let i = 6; i < e3; i += 3) { const dx = p[i] - p[i - 6], dy = p[i + 1] - p[i - 5], dz = p[i + 2] - p[i - 4], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; if (l < min) { const e = (l - min) / l * 0.35; p[i] -= dx * e; p[i + 1] -= dy * e; p[i + 2] -= dz * e; } } // no sharp bends
      for (let s = 0; s < nb; s++) { const sx = S[s * 4], sy = S[s * 4 + 1], sz = S[s * 4 + 2], r = S[s * 4 + 3]; for (let i = 6; i < e3; i += 3) { const dx = p[i] - sx, dy = p[i + 1] - sy, dz = p[i + 2] - sz, l2 = dx * dx + dy * dy + dz * dz; if (l2 < r * r) { const l = Math.sqrt(l2) || 1, e = (r - l) / l; p[i] += dx * e; p[i + 1] += dy * e; p[i + 2] += dz * e; } } }
    }
  }
}
/** The curve runs near the points (cubic B-spline). Worked out once for each number of points and rings. */
const CURVES = {}; // by number of points and rings
function curve(n, FR) {
  const key = n + ' ' + FR; if (CURVES[key]) return CURVES[key]; const MIX = new Float64Array(FR * 8), AT = new Int32Array(FR); // how much of its four nearest points goes into every ring, and into its direction
  for (let i = 0; i < FR; i++) {
    const u = i / (FR - 1) * (n - 1), k = Math.min(Math.floor(u), n - 2), t = u - k, t2 = t * t, t3 = t2 * t; AT[i] = k;
    MIX.set([(1 - 3 * t + 3 * t2 - t3) / 6, (4 - 6 * t2 + 3 * t3) / 6, (1 + 3 * t + 3 * t2 - 3 * t3) / 6, t3 / 6, (-1 + 2 * t - t2) / 2, (-4 * t + 3 * t2) / 2, (1 + 2 * t - 3 * t2) / 2, t2 / 2], i * 8);
  }
  return (CURVES[key] = { MIX, AT });
}
