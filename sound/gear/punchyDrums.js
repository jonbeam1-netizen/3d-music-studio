// The punchy dance drum machine (gear list no. 2): electronic kick, snare, toms, rim and clap, and
// hats and cymbals that on the old machines were short, coarse recordings. No recordings are used
// here: the four metal sounds are worked out by maths once at the start, then stored as coarsely as
// the original did (6 bits, few samples a second) and played back through an electronic volume
// curve and filter. They are close in kind, not the same metal.
//   [P] published   [E] chosen here, tune by ear   (sound/SOURCES.md)
import { Noise, OnePole, Ringer, Svf, fall } from '../dsp/parts.js';
import { Edges } from '../dsp/waves.js';
import { Drum, DrumBox, SILENT, knobsOf } from '../dsp/drumBox.js';
import { spread } from '../dsp/mono.js';

export const DRUMS = Object.freeze([
  { id: 'kick', name: 'KICK', note: 36, knobs: ['tune', 'attack', 'decay'] },
  { id: 'snare', name: 'SNARE', note: 38, knobs: ['tune', 'tone', 'snap'] },
  { id: 'lowTom', name: 'LOW TOM', note: 45, knobs: ['tune', 'decay'] },
  { id: 'midTom', name: 'MID TOM', note: 47, knobs: ['tune', 'decay'] },
  { id: 'highTom', name: 'HIGH TOM', note: 50, knobs: ['tune', 'decay'] },
  { id: 'rim', name: 'RIM', note: 37, knobs: [] },
  { id: 'clap', name: 'CLAP', note: 39, knobs: [] },
  { id: 'closedHat', name: 'CLOSED HAT', note: 42, knobs: ['decay'] },
  { id: 'openHat', name: 'OPEN HAT', note: 46, knobs: ['decay'] },
  { id: 'crash', name: 'CRASH', note: 49, knobs: ['tune'] },
  { id: 'ride', name: 'RIDE', note: 51, knobs: ['tune'] },
]);
export const KNOBS = knobsOf(DRUMS);
export const defaultParams = () => Object.fromEntries(KNOBS.map((k) => [k.id, k.default]));
const kit = (name, params) => ({ name, params: { ...defaultParams(), ...params } });
export const PRESETS = Object.freeze([
  kit('Straight Out Of The Box', {}),
  kit('Basement Thump', { 'kick.decay': 0.75, 'kick.attack': 0.25, 'kick.tune': 0.6, 'snare.snap': 0.35, 'closedHat.decay': 0.3, 'openHat.decay': 0.4 }),
  kit('Hard Floor', { 'kick.decay': 0.35, 'kick.attack': 0.95, 'kick.tune': 0.25, 'snare.tune': 0.65, 'snare.tone': 0.7, 'snare.snap': 0.75, 'closedHat.decay': 0.25 }),
  kit('Loose Metal', { 'openHat.decay': 0.95, 'closedHat.decay': 0.7, 'crash.tune': 0.35, 'ride.tune': 0.3, 'snare.tone': 0.8 }),
  kit('Low Toms', { 'lowTom.tune': 0.15, 'midTom.tune': 0.2, 'highTom.tune': 0.25, 'lowTom.decay': 0.8, 'midTom.decay': 0.8, 'highTom.decay': 0.8, 'kick.decay': 0.6 }),
]);

/** [P] A running triangle bent towards a sine by overdriving it: some odd overtones stay. */
class Bent {
  constructor(sr) { this.sr = sr; this.p = 0; }
  next(freq) {
    let p = this.p + freq / this.sr;
    if (p >= 1) p -= 1;
    this.p = p;
    const q = p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4;
    return Math.tanh(1.7 * q) * 1.0692; // [E] how far it is bent
  }
}

class Kick extends Drum {
  constructor(sr, noise) { super(sr); this.noise = noise; this.osc = new Bent(sr); this.lp = new OnePole(sr, 2600); this.lp2 = new OnePole(sr, 5000); this.fUp = 1 - fall(0.0004, sr); this.fClick = fall(0.0055, sr); }
  begin() { this.osc.p = 0; this.bend = 1; this.amp = 0; this.gone = 0; this.click = this.hit; }
  next(p) {
    const sr = this.sr;
    // [P] The original's tune knob sets how long the pitch falls, not the pitch itself.
    // [E] 49 Hz at rest, starting five times higher, falling within 9 to 55 ms.
    if ((this.t & 15) === 0) { this.fBend = fall(spread(0.009, 0.055, p.tune), sr); this.dGone = 1 / (sr * spread(0.05, 0.42, p.decay)); }
    this.bend *= this.fBend;
    const body = this.osc.next(49 * this.semis * (1 + 4.2 * this.bend));
    this.amp += (1 - this.amp) * this.fUp;
    if (this.t > sr * 0.03) this.gone += this.dGone; // [E] first full, then falling
    const env = this.amp * Math.exp(-this.gone) * this.hit;
    // [P] A short pulse and dulled noise with their own quick envelope. Sizes are [E].
    this.click *= this.fClick;
    const pulse = this.t < sr * 0.0007 ? 1.6 : 0;
    const c = this.lp2.low(pulse + this.lp.low(this.noise.next()) * 1.5) * this.click * p.attack * 1.1;
    if (++this.t > sr * 0.04 && env < SILENT) this.on = false;
    return Math.tanh((body * env + c) * 1.15);
  }
}

class Snare extends Drum {
  constructor(sr, noise) {
    super(sr); this.noise = noise; this.a = new Bent(sr); this.b = new Bent(sr);
    this.lp = new Svf(sr, 7000, 0.7); this.hp = new Svf(sr, 2200, 0.7);
    this.fBend = fall(0.011, sr); this.f1 = fall(0.062, sr); this.f2 = fall(0.036, sr); this.fNoise = fall(0.022, sr);
  }
  begin() { this.a.p = 0; this.b.p = 0; this.bend = 1; this.e1 = this.hit; this.e2 = this.hit; this.n1 = this.hit; this.n2 = this.hit; }
  next(p) {
    const sr = this.sr;
    if ((this.t & 15) === 0) { this.lp.set(spread(4500, 11000, p.tone), 0.8); this.tune = Math.pow(2, (p.tune - 0.5) * 0.9) * this.semis; this.fWires = fall(spread(0.045, 0.16, p.tone), sr); }
    // [P] two bent oscillators with a pitch envelope and separate fading. All numbers [E].
    this.bend *= this.fBend; this.e1 *= this.f1; this.e2 *= this.f2;
    const f = this.tune * (1 + 0.75 * this.bend);
    const body = this.a.next(186 * f) * this.e1 * 0.75 + this.b.next(331 * f) * this.e2 * 0.55;
    // [P] one noise, dulled; one part goes on as it is, the other through a high-pass with its own curve.
    this.n1 *= this.fNoise; this.n2 *= this.fWires;
    this.lp.run(this.noise.next()); this.hp.run(this.lp.low);
    const wires = this.lp.low * this.n1 * 0.45 + this.hp.high * this.n2 * 0.95;
    if (++this.t > sr * 0.02 && this.n2 < SILENT && this.e1 < SILENT) this.on = false;
    return Math.tanh(body + wires * (0.12 + 1.35 * p.snap)) * 0.95;
  }
}

/** Three bent oscillators over each other; the upper two die sooner. A breath of noise on the hit. */
class Tom extends Drum {
  constructor(sr, noise, freq, tau) {
    super(sr); this.noise = noise; this.freq = freq; this.tau = tau;
    this.a = new Bent(sr); this.b = new Bent(sr); this.c = new Bent(sr); this.lp = new OnePole(sr, 2200); this.fBend = fall(0.045, sr); this.fNoise = fall(0.028, sr);
  }
  begin() { this.a.p = 0; this.b.p = 0; this.c.p = 0; this.bend = 1; this.e = this.hit; this.e2 = this.hit; this.n = this.hit; }
  next(p) {
    const sr = this.sr;
    if ((this.t & 15) === 0) {
      const long = this.tau * spread(0.45, 2.1, p.decay); // [E]
      this.f1 = fall(long, sr); this.f2 = fall(long * 0.4, sr); this.tune = this.freq * Math.pow(2, (p.tune - 0.5) * 1.1) * this.semis;
    }
    this.bend *= this.fBend; // 45 ms, [E], published advice: a pitch fall of 100 to 200 ms in all
    const f = this.tune * (1 + 0.7 * this.bend); // [E]
    this.e *= this.f1; this.e2 *= this.f2; this.n *= this.fNoise;
    const v = this.a.next(f) * this.e * 0.75 + (this.b.next(f * 1.5) * 0.3 + this.c.next(f * 2.77) * 0.17) * this.e2 + this.lp.low(this.noise.next()) * this.n * 0.45;
    if (++this.t > sr * 0.02 && this.e < SILENT) this.on = false;
    return v;
  }
}

class Rim extends Drum {
  constructor(sr) { super(sr); this.a = new Ringer(sr); this.b = new Ringer(sr); this.c = new Ringer(sr); this.hp = new Svf(sr, 320, 0.8); }
  next() {
    if (this.t === 0) { this.a.set(222 * this.semis, 0.009); this.b.set(498 * this.semis, 0.008); this.c.set(1010 * this.semis, 0.006); } // [E]
    const k = this.t === 0 ? this.hit : 0;
    this.hp.run(Math.tanh((this.a.next(k) * 0.6 + this.b.next(k) + this.c.next(k)) * 3));
    if (++this.t > this.sr * 0.01 && this.a.level() < SILENT) this.on = false;
    return this.hp.high * 0.62;
  }
}

class Clap extends Drum {
  constructor(sr, noise) { super(sr); this.noise = noise; this.bp = new Svf(sr, 1150, 1.5); this.hp = new OnePole(sr, 650); }
  begin() { this.env = 0; this.room = 0; }
  next() {
    // Noise in a band, four quick hands and a dark tail. All numbers [E].
    const gap = Math.round(this.sr * 0.0098);
    if (this.t % gap === 0 && this.t <= gap * 3) this.env = this.hit;
    if (this.t === gap * 3) this.room = this.hit * 0.42;
    this.env *= fall(this.t < gap * 3 ? 0.0045 : 0.014, this.sr);
    this.room *= fall(0.085, this.sr);
    this.bp.run(this.noise.next());
    const v = this.hp.high(this.bp.band) * (this.env + this.room);
    if (++this.t > this.sr * 0.05 && this.room < SILENT) this.on = false;
    return v * 2.5;
  }
}

/**
 * One coarse "recording" of struck metal, worked out: many tones that do not fit together, some hiss,
 * evened out in loudness as the makers did before storing it, then rounded to 6 bits [P].
 */
function metal({ seconds, rate, low, high, tones, hiss, bright, seed }) {
  const n = Math.round(seconds * rate), x = new Float64Array(n), noise = new Noise(seed), rnd = () => noise.next() * 0.5 + 0.5;
  for (let i = 0; i < 9; i++) rnd();
  for (let k = 0; k < tones; k++) {
    const f = low * Math.pow(high / low, (k + rnd()) / tones), w = 2 * Math.PI * f / rate;
    const r = Math.exp(-1 / (rate * seconds * (0.25 + 0.6 * rnd()) * Math.pow(low / f, 0.25))), c = r * Math.cos(w), s = r * Math.sin(w);
    let a = Math.pow(f / low, bright) * (0.4 + rnd()), b = 0;
    if (rnd() < 0.5) a = -a;
    for (let i = 0; i < n; i++) { x[i] += b; const t = a * c - b * s; b = a * s + b * c; a = t; }
  }
  let size = 0;
  for (let i = 0; i < n; i++) size += x[i] * x[i];
  size = Math.sqrt(size / n) * 1.6;
  let last = 0, level = size;
  for (let i = 0; i < n; i++) {
    const h = noise.next(), v = x[i] + (h - last * 0.6) * size * hiss * Math.exp(-2.5 * i / n);
    last = h;
    level += 0.002 * (Math.abs(v) - level);
    const y = Math.max(-1, Math.min(1, v / (level * 3.4 + 1e-9))) * Math.min(1, 12 * (1 - i / n));
    x[i] = Math.round(y * 31) / 31;
  }
  return { x, rate };
}
// [E] Speeds: one source says 18 kHz, which is too dull for these hats, so 30 kHz is our choice.
const CLOSED = metal({ seconds: 0.3, rate: 30000, low: 3100, high: 14000, tones: 26, hiss: 0.9, bright: 0.5, seed: 77 });
const OPEN = metal({ seconds: 1.05, rate: 30000, low: 2900, high: 14200, tones: 34, hiss: 0.6, bright: 0.45, seed: 4242 });
const CRASH = metal({ seconds: 1.5, rate: 24000, low: 420, high: 11500, tones: 48, hiss: 1.1, bright: 0.15, seed: 90210 });
const RIDE = metal({ seconds: 1.5, rate: 24000, low: 610, high: 11000, tones: 30, hiss: 0.35, bright: 0.12, seed: 1711 });

/** Plays a coarse recording: each stored value is held until the next one, with exact edges. */
class Player extends Edges {
  constructor(sr) { super(); this.sr = sr; this.rec = CLOSED; this.p = 0; this.v = 0; }
  start(rec) { this.rec = rec; this.p = -1e-9; }
  next(speed) {
    const { x, rate } = this.rec, d = rate * speed / this.sr, was = Math.floor(this.p);
    this.p += d;
    for (let i = was + 1; i <= this.p; i++) {
      const v = i < x.length ? x[i] : 0;
      if (v !== this.v) { this.step(Math.min(1, (this.p - i) / d), v - this.v); this.v = v; }
    }
    return this.pass(this.v);
  }
}

/** [P] Both hats share one player, so each cuts the other off. */
class Hats extends Drum {
  constructor(sr) { super(sr); this.play = new Player(sr); this.hp = new Svf(sr, 5200, 0.8); this.lp = new OnePole(sr, 15000); this.open = false; this.env = 0; }
  begin() { this.open = this.row.id === 'openHat'; this.play.start(this.open ? OPEN : CLOSED); this.rise = 0; }
  next(p) {
    const sr = this.sr;
    this.rise += (1 - this.rise) * 0.08; // half a millisecond: no click when one cuts the other
    if (this.t === 0) this.env = this.hit;
    this.env *= fall(this.open ? spread(0.045, 0.4, p.decay) : spread(0.012, 0.075, p.decay), sr); // [E]
    this.hp.run(this.play.next(this.semis));
    if (++this.t > 64 && this.env < SILENT) this.on = false;
    return this.lp.low(this.hp.high) * this.env * this.rise * 1.15;
  }
}

class Cymbal extends Drum {
  constructor(sr, rec, tau, low, gain) { super(sr); this.rec = rec; this.tau = tau; this.gain = gain; this.play = new Player(sr); this.hp = new Svf(sr, low, 0.7); }
  begin() { this.play.start(this.rec); this.env = this.hit; this.rise = 0; }
  next(p) {
    this.rise += (1 - this.rise) * 0.08;
    this.env *= fall(this.tau, this.sr);
    this.hp.run(this.play.next(Math.pow(2, (p.tune - 0.5) * 1.2) * this.semis)); // [P] tune = speed, [E] range
    if (++this.t > 64 && (this.env < SILENT || this.play.p > this.rec.x.length + 4)) this.on = false;
    return this.hp.high * this.env * this.rise * this.gain;
  }
}

export class PunchyDrums extends DrumBox {
  /** @param {string} id @param {number} sampleRate */
  constructor(id, sampleRate) {
    const sr = sampleRate, n = (i) => new Noise(0x2345671 + i * 7919), hats = new Hats(sr);
    super(id, sr, DRUMS, defaultParams(), {
      kick: new Kick(sr, n(1)), snare: new Snare(sr, n(2)),
      lowTom: new Tom(sr, n(3), 82, 0.17), midTom: new Tom(sr, n(4), 123, 0.145), highTom: new Tom(sr, n(5), 168, 0.12), // [E]
      rim: new Rim(sr), clap: new Clap(sr, n(6)), closedHat: hats, openHat: hats,
      crash: new Cymbal(sr, CRASH, 0.5, 700, 0.85), ride: new Cymbal(sr, RIDE, 0.55, 1100, 0.62), // [E]
    }, 0.75); // as loud as the boomy one
  }
}
