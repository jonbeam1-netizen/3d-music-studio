// The rest: compressor, octaves, and the broken little sampler.
import { Pedal, STEP, TAU, Tone, Twice, bend, clamp, db, flush, hz, knob } from './base.js';

/** The very first instant of a hit, before the grip closes, is rounded off instead of shooting through the roof. */
const edge = (x) => (x > 0 ? 0.8 + 0.4 * bend((x - 0.8) * 2.5) : -0.8 + 0.4 * bend((x + 0.8) * 2.5));

// ---- squeeze: soft notes come up, loud ones go down, everything holds on longer ----
export class Squeeze extends Pedal {
  static id = 'squeeze';
  static knobs = [
    knob('sustain', 'SUSTAIN', 0.5, 'Evens out loud and soft, so notes ring longer'),
    knob('snap', 'SNAP', 0.45, 'Lets the first hit of a note jump out before it grabs'),
    knob('blend', 'BLEND', 0.85, 'Mix the plain sound back in under it'),
    knob('level', 'LEVEL', 0.5, 'How loud it is when the pedal is on. The middle is as loud as without it'),
  ];
  constructor(sr, beat) { super(sr, beat); this.rest = Math.round(0.6 * sr); this.hp = 0; this.p = 1 - Math.exp(-TAU * 70 / sr); this.fast = 0; this.slow = 0; this.g = 1; this.air = new Tone(sr); this.top = 0; this.count = 0; }
  clear() { this.fast = this.slow = 0; this.g = 1; this.hp = 0; this.air.clear(); this.top = 0; this.count = 0; }
  tune(k) {
    this.thr = -20 - 24 * k.sustain; this.slope = 1 - 1 / (2.5 + 7 * k.sustain); const s = 4 / this.sr; this.up = 1 - Math.exp(-s / hz(k.snap, 0.0008, 0.035)); this.d1 = 1 - Math.exp(-s / 0.07); this.d2 = 1 - Math.exp(-s / 0.65);
    this.make = db(Math.max(0, -13.5 - this.thr) * this.slope * 0.80); this.blend = k.blend; this.out = Math.min(1, k.level * 12) * db((k.level - 0.5) * 22); this.air.set('high', 3500, 4.5 * k.sustain * k.blend, 0.6); // what a squeezed string loses at the top comes back
  }
  run(L, R, n, at) {
    const { p, thr, slope, up, d1, d2, make, blend, out } = this; let { hp, top, count, g, step = 0 } = this;
    for (let i = at, e = at + n; i < e; i++) {
      const m = 0.5 * (L[i] + R[i]), s = 0.5 * Math.abs(L[i] - R[i]); hp += p * (m - hp); const a = Math.abs(m - hp) + s; if (a > top) top = a;
      if (++count === 4) { // both sides as one, four samples at a time
        const over = 20 * Math.log10(top + 1e-9) - thr, w = over <= -5 ? 0 : over >= 5 ? over * slope : slope * (over + 5) ** 2 / 20;
        this.fast += (w > this.fast ? up : d1) * (w - this.fast); this.slow += (w > this.slow ? up * 0.12 : d2) * (w - this.slow); // the longer it is held, the slower it lets go
        const goal = Math.min(0.75 / (top + 1e-9), Math.pow(10, -Math.max(this.fast, this.slow) / 20) * make); step = (goal - g) / 4; top = 0; count = 0;
      }
      g += step; const x = L[i] * g, y = R[i] * g; L[i] = ((x > 0.8 || x < -0.8 ? edge(x) : x) * blend + L[i] * (1 - blend)) * out; R[i] = ((y > 0.8 || y < -0.8 ? edge(y) : y) * blend + R[i] * (1 - blend)) * out;
    }
    this.hp = flush(hp); this.top = top; this.count = count; this.g = g; this.step = step; this.air.run(L, R, n, at);
  }
}

// ---- octave: every tone in a chord gets its own twin, one or two octaves lower or one higher ----
// The sound is split into narrow bands; in each band the turning angle is halved or doubled.
export class Octave extends Pedal {
  static id = 'octave';
  static knobs = [
    knob('two', '2 DOWN', 0, 'A voice two octaves lower: sub'),
    knob('down', '1 DOWN', 0.55, 'A voice one octave lower'),
    knob('up', '1 UP', 0.3, 'A voice one octave higher, like an organ'),
    knob('dry', 'PLAIN', 0.8, 'How much of the sound itself stays'),
  ];
  constructor(sr, beat) {
    super(sr, beat); this.rest = Math.round(0.2 * sr); this.dn = new Twice(true); this.upper = new Twice(true); this.odd = false; this.x0 = 0; this.next = 0; const r = sr / 2, list = [];
    for (let f = 48; f < 4300; f += 2 * (0.06 * f + 12)) list.push(f); this.N = list.length; const F = (g) => Float64Array.from(list, g);
    const rad = (f) => Math.exp(-TAU * (0.06 * f + 12) / r); this.pr = F((f) => rad(f) * Math.cos(TAU * f / r)); this.pi = F((f) => rad(f) * Math.sin(TAU * f / r)); this.pg = F((f) => 1 - rad(f));
    this.ar = F(() => 0); this.ai = F(() => 0); this.br = F(() => 0); this.bi = F(() => 0); this.hr = F(() => 1); this.hi = F(() => 0); this.qr = F(() => 1); this.qi = F(() => 0);
    this.up4 = F((f) => (f > 2300 ? 0 : f > 1500 ? 0.5 : 1)); this.lowGain = F((f) => (f > 1400 ? 0.5 : 1)); this.top = new Tone(sr); this.top.set('top', 5200, 0, 0.6); this.x = new Float64Array(STEP); this.z = new Float64Array(STEP);
  }
  clear() { for (const a of [this.ar, this.ai, this.br, this.bi, this.hi, this.qi]) a.fill(0); this.hr.fill(1); this.qr.fill(1); this.dn.clear(); this.upper.clear(); this.top.clear(); this.x0 = this.next = 0; }
  tune(k) { this.even = 1 / Math.sqrt(k.dry * k.dry + 1.0 * (k.down * k.down + k.two * k.two * 0.7) + 0.8 * k.up * k.up + 0.05); }
  voices(x) {
    const { N, pr, pi, pg, ar, ai, br, bi, hr, hi, qr, qi, up4, lowGain } = this, kt = this.now.two * 1.7, kd = this.now.down * 1.7, ku = this.now.up * 1.6; let out = 0;
    for (let j = 0; j < N; j++) {
      const c = pr[j], s = pi[j], g = pg[j]; let u = c * ar[j] - s * ai[j] + g * x, v = s * ar[j] + c * ai[j]; ar[j] = u; ai[j] = v;
      const a = c * br[j] - s * bi[j] + g * u, b = s * br[j] + c * bi[j] + g * v; br[j] = a; bi[j] = b;
      const m2 = a * a + b * b; if (m2 < 1e-16) continue; const m = Math.sqrt(m2), i = 1 / m, cs = a * i;
      if (ku > 0) out += ku * up4[j] * (a * a - b * b) * i;
      if (kd > 0 || kt > 0) {
        u = Math.sqrt(0.5 * (1 + cs) + 1e-12); v = Math.sqrt(Math.max(0, 0.5 * (1 - cs))); if (b < 0) v = -v; if (u * hr[j] + v * hi[j] < 0) { u = -u; v = -v; } hr[j] = u; hi[j] = v; out += kd * lowGain[j] * m * u;
        if (kt > 0) { let p = Math.sqrt(Math.max(0, 0.5 * (1 + u))), q = Math.sqrt(Math.max(0, 0.5 * (1 - u))); if (v < 0) q = -q; if (p * qr[j] + q * qi[j] < 0) { p = -p; q = -q; } qr[j] = p; qi[j] = q; out += kt * lowGain[j] * m * p; }
      }
    }
    return out * 2;
  }
  run(L, R, n, at) {
    const { x, z, now, even } = this;
    for (let i = 0; i < n; i++) {
      const m = 0.5 * (L[at + i] + R[at + i]);
      if (this.odd) { const y = this.voices(this.dn.down(this.x0, m)); this.upper.up(y); x[i] = this.upper.a; this.next = this.upper.b; } else { this.x0 = m; x[i] = this.next; }
      this.odd = !this.odd; z[i] = 0;
    }
    this.top.run(x, z, n, 0); const d = now.dry * even;
    for (let i = 0; i < n; i++) { const v = x[i] * even; L[at + i] = L[at + i] * d + v; R[at + i] = R[at + i] * d + v; }
    for (let j = 0; j < this.N; j++) { this.ar[j] = flush(this.ar[j]); this.ai[j] = flush(this.ai[j]); this.br[j] = flush(this.br[j]); this.bi[j] = flush(this.bi[j]); }
  }
}

// ---- crusher: a cheap toy sampler with a flat battery ----
export class Crusher extends Pedal {
  static id = 'crusher';
  static knobs = [
    knob('bits', 'STEPS', 0.55, 'Left: thousands of fine steps. Right: a handful of rough ones'),
    knob('rate', 'SPEED', 0.55, 'Left: a fine toy. Right: a broken phone line'),
    knob('tone', 'TONE', 0.6, 'Takes the sting off the top'),
    knob('mix', 'MIX', 1, 'How much of the toy you hear'),
  ];
  constructor(sr, beat) { super(sr, beat); this.t = 0; this.s = new Float64Array(8); this.top = new Tone(sr); this.x = new Float64Array(STEP); this.y = new Float64Array(STEP); }
  clear() { this.s.fill(0); this.top.clear(); this.t = 0; }
  tune(k) { this.inc = Math.min(0.98, hz(1 - k.rate, 1500, 26000) / this.sr); this.levels = Math.pow(2, 10.5 - 8.7 * k.bits); this.top.set('top', hz(k.tone, 1400, 11000), 0, 0.62); this.p = Math.min(1, 1 - Math.exp(-TAU * this.inc * 0.55)); }
  /** Steps are closer together near silence, so tails crumble instead of being cut off. */
  step(v) { const a = Math.min(1.2, Math.abs(v)), q = Math.round(Math.pow(a, 0.62) * this.levels) / this.levels; return Math.sign(v) * Math.pow(q, 1 / 0.62); }
  run(L, R, n, at) {
    const { s, x, y, inc, p } = this, mix = this.now.mix; let t = this.t;
    for (let i = 0; i < n; i++) {
      s[0] += p * (L[at + i] - s[0]); s[1] += p * (R[at + i] - s[1]); let a = s[2], b = s[3], na = 0, nb = 0; // a, b: the sample before, still to be corrected
      t += inc;
      if (t >= 1) { t -= 1; const f = t / inc, u = this.step(s[0]), v = this.step(s[1]), du = u - s[4], dv = v - s[5], g = 1 - f; // the jump happened f of a sample ago; round its corner off, or it whistles
        s[4] = u; s[5] = v; a += du * 0.5 * f * f; b += dv * 0.5 * f * f; na = -du * 0.5 * g * g; nb = -dv * 0.5 * g * g; }
      s[2] = s[4] + na; s[3] = s[5] + nb; x[i] = a; y[i] = b;
    }
    this.t = t; s[0] = flush(s[0]); s[1] = flush(s[1]); this.top.run(x, y, n, 0);
    for (let i = 0; i < n; i++) { L[at + i] += (x[i] - L[at + i]) * mix; R[at + i] += (y[i] - R[at + i]) * mix; }
  }
}
