// The moving ones: wah, phaser, flanger, chorus, tremolo, rotary speaker, ring modulator.
import { BEATS, BEAT_WORDS, Line, Pedal, STEP, TAU, Tone, Wander, clamp, db, flush, hz, knob, pick } from './base.js';

const frac = (v) => v - Math.floor(v);
const BARS = Object.freeze([32, 16, 8, 4, 2, 1]);
const BAR_WORDS = Object.freeze(['8 BARS', '4 BARS', '2 BARS', '1 BAR', '2 BEATS', '1 BEAT']);

// ---- wah: a peak that the foot, the notes or the beat move up and down ----
export class Wah extends Pedal {
  static id = 'wah';
  static knobs = [
    knob('foot', 'PEDAL', 0.35, 'Rock it: back is dark, forward is bright'),
    pick('by', 'MOVED BY', ['FOOT', 'NOTES', 'BEAT'], 0, 'Who moves it: your foot, how hard the notes are, or the beat'),
    pick('beat', 'EVERY', BEAT_WORDS, 5, 'With BEAT: one sweep every so many beats'),
    knob('sweep', 'SWEEP', 0.7, 'How far the notes or the beat move it'),
    knob('bite', 'BITE', 0.45, 'Soft vowel or sharp quack'),
  ];
  constructor(sr, beat) { super(sr, beat); this.s = new Float64Array(4); this.lp = new Float64Array(2); this.pos = 0; this.env = 0; this.pl = 1 - Math.exp(-TAU * 170 / sr); this.up = 1 - Math.exp(-1 / (0.006 * sr)); this.dn = 1 - Math.exp(-1 / (0.16 * sr)); this.w = 1 - Math.exp(-1 / (0.007 * sr)); }
  clear() { this.s.fill(0); this.lp.fill(0); this.env = 0; }
  tune(k, snap) { this.foot = k.foot; this.by = k.by; this.len = BEATS[k.beat]; this.sweep = k.sweep; this.q = 1.5 + 3.6 * k.bite; this.out = 1.12 + 0.3 * k.bite; if (snap) this.pos = k.foot; }
  run(L, R, n, at) {
    const { s, lp, foot, by, len, sweep, pl, up, dn, w, sr, beat } = this; let { pos, env } = this, a1 = s[0], a2 = s[1], b1 = s[2], b2 = s[3];
    const damp0 = 1 / this.q, out0 = this.out; let t = beat.beats;
    for (let i = at, e = at + n; i < e; i++) {
      const x = L[i], y = R[i], v = 1.6 * Math.max(Math.abs(x), Math.abs(y)); env += (v > env ? up : dn) * (v - env);
      let goal = foot;
      if (by === 1) goal = foot * 0.6 + sweep * Math.min(1, env * 2.2);
      else if (by === 2) { goal = foot * 0.6 + sweep * (0.5 - 0.5 * Math.cos(TAU * t / len)); t += beat.per; }
      pos += w * (Math.min(1, goal) - pos);
      if (((i - at) & 7) === 0) { this.f = Math.tan(Math.PI * 330 * Math.pow(5.7, pos) / sr); this.m = damp0 * (1 + 0.5 * pos); this.d = 1 / (1 + this.f * (this.f + this.m)); this.g = out0 * (0.62 + 0.75 * pos); }
      const f = this.f, d = this.d, damp = this.m, out = this.g;
      let h = (x - (damp + f) * a1 - a2) * d, b = f * h + a1; a1 = f * h + b; let l = f * b + a2; a2 = f * b + l;
      lp[0] += pl * (x - lp[0]); L[i] = b * out + lp[0] * 0.55 + x * 0.10;
      h = (y - (damp + f) * b1 - b2) * d; b = f * h + b1; b1 = f * h + b; l = f * b + b2; b2 = f * b + l;
      lp[1] += pl * (y - lp[1]); R[i] = b * out + lp[1] * 0.55 + y * 0.10;
    }
    s[0] = flush(a1); s[1] = flush(a2); s[2] = flush(b1); s[3] = flush(b2); lp[0] = flush(lp[0]); lp[1] = flush(lp[1]); this.pos = pos; this.env = flush(env);
  }
}

// ---- phaser: notches that swim through the sound ----
export class Phaser extends Pedal {
  static id = 'phaser';
  static knobs = [
    knob('speed', 'SPEED', 0.32, 'From one swirl every twenty seconds to a fast warble'),
    knob('depth', 'DEPTH', 0.75, 'How far it swims up and down'),
    knob('ring', 'VOICE', 0.4, 'Makes the swirl sing'),
    pick('steps', 'NOTCHES', ['2', '3', '4', '5'], 1, 'How many notches move through the sound: more is richer'),
  ];
  constructor(sr, beat) { super(sr, beat); this.z = new Float64Array(20); this.back = new Float64Array(2); this.ph = 0; this.c = new Float64Array(2); this.last = new Float64Array(2); }
  clear() { this.z.fill(0); this.back.fill(0); }
  tune(k) { this.inc = hz(k.speed, 0.05, 6) / this.sr; this.depth = k.depth; this.fb = 0.72 * k.ring; this.n = 4 + 2 * k.steps; this.out = 1 / (0.86 + 0.42 * k.ring * k.ring); }
  coef(p) { const tri = 0.5 - 0.5 * Math.cos(TAU * p), f = 170 * Math.pow(13, 0.42 * (1 - this.depth) + this.depth * tri), t = Math.tan(Math.PI * f / this.sr); return (t - 1) / (t + 1); }
  run(L, R, n, at) {
    const { z, back, fb, out } = this, S = this.n; this.ph = frac(this.ph + this.inc * n);
    for (let ch = 0; ch < 2; ch++) {
      const X = ch ? R : L, o = ch * 10, c1 = this.coef(this.ph + ch * 0.22); let c = this.last[ch] || c1, bk = back[ch]; const dc = (c1 - c) / n; this.last[ch] = c1;
      for (let i = at, e = at + n; i < e; i++) {
        c += dc; const x = X[i]; let v = x - fb * bk; v = v / (1 + 0.12 * v * v); // the loop itself is a little soft
        for (let s = o; s < o + S; s++) { const y = c * v + z[s]; z[s] = v - c * y; v = y; }
        bk = v; X[i] = (x + v) * 0.74 * out;
      }
      back[ch] = flush(bk);
    }
    for (let s = 0; s < 20; s++) z[s] = flush(z[s]);
  }
}

// ---- flanger: a copy a hair later, sweeping in time with the song ----
export class Flanger extends Pedal {
  static id = 'flanger';
  static knobs = [
    pick('bars', 'SWEEP', BAR_WORDS, 1, 'One whoosh up and down lasts this long, in time with the song'),
    knob('depth', 'DEPTH', 0.7, 'How far the whoosh travels'),
    knob('jet', 'JET', 0.62, 'Middle: soft. Right: a jet plane. Left: a hollow pipe'),
    knob('mix', 'MIX', 0.5, 'How much of the copy you hear'),
  ];
  constructor(sr, beat) { super(sr, beat); this.rest = Math.round(0.15 * sr); this.l = [new Line(0.014 * sr), new Line(0.014 * sr)]; this.lp = new Float64Array(2); this.hp = new Float64Array(2); this.last = new Float64Array(2); this.p = 1 - Math.exp(-TAU * 7000 / sr); this.ph = 1 - Math.exp(-TAU * 90 / sr); }
  clear() { this.l[0].clear(); this.l[1].clear(); this.lp.fill(0); this.hp.fill(0); }
  tune(k) { this.len = BARS[k.bars]; this.depth = k.depth; this.fb = clamp((k.jet - 0.5) * 2, -1, 1) * 0.84; this.g = 1 / Math.sqrt(1 + this.fb * this.fb * 0.9) * 0.95; this.out = 1 / (1 + 0.38 * k.mix); }
  run(L, R, n, at) {
    const { fb, p, ph, g, out } = this, mix = this.now.mix, ms = this.sr / 1000, t = (this.beat.beats + this.beat.per * n) / this.len;
    for (let ch = 0; ch < 2; ch++) {
      const X = ch ? R : L, line = this.l[ch], u = 0.5 - 0.5 * Math.cos(TAU * (t + ch * 0.07)), d1 = 0.35 * Math.pow(18, 0.35 * (1 - this.depth) + this.depth * u) * ms;
      let d = this.last[ch] || d1, lp = this.lp[ch], hp = this.hp[ch]; const step = Math.max(-0.02, Math.min(0.02, (d1 - d) / n)); this.last[ch] = d + step * n; // never faster than a soft swoop
      for (let i = at, e = at + n; i < e; i++) {
        d += step; const x = X[i]; lp += p * (line.read(d) - lp); hp += ph * (lp - hp); const v = lp - hp;
        const w = x + fb * v; line.write(w / (1 + 0.08 * w * w)); X[i] = (x + v * g * mix * 1.5) * out;
      }
      this.lp[ch] = flush(lp); this.hp[ch] = flush(hp);
    }
  }
}

// ---- chorus: three slow copies on each side, none of them quite in tune ----
export class Chorus extends Pedal {
  static id = 'chorus';
  static knobs = [
    knob('speed', 'SPEED', 0.35, 'How fast it sways'),
    knob('depth', 'DEPTH', 0.45, 'From a soft shimmer to seasick'),
    knob('width', 'WIDTH', 0.8, 'One point, or spread out from left to right'),
    knob('mix', 'MIX', 0.5, 'How much of the copies you hear'),
  ];
  constructor(sr, beat) { super(sr, beat); this.rest = Math.round(0.12 * sr); this.l = [new Line(0.045 * sr), new Line(0.045 * sr)]; this.ph = 0; this.d = new Float64Array(6); this.lp = new Float64Array(2); this.p = 1 - Math.exp(-TAU * 8200 / sr); }
  clear() { this.l[0].clear(); this.l[1].clear(); this.lp.fill(0); this.d.fill(0); }
  tune(k) { this.inc = hz(k.speed, 0.08, 5) / this.sr; this.depth = 4.6 * k.depth ** 1.4 / (1 + 1.6 * k.speed); this.width = k.width; this.out = 1 / (1 + 0.22 * k.mix); }
  run(L, R, n, at) {
    const { l, d, p, out, width } = this, ms = this.sr / 1000, mix = this.now.mix * 1.25; this.ph = frac(this.ph + this.inc * n);
    const goal = (j) => (7.3 + 3.1 * (j % 3) + (j > 2 ? 0.9 : 0) + this.depth * (1 + Math.sin(TAU * (this.ph * (1 + 0.13 * (j % 3)) + j * 0.31)))) * ms;
    if (d[0] === 0) for (let j = 0; j < 6; j++) d[j] = goal(j);
    const s0 = (goal(0) - d[0]) / n, s1 = (goal(1) - d[1]) / n, s2 = (goal(2) - d[2]) / n, s3 = (goal(3) - d[3]) / n, s4 = (goal(4) - d[4]) / n, s5 = (goal(5) - d[5]) / n;
    let a = this.lp[0], b = this.lp[1], d0 = d[0], d1 = d[1], d2 = d[2], d3 = d[3], d4 = d[4], d5 = d[5];
    for (let i = at, e = at + n; i < e; i++) {
      const x = L[i], y = R[i]; l[0].write(x); l[1].write(y); d0 += s0; d1 += s1; d2 += s2; d3 += s3; d4 += s4; d5 += s5;
      const u = 0.52 * (l[0].read(d0) + l[0].read(d1) - l[0].read(d2)), v = 0.52 * (l[1].read(d3) - l[1].read(d4) + l[1].read(d5));
      a += p * (u - a); b += p * (v - b); const m = 0.5 * (a + b), s = 0.5 * (a - b) * width * 1.3;
      L[i] = (x + (m + s) * mix) * out; R[i] = (y + (m - s) * mix) * out;
    }
    d[0] = d0; d[1] = d1; d[2] = d2; d[3] = d3; d[4] = d4; d[5] = d5; this.lp[0] = flush(a); this.lp[1] = flush(b);
  }
}

// ---- tremolo: the loudness pulses with the beat ----
export class Tremolo extends Pedal {
  static id = 'tremolo';
  static knobs = [
    pick('beat', 'EVERY', BEAT_WORDS, 2, 'One pulse every so many beats, locked to the studio beat'),
    knob('depth', 'DEPTH', 0.7, 'How far the sound goes down between the pulses'),
    knob('shape', 'SHAPE', 0.2, 'Left: soft waves. Right: chopped on and off'),
    knob('sides', 'SIDES', 0, 'Up: the pulse jumps between left and right'),
  ];
  constructor(sr, beat) { super(sr, beat); this.g = new Float64Array([1, 1]); this.s = 1 - Math.exp(-1 / (0.0016 * sr)); }
  tune(k) { this.len = BEATS[k.beat]; this.depth = k.depth; this.edge = 0.6 + 14 * k.shape ** 2; this.top = Math.tanh(this.edge); this.off = 0.5 * k.sides; this.out = 1 + 0.72 * k.depth; }
  wave(p) { return 0.5 + 0.5 * Math.tanh(this.edge * Math.cos(TAU * p)) / this.top; }
  run(L, R, n, at) {
    const { g, s, depth, out, len, off, beat } = this; let t = beat.beats, a = g[0], b = g[1], ga = 1, gb = 1;
    for (let i = at, e = at + n, j = 0; i < e; i++, j++) {
      if ((j & 3) === 0) { ga = 1 - depth * (1 - this.wave(t / len)); gb = off ? 1 - depth * (1 - this.wave(t / len + off)) : ga; }
      t += beat.per; a += s * (ga - a); b += s * (gb - b); L[i] *= a * out; R[i] *= b * out;
    }
    g[0] = a; g[1] = b;
  }
}

// ---- rotary speaker: a horn and a drum that turn in a wooden cabinet, each with its own weight ----
const LEAN = Math.tanh(0.12);
export class Rotary extends Pedal {
  static id = 'rotary';
  static knobs = [
    pick('speed', 'SPEED', ['STOP', 'SLOW', 'FAST'], 1, 'The horn speeds up and slows down like something heavy'),
    knob('growl', 'GROWL', 0.3, 'Pushes the little tube amplifier inside'),
    knob('width', 'WIDTH', 0.75, 'Microphones close together or on both sides'),
    knob('mix', 'MIX', 1, 'All cabinet, or some of the plain sound with it'),
  ];
  constructor(sr, beat) {
    super(sr, beat); this.rest = Math.round(0.15 * sr); this.low = [new Tone(sr), new Tone(sr)]; this.low[0].set('top', 800); this.low[1].set('cut', 800); this.box = new Tone(sr); this.box.set('top', 7200, 0, 0.6); this.horn = new Line(0.006 * sr); this.drum = new Line(0.006 * sr);
    this.hp = 0; this.dp = 0.3; this.hv = 0.7; this.dv = 0.6; this.st = new Float64Array(12); this.f = new Float64Array(2); this.x = new Float64Array(STEP); this.y = new Float64Array(STEP); this.wob = new Wander(sr, 1.3, 77);
    this.lo = new Float64Array(STEP); this.up = new Float64Array(STEP); this.zero = new Float64Array(STEP);
  }
  clear() { this.low[0].clear(); this.low[1].clear(); this.box.clear(); this.horn.clear(); this.drum.clear(); this.f.fill(0); this.st.fill(0); }
  tune(k) { this.want = k.speed; this.g = db(-2 + 24 * k.growl); this.gOut = 1 / (this.g * 0.62 + 0.38) / (0.62 + 0.18 * k.growl) * db(-3.4 - 6 * k.growl * (1 - k.growl) + 2.6 * k.growl ** 2); this.width = k.width; }
  /** What a microphone at angle p hears of something that turns: delay, loudness, brightness go into st[at..at+2]. */
  hear(p, o, depth, dip, ms, n) { const c = Math.cos(TAU * p), st = this.st; const d = ms * (0.12 + depth * (1 - c)), g = 1 - dip * (0.5 - 0.5 * c) ** 1.3; st[o + 1] = st[o] ? (d - st[o]) / n : 0; if (!st[o]) st[o] = d; st[o + 3] = st[o + 2] ? (g - st[o + 2]) / n : 0; if (!st[o + 2]) st[o + 2] = g; return c; }
  run(L, R, n, at) {
    const { lo, up, f, st, sr } = this, mix = this.now.mix, ms = sr / 1000, dt = n / sr, w = this.wob.next();
    const hz1 = [0, 0.72, 6.6][this.want], hz2 = [0, 0.6, 5.7][this.want]; // the horn is light, the drum is not
    this.hv += (hz1 - this.hv) * (1 - Math.exp(-dt / (this.hv < hz1 ? 0.75 : 1.1))); this.dv += (hz2 - this.dv) * (1 - Math.exp(-dt / (this.dv < hz2 ? 2.6 : 2.0)));
    this.hp = frac(this.hp + this.hv * (1 + 0.012 * w) * dt); this.dp = frac(this.dp - this.dv * dt + 1);
    for (let i = 0; i < n; i++) { const m = 0.5 * (L[at + i] + R[at + i]) * this.g, v = Math.tanh(m + 0.12) - LEAN; lo[i] = up[i] = v; }
    this.low[0].run(lo, this.zero, n, 0); this.low[1].run(up, this.zero, n, 0); this.zero.fill(0);
    const spread = 0.05 + 0.20 * this.width, cl = this.hear(this.hp - spread, 0, 0.42, 0.62, ms, n), cr = this.hear(this.hp + spread, 4, 0.42, 0.62, ms, n); this.hear(this.dp - spread, 8, 0.16, 0.42, ms, n);
    const pl = 1 - Math.exp(-TAU * (3300 + 2600 * cl) / sr), pr = 1 - Math.exp(-TAU * (3300 + 2600 * cr) / sr), out = this.gOut * 1.18;
    let a = f[0], b = f[1]; const horn = this.horn, drum = this.drum;
    for (let i = 0; i < n; i++) {
      horn.write(-up[i]); drum.write(lo[i]); st[0] += st[1]; st[2] += st[3]; st[4] += st[5]; st[6] += st[7]; st[8] += st[9]; st[10] += st[11];
      a += pl * (horn.read(st[0]) - a); b += pr * (horn.read(st[4]) - b); const d = drum.read(st[8]) * st[10];
      const l = (a * st[2] * 1.15 + d) * out, r = (b * st[6] * 1.15 + d) * out;
      const o = at + i; L[o] += (l - L[o]) * mix; R[o] += (r - R[o]) * mix;
    }
    f[0] = flush(a); f[1] = flush(b); if (mix > 0.5) this.box.run(L, R, n, at);
  }
}

// ---- ring modulator: every note is multiplied with a tone of its own; robots and broken bells ----
export class Ring extends Pedal {
  static id = 'ring';
  static knobs = [
    knob('pitch', 'PITCH', 0.42, 'The tone it multiplies with: low is a shiver, high is metal'),
    knob('wobble', 'WOBBLE', 0.12, 'Lets that tone swing up and down'),
    knob('speed', 'SPEED', 0.4, 'How fast it swings'),
    knob('mix', 'MIX', 0.6, 'How much robot you hear'),
  ];
  constructor(sr, beat) { super(sr, beat); this.p = 0; this.q = 0; this.inc = 0; this.top = new Tone(sr); this.top.set('top', 5200, 0, 0.6); this.x = new Float64Array(STEP); this.y = new Float64Array(STEP); }
  clear() { this.top.clear(); }
  tune(k) { this.f = hz(k.pitch, 4, 1500); this.oct = 1.3 * k.wobble; this.lfo = hz(k.speed, 0.1, 9) / this.sr; }
  run(L, R, n, at) {
    const { x, y } = this, mix = this.now.mix, dry = Math.cos(mix * Math.PI / 2), wet = Math.sin(mix * Math.PI / 2) * 1.45;
    this.q = frac(this.q + this.lfo * n); const goal = this.f * Math.pow(2, this.oct * Math.sin(TAU * this.q)) / this.sr, step = (goal - (this.inc || goal)) / n; let inc = this.inc || goal, p = this.p;
    for (let i = 0; i < n; i++) { inc += step; p += inc; if (p >= 1) p -= 1; const c = Math.sin(TAU * p), s = c * (1.18 - 0.18 * c * c); x[i] = L[at + i] * s; y[i] = R[at + i] * s; }
    this.inc = inc; this.p = p; this.top.run(x, y, n, 0);
    for (let i = 0; i < n; i++) { L[at + i] = L[at + i] * dry + x[i] * wet; R[at + i] = R[at + i] * dry + y[i] * wet; }
  }
}
