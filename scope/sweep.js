// Drawing a wave from left to right, and holding it still.
import { MASK, between } from './feed.js';

/** The exact moment, between samples a and a + 1, where the signal passes `level`. */
function crossing(ring, a, level) {
  let lo = a, hi = a + 1, x = a + (level - ring[a & MASK]) / ((ring[(a + 1) & MASK] - ring[a & MASK]) || 1), up = ring[(a + 1) & MASK] > ring[a & MASK];
  for (let i = 0; i < 9; i++) { const v = between(ring, x); if (Math.abs(v - level) < 1e-6) break; if ((v < level) === up) lo = x; else hi = x; const s = (between(ring, hi) - between(ring, lo)) || 1; let n = lo + (level - between(ring, lo)) / s * (hi - lo); if (!(n > lo && n < hi)) n = (lo + hi) / 2; x = i & 1 ? (lo + hi) / 2 : n; }
  return x;
}

/** Looks through ring[from..to) for passes of `level`; calls back with the sample before each. Small wiggles do not count. */
export class Edge {
  constructor() { this.armed = false; this.swing = 0; this.lo = 0; this.hi = 0; }
  size(ring, from, to) { let lo = 9, hi = -9; for (let i = from; i < to; i++) { const v = ring[i & MASK]; if (v < lo) lo = v; if (v > hi) hi = v; } this.lo = lo; this.hi = hi; this.swing = hi - lo; return this.swing; }
  /** Next pass at or after `from` (may be fractional), or -1. */
  next(ring, from, to, level, up) {
    const h = Math.max(this.swing * 0.03, 2e-5), s = up ? 1 : -1, first = Math.floor(from);
    for (let i = first; i < to; i++) { const v = (ring[i & MASK] - level) * s; if (v < -h) this.armed = true; else if (this.armed && v >= 0) { this.armed = false; const x = crossing(ring, i - 1, level); if (x >= from - 1) return x; } }
    return -1;
  }
}

const POINTS = 64, PASSES = 96;
/** Finds a start so that a repeating wave stands still, also a chord: of all passes it takes the one that looks most like the picture before. */
export class Lock {
  constructor() { this.edge = new Edge(); this.last = new Float32Array(POINTS); this.has = false; this.at = new Float64Array(PASSES); this.follow = 0.02; this.lost = 0.03; this.age = 0.0012; this.n = 0; this.freq = 0; }
  forget() { this.has = false; }
  /** @returns {number} the start of a sweep of `len` samples that is complete, or -1 */
  find(ring, newest, len, level, up, reach = 8192) {
    const to = newest - Math.ceil(len) - 6, from = Math.max(to - reach, newest - 15000), e = this.edge, at = this.at; if (e.size(ring, from, to) < 1e-4) { this.freq = 0; return -1; }
    e.armed = false; let n = 0, x = from; while ((x = e.next(ring, x + 1, to, level, up)) >= 0) at[n++ % PASSES] = x; // keeps the newest ones
    this.count = n; if (!n) { this.freq = 0; return -1; } const have = Math.min(n, PASSES);
    // even distances between the passes: a steady tone, so its pitch can be told
    if (have > 3) { const a = at[(n - have) % PASSES], b = at[(n - 1) % PASSES], mean = (b - a) / (have - 1); let odd = 0; for (let i = n - have + 1; i < n; i++) odd = Math.max(odd, Math.abs(at[i % PASSES] - at[(i - 1) % PASSES] - mean)); this.freq = odd < mean * 0.02 + 0.3 ? 1 / mean : 0; } else this.freq = 0;
    const span = Math.min(len, 1400), step = Math.max(1, Math.floor(span / POINTS)), m = Math.min(POINTS, Math.floor(span / step)); let best = -1, score = Infinity;
    if (!this.has || m < 8) best = at[(n - 1) % PASSES];
    else for (let i = n - have; i < n; i++) { const a = Math.round(at[i % PASSES]); let d = 0; for (let k = 0; k < m; k++) { const v = ring[(a + k * step) & MASK] - this.last[k]; d += v * v; } d = d / m / (e.swing * e.swing) + (to - at[i % PASSES]) / 4096 * this.age; if (d < score) { score = d; best = at[i % PASSES]; } }
    const a = Math.round(best), k0 = this.has && score < this.lost ? this.follow : 1; // a new sound: start over with it
    for (let k = 0; k < m; k++) this.last[k] += (ring[(a + k * step) & MASK] - this.last[k]) * k0; this.has = true; return best;
  }
}

/**
 * One piece of a sweep: the signal from sample a to b, on a sweep that began at t0 and moves dx squares per sample.
 * get(k) is not used on purpose: the loops stay flat, so nothing is allocated. side: 0 left, 1 both, 2 right.
 */
export function run(pen, src, side, a, b, t0, dx, x0, gain, y0, left = -5.2, right = 5.2, src2 = null, side2 = 0, gain2 = 0) {
  let from = Math.floor(a), to = Math.ceil(b); if (dx > 0) { from = Math.max(from, Math.floor(t0 + (left - x0) / dx) - 1); to = Math.min(to, Math.ceil(t0 + (right - x0) / dx) + 1); } if (to <= from) return;
  const { L, R } = src, l = side === 2 ? 0 : side === 1 ? 0.5 : 1, r = 1 - l;
  for (let k = from - 3; k <= to + 4; k++) { const i = k & MASK; let y = (L[i] * l + R[i] * r) * gain + y0; if (src2) { const l2 = side2 === 2 ? 0 : side2 === 1 ? 0.5 : 1; y += (src2.L[i] * l2 + src2.R[i] * (1 - l2)) * gain2; } pen.to((k - t0) * dx + x0, y, k >= from && k <= to ? 1 : 0); }
}

/** One signal sideways, one up, for the samples from a to b. m = [xl, xr, yl, yr]: how much of each side goes where. */
export function across(pen, src, a, b, xl, xr, yl, yr, x0 = 0, y0 = 0, src2 = src) {
  const from = Math.floor(a), to = Math.floor(b), { L, R } = src, L2 = src2.L, R2 = src2.R; if (to <= from) return;
  for (let k = from - 3; k <= to + 4; k++) { const i = k & MASK; pen.to(L[i] * xl + R[i] * xr + x0, L2[i] * yl + R2[i] * yr + y0, k >= from && k <= to ? 1 : 0); }
}
