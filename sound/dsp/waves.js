// Running waves without false tones, and the step back from double speed to normal speed.
// Every wave here is made of straight lines (or a smooth curve) with jumps and corners. The jump or
// corner is placed exactly between two samples and rounded over four samples with a cubic B-spline.
// All outputs are two (double speed) samples late, the same for every wave, so they stay in step.

const T120 = 1 / 120;

/** A four-sample window that jumps and corners are drawn into. */
export class Edges {
  constructor() { this.a = 0; this.b = 0; this.c = 0; this.d = 0; }
  /** A jump of height `h`, `t` samples (0..1) before the present sample. */
  step(t, h) {
    const u = t * t, v = 1 - t, w = v * v;
    this.a += h * u * u / 24;
    this.b += h * (0.5 - v * 2 / 3 + v * w / 3 - w * w / 8);
    this.c -= h * (0.5 - t * 2 / 3 + t * u / 3 - u * u / 8);
    this.d -= h * w * w / 24;
  }
  /** A change of slope by `m` per sample, `t` samples before the present sample. */
  corner(t, m) {
    const u = t * t, v = 1 - t, w = v * v;
    this.a += m * u * u * t * T120;
    this.b += m * (7 / 30 - v / 2 + w / 3 - w * w / 12 + w * w * v / 40);
    this.c += m * (7 / 30 - t / 2 + u / 3 - u * u / 12 + u * u * t / 40);
    this.d += m * w * w * v * T120;
  }
  /** Puts in the plain value of the present sample, takes out the finished one of two samples ago. */
  pass(v) {
    const o = this.a;
    this.a = this.b; this.b = this.c + v; this.c = this.d; this.d = 0;
    return o;
  }
}

/**
 * One oscillator: any mix of rising saw, triangle and pulse, all from the same running phase.
 * `width` is the part of the cycle the pulse is up. The pulse has no DC, like behind a capacitor.
 * `wrap` tells how long ago (0..1 samples) the cycle restarted, or -1: feed it to another
 * oscillator's next() to force that one to restart with it (hard sync).
 */
export class Osc extends Edges {
  constructor(phase = 0) {
    super();
    this.p = phase; this.up = true; this.wrap = -1;
    this.saw = 1; this.tri = 0; this.pulse = 0; this.width = 0.5;
  }

  at(p) {
    return this.saw * (2 * p - 1) + this.tri * (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) + this.pulse * ((this.up ? 2 : 0) - 2 * this.width);
  }

  /** Draws all jumps and corners between two phases. `end` = the phase this sample ends on. */
  walk(from, to, end, dt) {
    if (this.tri !== 0) {
      const m = 8 * this.tri * dt;
      if (from < 0.5 && to >= 0.5) this.corner((end - 0.5) / dt, -m);
      if (to >= 1) { this.corner((end - 1) / dt, m); if (to >= 1.5) this.corner((end - 1.5) / dt, -m); }
    }
    const w = this.width, h = 2 * this.pulse;
    if (this.up && from < w && to >= w) { this.step((end - w) / dt, -h); this.up = false; }
    if (to >= 1) {
      if (this.saw !== 0) this.step((end - 1) / dt, -2 * this.saw);
      if (!this.up) { this.step((end - 1) / dt, h); this.up = true; }
      if (to >= 1 + w) { this.step((end - 1 - w) / dt, -h); this.up = false; }
    }
  }

  /** @param {number} dt cycles per sample, 0..0.45 @param {number} sync see above, -1 = none */
  next(dt, sync) {
    let p = this.p + dt;
    if (sync < 0) {
      this.walk(this.p, p, p, dt);
      if (p >= 1) { p -= 1; this.wrap = p / dt; } else this.wrap = -1;
    } else {
      let q = p - dt * sync; // where it was at the moment of the restart
      this.walk(this.p, q, p, dt);
      if (q >= 1) q -= 1;
      const before = this.at(q), slope = q < 0.5 ? 4 : -4;
      this.up = true;
      this.step(sync, this.at(0) - before);
      if (this.tri !== 0) this.corner(sync, this.tri * (4 - slope) * dt);
      p = dt * sync;
      this.walk(0, p, p, dt);
      this.wrap = sync;
    }
    this.p = p;
    // The width was moved past the running phase: the pulse switches now.
    if (this.up !== p < this.width) { this.step(0.5, this.up ? -2 * this.pulse : 2 * this.pulse); this.up = !this.up; }
    return this.pass(this.at(p));
  }
}

/**
 * The acid box's wave: a saw, or that saw pushed through one transistor. The transistor switches
 * softly where the saw climbs slowly past its threshold, and hard where the saw snaps back.
 */
export class ShapedSaw extends Edges {
  constructor() { super(); this.p = 0; this.square = 0; this.off = 0; this.gain = 9; }
  /** `width` = the uneven share of the cycle that is up. */
  set(width) { this.off = 2 * width - 1; }
  at(p) {
    const s = 2 * p - 1;
    return this.square === 0 ? -s : -s * (1 - this.square) + this.square * (Math.tanh(this.gain * (this.off - s)) - this.off);
  }
  next(dt) {
    let p = this.p + dt;
    if (p >= 1) { p -= 1; this.step(p / dt, this.at(0) - this.at(1)); }
    this.p = p;
    return this.pass(this.at(p));
  }
}

/** Double speed to normal speed: a 47-point half-band filter. */
export class Halve {
  constructor() {
    const beta = 7, N = 23, i0 = (x) => { let s = 1, t = 1; for (let k = 1; k < 30; k++) { t *= (x / (2 * k)) ** 2; s += t; } return s; };
    this.h = new Float64Array(12);
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      const k = 2 * i + 1;
      this.h[i] = (Math.sin(Math.PI * k / 2) / (Math.PI * k)) * i0(beta * Math.sqrt(1 - (k / (N + 1)) ** 2)) / i0(beta);
      sum += 2 * this.h[i];
    }
    for (let i = 0; i < 12; i++) this.h[i] *= 0.5 / sum;
    this.x = new Float64Array(128); this.i = 0;
  }
  /** Two samples in, one out. */
  next(a, b) {
    const x = this.x, h = this.h;
    let i = this.i;
    x[i] = a; x[i + 64] = a; x[i + 1] = b; x[i + 65] = b;
    const c = i + 1 + 64 - 23; // the middle of the last 47
    this.i = (i + 2) & 63;
    let y = 0.5 * x[c];
    for (let k = 0, d = 1; k < 12; k++, d += 2) y += h[k] * (x[c - d] + x[(c + d)]);
    return y;
  }
  clear() { this.x.fill(0); }
}
