// Feet that plant. A foot on the ground is pinned to the floor in the world and never moves;
// only a lifted foot travels, to where the body will be when it lands. In turns the steps get quicker and shorter,
// a foot that is about to be crossed, twisted or left behind is lifted early, and a planted one gives way a little on
// its ball. Walking straight has none of that: tools/walk_check.py compares it with the old walk.
import { clamp, lerp, smooth, frac, wrapAngle, damp } from '../core/util.js';

const WIDTH = 0.068, STANCE = 0.6, TOE_OUT = 0.13, BALL = 0.108, APART = 0.10; // BALL: from the middle of the foot to its ball; APART: least room between two feet, sideways

export class Gait {
  constructor() {
    this.phase = 0; this.moving = false; this.cycle = 1.2;
    this.feet = [1, -1].map((side) => ({ side, x: 0, z: 0, yaw: 0, y: 0, lift: 0, pitch: 0, air: false, s: 0, dur: 0.3, from: null, pitch0: 0, since: 1, lead: 0, rest: side > 0 ? 0.03 : -0.02 }));
    this.idleTime = 0; this.hurry = 0; this.tread = null;
  }
  neutral(f, x, z, h) { const w = WIDTH + 0.018, s = Math.sin(h), c = Math.cos(h); return { x: x + c * f.side * w + s * f.rest, z: z - s * f.side * w + c * f.rest, yaw: h + f.side * TOE_OUT * 1.4 }; }
  place(x, z, h) { for (const f of this.feet) { Object.assign(f, this.neutral(f, x, z, h), { air: false, lift: 0, pitch: 0, since: 1 }); } this.moving = false; this.phase = 0; }
  /** How far the body will turn in t seconds: off = what is missing to where it wants to look, rate = how fast that place itself wanders */
  ahead(b, t) { if (b.off === undefined) return b.turn * t; const o = b.off - b.rate * 0.1; return b.rate * t + clamp(o * (1 - Math.exp(-10 * t)), -6 * t, 6 * t); }
  /** 0..1: how badly a planted foot has to go: under the other leg, twisted, or left behind */
  need(f, b, sin, cos) {
    const x = f.x - b.x, z = f.z - b.z, side = f.side * (x * cos - z * sin), usual = 0.5 * STANCE * this.cycle * b.speed;
    return Math.max(smooth(0.045, -0.035, side), smooth(0.6, 1.2, Math.abs(wrapAngle(f.yaw - b.heading - f.side * TOE_OUT * 0.6))), smooth(usual * 1.2 + 0.14, usual * 1.2 + 0.24, Math.hypot(x, z)));
  }
  lift(f, dur) { f.air = true; f.lead = null; f.s = 0; f.dur = dur; f.from = { x: f.x, z: f.z, yaw: f.yaw, y: f.y }; f.pitch0 = f.pitch; }
  // b: { x, z, heading, turn (rad/s), speed, wants, off, rate (both: see ahead) }, ground(x, z) gives the floor height, this.tread(x, z) the step of a staircase or null (world/basement.js)
  update(dt, b, ground) {
    const { tread } = this, stairs = !!tread && !!(tread(b.x, b.z) || tread(b.x + Math.sin(b.heading) * 0.4, b.z + Math.cos(b.heading) * 0.4)); // the last step before the stairs is a short one too
    const sin = Math.sin(b.heading), cos = Math.cos(b.heading), v = b.speed;
    const go = b.wants ? v > 0.12 : v > 0.55;
    const length = clamp(0.62 + 0.51 * v, 0.55, 1.46);     // metres per two steps
    this.cycle = clamp((stairs ? 0.58 : length) / Math.max(v, 0.3), 0.72, 1.5) * (1 - 0.35 * smooth(0.8, 3.5, Math.abs(b.turn)));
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
      const l = L.air ? 0 : this.need(L, b, sin, cos), r = R.air ? 0 : this.need(R, b, sin, cos), k = Math.max(l, r), a = this.ahead(b, 0.3); let f = R.air || (!L.air && L.since > R.since) ? L : R, other = f === L ? R : L; // whichever stood longer goes first, so neither is forgotten
      if (Math.abs(a) > 0.7 && !L.air && !R.air && other.side === Math.sign(a) && other.since > 0.1 && f.since < 0.35) [f, other] = [other, f]; // around a sharp corner the inner foot opens the way
      if (k > 0.5 && f.since > 0.05 && !(other.air && other.s < 0.8)) { this.lift(f, Math.max(0.18, swing * (1.1 - 0.4 * k))); this.phase = frac(STANCE - (f === L ? 0 : 0.5)); } // the rhythm goes on from this step
      this.hurry = L.air !== R.air ? smooth(0.2, 1, k) : 0; // the foot in the air comes down sooner
      this.idleTime = 0;
    } else {
      this.hurry = 0;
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
        f.s = Math.min(1, f.s + dt / f.dur * (1 + this.hurry)); f.climbs = false;
        const left = (1 - f.s) * f.dur, T = this.moving ? STANCE * this.cycle * 0.5 : 0.12, t1 = this.ahead(b, left), t2 = this.ahead(b, left + T); // turned so far when it lands, and when the body is right above it
        if (!f.lead) f.lead = [t1, t2]; else { f.lead[0] = damp(f.lead[0], t1, 18, dt); f.lead[1] = damp(f.lead[1], t2, 18, dt); } // another key in mid-step: the foot swerves, it does not jump
        const [a1, a2] = f.lead, half = b.heading + a1 * 0.5, hx = b.x + Math.sin(half) * v * left, hz = b.z + Math.cos(half) * v * left, h = b.heading + a2, hs = Math.sin(h), hc = Math.cos(h);
        let to;
        if (this.moving) {
          const way = b.heading + (a1 + a2) * 0.5, ahead = v * T - 0.02, bow = v * T * clamp(a2 - a1, -1, 1) * 0.3, w = f.side * (WIDTH * (1 - 0.18 * smooth(0.6, 1.6, v)) + 0.04 * smooth(1, 3.5, Math.abs(b.turn))) - bow; // bow: in a curve both feet go a little to the outside, or the outer one would end up under the other leg
          to = { x: hx + hc * w + Math.sin(way) * ahead, z: hz - hs * w + Math.cos(way) * ahead, yaw: h + f.side * TOE_OUT * 0.6 };
        } else to = this.neutral(f, hx, hz, h);
        const o = f === L ? R : L, room = f.side * ((to.x - o.x) * hc - (to.z - o.z) * hs); // never down across the other foot
        if (room < APART && !o.air) { const out = f.side * Math.min(0.12, APART - room); to.x += hc * out; to.z -= hs * out; }
        const step = tread?.(to.x, to.z); let climb = 0; // on stairs a foot comes down on the middle of a step, each foot on its own one
        if (step) { const way = Math.abs(cos) > 0.35 && this.moving ? -Math.sign(cos) : 0; let n = step.n; if (way && !o.air && tread(o.x, o.z)?.n === n) n += way; to.z = step.z - (n - step.n) * step.deep; }
        if (step || (stairs && tread(f.from.x, f.from.z))) climb = ground(to.x, to.z) - f.from.y;
        const s = f.s, e = climb > 0 ? smooth(0.12, 1, s) : climb < 0 ? smooth(0, 0.85, s) : s * s * (3 - 2 * s), dist = Math.hypot(to.x - f.from.x, to.z - f.from.z);
        f.x = lerp(f.from.x, to.x, e); f.z = lerp(f.from.z, to.z, e); f.yaw = f.from.yaw + wrapAngle(to.yaw - f.from.yaw) * smooth(0, 0.9, s);
        if (!o.air) { // the leg swings around the standing one, not through it
          const dx = f.x - o.x, dz = f.z - o.z, near = f.side * (dx * cos - dz * sin); if (near < 0.095) { const out = f.side * Math.min(0.13, 0.095 - near) * Math.sin(Math.PI * s) * smooth(0.28, 0.12, Math.abs(dx * sin + dz * cos)); f.x += cos * out; f.z -= sin * out; }
        }
        const high = 0.035 + 0.055 * smooth(0.1, 0.9, dist);
        f.lift = high * Math.sin(Math.PI * Math.pow(s, 0.8)) * (1 - 0.25 * s);
        if (climb) { f.climbs = true; f.y = f.from.y + climb * (climb > 0 ? smooth(0, 0.42, s) : smooth(0.5, 1, s)); f.lift += 0.035 * Math.sin(Math.PI * s); } // up: first high, then forward; down: first forward, then low
        const strike = climb ? 0.12 * (climb < 0) : this.moving ? -0.30 * smooth(0.5, 1.4, v) : 0;
        f.pitch = s < 0.45 ? lerp(f.pitch0, 0.16 * Math.min(1, dist * 2), smooth(0, 0.45, s)) : lerp(0.16 * Math.min(1, dist * 2), strike, smooth(0.45, 0.95, s));
        if (f.s >= 1) { f.air = false; f.lift = 0; f.since = 0; f.strike = f.pitch; }
      } else {
        const behind = (b.x - f.x) * sin + (b.z - f.z) * cos; // how far the body has passed over the foot
        const roll = smooth(0.10, 0.46, behind) * 0.72 * smooth(0.1, 0.8, v);
        f.pitch = roll + (f.strike || 0) * (1 - smooth(0, 0.11, f.since));
        const off = wrapAngle(b.heading + f.side * TOE_OUT * 0.6 - f.yaw), over = off - clamp(off, -0.4, 0.4);
        if (over && !stairs) { const d = over * (1 - Math.exp(-9 * dt)), x = f.x + Math.sin(f.yaw) * BALL, z = f.z + Math.cos(f.yaw) * BALL; f.yaw += d; f.x = x - Math.sin(f.yaw) * BALL; f.z = z - Math.cos(f.yaw) * BALL; } // turns on the ball, which stays where it is
      }
      f.y = f.air ? (f.climbs ? f.y : damp(f.y, ground(f.x, f.z), 18, dt)) : ground(f.x, f.z);
    }
  }
}
