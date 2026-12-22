// The fat wooden synth (gear list no. 8): three oscillators into a transistor ladder, one note at a
// time, lowest key wins. Built from published specifications and circuit descriptions; no recordings.
//   [P] published   [E] chosen here, tune by ear   (sound/SOURCES.md)

import { Noise, OnePole, fall } from '../dsp/parts.js';
import { Halve, Osc } from '../dsp/waves.js';
import { TransistorLadder } from '../dsp/ladders.js';
import { Drift, Envelope, MonoSynth, defaultsOf, hz, presetsOf, spread } from '../dsp/mono.js';

const RANGES = Object.freeze(['LOW', "32'", "16'", "8'", "4'", "2'"]);
const WAVES = Object.freeze(['TRIANGLE', 'SHARK', 'SAW', 'SQUARE', 'WIDE', 'NARROW']);
const pick = (id, label, steps, def) => ({ id, label, min: 0, max: steps.length - 1, default: def, steps });
const knob = (id, label, def, min = 0, max = 1, unit) => ({ id, label, min, max, default: def, ...(unit ? { unit } : {}) });
const OFF_ON = Object.freeze(['OFF', 'ON']);

export const KNOBS = Object.freeze([
  knob('tune', 'TUNE', 0, -2.5, 2.5, 'semitones'),
  knob('glide', 'GLIDE', 0),
  pick('range1', 'RANGE 1', RANGES, 2), pick('wave1', 'WAVE 1', WAVES, 2), knob('level1', 'LEVEL 1', 0.7),
  pick('range2', 'RANGE 2', RANGES, 2), pick('wave2', 'WAVE 2', WAVES, 2), knob('level2', 'LEVEL 2', 0.6), knob('tune2', 'TUNE 2', 0.06, -7, 7, 'semitones'),
  pick('range3', 'RANGE 3', RANGES, 1), pick('wave3', 'WAVE 3', ['TRIANGLE', 'FALLING SAW', 'SAW', 'SQUARE', 'WIDE', 'NARROW'], 2), knob('level3', 'LEVEL 3', 0.4), knob('tune3', 'TUNE 3', -0.05, -7, 7, 'semitones'),
  pick('keys3', 'KEYS PLAY 3', OFF_ON, 1),
  knob('noise', 'NOISE', 0), pick('pink', 'NOISE COLOUR', ['WHITE', 'PINK'], 0),
  knob('drive', 'DRIVE', 0.25),
  knob('cutoff', 'CUTOFF', 0.4), knob('resonance', 'RESONANCE', 0.2), knob('amount', 'ENVELOPE', 0.5),
  pick('track', 'KEYS TO FILTER', ['0', '1/3', '2/3', 'FULL'], 1),
  knob('attack', 'FILTER ATTACK', 0), knob('decay', 'FILTER DECAY', 0.5), knob('sustain', 'FILTER SUSTAIN', 0.2),
  knob('loudAttack', 'LOUD ATTACK', 0.05), knob('loudDecay', 'LOUD DECAY', 0.5), knob('loudSustain', 'LOUD SUSTAIN', 0.8),
  pick('release', 'DECAY AFTER KEY', OFF_ON, 0),
  knob('wheel', 'WHEEL', 0), pick('wheelPitch', 'WHEEL TO PITCH', OFF_ON, 1), pick('wheelFilter', 'WHEEL TO FILTER', OFF_ON, 0),
  knob('drift', 'AGE', 0.3),
  knob('volume', 'VOLUME', 0.8),
]);
export const defaultParams = () => defaultsOf(KNOBS);

export const PRESETS = presetsOf(KNOBS, [
  { name: 'Oak Bass', params: { range1: 2, range2: 2, range3: 1, wave1: 2, wave2: 2, wave3: 2, cutoff: 0.3, resonance: 0.25, amount: 0.55, decay: 0.42, sustain: 0.1, loudDecay: 0.55, loudSustain: 0.7, volume: 0.95 } },
  { name: 'Rubber Boots', params: { range1: 2, range2: 1, wave1: 4, wave2: 3, level1: 0.8, level2: 0.7, level3: 0, tune2: 0.03, cutoff: 0.24, resonance: 0.6, amount: 0.65, decay: 0.32, sustain: 0, loudDecay: 0.45, loudSustain: 0.5, drive: 0.35, volume: 0.97 } },
  { name: 'Barn Owl Lead', params: { range1: 3, range2: 3, range3: 2, wave1: 2, wave2: 2, wave3: 3, level3: 0.35, tune2: 0.09, tune3: -0.07, glide: 0.42, cutoff: 0.55, resonance: 0.3, amount: 0.35, decay: 0.6, sustain: 0.6, track: 2, loudSustain: 0.9, drive: 0.4, volume: 0.65 } },
  { name: 'Lonely Kettle', params: { range1: 3, wave1: 0, level1: 0.7, level2: 0, level3: 0, range3: 0, wave3: 0, keys3: 0, tune3: 5, wheel: 0.22, glide: 0.5, cutoff: 0.62, resonance: 0.35, amount: 0.1, track: 3, loudAttack: 0.3, loudSustain: 1, release: 1, loudDecay: 0.45, volume: 0.9 } },
  { name: 'Angry Bees', params: { range1: 2, range2: 3, range3: 1, wave1: 2, wave2: 5, wave3: 2, level1: 1, level2: 0.9, level3: 1, tune2: 0.14, tune3: -0.11, drive: 0.9, cutoff: 0.42, resonance: 0.5, amount: 0.5, decay: 0.55, sustain: 0.4, volume: 0.64 } },
  { name: 'Wind in the Attic', params: { level1: 0, level2: 0, level3: 0, noise: 0.8, pink: 1, cutoff: 0.5, resonance: 0.85, amount: 0.3, track: 3, attack: 0.65, decay: 0.75, loudAttack: 0.55, loudDecay: 0.7, release: 1, glide: 0.5, volume: 0.74 } },
  // The softer clips Jon found good (sound/softerMixes.js, round 2)
  { name: 'Big Warm Voice', params: { range1: 3, range2: 3, range3: 2, wave1: 2, wave2: 4, wave3: 2, level1: 0.9, level2: 0.55, level3: 0.6, tune2: 0.12, tune3: -0.09, glide: 0.33, cutoff: 0.68, resonance: 0.1, amount: 0.42, attack: 0.1, decay: 0.5, sustain: 0.65, track: 2, loudAttack: 0.18, loudDecay: 0.6, loudSustain: 0.9, release: 1, drive: 0.75, drift: 0.35, volume: 0.62 } },
  { name: 'Humming Uncle', params: { range1: 3, range2: 3, range3: 2, wave1: 2, wave2: 2, wave3: 3, level1: 0.8, level2: 0.7, level3: 0.35, tune2: 0.11, tune3: -0.09, glide: 0.4, cutoff: 0.65, resonance: 0.08, amount: 0.4, attack: 0.15, decay: 0.55, sustain: 0.6, track: 2, loudAttack: 0.2, loudDecay: 0.6, loudSustain: 0.85, release: 1, drive: 0.45, volume: 0.66 } },
]);

/** [E] The 35 and 15 % pulses are a player's match by ear for the original, not a measurement. */
const WIDTH = [0.5, 0.5, 0.5, 0.5, 0.35, 0.15];

export class FatSynth extends MonoSynth {
  constructor(id, sampleRate) {
    super(id, sampleRate, KNOBS, 0); // [P] the lowest key wins, and a new envelope only after all keys are up
    const sr = sampleRate;
    this.o1 = new Osc(0.13); this.o2 = new Osc(0.51); this.o3 = new Osc(0.82);
    this.d1 = new Drift(11); this.d2 = new Drift(222); this.d3 = new Drift(3333);
    this.white = new Noise(77);
    this.soft1 = new OnePole(sr * 2, 60); this.soft2 = new OnePole(sr * 2, 900);
    this.filter = new TransistorLadder(); this.halve = new Halve(); this.dc = new OnePole(sr, 12); // [E]
    this.env = new Envelope(sr); this.loudness = new Envelope(sr);
    this.pitch = 60; this.vel = 1; this.mod = 0; this.last3 = 0; this.first = true;
    this.snap();
  }

  shape(o, wave, third) {
    o.tri = wave === 0 ? 1 : wave === 1 && !third ? 0.5 : 0; // [P] shark = triangle and saw together
    o.saw = wave === 1 ? (third ? -1 : 0.5) : wave === 2 ? 1 : 0;
    o.pulse = wave > 2 ? 1 : 0;
    o.width = WIDTH[wave];
  }

  settle() {
    const n = this.now, sr2 = this.sr * 2, age = n.drift * 40 / 100; // [E] at most some 10 cents of wander
    this.shape(this.o1, n.wave1, false); this.shape(this.o2, n.wave2, false); this.shape(this.o3, n.wave3, true);
    const ratio = (range, semis) => Math.pow(2, (range === 0 ? -7 : range - 3) + semis / 12) / sr2; // [E] LOW = seven octaves down
    this.r1 = ratio(n.range1, this.d1.next() * age);
    this.r2 = ratio(n.range2, n.tune2 + this.d2.next() * age);
    this.r3 = ratio(n.range3, n.tune3 + this.d3.next() * age);
    this.glideStep = n.glide < 0.001 ? 1 : 1 - fall(spread(0.005, 10, n.glide) / 3, this.sr); // [P] up to 10 s
    this.gain = 0.35 * spread(0.5, 8, n.drive); // [E]
    this.after = 3 / Math.pow(this.gain / 0.35, 0.6); // [E] keeps the loudness roughly level
    this.base = Math.log2(spread(20, 20000, n.cutoff));
    this.k = n.resonance * (4 / 0.9); // [P] whistles by itself from 9 on a 0 to 10 knob
    // [P] attack 1 ms to 10 s, decay 4 ms to 35 s. Without the switch a note just stops; [E] in 15 ms.
    const a = (v) => spread(0.001, 10, v), d = (v) => spread(0.004, 35, v);
    this.env.set(a(n.attack), d(n.decay), n.sustain, n.release ? d(n.decay) * this.rel : 0.015);
    this.loudness.set(a(n.loudAttack), d(n.loudDecay), n.loudSustain, n.release ? d(n.loudDecay) * this.rel : 0.015);
    this.bend3 = n.wheel * n.wheel;
  }

  begin(vel, legato) {
    if (this.first) { this.pitch = this.goal; this.first = false; }
    if (legato) return;
    this.vel = 0.4 + 0.6 * vel; // [E] the original did not feel how hard you play
    this.env.start(); this.loudness.start();
  }
  end() { this.env.stop(); this.loudness.stop(); this.settle(); }
  silence() { this.env.v = 0; this.env.stage = 0; this.loudness.v = 0; this.loudness.stage = 0; this.filter.clear(); this.halve.clear(); this.dc.clear(); }
  busy() { return this.keys.n > 0 || this.loudness.v > 5e-5 || this.env.v > 0.02; }

  sample() {
    const n = this.now;
    this.pitch += (this.goal - this.pitch) * this.glideStep;
    const mod = this.bend3 * this.last3;
    const f = hz(this.pitch + n.tune + (n.wheelPitch ? 7 * mod : 0)); // [E] how far the wheel goes
    const f3 = n.keys3 ? f : 261.63;
    const cut = Math.pow(2, this.base + 4 * n.amount * this.env.next() // [P] 0 to 4 octaves
      + n.track * (this.pitch - 60) / 36 + (n.wheelFilter ? 2 * mod : 0));
    this.filter.tune(cut < 22000 ? cut : 22000, this.sr * 2);
    // [P] Low cutoffs ring less: the original stops whistling below about 150 Hz.
    const k = this.k / Math.sqrt(1 + 4760 / (cut * cut));
    const a = this.half(f, f3, k), b = this.half(f, f3, k);
    return this.dc.high(this.halve.next(a, b)) * this.after * this.loudness.next() * this.vel;
  }

  half(f, f3, k) {
    const n = this.now;
    const w3 = this.o3.next(Math.min(0.45, f3 * this.r3), -1);
    this.last3 = w3;
    let v = this.o1.next(Math.min(0.45, f * this.r1), -1) * n.level1 + this.o2.next(Math.min(0.45, f * this.r2), -1) * n.level2 + w3 * n.level3;
    if (n.noise > 0.0005) {
      const w = this.white.next();
      // [E] pink: two soft filters added to a little white come close to 3 dB per octave.
      v += n.noise * (n.pink ? this.soft1.low(w) * 16 + this.soft2.low(w) * 3.2 + w * 0.25 : w);
    }
    return this.filter.run(v * this.gain, k);
  }
}
