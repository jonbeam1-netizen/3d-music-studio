// Waves made of steps, as the small early-80s home keyboards made them: a short row of heights that
// is read round and round. Every step is placed exactly between two samples and rounded (see
// waves.js), so the wave stays steppy but gets no false tones.
import { Edges } from './waves.js';

/** A row of steps. 16 steps are one cycle; longer rows (32, 64) hold several different cycles. */
export class StepWave extends Edges {
  constructor() { super(); this.row = new Float64Array(16); this.x = 0; this.i = 0; this.v = 0; }
  /** @param {ArrayLike<number>} row never changed in here @param {boolean} restart begin at the first step */
  set(row, restart) {
    this.row = row;
    if (restart) { this.x = 0; this.i = 0; }
    if (this.i >= row.length) { this.i %= 16; this.x = this.x % 16; }
  }
  clear() { this.a = 0; this.b = 0; this.c = 0; this.d = 0; this.x = 0; this.i = 0; this.v = 0; }
  /** @param {number} dt cycles per sample */
  next(dt) {
    const d = dt * 16, row = this.row;
    let x = this.x + d, i = this.i;
    while (x >= i + 1) {
      i++;
      if (i === row.length) { i = 0; x -= row.length; }
      const v = row[i];
      if (v !== this.v) { this.step(Math.min(1, (x - i) / d), v - this.v); this.v = v; }
    }
    // The row itself was changed: go there now.
    if (row[i] !== this.v) { this.step(0.5, row[i] - this.v); this.v = row[i]; }
    this.x = x; this.i = i;
    return this.pass(this.v);
  }
}

/** '1100...' to steps of +1 and -1 with the middle taken out, as behind a capacitor. */
export function bits(text) { return centred([...text].map((c) => (c === '1' ? 1 : -1))); }
export function centred(list) {
  const m = list.reduce((a, b) => a + b, 0) / list.length;
  return Float64Array.from(list, (v) => v - m);
}

/** On/off noise from a shift register, the way simple chips make it. `rate` is how often it moves on. */
export class ChipNoise {
  constructor(sr, rate, seed = 1) { this.d = rate / sr; this.p = 0; this.s = seed & 0x1ffff || 1; this.v = 0; }
  next() {
    this.p += this.d;
    while (this.p >= 1) { this.p -= 1; const s = this.s, b = (s ^ (s >> 3)) & 1; this.s = (s >> 1) | (b << 16); }
    this.v = this.s & 1 ? 1 : -1;
    return this.v;
  }
}
