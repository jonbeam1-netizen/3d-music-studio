// Drum sounds for the second versions of both drum machines, and the box they sit in. Each drum gives
// a middle (m) and a side (s) part: left = m + s, right = m - s, so on one speaker the side cancels and
// nothing is lost. Hits push the drum's own circuit: harder = more bend, longer, brighter, not only louder.
//   [P] published   [E] own choice, tune by ear   (sound/SOURCES.md)
import { Noise, OnePole, Pulse, Ringer, Svf, fall } from './parts.js';

const QUIET = 1e-5;
const TAU = 2 * Math.PI;

/** One drum. `p` = its settings in plain units; `list` = [id, start value, lowest, highest]. */
export class Strike {
  constructor(sr, seed, list, set) {
    this.sr = sr; this.noise = new Noise(seed); this.noise2 = new Noise(seed ^ 0x5bd1e995);
    for (let i = 0; i < 6; i++) { this.noise.next(); this.noise2.next(); }
    this.list = list; this.p = {}; for (const [id, v] of list) this.p[id] = v; Object.assign(this.p, set);
    this.on = false; this.force = 1; this.semis = 1; this.t = 0; this.m = 0; this.s = 0;
  }
  strike(force, semis) { this.force = force; this.semis = Math.pow(2, (semis + 0.05 * this.noise.next()) / 12); this.t = 0; this.on = true; this.begin(this.p); }
  begin() {}
  cut() {}
  end() { this.on = false; this.m = 0; this.s = 0; }
}

/** tanh pushed off its middle: adds the even overtones that make a low drum readable on a small speaker. */
const lean = (x, lop) => Math.tanh(x + lop) - Math.tanh(lop);

/** The long low drum: a ringing circuit that is never reset, so hits land on what still rings. */
export class LongKick extends Strike {
  constructor(sr, seed, set) {
    super(sr, seed, [['hz', 49, 30, 80], ['ring', 0.45, 0.05, 2], ['knock', 2.2, 0, 8], ['knockMs', 5, 1, 30], ['drop', 0.7, 0, 3], ['dropMs', 26, 5, 120], ['sigh', 4, 0, 12], ['click', 0.5, 0, 2], ['drive', 2.5, 0.2, 14], ['lop', 0.3, 0, 1], ['tone', 2500, 200, 12000], ['level', 1, 0, 2]], set);
    this.ringer = new Ringer(sr); this.lp = new OnePole(sr, 2500); this.lp2 = new OnePole(sr, 2500); this.nlp = new Svf(sr, 3200, 0.8); this.amp = 0; this.e1 = 0; this.e2 = 0; this.ce = 0;
  }
  begin(p) {
    this.e1 = 1; this.e2 = 1; this.ce = 1; this.lp.set(p.tone); this.lp2.set(p.tone * 1.6);
    this.k1 = fall(p.knockMs / 1000, this.sr); this.k2 = fall(p.dropMs / 1000, this.sr); this.kc = fall(0.0016, this.sr);
    this.out = p.level / Math.pow(Math.max(1, p.drive), 0.35);
  }
  next() {
    const p = this.p, t = this.t++, push = Math.round(this.sr * 0.001);
    this.e1 *= this.k1; this.e2 *= this.k2;
    // [P] a 1 ms push rings a circuit whose pitch starts far up and drops at once; [E] a slower second drop.
    if ((t & 3) === 0) this.ringer.set((p.hz + p.sigh * Math.min(1, this.amp)) * this.semis * (1 + (p.knock * this.e1 + p.drop * this.e2) * (0.6 + 0.4 * this.force)), p.ring * (0.75 + 0.25 * this.force));
    const y = this.ringer.next(t < push ? (this.force / push) * 1.1 : 0);
    this.amp += (Math.abs(y) > this.amp ? 0.05 : 0.0008) * (Math.abs(y) - this.amp);
    this.ce *= this.kc; this.nlp.run(this.noise.next());
    const tick = (t < push ? 0.9 * Math.sin(Math.PI * t / push) : 0) + this.nlp.band * 1.4 * this.ce;
    const v = lean(y * p.drive, p.lop) + tick * p.click * this.force;
    this.m = this.lp2.low(this.lp.low(v)) * this.out;
    if (t > 2000 && this.ringer.level() < QUIET) this.end();
  }
}

/** The short hard kick: a running wave with two quick pitch falls, a held front, and a click with teeth. */
export class PunchKick extends Strike {
  constructor(sr, seed, set) {
    super(sr, seed, [['hz', 49, 30, 80], ['snap', 6, 0, 14], ['snapMs', 5, 1, 20], ['drop', 1.6, 0, 6], ['dropMs', 28, 5, 120], ['hold', 45, 0, 200], ['ring', 0.13, 0.02, 1], ['click', 0.6, 0, 2], ['clickHz', 3600, 800, 9000], ['drive', 2.2, 0.2, 14], ['lop', 0.12, 0, 1], ['tone', 7000, 500, 16000], ['level', 1, 0, 2]], set);
    this.ph = 0; this.lp = new OnePole(sr, 7000); this.band = new Svf(sr, 3600, 0.9); this.old = 0;
  }
  begin(p) {
    this.old = this.last || 0; // what still sounds fades under the new hit within 2 ms instead of being cut
    this.ph = 0; this.e1 = 1; this.e2 = 1; this.amp = 0; this.env = 1; this.ce = 1; this.lp.set(p.tone); this.band.set(p.clickHz, 0.9);
    const s = this.sr; this.k1 = fall(p.snapMs / 1000, s); this.k2 = fall(p.dropMs / 1000, s); this.ke = fall(p.ring, s); this.kc = fall(0.0028, s); this.kf = fall(0.0007, s); this.held = p.hold * s / 1000;
    this.out = p.level / Math.pow(Math.max(1, p.drive), 0.35);
  }
  next() {
    const p = this.p, t = this.t++, sr = this.sr;
    this.e1 *= this.k1; this.e2 *= this.k2; this.old *= this.kf;
    this.ph += p.hz * this.semis * (1 + (p.snap * this.e1 + p.drop * this.e2) * (0.55 + 0.45 * this.force)) / sr; if (this.ph >= 1) this.ph -= 1;
    if (this.amp < 1) this.amp = Math.min(1, this.amp + 1 / (0.0006 * sr));
    if (t > this.held) this.env *= this.ke;
    this.ce *= this.kc; this.band.run(this.noise.next());
    const tick = ((t < sr * 0.0005 ? 1.3 : 0) + this.band.band * 1.7) * this.ce * p.click * this.force;
    const v = lean(Math.sin(TAU * this.ph) * this.amp * this.env * this.force * p.drive + tick, p.lop);
    this.last = this.lp.low(v);
    this.m = this.last * this.out + this.old * this.out;
    if (this.env * p.drive < QUIET) this.end();
  }
}

/** Snare: two ringing skins with a small pitch fall, and wires with a hard front and a softer tail. */
export class Snare extends Strike {
  constructor(sr, seed, set) {
    super(sr, seed, [['hz', 182, 90, 400], ['hz2', 332, 150, 800], ['bend', 0.35, 0, 2], ['bendMs', 12, 2, 60], ['ring', 0.075, 0.01, 0.4], ['body', 0.9, 0, 2], ['wires', 0.9, 0, 3], ['front', 0.014, 0.003, 0.05], ['tail', 0.11, 0.02, 0.6], ['tailLevel', 0.42, 0, 1], ['low', 1300, 200, 5000], ['air', 0.6, 0, 3], ['drive', 1.6, 0.3, 8], ['wide', 0.35, 0, 1], ['level', 1, 0, 2]], set);
    this.a = new Ringer(sr); this.b = new Ringer(sr); this.h1 = new Svf(sr, 1300, 0.75); this.h2 = new Svf(sr, 6000, 0.7); this.hs = new Svf(sr, 2200, 0.7); this.e = 0; this.f = 0; this.g = 0;
  }
  begin(p) { this.e = 1; this.f = 1; this.g = 1; const s = this.sr; this.ke = fall(p.bendMs / 1000, s); this.kf = fall(p.front, s); this.kg = fall(p.tail * (0.7 + 0.3 * this.force), s); this.h1.set(p.low, 0.75); }
  next() {
    const p = this.p, t = this.t++, k = t < 24 ? this.force / 24 : 0;
    this.e *= this.ke; this.f *= this.kf; this.g *= this.kg;
    if ((t & 3) === 0) { const w = this.semis * (1 + p.bend * this.e * this.force); this.a.set(p.hz * w, p.ring); this.b.set(p.hz2 * w, p.ring * 0.6); }
    const body = this.a.next(k * 1.1) + this.b.next(k * 0.75);
    const n = this.noise.next(); this.h1.run(n); this.h2.run(n); this.hs.run(this.noise2.next());
    const env = ((1 - p.tailLevel) * this.f + p.tailLevel * this.g) * this.force * p.wires;
    this.m = lean((body * p.body + (this.h1.high * 0.6 + this.h2.high * p.air) * env) * p.drive, 0.1) / Math.sqrt(p.drive) * p.level;
    this.s = this.hs.high * env * p.wide * 0.55 * p.level;
    if (t > 2000 && this.g < QUIET && this.a.level() < QUIET) this.end();
  }
}

/** Clap: several hands a few ms apart, a little different on each side, then a room-like tail. */
export class Clap extends Strike {
  constructor(sr, seed, set) {
    super(sr, seed, [['hz', 1150, 500, 3000], ['q', 1.3, 0.5, 6], ['gap', 10, 4, 20], ['hands', 3, 1, 6], ['hand', 0.0042, 0.001, 0.02], ['last', 0.016, 0.004, 0.06], ['tail', 0.1, 0.01, 0.5], ['tailLevel', 0.4, 0, 1], ['air', 0.35, 0, 2], ['drive', 1.4, 0.3, 6], ['wide', 0.6, 0, 1.2], ['level', 1, 0, 2]], set);
    this.b1 = new Svf(sr, 1150, 1.3); this.b2 = new Svf(sr, 1300, 1.2); this.h = new Svf(sr, 4200, 0.7); this.hs = new Svf(sr, 700, 0.7); this.hm = new Svf(sr, 480, 0.7);
  }
  begin(p) { this.e = 0; this.es = 0; this.r = 0; this.n = 0; const g = p.gap * this.sr / 1000; this.b1.set(p.hz, p.q); this.b2.set(p.hz * 1.22, p.q * 0.9); this.at = 0; this.atS = Math.round(g * 0.17); this.g = g; this.kh = fall(p.hand, this.sr); this.kl = fall(p.last, this.sr); this.kr = fall(p.tail, this.sr); this.ns = 0; }
  next() {
    const p = this.p, t = this.t++, N = Math.round(p.hands);
    if (t === this.at && this.n <= N) { this.e = this.force * (this.n === N ? 1 : 0.8); if (this.n === N) this.r = this.force * p.tailLevel; this.n++; this.at = Math.round(this.g * this.n * (1 + 0.05 * this.noise.next())); }
    if (t === this.atS && this.ns <= N) { this.es = this.force * 0.85; this.ns++; this.atS = Math.round(this.g * (this.ns + 0.17) * (1 + 0.05 * this.noise.next())); }
    this.e *= this.n > N ? this.kl : this.kh; this.es *= this.ns > N ? this.kl : this.kh; this.r *= this.kr;
    const a = this.noise.next(), b = this.noise2.next();
    this.b1.run(a); this.h.run(a); this.b2.run(b); this.hm.run((this.b1.band * 1.5 + this.h.high * p.air) * (this.e + this.r)); this.hs.run(this.b2.band * (this.es + this.r) * 1.5);
    this.m = lean(this.hm.high * 1.7 * p.drive, 0.08) / Math.sqrt(p.drive) * p.level; this.s = this.hs.high * p.wide * p.level;
    if (t > this.g * (N + 2) && this.r < QUIET) this.end();
  }
}

/** Toms and congas: a ringing skin with a pitch fall, a second tone and a breath of noise. */
export class Tom extends Strike {
  constructor(sr, seed, set) {
    super(sr, seed, [['hz', 110, 50, 500], ['ring', 0.16, 0.02, 0.8], ['bend', 0.45, 0, 2], ['bendMs', 35, 5, 150], ['second', 0.25, 0, 1], ['breath', 0.35, 0, 1.5], ['drive', 1.8, 0.3, 8], ['level', 1, 0, 2]], set);
    this.a = new Ringer(sr); this.b = new Ringer(sr); this.lp = new Svf(sr, 1400, 0.7);
  }
  begin(p) { this.e = 1; this.f = 1; this.ke = fall(p.bendMs / 1000, this.sr); this.kf = fall(p.ring * 0.35, this.sr); }
  next() {
    const p = this.p, t = this.t++, k = t < 40 ? this.force / 40 : 0;
    this.e *= this.ke; this.f *= this.kf;
    if ((t & 3) === 0) { const w = this.semis * p.hz * (1 + p.bend * this.e * this.force); this.a.set(w, p.ring); this.b.set(w * 1.83, p.ring * 0.4); }
    this.lp.run(this.noise.next());
    this.m = lean((this.a.next(k) + this.b.next(k) * p.second + this.lp.low * this.f * p.breath * this.force) * p.drive, 0.12) / Math.sqrt(p.drive) * p.level;
    if (t > 2000 && this.a.level() < QUIET) this.end();
  }
}

/** Rim and claves: two very short ringing tones, driven. */
export class Tick extends Strike {
  constructor(sr, seed, set) {
    super(sr, seed, [['hz', 470, 200, 4000], ['hz2', 1700, 400, 9000], ['ring', 0.007, 0.001, 0.06], ['mix2', 1, 0, 2], ['drive', 2.4, 0.3, 8], ['level', 0.8, 0, 2]], set);
    this.a = new Ringer(sr); this.b = new Ringer(sr); this.h = new Svf(sr, 380, 0.7);
  }
  begin(p) { this.a.set(p.hz * this.semis, p.ring * 1.3); this.b.set(p.hz2 * this.semis, p.ring); }
  next() {
    const p = this.p, t = this.t++, k = t < 8 ? this.force / 8 : 0;
    this.h.run(lean((this.a.next(k) + this.b.next(k) * p.mix2) * p.drive, 0.15)); this.m = this.h.high / Math.sqrt(p.drive) * p.level;
    if (t > 400 && this.a.level() + this.b.level() < QUIET) this.end();
  }
}

/** Shaker: bright noise that swells and falls. */
export class Shaker extends Strike {
  constructor(sr, seed, set) { super(sr, seed, [['low', 5200, 1500, 11000], ['rise', 0.014, 0.001, 0.06], ['ring', 0.018, 0.004, 0.1], ['wide', 0.4, 0, 1], ['level', 0.7, 0, 2]], set); this.h = new Svf(sr, 5200, 0.9); this.h2 = new Svf(sr, 6000, 0.8); }
  begin(p) { this.e = 0; this.h.set(p.low, 0.9); this.h2.set(p.low * 1.15, 0.8); this.k = fall(p.ring, this.sr); this.up = p.rise * this.sr; }
  next() { const p = this.p, t = this.t++; this.e = t < this.up ? (t / this.up) ** 2 : this.e * this.k; this.h.run(this.noise.next()); this.h2.run(this.noise2.next()); this.m = this.h.high * this.e * this.force * p.level; this.s = this.h2.high * this.e * this.force * p.level * p.wide; if (t > this.up && this.e < QUIET) this.end(); }
}

/** [P] Six on/off waves that never stop and never agree; all metal of the boomy machine is cut out of them. */
const SIX = [205.3, 369.6, 304.4, 522.7, 800, 540];
export class SixWaves {
  /** @param {number} off how far the second set, used for the sides, is out of tune with the first [E] */
  constructor(sr, off = 1.021) {
    this.a = SIX.map((f, i) => new Pulse(sr, f, 0.4798, (i * 0.37) % 1)); this.b = SIX.map((f, i) => new Pulse(sr, f * off, 0.4798, (i * 0.61 + 0.2) % 1));
    this.hiss = new Noise(424243); this.bm = new Svf(sr, 7100, 1); this.bs = new Svf(sr, 7100, 1); this.lm = new Svf(sr, 3440, 1.6); this.ls = new Svf(sr, 3440, 1.6);
    this.high = 0; this.low = 0; this.side = 0; this.m = 0; this.s = 0; this.m3 = 0; this.s3 = 0;
  }
  next() {
    const a = this.a, b = this.b; let x = 0, y = 0;
    for (let i = 0; i < 4; i++) { x += a[i].next(); y += b[i].next(); }
    this.high = a[4].next(); this.low = a[5].next(); const h = b[4].next(), l = b[5].next(); this.side = (h + l) * 0.5;
    const n = this.hiss.next() * 0.35; // [E] a little hiss fills the gaps between the waves
    x = (x + this.high + this.low) / 6 + n; y = (y + h + l) / 6 - n * 0.8;
    this.bm.run(x); this.bs.run(y); this.m = this.bm.band; this.s = this.bs.band; this.lm.run(x); this.ls.run(y); this.m3 = this.lm.band; this.s3 = this.ls.band;
  }
}
/** [P] The loudness circuit of the metal drums squashes one side of the wave. */
const squash = (v, env) => { const d = v * 3; return env * (d > 0 ? d / (1 + 0.35 * d) : d / (1 - 1.1 * d)); };

/** Hats and cymbal of the boomy machine. */
export class WaveMetal extends Strike {
  constructor(sr, seed, bank, set) {
    super(sr, seed, [['ring', 0.045, 0.005, 2], ['front', 0.35, 0, 1], ['low', 6500, 2000, 12000], ['body', 0, 0, 1.5], ['air', 0.5, 0, 2], ['wide', 0.4, 0, 1], ['level', 1, 0, 2]], set);
    this.bank = bank; this.h = new Svf(sr, 6500, 0.8); this.hs = new Svf(sr, 6800, 0.8); this.ha = new Svf(sr, 10500, 0.7); this.env = 0; this.f = 0; this.stop = false;
  }
  begin(p) { this.env = this.force; this.f = this.force; this.stop = false; this.rise = 0; this.h.set(p.low * (0.88 + 0.12 * this.force), 0.8); this.hs.set(p.low * 1.06, 0.8); this.ke = fall(p.ring * (0.7 + 0.3 * this.force), this.sr); this.kf = fall(0.006, this.sr); this.kc = fall(0.005, this.sr); }
  cut() { this.stop = true; }
  next() {
    const p = this.p, b = this.bank; this.t++;
    this.env *= this.stop ? this.kc : this.ke; this.f *= this.kf; this.rise += (1 - this.rise) * 0.12;
    const e = this.env * (1 - p.front) + this.f * p.front, r = this.rise * p.level;
    const v = squash(b.m + b.m3 * p.body, e); this.h.run(v); this.ha.run(v); this.hs.run(squash(b.s + b.s3 * p.body, e));
    this.m = (this.h.high + this.ha.high * p.air) * r * 2.4; this.s = this.hs.high * r * p.wide * 2.4;
    if (this.env < QUIET) this.end();
  }
}

/** Cowbell: two of the six waves, a hard front and a long tail. */
export class Bell extends Strike {
  constructor(sr, seed, bank, set) { super(sr, seed, [['ring', 0.13, 0.02, 0.6], ['mid', 2300, 700, 5000], ['body', 0.5, 0, 1], ['drive', 2, 0.3, 6], ['wide', 0.25, 0, 1], ['level', 0.8, 0, 2]], set); this.bank = bank; this.b = new Svf(sr, 2300, 0.8); this.bs = new Svf(sr, 2300, 0.8); this.h = new Svf(sr, 480, 0.8); }
  begin(p) { this.a = this.force * 0.65; this.e = this.force * 0.35; this.ka = fall(0.014, this.sr); this.ke = fall(p.ring, this.sr); this.b.set(p.mid, 0.8); this.bs.set(p.mid, 0.8); }
  next() {
    const p = this.p; this.t++; this.a *= this.ka; this.e *= this.ke; const v = (this.bank.high + this.bank.low) * 0.5, e = this.a + this.e;
    this.b.run(v); this.bs.run(this.bank.side); this.h.run(lean((this.b.band + v * 0.35 * p.body) * e * p.drive, 0.1) / Math.sqrt(p.drive));
    this.m = this.h.high * p.level; this.s = this.bs.band * e * p.wide * p.level; if (this.e < QUIET) this.end();
  }
}

/**
 * A plate of metal worked out once at the start: many tones that do not fit together, most of them in
 * close pairs that beat, the high ones dying first, plus hiss. Two sides. Nothing recorded. All [E].
 */
export function plate(sr, { seconds, low, high, tones, tilt, peak, hiss, long, bits = 0, hold = 1, seed }) {
  const n = Math.round(seconds * sr), M = new Float32Array(n), S = new Float32Array(n), z = new Noise(seed), rnd = () => z.next() * 0.5 + 0.5;
  for (let i = 0; i < 9; i++) rnd();
  for (let k = 0; k < tones; k++) {
    const base = low * Math.pow(high / low, (k + rnd()) / tones), size = Math.exp(-Math.pow(Math.log2(base / peak) / tilt, 2)) * (0.35 + rnd()), away = rnd() * 2 - 1;
    for (let twin = 0; twin < 2; twin++) {
      const f = base * (twin ? 1 + 0.0009 + 0.006 * rnd() : 1), w = TAU * f / sr, r = Math.exp(-1 / (sr * long * (0.35 + 0.9 * rnd()) * Math.pow(low / f, 0.35))), c = r * Math.cos(w), s = r * Math.sin(w), p = rnd() * TAU;
      let a = size * Math.cos(p), b = size * Math.sin(p); const sm = 1, ss = 0.75 * (twin ? -away : away);
      for (let i = 0; i < n; i++) { M[i] += b * sm; S[i] += b * ss; const t = a * c - b * s; b = a * s + b * c; a = t; }
    }
  }
  let e = 0; for (let i = 0; i < n; i++) e += M[i] * M[i]; const g = 0.3 / Math.sqrt(e / n);
  const h1 = new Svf(sr, peak * 0.75, 0.7), h2 = new Svf(sr, peak * 0.75, 0.7); let env = 0.3, k1 = 0, k2 = 0;
  for (let i = 0; i < n; i++) {
    h1.run(z.next()); h2.run(z.next());
    let m = M[i] * g + h1.high * 0.3 * hiss, s = S[i] * g + h2.high * 0.17 * hiss;
    env += 0.0015 * (Math.abs(m) - env); const lift = 0.32 / (env * 1.5 + 0.05); m *= lift; s *= lift; // evened out: the machine shapes the loudness itself
    if (i % hold === 0) { const q = bits ? 2 ** (bits - 1) : 0; k1 = q ? Math.round(m * q) / q : m; k2 = q ? Math.round(s * q) / q : s; }
    M[i] = k1 * Math.min(1, (n - i) / 400); S[i] = k2 * Math.min(1, (n - i) / 400);
  }
  return { M, S };
}

/** Plays a plate with an electronic loudness curve and filters. */
export class PlateMetal extends Strike {
  constructor(sr, seed, sheet, set) {
    super(sr, seed, [['ring', 0.05, 0.005, 2.5], ['front', 0.3, 0, 1], ['low', 5200, 200, 12000], ['speed', 1, 0.5, 2], ['wide', 1, 0, 2], ['drive', 1.3, 0.3, 6], ['level', 1, 0, 2]], set);
    this.sheet = sheet; this.h = new Svf(sr, 5200, 0.8); this.hs = new Svf(sr, 5200, 0.8); this.env = 0; this.f = 0; this.x = 0; this.stop = false;
  }
  begin(p) { this.x = (this.noise.next() * 0.5 + 0.5) * 0.012 * this.sr; this.env = this.force; this.f = this.force; this.rise = 0; this.stop = false; this.h.set(p.low * (1.12 - 0.12 * this.force), 0.8); this.hs.set(p.low * 1.1, 0.8); this.ke = fall(p.ring * (0.75 + 0.25 * this.force), this.sr); this.kf = fall(0.007, this.sr); this.kc = fall(0.005, this.sr); }
  cut() { this.stop = true; }
  next() {
    const p = this.p, { M, S } = this.sheet, k = Math.floor(this.x), t = this.x - k; this.t++;
    if (k + 2 >= M.length) { this.end(); return; }
    this.x += p.speed * this.semis; this.env *= this.stop ? this.kc : this.ke; this.f *= this.kf; this.rise += (1 - this.rise) * 0.15;
    const e = (this.env * (1 - p.front) + this.f * p.front) * this.rise;
    this.h.run(lean((M[k] * (1 - t) + M[k + 1] * t) * p.drive * 2.2, 0.1)); this.hs.run((S[k] * (1 - t) + S[k + 1] * t) * 2);
    this.m = this.h.high * e * p.level; this.s = this.hs.high * e * p.wide * p.level;
    if (this.env < QUIET) this.end();
  }
}

/**
 * The box: notes to drums, places left to right, and buses so a desk can treat kick, snare side and
 * metal apart. The outside is that of all gear (noteOn, render, setParam, load, allOff, activeCount).
 * Settings are '<drum>.<setting>' in plain units.
 */
export class StrikeBox {
  /** @param {{id: string, note: number, bus: number, drum: Strike, pan?: number, cuts?: string}[]} rows @param {{next: () => void}|null} bank runs on all the time */
  constructor(id, sr, rows, bank) {
    this.id = id; this.sr = sr; this.rows = rows; this.bank = bank; this.volume = 1; this.problems = 0; this.count = 0;
    this.byNote = new Map(rows.map((r) => [r.note, r])); this.byId = new Map(rows.map((r) => [r.id, r]));
    for (const r of rows) { const p = r.pan || 0; r.l = p > 0 ? 1 - p : 1; r.r = p < 0 ? 1 + p : 1; r.nl = 1; r.nr = 1; }
    this.vary = new Noise(987654321);
  }
  load(track) { if (track && track.params) for (const k of Object.keys(track.params)) this.setParam(k, track.params[k]); }
  setParam(id, value) {
    if (!Number.isFinite(value)) return;
    if (id === 'volume') { this.volume = Math.max(0, Math.min(1.5, value)); return; }
    const dot = id.indexOf('.'), row = this.byId.get(id.slice(0, dot)); if (!row) return;
    const rule = row.drum.list.find((q) => q[0] === id.slice(dot + 1)); if (rule) row.drum.p[rule[0]] = Math.max(rule[2], Math.min(rule[3], value));
  }
  noteOn(pitch, vel, pan, rel, slide, semis) {
    const row = this.byNote.get(pitch); if (!row) return;
    const v = Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8, p = Math.max(-1, Math.min(1, pan || 0));
    row.nl = p > 0 ? 1 - p : 1; row.nr = p < 0 ? 1 + p : 1;
    if (row.cuts) this.byId.get(row.cuts).drum.cut();
    row.drum.strike((0.18 + 0.82 * Math.pow(v, 1.4)) * (1 + 0.035 * this.vary.next()), Number.isFinite(semis) ? semis : 0);
  }
  noteOff() {}
  allOff() { for (const r of this.rows) r.drum.end(); }
  activeCount() { let n = 0; for (const r of this.rows) if (r.drum.on) n++; return n; }
  /** @param {{L: Float64Array, R: Float64Array}[]} buses one for each bus number */
  renderTo(buses, n, at) {
    const rows = this.rows, g = this.volume;
    for (let i = at; i < at + n; i++) {
      if (this.bank) this.bank.next();
      for (let j = 0; j < rows.length; j++) {
        const r = rows[j], d = r.drum; if (!d.on) continue;
        d.next();
        const b = buses[r.bus]; b.L[i] += (d.m + d.s) * r.l * r.nl * g; b.R[i] += (d.m - d.s) * r.r * r.nr * g;
      }
    }
    return this.activeCount();
  }
  render(outL, outR, n, at) { const b = this.one || (this.one = { L: outL, R: outR }); b.L = outL; b.R = outR; const all = this.all || (this.all = [b, b, b, b]); return this.renderTo(all, n, at); }
}
