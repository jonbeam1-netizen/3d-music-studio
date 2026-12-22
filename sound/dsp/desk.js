// The studio desk: what stands between the raw machines and the speakers. Every machine gets a channel
// (low cut, overdrive, tone, squeeze, width, ducking), all channels share one short room, one long
// space and one echo, and a master stage glues it together.
//
// Live use: nothing here waits for the future, a note comes out within a few samples. Only the limiter
// can look ahead, and only when asked to (`ahead`, for finished files). Nothing is allocated in run().
// Own work from textbook maths; what each part leans on is listed in sound/SOURCES.md.

import { Crunch } from './forge.js';

const TAU = 2 * Math.PI;
const db = (x) => Math.pow(10, x / 20);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
/** Keeps dead-quiet loops from running into the slowest numbers a processor knows. */
const TINY = 1e-20;

// ---- Double speed and back, with almost no delay ----

/**
 * The numbers for a chain of all-pass filters that together split the sound exactly in half
 * (an elliptic half-band filter; the closed formula of Valenzuela and Constantinides, 1983).
 * @param {number} count how many @param {number} edge how close to the middle it cuts, 0.01 = very
 */
export function halfBand(count, edge) {
  const k = Math.tan((1 - 2 * edge) * Math.PI / 4) ** 2, root = Math.pow(1 - k * k, 0.25);
  const e = 0.5 * (1 - root) / (1 + root), e4 = e ** 4, q = e * (1 + e4 * (2 + e4 * (15 + 150 * e4)));
  const order = 2 * count + 1, out = new Float64Array(count);
  for (let c = 1; c <= count; c++) {
    let up = 0, down = 0.5;
    for (let i = 0, s = 1; i < 12; i++, s = -s) up += s * Math.pow(q, i * (i + 1)) * Math.sin((2 * i + 1) * c * Math.PI / order);
    for (let i = 1, s = -1; i < 12; i++, s = -s) down += s * Math.pow(q, i * i) * Math.cos(2 * i * c * Math.PI / order);
    const w = (Math.pow(q, 0.25) * up / down) ** 2;
    const x = Math.sqrt((1 - w * k) * (1 - w / k)) / (1 + w);
    out[c - 1] = (1 - x) / (1 + x);
  }
  return out;
}
const HALF = halfBand(8, 0.03);

/** One of the two ways through the half-band filter: every other number of the chain. */
class Way {
  constructor(first) { this.c = HALF.filter((_, i) => i % 2 === first); this.x = new Float64Array(4); this.y = new Float64Array(4); }
  next(v) {
    const c = this.c, x = this.x, y = this.y;
    for (let i = 0; i < 4; i++) { const o = x[i] + c[i] * (v - y[i]); x[i] = v; y[i] = o; v = o; }
    return v;
  }
  clear() { this.x.fill(0); this.y.fill(0); }
}

// tanh and its running sum ln cosh, read from a table with a smooth curve between the points (right to
// about 1e-8, and several times quicker than working out logarithms for every sample).
const STEPS = 32, REACH = 9, SUM = new Float64Array(STEPS * REACH + 2), BEND = new Float64Array(STEPS * REACH + 2);
for (let i = 0; i < SUM.length; i++) { const x = i / STEPS; SUM[i] = x + Math.log1p(Math.exp(-2 * x)) - Math.LN2; BEND[i] = Math.tanh(x); }
export function logCosh(x) {
  const a = x < 0 ? -x : x; if (a >= REACH) return a - Math.LN2;
  const p = a * STEPS, i = p | 0, t = p - i, y = SUM[i], d = SUM[i + 1] - y, m = BEND[i] / STEPS, n = BEND[i + 1] / STEPS;
  return y + t * (m + t * (3 * d - 2 * m - n + t * (m + n - 2 * d)));
}

/**
 * Overdrive for one side, at double speed. The bend is averaged between each two samples instead of
 * being read at points ("antiderivative anti-aliasing", first order), so it hardly makes false tones.
 */
export class Drive {
  constructor(sr) {
    this.u0 = new Way(0); this.u1 = new Way(1); this.d0 = new Way(0); this.d1 = new Way(1);
    this.dcR = Math.exp(-TAU * 6 / sr); this.gain = 1; this.bias = 0; this.mix = 1; this.after = 1; this.rest = 0;
    this.clear();
  }
  clear() { this.last = this.bias; this.sum = logCosh(this.bias); this.dry = 0; this.px = 0; this.py = 0; for (const w of [this.u0, this.u1, this.d0, this.d1]) w.clear(); }
  /** @param {number} amount dB of push @param {number} bias 0 = both halves alike, 0.4 = warmer, lopsided @param {number} mix 1 = all driven */
  set(amount, bias = 0, mix = 1) {
    this.gain = db(amount); this.bias = bias; this.mix = mix; this.rest = Math.tanh(bias);
    this.after = 1 / Math.pow(this.gain, 0.72); // keeps the loudness in the same region
  }
  one(x) {
    const u = x * this.gain + this.bias, d = u - this.last, s = logCosh(u);
    const y = d > 1e-3 || d < -1e-3 ? (s - this.sum) / d : Math.tanh(0.5 * (u + this.last));
    this.last = u; this.sum = s;
    const dry = 0.5 * (x + this.dry); this.dry = x;
    return (y - this.rest) * this.after * this.mix + dry * (1 - this.mix);
  }
  next(x) {
    const a = this.one(this.u0.next(x)), b = this.one(this.u1.next(x));
    const v = 0.5 * (this.d0.next(b) + this.d1.next(a));
    this.py = v - this.px + this.dcR * this.py; this.px = v;
    return this.py;
  }
}

// ---- Tone ----

/** One band of tone control for two sides. Kinds: cut (low cut), top (high cut), low, high (shelves), bell. */
export class Band {
  constructor(sr) { this.sr = sr; this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; this.clear(); }
  clear() { this.l1 = 0; this.l2 = 0; this.r1 = 0; this.r2 = 0; }
  set(kind, hz, gain = 0, q = 0.707) {
    const w = TAU * clamp(hz, 5, this.sr * 0.47) / this.sr, c = Math.cos(w), a = Math.sin(w) / (2 * q), A = Math.pow(10, gain / 40);
    let b0, b1, b2, a0, a1, a2;
    if (kind === 'cut') { b0 = (1 + c) / 2; b1 = -1 - c; b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else if (kind === 'top') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else if (kind === 'bell') { b0 = 1 + a * A; b1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a1 = -2 * c; a2 = 1 - a / A; }
    else {
      const s = kind === 'low' ? 1 : -1, z = 2 * Math.sqrt(A) * a;
      b0 = A * (A + 1 - s * (A - 1) * c + z); b1 = 2 * s * A * (A - 1 - s * (A + 1) * c); b2 = A * (A + 1 - s * (A - 1) * c - z);
      a0 = A + 1 + s * (A - 1) * c + z; a1 = -2 * s * (A - 1 + s * (A + 1) * c); a2 = A + 1 + s * (A - 1) * c - z;
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
  }
  run(L, R, n) {
    const { b0, b1, b2, a1, a2 } = this; let { l1, l2, r1, r2 } = this;
    for (let i = 0; i < n; i++) {
      let x = L[i], y = b0 * x + l1; l1 = b1 * x - a1 * y + l2; l2 = b2 * x - a2 * y; L[i] = y;
      x = R[i]; y = b0 * x + r1; r1 = b1 * x - a1 * y + r2; r2 = b2 * x - a2 * y; R[i] = y;
    }
    this.l1 = l1 + TINY; this.l2 = l2; this.r1 = r1 + TINY; this.r2 = r2;
  }
}

// ---- Squeeze ----

/** A compressor that hears both sides as one. `mix` below 1 blends the squeezed sound under the plain one. */
export class Squeeze {
  constructor(sr) { this.sr = sr; this.set({}); this.env = 0; this.g = 1; this.goal = 0; this.hp = 0; this.most = 0; }
  /** thr dB, ratio, attack and release in ms, gain dB, mix 0..1, deaf = Hz below which it hears less */
  set({ thr = 0, ratio = 1, attack = 10, release = 120, gain = 0, mix = 1, knee = 6, deaf = 60 }) {
    this.thr = thr; this.slope = 1 - 1 / ratio; this.knee = knee; this.make = db(gain); this.mix = mix;
    this.up = 1 - Math.exp(-4000 / (attack * this.sr)); this.down = 1 - Math.exp(-4000 / (release * this.sr)); // four samples at a time
    this.hpA = 1 - Math.exp(-TAU * deaf / this.sr);
  }
  clear() { this.env = 0; this.g = 1; this.hp = 0; }
  run(L, R, n) {
    for (let i = 0; i < n; i += 4) {
      const m = Math.min(4, n - i);
      let top = 0;
      for (let j = i; j < i + m; j++) { const v = 0.5 * (L[j] + R[j]), s = 0.5 * Math.abs(L[j] - R[j]); this.hp += this.hpA * (v - this.hp); const h = Math.abs(v - this.hp) + s; if (h > top) top = h; }
      const over = 20 * Math.log10(top + 1e-9) - this.thr, k = this.knee;
      const want = over <= -k / 2 ? 0 : over >= k / 2 ? over * this.slope : this.slope * (over + k / 2) ** 2 / (2 * k);
      this.env += (want > this.env ? this.up : this.down) * (want - this.env);
      if (this.env > this.most) this.most = this.env;
      const goal = this.mix * Math.pow(10, -this.env / 20) * this.make + 1 - this.mix, step = (goal - this.g) / m;
      for (let j = i; j < i + m; j++) { this.g += step; L[j] *= this.g; R[j] *= this.g; }
    }
  }
}

// ---- Width ----

/**
 * Makes one sound wide without harming it on one speaker: a smeared copy is added on the left and
 * taken off on the right, so in mono it cancels itself and the plain sound is left untouched.
 */
export class Wide {
  constructor(sr) {
    this.sr = sr; this.buf = new Float64Array(4096); this.i = 0; this.p = 0; this.amount = 0; this.keep = 1; this.hp = 0; this.hpA = 1 - Math.exp(-TAU * 260 / sr);
    this.a = Math.round(0.0047 * sr); this.b = Math.round(0.0113 * sr); this.x1 = new Float64Array(512); this.j = 0; this.d1 = Math.round(0.0031 * sr); this.sideHp = 0; this.sideA = 1 - Math.exp(-TAU * 130 / sr);
  }
  /** @param {number} amount how much is made @param {number} keep how much of the sound's own width stays */
  set(amount, keep = 1) { this.amount = amount; this.keep = keep; }
  clear() { this.buf.fill(0); this.x1.fill(0); this.hp = 0; this.sideHp = 0; }
  run(L, R, n) {
    if (this.amount === 0 && this.keep === 1) return;
    const b = this.buf, z = this.x1, sr = this.sr;
    for (let i = 0; i < n; i++) {
      const m = 0.5 * (L[i] + R[i]); let s = 0.5 * (L[i] - R[i]);
      this.sideHp += this.sideA * (s - this.sideHp); s = (s - this.sideHp) * this.keep; // the lowest lows stay in the middle
      this.hp += this.hpA * (m - this.hp);
      b[this.i] = m - this.hp;
      this.p += 0.31 / sr; if (this.p >= 1) this.p -= 1; // a very slow sway, so it never rings like a pipe
      const tri = this.p < 0.5 ? 4 * this.p - 1 : 3 - 4 * this.p, d = this.a + tri * 40 + 41, k = Math.floor(d), f = d - k;
      const v = b[(this.i - k) & 4095] * (1 - f) + b[(this.i - k - 1) & 4095] * f - 0.7 * b[(this.i - this.b) & 4095];
      const old = z[(this.j - this.d1) & 511], w = v - 0.55 * old; z[this.j] = w; // an all-pass smear
      s += (old + 0.55 * w) * this.amount;
      this.i = (this.i + 1) & 4095; this.j = (this.j + 1) & 511;
      L[i] = m + s; R[i] = m - s;
    }
  }
}

// ---- Rooms ----

const LINES = 8;
/** A room: early bounces, then eight delays that feed each other. Used small (a room) and big (a hall). */
export class Space {
  /** @param {{size: number, time: number, wait: number, low: number, high: number, dark: number, early: number, sway: number}} s
   *  size 1 = lines of 23 to 60 ms; time = seconds to fall 60 dB; wait = ms before it; low, high = what it lets in, Hz; dark = Hz where the tail dulls */
  constructor(sr, s) {
    this.sr = sr; this.s = s;
    this.len = new Int32Array([1123, 1361, 1597, 1831, 2087, 2341, 2593, 2879].map((v) => Math.round(v * s.size * sr / 48000)));
    this.gain = new Float64Array(LINES); for (let k = 0; k < LINES; k++) this.gain[k] = Math.pow(10, -3 * this.len[k] / (s.time * sr));
    this.lines = Array.from({ length: LINES }, () => new Float64Array(8192)); this.lp = new Float64Array(LINES); this.y = new Float64Array(LINES);
    this.pre = [new Float64Array(8192), new Float64Array(8192)]; this.i = 0; this.wait = Math.round(s.wait * sr / 1000);
    const r = [0.0021, 0.0053, 0.0089, 0.0127, 0.0181, 0.0233]; // our own spots, different left and right
    this.tapL = Int32Array.from(r, (t) => Math.round(t * sr * (0.6 + s.size * 0.6))); this.tapR = Int32Array.from(r, (t, k) => Math.round((t + 0.0011 + 0.0006 * k) * sr * (0.6 + s.size * 0.6)));
    this.dif = Array.from({ length: 4 }, () => new Float64Array(1024)); this.difLen = [229, 347, 263, 389];
    this.dark = 1 - Math.exp(-TAU * s.dark / sr); this.lowA = 1 - Math.exp(-TAU * s.low / sr); this.highA = 1 - Math.exp(-TAU * s.high / sr);
    this.f = new Float64Array(6); this.p = 0; this.sL = 0; this.sR = 0;
  }
  clear() { for (const l of [...this.lines, ...this.pre, ...this.dif, this.lp, this.y, this.f]) l.fill(0); }
  smear(k, v) { const b = this.dif[k], o = b[(this.i - this.difLen[k]) & 1023], w = v - 0.6 * o; b[this.i & 1023] = w; return o + 0.6 * w; }
  /** Adds the room of (inL, inR) to (L, R). */
  run(inL, inR, L, R, n) {
    const { lines, lp, y, gain, len, f, s, tapL, tapR, pre } = this, pl = pre[0], pr = pre[1], e = s.early;
    for (let q = 0; q < n; q++) {
      const i = this.i;
      f[0] += this.lowA * (inL[q] - f[0]); f[1] += this.highA * (inL[q] - f[0] - f[1]); f[2] += this.highA * (f[1] - f[2]);
      f[3] += this.lowA * (inR[q] - f[3]); f[4] += this.highA * (inR[q] - f[3] - f[4]); f[5] += this.highA * (f[4] - f[5]);
      pl[i & 8191] = f[2] + TINY; pr[i & 8191] = f[5] + TINY;
      let el = 0, er = 0, g = 1;
      for (let k = 0; k < 6; k++) { el += g * pl[(i - tapL[k]) & 8191]; er += g * pr[(i - tapR[k]) & 8191]; const h = el; if (k & 1) { el += 0.35 * g * er; er += 0.35 * g * h; } g *= -0.8; }
      const a = this.smear(1, this.smear(0, pl[(i - this.wait) & 8191])), b = this.smear(3, this.smear(2, pr[(i - this.wait) & 8191]));
      this.p += 0.23 / this.sr; if (this.p >= 1) this.p -= 1;
      const sw = (this.p < 0.5 ? 4 * this.p : 4 - 4 * this.p) * s.sway;
      let sum = 0;
      for (let k = 0; k < LINES; k++) {
        const d = len[k] - (k === 1 ? sw : k === 6 ? s.sway * 2 - sw : 0), w = Math.floor(d), t = d - w, x = lines[k];
        const v = x[(i - w) & 8191] * (1 - t) + x[(i - w - 1) & 8191] * t;
        lp[k] += this.dark * (v - lp[k]); y[k] = lp[k] * gain[k]; sum += y[k];
      }
      sum *= 2 / LINES;
      for (let k = 0; k < LINES; k++) lines[k][i & 8191] = y[k] - sum + (k & 1 ? b : a) * (k & 2 ? -0.5 : 0.5);
      L[q] += el * e + (y[0] - y[2] + y[4] - y[6] + 0.4 * (y[1] - y[5])) * 0.5;
      R[q] += er * e + (y[1] - y[3] + y[5] - y[7] + 0.4 * (y[2] - y[6])) * 0.5;
      this.i = (i + 1) & 0x3fffffff;
    }
  }
}

/** Tempo echo that jumps from side to side, duller and softer with each repeat, with a little tape sway. */
export class Echo {
  constructor(sr) { this.sr = sr; this.a = new Float64Array(131072); this.b = new Float64Array(131072); this.i = 0; this.f = new Float64Array(4); this.p = 0; this.set({}); }
  /** time = seconds of the left repeat, right = the second one as a multiple */
  set({ time = 0.35, right = 1, again = 0.4, low = 350, high = 3800 }) {
    this.dl = Math.min(130000, time * this.sr); this.dr = Math.min(130000, time * right * this.sr); this.again = again;
    this.lo = 1 - Math.exp(-TAU * low / this.sr); this.hi = 1 - Math.exp(-TAU * high / this.sr);
  }
  clear() { this.a.fill(0); this.b.fill(0); this.f.fill(0); }
  read(x, d) { const k = Math.floor(d), t = d - k; return x[(this.i - k) & 131071] * (1 - t) + x[(this.i - k - 1) & 131071] * t; }
  run(inL, inR, L, R, n) {
    const f = this.f;
    for (let q = 0; q < n; q++) {
      this.p += 0.7 / this.sr; if (this.p >= 1) this.p -= 1;
      const sw = 9 * Math.sin(TAU * this.p), l = this.read(this.a, this.dl + sw + 10), r = this.read(this.b, this.dr - sw + 10);
      f[0] += this.lo * (r * this.again + 0.5 * (inL[q] + inR[q]) - f[0]); f[1] += this.hi * (r * this.again + 0.5 * (inL[q] + inR[q]) - f[0] - f[1]);
      f[2] += this.lo * (l - f[2]); f[3] += this.hi * (l - f[2] - f[3]);
      this.a[this.i] = Math.tanh(f[1]) + TINY; this.b[this.i] = Math.tanh(f[3] * 0.92) + TINY;
      L[q] += l * 0.95 + r * 0.12; R[q] += r * 0.95 + l * 0.12;
      this.i = (this.i + 1) & 131071;
    }
  }
}

// ---- The end of the line ----

/**
 * Nothing passes the ceiling. Live (`ahead` 0) it turns down in the very same sample. For files it
 * may look `ahead` ms, which is smoother, and it then also watches between the samples.
 */
export class Limiter {
  constructor(sr, ceiling = -1, ahead = 0, release = 70) {
    this.top = db(ceiling); this.n = Math.round(ahead * sr / 1000); this.back = 1 - Math.exp(-1000 / (release * sr)); this.g = 1; this.slow = 1; this.most = 1;
    this.size = 1024; this.l = new Float64Array(1024); this.r = new Float64Array(1024); this.need = new Float64Array(1024).fill(1); this.ramp = new Float64Array(1024).fill(1); this.i = 0; this.sum = this.n || 1;
    // Three points between each two samples, for the true height of a peak.
    this.mid = [0.25, 0.5, 0.75].map((t) => Float64Array.from({ length: 12 }, (_, k) => { const x = k - 5 - t; return (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * (0.5 + 0.5 * Math.cos(Math.PI * x / 6.5)); }));
  }
  get delay() { return this.n ? this.n + 7 : 0; }
  run(L, R, n) {
    if (!this.n) {
      for (let i = 0; i < n; i++) {
        const p = Math.max(Math.abs(L[i]), Math.abs(R[i])), w = p > this.top ? this.top / p : 1;
        this.g = w < this.g ? w : Math.min(w, this.g + (1 - this.g) * this.back);
        if (this.g < this.most) this.most = this.g;
        L[i] *= this.g; R[i] *= this.g;
      }
      return;
    }
    const M = 1023, N = this.n, l = this.l, r = this.r;
    for (let q = 0; q < n; q++) {
      const i = this.i; l[i & M] = L[q]; r[i & M] = R[q];
      let p = Math.max(Math.abs(l[(i - 6) & M]), Math.abs(r[(i - 6) & M]));
      if (p > this.top * 0.6) for (const h of this.mid) { let a = 0, b = 0; for (let k = 0; k < 12; k++) { a += h[k] * l[(i - 11 + k) & M]; b += h[k] * r[(i - 11 + k) & M]; } p = Math.max(p, Math.abs(a), Math.abs(b)); }
      this.need[i & M] = p > this.top ? this.top / p : 1;
      let w = 1; for (let k = 0; k <= N; k++) { const v = this.need[(i - k) & M]; if (v < w) w = v; } // the worst within reach
      this.slow = w < this.slow ? w : this.slow + (1 - this.slow) * this.back; if (this.slow > w) this.slow = w;
      this.sum += this.slow - this.ramp[(i - N) & M]; this.ramp[i & M] = this.slow;
      const g = this.sum / N; if (g < this.most) this.most = g;
      L[q] = l[(i - N - 7) & M] * g; R[q] = r[(i - N - 7) & M] * g;
      this.i = i + 1;
    }
  }
}

// ---- One channel, and the desk ----

/**
 * @typedef {Object} ChannelLook  every part may be left out
 * @property {number} [gain] dB into the channel
 * @property {number} [cut] low cut in Hz
 * @property {[string, number, number, number?][]} [pre] tone before the drive: [kind, Hz, dB, q]
 * @property {{rate: number, bits: number, top: number}} [crunch] old sampler, before everything else
 * @property {[number, number?, number?]} [drive] dB, lopsidedness, mix
 * @property {[string, number, number, number?][]} [eq] tone after it
 * @property {Object} [squeeze] see Squeeze.set
 * @property {number} [width] made width 0..1
 * @property {number} [keep] how much of its own width stays
 * @property {number} [pan] -1..1
 * @property {number} [level] dB out
 * @property {number} [room] send in dB, also `hall`, `echo`
 * @property {{by: number, db: number, ms: number}} [duck] goes down when another channel hits
 */
class Channel {
  constructor(sr, look, block) {
    const bands = (list) => (list || []).map(([kind, hz, g, q]) => { const b = new Band(sr); b.set(kind, hz, g, q); return b; });
    this.L = new Float64Array(block); this.R = new Float64Array(block);
    this.in = db(look.gain || 0); this.crunch = look.crunch ? new Crunch(sr, look.crunch) : null;
    this.pre = [...(look.cut ? bands([['cut', look.cut, 0, 0.707]]) : []), ...bands(look.pre)];
    this.drive = look.drive ? [new Drive(sr), new Drive(sr)] : null;
    if (this.drive) for (const d of this.drive) { d.set(...look.drive); d.clear(); }
    this.eq = bands(look.eq);
    this.squeeze = look.squeeze ? new Squeeze(sr) : null; if (this.squeeze) this.squeeze.set(look.squeeze);
    this.wide = look.width || look.keep !== undefined ? new Wide(sr) : null; if (this.wide) this.wide.set(look.width || 0, look.keep === undefined ? 1 : look.keep);
    const out = db(look.level || 0), p = clamp(look.pan || 0, -1, 1);
    this.gl = out * Math.min(1, 1 - p); this.gr = out * Math.min(1, 1 + p);
    this.sends = [look.room, look.hall, look.echo].map((v) => (v === undefined ? 0 : db(v)));
    this.duck = look.duck || null; this.duckEnv = 0; this.duckBack = this.duck ? Math.exp(-1000 / (this.duck.ms * sr)) : 0; this.duckIn = 1 - Math.exp(-1 / (0.0015 * sr)); this.duckG = 0;
    this.peak = 0;
  }
  run(n) {
    const { L, R } = this;
    if (this.in !== 1) for (let i = 0; i < n; i++) { L[i] *= this.in; R[i] *= this.in; }
    if (this.crunch) this.crunch.run(L, R, n);
    for (let k = 0; k < this.pre.length; k++) this.pre[k].run(L, R, n);
    if (this.drive) { const a = this.drive[0], b = this.drive[1]; for (let i = 0; i < n; i++) { L[i] = a.next(L[i]); R[i] = b.next(R[i]); } }
    for (let k = 0; k < this.eq.length; k++) this.eq[k].run(L, R, n);
    if (this.squeeze) this.squeeze.run(L, R, n);
    if (this.wide) this.wide.run(L, R, n);
  }
}

/**
 * The whole desk. Machines add their sound into channel(i).L and .R, then run() mixes one block.
 * @param {{channels: ChannelLook[], room?: object, hall?: object, echo?: object, master?: object}} look
 */
export class Desk {
  constructor(sr, look, block = 128) {
    this.sr = sr; this.block = block; const buf = () => new Float64Array(block);
    this.channels = look.channels.map((c) => new Channel(sr, c, block));
    this.sendL = [buf(), buf(), buf()]; this.sendR = [buf(), buf(), buf()]; this.L = buf(); this.R = buf();
    this.echoHall = (look.echo && look.echo.hall) || 0;
    this.used = [0, 1, 2].map((k) => this.channels.some((c) => c.sends[k] > 0)); if (this.echoHall) this.used[1] = true;
    this.room = !this.used[0] ? null : new Space(sr, { size: 0.42, time: 0.42, wait: 4, low: 180, high: 9000, dark: 6500, early: 0.55, sway: 5, ...look.room });
    this.hall = !this.used[1] ? null : new Space(sr, { size: 1.25, time: 2.1, wait: 24, low: 280, high: 7500, dark: 4800, early: 0.2, sway: 14, ...look.hall });
    this.echo = this.used[2] ? new Echo(sr) : null; if (this.echo) this.echo.set(look.echo || {});
    const m = look.master || {};
    this.cut = new Band(sr); this.cut.set('cut', m.cut || 26);
    this.glue = new Squeeze(sr); this.glue.set({ thr: -16, ratio: 2, attack: 25, release: 160, gain: 1.5, knee: 8, deaf: 90, ...m.glue });
    this.eq = (m.eq || []).map(([k, h, g, q]) => { const b = new Band(sr); b.set(k, h, g, q); return b; });
    this.drive = m.drive === 0 ? null : [new Drive(sr), new Drive(sr)]; if (this.drive) for (const d of this.drive) { d.set(m.drive || 2, 0.08, 1); d.clear(); }
    this.gain = db(m.gain || 0);
    this.limiter = new Limiter(sr, -1, 0); // live: no look ahead
  }
  channel(i) { return this.channels[i]; }
  /** Everything silent at once, rooms and echo too. */
  clear() {
    for (const c of this.channels) { c.L.fill(0); c.R.fill(0); for (const b of c.pre) b.clear(); for (const b of c.eq) b.clear(); if (c.drive) for (const d of c.drive) d.clear(); if (c.squeeze) c.squeeze.clear(); if (c.wide) c.wide.clear(); if (c.crunch) c.crunch.clear(); c.duckEnv = c.duckG = 0; }
    for (const r of [this.room, this.hall, this.echo]) if (r) r.clear();
    this.cut.clear(); this.glue.clear(); for (const b of this.eq) b.clear(); if (this.drive) for (const d of this.drive) d.clear(); this.limiter.g = 1;
  }
  /** Mixes n samples (at most one block) and empties the channels. `finish` false leaves the limiter out. */
  run(outL, outR, n, at, finish = true) {
    const { channels, sendL, sendR, L, R } = this;
    for (let i = 0; i < n; i++) { L[i] = 0; R[i] = 0; }
    for (let k = 0; k < 3; k++) if (this.used[k]) for (let i = 0; i < n; i++) { sendL[k][i] = 0; sendR[k][i] = 0; }
    for (let j = 0; j < channels.length; j++) channels[j].run(n);
    for (let j = 0; j < channels.length; j++) {
      const c = channels[j], key = c.duck ? channels[c.duck.by] : null, deep = c.duck ? c.duck.db : 0;
      for (let i = 0; i < n; i++) {
        let gl = c.gl, gr = c.gr;
        if (key) {
          const h = Math.min(1, (Math.abs(key.L[i]) + Math.abs(key.R[i])) * 1.6);
          c.duckEnv = h > c.duckEnv ? h : c.duckEnv * c.duckBack; c.duckG += (c.duckEnv - c.duckG) * c.duckIn;
          const q = 0.1151 * deep * c.duckG, g = 1 / (1 + q + 0.5 * q * q); gl *= g; gr *= g; // close to that many dB down
        }
        const l = c.L[i] * gl, r = c.R[i] * gr;
        L[i] += l; R[i] += r;
        if (c.sends[0]) { sendL[0][i] += l * c.sends[0]; sendR[0][i] += r * c.sends[0]; }
        if (c.sends[1]) { sendL[1][i] += l * c.sends[1]; sendR[1][i] += r * c.sends[1]; }
        if (c.sends[2]) { sendL[2][i] += l * c.sends[2]; sendR[2][i] += r * c.sends[2]; }
      }
    }
    if (this.used[2]) {
      if (this.echoHall) { for (let i = 0; i < n; i++) { sendL[1][i] += sendL[2][i] * this.echoHall; sendR[1][i] += sendR[2][i] * this.echoHall; } }
      this.echo.run(sendL[2], sendR[2], L, R, n);
    }
    if (this.used[0]) this.room.run(sendL[0], sendR[0], L, R, n);
    if (this.used[1]) this.hall.run(sendL[1], sendR[1], L, R, n);
    this.cut.run(L, R, n);
    this.glue.run(L, R, n);
    for (let k = 0; k < this.eq.length; k++) this.eq[k].run(L, R, n);
    if (this.drive) { const a = this.drive[0], b = this.drive[1]; for (let i = 0; i < n; i++) { L[i] = a.next(L[i]); R[i] = b.next(R[i]); } }
    if (this.gain !== 1) for (let i = 0; i < n; i++) { L[i] *= this.gain; R[i] *= this.gain; }
    if (finish) this.limiter.run(L, R, n);
    for (let i = 0; i < n; i++) { outL[at + i] += L[i]; outR[at + i] += R[i]; }
    for (let j = 0; j < channels.length; j++) { const c = channels[j]; for (let i = 0; i < n; i++) { c.L[i] = 0; c.R[i] = 0; } }
  }
}
