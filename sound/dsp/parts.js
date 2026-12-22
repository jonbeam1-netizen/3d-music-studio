// Small sound building blocks shared by all gear. Pure maths: no browser calls in here, so every
// piece can run in the sound thread and in a silent test page.

/** White noise, -1..1. Seeded, so a test always gives the same result. */
export class Noise {
  constructor(seed = 0x9e3779b9) { this.s = seed >>> 0 || 1; }
  next() {
    let s = this.s;
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    this.s = s;
    return s / 2147483648 - 1;
  }
}

/** The factor per sample for something that falls to 37 % in `tau` seconds. */
export const fall = (tau, sr) => Math.exp(-1 / (Math.max(1e-5, tau) * sr));

/**
 * A ringing circuit: a kick makes it ring at a pitch and die away. The pitch may move while it
 * rings without a jump in loudness, and a new kick adds to what still rings, like the real thing.
 */
export class Ringer {
  constructor(sr) { this.sr = sr; this.x = 0; this.y = 0; this.set(100, 0.1); }
  set(freq, tau) {
    const w = (2 * Math.PI * Math.min(freq, this.sr * 0.45)) / this.sr;
    const r = fall(tau, this.sr);
    this.c = r * Math.cos(w);
    this.s = r * Math.sin(w);
  }
  next(kick) {
    const x = this.x * this.c - this.y * this.s + kick;
    this.y = this.x * this.s + this.y * this.c;
    this.x = x;
    return this.y;
  }
  level() { return Math.abs(this.x) + Math.abs(this.y); }
  clear() { this.x = 0; this.y = 0; }
}

/** One-pole filter: `low` and `high` give the two halves of the sound. */
export class OnePole {
  constructor(sr, freq) { this.sr = sr; this.z = 0; this.set(freq); }
  set(freq) { this.a = 1 - Math.exp((-2 * Math.PI * Math.min(freq, this.sr * 0.49)) / this.sr); }
  low(v) { this.z += this.a * (v - this.z); return this.z; }
  high(v) { return v - this.low(v); }
  clear() { this.z = 0; }
}

/** Two-pole filter with low, band and high outputs. Band has a gain of 1 at its centre. */
export class Svf {
  constructor(sr, freq, q) { this.sr = sr; this.a = 0; this.b = 0; this.low = 0; this.band = 0; this.high = 0; this.set(freq, q); }
  set(freq, q) {
    this.g = Math.tan((Math.PI * Math.min(freq, this.sr * 0.45)) / this.sr);
    this.k = 1 / q;
    this.d = 1 / (1 + this.g * (this.g + this.k));
  }
  run(v) {
    const h = (v - (this.k + this.g) * this.a - this.b) * this.d;
    const bp = this.g * h + this.a;
    const lp = this.g * bp + this.b;
    this.a = this.g * h + bp;
    this.b = this.g * bp + lp;
    this.high = h; this.band = bp * this.k; this.low = lp;
  }
  clear() { this.a = 0; this.b = 0; this.low = 0; this.band = 0; this.high = 0; }
}

/** An on/off wave with its edges rounded just enough to keep false tones away. */
export class Pulse {
  constructor(sr, freq, duty, phase = 0) { this.sr = sr; this.p = phase; this.duty = duty; this.set(freq); }
  set(freq) { this.dt = freq / this.sr; }
  next() {
    const dt = this.dt;
    let p = this.p + dt;
    if (p >= 1) p -= 1;
    this.p = p;
    let v = p < this.duty ? 1 : -1;
    v += edge(p, dt);
    let q = p - this.duty;
    if (q < 0) q += 1;
    return v - edge(q, dt);
  }
}

function edge(p, dt) {
  if (p < dt) { const t = p / dt; return t + t - t * t - 1; }
  if (p > 1 - dt) { const t = (p - 1) / dt; return t * t + t + t + 1; }
  return 0;
}
