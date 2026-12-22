// The dirty ones: fuzz, warm overdrive, hard distortion, and the amplifier with its speaker box.
// All bending happens at two or four times the speed with averaged curves, so high notes growl
// instead of whistling false tones. Our own circuits in numbers; all values chosen here, by measuring.
import { Hard, Pedal, Soft, Tone, Twice, TAU, clamp, db, hz, knob, pick } from './base.js';

/** Make-up in dB along a knob, measured with tools/pedals_check.py so that on and off are equally loud. */
const along = (list, u) => { const p = clamp(u, 0, 1) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(p)); return list[i] + (list[i + 1] - list[i]) * (p - i); };
const LEVEL = (def = 0.5) => knob('level', 'LEVEL', def, 'How loud it is when the pedal is on. The middle is as loud as without it');
const levelOf = (u) => db((u - 0.5) * 22) * Math.min(1, u * 12); // the middle = as it is, all the way down = silence
const pole = (f, sr) => 1 - Math.exp(-TAU * f / sr);

// ---- fuzz: two transistors that are far too small for the job ----
export class Fuzz extends Pedal {
  static id = 'fuzz';
  static knobs = [
    knob('gain', 'FUZZ', 0.6, 'From hairy to a solid wall of buzz'),
    knob('tone', 'TONE', 0.42, 'Left: thick and dark. Right: thin and biting'),
    knob('starve', 'BATTERY', 0.15, 'An empty battery: notes sputter, crackle and choke'),
    LEVEL(),
  ];
  static even = [-16.1, -18.5, -19.3, -19.6, -19.7];
  constructor(sr, beat) {
    super(sr, beat); this.top = new Tone(sr); this.top.set('top', 6800, 0, 0.6); this.cut = new Tone(sr); this.cut.set('cut', 45);
    this.side = [0, 1].map(() => ({ up: new Twice(), up2: new Twice(true), dn2: new Twice(true), one: new Soft(), two: new Hard(), hp: 0, c: 0, env: 0, lo: 0, hi: 0 }));
    this.pc = pole(28, sr * 4); this.pe = pole(9, sr); this.lo = pole(420, sr); this.hi = pole(1300, sr);
  }
  clear() { this.top.clear(); this.cut.clear(); for (const s of this.side) { s.up.clear(); s.up2.clear(); s.dn2.clear(); s.one.clear(); s.two.clear(); s.hp = s.c = s.env = s.lo = s.hi = 0; } }
  tune(k) {
    this.g = db(16 + 36 * k.gain); this.dead = 0.11 * k.starve ** 2; this.bias = 0.25 + 1.6 * k.starve;
    this.wl = 1.5 * (1 - k.tone) ** 1.2; this.wh = 1.25 * k.tone; this.wm = 0.28;
    this.out = db(along(Fuzz.even, k.gain) + 5 * k.starve) * levelOf(k.level);
  }
  run(L, R, n, at) {
    const { g, dead, bias, wl, wh, wm, pc, pe, out } = this, pl = this.lo, ph = this.hi, off = Math.tanh(bias), eps = dead + 1e-6;
    this.cut.run(L, R, n, at);
    for (let ch = 0; ch < 2; ch++) {
      const X = ch ? R : L, s = this.side[ch], { up, up2, dn2, one, two } = s; let { c, env, lo, hi } = s;
      for (let i = at, e = at + n; i < e; i++) {
        let x = X[i]; const a = x < 0 ? -x : x; env += pe * (a - env);
        if (dead > 1e-5) x -= dead * Math.tanh(x / eps);
        const b = bias + g * env * 0.35; // a loud note pushes the transistor off its middle
        up.up(x * g); up2.up(up.a);
        let v = one.next(up2.a + b) - off; c += pc * (v - c); const p = two.next((v - c) * 2.6);
        v = one.next(up2.b + b) - off; c += pc * (v - c); const q = two.next((v - c) * 2.6), d0 = dn2.down(p, q);
        up2.up(up.b);
        v = one.next(up2.a + b) - off; c += pc * (v - c); const r = two.next((v - c) * 2.6);
        v = one.next(up2.b + b) - off; c += pc * (v - c); const t = two.next((v - c) * 2.6), y = up.down(d0, dn2.down(r, t));
        lo += pl * (y - lo); hi += ph * (y - hi);
        X[i] = (lo * wl + (y - hi) * wh + y * wm) * out;
      }
      s.c = c; s.env = env; s.lo = lo; s.hi = hi;
    }
    this.top.run(L, R, n, at);
  }
}

// ---- warm overdrive: the plain sound stays, a soft growl of its middle is laid on top ----
export class Warm extends Pedal {
  static id = 'warm';
  static knobs = [
    knob('gain', 'DRIVE', 0.5, 'From a little warmth to a singing growl'),
    knob('body', 'BODY', 0.5, 'How much of the low end stays'),
    knob('tone', 'TONE', 0.5, 'Round and mellow, or clear and forward'),
    LEVEL(),
  ];
  static even = [-7.3, -9.0, -10.4, -11.4, -12.0];
  constructor(sr, beat) {
    super(sr, beat); this.top = new Tone(sr); this.low = new Tone(sr); this.p = pole(640, sr); this.pd = pole(14, sr);
    this.side = [0, 1].map(() => ({ up: new Twice(), one: new Soft(), two: new Soft(), lp: 0, dc: 0 }));
  }
  clear() { this.top.clear(); this.low.clear(); for (const s of this.side) { s.up.clear(); s.one.clear(); s.two.clear(); s.lp = s.dc = 0; } }
  tune(k) {
    this.g = db(8 + 30 * k.gain); this.keep = 0.9 - 0.25 * k.gain; this.low.set('low', 190, -9 + 15 * k.body, 0.6); this.top.set('top', hz(k.tone, 1300, 9000), 0, 0.62);
    this.out = db(along(Warm.even, k.gain) - 2.2 * (k.body - 0.5)) * levelOf(k.level);
  }
  run(L, R, n, at) {
    const { g, p, pd, keep, out } = this, T = 0.24, gT = g / T, off = Math.tanh(0.22);
    this.low.run(L, R, n, at);
    for (let ch = 0; ch < 2; ch++) {
      const X = ch ? R : L, s = this.side[ch], { up, one, two } = s; let { lp, dc } = s;
      for (let i = at, e = at + n; i < e; i++) {
        const x = X[i]; lp += p * (x - lp); up.up(x); const l = lp;
        // the diodes sit in the feedback: clean sound plus bent middle, then a round last stage
        const a = two.next(2.1 * (keep * up.a + T * one.next((up.a - l) * gT)) + 0.22) - off, b = two.next(2.1 * (keep * up.b + T * one.next((up.b - l) * gT)) + 0.22) - off;
        const y = up.down(a, b); dc += pd * (y - dc); X[i] = (y - dc) * out;
      }
      s.lp = lp; s.dc = dc;
    }
    this.top.run(L, R, n, at);
  }
}

// ---- hard distortion: tight, sharp-edged, with a real tone section behind it ----
export class Heavy extends Pedal {
  static id = 'heavy';
  static knobs = [
    knob('gain', 'GAIN', 0.55, 'How hard it breaks up'),
    knob('low', 'LOW', 0.55, 'The weight at the bottom'),
    knob('mid', 'MID', 0.5, 'Scooped out on the left, honking on the right'),
    knob('high', 'HIGH', 0.45, 'The edge at the top'),
    LEVEL(),
  ];
  static even = [-13.1, -17.2, -18.9, -19.7, -20.0];
  constructor(sr, beat) {
    super(sr, beat); this.pre = [new Tone(sr), new Tone(sr)]; this.pre[0].set('cut', 105, 0, 0.6); this.pre[1].set('bell', 950, 7, 0.55);
    this.post = [0, 1, 2, 3].map(() => new Tone(sr)); this.post[3].set('top', 6000, 0, 0.68);
    this.side = [0, 1].map(() => ({ up: new Twice(), up2: new Twice(true), dn2: new Twice(true), one: new Soft(), two: new Hard(), c: 0 })); this.pc = pole(35, sr * 4);
  }
  clear() { for (const t of [...this.pre, ...this.post]) t.clear(); for (const s of this.side) { s.up.clear(); s.up2.clear(); s.dn2.clear(); s.one.clear(); s.two.clear(); s.c = 0; } }
  tune(k) {
    this.g = db(12 + 40 * k.gain); this.post[0].set('low', 130, -8 + 17 * k.low, 0.7); this.post[1].set('bell', 640, -13 + 24 * k.mid, 0.7); this.post[2].set('high', 2600, -11 + 19 * k.high, 0.6);
    this.out = db(along(Heavy.even, k.gain) - 4 * (k.mid - 0.5) - 3 * (k.low - 0.55)) * levelOf(k.level);
  }
  run(L, R, n, at) {
    const { g, pc, out } = this, off = Math.tanh(0.3);
    this.pre[0].run(L, R, n, at); this.pre[1].run(L, R, n, at);
    for (let ch = 0; ch < 2; ch++) {
      const X = ch ? R : L, s = this.side[ch], { up, up2, dn2, one, two } = s; let c = s.c;
      for (let i = at, e = at + n; i < e; i++) {
        up.up(X[i] * g); up2.up(up.a);
        let v = one.next(up2.a + 0.3) - off; c += pc * (v - c); const p = two.next((v - c) * 1.7);
        v = one.next(up2.b + 0.3) - off; c += pc * (v - c); const q = two.next((v - c) * 1.7), d0 = dn2.down(p, q);
        up2.up(up.b);
        v = one.next(up2.a + 0.3) - off; c += pc * (v - c); const r = two.next((v - c) * 1.7);
        v = one.next(up2.b + 0.3) - off; c += pc * (v - c);
        X[i] = up.down(d0, dn2.down(r, two.next((v - c) * 1.7))) * out;
      }
      s.c = c;
    }
    for (let j = 0; j < 4; j++) this.post[j].run(L, R, n, at);
  }
}

// ---- the amplifier: a first tube, three tone knobs, a tired power stage, a wooden box with a paper cone ----
export class Amp extends Pedal {
  static id = 'amp';
  static knobs = [
    knob('gain', 'GAIN', 0.4, 'Clean on the left, roaring on the right'),
    knob('bass', 'BASS', 0.5, 'More or less low end'),
    knob('mid', 'MIDDLE', 0.55, 'More or less of the middle, where the voice of the amp sits'),
    knob('treble', 'TREBLE', 0.5, 'More or less sparkle'),
    pick('box', 'SPEAKER', ['NONE', 'SMALL', 'BIG'], 2, 'The box it plays through: none, a small radio-like one, or a big stack'),
    LEVEL(),
  ];
  static even = [-2.6, -8.5, -12.6, -14.6, -15.6];
  constructor(sr, beat) {
    super(sr, beat); const t = () => new Tone(sr); this.pre = t(); this.pre.set('cut', 55, 0, 0.6); this.bright = t(); this.eq = [t(), t(), t()]; this.cab = [t(), t(), t(), t(), t()]; this.boxWas = -1;
    this.side = [0, 1].map(() => ({ up: new Twice(), pw: new Twice(), one: new Soft(), two: new Soft(), c: 0, sag: 0, z: new Float64Array(512), w: 0 })); this.pc = pole(16, sr * 2); this.ps = pole(6, sr);
    this.d1 = Math.round(0.00071 * sr); this.d2 = Math.round(0.00183 * sr);
  }
  clear() { for (const t of [this.pre, this.bright, ...this.eq, ...this.cab]) t.clear(); for (const s of this.side) { s.up.clear(); s.pw.clear(); s.one.clear(); s.two.clear(); s.c = s.sag = 0; s.z.fill(0); } }
  tune(k) {
    this.g = db(-1 + 34 * k.gain); this.bright.set('high', 1800, 5 - 4 * k.gain, 0.6);
    this.eq[0].set('low', 140, -9 + 18 * k.bass, 0.7); this.eq[1].set('bell', 620, -9 + 17 * k.mid, 0.65); this.eq[2].set('high', 2700, -10 + 19 * k.treble, 0.6);
    if (k.box !== this.boxWas) {
      const c = this.cab, big = k.box === 2; this.boxWas = k.box;
      if (k.box) { c[0].set('cut', big ? 72 : 150, 0, big ? 1.15 : 1.0); c[1].set('bell', big ? 420 : 700, big ? -4.5 : 5, 0.8); c[2].set('bell', big ? 2300 : 1700, big ? 4.5 : 4, big ? 0.9 : 0.8); c[3].set('top', big ? 4300 : 3900, 0, 0.85); c[4].set('top', big ? 5600 : 5000, 0, 0.6); }
      else { c[0].set('cut', 30); c[1].set('bell', 400, 0); c[2].set('bell', 2300, 0); c[3].set('top', 11000, 0, 0.6); c[4].set('top', 15000, 0, 0.6); }
      this.boxGain = [db(-1.2), db(0.6), 1][k.box]; this.wood = [0, 0.16, 0.22][k.box];
    }
    this.out = db(along(Amp.even, k.gain) - 2.5 * (k.bass - 0.5) - 3 * (k.mid - 0.55) - 1.5 * (k.treble - 0.5)) * this.boxGain * levelOf(k.level);
  }
  run(L, R, n, at) {
    const { g, pc, ps, out, wood, d1, d2 } = this, off = Math.tanh(0.35);
    this.pre.run(L, R, n, at); this.bright.run(L, R, n, at);
    for (let ch = 0; ch < 2; ch++) {
      const X = ch ? R : L, s = this.side[ch], { up, one } = s; let c = s.c;
      for (let i = at, e = at + n; i < e; i++) { up.up(X[i] * g * 1.6); let a = one.next(up.a + 0.35) - off; c += pc * (a - c); a -= c; let b = one.next(up.b + 0.35) - off; c += pc * (b - c); X[i] = up.down(a, b - c); }
      s.c = c;
    }
    this.eq[0].run(L, R, n, at); this.eq[1].run(L, R, n, at); this.eq[2].run(L, R, n, at);
    for (let ch = 0; ch < 2; ch++) {
      const X = ch ? R : L, s = this.side[ch], { pw, two, z } = s; let sag = s.sag, w = s.w;
      for (let i = at, e = at + n; i < e; i++) {
        const x = X[i] * 1.5, a = x < 0 ? -x : x; sag += ps * (a - sag); const h = 1 / (1 + 0.5 * sag); // the supply drops on loud notes and comes back slowly
        pw.up(x * h); const y = pw.down(two.next(pw.a), two.next(pw.b)) * out;
        w = (w + 1) & 511; z[w] = y; X[i] = y - wood * z[(w - d1) & 511] + 0.7 * wood * z[(w - d2) & 511]; // sound that comes back out of the box
      }
      s.sag = sag; s.w = w;
    }
    for (let j = 0; j < 5; j++) this.cab[j].run(L, R, n, at);
  }
}
