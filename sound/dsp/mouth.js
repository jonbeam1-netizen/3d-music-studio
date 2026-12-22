// A mouth: five resonances in a row, as every textbook on speech has it (the throat as a tube).
// Used by the air singer, the choirs on tape and the talking box.
//   [P] published averages   [E] chosen here   (sound/SOURCES.md)

/** [P] Middle values of the first three resonances of spoken vowels (Peterson and Barney, 1952), rounded; the upper two and all widths [E].
 *  In the order the mouth opens and spreads: OO, OH, AH, EH, EE. */
export const SHAPES = Object.freeze([[310, 870, 2250, 3200, 4200], [500, 880, 2400, 3300, 4200], [720, 1100, 2450, 3400, 4300], [540, 1780, 2500, 3500, 4400], [285, 2200, 2950, 3600, 4500]]);
const WIDTHS = [70, 90, 130, 200, 280], N = 5;
const LOG = SHAPES.map((s) => s.map(Math.log));

/** In between the shapes: 0 = OO, 1 = EE. `size` 1 = grown up, 1.2 = smaller head. Fills f. */
export function shapeAt(x, size, f) {
  const p = Math.max(0, Math.min(1, x)) * (LOG.length - 1), i = Math.min(LOG.length - 2, p | 0), t = p - i;
  for (let k = 0; k < N; k++) f[k] = Math.exp(LOG[i][k] + (LOG[i + 1][k] - LOG[i][k]) * t) * size;
  return f;
}

export class Mouth {
  constructor(sr) { this.sr = sr; this.g = new Float64Array(N); this.k = new Float64Array(N); this.d = new Float64Array(N); this.a = new Float64Array(2 * N); this.b = new Float64Array(2 * N); this.set(SHAPES[2]); }
  /** Resonances in Hz. `wide` above 1 = looser, less ringing. */
  set(f, wide = 1, widths = WIDTHS) {
    for (let i = 0; i < N; i++) { const hz = Math.min(f[i], this.sr * 0.42), g = Math.tan(Math.PI * hz / this.sr), k = widths[i] * wide * Math.max(1, hz / 3000 * 1.2) / hz; this.g[i] = g; this.k[i] = k; this.d[i] = 1 / (1 + g * (g + k)); }
  }
  /** One sample through all five; side 0 or 1. */
  run(v, side) {
    const { g, k, d, a, b } = this; const o = side * N;
    for (let i = 0; i < N; i++) { const h = (v - (k[i] + g[i]) * a[o + i] - b[o + i]) * d[i], x = g[i] * h, bp = x + a[o + i], y = g[i] * bp, lp = y + b[o + i]; a[o + i] = x + bp; b[o + i] = y + lp; v = lp; }
    return v;
  }
  clear() { this.a.fill(0); this.b.fill(0); }
}
