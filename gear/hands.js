// The two hands of a robot at a piece of gear. A piece says what is played and touched; this works
// out which hand and which finger does it, and how they get there without jumping.
// All places are fingertip places in the space of the gear: [x, y, z].
import { clamp, damp } from '../core/util.js';

const FINGER = 0.021, SIDE = { L: 1, R: -1 }; // room between two fingers; finger 0 is the one next to the thumb
const TIP = { along: 0.062, down: 0.039 }; // from the middle of the hand to the fingertips, at rest curl

export class Hands {
  /** home: { L: [x, y, z], R: [...] } where they rest; shoulders: x of the left and right shoulder */
  constructor(home, { shoulders = [home.L[0], home.R[0]], range = [-9, 9], look = [0, 0.05, 0.05] } = {}) {
    Object.assign(this, { home, shoulders, range, eyes: [...look], rest: look, quiet: 9 });
    const hand = (n) => ({ n, p: [...home[n]], v: [0, 0, 0], goal: [...home[n]], notes: new Map(), press: [0, 0, 0], tap: 0, finger: 1, busy: 0, spread: 0.13 }); this.keys = new Map();
    this.L = hand('L'); this.R = hand('R');
  }
  other(h) { return h === this.L ? this.R : this.L; }
  /** Which hand is best placed for x? A hand that is held somewhere else counts as further away. */
  best(x) {
    const cost = (h) => { let c = Math.abs(x - h.goal[0]); if (h.busy > 0 || h.notes.size) c += Math.abs(x - h.goal[0]) > FINGER * 1.6 ? 0.25 : 0; if (h === this.L ? x > this.R.goal[0] : x < this.L.goal[0]) c += 0.12; return c; };
    return cost(this.L) + 0.02 < cost(this.R) ? this.L : this.R;
  }
  aim(h, at) { // a neighbouring key is played with the next finger, without moving the hand
    const off = at[0] - h.goal[0], f = Math.round(-off * SIDE[h.n] / FINGER) + 1;
    if (h.busy > 0 && Math.abs(off) < FINGER * 1.5 && Math.abs(at[2] - h.goal[2]) < 0.02) { h.finger = clamp(f, 0, 2); return h.finger; }
    h.goal = [clamp(at[0], ...this.range), at[1], at[2]]; h.finger = 1; return 1;
  }
  // ---- piano keys ----
  note(pitch, at) {
    const { L, R } = this; this.keys.set(pitch, at); this.quiet = 0; const all = [...this.keys].sort((a, b) => a[1][0] - b[1][0]), x = (i) => all[i][1][0];
    if (all.length === 1) { const h = this.best(at[0]); this.other(h).notes.clear(); h.notes = new Map([[pitch, this.aim(h, at)]]); h.spread = 0.13; h.busy = 2.2; return; }
    let cut = 0, gap = 0; for (let i = 1; i < all.length; i++) if (x(i) - x(i - 1) > gap) { gap = x(i) - x(i - 1); cut = i; }
    if (x(all.length - 1) - x(0) < 0.07) this.chord(this.best(at[0]), all); else { this.chord(L, all.slice(0, cut)); this.chord(R, all.slice(cut)); } // low part left, high part right
  }
  chord(h, list) { // one hand over all of them, fingers spread
    const o = this.other(h), lo = list[0][1], hi = list[list.length - 1][1], mid = [0, 1, 2].map((i) => (lo[i] + hi[i]) / 2), half = (hi[0] - lo[0]) / 2;
    if (half < 0.012 && h.notes.has(list[0][0])) return; // already there
    h.goal = [clamp(mid[0], ...this.range), Math.max(...list.map((q) => q[1][1])), mid[2]]; h.spread = clamp(half / 0.066 - 0.17, 0.13, 0.42); h.busy = 2.2; h.finger = 1; h.notes = new Map();
    for (const [p, q] of list) { o.notes.delete(p); h.notes.set(p, half < 0.012 ? 1 : clamp(Math.round((q[0] - mid[0]) / half * -SIDE[h.n]) + 1, 0, 2)); }
  }
  off(pitch) { this.keys.delete(pitch); for (const h of [this.L, this.R]) h.notes.delete(pitch); }
  all() { this.keys.clear(); for (const h of [this.L, this.R]) h.notes.clear(); }
  // ---- buttons and step keys ----
  /** One short push somewhere. */
  poke(at, stay = 0.9) { const h = this.best(at[0]); this.aim(h, at); h.tap = 1; h.busy = stay; this.quiet = 0; this.eyes = [...at]; return h; }
  /** Stay near a knob without covering it. */
  near(at) { const h = this.best(at[0]); h.goal = [...at]; h.busy = 0.6; this.quiet = 0; }
  /** Follow running steps. pos: the step that sounds now, with its fraction; hits(i): is there something on step i; at(i): its place. */
  follow(pos, hits, at, n = 16) {
    const now = Math.floor(pos) % n, half = n / 2;
    for (const h of [this.L, this.R]) {
      if (h.busy > 0 && !h.beat) continue;
      const from = h === this.L ? 0 : half, mine = (i) => i >= from && i < from + half;
      if (mine(now) && hits(now) && pos % 1 < 0.45) { h.goal = [...at(now)]; h.finger = 1; if (h.last !== Math.floor(pos)) { h.last = Math.floor(pos); h.tap = 1; } h.beat = 1; h.easy = 0; h.busy = 0.5; continue; }
      for (let k = 1; k <= 6; k++) { const i = (now + k) % n; if (mine(i) && hits(i)) { h.goal = [...at(i)]; h.beat = 1; h.easy = k > 1 ? 1 : 0; h.busy = 0.5; break; } } // already on the way to the next one
    }
    this.eyes = [...at(clamp(pos % n, 1, n - 2) | 0)]; this.quiet = 0;
  }
  update(dt) {
    this.quiet += dt;
    for (const h of [this.L, this.R]) {
      if (!h.notes.size) h.busy = Math.max(0, h.busy - dt); if (h.busy <= 0) { h.beat = 0; h.goal = [...this.home[h.n]]; }
    }
    const { L, R } = this, gap = 0.085 - (R.goal[0] - L.goal[0]); // never through each other
    if (gap > 0) { const free = L.busy <= R.busy ? L : R; free.goal[0] += (free === L ? -1 : 1) * gap; }
    for (const h of [L, R]) {
      const w = h.busy > 0 ? (h.beat && h.easy ? 13 : 24) : 7, far = Math.hypot(h.goal[0] - h.p[0], h.goal[2] - h.p[2]);
      h.tap = Math.max(0, h.tap - dt * 5.5); const push = Math.sin(Math.min(1, h.tap) * Math.PI);
      for (let i = 0; i < 3; i++) { // a soft spring without overshoot
        const g = h.goal[i] + (i === 1 ? Math.min(0.045, far * 0.45) + (h.notes.size ? 0 : 0.012) : 0), d = h.p[i] - g, j = h.v[i] + w * d, e = Math.exp(-w * dt);
        h.p[i] = g + (d + j * dt) * e; h.v[i] = (h.v[i] - w * j * dt) * e;
      }
      let deep = 0; for (let f = 0; f < 3; f++) { let on = 0; for (const q of h.notes.values()) if (q === f) on = 1; if (f === h.finger) on = Math.max(on, push); h.press[f] = damp(h.press[f], on, on ? 50 : 16, dt); deep = Math.max(deep, h.press[f]); }
      h.deep = deep;
    }
    if (this.quiet > 1.2) for (let i = 0; i < 3; i++) this.eyes[i] = damp(this.eyes[i], this.rest[i], 3, dt);
    if (L.notes.size + R.notes.size) this.eyes = [(L.p[0] + R.p[0]) / 2, L.p[1], Math.min(L.p[2], R.p[2]) - 0.05];
    return { L: this.pose(L), R: this.pose(R), look: this.eyes };
  }
  /** Fingertips -> what the robot wants to know. */
  pose(h) {
    const s = this.shoulders[h === this.L ? 0 : 1], yaw = clamp((h.p[0] - s) * 0.85, -0.65, 0.65), sin = Math.sin(yaw), cos = Math.cos(yaw);
    const dir = [0.72 * sin, -0.69, -0.72 * cos], palm = [-0.69 * sin, -0.72, 0.69 * cos], y = h.p[1] + 0.004 - 0.006 * h.deep;
    return { p: [h.p[0] - TIP.along * dir[0] - TIP.down * palm[0], y - TIP.along * dir[1] - TIP.down * palm[1], h.p[2] - TIP.along * dir[2] - TIP.down * palm[2]], dir, palm, curl: 0.42, spread: h.spread, press: h.press, own: true };
  }
}
/** Hands for a piece that stands in front of a robot at x: where the shoulders are. */
export const shouldersAt = (x) => [x - 0.165, x + 0.165];
