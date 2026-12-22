// Where a robot stands, how its cue lies and where its hands are; and how one walks around the table. Pure sums, seen from the
// middle of the table on the floor: x across, z along, y up. Angles: 0 looks along +z, as everywhere in the studio.
import { GEO, R } from './rules.js';
import { TOP } from './body.js';

export const LONG = 1.47; // the cue; its tip is at its own z = 0
const HX = GEO.outerHalfW, HZ = GEO.outerHalfL, KEEP = 0.23, ROUND = 0.42, TIP_Y = TOP + R + 0.002;
export const dirOf = (a) => [Math.sin(a), Math.cos(a)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), inside = (x, z, m) => Math.abs(x) < HX + m && Math.abs(z) < HZ + m;
/** For a shot along a from the cue ball: the feet, a little left of the line, as near as the table lets them. */
export function standFor(a, ball) { const [x, z] = dirOf(a); let s = 0.96, p = null; const at = (q) => [ball.x - x * q + z * 0.17, ball.z - z * q - x * 0.17]; for (; s < 3; s += 0.02) { p = at(s); if (!inside(p[0], p[1], KEEP)) break; } return { x: p[0], z: p[1], heading: a }; }
/** The nearest place beside the table, looking at it. */
export function besides(x, z, m = 0.36) { const X = HX + m, Z = HZ + m; let p; if (Math.abs(x) - X > Math.abs(z) - Z) p = [Math.sign(x || 1) * X, clamp(z, -Z, Z)]; else p = [clamp(x, -X, X), Math.sign(z || 1) * Z]; return { x: p[0], z: p[1], heading: Math.atan2(-p[0], -p[1] * 0.4) }; }
const crosses = (a, b) => { let t0 = 0, t1 = 1; for (const [p, d, h] of [[a[0], b[0] - a[0], HX + KEEP - 0.03], [a[1], b[1] - a[1], HZ + KEEP - 0.03]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(p) >= h) return false; continue; } let u = (-h - p) / d, v = (h - p) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 >= t1) return false; } return true; };
const CORNERS = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([x, z]) => [x * (HX + ROUND), z * (HZ + ROUND)]);
/** The way on foot: the next point to walk to, round the corners if the table lies between. */
export function way(from, to) {
  if (!crosses(from, to)) return { x: to[0], z: to[1], last: true }; const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); let best = 1e9, first = CORNERS[0];
  for (let i = 0; i < 4; i++) { if (crosses(from, CORNERS[i])) continue; for (const turn of [1, 3]) { let len = far(from, CORNERS[i]), j = i; for (let n = 0; n < 4; n++) { if (!crosses(CORNERS[j], to)) { if (len + far(CORNERS[j], to) < best) { best = len + far(CORNERS[j], to); first = CORNERS[i]; } break; } const k = (j + turn) % 4; len += far(CORNERS[j], CORNERS[k]); j = k; } } } return { x: first[0], z: first[1], last: false };
}
/** How steep the cue has to lie so that it passes over the rail behind the ball. */
export function rise(a, ball) { const [x, z] = dirOf(a), X = x > 0 ? (ball.x + GEO.halfW) / x : x < 0 ? (ball.x - GEO.halfW) / x : 9, Z = z > 0 ? (ball.z + GEO.halfL) / z : z < 0 ? (ball.z - GEO.halfL) / z : 9, d = Math.max(0.05, Math.min(X, Z) + 0.02); return clamp(Math.atan2(GEO.railTopHeight + 0.016 - R, d), 0.07, 0.5); }
/** The cue for a shot. back: metres between tip and ball. -> { tip, along (from the tip to the butt) } */
export function cueFor(a, ball, back) { const [x, z] = dirOf(a), e = rise(a, ball), c = Math.cos(e), s = Math.sin(e), along = [-x * c, s, -z * c], q = R + back; return { tip: [ball.x + along[0] * q, TIP_Y + along[1] * q, ball.z + along[2] * q], along }; }
export const IDLE = 0.03, PULL = 0.19; // metres between tip and ball before the pull, and how much the pull adds
/** Bent over the table. me: { x, z } the feet; back: as in cueFor. The left hand is the bridge and stays, the right one moves with the cue. */
export function aimHands(a, ball, me, back) {
  const [x, z] = dirOf(a), { tip, along } = cueFor(a, ball, IDLE), on = (s) => [tip[0] + along[0] * s, tip[1] + along[1] * s, tip[2] + along[2] * s], fwd = (tip[0] - me.x) * x + (tip[2] - me.z) * z, flat = Math.hypot(along[0], along[2]), pull = back - IDLE;
  const g = on(clamp((fwd + 0.02) / flat, 0.70, LONG - 0.12) + pull), b = on(Math.max(0.23, (fwd - 0.66) / flat)), felt = Math.abs(b[0]) < GEO.halfW - 0.02 && Math.abs(b[2]) < GEO.halfL - 0.02, floor = TOP + (felt ? 0.018 : inside(b[0], b[2], 0) ? GEO.railTopHeight + 0.018 : 0);
  return { bow: 1, look: [ball.x + x * 0.9, TOP, ball.z + z * 0.9],
    R: { p: [g[0] - z * 0.016, g[1] - 0.012, g[2] + x * 0.016], dir: [x * 0.12, -1, z * 0.12], palm: [z, 0.05, -x], curl: 1.05, spread: 0.02, own: true, elbow: null },
    L: { p: [b[0], Math.max(floor, b[1] - 0.020), b[2]], dir: [x, -0.10, z], palm: [0, -1, 0], curl: 0.10, spread: 0.16, own: true, elbow: null } };
}
/** Standing beside the table with the cue upright on the floor, both hands on it. */
export function restCue(me, heading) { const [x, z] = dirOf(heading), p = [me.x + x * 0.15 - z * 0.23, 0, me.z + z * 0.15 + x * 0.23]; return { tip: [p[0] - x * 0.03, LONG - 0.004, p[2] - z * 0.03], along: [x * 0.0204, -0.99979, z * 0.0204] }; }
export function restHands(me, heading, cue) {
  const [x, z] = dirOf(heading), { tip, along } = cue, on = (y) => { const s = (tip[1] - y) / -along[1]; return [tip[0] + along[0] * s, y, tip[2] + along[2] * s]; }, a = on(1.02), b = on(1.15);
  return { bow: 0, look: null, R: { p: [a[0] - z * 0.014, a[1], a[2] + x * 0.014], dir: [x * 0.8 + z * 0.35, 0.25, z * 0.8 - x * 0.35], palm: [z, 0, -x], curl: 1.0, spread: 0.02, own: true }, L: { p: [b[0] + z * 0.014, b[1], b[2] - x * 0.014], dir: [x * 0.8 - z * 0.35, 0.25, z * 0.8 + x * 0.35], palm: [-z, 0, x], curl: 1.0, spread: 0.02, own: true } };
}
