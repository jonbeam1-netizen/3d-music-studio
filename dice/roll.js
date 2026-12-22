// How dice fall. Everybody at the table works the fall out for themselves from the same few numbers (where, how fast, the
// number behind the throw), so all see the same dice roll. What they show at the end is known before (sets.js): the fall is
// real, and then the dice are turned inside their own shape so that the right face ends up on top. No picture in here.
import * as T from '../lib/three.module.min.js';
import { clamp, rng } from '../core/util.js';

/** Which way face 0..5 of a die looks, and where the top of its picture is (as T.BoxGeometry lays its pictures). Two that lie across add up to 5. */
export const N = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, 0, -1], [-1, 0, 0], [0, -1, 0]], U = [[0, 0, -1], [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 0, 1]];
/** T.BoxGeometry has its sides in the order +x -x +y -y +z -z; this is the face each one shows. */ export const SIDE = [1, 4, 0, 5, 2, 3];
const V = (a) => new T.Vector3(...a), basis = (n, u) => { const y = V(n), z = V(u).negate(), x = new T.Vector3().crossVectors(y, z); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); };
const BASE = N.map((n, f) => basis(n, U[f]).invert()), Y1 = V([0, 1, 0]);
/** Lying with face f up, its picture the right way round for somebody on the side of angle a (0 = south). */
export const lying = (f, a = 0, out = new T.Quaternion()) => out.setFromAxisAngle(Y1, a).multiply(BASE[f]);
const TURNS = []; for (const a of N) for (const b of N) if (!a.some((v, i) => v * b[i])) TURNS.push(basis(a, b));

const G = 5.4, DT = 1 / 480, EVERY = 4, LONGEST = 2.5; // a little slower than on earth, so that the eye can follow
/** bodies: [{ edge, x, y, z, vx, vy, vz }] metres from the middle of the table, y above the felt. wall: radius of the ring; hub: radius of what stands in the middle, 0 = nothing.
 *  -> { seconds, rate, end, dice: [{ at: Float32Array of [x, y, z, qx, qy, qz, qw], up }], hits: [{ t, i, strength, left }] } */
export function fall(bodies, { seed, wall, hub = 0, hubTop = 0.08 }) {
  const r = rng(seed + 17), B = bodies.map((b) => ({ ...b, h: b.edge / 2, I: 6 / (b.edge * b.edge), q: new T.Quaternion(r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5).normalize(), v: V([b.vx, b.vy, b.vz]), w: V([(b.vz * 14 + (r() - 0.5) * 16), (r() - 0.5) * 14, (-b.vx * 14 + (r() - 0.5) * 16)]), p: V([b.x, b.y, b.z]), still: 0, last: -1, at: [] }));
  const c = new T.Vector3(), vp = new T.Vector3(), n = new T.Vector3(), t = new T.Vector3(), x = new T.Vector3(), dq = new T.Quaternion(), hits = []; let step = 0, time = 0;
  const knock = (b, e, mu) => { // one corner c (from the middle of b) against a wall that looks along n
    vp.crossVectors(b.w, c).add(b.v); const vn = vp.dot(n); if (vn >= 0) return 0; x.crossVectors(c, n); const jn = -(1 + (vn < -0.22 ? e : 0)) * vn / (1 + b.I * x.lengthSq()); b.v.addScaledVector(n, jn); b.w.addScaledVector(x, jn * b.I);
    t.copy(vp).addScaledVector(n, -vn); const s = t.length(); if (s > 1e-5) { t.multiplyScalar(1 / s); x.crossVectors(c, t); const jt = -Math.min(mu * jn, s / (1 + b.I * x.lengthSq())); b.v.addScaledVector(t, jt); b.w.addScaledVector(x, jt * b.I); } return -vn;
  };
  for (; time < LONGEST; time += DT, step++) {
    if (step % EVERY === 0) { for (const b of B) b.at.push(b.p.x, b.p.y, b.p.z, b.q.x, b.q.y, b.q.z, b.q.w); if (B.every((b) => b.still > 0.05)) break; }
    for (let i = 0; i < B.length; i++) {
      const b = B[i]; if (b.still > 0.05) continue; b.v.y -= G * DT; b.p.addScaledVector(b.v, DT); const wl = b.w.length(); if (wl > 26) b.w.multiplyScalar(26 / wl); if (wl > 1e-6) { dq.setFromAxisAngle(x.copy(b.w).normalize(), Math.min(wl, 26) * DT); b.q.premultiply(dq).normalize(); }
      let deep = 0, hard = 0, touch = 0, px = 0, pz = 0;
      for (let k = 0; k < 8; k++) {
        c.set(k & 1 ? b.h : -b.h, k & 2 ? b.h : -b.h, k & 4 ? b.h : -b.h).applyQuaternion(b.q); const Y = b.p.y + c.y, X = b.p.x + c.x, Z = b.p.z + c.z, d = Math.hypot(X, Z);
        if (Y < 0) { touch++; deep = Math.max(deep, -Y); n.set(0, 1, 0); hard = Math.max(hard, knock(b, 0.46, 0.36)); }
        if (d > wall) { n.set(-X / d, 0, -Z / d); px += n.x * (d - wall) * 0.5; pz += n.z * (d - wall) * 0.5; hard = Math.max(hard, knock(b, 0.5, 0.15) * 0.7); }
      }
      const d = Math.hypot(b.p.x, b.p.z), near = hub + b.h * 1.12; if (hub && d < near && b.p.y < hubTop + b.h) { if (d < 1e-4) n.set(1, 0, 0); else n.set(b.p.x / d, 0, b.p.z / d); px += n.x * (near - d) * 0.3; pz += n.z * (near - d) * 0.3; c.copy(n).multiplyScalar(-b.h); hard = Math.max(hard, knock(b, 0.4, 0.2) * 0.7); }
      b.p.y += deep * 0.7; b.p.x += px; b.p.z += pz; if (touch) { const f = Math.exp(-(touch > 2 ? 4.5 : 1.0) * DT); b.w.multiplyScalar(f); if (touch > 2) { b.v.x *= f; b.v.z *= f; } }
      if (hard > 0.28 && time - b.last > 0.045) { b.last = time; hits.push({ t: time, i, strength: clamp(hard / 1.7, 0.08, 1), left: clamp((b.v.length() + b.w.length() * b.h) / 2.2, 0, 1) }); }
      const flat = Math.max(Math.abs(x.set(1, 0, 0).applyQuaternion(b.q).y), Math.abs(x.set(0, 1, 0).applyQuaternion(b.q).y), Math.abs(x.set(0, 0, 1).applyQuaternion(b.q).y)); b.still = flat > 0.996 && b.p.y < b.h + 0.003 && b.v.lengthSq() < 0.004 && b.w.lengthSq() < 1.2 ? b.still + DT : 0;
    }
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { // dice against dice: as if they were balls, which nobody sees at this speed
      const a = B[i], b = B[j], far = (a.edge + b.edge) * 0.60; n.subVectors(b.p, a.p); const d = n.length(); if (d >= far || d < 1e-6) continue; n.multiplyScalar(1 / d); if (Math.abs(n.y) > 0.6) { n.y *= 0.4; n.normalize(); } const push = (far - d) * 0.25; a.p.addScaledVector(n, -push); b.p.addScaledVector(n, push);
      const vn = vp.subVectors(b.v, a.v).dot(n); if (vn < 0) { const J = -0.7 * vn; a.v.addScaledVector(n, -J); b.v.addScaledVector(n, J); if (vn < -0.08) a.still = b.still = 0; if (vn < -0.4 && time - a.last > 0.045) { a.last = time; hits.push({ t: time, i, strength: clamp(-vn / 2, 0.08, 1), left: 0.5 }); } }
    }
  }
  const end = B[0].at.length / 7 - 1, rate = 1 / (DT * EVERY), soft = Math.min(end, Math.round(0.16 * rate)), q = new T.Quaternion(), fix = new T.Quaternion(), none = new T.Quaternion(); let lean = 0;
  const dice = B.map((b) => { // the last moment: flat on the felt, also when one still leaned
    q.set(...b.at.slice(-4)); let up = 0, best = -2; for (let f = 0; f < 6; f++) { const y = c.set(...N[f]).applyQuaternion(q).y; if (y > best) { best = y; up = f; } } lean = Math.max(lean, 1 - best); fix.setFromUnitVectors(c.set(...N[up]).applyQuaternion(q).normalize(), Y1); const low = b.at[end * 7 + 1] - b.h;
    for (let s = end - soft; s <= end; s++) { const k = soft ? (s - end + soft) / soft : 1, e = k * k * (3 - 2 * k), o = s * 7; q.set(b.at[o + 3], b.at[o + 4], b.at[o + 5], b.at[o + 6]).premultiply(dq.copy(none).slerp(fix, e)); b.at[o + 1] = Math.max(b.h, b.at[o + 1] - low * e); b.at[o + 3] = q.x; b.at[o + 4] = q.y; b.at[o + 5] = q.z; b.at[o + 6] = q.w; }
    return { at: Float32Array.from(b.at), up };
  });
  return { seconds: end / rate, rate, end, dice, hits, lean };
}
/** How a die has to sit inside its falling shape so that it ends with face f up, turned as little as possible away from the pose `home`. */
export function inside(path, end, f, home) {
  const o = end * 7, q = new T.Quaternion(path.at[o + 3], path.at[o + 4], path.at[o + 5], path.at[o + 6]), a = V(N[path.up]), w = new T.Vector3(), e = new T.Quaternion(); let best = null, near = -1;
  for (const s of TURNS) { if (w.set(...N[f]).applyQuaternion(s).dot(a) < 0.9) continue; const k = Math.abs(e.copy(q).multiply(s).dot(home)); if (k > near) { near = k; best = s; } } return best;
}
const q1 = new T.Quaternion(), q2 = new T.Quaternion();
/** Where a die is, t seconds after the throw. */
export function along(path, rate, end, t, pos, quat) { const s = clamp(t * rate, 0, end), i = Math.max(0, Math.min(end - 1, Math.floor(s))), k = s - i, a = path.at, o = i * 7, p = o + 7; pos.set(a[o] + (a[p] - a[o]) * k, a[o + 1] + (a[p + 1] - a[o + 1]) * k, a[o + 2] + (a[p + 2] - a[o + 2]) * k); quat.copy(q1.set(a[o + 3], a[o + 4], a[o + 5], a[o + 6])).slerp(q2.set(a[p + 3], a[p + 4], a[p + 5], a[p + 6]), k); }
