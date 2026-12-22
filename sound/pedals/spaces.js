// The ones that ring on: bucket echo, tape echo, spring reverb, big hall with shimmer.
// All of them add to the plain sound, which is never delayed, and all fade out by themselves after
// their foot switch is pressed. Loops can be turned up until they run away, but a soft stop in the loop
// keeps them at a level, and after some seconds without new sound they calm down.
import { BEATS, BEAT_WORDS, Line, Pedal, STEP, TAU, Tone, TINY, Wander, bend, clamp, dryOf, flush, hz, knob, pick, wetOf } from './base.js';

const pole = (f, sr) => 1 - Math.exp(-TAU * f / sr);
const REPEATS = 'How often it comes back. Near the top it runs away: turn it down to catch it';

/** What both echoes share: the time in beats that glides like a turning motor, and calming down. */
class Echo extends Pedal {
  constructor(sr, beat) { super(sr, beat); this.trails = true; this.longest = 2.05 * sr; this.rest = Math.round(2.2 * sr); this.d = 0; this.calm = 0; this.dry = 1; this.level = 0; }
  /** The delay moves towards the wanted length, bending the pitch of what is in it. Returns samples per sample. */
  slew(want, n) { if (!this.d) this.d = want; return clamp((want - this.d) / (0.09 * this.sr), -0.45, 0.45) || 0; }
  length() { return clamp(BEATS[this.now.beat] * 60 / this.beat.bpm * this.sr, 0.02 * this.sr, this.longest); }
  /** Without new sound a runaway loop is led home after about ten seconds. */
  again(fb, n) { if (this.heard > 1e-4 && this.k > 0) this.calm = 0; else this.calm += n / this.sr; return this.calm > 10 || this.k === 0 ? Math.min(fb, 0.9) : fb; }
}

// ---- bucket echo: the sound is handed on from bucket to bucket and gets darker at every turn ----
export class Bucket extends Echo {
  static id = 'bucket';
  static knobs = [
    pick('beat', 'EVERY', BEAT_WORDS, 4, 'The echo comes every so many beats, in time with the studio'),
    knob('again', 'REPEATS', 0.42, REPEATS),
    knob('dark', 'DARK', 0.45, 'How fast the repeats sink into the dark'),
    knob('mix', 'MIX', 0.32, 'Plain sound on the left, only echo on the right'),
  ];
  constructor(sr, beat) { super(sr, beat); this.l = [new Line(this.longest + 200), new Line(this.longest + 200)]; this.f = new Float64Array(10); this.wa = new Wander(sr, 1.1, 4711); this.ph = pole(125, sr); this.m = 0; }
  clear() { this.l[0].clear(); this.l[1].clear(); this.f.fill(0); this.calm = 0; }
  tune(k) { this.fb = 1.09 * k.again ** 0.85; this.tone = hz(1 - k.dark, 1100, 5200); this.goalDry = dryOf(k.mix); this.goalWet = wetOf(k.mix); }
  run(L, R, n, at) {
    const { l, f, ph, sr } = this, a = l[0], b = l[1], want = this.length(), by = this.slew(want, n), fb = this.again(this.fb, n);
    const p = pole(Math.min(this.tone, this.tone * Math.sqrt(0.45 * sr / this.d)), sr); // longer times need slower buckets, and those are darker
    const m1 = this.wa.next() * 0.00022 * sr, dm = (m1 - this.m) / n; let m = this.m, d = this.d, k = this.k, top = 0;
    const dd = (this.goalDry - this.dry) / n, dw = (this.goalWet - this.level) / n; let dry = this.dry, wet = this.level;
    for (let i = at, e = at + n; i < e; i++) {
      d += by; m += dm; k += this.dk; dry += dd; wet += dw; const x = L[i], y = R[i];
      let u = a.read(d + m + 60), v = b.read(d * 1.012 - m + 60); // two chips that never run quite alike
      f[0] += p * (u - f[0]); f[1] += p * (f[0] - f[1]); f[2] += p * (f[1] - f[2]); f[3] += ph * (f[2] - f[3]); u = f[2] - f[3];
      f[4] += p * (v - f[4]); f[5] += p * (f[4] - f[5]); f[6] += p * (f[5] - f[6]); f[7] += ph * (f[6] - f[7]); v = f[6] - f[7];
      a.write(0.8 * bend((x * k + fb * (0.86 * u + 0.14 * v)) * 1.25) + TINY); b.write(0.8 * bend((y * k + fb * (0.86 * v + 0.14 * u)) * 1.25) + TINY);
      u *= wet * 1.25; v *= wet * 1.25; const h = 1 + (dry - 1) * k; L[i] = x * h + u; R[i] = y * h + v; if (u > top) top = u; else if (-u > top) top = -u;
    }
    for (let j = 0; j < 8; j++) f[j] = flush(f[j]);
    this.d = d; this.m = m1; this.dry = this.goalDry; this.level = this.goalWet; this.wet = top;
  }
}

// ---- tape echo: a worn loop of tape past one, two or three heads ----
const LEAN = 0.75 * bend(0.05); // the tape is a little lopsided; this takes the standing part out again
export class Tape extends Echo {
  static id = 'tape';
  static knobs = [
    pick('beat', 'EVERY', BEAT_WORDS, 5, 'The loop is this many beats long, in time with the studio'),
    knob('again', 'REPEATS', 0.45, REPEATS),
    pick('heads', 'HEADS', ['1', '2', '3'], 0, 'More heads give more echoes between the beats, left and right'),
    knob('wobble', 'WORN', 0.35, 'Old tape: it leans, flutters and loses its highs'),
    knob('mix', 'MIX', 0.32, 'Plain sound on the left, only echo on the right'),
  ];
  constructor(sr, beat) { super(sr, beat); this.l = [new Line(this.longest * 1.02 + 900), new Line(this.longest * 1.02 + 900)]; this.f = new Float64Array(12); this.wa = new Wander(sr, 0.55, 99); this.fl = new Wander(sr, 13, 5); this.ph = pole(110, sr); this.t = 0; this.m = 0; this.h2 = 0; this.h3 = 0; }
  clear() { this.l[0].clear(); this.l[1].clear(); this.f.fill(0); this.calm = 0; }
  tune(k) { this.fb = 1.1 * k.again ** 0.85; this.p = pole(hz(1 - k.wobble, 2300, 6800), this.sr); this.worn = k.wobble ** 1.5; this.heads = k.heads; this.goalDry = dryOf(k.mix); this.goalWet = wetOf(k.mix); }
  run(L, R, n, at) {
    const { l, f, ph, p, sr, worn } = this, a = l[0], b = l[1], by = this.slew(this.length(), n), fb = this.again(this.fb, n);
    this.t += n / sr; const wow = 0.0021 * Math.sin(TAU * 0.62 * this.t) + 0.0026 * this.wa.next() + 0.00016 * Math.sin(TAU * 7.3 * this.t) + 0.00022 * this.fl.next();
    const m1 = (0.0055 + wow * (0.12 + worn)) * sr, dm = (m1 - (this.m || m1)) / n; let m = this.m || m1, d = this.d, k = this.k, top = 0;
    const dd = (this.goalDry - this.dry) / n, dw = (this.goalWet - this.level) / n; let dry = this.dry, wet = this.level;
    const s2 = ((this.heads > 0 ? 1 : 0) - this.h2) / (0.02 * sr), s3 = ((this.heads > 1 ? 1 : 0) - this.h3) / (0.02 * sr); let h2 = this.h2, h3 = this.h3;
    for (let i = at, e = at + n; i < e; i++) {
      d += by; m += dm; k += this.dk; dry += dd; wet += dw; h2 += s2; h3 += s3; const x = L[i], y = R[i];
      let u = a.read(d + m), v = b.read(d + m), q = 0, r = 0;
      if (h2 > 1e-4) q = h2 * 0.72 * 0.5 * (a.read(d * 0.5 + m) + b.read(d * 0.5 + m)); if (h3 > 1e-4) r = h3 * 0.66 * 0.5 * (a.read(d * 0.75 + m) + b.read(d * 0.75 + m));
      u += q * 1.15 + r * 0.3; v += q * 0.3 + r * 1.15;
      f[0] += p * (u - f[0]); f[1] += p * (f[0] - f[1]); f[2] += ph * (f[1] - f[2]); u = f[1] - f[2];
      f[4] += p * (v - f[4]); f[5] += p * (f[4] - f[5]); f[6] += ph * (f[5] - f[6]); v = f[5] - f[6];
      const back = fb / (1 + 0.5 * h2 + 0.45 * h3);
      a.write(0.75 * bend((x * k + back * (0.75 * u + 0.25 * v)) * 1.34 + 0.05) - LEAN + TINY); b.write(0.75 * bend((y * k + back * (0.75 * v + 0.25 * u)) * 1.34 + 0.05) - LEAN + TINY); // the tape itself, pushed a little
      u *= wet * 1.08; v *= wet * 1.08; const h = 1 + (dry - 1) * k; L[i] = x * h + u; R[i] = y * h + v; if (u > top) top = u; else if (-u > top) top = -u; if (v > top) top = v;
    }
    for (let j = 0; j < 8; j++) f[j] = flush(f[j]);
    this.d = d; this.m = m1; this.h2 = h2; this.h3 = h3; this.dry = this.goalDry; this.level = this.goalWet; this.wet = top;
  }
}

// ---- spring reverb: highs crawl along the coil slower than lows, and that is the drip ----
const COILS = 72;
export class Spring extends Pedal {
  static id = 'spring';
  static knobs = [
    knob('time', 'LENGTH', 0.5, 'Short splash or long rattle'),
    knob('drip', 'DRIP', 0.5, 'How wet and splashy the hits are'),
    knob('tone', 'TONE', 0.5, 'Dark or bright springs'),
    knob('mix', 'MIX', 0.35, 'Plain sound on the left, only springs on the right'),
  ];
  constructor(sr, beat) {
    super(sr, beat); this.trails = true; this.rest = Math.round(0.4 * sr); this.K = Math.max(2, Math.round(sr / 8200));
    this.ca = new Float64Array(COILS * this.K); this.cb = new Float64Array(COILS * this.K); this.r = 0; this.l = [new Line(0.09 * sr), new Line(0.09 * sr)]; this.wa = [new Wander(sr, 2.3, 31), new Wander(sr, 1.9, 67)];
    this.da = 0.0427 * sr; this.db = 0.0533 * sr; this.ma = this.da; this.mb = this.db; this.f = new Float64Array(8); this.top = [new Tone(sr), new Tone(sr)]; this.low = new Tone(sr); this.low.set('cut', 170, 0, 0.6);
    this.x = new Float64Array(STEP); this.y = new Float64Array(STEP); this.p1 = pole(900, sr); this.dry = 1; this.level = 0; this.p2 = pole(3600, sr); this.ph = pole(90, sr); this.bell = new Tone(sr); this.bell.set('bell', 2900, -3, 0.8);
  }
  clear() { this.ca.fill(0); this.cb.fill(0); this.l[0].clear(); this.l[1].clear(); this.f.fill(0); for (const t of [...this.top, this.low, this.bell]) t.clear(); }
  tune(k) { this.g = 0.52 + 0.34 * k.time; this.c = 0.46 + 0.22 * k.drip; this.hit = 0.5 + 2.6 * k.drip; const f = hz(k.tone, 1900, 4300); this.top[0].set('top', f, 0, 0.55); this.top[1].set('top', Math.min(4300, f * 1.15), 0, 1.1); this.goalDry = dryOf(k.mix); this.goalWet = wetOf(k.mix) * 0.8 * (1.12 - 0.3 * k.time); }
  run(L, R, n, at) {
    const { ca, cb, l, K, f, c, g, hit, p1, p2, ph, x, y } = this; let r = this.r, k = this.k, ma = this.ma, mb = this.mb;
    const da = (this.da * (1 + 0.004 * this.wa[0].next()) - ma) / n, db = (this.db * (1 + 0.004 * this.wa[1].next()) - mb) / n;
    for (let i = 0; i < n; i++) {
      k += this.dk; ma += da; mb += db; const u = L[at + i] * k, v = R[at + i] * k;
      f[0] += p1 * (u - f[0]); f[1] += p1 * (v - f[1]); // hits shake the coil more than held notes
      const inA = bend((0.75 * u + 0.25 * v) * 0.8 + (u - f[0]) * hit), inB = bend((0.75 * v + 0.25 * u) * 0.8 + (v - f[1]) * hit);
      const ea = l[0].read(ma), eb = l[1].read(mb);
      f[2] += p2 * (ea - f[2]); f[3] += p2 * (eb - f[3]); f[4] += ph * (f[2] - f[4]); f[5] += ph * (f[3] - f[5]);
      let a = inA - g * (0.93 * (f[2] - f[4]) + 0.07 * f[3]) + TINY, b = inB - g * (0.93 * (f[3] - f[5]) + 0.07 * f[2]) + TINY;
      for (let j = r; j < COILS * K; j += K) { const s = ca[j], w = a - c * s; ca[j] = w; a = c * w + s; const t = cb[j], z = b - c * t; cb[j] = z; b = c * z + t; }
      if (++r === K) r = 0;
      l[0].write(a); l[1].write(b); x[i] = ea * 0.85 + eb * 0.2; y[i] = eb * 0.85 + ea * 0.2;
    }
    this.r = r; this.ma = ma; this.mb = mb; for (let j = 0; j < 6; j++) f[j] = flush(f[j]);
    this.low.run(x, y, n, 0); this.top[0].run(x, y, n, 0); this.top[1].run(x, y, n, 0); this.bell.run(x, y, n, 0);
    const dd = (this.goalDry - this.dry) / n, dw = (this.goalWet - this.level) / n; let dry = this.dry, wet = this.level, top = 0; k = this.k;
    for (let i = 0; i < n; i++) { k += this.dk; dry += dd; wet += dw; const h = 1 + (dry - 1) * k, u = x[i] * wet * 1.25, v = y[i] * wet * 1.25; L[at + i] = L[at + i] * h + u; R[at + i] = R[at + i] * h + v; const q = Math.abs(u) + Math.abs(v); if (q > top) top = q; }
    this.dry = this.goalDry; this.level = this.goalWet; this.wet = top;
  }
}

// ---- big hall: Wavehouse's own second reverb, made smaller, with a choir an octave up in its tail ----
const LINES = [43.1, 49.7, 55.3, 61.9, 68.3, 74.9, 83.3, 91.7], SMEAR = [3.1, 6.7, 12.9, 21.3], SPREAD = [0.11, 0.97, 0.43, 0.71, 0.29, 0.83, 0.57, 0.19], MOVES = [0.13, 0.21, 0.29, 0.37, 0.43, 0.53, 0.61, 0.71];
const EIGHTH = 1 / Math.sqrt(8);
export class Hall extends Pedal {
  static id = 'hall';
  static knobs = [
    knob('time', 'TIME', 0.42, 'From a large room to a cathedral that hardly stops'),
    knob('tone', 'TONE', 0.45, 'Dark stone or bright glass'),
    knob('shimmer', 'SHIMMER', 0, 'A soft choir an octave higher grows out of the tail'),
    knob('mix', 'MIX', 0.3, 'Plain sound on the left, only hall on the right'),
  ];
  constructor(sr, beat) {
    super(sr, beat); this.trails = true; this.rest = Math.round(0.5 * sr); const ms = sr / 1000;
    this.dl = new Int32Array(32); this.df = new Float64Array(32); this.dp = new Int32Array(32); this.dbuf = [];
    for (let s = 0; s < 4; s++) for (let c = 0; c < 8; c++) { const j = s * 8 + c; this.dl[j] = Math.max(1, Math.round(SMEAR[s] * 1.15 * ms * (0.15 + 0.85 * SPREAD[(c + 3 * s) % 8]))); this.dbuf.push(new Float32Array(this.dl[j])); this.df[j] = ((c * 5 + s * 3) % 7) < 3 ? -1 : 1; }
    this.len = Float64Array.from(LINES, (v) => v * 1.12 * ms); let size = 1024; while (size < this.len[7] + 200) size *= 2; this.mask = size - 1; this.lines = LINES.map(() => new Float32Array(size)); this.w = 0;
    this.damp = new Float64Array(8); this.gain = new Float64Array(8); this.ch = new Float64Array(8); this.phase = Float64Array.from(SPREAD); this.mod = 0.42 * ms; this.ma = new Float64Array(8); this.ms = new Float64Array(8);
    this.G = Math.round(0.085 * sr); this.sh = new Float32Array(16384); this.sw = 0; this.sg = 0; this.sf = new Float64Array(4); this.sp = pole(3400, sr); this.sl = pole(380, sr);
    this.f = new Float64Array(6); this.pin = pole(7500, sr); this.plo = pole(130, sr); this.dry = 1; this.level = 0; this.pre = [new Float32Array(2048), new Float32Array(2048)]; this.pd = Math.min(2000, Math.round(0.018 * sr));
    this.win = Float64Array.from({ length: this.G + 1 }, (_, i) => Math.sin(Math.PI * i / this.G) ** 2);
  }
  clear() { for (const b of [...this.dbuf, ...this.lines, ...this.pre]) b.fill(0); this.damp.fill(0); this.sh.fill(0); this.sf.fill(0); this.f.fill(0); }
  tune(k) {
    const t = hz(k.time, 0.7, 16); for (let j = 0; j < 8; j++) this.gain[j] = Math.pow(10, -3 * this.len[j] / (t * this.sr));
    this.da = pole(hz(k.tone, 1700, 9500), this.sr); this.shim = 0.5 * k.shimmer * Math.min(1, 0.55 + 0.25 / t * 1.5); this.goalDry = dryOf(k.mix); this.goalWet = wetOf(k.mix) * (0.62 / Math.pow(t / 2.4, 0.28));
  }
  run(L, R, n, at) {
    const { dl, df, dp, dbuf, len, mask, lines, damp, gain, ch, ma, ms, da, shim, sh, sf, sp, sl, f, pin, plo, pre, pd, win, G } = this;
    for (let j = 0; j < 8; j++) { let q = this.phase[j] + MOVES[j] * n / this.sr; if (q >= 1) q -= 1; this.phase[j] = q; const m = len[j] + this.mod * (1 + Math.sin(TAU * q)); ms[j] = ma[j] ? (m - ma[j]) / n : 0; if (!ma[j]) ma[j] = m; }
    const dd = (this.goalDry - this.dry) / n, dw = (this.goalWet - this.level) / n; let dry = this.dry, wet = this.level, k = this.k, w = this.w, sw = this.sw, sg = this.sg, top = 0;
    for (let i = at, e = at + n; i < e; i++) {
      k += this.dk; dry += dd; wet += dw; const x = L[i], y = R[i];
      f[0] += plo * (x * k - f[0]); f[1] += pin * (x * k - f[0] - f[1]); f[2] += plo * (y * k - f[2]); f[3] += pin * (y * k - f[2] - f[3]);
      pre[0][w & 2047] = f[1] + TINY; pre[1][w & 2047] = f[3] + TINY; let a = pre[0][(w - pd) & 2047], b = pre[1][(w - pd) & 2047];
      if (shim > 1e-4) { // two grains read the tail at double speed, one fading in while the other fades out
        const g2 = sg + (G >> 1) >= G ? sg + (G >> 1) - G : sg + (G >> 1); let s = sh[(sw - G + sg) & 16383] * win[sg] + sh[(sw - G + g2) & 16383] * win[g2]; if (++sg >= G) sg = 0;
        sf[0] += sp * (s - sf[0]); sf[1] += sp * (sf[0] - sf[1]); sf[2] += sl * (sf[1] - sf[2]); s = bend((sf[1] - sf[2]) * 1.6) * shim; a += s; b -= s * 0.6;
      }
      ch[0] = a; ch[1] = b; ch[2] = a; ch[3] = -b; ch[4] = -a; ch[5] = b; ch[6] = -a; ch[7] = -b;
      for (let s = 0; s < 32; s += 8) {
        for (let c = 0; c < 8; c++) { const j = s + c, z = dbuf[j], p = dp[j], o = z[p]; z[p] = ch[c]; dp[j] = p + 1 >= dl[j] ? 0 : p + 1; ch[c] = o * df[j]; }
        const a0 = ch[0] + ch[1], a1 = ch[0] - ch[1], a2 = ch[2] + ch[3], a3 = ch[2] - ch[3], a4 = ch[4] + ch[5], a5 = ch[4] - ch[5], a6 = ch[6] + ch[7], a7 = ch[6] - ch[7];
        const b0 = a0 + a2, b1 = a1 + a3, b2 = a0 - a2, b3 = a1 - a3, b4 = a4 + a6, b5 = a5 + a7, b6 = a4 - a6, b7 = a5 - a7;
        ch[0] = (b0 + b4) * EIGHTH; ch[1] = (b1 + b5) * EIGHTH; ch[2] = (b2 + b6) * EIGHTH; ch[3] = (b3 + b7) * EIGHTH; ch[4] = (b0 - b4) * EIGHTH; ch[5] = (b1 - b5) * EIGHTH; ch[6] = (b2 - b6) * EIGHTH; ch[7] = (b3 - b7) * EIGHTH;
      }
      let ol = 0, or = 0, sum = 0;
      for (let j = 0; j < 8; j++) { ma[j] += ms[j]; const d = ma[j], q = d | 0, t = d - q, z = lines[j], v = z[(w - q) & mask] * (1 - t) + z[(w - q - 1) & mask] * t; damp[j] += da * (v - damp[j]); const h = damp[j]; ol += j & 1 ? -h : h; or += j & 2 ? -h : h; sum += h * gain[j]; }
      sum *= 0.25; for (let j = 0; j < 8; j++) lines[j][w & mask] = damp[j] * gain[j] - sum + ch[j];
      ol = (ol + 0.35 * (ch[0] + ch[2] + ch[4] + ch[6])) * EIGHTH; or = (or + 0.35 * (ch[1] + ch[3] + ch[5] + ch[7])) * EIGHTH;
      sh[sw & 16383] = ol + or; sw = (sw + 1) & 16383; w = (w + 1) & 0x3fffffff;
      const u = ol * wet, v = or * wet, h = 1 + (dry - 1) * k; L[i] = x * h + u; R[i] = y * h + v; if (u > top) top = u; else if (-u > top) top = -u; if (v > top) top = v;
    }
    for (let j = 0; j < 8; j++) damp[j] = flush(damp[j]); for (let j = 0; j < 4; j++) { f[j] = flush(f[j]); sf[j] = flush(sf[j]); }
    this.w = w; this.sw = sw; this.sg = sg; this.dry = this.goalDry; this.level = this.goalWet; this.wet = top;
  }
}
