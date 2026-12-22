// The squelchy acid box (gear list no. 7): one wave, one diode-ladder filter, one envelope, accent
// and slide. Built from how the early-80s circuit is described and measured in print; no recordings.
//   [P] published measurement or circuit value   [E] chosen here, tune by ear   (sound/SOURCES.md)

import { OnePole, fall } from '../dsp/parts.js';
import { Halve, ShapedSaw } from '../dsp/waves.js';
import { DiodeLadder } from '../dsp/ladders.js';
import { MonoSynth, defaultsOf, hz, presetsOf, spread } from '../dsp/mono.js';

export const KNOBS = Object.freeze([
  { id: 'tune', label: 'TUNE', min: -12, max: 12, default: 0, unit: 'semitones' },
  { id: 'cutoff', label: 'CUTOFF', min: 0, max: 1, default: 0.35 },
  { id: 'resonance', label: 'RESONANCE', min: 0, max: 1, default: 0.7 },
  { id: 'amount', label: 'ENVELOPE', min: 0, max: 1, default: 0.5 },
  { id: 'decay', label: 'DECAY', min: 0, max: 1, default: 0.4 },
  { id: 'accent', label: 'ACCENT', min: 0, max: 1, default: 0.6 },
  { id: 'wave', label: 'WAVE', min: 0, max: 1, default: 0, ends: ['SAW', 'SQUARE'] },
  { id: 'volume', label: 'VOLUME', min: 0, max: 1, default: 0.8 },
]);
export const defaultParams = () => defaultsOf(KNOBS);

export const PRESETS = presetsOf(KNOBS, [
  { name: 'Rubber Worm', params: { cutoff: 0.3, resonance: 0.78, amount: 0.55, decay: 0.35, accent: 0.65, wave: 0, volume: 0.84 } },
  { name: 'Tin Whistle Goblin', params: { cutoff: 0.55, resonance: 1, amount: 0.6, decay: 0.2, accent: 0.9, wave: 0, volume: 0.77 } },
  { name: 'Hollow Log', params: { cutoff: 0.25, resonance: 0.45, amount: 0.4, decay: 0.3, accent: 0.5, wave: 1, volume: 0.73 } },
  { name: 'Slow Swamp', params: { cutoff: 0.12, resonance: 0.9, amount: 0.8, decay: 0.95, accent: 0.6, wave: 1, volume: 0.7 } },
  { name: 'Plain Bass', params: { cutoff: 0.45, resonance: 0.1, amount: 0.25, decay: 0.5, accent: 0.3, wave: 0, volume: 0.93 } },
  // The softer clips Jon found good (sound/softerMixes.js, round 2)
  { name: 'Round Pebble', params: { cutoff: 0.32, resonance: 0.62, amount: 0.58, decay: 0.42, accent: 0.75, wave: 0, volume: 0.84 } },
  { name: 'Yawning Worm', params: { cutoff: 0.34, resonance: 0.62, amount: 0.62, decay: 0.6, accent: 0.8, wave: 0, volume: 0.82 } },
]);

/** Notes played harder than this are accented. */
export const ACCENT_FROM = 0.9;

export class AcidBox extends MonoSynth {
  constructor(id, sampleRate) {
    super(id, sampleRate, KNOBS, 2);
    const sr = sampleRate;
    this.osc = new ShapedSaw();
    this.filter = new DiodeLadder(sr * 2, 92); // [P] the coupling capacitor in the resonance loop: 578 rad/s
    this.halve = new Halve();
    this.bass = new OnePole(sr, 47); // [P] 32 Hz comes out 5 dB down
    this.main = 0; this.rise = 0; this.loudEnv = 0; this.gate = 0; this.accented = false;
    this.cap = 0; this.punch = 0; this.pitch = 60;
    this.slideStep = 1 - fall(0.022, sr); // [P] 60 ms for a slide; [E] a capacitor curve, 93 % there by then
    this.loudFall = fall(1.75, sr); // [P] 3 to 4 s, read as twice the time constant
    this.accentFall = fall(0.1, sr); // [P] 200 ms, read the same way
    this.attackStep = 1 / (0.003 * sr); // [P] 3 ms
    this.riseStep = 1 - fall(0.0005, sr); // [E]
    this.punchStep = 1 - fall(47e3 * 0.033e-6, sr); // [P] 47k and 0.033 uF soften the accent's push
    this.capStep = 1 / (1e-6 * sr); // [P] 1 uF
    this.gateHold = Math.round(0.008 * sr); // [P] after the note: 8 ms as it was, 8 ms straight down
    this.snap();
  }

  settle() {
    const n = this.now;
    this.mainFall = fall(spread(0.1, 1, n.decay), this.sr); // [P] 200 ms to 2 s, read as twice the time constant
    // [P] At the most just short of whistling by itself (17 would). [E] the knob's curve.
    this.k = 16.4 * (1 - (1 - n.resonance) ** 2);
    // [E] The real circuit gets much quieter as it rings more. Most of that is given back here.
    this.after = 2.2 * (1 + 0.35 * this.k);
    this.base = Math.log2(spread(230, 2500, n.cutoff)); // [P] top ringing pitch about 2.5 kHz, [E] bottom
    this.sweep = 0.35 + 3.4 * n.amount; // [E] octaves; [P] never quite zero
    this.osc.square = n.wave;
    // [P] Uneven, and different from machine to machine and note to note. [E] these numbers.
    this.osc.set(0.57 - 0.05 * Math.max(0, Math.min(1, (this.pitch - 30) / 48)));
    // The accent circuit: 47k and a diode, then the second half of the resonance knob (100k) with a
    // 1 uF capacitor at its far end; the middle of the knob feeds the filter through 100k. [P]
    this.gIn = 1 / (47e3 + 100e3 * n.resonance);
    this.gCap = 1 / (1e3 + 99e3 * (1 - n.resonance));
  }

  begin(vel, legato) {
    this.accented = vel > ACCENT_FROM;
    if (legato) return; // slide: the pitch glides, no new envelope
    this.pitch = this.goal;
    if (this.gate > 0) this.loudEnv *= Math.min(1, this.gate / (this.gateHold * this.rel)); // no jump
    this.main = 1; this.gate = -1;
    if (this.loudEnv < 0.001) this.rise = 0;
    this.attack = true;
  }
  end() { this.gate = Math.round(2 * this.gateHold * this.rel); }

  silence() {
    this.main = 0; this.rise = 0; this.loudEnv = 0; this.gate = 0; this.attack = false; this.cap = 0; this.punch = 0;
    this.filter.clear(); this.halve.clear(); this.bass.clear();
  }

  // The accent's capacitor remembers earlier accents, so the box stays awake until it is empty.
  busy() { return this.gate !== 0 || this.cap > 0.004 || Math.abs(this.filter.y4) > 1e-4 && this.loudEnv > 0; }

  sample() {
    const sr = this.sr;
    this.pitch += (this.goal - this.pitch) * this.slideStep;
    this.main *= this.accented ? this.accentFall : this.mainFall;
    this.rise += (this.main - this.rise) * this.riseStep;

    const push = this.accented ? this.rise * this.now.accent : 0;
    const gc = this.gCap, gi = this.gIn;
    let mid = (push * gi + this.cap * gc) / (gi + gc + 1e-5);
    if (mid > push) mid = this.cap * gc / (gc + 1e-5); // the diode shuts
    this.cap += (mid - this.cap) * gc * this.capStep;
    this.punch += (push - this.punch) * this.punchStep;

    let gate = 1;
    if (this.gate > 0) {
      this.gate--;
      gate = Math.min(1, this.gate / (this.gateHold * this.rel));
      if (this.gate === 0) { this.loudEnv = 0; gate = 0; }
    }
    if (this.attack) {
      this.loudEnv += this.attackStep;
      if (this.loudEnv >= 1) { this.loudEnv = 1; this.attack = false; }
    } else this.loudEnv *= this.loudFall;

    // [E] octaves: the envelope lifts, and the more it lifts the lower it starts.
    const cut = Math.pow(2, this.base + this.sweep * (this.rise - 0.22) + 4.6 * mid);
    this.filter.tune(cut < 20000 ? cut : 20000);
    const dt = Math.min(0.2, hz(this.pitch + this.now.tune) / (2 * sr));
    const a = this.filter.run(this.osc.next(dt) * 0.35, this.k); // [E] how hard the filter is fed: fairly clean
    const b = this.filter.run(this.osc.next(dt) * 0.35, this.k);
    const v = this.bass.high(this.halve.next(a, b));
    return v * this.after * this.loudEnv * gate * (0.75 + 0.9 * this.punch + 0.9 * mid); // [E] accent up to about 7 dB
  }
}

// ---- The pattern: 16 steps, no sound in here ----

/** @typedef {{pitch:number, on:boolean, accent:boolean, slide:boolean, octave:number}} Step */

/** 16 empty steps. `slide` = glide from this step into the next one. */
export const emptySteps = (count = 16) => Array.from({ length: count }, () => ({ pitch: 36, on: false, accent: false, slide: false, octave: 0 }));

/**
 * Turns steps into notes with times.
 * @param {Step[]} steps
 * @param {{bpm:number, start?:number, bars?:number, gate?:number}} how `gate` = share of a step a note is held
 * @returns {{time:number, on:boolean, pitch:number, vel:number, slide:number}[]} in playing order
 */
export function timedNotes(steps, { bpm, start = 0, bars = 1, gate = 0.55 }) {
  const len = 60 / bpm / 4, total = steps.length * bars, out = [];
  const at = (i) => steps[i % steps.length];
  const pitchOf = (s) => s.pitch + 12 * (s.octave || 0);
  for (let i = 0; i < total; i++) {
    const s = at(i);
    if (!s.on) continue;
    const before = i > 0 ? at(i - 1) : null, next = i + 1 < total ? at(i + 1) : null;
    const slidIn = !!(before && before.on && before.slide), slidesOut = !!(next && next.on && s.slide);
    const pitch = pitchOf(s), time = start + i * len;
    out.push({ time, on: true, pitch, vel: s.accent ? 1 : 0.7, slide: slidIn ? 60 : 0 });
    if (slidIn && pitchOf(before) !== pitch) out.push({ time, on: false, pitch: pitchOf(before), vel: 0, slide: 0 });
    if (!slidesOut) out.push({ time: time + len * gate, on: false, pitch, vel: 0, slide: 0 });
  }
  return out;
}
