// The building blocks of the live desk. Band, Squeeze, Wide, Space, Echo and Limiter are copies of the ones in
// sound/dsp/desk.js (our own work; sources in sound/SOURCES.md), the very blocks the liked clips were mixed with.
// Copied so that the game does not change when the desk for the listening clips does. New here: everything can
// be turned while it sounds, without a click, and silent rooms stop working. Nothing is allocated in run().
const TAU = 2 * Math.PI, TINY = 1e-20;
export const db = (x) => Math.pow(10, x / 20);
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** One band of tone control for two sides. Kinds: cut (low cut), top (high cut), low, high (shelves), bell. */
export class Band {
  constructor(sr) { this.sr = sr; this.on = false; this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; this.s = new Float64Array(8); }
  clear() { this.s.fill(0); }
  set(kind, hz, gain = 0, q = 0.707) {
    if (gain === 0 && kind !== 'cut' && kind !== 'top') { this.on = false; return; }
    this.on = true;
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
  /** Remembers what went in and out, not products of the settings: so turning it never jumps. */
  run(L, R, n) {
    const s = this.s; if (!this.on) { s[0] = s[2] = L[n - 1]; s[4] = s[6] = R[n - 1]; if (n > 1) { s[1] = s[3] = L[n - 2]; s[5] = s[7] = R[n - 2]; } return; } // flat: only remembers
    const b0 = this.b0, b1 = this.b1, b2 = this.b2, a1 = this.a1, a2 = this.a2; let p = s[0], q = s[1], u = s[2], v = s[3];
    for (let i = 0; i < n; i++) { const x = L[i], y = b0 * x + b1 * p + b2 * q - a1 * u - a2 * v + TINY; q = p; p = x; v = u; u = y; L[i] = y; }
    s[0] = p; s[1] = q; s[2] = u; s[3] = v; p = s[4]; q = s[5]; u = s[6]; v = s[7];
    for (let i = 0; i < n; i++) { const x = R[i], y = b0 * x + b1 * p + b2 * q - a1 * u - a2 * v + TINY; q = p; p = x; v = u; u = y; R[i] = y; }
    s[4] = p; s[5] = q; s[6] = u; s[7] = v;
  }
}

/** A compressor that hears both sides as one. One knob: 0 = off, 1 = flat as a board. */
export class Squeeze {
  constructor(sr) { this.sr = sr; this.env = 0; this.g = 1; this.hp = 0; this.up = 1 - Math.exp(-4000 / (12 * sr)); this.down = 1 - Math.exp(-4000 / (110 * sr)); this.hpA = 1 - Math.exp(-TAU * 60 / sr); this.set(0); this.m = 0; this.mk = 1; }
  set(k) { this.k = k; this.thr = -16 - 8 * k; this.slope = 1 - 1 / (1 + 4 * k); this.mix = Math.min(1, 1.5 * k); this.make = db(5.5 * k); }
  clear() { this.env = 0; this.hp = 0; this.m = this.mix; this.mk = this.make; this.g = 1; }
  run(L, R, n) {
    if (this.k === 0 && this.m < 1e-4) { this.g = 1; return; }
    for (let i = 0; i < n; i += 4) {
      const m = Math.min(4, n - i); let top = 0;
      for (let j = i; j < i + m; j++) { const v = 0.5 * (L[j] + R[j]), s = 0.5 * Math.abs(L[j] - R[j]); this.hp += this.hpA * (v - this.hp); const h = Math.abs(v - this.hp) + s; if (h > top) top = h; }
      const over = 20 * Math.log10(top + 1e-9) - this.thr, want = over <= -3 ? 0 : over >= 3 ? over * this.slope : this.slope * (over + 3) ** 2 / 12;
      this.env += (want > this.env ? this.up : this.down) * (want - this.env);
      const goal = (this.m += (this.mix - this.m) * 0.004) * Math.pow(10, -this.env / 20) * (this.mk += (this.make - this.mk) * 0.004) + 1 - this.m, step = (goal - this.g) / m;
      for (let j = i; j < i + m; j++) { this.g += step; L[j] *= this.g; R[j] *= this.g; }
    }
  }
}

/** Makes one sound wide: a smeared copy is added on the left and taken off on the right, so on one speaker it cancels itself. */
export class Wide {
  constructor(sr) {
    this.sr = sr; this.buf = new Float64Array(4096); this.i = 0; this.p = 0; this.amount = 0; this.goal = 0; this.hp = 0; this.hpA = 1 - Math.exp(-TAU * 260 / sr);
    this.a = Math.round(0.0047 * sr); this.b = Math.round(0.0113 * sr); this.x1 = new Float64Array(512); this.j = 0; this.d1 = Math.round(0.0031 * sr); this.sideHp = 0; this.sideA = 1 - Math.exp(-TAU * 130 / sr); this.keep = this.keepTo = 1;
  }
  /** amount of smear added; keep: how much of the sound's own left and right stays, 0 = all of it to the middle */
  set(amount, atOnce, keep = 1) { this.goal = amount; this.keepTo = keep; if (atOnce) { this.amount = amount; this.keep = keep; } }
  clear() { this.buf.fill(0); this.x1.fill(0); this.hp = 0; this.sideHp = 0; }
  run(L, R, n) {
    const b = this.buf, z = this.x1, way = 0.31 / this.sr, step = (this.goal - this.amount) / n, less = (this.keepTo - this.keep) / n;
    for (let i = 0; i < n; i++) {
      const m = 0.5 * (L[i] + R[i]); let s = 0.5 * (L[i] - R[i]);
      this.sideHp += this.sideA * (s - this.sideHp); s -= this.sideHp; this.keep += less; s *= this.keep; // the lowest lows stay in the middle
      this.hp += this.hpA * (m - this.hp); this.amount += step;
      b[this.i] = m - this.hp;
      this.p += way; if (this.p >= 1) this.p -= 1; // a very slow sway, so it never rings like a pipe
      const tri = this.p < 0.5 ? 4 * this.p - 1 : 3 - 4 * this.p, d = this.a + tri * 40 + 41, k = d | 0, f = d - k;
      const v = b[(this.i - k) & 4095] * (1 - f) + b[(this.i - k - 1) & 4095] * f - 0.7 * b[(this.i - this.b) & 4095];
      const old = z[(this.j - this.d1) & 511], w = v - 0.55 * old + TINY; z[this.j] = w;
      s += (old + 0.55 * w) * this.amount;
      this.i = (this.i + 1) & 4095; this.j = (this.j + 1) & 511;
      L[i] = m + s; R[i] = m - s;
    }
    this.amount = this.goal; this.keep = this.keepTo;
  }
}

const LINES = 8, QUIET = 3e-6; // -110 dB
/** A room: early bounces, then eight delays that feed each other. Adds its sound to (L, R). */
export class Space {
  /** size 1 = lines of 23 to 60 ms; time = seconds to fall 60 dB; wait = ms before it; low, high = what it lets in, Hz; dark = Hz where the tail dulls */
  constructor(sr, s) {
    this.sr = sr; this.s = s; const t = (hz) => 1 - Math.exp(-TAU * hz / sr);
    this.len = new Int32Array([1123, 1361, 1597, 1831, 2087, 2341, 2593, 2879].map((v) => Math.round(v * s.size * sr / 48000)));
    this.gain = new Float64Array(LINES); this.want = new Float64Array(LINES); this.time(s.time); this.gain.set(this.want);
    this.lines = Array.from({ length: LINES }, () => new Float64Array(8192)); this.lp = new Float64Array(LINES); this.y = new Float64Array(LINES);
    this.pl = new Float64Array(8192); this.pr = new Float64Array(8192); this.i = 0; this.wait = Math.round(s.wait * sr / 1000);
    const r = [0.0021, 0.0053, 0.0089, 0.0127, 0.0181, 0.0233], k = 0.6 + s.size * 0.6;
    this.tapL = Int32Array.from(r, (v) => Math.round(v * sr * k)); this.tapR = Int32Array.from(r, (v, i) => Math.round((v + 0.0011 + 0.0006 * i) * sr * k));
    this.dif = Array.from({ length: 4 }, () => new Float64Array(1024)); this.difLen = [229, 347, 263, 389];
    this.dark = t(s.dark); this.lowA = t(s.low); this.highA = t(s.high); this.f = new Float64Array(6); this.p = 0; this.still = 1e9; this.awake = false; this.few = false;
  }
  /** How long it rings. Glides, so it can be turned while it sounds. */
  time(seconds) { this.long = seconds; for (let k = 0; k < LINES; k++) this.want[k] = Math.pow(10, -3 * this.len[k] / (seconds * this.sr)); }
  clear() { for (const b of this.lines) b.fill(0); for (const b of this.dif) b.fill(0); this.pl.fill(0); this.pr.fill(0); this.lp.fill(0); this.y.fill(0); this.f.fill(0); this.still = 1e9; this.awake = false; }
  smear(k, v) { const b = this.dif[k], o = b[(this.i - this.difLen[k]) & 1023], w = v - 0.6 * o; b[this.i & 1023] = w; return o + 0.6 * w; }
  /** `fed` = there is sound in inL, inR. @returns {boolean} false when it was silent and did nothing */
  run(inL, inR, L, R, n, fed) {
    if (fed) this.still = 0; else if (this.still > 0.3 * this.sr) { this.awake = false; return false; }
    this.awake = true;
    const { lines, lp, y, gain, want, len, f, s, tapL, tapR, pl, pr, lowA, highA, dark } = this, e = s.early, way = 0.23 / this.sr; let top = 0, p = this.p;
    for (let k = 0; k < LINES; k++) gain[k] += (want[k] - gain[k]) * 0.08;
    for (let q = 0; q < n; q++) {
      const i = this.i;
      f[0] += lowA * (inL[q] - f[0]); f[1] += highA * (inL[q] - f[0] - f[1]); f[2] += highA * (f[1] - f[2]);
      f[3] += lowA * (inR[q] - f[3]); f[4] += highA * (inR[q] - f[3] - f[4]); f[5] += highA * (f[4] - f[5]);
      pl[i & 8191] = f[2] + TINY; pr[i & 8191] = f[5] + TINY;
      let el = 0, er = 0, g = 1;
      for (let k = 0; k < 6; k++) { el += g * pl[(i - tapL[k]) & 8191]; er += g * pr[(i - tapR[k]) & 8191]; const h = el; if (k & 1) { el += 0.35 * g * er; er += 0.35 * g * h; } g *= -0.8; }
      const a = this.smear(1, this.smear(0, pl[(i - this.wait) & 8191])), b = this.smear(3, this.smear(2, pr[(i - this.wait) & 8191]));
      p += way; if (p >= 1) p -= 1;
      const sw = (p < 0.5 ? 4 * p : 4 - 4 * p) * s.sway; let sum = 0;
      for (let k = 0; k < LINES; k++) {
        const x = lines[k]; let v;
        if (k === 1 || k === 6) { const d = len[k] - (k === 1 ? sw : s.sway * 2 - sw), w = d | 0, t = d - w; v = x[(i - w) & 8191] * (1 - t) + x[(i - w - 1) & 8191] * t; } else v = x[(i - len[k]) & 8191];
        lp[k] += dark * (v - lp[k]); y[k] = lp[k] * gain[k]; sum += y[k];
      }
      sum *= 2 / LINES;
      for (let k = 0; k < LINES; k++) lines[k][i & 8191] = y[k] - sum + (k & 1 ? b : a) * (k & 2 ? -0.5 : 0.5);
      const l = el * e + (y[0] - y[2] + y[4] - y[6] + 0.4 * (y[1] - y[5])) * 0.5, r = er * e + (y[1] - y[3] + y[5] - y[7] + 0.4 * (y[2] - y[6])) * 0.5;
      L[q] += l; R[q] += r; if (l > top) top = l; else if (-l > top) top = -l;
      this.i = (i + 1) & 0x3fffffff;
    }
    this.p = p; if (top > QUIET) this.still = 0; else this.still += n;
    return true;
  }
}

/** Tempo echo that jumps from side to side, duller and softer with each repeat, with a little tape sway. */
export class Echo {
  constructor(sr) { this.sr = sr; this.a = new Float64Array(131072); this.b = new Float64Array(131072); this.i = 0; this.f = new Float64Array(4); this.p = 0; this.d = this.want = 0.35 * sr; this.again = this.more = 0.35; this.lo = 1 - Math.exp(-TAU * 350 / sr); this.hi = 1 - Math.exp(-TAU * 3800 / sr); this.still = 1e9; this.awake = false; }
  /** seconds between repeats, how much comes again. The time glides like a tape machine changing speed. */
  set(time, again) { this.want = clamp(time, 0.02, 2.6) * this.sr; this.more = clamp(again, 0, 0.85); if (!this.awake) { this.d = this.want; this.again = this.more; } }
  clear() { this.a.fill(0); this.b.fill(0); this.f.fill(0); this.still = 1e9; this.awake = false; }
  read(x, d) { const k = d | 0, t = d - k; return x[(this.i - k) & 131071] * (1 - t) + x[(this.i - k - 1) & 131071] * t; }
  run(inL, inR, L, R, n, fed) {
    if (fed) this.still = 0; else if (this.still > 2.2 * this.d + 0.1 * this.sr) { this.awake = false; this.d = this.want; return false; }
    this.awake = true;
    const f = this.f, { a, b, lo, hi } = this, way = 0.7 / this.sr, glide = 3 / this.sr; let top = 0;
    this.again += (this.more - this.again) * 0.1;
    for (let q = 0; q < n; q++) {
      this.p += way; if (this.p >= 1) this.p -= 1; this.d += (this.want - this.d) * glide;
      const sw = 9 * Math.sin(TAU * this.p), l = this.read(a, this.d + sw + 10), r = this.read(b, this.d - sw + 10), x = r * this.again + 0.5 * (inL[q] + inR[q]);
      f[0] += lo * (x - f[0]); f[1] += hi * (x - f[0] - f[1]); f[2] += lo * (l - f[2]); f[3] += hi * (l - f[2] - f[3]);
      a[this.i] = Math.tanh(f[1]) + TINY; b[this.i] = Math.tanh(f[3] * 0.92) + TINY;
      L[q] += l * 0.95 + r * 0.12; R[q] += r * 0.95 + l * 0.12; if (l > top) top = l; else if (-l > top) top = -l;
      this.i = (this.i + 1) & 131071;
    }
    if (top > QUIET) this.still = 0; else this.still += n;
    return true;
  }
}

/**
 * Nothing passes the ceiling, and no delay: it turns down in the very same sample, and rounds the top of a hit
 * instead of pulling the whole beat down with it: half of the work is a soft bend, half is a gain that recovers.
 */
export class Limiter {
  constructor(sr, ceiling = -1) { this.top = db(ceiling); this.back = 1 - Math.exp(-1000 / (90 * sr)); this.g = 1; this.on = 1; }
  run(L, R, n) {
    const top = this.on ? this.top : 0.999, knee = top * 0.8, room = top - knee, back = this.back; let g = this.g, least = 1;
    for (let i = 0; i < n; i++) {
      let a = L[i], b = R[i];
      if (this.on) { const p = Math.max(Math.abs(a), Math.abs(b)), w = p * g > top * 1.12 ? top * 1.12 / p : 1; g = w < g ? w : g + (1 - g) * back; if (g * p > top * 1.12) g = top * 1.12 / p; a *= g; b *= g; } else g += (1 - g) * back;
      if (a > knee) a = knee + room * Math.tanh((a - knee) / room); else if (a < -knee) a = -knee - room * Math.tanh((-a - knee) / room);
      if (b > knee) b = knee + room * Math.tanh((b - knee) / room); else if (b < -knee) b = -knee - room * Math.tanh((-b - knee) / room);
      if (g < least) least = g; L[i] = a; R[i] = b;
    }
    this.g = g; return least;
  }
}

/** How loud something is to the ear (the curve of ITU-R BS.1770), as power over the last 0.4 s. */
export class Ear {
  constructor(sr) {
    let K = Math.tan(Math.PI * 1681.974450955533 / sr), Q = 0.7071752369554196; const vh = Math.pow(10, 3.999843853973347 / 20), vb = Math.pow(vh, 0.4996667741545416); let a = 1 + K / Q + K * K;
    this.c = [(vh + vb * K / Q + K * K) / a, 2 * (K * K - vh) / a, (vh - vb * K / Q + K * K) / a, 2 * (K * K - 1) / a, (1 - K / Q + K * K) / a];
    K = Math.tan(Math.PI * 38.13547087602444 / sr); Q = 0.5003270373238773; a = 1 + K / Q + K * K; this.c.push(2 * (K * K - 1) / a, (1 - K / Q + K * K) / a);
    this.c = Float64Array.from(this.c); this.s = new Float64Array(8); this.sr = sr; this.power = 0;
  }
  clear() { this.s.fill(0); this.power = 0; }
  hear(L, R, n) {
    const c = this.c, s = this.s, b0 = c[0], b1 = c[1], b2 = c[2], a1 = c[3], a2 = c[4], h1 = c[5], h2 = c[6]; let sum = 0;
    for (let k = 0; k < 2; k++) {
      const x = k ? R : L, o = k * 4; let p = s[o], q = s[o + 1], u = s[o + 2], v = s[o + 3];
      for (let i = 0; i < n; i++) { const a = x[i], y = b0 * a + p; p = b1 * a - a1 * y + q; q = b2 * a - a2 * y; const z = y + u; u = -2 * y - h1 * z + v; v = y - h2 * z; sum += z * z; }
      s[o] = p + TINY; s[o + 1] = q; s[o + 2] = u + TINY; s[o + 3] = v;
    }
    this.power += (sum / n - this.power) * Math.min(1, n / (0.4 * this.sr)); return this.power;
  }
}
export const lufs = (power) => -0.691 + 10 * Math.log10(power + 1e-12);
