// Which notes are sounding: a comb of little resonators, three for every half step over seven octaves.
// Every octave down runs at half the speed with the same numbers, so all of it costs about as much as
// two octaves. Harmonics of a deeper note are taken off, so one key lights one note.
import { MASK } from './feed.js';

export const PER = 36, OCTAVES = 7;
const TAPS = [0.31685, -0.10240, 0.05820, -0.03560, 0.02000, -0.00900]; // half-band low-pass, one side

class Half { // keeps every second sample, low-passed
  constructor(n) { this.b = new Float32Array(n + 24); this.out = new Float32Array(n / 2 + 4); this.odd = 0; }
  run(x, n) {
    const b = this.b, o = this.out; for (let i = 0; i < n; i++) b[22 + i] = x[i]; let k = 0, i = this.odd;
    for (; i < n; i += 2) { const c = i + 11; let v = b[c] * 0.5; for (let t = 0; t < 6; t++) v += TAPS[t] * (b[c - 2 * t - 1] + b[c + 2 * t + 1]); o[k++] = v; }
    this.odd = i - n; for (let j = 0; j < 22; j++) b[j] = b[n + j]; return k;
  }
}

export class Pitches {
  constructor(rate) {
    this.halves = Array.from({ length: OCTAVES + 1 }, (_, i) => new Half(4096 >> i)); this.mix = new Float32Array(4096); this.at = 0; this.top = 0;
    this.s = Array.from({ length: OCTAVES }, () => new Float64Array(PER * 4)); this.amp = new Float32Array(PER * OCTAVES); this.raw = new Float32Array(PER * OCTAVES); this.ring = new Float32Array(PER); this.note = new Float32Array(12);
    this.c = new Float64Array(PER); this.d = new Float64Array(PER); this.k = new Float64Array(PER); this.setRate(rate); this.best = 0; this.pitch = 0;
  }
  setRate(rate) { if (rate === this.rate) return; this.rate = rate; for (let b = 0; b < PER; b++) { const f = 2093.0045 * Math.pow(2, b / PER) / (rate / 4), r = Math.exp(-Math.PI * f * 0.030); this.c[b] = r * Math.cos(2 * Math.PI * f); this.d[b] = r * Math.sin(2 * Math.PI * f); this.k[b] = 2 * (1 - r) * (1 - r); } }
  /** Listen to samples a..b of a source. light = leave out the highest octave (half the work). */
  feed(src, a, b, light) {
    a = Math.floor(a); b = Math.floor(b); if (a < b - 4096) a = b - 4096; const n = b - a, m = this.mix; if (n <= 0) return; for (let i = 0; i < n; i++) { const k = (a + i) & MASK; m[i] = (src.L[k] + src.R[k]) * 0.5; }
    let x = m, len = n; len = this.halves[0].run(x, len); x = this.halves[0].out; len = this.halves[1].run(x, len); x = this.halves[1].out;
    for (let o = OCTAVES - 1; o >= 0; o--) { if (!(light && o === OCTAVES - 1)) this.octave(o, x, len); if (o) { const h = this.halves[OCTAVES + 1 - o]; len = h.run(x, len); x = h.out; } }
  }
  octave(o, x, n) {
    const s = this.s[o], C = this.c, D = this.d, raw = this.raw;
    for (let b = 0, j = 0; b < PER; b++, j += 4) {
      const c = C[b], d = D[b]; let p = s[j], q = s[j + 1], u = s[j + 2], v = s[j + 3];
      for (let i = 0; i < n; i++) { const t = p * c - q * d + x[i]; q = p * d + q * c; p = t; const w = u * c - v * d + p; v = u * d + v * c + q; u = w; }
      if (Math.abs(u) + Math.abs(v) + Math.abs(p) < 1e-12) p = q = u = v = 0; s[j] = p; s[j + 1] = q; s[j + 2] = u; s[j + 3] = v; raw[o * PER + b] = Math.sqrt(u * u + v * v) * this.k[b];
    }
  }
  /** Turn it into loudness 0..1 per place. calm 0..1 = how slowly it follows; gain = 1 is normal. */
  settle(dt, calm, gain) {
    const { raw, amp, ring, note } = this, up = 1 - Math.exp(-dt / (0.012 + 0.12 * calm)), down = 1 - Math.exp(-dt / (0.05 + 0.9 * calm)); ring.fill(0); note.fill(0); let best = 0, sum = 0; this.best = -1;
    for (let i = 0; i < raw.length; i++) {
      let a = raw[i]; if (i >= PER) a -= raw[i - PER] * 0.30; if (i >= 57) a -= 0.62 * Math.max(raw[i - 57], raw[i - 58] * 0.8, raw[i - 56] * 0.8); if (i >= 84) a -= 0.50 * Math.max(raw[i - 84], raw[i - 83], raw[i - 85] * 0.8); if (i >= 101) a -= 0.35 * raw[i - 101];
      let up2 = 0; for (let q = 2; q <= 4; q++) { const n = Math.max(i >= q ? raw[i - q] : 0, i + q < raw.length ? raw[i + q] : 0); if (n > up2) up2 = n; } if (up2 > raw[i]) a *= Math.pow(raw[i] / up2, 1.6); // the slope of a louder neighbour is not a note
      const l = a * gain > 0.0055 ? Math.min(1.25, (20 * Math.log10(a * gain) + 46) / 40) : 0; amp[i] += (l - amp[i]) * (l > amp[i] ? up : down); const v = amp[i], k = i % PER; if (v > ring[k]) ring[k] = v; if (l > best + 0.12) { best = l; this.best = i; } sum += v;
    }
    for (let i = 0; i < PER; i++) { const n = Math.round(i / 3) % 12; if (i % 3 === 0 && ring[i] > note[n]) note[n] = ring[i]; }
    if (this.best >= 0) { const i = this.best, a = raw[Math.max(0, i - 1)], b = raw[i], c = raw[Math.min(raw.length - 1, i + 1)], q = a - 2 * b + c, off = q < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (a - c) / q)) : 0; this.pitch = 24 + (i + off) / 3; } else this.pitch = 0;
    return sum;
  }
}
