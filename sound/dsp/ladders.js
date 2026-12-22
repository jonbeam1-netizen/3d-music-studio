// The two famous ladder low-pass filters, solved as the circuits they are: every stage bends the
// signal (tanh, from the transistor pairs), and the resonance loop has no delay in it. Each sample
// solves the whole circuit at once: trapezoidal steps, Newton's method. Run them at double speed.
// Voltages are counted in units of twice the thermal voltage (about 52 mV).

/** tanh for speed: exact to about 0.0001, and never past 1. */
function bend(x) {
  if (x > 4.9) return 1;
  if (x < -4.9) return -1;
  const q = x * x;
  return x * (135135 + q * (17325 + q * (378 + q))) / (135135 + q * (62370 + q * (3150 + q * 28)));
}
const limit = (v) => (v > 2 ? 2 : v < -2 ? -2 : v);
const DONE = 1e-7, TRIES = 10;

/**
 * Transistor ladder. After each run(), y1..y4 are the outputs after 1 to 4 stages (6, 12, 18 and
 * 24 dB per octave). In the plain circuit it starts to whistle by itself at resonance `k` = 4.
 */
export class TransistorLadder {
  constructor() { this.clear(); this.g = 0.1; }
  clear() { this.y1 = 0; this.y2 = 0; this.y3 = 0; this.y4 = 0; this.d1 = 0; this.d2 = 0; this.d3 = 0; this.d4 = 0; }
  /** @param {number} freq cutoff in Hz @param {number} sr the speed run() is called at */
  tune(freq, sr) { this.g = Math.tan(Math.PI * Math.min(freq / sr, 0.24)); }
  run(x, k) {
    const g = this.g;
    let y1 = this.y1, y2 = this.y2, y3 = this.y3, y4 = this.y4;
    const s1 = y1 + g * this.d1, s2 = y2 + g * this.d2, s3 = y3 + g * this.d3, s4 = y4 + g * this.d4;
    let t0 = 0, t1 = 0, t2 = 0, t3 = 0, t4 = 0;
    for (let n = 0; n < TRIES; n++) {
      t0 = bend(x - k * y4); t1 = bend(y1); t2 = bend(y2); t3 = bend(y3); t4 = bend(y4);
      const b1 = g * (1 - t1 * t1), b2 = g * (1 - t2 * t2), b3 = g * (1 - t3 * t3), b4 = g * (1 - t4 * t4);
      const c = g * k * (1 - t0 * t0);
      // How far each stage is off, then the correction: worked down the ladder, closed by the loop.
      let p = (s1 + g * (t0 - t1) - y1) / (1 + b1), q = -c / (1 + b1);
      const p1 = p, q1 = q;
      let a = 1 / (1 + b2); p = (s2 + g * (t1 - t2) - y2 + b1 * p) * a; q = b1 * q * a;
      const p2 = p, q2 = q;
      a = 1 / (1 + b3); p = (s3 + g * (t2 - t3) - y3 + b2 * p) * a; q = b2 * q * a;
      const p3 = p, q3 = q;
      a = 1 / (1 + b4); p = (s4 + g * (t3 - t4) - y4 + b3 * p) * a; q = b3 * q * a;
      const e4 = limit(p / (1 - q));
      const e1 = p1 + q1 * e4, e2 = p2 + q2 * e4, e3 = p3 + q3 * e4;
      y1 += limit(e1); y2 += limit(e2); y3 += limit(e3); y4 += e4;
      if (e1 * e1 + e2 * e2 + e3 * e3 + e4 * e4 < DONE) break;
    }
    t0 = bend(x - k * y4); t1 = bend(y1); t2 = bend(y2); t3 = bend(y3); t4 = bend(y4);
    this.d1 = t0 - t1; this.d2 = t1 - t2; this.d3 = t2 - t3; this.d4 = t3 - t4;
    this.y1 = y1; this.y2 = y2; this.y3 = y3; this.y4 = y4;
    return y4;
  }
}

/**
 * Diode ladder with the first capacitor half as big as the others. The stages load each other, so
 * the slope starts very gently and the resonance is softer. The resonance loop runs through a
 * coupling capacitor that takes out the lows: low cutoffs ring less. Rings by itself at `k` = 17.
 * tune() takes the pitch it rings at, which is well above where it begins to dull the sound.
 */
export class DiodeLadder {
  /** @param {number} sr the speed run() is called at @param {number} loopLow Hz, the coupling capacitor */
  constructor(sr, loopLow) {
    this.sr = sr; this.g = 0.1;
    this.gh = Math.tan(Math.PI * loopLow / sr); this.ih = 1 / (1 + this.gh);
    this.clear();
  }
  clear() { this.y1 = 0; this.y2 = 0; this.y3 = 0; this.y4 = 0; this.d1 = 0; this.d2 = 0; this.d3 = 0; this.d4 = 0; this.z = 0; }
  tune(freq) { this.g = Math.tan(Math.PI * Math.min(freq / this.sr, 0.24)) * Math.SQRT1_2; }
  run(x, k) {
    const g = this.g, f = 2 * g, kh = k * this.ih, z = this.z;
    let y1 = this.y1, y2 = this.y2, y3 = this.y3, y4 = this.y4;
    const s1 = y1 + g * this.d1, s2 = y2 + g * this.d2, s3 = y3 + g * this.d3, s4 = y4 + g * this.d4;
    let t0 = 0, t1 = 0, t2 = 0, t3 = 0, t4 = 0;
    for (let n = 0; n < TRIES; n++) {
      t0 = bend(x - kh * (y4 - z)); t1 = bend(y1 - y2); t2 = bend(y2 - y3); t3 = bend(y3 - y4); t4 = bend(y4);
      const b1 = g * (1 - t1 * t1), b2 = g * (1 - t2 * t2), b3 = g * (1 - t3 * t3), b4 = g * (1 - t4 * t4);
      // Each correction is written as p + m * (the next stage's) + q * (the last stage's).
      let a = 1 / (1 + 2 * b1);
      const p1 = (s1 + f * (t0 - t1) - y1) * a, m1 = 2 * b1 * a, q1 = -f * kh * (1 - t0 * t0) * a;
      a = 1 / (1 + b1 + b2 - b1 * m1);
      const p2 = (s2 + g * (t1 - t2) - y2 + b1 * p1) * a, m2 = b2 * a, q2 = b1 * q1 * a;
      a = 1 / (1 + b2 + b3 - b2 * m2);
      const p3 = (s3 + g * (t2 - t3) - y3 + b2 * p2) * a, q3 = (b3 + b2 * q2) * a;
      const e4 = limit((s4 + g * (t3 - t4) - y4 + b3 * p3) / (1 + b3 + b4 - b3 * q3));
      const e3 = limit(p3 + q3 * e4), e2 = limit(p2 + m2 * e3 + q2 * e4), e1 = limit(p1 + m1 * e2 + q1 * e4);
      y1 += e1; y2 += e2; y3 += e3; y4 += e4;
      if (e1 * e1 + e2 * e2 + e3 * e3 + e4 * e4 < DONE * 1e-3) break;
    }
    t0 = bend(x - kh * (y4 - z)); t1 = bend(y1 - y2); t2 = bend(y2 - y3); t3 = bend(y3 - y4); t4 = bend(y4);
    this.d1 = 2 * (t0 - t1); this.d2 = t1 - t2; this.d3 = t2 - t3; this.d4 = t3 - t4;
    this.z = z + 2 * this.gh * this.ih * (y4 - z);
    this.y1 = y1; this.y2 = y2; this.y3 = y3; this.y4 = y4;
    return y4;
  }
}
