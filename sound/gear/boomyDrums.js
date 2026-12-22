// The boomy drum machine (gear list no. 1): 16 all-electronic drums, built after how the circuits
// of the early-80s classic are described in print. No recordings are used.
//
// Where the numbers come from (details and links in sound/SOURCES.md):
//   [P] published circuit study   [S] service notes or a secondhand list   [E] chosen here, tune by ear
//
// The outside of this class is the same as Wavehouse's own instruments (noteOn, render, setParam,
// load, allOff, activeCount), so it can later run inside Wavehouse's sound thread.

import { Noise, OnePole, Pulse, Ringer, Svf, fall } from '../dsp/parts.js';

/** Order on the machine. `note` is the usual drum note number, so songs and pads agree. */
export const DRUMS = Object.freeze([
  { id: 'kick', name: 'KICK', note: 36, knobs: ['tone', 'decay'] },
  { id: 'snare', name: 'SNARE', note: 38, knobs: ['tone', 'snap', 'decay'] },
  { id: 'lowTom', name: 'LOW TOM', note: 45, knobs: ['tune', 'decay'] },
  { id: 'midTom', name: 'MID TOM', note: 47, knobs: ['tune', 'decay'] },
  { id: 'highTom', name: 'HIGH TOM', note: 50, knobs: ['tune', 'decay'] },
  { id: 'lowConga', name: 'LOW CONGA', note: 64, knobs: ['tune', 'decay'] },
  { id: 'midConga', name: 'MID CONGA', note: 63, knobs: ['tune', 'decay'] },
  { id: 'highConga', name: 'HIGH CONGA', note: 62, knobs: ['tune', 'decay'] },
  { id: 'rim', name: 'RIM', note: 37, knobs: [] },
  { id: 'claves', name: 'CLAVES', note: 75, knobs: [] },
  { id: 'clap', name: 'CLAP', note: 39, knobs: ['tone', 'decay'] },
  { id: 'shaker', name: 'SHAKER', note: 70, knobs: [] },
  { id: 'cowbell', name: 'COWBELL', note: 56, knobs: [] },
  { id: 'cymbal', name: 'CYMBAL', note: 49, knobs: ['tone', 'decay'] },
  { id: 'openHat', name: 'OPEN HAT', note: 46, knobs: ['tone', 'decay'] },
  { id: 'closedHat', name: 'CLOSED HAT', note: 42, knobs: ['tone', 'decay'] },
]);

/** Every knob, 0..1: '<drum>.level' for all, plus the drum's own. */
export function defaultParams() {
  const out = {};
  for (const d of DRUMS) {
    out[d.id + '.level'] = 0.8;
    for (const k of d.knobs) out[d.id + '.' + k] = 0.5;
  }
  out.volume = 0.8;
  return out;
}

const SILENT = 2e-5;
const between = (a, b, k) => a * Math.pow(b / a, k);

/** What every drum shares: on/off, how hard it was hit, its place left to right. */
class Voice {
  constructor(sr) { this.sr = sr; this.on = false; this.hit = 1; this.t = 0; this.l = 1; this.r = 1; this.semis = 1; }
  start(hit, pan, semis) {
    this.hit = hit; this.t = 0; this.on = true;
    this.l = pan > 0 ? 1 - pan : 1;
    this.r = pan < 0 ? 1 + pan : 1;
    this.semis = Math.pow(2, semis / 12);
    this.begin();
  }
  begin() {}
}

class Kick extends Voice {
  constructor(sr) {
    super(sr);
    this.ring = new Ringer(sr);
    this.tone = new OnePole(sr, 1000);
    this.dc = new OnePole(sr, 12);
    this.amp = 0;
    this.shape = 0;
  }
  begin() { this.shape = 0; }
  next(p) {
    const ms = (this.t / this.sr) * 1000;
    // [P] A 1 ms push. Its edges start the ringing: up, then down again a little weaker.
    const down = Math.round(this.sr * 0.001);
    let kick = 0;
    if (this.t === 0) { kick = this.hit; this.shape = this.hit; }
    if (this.t === down) { kick = -0.45 * this.hit; this.shape = -0.35; }
    // [P] After the attack a second, softer push hands over to the low pitch without a gap.
    if (this.t === Math.round(this.sr * 0.006)) kick = 0.55 * this.hit;
    this.shape *= fall(this.t < down ? 0.0006 : 0.0009, this.sr);
    // [P] 49.5 Hz at rest, more than an octave higher for the first 6 ms (exact height [E]), and a
    // few Hz up while it is loud: that is the falling "sigh" of a long boom.
    const sigh = 6.5 * Math.min(1, this.amp * 1.1);
    const freq = (ms < 6 ? 130 : 49.5 + sigh) * this.semis;
    this.ring.set(freq, between(0.045, 0.95, p.decay)); // [E] range
    const body = this.ring.next(kick);
    this.amp += (Math.abs(body) > this.amp ? 0.05 : 0.0008) * (Math.abs(body) - this.amp);
    if ((this.t & 31) === 0) this.tone.set(between(180, 6000, p.tone)); // [E] range
    const v = this.tone.low(body + this.shape * 0.5);
    if (++this.t > this.sr * 0.02 && this.ring.level() < SILENT) this.on = false;
    return this.dc.high(v) * 1.15;
  }
}

class Snare extends Voice {
  constructor(sr, noise) {
    super(sr);
    this.noise = noise;
    this.lo = new Ringer(sr); this.hi = new Ringer(sr);
    this.hp = new Svf(sr, 1800, 0.7); // [E]
  }
  begin() { this.env = this.hit; }
  next(p) {
    if (this.t === 0) {
      // [S] 173 and 336 Hz with Q 16.3 and 9.9: the later circuit drawing. Real ones vary a lot.
      this.lo.set(173.3 * this.semis, 16.3 / (Math.PI * 173.3));
      this.hi.set(336 * this.semis, 9.9 / (Math.PI * 336));
    }
    const kick = this.t === 0 ? this.hit : 0;
    const body = this.lo.next(kick) * (1.15 - p.tone * 0.8) + this.hi.next(kick) * (0.35 + p.tone * 0.8);
    this.hp.run(this.noise.next());
    this.env *= fall(between(0.0275, 0.11, p.decay), this.sr); // [E]
    if (++this.t > this.sr * 0.02 && this.env < SILENT && this.lo.level() < SILENT) this.on = false;
    return body * 0.62 + this.hp.high * this.env * p.snap * 1.1;
  }
}

/** Toms and congas: the same circuit; toms add a soft rumble that sounds like a room. */
class Tom extends Voice {
  constructor(sr, noise, freq, tau, rumble) {
    super(sr);
    this.noise = noise; this.freq = freq; this.tau = tau; this.rumble = rumble;
    this.ring = new Ringer(sr);
    this.lp = new OnePole(sr, 500);
    this.lp2 = new OnePole(sr, 900);
  }
  begin() { this.env = this.hit; this.bend = 1; }
  next(p) {
    const kick = this.t === 0 ? this.hit : 0;
    this.bend *= fall(0.03, this.sr);
    const tune = Math.pow(2, (p.tune - 0.5) * 0.7); // [E] about 4 semitones each way
    const long = between(0.5, 2, p.decay);
    this.ring.set(this.freq * tune * this.semis * (1 + 0.09 * this.bend * this.hit), this.tau * long); // [S] pitch, [E] bend
    let v = this.ring.next(kick);
    if (this.rumble > 0) {
      this.env *= fall(0.13 * long, this.sr);
      v += this.lp2.low(this.lp.low(this.noise.next())) * this.env * this.rumble;
    }
    if (++this.t > this.sr * 0.02 && this.ring.level() < SILENT && (this.rumble === 0 || this.env < SILENT)) this.on = false;
    return v * 0.85;
  }
}

class Rim extends Voice {
  constructor(sr) { super(sr); this.a = new Ringer(sr); this.b = new Ringer(sr); this.hp = new Svf(sr, 480, 0.8); }
  next() {
    if (this.t === 0) { this.a.set(455 * this.semis, 0.006); this.b.set(1667 * this.semis, 0.0045); } // [S] pitch, [E] time
    const kick = this.t === 0 ? this.hit : 0;
    const v = this.a.next(kick) * 0.7 + this.b.next(kick);
    this.hp.run(Math.tanh(v * 2.6));
    if (++this.t > this.sr * 0.01 && this.a.level() < SILENT) this.on = false;
    return this.hp.high * 0.7;
  }
}

class Claves extends Voice {
  constructor(sr) { super(sr); this.a = new Ringer(sr); }
  next() {
    if (this.t === 0) this.a.set(2500 * this.semis, 0.011); // [S] pitch, [E] time
    const v = this.a.next(this.t === 0 ? this.hit : 0);
    if (++this.t > this.sr * 0.01 && this.a.level() < SILENT) this.on = false;
    return v * 0.8;
  }
}

class Clap extends Voice {
  constructor(sr, noise) { super(sr); this.noise = noise; this.bp = new Svf(sr, 1050, 2.2); this.hp = new OnePole(sr, 500); }
  begin() { this.env = 0; this.room = 0; }
  next(p) {
    if ((this.t & 31) === 0) this.bp.set(between(700, 1575, p.tone), 2.2); // [E]
    // [S] noise through a band filter, a few quick saw-shaped bursts, then a tail. Times are [E].
    const gap = Math.round(this.sr * 0.0105);
    if (this.t % gap === 0 && this.t <= gap * 3) this.env = this.hit;
    if (this.t === gap * 2) this.room = this.hit * 0.5;
    this.env *= fall(this.t < gap * 3 ? 0.0042 : 0.02, this.sr);
    this.room *= fall(between(0.04, 0.18, p.decay), this.sr);
    this.bp.run(this.noise.next());
    const v = this.hp.high(this.bp.band) * (this.env + this.room);
    if (++this.t > this.sr * 0.05 && this.room < SILENT) this.on = false;
    return v * 2.6;
  }
}

class Shaker extends Voice {
  constructor(sr, noise) { super(sr); this.noise = noise; this.hp = new Svf(sr, 5200, 0.9); }
  begin() { this.env = 0; }
  next() {
    // [S] white noise, high part only, swelling before it falls. Times are [E].
    const rise = this.sr * 0.012;
    if (this.t < rise) this.env = this.hit * (this.t / rise) ** 2;
    else this.env *= fall(0.012, this.sr);
    this.hp.run(this.noise.next());
    if (++this.t > rise && this.env < SILENT) this.on = false;
    return this.hp.high * this.env * 0.7;
  }
}

/** [P] The six on/off waves that cowbell, cymbal and both hats share. They never stop running. */
class Bank {
  constructor(sr) {
    this.o = [205.3, 369.6, 304.4, 522.7, 800, 540].map((f, i) => new Pulse(sr, f, 0.4798, (i * 0.37) % 1));
    this.high = 0; this.low = 0; this.sum = 0;
  }
  next() {
    const o = this.o;
    const a = o[0].next() + o[1].next() + o[2].next() + o[3].next();
    this.high = o[4].next(); this.low = o[5].next();
    this.sum = (a + this.high + this.low) / 6;
  }
}

/** [P] The metal drums' loudness circuit also bends the wave: one side is squashed. */
const swing = (v, env) => { const d = v * 3; return env * (d > 0 ? d / (1 + 0.35 * d) : d / (1 - 1.1 * d)); };

class Cowbell extends Voice {
  constructor(sr, bank) { super(sr); this.bank = bank; this.bp = new Svf(sr, 2640, 1); }
  begin() { this.a = this.hit * 0.6; this.b = this.hit * 0.4; }
  next() {
    // [P] 800 and 540 Hz. A sharp hit, then a longer tail; filter and times are [E].
    this.a *= fall(0.012, this.sr); this.b *= fall(0.11, this.sr);
    this.bp.run((this.bank.high + this.bank.low) * 0.5);
    if (++this.t > this.sr * 0.02 && this.b < SILENT) this.on = false;
    return this.bp.band * (this.a + this.b) * 1.7;
  }
}

class Cymbal extends Voice {
  constructor(sr, metal) {
    super(sr); this.metal = metal;
    this.h1 = new Svf(sr, 2600, 0.7); this.h2 = new Svf(sr, 6500, 0.8); this.h3 = new Svf(sr, 10500, 1.6);
  }
  begin() { this.a = this.hit; this.b = this.hit; this.c = this.hit; }
  next(p) {
    // [P] Bands around 3440 and 7100 Hz, three loudness curves, a top filter at 10500 Hz. Times [E].
    const long = between(0.18, 0.95, p.decay);
    this.a *= fall(long * 0.55, this.sr); this.b *= fall(long, this.sr); this.c *= fall(0.05, this.sr);
    this.h1.run(swing(this.metal.b1, this.a));
    this.h2.run(swing(this.metal.b2, this.c));
    this.h3.run(swing(this.metal.b2, this.b));
    if (++this.t > this.sr * 0.05 && this.b < SILENT) this.on = false;
    return (this.h1.high * (0.95 - 0.55 * p.tone) + this.h2.high * 0.8 + this.h3.high * (0.35 + 1.1 * p.tone)) * 1.6;
  }
}

class Hat extends Voice {
  constructor(sr, metal, open) { super(sr); this.metal = metal; this.open = open; this.hp = new Svf(sr, 8000, 0.9); this.cut = false; }
  begin() { this.env = this.hit; this.cut = false; }
  next(p) {
    const tau = this.cut ? 0.004 : this.open ? between(0.05, 0.42, p.decay) : between(0.011, 0.044, p.decay); // [E]
    if ((this.t & 31) === 0) this.hp.set(between(6000, 10667, p.tone), 0.9);
    this.env *= fall(tau, this.sr);
    this.hp.run(swing(this.metal.b2, this.env));
    if (++this.t > 64 && this.env < SILENT) this.on = false;
    return this.hp.high * 2.9;
  }
}

export class BoomyDrums {
  /** @param {string} id @param {number} sampleRate */
  constructor(id, sampleRate) {
    const sr = sampleRate;
    this.id = id; this.sr = sr; this.panEven = false; this.problems = 0;
    this.bank = new Bank(sr);
    this.bp1 = new Svf(sr, 3440, 3); this.bp2 = new Svf(sr, 7100, 3); // [P] centres, [E] width
    this.metal = { b1: 0, b2: 0 };
    const n = (i) => new Noise(0x1234567 + i * 7919);
    const v = {
      kick: new Kick(sr), snare: new Snare(sr, n(1)),
      lowTom: new Tom(sr, n(2), 90, 0.13, 0.5), midTom: new Tom(sr, n(3), 135, 0.105, 0.5), highTom: new Tom(sr, n(4), 185, 0.085, 0.5),
      lowConga: new Tom(sr, n(5), 185, 0.075, 0), midConga: new Tom(sr, n(6), 250, 0.06, 0), highConga: new Tom(sr, n(7), 400, 0.045, 0),
      rim: new Rim(sr), claves: new Claves(sr), clap: new Clap(sr, n(8)), shaker: new Shaker(sr, n(9)),
      cowbell: new Cowbell(sr, this.bank), cymbal: new Cymbal(sr, this.metal),
      openHat: new Hat(sr, this.metal, true), closedHat: new Hat(sr, this.metal, false),
    };
    this.params = defaultParams();
    /** One row per drum: its voice, its knobs as set and as they glide. */
    this.rows = DRUMS.map((d) => ({ id: d.id, voice: v[d.id], set: {}, now: { level: 0 } }));
    this.byNote = new Map(DRUMS.map((d, i) => [d.note, this.rows[i]]));
    this.byId = new Map(DRUMS.map((d, i) => [d.id, this.rows[i]]));
    this.volume = 0;
    for (const key of Object.keys(this.params)) this.setParam(key, this.params[key]);
    this.snap();
  }

  /** Jump all gliding knobs to where they are set. */
  snap() { for (const r of this.rows) Object.assign(r.now, r.set); this.volume = this.params.volume; }

  /** @param {{params?: Record<string, number>}} track @param {boolean} snap */
  load(track, snap) {
    if (track && track.params) for (const k of Object.keys(track.params)) this.setParam(k, track.params[k]);
    if (snap) this.snap();
  }

  setParam(id, value) {
    if (!Number.isFinite(value) || !(id in this.params)) return;
    const v = Math.max(0, Math.min(1, value));
    this.params[id] = v;
    const dot = id.indexOf('.');
    if (dot > 0) this.byId.get(id.slice(0, dot)).set[id.slice(dot + 1)] = v;
  }

  noteOn(pitch, vel, pan, rel, slide, semis) {
    const row = this.byNote.get(pitch);
    if (!row) return;
    // [P] The accent pushes with 4 to 14 volts: a soft hit still has about a third of the force.
    const hit = 0.29 + 0.71 * Math.max(0, Math.min(1, vel));
    row.voice.start(hit, Math.max(-1, Math.min(1, pan || 0)), Number.isFinite(semis) ? semis : 0);
    if (row.id === 'closedHat') this.byId.get('openHat').voice.cut = true;
  }

  noteOff() {}

  allOff() { for (const r of this.rows) r.voice.on = false; }

  activeCount() { let n = 0; for (const r of this.rows) if (r.voice.on) n++; return n; }

  /** Adds `n` samples to both channels from place `at`. @returns {number} drums still sounding */
  render(outL, outR, n, at) {
    const rows = this.rows;
    const glide = 1 - fall(0.008, this.sr);
    // The knobs glide a little every 16 samples, so turning one never crackles.
    for (let i = 0; i < n; i++) {
      if ((i & 15) === 0) {
        const g = Math.min(1, glide * 16);
        for (const r of rows) for (const k in r.set) r.now[k] += (r.set[k] - r.now[k]) * g;
        this.volume += (this.params.volume - this.volume) * g;
      }
      this.bank.next();
      this.bp1.run(this.bank.sum); this.bp2.run(this.bank.sum);
      this.metal.b1 = this.bp1.band; this.metal.b2 = this.bp2.band;
      let L = 0; let R = 0;
      for (let j = 0; j < rows.length; j++) {
        const r = rows[j];
        if (!r.voice.on) continue;
        const v = r.voice.next(r.now) * r.now.level * r.now.level;
        L += v * r.voice.l; R += v * r.voice.r;
      }
      outL[at + i] += L * this.volume;
      outR[at + i] += R * this.volume;
    }
    return this.activeCount();
  }
}
