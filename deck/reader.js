// Reading a song at any speed, forwards and backwards. Two ways: needle(), as a needle in a groove (faster is higher; for
// scratching), and Stretch, which changes the tempo and leaves the notes alone.
// A song: { L, R: Int16Array, frames }. Positions are samples of the song, with fractions; outside of it there is silence.
const SIDE = 8, FINE = 512, TOP = 6; // samples on each side, steps between two samples, up to this speed nothing folds back
const TABLE = (() => { // a sinc under a Kaiser window
  const t = new Float64Array(SIDE * FINE + 2), i0 = (x) => { let s = 1, k = 1; for (let n = 1; n < 30; n++) { k *= (x / 2 / n) ** 2; s += k; } return s; }, b = 7.2, cut = 0.93;
  for (let i = 0; i <= SIDE * FINE; i++) { const x = i / FINE, a = Math.PI * x * cut; t[i] = (i ? Math.sin(a) / a : 1) * cut * i0(b * Math.sqrt(Math.max(0, 1 - (x / SIDE) ** 2))) / i0(b); } return t;
})();
const K = 1 / 32768;

/** Adds n samples of the song from `pos`, the speed going from v0 to v1, the gain from g0 to g1. @returns where it stands afterwards */
export function needle(song, pos, v0, v1, L, R, at, n, g0 = 1, g1 = 1, light = false) {
  const { L: a, R: b, frames } = song, dv = (v1 - v0) / n, dg = (g1 - g0) / n; let v = v0, g = g0;
  for (let i = 0; i < n; i++) {
    v += dv; g += dg; const wide = Math.min(TOP, Math.max(1, Math.abs(v))), reach = (light ? SIDE / 2 : SIDE) * wide;
    if (pos > -reach && pos < frames + reach) {
      const from = Math.max(0, Math.ceil(pos - reach)), to = Math.min(frames - 1, Math.floor(pos + reach)), step = FINE / wide; let x = 0, y = 0;
      for (let k = from; k <= to; k++) { const d = Math.abs(k - pos) * step, j = d | 0, c = TABLE[j] + (TABLE[j + 1] - TABLE[j]) * (d - j); x += a[k] * c; y += b[k] * c; }
      const q = K * g / wide; L[at + i] += x * q; R[at + i] += y * q;
    }
    pos += v;
  }
  return pos;
}

/** Tempo without pitch: short pieces of the song at their own speed, laid over each other where they fit best. */
export class Stretch {
  constructor(sr) {
    this.hop = Math.round(sr * 0.04 / 8) * 8; this.size = this.hop * 2; this.reach = Math.round(sr * 0.0125 / 8) * 8; this.win = new Float64Array(this.size); for (let i = 0; i < this.size; i++) this.win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / this.size);
    this.cut = this.hop / 4; this.lags = this.reach / 2; this.want = new Float32Array(this.cut); this.have = new Float32Array(this.cut + this.lags + 1); this.a = 0; this.b = 0; this.two = false; this.t = 0; this.x = new Float64Array(256); this.y = new Float64Array(256);
  }
  /** Begin here: the first piece stands at full height at once. */
  begin(pos) { this.b = pos; this.two = false; this.t = 0; }
  /** Every fourth sample of the middle, for finding the fit. */
  thin(song, from, out, n) { const { L, R, frames } = song; let p = Math.round(from); for (let i = 0; i < n; i++, p += 4) out[i] = p < 0 || p + 3 >= frames ? 0 : (L[p] + L[p + 1] + L[p + 2] + L[p + 3] + R[p] + R[p + 1] + R[p + 2] + R[p + 3]) * 1e-5; }
  /** Where near `pos` does the song go on as the last piece would have? */
  fit(song, pos, follow) {
    const { want, have, cut, reach, lags, hop } = this; this.thin(song, follow, want, cut); this.thin(song, pos - reach, have, cut + lags); let best = -Infinity, at = lags / 2, e = 1e-6, w = 1e-6; for (let i = 0; i < cut; i++) e += have[i] * have[i]; for (let i = 0; i < cut; i += 2) w += want[i] * want[i]; w *= 0.5;
    for (let k = 0; k <= lags; k++) { let s = 0; for (let i = 0; i < cut; i += 2) s += want[i] * have[i + k]; const far = (k - lags / 2) / (lags / 2); s = s / Math.sqrt(e * w) - 1.2 * far * far; /* near is better: the beat stays where it is */ if (s > best) { best = s; at = k; } if (k < lags) e = Math.max(1e-6, e + have[k + cut] * have[k + cut] - have[k] * have[k]); }
    const p = Math.round(pos) - reach + at * 4, f = Math.round(follow), { L, R, frames } = song; let top = -Infinity, fine = 0; // and now to the sample
    for (let d = -3; d <= 3; d++) { let s = 0; for (let i = 0; i < hop; i += 5) { const x = p + d + i, y = f + i; if (x >= 0 && y >= 0 && x < frames && y < frames) s += (L[x] + R[x]) * (L[y] + R[y]); } if (s > top) { top = s; fine = d; } } return p + fine;
  }
  /** Adds n samples; pos: where the song is at the first of them, speed: how fast it goes on, pitch: how fast the pieces are played (1 = as they are). */
  run(song, pos, speed, pitch, L, R, at, n, g0, g1, light) {
    const dg = (g1 - g0) / n; let i = 0; // a piece is right in its middle, where it is loudest
    while (i < n) {
      if (this.t >= this.hop) { this.t = 0; const here = pos + i * speed + this.hop * (speed - pitch), follow = this.b + this.hop * pitch; this.a = this.b; this.two = true; this.b = here < -this.size || here > song.frames ? here : this.fit(song, here, follow); }
      const m = Math.min(n - i, this.hop - this.t); this.piece(song, this.b, this.t, this.two, pitch, L, R, at + i, m, g0 + dg * i, dg, light); if (this.two) this.piece(song, this.a, this.t + this.hop, true, pitch, L, R, at + i, m, g0 + dg * i, dg, light);
      this.t += m; i += m;
    }
  }
  piece(song, from, t, shaped, pitch, L, R, at, n, g, dg, light) {
    const { L: a, R: b, frames } = song, { win, x, y } = this, start = from + t * pitch;
    if (pitch === 1 && Math.abs(start - Math.round(start)) < 1e-3) { let k = Math.round(start); for (let i = 0; i < n; i++, k++) { g += dg; if (k < 0 || k >= frames) continue; const w = (shaped ? win[t + i] : 1) * g * K; L[at + i] += a[k] * w; R[at + i] += b[k] * w; } return; }
    for (let o = 0; o < n; o += 256) { const m = Math.min(256, n - o); x.fill(0, 0, m); y.fill(0, 0, m); needle(song, start + o * pitch, pitch, pitch, x, y, 0, m, 1, 1, light); for (let i = 0; i < m; i++) { g += dg; const w = (shaped ? win[t + o + i] : 1) * g; L[at + o + i] += x[i] * w; R[at + o + i] += y[i] * w; } }
  }
}
