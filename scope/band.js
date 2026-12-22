// A tiny made-up band for the look page: numbers only, never sound. Writes into the scopes' feed as the tap
// would: the mix, and six separate signals (drums, bass, chords, bells, noise wash, a wide lead).
import { SOURCES } from './feed.js';
const TAU = Math.PI * 2, CH = [[45, 52, 57, 60, 64], [41, 48, 57, 60, 65], [48, 55, 60, 64, 67], [43, 50, 59, 62, 67]], LEAD = [76, 0, 72, 74, 0, 76, 79, 0, 81, 0, 79, 76, 74, 0, 72, 0];
const f = (p) => 440 * Math.pow(2, (p - 69) / 12);
export class Band {
  constructor(feed) { this.feed = feed; this.buf = Array.from({ length: 14 }, () => new Float32Array(4096)); this.n = 0; this.carry = 0; this.ph = new Float64Array(40); this.lp = new Float64Array(8); }
  play(dt) {
    const { feed, buf: b, ph, lp } = this, rate = feed.rate; this.carry += dt * rate / 128; const blocks = Math.min(30, Math.floor(this.carry)); this.carry -= Math.floor(this.carry); const n = blocks * 128; if (!n) { feed.live = 0.4; return; } // arrives in uneven lumps, like the real thing
    const adv = (i, hz) => (ph[i] = (ph[i] + hz / rate) % 1), saw = (i, hz) => 2 * adv(i, hz) - 1;
    for (let i = 0; i < n; i++, this.n++) {
      const t = this.n / rate, beat = t * 92 / 60, bar = Math.floor(beat / 4) % 4, st = Math.floor(beat * 4), k = beat % 1, h = (beat * 2) % 1, c = CH[bar], s16 = (beat * 4) % 1, sec = 60 / 92;
      const kick = Math.exp(-k * sec * 9) * Math.sin(TAU * (48 * k * sec + 9 * (1 - Math.exp(-k * sec * 42)))) * ((Math.floor(beat) % 2) ? 0.55 : 1), ns = Math.random() * 2 - 1, sn = Math.floor(beat) % 2 ? Math.exp(-k * sec * 22) * (ns * 0.6 + Math.sin(TAU * 190 * k * sec) * 0.5) : 0, hat = ns * Math.exp(-h * sec * 0.5 * 70) * 0.25;
      b[2][i] = kick * 0.8 + sn * 0.5 + hat * 0.5; b[3][i] = kick * 0.8 + sn * 0.45 + hat * 0.25;
      let x = saw(0, f(c[0] - 12)) * 0.6; lp[0] += (x - lp[0]) * (0.02 + 0.10 * Math.exp(-s16 * 3)); lp[1] += (lp[0] - lp[1]) * 0.2; b[4][i] = b[5][i] = lp[1] * 1.1 * Math.min(1, s16 * 60);
      let l = 0, r = 0; for (let q = 1; q < 5; q++) { l += saw(q * 2, f(c[q]) * 0.9985); r += saw(q * 2 + 1, f(c[q]) * 1.0015); } lp[2] += (l - lp[2]) * 0.09; lp[3] += (r - lp[3]) * 0.09; b[6][i] = lp[2] * 0.16; b[7][i] = lp[3] * 0.16;
      const m = LEAD[st % 16]; if (m) { this.m = m; this.e = 1; } this.e = (this.e || 0) * (1 - 2.2 / rate); if (s16 < 0.02 && m) this.e = 1; const v = Math.sin(TAU * adv(20, f(this.m || 76)) + 1.4 * this.e * Math.sin(TAU * adv(21, f(this.m || 76) * 2))) * this.e * 0.4, pan = 0.5 + 0.35 * Math.sin(t * 1.3); b[8][i] = v * (1 - pan); b[9][i] = v * pan;
      lp[4] += (ns - lp[4]) * 0.05; lp[5] += (Math.random() * 2 - 1 - lp[5]) * 0.05; const w = 0.35 * (0.5 + 0.5 * Math.sin(t * 0.7)); b[10][i] = lp[4] * w; b[11][i] = lp[5] * w; const o = Math.sin(TAU * adv(22, 220 + 30 * Math.sin(t))) * 0.4; b[12][i] = o; b[13][i] = -o * 0.8;
      b[0][i] = (b[2][i] + b[4][i] * 0.8 + b[6][i] + b[8][i]) * 0.46; b[1][i] = (b[3][i] + b[5][i] * 0.8 + b[7][i] + b[9][i]) * 0.46;
    }
    const at = feed.begin(n); this.all ??= new Float32Array(4096 * 14); for (let k = 0; k < 14; k++) this.all.set(b[k].subarray(0, n), k * 4096); for (let k = 0; k < 7; k++) feed.put(SOURCES[k], at, this.all, k * 8192, k * 8192 + 4096, n);
  }
}
