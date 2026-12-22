// The plain 8 ft table for the ball physics, the rack, and one shot from start to rest. Shapes, numbers and rack: Jon's own game
// Backroom Billiards (rules/table.js, rules/setup.js, data/table.json, data/physics.json, commit 4180611). There is no game here
// with rules: a ball that is gone stays gone until somebody racks again, and the cue ball comes back.
// No picture, no sound, no network in here.
import { allAtRest, ballsOnRail, getConst, simulateTick, strike } from './physics.js';

const TABLE = { ball: { radius: 0.028575, mass: 0.17 }, spots: { line: 0.25, rack: 0.25 }, cushion: { noseHeight: 0.0363, railTopHeight: 0.042, depth: 0.05, railWidth: 0.1 }, length: 2.24, width: 1.12, floorY: -0.8,
  pockets: { cornerMouth: 0.117, cornerJawRun: 0.064, cornerShelf: 0.035, cornerHoleRadius: 0.068, sideMouth: 0.13, sideJawRun: 0.0125, sideShelf: 0.008, sideHoleRadius: 0.068 } };
const PHYSICS = { tickRate: 60, gravity: 9.81, shot: { maxShotSpeed: 10, defaultElevSin: 0.069756, defaultElevCos: 0.997564, maxTipOffset: 0.5, bedRestitution: 0.5, bedSqueezeSpeed: 2.0, squeezeLoss: 0.6 },
  cloth: { slidingFriction: 0.2, rollingFriction: 0.01, spinFriction: 0.0127, spotSpinStopTime: 3, spotSpinEaseShare: 0.19, bounceRestitution: 0.5, bounceMinSpeed: 0.1, liftMinSpeed: 0.05, pressReach: 0.01 }, ballBall: { restitution: 0.95, friction: 0.05 },
  cushion: { restitutionSlow: 0.9, restitutionFast: 0.75, fastSpeed: 6, friction: 0.17, hopMinSpeed: 6, hopGain: 0.27 }, rail: { bounceRestitution: 0.6 }, rack: { gap: 0.0002, jitter: 0.00006 }, sim: { maxMovePerSubstep: 0.25, maxSubsteps: 400, maxSolverPasses: 24, restSpeed: 0.002, restSpin: 0.05, potDepth: 1.5 } };
export const K = getConst({ table: TABLE, physics: PHYSICS }), R = K.R, TICK = K.dt, MAX = K.maxShotSpeed;

function makePiece(ax, az, bx, bz, towardX, towardZ, kind) {
  const dx = bx - ax, dz = bz - az, len = Math.sqrt(dx * dx + dz * dz), ux = dx / len, uz = dz / len; let nx = -uz, nz = ux; const mx = (ax + bx) / 2, mz = (az + bz) / 2;
  if (nx * (towardX - mx) + nz * (towardZ - mz) < 0) { nx = -nx; nz = -nz; } return { ax, az, bx, bz, nx, nz, ux, uz, len, kind };
}
function makeTable() {
  const p = TABLE.pockets, c = TABLE.cushion, halfL = TABLE.length / 2, halfW = TABLE.width / 2, depth = c.depth, ct = p.cornerMouth / Math.sqrt(2), sm = p.sideMouth / 2, cornerOut = (p.cornerShelf + p.cornerHoleRadius) / Math.sqrt(2), cushions = [], pockets = [];
  const corner = (sx, sz) => {
    const t1x = sx * halfW, t1z = sz * (halfL - ct), t2x = sx * (halfW - ct), t2z = sz * halfL, j1x = sx * (halfW + depth), j1z = sz * (halfL - ct + p.cornerJawRun), j2x = sx * (halfW - ct + p.cornerJawRun), j2z = sz * (halfL + depth), hx = sx * (halfW - ct / 2) + sx * cornerOut, hz = sz * (halfL - ct / 2) + sz * cornerOut;
    cushions.push(makePiece(t1x, t1z, j1x, j1z, hx, hz, 'jaw')); cushions.push(makePiece(t2x, t2z, j2x, j2z, hx, hz, 'jaw')); pockets.push({ x: hx, z: hz, r: p.cornerHoleRadius, kind: 'corner', quad: [t1x, t1z, j1x, j1z, j2x, j2z, t2x, t2z] });
  };
  const side = (sx) => { const tx = sx * halfW, jx = sx * (halfW + depth), jz = sm - p.sideJawRun, hx = sx * (halfW + p.sideShelf + p.sideHoleRadius); cushions.push(makePiece(tx, sm, jx, jz, hx, 0, 'jaw')); cushions.push(makePiece(tx, -sm, jx, -jz, hx, 0, 'jaw')); pockets.push({ x: hx, z: 0, r: p.sideHoleRadius, kind: 'side', quad: [tx, sm, jx, jz, jx, -jz, tx, -sm] }); };
  corner(-1, -1); corner(1, -1); side(-1); side(1); corner(-1, 1); corner(1, 1);
  for (const sx of [-1, 1]) { cushions.push(makePiece(sx * halfW, -(halfL - ct), sx * halfW, -sm, 0, 0, 'nose')); cushions.push(makePiece(sx * halfW, sm, sx * halfW, halfL - ct, 0, 0, 'nose')); }
  for (const sz of [-1, 1]) cushions.push(makePiece(-(halfW - ct), sz * halfL, halfW - ct, sz * halfL, 0, 0, 'nose'));
  return { length: TABLE.length, width: TABLE.width, halfL, halfW, cushions, pockets, lineZ: TABLE.spots.line * TABLE.length, rackZ: -TABLE.spots.rack * TABLE.length, outerHalfL: halfL + depth + c.railWidth, outerHalfW: halfW + depth + c.railWidth, ballRadius: R, noseHeight: c.noseHeight, railTopHeight: c.railTopHeight, floorY: TABLE.floorY };
}
export const GEO = makeTable();

export const ball = (id, x, z) => ({ id, where: 'table', pocket: -1, x, y: R, z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, qx: 0, qy: 0, qz: 0, qw: 1, moving: false });
/** A row of chances between 0 and 1 from one whole number, the same on every PC. */
export function chances(seed) { let s = (seed >>> 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s >>> 4) / 268435456; }; }
const SLOTS = []; for (let i = 0; i < 5; i++) for (let j = 0; j <= i; j++) SLOTS.push([i, j]);
/** The 15 in their triangle, the 8 in the middle, one full and one striped ball at the back corners; the cue ball on its spot. */
export function rack(seed) {
  const next = chances(seed), take = (l) => l.splice(Math.floor(next() * l.length), 1)[0], order = Array(15).fill(0), full = [1, 2, 3, 4, 5, 6, 7], striped = [9, 10, 11, 12, 13, 14, 15]; order[4] = 8;
  const a = take(full), b = take(striped), swap = next() < 0.5; order[10] = swap ? b : a; order[14] = swap ? a : b; const rest = full.concat(striped); for (let s = 0; s < 15; s++) if (!order[s]) order[s] = take(rest);
  const balls = Array.from({ length: 16 }, (_, id) => ball(id, 0, 0)); balls[0].z = GEO.lineZ; const step = 2 * R + K.rackGap, row = step * Math.sqrt(3) / 2;
  SLOTS.forEach(([i, j], s) => { const q = balls[order[s]]; q.x = (j - i / 2) * step + (next() * 2 - 1) * K.rackJitter; q.z = GEO.rackZ - i * row + (next() * 2 - 1) * K.rackJitter; });
  for (const q of balls) { let l = 0; const v = [0, 0, 0, 0].map(() => { const c = next() * 2 - 1; l += c * c; return c; }); l = Math.sqrt(l) || 1; [q.qx, q.qy, q.qz, q.qw] = v.map((c) => c / l); } // each shows another side
  return balls;
}
/** What travels to the friends: for each ball its place and how it is turned; or the pocket it lies in and the how manieth it is there. */
export const pack = (balls) => balls.map((b) => (b.where === 'table' ? [b.x, b.z, ...[b.qx, b.qy, b.qz, b.qw].map((v) => Math.round(v * 1000) / 1000)] : [b.pocket, b.nth || 0]));
const fits = (v, m) => typeof v === 'number' && v >= -m && v <= m;
/** From the line or from memory: 16 balls that make sense, or undefined. */
export function clean(list) {
  if (!Array.isArray(list) || list.length !== 16) return undefined; const out = []; for (const q of list) { if (!Array.isArray(q)) return undefined; if (q.length === 2) { if (!Number.isInteger(q[0]) || q[0] < 0 || q[0] > 5 || !Number.isInteger(q[1]) || q[1] < 0 || q[1] > 15) return undefined; } else if (q.length !== 6 || !fits(q[0], GEO.halfW + 0.05) || !fits(q[1], GEO.halfL + 0.05) || !q.slice(2).every((v) => fits(v, 1.001))) return undefined; out.push(q.slice()); }
  return out[0].length === 6 ? out : undefined;
}
export function unpack(list) {
  return list.map((q, id) => { if (q.length === 2) return { ...ball(id, 0, 0), where: 'potted', pocket: q[0], nth: q[1] }; const b = ball(id, q[0], q[1]), l = Math.sqrt(q[2] * q[2] + q[3] * q[3] + q[4] * q[4] + q[5] * q[5]) || 1; b.qx = q[2] / l; b.qy = q[3] / l; b.qz = q[4] / l; b.qw = l > 0.5 ? q[5] / l : 1; return b; });
}
const free = (balls, me, x, z) => balls.every((b) => b === me || b.where !== 'table' || (b.x - x) * (b.x - x) + (b.z - z) * (b.z - z) > 4 * R * R * 1.02);
/** Puts a ball back: on its spot, or the nearest free place along the middle. */
function back(balls, b, z0, dir) { const lim = GEO.halfL - R * 1.5; let z = z0; for (let i = 0; i < 900 && !free(balls, b, 0, z); i++) { z += dir * 0.004; if (Math.abs(z) > lim) { z = z0; dir = -dir; } } Object.assign(b, ball(b.id, 0, z)); }

/** One shot, or a table at rest. */
export class Play {
  constructor(balls) { this.balls = balls; this.time = 0; /** things to hear and to show */ this.events = []; this.rest = true; /** when the cue ball went */ this.gone = -9; }
  shoot(dirX, dirZ, speed) { strike(this.balls[0], { dirX, dirZ, speed }, GEO, K, this.events); this.rest = false; }
  /** One step of 1/60 second. */
  step() {
    if (this.rest) return; const n = this.events.length; simulateTick(this, GEO, K, this.events); this.time += TICK;
    for (let i = n; i < this.events.length; i++) { const e = this.events[i]; if (e.type === 'pocket') { const b = this.balls[e.ball]; b.nth = this.balls.filter((q) => q !== b && q.where === 'potted' && q.pocket === b.pocket).length; } }
    if (this.balls[0].where !== 'table' && this.gone < 0) this.gone = this.time; if ((allAtRest(this) && this.time > this.gone + 0.9) || this.time > 60) this.settle(); // a moment to see that it fell in, before it comes back
  }
  settle() {
    for (const b of this.balls) if (b.moving) { b.moving = false; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; }
    for (const i of ballsOnRail(this, GEO, K)) this.balls[i].where = 'off'; for (const b of this.balls) if (b.id && b.where === 'off') back(this.balls, b, GEO.rackZ, -1); // jumped off the table: back on the spot of the rack
    const c = this.balls[0]; if (c.where !== 'table') { back(this.balls, c, GEO.lineZ, 1); this.events.push({ type: 'cueBack', ball: 0, x: c.x, z: c.z }); }
    this.rest = true;
  }
  /** All the way to the end, for somebody who comes late. */
  finish() { for (let i = 0; i < 4000 && !this.rest; i++) this.step(); return this; }
}
/** What the cue ball meets first along (dx, dz): { x, z the middle of the cue ball there, hit: ball or null, ox, oz where that ball goes } */
export function sightLine(balls, dx, dz) {
  const c = balls[0]; let best = 9, hit = null;
  for (const b of balls) { if (!b.id || b.where !== 'table') continue; const x = b.x - c.x, z = b.z - c.z, t = x * dx + z * dz, off = x * x + z * z - t * t, q = 4 * R * R - off; if (t <= 0 || q <= 0) continue; const d = t - Math.sqrt(q); if (d < best) { best = Math.max(0, d); hit = b; } }
  if (!hit) { const reach = R * 0.96, X = dx > 0 ? (GEO.halfW - reach - c.x) / dx : dx < 0 ? (-GEO.halfW + reach - c.x) / dx : 9, Z = dz > 0 ? (GEO.halfL - reach - c.z) / dz : dz < 0 ? (-GEO.halfL + reach - c.z) / dz : 9; best = Math.min(X, Z); }
  const x = c.x + dx * best, z = c.z + dz * best; if (!hit) return { x, z, d: best, hit, ox: 0, oz: 0, cut: 0 }; const ox = (hit.x - x) / (2 * R), oz = (hit.z - z) / (2 * R); return { x, z, d: best, hit, ox, oz, cut: ox * dx + oz * dz };
}
