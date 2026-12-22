// The deck's mixer: three-band tone that can take a band out completely, one filter knob, effects in time, a clean limit.
// Own arithmetic from textbook forms (two-pole sections, a network of delays). Everything works in place on lists of up to 128.
import { Ear } from '../sound/live/parts.js';
const TAU = 2 * Math.PI, MOST = 128, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** One two-pole section for left and right. kind: 'low', 'high', 'all' (Butterworth, as the halves of a clean split) */
class Two {
  constructor(sr, kind, hz) {
    const w = TAU * hz / sr, c = Math.cos(w), al = Math.sin(w) / Math.SQRT2, a0 = 1 + al; this.a1 = -2 * c / a0; this.a2 = (1 - al) / a0;
    const [b0, b1, b2] = kind === 'low' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : kind === 'high' ? [(1 + c) / 2, -1 - c, (1 + c) / 2] : [1 - al, -2 * c, 1 + al]; this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.clear();
  }
  clear() { this.p = this.q = this.r = this.s = 0; }
  run(L, R, n, X = L, Y = R) {
    const { b0, b1, b2, a1, a2 } = this; let { p, q, r, s } = this;
    for (let i = 0; i < n; i++) { const x = L[i], y = b0 * x + p; p = b1 * x - a1 * y + q; q = b2 * x - a2 * y; X[i] = y; const u = R[i], v = b0 * u + r; r = b1 * u - a1 * v + s; s = b2 * u - a2 * v; Y[i] = v; }
    this.p = Math.abs(p) < 1e-20 ? 0 : p; this.q = Math.abs(q) < 1e-20 ? 0 : q; this.r = Math.abs(r) < 1e-20 ? 0 : r; this.s = Math.abs(s) < 1e-20 ? 0 : s;
  }
}
/** Bass, middle and high, split so that they add up to the same loudness everywhere; a band at -1 is gone. */
export class Tone {
  constructor(sr, low = 230, high = 2600) {
    const two = (k, f) => [new Two(sr, k, f), new Two(sr, k, f)]; this.l = two('low', low); this.h = two('high', low); this.l2 = two('low', high); this.h2 = two('high', high); this.even = new Two(sr, 'all', high);
    this.b = Array.from({ length: 6 }, () => new Float64Array(MOST)); this.g = [1, 1, 1];
  }
  static gain(v) { return v < 0 ? (1 + v) ** 2 : 1 + v; }
  clear() { for (const f of [...this.l, ...this.h, ...this.l2, ...this.h2, this.even]) f.clear(); }
  run(L, R, n, low, mid, high) {
    const [a, b, c, d, e, f] = this.b, g = this.g; this.l[0].run(L, R, n, a, b); this.l[1].run(a, b, n); this.even.run(a, b, n); this.h[0].run(L, R, n, c, d); this.h[1].run(c, d, n);
    this.h2[0].run(c, d, n, e, f); this.h2[1].run(e, f, n); this.l2[0].run(c, d, n); this.l2[1].run(c, d, n);
    const u = (low - g[0]) / n, v = (mid - g[1]) / n, w = (high - g[2]) / n; let x = g[0], y = g[1], z = g[2]; for (let i = 0; i < n; i++) { x += u; y += v; z += w; L[i] = a[i] * x + c[i] * y + e[i] * z; R[i] = b[i] * x + d[i] * y + f[i] * z; } g[0] = low; g[1] = mid; g[2] = high;
  }
}
/** A filter that may be turned while it sounds (two halves in a row, 24 dB an octave). */
export class Sweep {
  constructor(sr) { this.sr = sr; this.z = new Float64Array(8); this.g = 0; this.mix = 0; this.up = false; }
  /** v: -1 only the deep, 0 everything, 1 only the bright */
  run(L, R, n, v) {
    const want = Math.min(1, Math.abs(v) / 0.05); if (want === 0 && this.mix === 0) return; if (v !== 0) { if (this.mix < 0.01 && this.up !== v > 0) this.z.fill(0); if (this.mix < 0.01 || this.up === v > 0) this.up = v > 0; }
    const a = this.up ? Math.max(0, v) : Math.min(0, v), hz = this.up ? 25 * Math.pow(320, a ** 0.8) : 17000 * Math.pow(0.0055, (-a) ** 0.85), to = Math.tan(Math.PI * Math.min(0.45, hz / this.sr)), from = this.g || to, dg = (to - from) / n, goal = this.up === v > 0 ? want : 0, dm = clamp(goal - this.mix, -n / (0.01 * this.sr), n / (0.01 * this.sr)) / n, z = this.z;
    let g = from, m = this.mix; const k1 = 1.85, k2 = 1.85 - 0.85 * Math.min(1, Math.abs(a) * 3);
    for (let i = 0; i < n; i++) {
      g += dg; m += dm; const p1 = 1 / (1 + g * (g + k1)), p2 = 1 / (1 + g * (g + k2));
      for (let c = 0; c < 2; c++) { const X = c ? R : L, o = c * 4; let x = X[i]; const dry = x; for (let q = 0; q < 2; q++) { const j = o + q * 2, k = q ? k2 : k1, hp = (x - (g + k) * z[j] - z[j + 1]) * (q ? p2 : p1), bp = g * hp + z[j]; z[j] = g * hp + bp; const lp = g * bp + z[j + 1]; z[j + 1] = g * bp + lp; x = this.up ? hp : lp; } X[i] = dry + (x - dry) * m; }
    }
    this.g = to; this.mix = Math.abs(goal - m) < 1e-6 ? goal : m; if (this.mix === 0) { this.g = 0; z.fill(0); } else for (let j = 0; j < 8; j++) if (Math.abs(z[j]) < 1e-20) z[j] = 0;
  }
}
/** One effect unit. It stands behind the faders, so what is in the air goes on when a side is pulled down. */
export class Effect {
  constructor(sr) {
    this.sr = sr; this.len = 1 << Math.ceil(Math.log2(sr * 5)); this.l = new Float32Array(this.len); this.r = new Float32Array(this.len); this.w = 0; this.kind = -1; this.k = 0; this.a = 0; this.tail = 0; this.time = 0; this.spin = 0; this.f = new Float64Array(16); this.hold = [0, 0, 0]; this.catch = null; this.seam = 0;
    this.rooms = [1433, 1601, 1867, 2053, 2251, 2399, 2617, 2797].map((x) => new Float32Array(Math.round(x * sr / 44100 * 1.35))); this.at = new Int32Array(8); this.damp = new Float64Array(8); this.pre = [[241, 0], [373, 0], [563, 0], [211, 0], [397, 0], [541, 0]].map(([x]) => ({ b: new Float32Array(Math.round(x * sr / 44100)), i: 0 }));
  }
  clear() { this.l.fill(0); this.r.fill(0); for (const b of this.rooms) b.fill(0); for (const p of this.pre) p.b.fill(0); this.damp.fill(0); this.f.fill(0); this.tail = 0; this.catch = null; }
  /** kind: number in the list; on: 0 or 1; amount 0..1; step: seconds of one step; beat: where the music is, in steps. @returns {boolean} still something in the air */
  run(L, R, n, kind, on, amount, step, beat, light) {
    if (kind !== this.kind) { if (this.k > 0.001 && this.kind >= 0) { on = 0; kind = this.kind; } else { this.kind = kind; this.clear(); this.time = 0; } } // the old one leaves first
    const quick = kind === 2 || kind === 4 ? 0.004 : 0.012, dk = n / (quick * this.sr), k0 = this.k, k1 = this.k = clamp(on, k0 - dk, k0 + dk), a0 = this.a, a1 = this.a = a0 + (amount - a0) * Math.min(1, n / (0.03 * this.sr)); if (k1 === 0 && k0 === 0 && this.tail <= 0) { if (kind === 2) this.write(L, R, n); return false; }
    if (on) this.tail = kind === 0 ? 6 : kind === 1 ? 5 : 0.05; else this.tail -= n / this.sr; const run = [this.echo, this.room, this.roll, this.jet, this.chop, this.radio][kind]; run.call(this, L, R, n, k0, (k1 - k0) / n, a0, (a1 - a0) / n, step, beat, light); return true;
  }
  write(L, R, n) { const m = this.len - 1; for (let i = 0; i < n; i++) { this.l[this.w] = L[i]; this.r[this.w] = R[i]; this.w = this.w + 1 & m; } }
  echo(L, R, n, k, dk, a, da, step) {
    const { l, r, f, sr } = this, m = this.len - 1, want = clamp(step, 0.02, 4.5) * sr; if (!this.time || Math.abs(want - this.time) > want * 0.3) this.time = want; const dt = (want - this.time) / n * Math.min(1, n / (0.08 * sr)); let t = this.time; const top = 1 - Math.exp(-TAU * 5200 / sr), low = 1 - Math.exp(-TAU * 180 / sr);
    for (let i = 0; i < n; i++) {
      k += dk; a += da; t += dt; const p = this.w - t + this.len * 2, j = Math.floor(p), q = p - j, x = l[j & m] + (l[j + 1 & m] - l[j & m]) * q, y = r[j & m] + (r[j + 1 & m] - r[j & m]) * q; f[0] += (x - f[0]) * top; f[1] += (y - f[1]) * top; f[2] += (f[0] - f[2]) * low; f[3] += (f[1] - f[3]) * low;
      const u = f[0] - f[2], v = f[1] - f[3], back = 0.35 + 0.4 * a; l[this.w] = L[i] * k + v * back; r[this.w] = R[i] * k + u * back; this.w = this.w + 1 & m; const wet = 0.2 + 0.65 * a; L[i] += u * wet; R[i] += v * wet; // side to side
    } this.time = t;
  }
  room(L, R, n, k, dk, a, da) {
    const { rooms, at, damp, pre } = this, v = this.v ||= new Float64Array(8), g = 0.86, dull = 0.38;
    for (let i = 0; i < n; i++) {
      k += dk; a += da; let x = L[i] * k, y = R[i] * k; for (let p = 0; p < 6; p++) { const d = pre[p], o = d.b[d.i], q = p < 3 ? x : y, w = q - 0.62 * o; d.b[d.i] = w; if (++d.i >= d.b.length) d.i = 0; if (p < 3) x = o + 0.62 * w; else y = o + 0.62 * w; }
      let s = 0; for (let c = 0; c < 8; c++) { const o = rooms[c][at[c]]; damp[c] += (o - damp[c]) * (1 - dull); v[c] = damp[c]; s += v[c]; } s *= 0.25; const gg = g + 0.08 * a; for (let c = 0; c < 8; c++) { rooms[c][at[c]] = (v[c] - s) * gg + (c & 1 ? y : x) * 0.5; if (++at[c] >= rooms[c].length) at[c] = 0; }
      const wet = 0.12 + 0.5 * a; L[i] = L[i] * (1 - 0.25 * a * k) + (v[0] - v[2] + v[4] - v[6]) * wet; R[i] = R[i] * (1 - 0.25 * a * k) + (v[1] - v[3] + v[5] - v[7]) * wet;
    }
  }
  roll(L, R, n, k, dk, a, da, step, beat) { // the step that is running is caught: it goes on to its end, and then again and again
    const { l, r } = this, m = this.len - 1, size = Math.max(64, Math.min(this.len >> 1, Math.round(step * this.sr))); if (k === 0 && dk > 0) { const t = Math.round((beat - Math.floor(beat)) * size); this.catch = { from: this.w - t, t }; } const c = this.catch, lap = Math.min(200, size >> 2);
    for (let i = 0; i < n; i++) {
      k += dk; a += da; const live = c && !c.full; if (!c || live) { l[this.w] = L[i]; r[this.w] = R[i]; this.w = this.w + 1 & m; } if (!c) continue; if (c.t >= size) { c.t = 0; c.full = true; } if (!c.full) { c.t++; continue; }
      const p = c.from + c.t & m; let x = l[p], y = r[p]; if (c.t > size - lap) { const q = (c.t - size + lap) / lap, o = c.from + c.t - size & m; x = x * (1 - q) + l[o] * q; y = y * (1 - q) + r[o] * q; } c.t++; const w = k * (0.6 + 0.4 * Math.min(1, a * 2)); L[i] += (x - L[i]) * w; R[i] += (y - R[i]) * w;
    } if (k <= 0) this.catch = null;
  }
  jet(L, R, n, k, dk, a, da, step, beat) {
    const { l, r, f, sr } = this, m = this.len - 1, turn = 1 / (Math.max(0.05, step) * 4 * sr); let ph = beat / 4; ph -= Math.floor(ph);
    for (let i = 0; i < n; i++) {
      k += dk; a += da; ph += turn; const s = 0.5 - 0.5 * Math.cos(TAU * ph), s2 = 0.5 - 0.5 * Math.cos(TAU * (ph + 0.12)), one = (0.0004 + 0.0062 * s * s) * sr, two = (0.0004 + 0.0062 * s2 * s2) * sr, back = 0.25 + 0.4 * a, wet = k * (0.35 + 0.4 * a);
      const p = this.w - one + this.len, j = Math.floor(p), q = p - j, x = l[j & m] + (l[j + 1 & m] - l[j & m]) * q, p2 = this.w - two + this.len, j2 = Math.floor(p2), q2 = p2 - j2, y = r[j2 & m] + (r[j2 + 1 & m] - r[j2 & m]) * q2; l[this.w] = L[i] - x * back; r[this.w] = R[i] - y * back; this.w = this.w + 1 & m; const keep = 1 - 0.3 * wet; L[i] = L[i] * keep + x * wet; R[i] = R[i] * keep + y * wet;
    } f[0] = 0;
  }
  chop(L, R, n, k, dk, a, da, step, beat) { const edge = 0.006 / Math.max(0.02, step), up = 1 / (Math.max(0.02, step) * this.sr); let p = beat - Math.floor(beat); for (let i = 0; i < n; i++) { k += dk; a += da; p += up; if (p >= 1) p--; const open = p < 0.5 ? Math.min(1, p / edge) : Math.max(0, 1 - (p - 0.5) / edge), g = 1 - k * (0.35 + 0.65 * a) * (1 - open * open * (3 - 2 * open)); L[i] *= g; R[i] *= g; } }
  radio(L, R, n, k, dk, a, da) {
    const { f, sr } = this, lo = 1 - Math.exp(-TAU * (260 + 240 * a) / sr), hi = 1 - Math.exp(-TAU * (5200 - 3000 * a) / sr);
    for (let i = 0; i < n; i++) { k += dk; a += da; const w = k * (0.4 + 0.6 * a); for (let c = 0; c < 2; c++) { const X = c ? R : L, o = c * 4; f[o] += (X[i] - f[o]) * lo; const x = X[i] - f[o], y = Math.tanh(x * (1.5 + 4 * a)) / (1.2 + 2 * a); f[o + 1] += (y - f[o + 1]) * hi; f[o + 2] += (f[o + 1] - f[o + 2]) * hi; X[i] += (f[o + 2] * 1.25 - X[i]) * w; } }
  }
}
/** Never louder than the machines on the tables: whoever turns everything up gets it denser, not louder. */
export class Calm {
  constructor(sr, most = -15.5) { this.ear = new Ear(sr); this.sr = sr; this.most = 10 ** ((most + 0.691) / 10); this.p = 0; this.g = 1; }
  run(L, R, n) { const e = this.ear.hear(L, R, n); this.p += (e - this.p) * (1 - Math.exp(-n / (0.8 * this.sr))); const to = this.p > this.most ? Math.sqrt(this.most / this.p) : 1, g = this.g, d = (this.g = g + (to - g) * (1 - Math.exp(-n / (0.15 * this.sr)))) - g; if (g === 1 && d === 0) return; for (let i = 0; i < n; i++) { const q = g + d * (i + 1) / n; L[i] *= q; R[i] *= q; } }
}
/** Nothing passes `top`: it looks a moment ahead, so it turns down before a peak and never breaks one. */
export class Limit {
  constructor(sr, top = 0.84) { this.top = top; this.d = Math.round(0.0015 * sr); this.l = new Float64Array(this.d); this.r = new Float64Array(this.d); this.need = new Float64Array(this.d).fill(1); this.i = 0; this.g = 1; this.low = 1; this.box = new Float64Array(this.d).fill(1); this.sum = this.d; this.up = 1 - Math.exp(-1 / (0.12 * sr)); this.least = 1; this.age = 0; }
  run(L, R, n) {
    const { d, l, r, need, box, top } = this; let least = 1;
    for (let j = 0; j < n; j++) {
      const i = this.i, p = Math.max(Math.abs(L[j]), Math.abs(R[j])), want = p > top ? top / p : 1; need[i] = want;
      if (want <= this.low) { this.low = want; this.age = 0; } else if (++this.age >= d) { let m = 1, a = 0; for (let k = 0; k < d; k++) { const v = need[(i + d - k) % d]; if (v < m) { m = v; a = k; } } this.low = m; this.age = a; }
      this.g = this.low < this.g ? this.low : this.g + (this.low - this.g) * this.up; this.sum += this.g - box[i]; box[i] = this.g; const g = Math.min(1, this.sum / d); const x = l[i], y = r[i]; l[i] = L[j]; r[i] = R[j]; L[j] = x * g; R[j] = y * g; if (g < least) least = g; this.i = i + 1 === d ? 0 : i + 1;
    } if (this.i < n) { let s = 0; for (let k = 0; k < d; k++) s += box[k]; this.sum = s; } this.least = least;
  }
}
