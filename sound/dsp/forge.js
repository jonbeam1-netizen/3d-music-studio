// One drum that can be built from very different stuff: a tone that falls, two tones ringing into each
// other, struck pipes and plates, old buzzing squares, or noise, then bent, coarsened and cut off short.
// The ten kits (gear/drumKits.js) are made with it. A middle and a side as in strikes.js. All numbers [E].
import { OnePole, Pulse, Ringer, Svf, fall } from './parts.js';
import { Strike } from './strikes.js';

const TAU = 2 * Math.PI, QUIET = 1e-5, TONES = 7;
/** How the tones of struck things lie against the lowest one: free bar, pipe, flat plate, dull block, skin. */
export const THINGS = [
  [1, 2.756, 5.404, 8.933, 13.34, 0, 0], [1, 1.506, 2.63, 3.97, 5.1, 6.62, 8.1], [1, 1.47, 2.09, 2.56, 3.18, 4.21, 5.37], [1, 1.62, 2.41, 3.3, 0, 0, 0], [1, 1.593, 2.136, 2.296, 2.653, 2.918, 3.6],
];

/** [id, start value, lowest, highest] */
const LIST = [
  ['tone', 0, 0, 2], ['hz', 60, 25, 3000], ['shape', 0, 0, 1], ['snap', 0, 0, 14], ['snapMs', 5, 1, 40], ['drop', 0, 0, 6], ['dropMs', 30, 4, 400], ['hold', 0, 0, 1500], ['ring', 0.1, 0.002, 3],
  ['fm', 0, 0, 12], ['ratio', 1.41, 0.1, 9], ['fmMs', 30, 1, 1000], ['tone2', 0, 0, 2], ['hz2', 300, 40, 4000], ['ring2', 0.05, 0.002, 1],
  ['noise', 0, 0, 3], ['pass', 2, 0, 2], ['cut', 3000, 60, 14000], ['cutTo', 0, 0, 14000], ['cutMs', 60, 2, 1500], ['q', 0.8, 0.4, 6], ['top', 16000, 500, 20000], ['rise', 0.5, 0, 200], ['stay', 0, 0, 800], ['fade', 0.05, 0.001, 2], ['hands', 0, 0, 8], ['gap', 11, 3, 40],
  ['click', 0, 0, 3], ['clickHz', 2500, 200, 8000], ['clickMs', 2.5, 0.3, 20],
  ['buzz', 0, 0, 2], ['buzzHz', 330, 60, 900], ['buzzCut', 6000, 500, 12000], ['buzzRing', 0.04, 0.003, 2],
  ['pipe', 0, 0, 3], ['pipeHz', 300, 40, 2500], ['pipeRing', 0.3, 0.005, 4], ['thing', 1, 0, 4], ['dull', 0.8, 0, 3], ['mallet', 0.4, 0, 6],
  ['drive', 1, 0.2, 30], ['lop', 0.1, 0, 1], ['low', 20, 15, 9000], ['bright', 16000, 200, 20000], ['gate', 0, 0, 1000], ['wide', 0.3, 0, 1.2], ['level', 1, 0, 3],
];
const BUZZ = [1, 1.342, 1.529, 1.873, 2.273, 2.617];

export class Forge extends Strike {
  constructor(sr, seed, set) {
    super(sr, seed, LIST, set);
    this.n1 = new Svf(sr, 3000, 0.8); this.n2 = new Svf(sr, 3000, 0.8); this.t1 = new Svf(sr, 16000, 0.7); this.t2 = new Svf(sr, 16000, 0.7);
    this.ck = new Svf(sr, 2500, 1); this.bf = new Svf(sr, 6000, 0.8); this.bs = new Svf(sr, 6000, 0.8); this.hp = new Svf(sr, 20, 0.707); this.hs = new Svf(sr, 20, 0.707); this.lp = new Svf(sr, 16000, 0.707); this.ls = new Svf(sr, 16000, 0.707);
    this.pulses = BUZZ.map((r, i) => new Pulse(sr, 330 * r, 0.48, (i * 0.37) % 1)); this.sides = BUZZ.map((r, i) => new Pulse(sr, 334 * r, 0.48, (i * 0.61) % 1));
    this.bars = Array.from({ length: TONES }, () => new Ringer(sr)); this.size = new Float64Array(TONES); this.lean = new Float64Array(TONES);
    this.ph = 0; this.ph2 = 0; this.pm = 0; this.old = 0; this.last = 0;
  }
  begin(p) {
    const s = this.sr, ms = s / 1000, f = this.force, w = this.semis;
    this.old += this.last; this.kold = fall(0.0009, s); this.ph = 0; this.ph2 = 0; this.pm = 0;
    this.e1 = 1; this.e2 = 1; this.amp = 0; this.te = p.tone * f; this.te2 = p.tone2 * f; this.fe = p.fm * (0.4 + 0.6 * f);
    this.k1 = fall(p.snapMs / 1000, s); this.k2 = fall(p.dropMs / 1000, s); this.kt = fall(p.ring * (0.8 + 0.2 * f), s); this.kt2 = fall(p.ring2, s); this.kf = fall(p.fmMs / 1000, s); this.holdN = p.hold * ms;
    this.ne = 0; this.riseN = Math.max(1, p.rise * ms); this.stayN = this.riseN + p.stay * ms; this.kn = fall(p.fade * (0.75 + 0.25 * f), s); this.handN = p.gap * ms; this.handsN = Math.round(p.hands) * this.handN; this.kh = fall(p.gap * 0.00038, s);
    this.sweep = 1; this.ks = fall(p.cutMs / 1000, s); this.setNoise(p, p.cut); this.t1.set(p.top * (0.7 + 0.3 * f), 0.7); this.t2.set(p.top * (0.7 + 0.3 * f), 0.7);
    this.ce = p.click * f; this.kc = fall(p.clickMs / 1000, s); this.ck.set(p.clickHz, 1);
    this.be = p.buzz * f; this.kb = fall(p.buzzRing * (0.8 + 0.2 * f), s); this.bf.set(p.buzzCut, 0.8); this.bs.set(p.buzzCut * 1.05, 0.8); this.bup = 0;
    for (let i = 0; i < BUZZ.length; i++) { this.pulses[i].set(p.buzzHz * BUZZ[i] * w); this.sides[i].set(p.buzzHz * BUZZ[i] * 1.017 * w); }
    const set = THINGS[Math.round(p.thing)], len = Math.max(2, Math.round(p.mallet * ms)); this.malletN = len;
    for (let i = 0; i < TONES; i++) {
      const r = set[i], hz = p.pipeHz * r * w; this.size[i] = r && hz < s * 0.4 ? p.pipe * f * Math.pow(r, -p.dull * (1.35 - 0.35 * f)) * (Math.PI / 2) / len * 2 : 0; this.lean[i] = i % 2 ? 0.7 : -0.5;
      if (this.size[i]) this.bars[i].set(hz, p.pipeRing * Math.pow(r, -0.6 - 0.3 * p.dull));
    }
    this.hp.set(p.low, 0.707); this.hs.set(Math.max(150, p.low), 0.707); this.lp.set(p.bright, 0.707); this.ls.set(p.bright, 0.707);
    this.gateN = p.gate > 0 ? p.gate * ms : Infinity; this.ge = 1; this.kg = fall(0.004, s); this.rest = Math.tanh(p.lop); this.back = 1 / Math.pow(Math.max(1, p.drive), 0.45);
  }
  setNoise(p, hz) { this.n1.set(hz, p.q); this.n2.set(hz * 1.05, p.q); }
  cut() { if (this.on && this.gateN > this.t) this.gateN = this.t; }
  next() {
    const p = this.p, t = this.t++, sr = this.sr, w = this.semis, a = this.noise.next(), b = this.noise2.next();
    let v = 0, side = 0;
    if (this.te > QUIET) {
      this.e1 *= this.k1; this.e2 *= this.k2; if (this.amp < 1) this.amp = Math.min(1, this.amp + 1 / (0.0007 * sr)); if (t > this.holdN) this.te *= this.kt;
      const hz = p.hz * w * (1 + (p.snap * this.e1 + p.drop * this.e2) * (0.6 + 0.4 * this.force)); this.ph += hz / sr; this.ph -= Math.floor(this.ph);
      let x = TAU * this.ph; if (this.fe > 1e-4) { this.pm += hz * p.ratio / sr; this.pm -= Math.floor(this.pm); x += this.fe * Math.sin(TAU * this.pm); this.fe *= this.kf; }
      const y = Math.sin(x); v += (p.shape ? y + p.shape * (Math.tanh(4 * y) * 0.9 - y) : y) * this.te * this.amp;
    }
    if (this.te2 > QUIET) { this.ph2 += p.hz2 * w * (1 + 0.5 * this.e1) / sr; this.ph2 -= Math.floor(this.ph2); v += Math.sin(TAU * this.ph2) * this.te2; this.te2 *= this.kt2; }
    if (p.noise > 0 && this.ne >= 0) {
      if (t < this.riseN) this.ne = (t / this.riseN) ** 1.5; else if (t < this.handsN) { this.ne = t % this.handN < 1 ? 0.85 : this.ne * this.kh; } else if (this.handsN && t < this.handsN + 1) this.ne = 1; else if (t > this.stayN) this.ne *= this.kn;
      if (p.cutTo > 0) { this.sweep *= this.ks; if ((t & 7) === 0) this.setNoise(p, p.cutTo + (p.cut - p.cutTo) * this.sweep); }
      this.n1.run(a); this.n2.run(b); const k = p.pass; const x = k > 1.5 ? this.n1.high : k > 0.5 ? this.n1.band * 1.6 : this.n1.low, y = k > 1.5 ? this.n2.high : k > 0.5 ? this.n2.band * 1.6 : this.n2.low;
      this.t1.run(x); this.t2.run(y); const e = this.ne * this.force * p.noise; v += this.t1.low * e; side += this.t2.low * e * p.wide;
    }
    if (this.ce > QUIET) { this.ck.run(a); v += (this.ck.band * 1.8 + (t < sr * 0.0006 ? 0.8 : 0)) * this.ce; this.ce *= this.kc; }
    if (this.be > QUIET) {
      let x = 0, y = 0; for (let i = 0; i < 6; i++) { x += this.pulses[i].next(); y += this.sides[i].next(); }
      this.bf.run(x / 4 + a * 0.5); this.bs.run(y / 4 + b * 0.5); if (this.bup < 1) this.bup += (1 - this.bup) * 0.02; v += this.bf.high * this.be * this.bup; side += this.bs.high * this.be * this.bup * p.wide; this.be *= this.kb;
    }
    if (p.pipe > 0) { const hit = t < this.malletN ? Math.sin(Math.PI * t / this.malletN) * 0.5 : 0; for (let i = 0; i < TONES; i++) if (this.size[i]) { const y = this.bars[i].next(hit * this.size[i] * this.pipeGain(i)); v += y; side += y * this.lean[i] * p.wide; } }
    if (t > this.gateN) this.ge *= this.kg;
    v = (Math.tanh(v * p.drive + p.lop) - this.rest) * this.back; if (p.drive > 1.5) side = Math.tanh(side * p.drive) * this.back;
    this.hp.run(v); this.lp.run(this.hp.high); this.hs.run(side); this.ls.run(this.hs.high); this.old *= this.kold;
    this.last = this.lp.low * this.ge * p.level; this.m = this.last + this.old; this.s = this.ls.low * this.ge * p.level;
    if (t > 600 && (t & 31) === 0 && (this.ge < QUIET || this.still())) { this.end(); this.last = 0; this.old = 0; for (const r of this.bars) r.clear(); }
  }
  /** Short mallets put less into low tones; this evens the pushes out so a pipe is about as loud as its setting. */
  pipeGain() { return 1.6; }
  still() {
    if (this.te > QUIET || this.te2 > QUIET || this.be > QUIET || this.ce > QUIET) return false;
    if (this.p.noise > 0 && (this.t < this.stayN + 200 || this.t < this.handsN + 200 || this.ne > QUIET)) return false;
    if (this.p.pipe > 0) for (let i = 0; i < TONES; i++) if (this.bars[i].level() > 3e-5) return false;
    return Math.abs(this.lp.low) < 3e-5;
  }
}

/** The sound of an early sampler: fewer moments a second, fewer steps of loudness, then a dull filter. For a whole channel. */
export class Crunch {
  constructor(sr, { rate = 26000, bits = 12, top = 9000 }) {
    this.step = Math.min(1, rate / sr); this.q = 2 ** (bits - 1); this.x = 0; this.hl = 0; this.hr = 0; const f = () => new Svf(sr, top, 0.75); this.al = f(); this.ar = f(); this.bl = f(); this.br = f(); this.pl = new OnePole(sr, rate * 0.42); this.pr = new OnePole(sr, rate * 0.42);
  }
  clear() { this.hl = this.hr = 0; for (const f of [this.al, this.ar, this.bl, this.br, this.pl, this.pr]) f.clear(); }
  run(L, R, n) {
    for (let i = 0; i < n; i++) {
      const a = this.pl.low(L[i]), b = this.pr.low(R[i]); this.x += this.step; if (this.x >= 1) { this.x -= 1; this.hl = Math.round(Math.tanh(a) * this.q) / this.q; this.hr = Math.round(Math.tanh(b) * this.q) / this.q; }
      this.al.run(this.hl); this.bl.run(this.al.low); L[i] = this.bl.low; this.ar.run(this.hr); this.br.run(this.ar.low); R[i] = this.br.low;
    }
  }
}
