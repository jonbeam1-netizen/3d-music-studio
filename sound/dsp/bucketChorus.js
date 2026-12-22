// The stereo chorus of the warm early-80s chord synths: one signal in, two bucket-brigade delay
// lines swept by one triangle, the right one upside down. Each side is the plain sound plus its line.
//   [P] measured on a real one   [E] chosen here   (sound/SOURCES.md)
import { Svf } from './parts.js';

/** [P] Speed in Hz, shortest and longest delay in seconds, and whether left and right move apart. */
export const MODES = Object.freeze([
  { hz: 0.513, from: 0.00166, to: 0.00535, wide: 1 }, // off: keeps turning, not heard
  { hz: 0.513, from: 0.00166, to: 0.00535, wide: 1 },
  { hz: 0.863, from: 0.00166, to: 0.00535, wide: 1 },
  { hz: 9.75, from: 0.0033, to: 0.0037, wide: 0 },
]);

export class BucketChorus {
  constructor(sr) {
    this.sr = sr; this.line = new Float64Array(1024); this.i = 0; this.p = 0;
    // [P] a 12 dB low-pass before the buckets. [E] its 9.5 kHz, and the same again behind them.
    this.pre = new Svf(sr, 9500, 0.7); this.postL = new Svf(sr, 9500, 0.7); this.postR = new Svf(sr, 9500, 0.7);
    this.mode = 0; this.wet = 0; this.mid = 0.0035; this.sweep = 0.0018; this.other = -1;
    this.L = 0; this.R = 0; this.dl = 0; this.dr = 0;
  }
  clear() { this.line.fill(0); this.pre.clear(); this.postL.clear(); this.postR.clear(); }
  /** @param {number} mode 0 off, 1, 2, 3 = both buttons @param {boolean} now no gliding there */
  set(mode, now) {
    this.mode = mode;
    if (!now) return;
    const m = MODES[mode];
    this.wet = mode > 0 ? 1 : 0; this.mid = (m.from + m.to) / 2; this.sweep = (m.to - m.from) / 2; this.other = m.wide ? -1 : 1;
  }
  read(delay) {
    const x = this.line, d = delay * this.sr, n = Math.floor(d), t = d - n, i = this.i - n;
    const a = x[(i + 1) & 1023], b = x[i & 1023], c = x[(i - 1) & 1023], e = x[(i - 2) & 1023];
    // A smooth curve through four neighbours.
    return b + t * (0.5 * (c - a) + t * (a - 2.5 * b + 2 * c - 0.5 * e + t * (1.5 * (b - c) + 0.5 * (e - a))));
  }
  next(v) {
    const m = MODES[this.mode];
    // Everything glides when a button is pressed: no click.
    this.wet += ((this.mode > 0 ? 1 : 0) - this.wet) * 0.002;
    this.mid += ((m.from + m.to) / 2 - this.mid) * 0.0006;
    this.sweep += ((m.to - m.from) / 2 - this.sweep) * 0.0006;
    this.other += ((m.wide ? -1 : 1) - this.other) * 0.0006;
    this.p += m.hz / this.sr; if (this.p >= 1) this.p -= 1;
    const tri = this.p < 0.5 ? 4 * this.p - 1 : 3 - 4 * this.p;
    this.pre.run(v);
    const s = this.pre.low;
    this.line[this.i] = 1.6 * Math.tanh(s / 1.6); // [E] buckets round off loud sounds a little
    this.dl = this.mid + this.sweep * tri; this.dr = this.mid + this.sweep * tri * this.other;
    this.postL.run(this.read(this.dl)); this.postR.run(this.read(this.dr));
    this.i = (this.i + 1) & 1023;
    const dry = v * (1 - 0.18 * this.wet), w = this.wet * 0.82; // [E] both as loud, whole a little louder
    this.L = dry + this.postL.low * w; this.R = dry + this.postR.low * w;
  }
}
