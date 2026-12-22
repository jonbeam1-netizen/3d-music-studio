// Feet that plant. A foot on the ground is pinned to the floor in the world and never moves;
// only a lifted foot travels, to where the body will be when it lands.
import { clamp, lerp, smooth, frac, wrapAngle, damp } from '../core/util.js';

const WIDTH = 0.068, STANCE = 0.6, TOE_OUT = 0.13;

export class Gait {
  constructor() {
    this.phase = 0; this.moving = false; this.cycle = 1.2;
    this.feet = [1, -1].map((side) => ({ side, x: 0, z: 0, yaw: 0, y: 0, lift: 0, pitch: 0, air: false, s: 0, dur: 0.3, from: null, pitch0: 0, since: 1, rest: side > 0 ? 0.03 : -0.02 }));
    this.idleTime = 0;
  }
  neutral(f, x, z, h) { const w = WIDTH + 0.018, s = Math.sin(h), c = Math.cos(h); return { x: x + c * f.side * w + s * f.rest, z: z - s * f.side * w + c * f.rest, yaw: h + f.side * TOE_OUT * 1.4 }; }
  place(x, z, h) { for (const f of this.feet) { Object.assign(f, this.neutral(f, x, z, h), { air: false, lift: 0, pitch: 0, since: 1 }); } this.moving = false; this.phase = 0; }
  lift(f, dur) { f.air = true; f.s = 0; f.dur = dur; f.from = { x: f.x, z: f.z, yaw: f.yaw }; f.pitch0 = f.pitch; }
  // b: { x, z, heading, turn (rad/s), speed, wants }, ground(x, z) gives the floor height
  update(dt, b, ground) {
    const sin = Math.sin(b.heading), cos = Math.cos(b.heading), v = b.speed;
    const go = b.wants ? v > 0.12 : v > 0.55;
    const length = clamp(0.62 + 0.51 * v, 0.55, 1.46);     // metres per two steps
    this.cycle = clamp(length / Math.max(v, 0.3), 0.72, 1.5);
    const swing = this.cycle * (1 - STANCE), [L, R] = this.feet;
    if (go && !this.moving) { // begin with the foot that is further back
      this.moving = true;
      const back = (f) => (f.x - b.x) * sin + (f.z - b.z) * cos, first = L.air ? L : R.air ? R : back(L) < back(R) ? L : R;
      this.phase = frac(STANCE + (first.air ? first.s * (1 - STANCE) : 0) - (first === L ? 0 : 0.5));
    }
    if (!go) this.moving = false;
    if (this.moving) {
      this.phase = frac(this.phase + dt / this.cycle);
      for (const f of this.feet) {
        const p = frac(this.phase + (f === L ? 0 : 0.5)), other = f === L ? R : L;
        if (!f.air && p >= STANCE && f.since > 0.08 && !(other.air && other.s < 0.8)) this.lift(f, Math.max(0.16, (1 - p) * this.cycle));
      }
      this.idleTime = 0;
    } else {
      this.idleTime += dt;
      if (!L.air && !R.air) { // standing: tidy up whichever foot is furthest from where it should rest
        let worst = null, bad = 0.055;
        for (const f of this.feet) { const n = this.neutral(f, b.x, b.z, b.heading), e = Math.hypot(n.x - f.x, n.z - f.z) + Math.abs(wrapAngle(n.yaw - f.yaw)) * 0.12; if (e > bad && f.since > 0.05) { bad = e; worst = f; } }
        if (worst) this.lift(worst, clamp(0.34 - Math.abs(b.turn) * 0.03, 0.2, 0.34));
      }
    }
    for (const f of this.feet) {
      f.since += dt;
      if (f.air) {
        f.s = Math.min(1, f.s + dt / f.dur);
        const left = (1 - f.s) * f.dur, hx = b.x + sin * v * left, hz = b.z + cos * v * left;
        let to;
        if (this.moving) {
          const h = b.heading + b.turn * (left + swing * 0.4), ahead = v * STANCE * this.cycle * 0.5 - 0.02, w = WIDTH * (1 - 0.18 * smooth(0.6, 1.6, v));
          const hs = Math.sin(h), hc = Math.cos(h);
          to = { x: hx + hc * f.side * w + hs * ahead, z: hz - hs * f.side * w + hc * ahead, yaw: h + f.side * TOE_OUT * 0.6 };
        } else to = this.neutral(f, hx, hz, b.heading + b.turn * left * 0.6);
        const s = f.s, e = s * s * (3 - 2 * s), dist = Math.hypot(to.x - f.from.x, to.z - f.from.z);
        f.x = lerp(f.from.x, to.x, e); f.z = lerp(f.from.z, to.z, e); f.yaw = f.from.yaw + wrapAngle(to.yaw - f.from.yaw) * smooth(0, 0.9, s);
        const high = 0.035 + 0.055 * smooth(0.1, 0.9, dist);
        f.lift = high * Math.sin(Math.PI * Math.pow(s, 0.8)) * (1 - 0.25 * s);
        const strike = this.moving ? -0.30 * smooth(0.5, 1.4, v) : 0;
        f.pitch = s < 0.45 ? lerp(f.pitch0, 0.16 * Math.min(1, dist * 2), smooth(0, 0.45, s)) : lerp(0.16 * Math.min(1, dist * 2), strike, smooth(0.45, 0.95, s));
        if (f.s >= 1) { f.air = false; f.lift = 0; f.since = 0; f.strike = f.pitch; }
      } else {
        const behind = (b.x - f.x) * sin + (b.z - f.z) * cos; // how far the body has passed over the foot
        const roll = smooth(0.10, 0.46, behind) * 0.72 * smooth(0.1, 0.8, v);
        f.pitch = roll + (f.strike || 0) * (1 - smooth(0, 0.11, f.since));
      }
      f.y = f.air ? damp(f.y, ground(f.x, f.z), 18, dt) : ground(f.x, f.z);
    }
  }
}
