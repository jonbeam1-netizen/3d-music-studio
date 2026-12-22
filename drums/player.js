// The body of whoever sits at the drums: two sticks that really land on what is played, the hands taking turns, a foot on each pedal.
import * as T from '../lib/three.module.min.js';
import { gripFor } from '../robot/sticks.js';
import { DIM } from '../robot/body.js';
import { clamp, damp, lerp } from '../core/util.js';
import { CYMBALS, PEDALS, STAND, STOOL } from './plan.js';

const FALL = 0.048, REST = { L: [0.285, 0.735, -0.475], R: [0.110, 0.735, -0.465] }, FROM = { L: [0.30, -0.74], R: [-0.30, -0.74] }; // seconds a stick needs to land; tips at rest over the snare; where the hands come from
const STEEP = { snare: -0.26, smallTom: -0.20, bigTom: -0.20, floorTom: -0.34, hat: -0.12, ride: -0.02, crash: 0.16 }, HOME = { hat: ['L', 0.30], crash: ['L', 0.30], ride: ['R', 0.30], floorTom: ['R', 0.30], smallTom: ['L', 0.12], bigTom: ['R', 0.12] }, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), out = (k) => 1 - (1 - k) ** 2;
export class Player {
  constructor(kit) { this.kit = kit; const h = (n) => ({ n, tip: [...REST[n]], from: [...REST[n]], to: REST[n], t: 9, s: 0, up: 0, lift: 0.10, id: 'snare', along: null, last: -9 }); this.L = h('L'); this.R = h('R'); this.time = 0; this.eyes = [0.1, 0.7, 0]; this.look = [0.1, 0.7, 0]; this.quiet = 9; this.lean = 0; this.turn = 0; this.jump = 0; }
  /** Whose turn is it? The nearer hand, unless it has only just played; arms cross only if there is no other way. */
  pick(id, x) {
    const cost = (h, o) => { const rest = this.time - h.last, on = rest > 0.40 ? REST[h.n] : h.to; return Math.abs(x - on[0]) * 0.6 + (HOME[id] && HOME[id][0] !== h.n ? HOME[id][1] : 0) + (rest < 0.03 ? 5 : rest < 0.20 ? 1.1 * (1 - rest / 0.26) : 0) + (this.time - o.last < 0.35 && (x - o.to[0]) * (h.n === 'L' ? 1 : -1) < -0.05 ? 0.28 : 0); };
    const l = cost(this.L, this.R), r = cost(this.R, this.L); return l === r ? (this.L.last < this.R.last ? this.L : this.R) : l < r ? this.L : this.R;
  }
  /** The place under the hand that plays next, a little apart for left and right. */
  hit(id, s, where, a) {
    this.kit.strike(id === 'foot' ? 'none' : id, s, where, a); if (id === 'kick') { this.jump = Math.min(1, this.jump + 0.5 * s); return; } if (id === 'foot') return;
    const { p } = this.kit.spot(id, where, a), h = this.pick(id, p[0]), o = h === this.L ? this.R : this.L; if (o.id === id && this.time - o.last < 0.30 && Math.abs(p[0] - o.to[0]) < 0.05) p[0] += h.n === 'L' ? 0.028 : -0.028;
    h.from = [...h.tip]; h.fromUp = h.up; h.fromLift = h.lift; h.to = p; h.t = 0; h.s = s; h.id = id; h.last = this.time; this.quiet = 0; this.look = p;
  }
  update(dt) {
    this.time += dt; this.quiet += dt; const res = {}, idle = this.quiet > 2.2; let reach = 0, side = 0;
    for (const h of [this.L, this.R]) {
      h.t += dt; const rest = this.time - h.last > 2.2; if (rest && h.id !== 'rest') { h.id = 'rest'; h.from = [...h.tip]; h.to = REST[h.n]; h.t0 = this.time; }
      if (h.id === 'rest') { const k = 1 - Math.exp(-5 * dt), sway = Math.sin(this.time * 1.4 + (h.n === 'L' ? 0 : 1.6)) * 0.005; h.tip = mix(h.tip, [h.to[0], h.to[1] + sway, h.to[2]], k); h.up = damp(h.up, 0, 5, dt); h.lift = damp(h.lift, 0.16, 5, dt); }
      else {
        const k = clamp(h.t / FALL, 0, 1), far = Math.hypot(...h.to.map((v, i) => v - h.from[i])); h.tip = mix(h.from, h.to, out(k)); // over quickly, then straight down
        const high = 0.05 + 0.13 * h.s, wrist = 0.34 + 0.50 * h.s; if (k < 1) { const drop = 1 - k * k; h.up = Math.max(h.fromUp, Math.min(0.10, far * 0.30)) * drop; h.lift = Math.max(h.fromLift, 0.30) * drop; }
        else { const t = h.t - FALL - 0.012, q = t <= 0 ? 0 : 1 - Math.exp(-t / 0.075); h.up = high * q; h.lift = wrist * (t <= 0 ? 0 : 1 - Math.exp(-t / 0.055)); }
      }
      const [fx, fz] = FROM[h.n], yaw = Math.atan2(h.to[0] - fx, h.to[2] - fz) * 0.80, steep = h.id === 'rest' ? -0.16 : STEEP[h.id] ?? -0.2, want = [Math.sin(yaw) * Math.cos(steep), Math.sin(steep), Math.cos(yaw) * Math.cos(steep)]; h.along = h.along ? mix(h.along, want, 1 - Math.exp(-(h.t < FALL ? 38 : 16) * dt)) : want;
      const g = gripFor(h.n, [h.tip[0], h.tip[1] + h.up, h.tip[2]], h.along, h.lift); res[h.n] = { ...g, curl: 1.05, spread: 0.02, own: true, stick: true, elbow: ELBOW[h.n] };
      const d = Math.hypot(h.to[0] - (h.n === 'L' ? 0.17 : -0.17), h.to[2] + 0.85); reach = Math.max(reach, h.id === 'rest' ? 0 : clamp((d - 0.72) * 1.1, 0, 0.24)); side += h.id === 'rest' ? 0 : h.to[0] * 0.5;
    }
    this.lean = damp(this.lean, reach, 9, dt); this.turn = damp(this.turn, clamp(side * 0.8, -0.4, 0.4), 6, dt); this.jump = damp(this.jump, 0, 9, dt);
    // the head only half follows: he knows where his drums are
    const eye = idle ? [0.05, 0.95, 0.9] : [this.look[0] * 0.55, this.look[1] * 0.5 + 0.60, this.look[2] * 0.5 + 0.45]; this.eyes = mix(this.eyes, eye, 1 - Math.exp(-7 * dt)); return { ...res, look: this.eyes };
  }
  /** Where the body is, for robot/seat.js, in the axes of the drum set: hips, and the ankles over the two pedals. */
  seat() {
    const foot = (p, u, lift) => { const yaw = Math.atan2(p.toe[0] - p.heel[0], p.toe[2] - p.heel[2]), pitch = -0.27 + 0.20 * u, at = 0.105, y = p.heel[1] + 0.008 + DIM.ankle * Math.cos(pitch) - at * Math.sin(pitch) + lift, z = at * Math.cos(pitch) + DIM.ankle * Math.sin(pitch); return { p: [p.heel[0] + Math.sin(yaw) * z, y, p.heel[2] + Math.cos(yaw) * z], pitch, yaw }; };
    return { p: [0, STOOL.h + 0.092 + 0.004 * this.jump, STOOL.z + 0.015 + this.lean * 0.06], lean: 0.05 + this.lean, turn: this.turn, L: foot(PEDALS.hat, 1 - this.kit.wide, 0.004 * this.kit.wide), R: foot(PEDALS.kick, this.kit.kick, 0.012 * (1 - this.kit.kick) * this.jump) };
  }
}
const ELBOW = { L: new T.Vector3(1, -0.75, -0.55), R: new T.Vector3(-1, -0.75, -0.55) };
export { CYMBALS, STAND };
