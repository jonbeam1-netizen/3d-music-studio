// One round of a wave as a list, in several copies with fewer and fewer overtones, so high notes make no false tones.
// Built with a Fourier transform (textbook radix 2), quick enough for the sound thread.
const TAU = 2 * Math.PI;

export class Fourier {
  constructor(size) { this.n = size; this.c = new Float64Array(size / 2); this.s = new Float64Array(size / 2); for (let i = 0; i < size / 2; i++) { this.c[i] = Math.cos(TAU * i / size); this.s[i] = Math.sin(TAU * i / size); } }
  /** In place, e^(+i...), no scaling. */
  run(re, im) {
    const n = this.n;
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) { const h = len >> 1, step = n / len; for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) { const c = this.c[k * step], s = this.s[k * step], a = i + k, b = a + h, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
  }
}

/** Copies of one wave: copy l keeps `most >> l` overtones. */
export class Wave {
  /** @param {number} size points of one round @param {number} most overtones of the fullest copy, below size / 2 */
  constructor(size, most) {
    this.size = size; this.most = most; this.levels = 1; while (most >> this.levels) this.levels++;
    this.all = Array.from({ length: this.levels }, () => new Float32Array(size + 1));
  }
  /** `a`, `b`: strength of cosine and sine of each overtone, from [1] on. `f`: a Fourier of this size, re and im: work lists. */
  build(a, b, f, re, im, scale = 1) {
    for (let l = 0; l < this.levels; l++) {
      re.fill(0); im.fill(0); const top = this.most >> l;
      for (let h = 1; h <= top && h < a.length; h++) { re[h] = a[h] * scale; im[h] = -b[h] * scale; }
      f.run(re, im); const t = this.all[l]; for (let i = 0; i < this.size; i++) t[i] = re[i]; t[this.size] = t[0];
    }
  }
  /** The copy for a pitch: overtones stop below `top` cycles per sample. */
  level(dt, top = 0.42) { let l = 0; while (l < this.levels - 1 && (this.most >> l) * dt > top) l++; return this.all[l]; }
}
/** Reads a table at phase 0..1. */
export const look = (t, size, p) => { const x = p * size, i = x | 0; return t[i] + (t[i + 1] - t[i]) * (x - i); };

/** A wave from a rule: strength of overtone h, all with an even loudness of 0.25. `turn(h)`: its start in the round. */
export function waveOf(rule, { size = 2048, most = 800, turn = null } = {}) {
  const a = new Float64Array(most + 1), b = new Float64Array(most + 1); let e = 0;
  for (let h = 1; h <= most; h++) { const v = rule(h), t = turn ? turn(h) : 0; a[h] = v * Math.sin(TAU * t); b[h] = v * Math.cos(TAU * t); e += v * v / 2; }
  const w = new Wave(size, most); w.build(a, b, new Fourier(size), new Float64Array(size), new Float64Array(size), 0.25 / Math.sqrt(e)); return w;
}
