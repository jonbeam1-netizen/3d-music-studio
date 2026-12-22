// Emotes: what the robot does on its own when nobody asks it to walk. A dance is written like notes on a beat (robot/dance.js);
// this file plays it. Everything is worked out from the beat alone, so two robots on the same beat are in the same pose.
//
// An emote: { name, beats, mirror, home, tracks }. A track is a list of keys, each says what is reached exactly on that beat:
//   [beat, how long the way there takes (beats), { what changes }, 'lock' | 'slow' | 'tick', ticks]
// hip { drop, x, z, yaw, roll }   chest { bend, yaw, side }   head { yaw, pitch, roll }   face { open, glow }   go { x, z }: the whole robot
// L, R (arms) { out, around, twist, el, wrist, curl, loose, hang }   degrees; out: up from the hip to the side, around: that arm carried to the front,
//   twist: where the elbow bends to (0 forward or inward, 90 up, -90 down), loose: the forearm swings by itself, hang: straight down also when it bends
// fL, fR (feet) { x, z, yaw, pitch }, and how high it is lifted on the way; not lifted = it slides
// pumps { L, R }: [[beat, degrees], ...] what sets a loose forearm swinging
// mirror: every second time left and right change places. The last beat has to bring everything home.
// To add one: write it like robot/dance.js, put it into EMOTES at the end of the list, and give it a key in ui/settings.js.
import * as T from '../lib/three.module.min.js';
import { TAU, clamp, lerp, damp, smooth, wrapAngle } from '../core/util.js';
import { theRobot } from './dance.js';

/** The number of an emote travels to friends: new ones only at the end. */
export const EMOTES = [null, theRobot];
const CALM = 84, D = Math.PI / 180, HALF = 132, TWICE = 72; // beats a minute without music; quicker than HALF: one move on two beats; slower than TWICE: two moves on one
export const pace = (bpm) => (bpm > HALF ? 0.5 : bpm < TWICE ? 2 : 1);
const mod = (a, b) => ((a % b) + b) % b, X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), q = new T.Quaternion(), E = new T.Euler(0, 0, 0, 'YXZ');
const turned = (a, s, out) => out.setFromAxisAngle(Y, -s * a.around * D).multiply(q.setFromAxisAngle(Z, s * a.out * D)).multiply(q.setFromAxisAngle(Y, s * a.twist * D));

// ---- reading a track ----
const QUICK = 0.13; // seconds: no lock is quicker, or the eye loses the arm; at a high tempo it starts a little earlier instead
const lasts = (k, sec) => (k.how === 'lock' ? Math.min(k.gap, Math.max(k.way, QUICK / sec)) : k.way);
function ready(list, home) { // every key knows its whole pose
  let v = { ...home }; const keys = list.map(([at, way, change, how = 'lock', n = 4]) => ({ at, way, how, n, gap: way, up: change.up || 0, v: (v = { ...v, ...change, up: 0 }) })); keys.forEach((k, i) => { k.was = i ? keys[i - 1].v : { ...home, up: 0 }; k.gap = Math.max(k.way, k.at - (i ? keys[i - 1].at : 0)); }); return keys;
}
const made = new Map(), read = (e) => { let t = made.get(e); if (!t) { t = {}; for (const k in e.home) t[k] = ready(e.tracks[k] || [], e.home[k]); made.set(e, t); } return t; };
/** How far along: servo motors start and stop hard. Afterwards everything trembles a moment. sec: seconds in one beat */
function along(k, p, sec) {
  const w = lasts(k, sec), u = clamp((p - k.at + w) / w, 0, 1), hard = (x) => x * 0.7 + 0.3 * x * x * (3 - 2 * x), shake = (t) => (t > 0 && t < 0.5 ? 0.062 * Math.exp(-10 * t) * Math.sin(TAU * 8 * t) : 0);
  if (k.how === 'slow') return u * u * (3 - 2 * u);
  if (k.how === 'tick') { const x = u * k.n, i = Math.min(k.n - 1, Math.floor(x)), f = u >= 1 ? 1 : x - i, one = 0.34; return (i + (f < one ? hard(f / one) : 1) + (u >= 1 ? 2.2 * shake((p - k.at) * sec) : f > one ? 2.2 * shake((f - one) * k.way / k.n * sec) : 0)) / k.n; }
  return u < 1 ? hard(u) : 1 + shake((p - k.at) * sec);
}
const at = (keys, p, sec) => { let i = keys.length - 1; while (i >= 0 && keys[i].at - lasts(keys[i], sec) > p) i--; return keys[i]; };
function value(keys, home, p, sec, out, still = false) { // still: a foot on the floor does not tremble
  const k = at(keys, p, sec); if (!k) return Object.assign(out, home); const e = along(k, p, sec), u = still && p >= k.at ? 1 : e; for (const n in home) out[n] = k.was[n] === k.v[n] ? k.v[n] : lerp(k.was[n], k.v[n], u); return out; }
const FLIP = { hip: ['x', 'yaw', 'roll'], chest: ['yaw', 'side'], head: ['yaw', 'roll'], go: ['x'], f: ['x', 'yaw'], face: [] };

/** What an emote looks like at beat p. bpm: how quick one of its beats is */
const blank = () => ({ hip: {}, chest: {}, head: {}, face: {}, go: {}, L: { turn: new T.Quaternion() }, R: { turn: new T.Quaternion() }, fL: {}, fR: {} });
export function poseAt(e, p, bpm, o = blank()) {
  const t = read(e), sec = 60 / bpm, round = Math.floor(Math.max(0, p) / e.beats), other = e.mirror && round % 2 === 1, b = p < 0 ? 0 : p - round * e.beats;
  for (const n of ['hip', 'chest', 'head', 'face', 'go']) { value(t[n], e.home[n], b, sec, o[n]); if (other) for (const f of FLIP[n]) o[n][f] *= -1; }
  for (const [n, m, s] of other ? [['L', 'R', 1], ['R', 'L', -1]] : [['L', 'L', 1], ['R', 'R', -1]]) {
    const A = o[n], keys = t[m], k = at(keys, b, sec); value(keys, e.home[m], b, sec, A);
    if (k) { const u = along(k, b, sec); turned(k.was, s, A.turn); turned(k.v, s, q2); A.turn.slerp(q2, Math.min(1, u)); if (u > 1) A.turn.slerp(q3.copy(turned(k.was, s, q3)), 1 - u); } else turned(A, s, A.turn);
    if (A.loose > 0.01) { let a = 0, c = 0; for (const [when, power] of e.pumps?.[m] || []) { const x = (b - when) * sec; if (x > 0 && x < 5) { const y = power * Math.exp(-0.75 * x); a += y * Math.sin(TAU * 1.02 * x); c += y * 0.45 * Math.sin(TAU * 0.93 * x + 0.5) * Math.min(1, x * 4); } } A.el += a * A.loose; A.turn.multiply(q.setFromAxisAngle(Y, s * c * A.loose * D)); A.wrist += -0.5 * a * A.loose; }
    const F = o['f' + n], fk = t['f' + m]; value(fk, e.home['f' + m], b, sec, F, true); const g = at(fk, b, sec), w = g && lasts(g, sec), u = g ? clamp((b - g.at + w) / w, 0, 1) : 1; F.up = g?.up && u < 1 ? g.up * Math.sin(Math.PI * u) : 0; F.air = F.up > 0; F.u = u; if (other) for (const f of FLIP.f) F[f] *= -1;
  }
  return o;
}
const q2 = new T.Quaternion(), q3 = new T.Quaternion();

// ---- one robot at it ----
const NUM = ['hip', 'chest', 'head', 'face', 'go', 'L', 'R'];
export class Emotes {
  constructor(robot) { this.robot = robot; this.id = 0; this.k = 0; this.p = 0; this.bpm = CALM; this.pose = blank(); this.next = blank(); this.old = null; this.fade = 0; this.from = null; this.dim = 1; this.last = { yaw: 0, pitch: 0 }; }
  get on() { return this.id > 0; }
  /** Where it dances: friends are told this place, not every little slide. */
  get spot() { return this.on ? this.anchor : null; }
  /** id: which; beat: the beat of the studio or null; as: an emote (Emotes) that is going on already, to fall in step with. False when it cannot now. */
  start(id, beat = null, bpm = CALM, as = null) {
    const r = this.robot; if (!EMOTES[id] || r.pose || r.leap?.busy || r.seatK > 0) return false;
    this.id = id; this.free = beat === null; this.pace = this.free ? 1 : pace(bpm); this.bpm = this.free ? CALM : bpm * this.pace;
    if (as?.id === id) this.p = as.p; else if (this.free) this.p = -0.5; else { const bar = mod(beat * this.pace, 4); this.p = bar > 2.4 ? bar - 4 : bar; } // the first beat of its bars is the first beat of the music's
    this.from = this.free ? null : beat - this.p / this.pace; r.goal = null; this.begin(); return true;
  }
  /** A friend's emote: word is what it said (see word). */
  follow([id, v, music], beat, bpm) {
    const f = pace(bpm), p = music && beat !== null ? (beat - v) * f : music ? null : v; if (this.id !== id) { if (!this.start(id, beat, bpm)) return; if (p === null) return; this.p = p; if (!this.free) this.from = beat - p / this.pace; this.begin(); return; }
    if (p === null || !!music === this.free) return; const long = EMOTES[id].beats * 2, off = Math.abs(mod(p - this.p + long / 2, long) - long / 2); this.odd = off > (this.free ? 0.9 : 0.3) ? (this.odd || 0) + 1 : 0; // the song may have jumped a moment ago: only what is said twice counts
    if (this.odd > 1) { this.odd = 0; this.jump(p); if (!this.free) this.from = beat - p / this.pace; }
  }
  /** What friends need to know: [which, the beat of the studio it began on, 1], or without music [which, how far it is, 0] */
  word() { return !this.on ? null : this.free ? [this.id, Math.round(this.p * 100) / 100, 0] : [this.id, Math.round(this.from * 100) / 100, 1]; }
  /** Without music the line between friends makes them a little late: here on this screen they move as one. lead: the emote to go by */
  with(lead, dt) { if (!lead?.on || !this.on || lead === this || lead.id !== this.id || !lead.free || !this.free) return; const long = EMOTES[this.id].beats * 2, off = mod(lead.p - this.p + long / 2, long) - long / 2; if (Math.abs(off) < 0.8) this.p += off * (1 - Math.exp(-3 * dt)); }
  /** Dance there: w = { x, z, heading } */
  to(w, dt) { const A = this.anchor; if (!A) return; const near = Math.hypot(w.x - A.x, w.z - A.z), q = 1 - Math.exp(-(near > 0.02 ? 5 : 0) * dt); A.x += (w.x - A.x) * q; A.z += (w.z - A.z) * q; A.heading += wrapAngle(w.heading - A.heading) * (1 - Math.exp(-5 * dt)); }
  begin() {
    const r = this.robot, o = this.at(this.p).go, s = Math.sin(r.heading), c = Math.cos(r.heading); this.heading = r.heading; this.anchor = { x: r.x - c * o.x - s * o.z, z: r.z + s * o.x - c * o.z, heading: r.heading }; this.seen = null; this.catchUp();
    poseAt(EMOTES[this.id], this.p, this.bpm, this.pose); this.fade = 0; this.odd = 0;
  }
  /** Both feet go to where the dance wants them, one after the other. */
  catchUp() { this.steps = this.robot.gait.feet.map((f, i) => ({ s: -0.55 * i, x: null, z: 0, yaw: 0, pitch: 0 })); }
  /** Another moment of the dance: what is different fades away (the difference, so an arm never changes its mind on the way). */
  jump(p) { this.p = p; const was = this.copy(this.pose), now = this.at(p); for (const n of NUM) for (const v in was[n]) if (v === 'turn') was[n].turn.multiply(q.copy(now[n].turn).invert()); else was[n][v] -= now[n][v]; this.old = was; this.fade = 1; this.catchUp(); }
  copy(o) { const c = blank(); for (const n of NUM) { const t = c[n].turn; Object.assign(c[n], o[n]); if (t) c[n].turn = t.copy(o[n].turn); } return c; }
  at(p) { return poseAt(EMOTES[this.id], p, this.bpm, this.next); }
  stop() {
    if (!this.on) return; this.id = 0; this.high = { t: 1 }; const r = this.robot; for (const f of r.gait.feet) { if (f.lift > 0.004 || f.pitch > 0.05) { this.high[f.side] = f.lift; r.gait.lift(f, 0.24); } else { f.air = false; f.lift = 0; f.strike = 0; } f.since = 1; } r.gait.moving = false; r.gait.idleTime = 0;
  }
  /** Before the robot takes its step. */
  go(dt, env) {
    this.k = clamp(this.k + (this.on ? dt / 0.32 : -dt / 0.38), 0, 1); if (!this.on) return; const r = this.robot; if (r.goal || r.pose || r.move.k > 0.01 || r.leap?.busy) { this.stop(); return; }
    // the beat
    const beat = env.beat ?? null; if ((beat === null) !== this.free) { this.free = beat === null; if (!this.free) this.from = null; } // the music began, or stopped
    const f = this.free ? 1 : pace(env.bpm || CALM), want = this.free ? CALM : (env.bpm || CALM) * f, on = this.p + dt * want / 60; this.bpm = want;
    if (this.free) this.p = on; else {
      if (this.from === null || f !== this.pace) { this.pace = f; const p = Math.round((on - mod(beat * f, 4)) / 4) * 4 + mod(beat * f, 4); Math.abs(p - on) > 0.12 ? this.jump(p) : (this.p = p); this.from = beat - p / f; }
      const p = (beat - this.from) * f; if (Math.abs(p - on) < 0.3) this.p = p; else if (p > on && p < on + 3) this.jump(p); /* the picture stood still for a moment */ else { const near = on + mod(p - on + 2, 4) - 2; /* the song went round or jumped: go on dancing, at the same place in the bar */ if (Math.abs(near - on) < 0.2) this.p = near; else this.jump(near); this.from = beat - near / f; }
    }
    poseAt(EMOTES[this.id], this.p, this.bpm, this.pose);
    if (this.fade > 0) { this.fade = Math.max(0, this.fade - dt / 0.3); const a = smooth(0, 1, this.fade); for (const n of NUM) for (const v in this.old[n]) if (v === 'turn') this.pose[n].turn.premultiply(q3.identity().slerp(this.old[n].turn, a)); else this.pose[n][v] += this.old[n][v] * a; }
    // the place: pushed aside by a wall, it goes on dancing there
    const A = this.anchor; if (this.seen) { A.x += r.x - this.seen.x; A.z += r.z - this.seen.z; } const h = r.heading = wrapAngle(A.heading), s = Math.sin(h), c = Math.cos(h), g = this.pose.go;
    if (!this.seen) this.near = 0; this.near = Math.min(1, this.near + dt / 0.4); r.x = damp(r.x, A.x + c * g.x + s * g.z, 14 + 80 * this.near, dt); r.z = damp(r.z, A.z - s * g.x + c * g.z, 14 + 80 * this.near, dt); this.want = { x: r.x, z: r.z };
  }
  /** After walls had their say */
  settled() { this.seen = this.on ? { x: this.robot.x, z: this.robot.z } : null; if (this.on) { this.anchor.x += this.robot.x - this.want.x; this.anchor.z += this.robot.z - this.want.z; } }
  /** The dance is over: a foot that was up comes down softly while it goes home. */
  down(dt) { const h = this.high; if (!h) return; h.t -= dt / 0.16; if (h.t <= 0) { this.high = null; return; } for (const f of this.robot.gait.feet) if (f.air && h[f.side]) f.lift = Math.max(f.lift, h[f.side] * h.t); }
  feet(dt, ground) {
    const r = this.robot, A = this.anchor, h = A.heading, s = Math.sin(h), c = Math.cos(h); r.gait.idleTime = 0; r.gait.moving = false;
    r.gait.feet.forEach((f, i) => {
      const t = this.pose[f.side > 0 ? 'fL' : 'fR'], n = r.gait.neutral(f, A.x, A.z, h), x = n.x + c * t.x + s * t.z, z = n.z - s * t.x + c * t.z, yaw = n.yaw + t.yaw * D, pitch = t.pitch * D, q = this.steps[i];
      if (q.x === null) { q.x = f.x - x; q.z = f.z - z; q.yaw = wrapAngle(f.yaw - yaw); q.pitch = f.pitch - pitch; q.far = Math.hypot(q.x, q.z) + 0.1 * Math.abs(q.yaw); q.dx = f.x; q.dz = f.z; }
      if (q.s < 0) { f.air = false; f.lift = 0; f.x = q.dx; f.z = q.dz; q.x = f.x - x; q.z = f.z - z; q.s += dt / 0.24; if (q.s > 0) q.s = 0; } // waits its turn, standing
      else { q.s = Math.min(1, q.s + dt / 0.24); const e = 1 - q.s * q.s * (3 - 2 * q.s), up = q.far > 0.02 ? 0.05 * Math.sin(Math.PI * q.s) : 0; f.x = x + q.x * e; f.z = z + q.z * e; f.yaw = wrapAngle(yaw + q.yaw * e); f.pitch = pitch + q.pitch * e; f.lift = Math.max(t.up, up); f.air = t.air || (q.s < 1 && up > 0); f.s = t.air ? t.u : q.s; }
      f.since = f.air ? 0 : f.since + dt; f.strike = 0; f.y = f.air ? damp(f.y, ground(f.x, f.z), 18, dt) : ground(f.x, f.z);
    });
  }
  /** Hips, back and head, over what the robot would do by itself. limit: no higher, or a leg would be too short. Gives what the antennas feel. */
  body(B, floor, limit, dt) {
    const k = smooth(0, 1, this.k), { hip, chest, head } = this.pose, to = (b, x, y, z) => b.rotation.set(lerp(b.rotation.x, x, k), lerp(b.rotation.y, y, k), lerp(b.rotation.z, z, k)), b = chest.bend * D, P = B.pelvis.position, hy = hip.yaw * D, cy = chest.yaw * D, side = -chest.side * D;
    P.x = lerp(P.x, hip.x, k); P.z = lerp(P.z, hip.z - 0.05 * Math.sin(b), k); P.y = Math.min(lerp(P.y, floor + 0.902 - hip.drop, k), limit + 0.004);
    to(B.pelvis, b * 0.25, hy, hip.roll * D); to(B.spine, 0.02 + b * 0.38, (cy - hy) * 0.45, side * 0.5 - hip.roll * D); to(B.chest, 0.02 + b * 0.37, (cy - hy) * 0.55, side * 0.5);
    const yaw = head.yaw * D - cy, pitch = head.pitch * D; to(B.neck, 0.04 + pitch * 0.4, yaw * 0.4, -head.roll * D * 0.45); to(B.head, -0.04 + pitch * 0.6, yaw * 0.6, -head.roll * D * 0.55);
    const l = this.last, feel = { bob: clamp((l.pitch - pitch) / dt * 0.05 + ((l.y ?? P.y) - P.y) / dt * -0.12, -0.5, 0.5) * k, tilt: clamp((l.yaw - head.yaw * D) / dt * 0.05, -0.5, 0.5) * k }; l.pitch = pitch; l.yaw = head.yaw * D; l.y = P.y; return feel;
  }
  /** The eyes are there before the head is. */
  eyes() { const a = this.pose.head, yaw = a.yaw, pitch = a.pitch, b = this.id ? poseAt(EMOTES[this.id], this.p + 0.42, this.bpm, this.next).head : a; return { ex: clamp((b.yaw - yaw) * 0.011, -0.24, 0.24), ey: clamp((pitch - b.pitch) * 0.008, -0.16, 0.16), open: this.pose.face.open }; }
  arms(B) {
    const r = this.robot, k = smooth(0, 1, this.k), bend = this.pose.chest.bend * D;
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
      const a = this.pose[n]; B['clav' + n].rotation.z = lerp(B['clav' + n].rotation.z, s * 0.16 * smooth(45, 120, a.out), k); B['clav' + n].rotation.y *= 1 - k;
      q2.copy(a.turn); if (a.hang > 0) q2.premultiply(q.setFromAxisAngle(X, -bend * a.hang)); B['arm' + n].quaternion.slerp(q2, k);
      B['fore' + n].quaternion.slerp(q2.setFromEuler(E.set(-Math.max(2, a.el) * D, 0, 0)), k); B['hand' + n].quaternion.slerp(q2.setFromEuler(E.set(-a.wrist * D, 0, 0)), k); r.curl(n, a.curl, k, 0.03);
    }
  }
  /** Light of eyes, mouth, lamps and antennas */
  light(pulse) { const g = this.k <= 0 ? 1 : lerp(1, this.pose.face.glow * (0.9 + 0.28 * pulse), smooth(0, 1, this.k)); if (g === 1 && this.dim === 1) return; this.dim = g; this.robot.shine(g); }
}
