// The small glowing synth (gear list no. 23): two oscillators whose wave melts from triangle to thin
// pulse, hard sync, a ladder filter with four slopes, and an overload knob. One note at a time.
// Built from the published specification; no recordings.
//   [P] published   [E] chosen here, tune by ear   (sound/SOURCES.md)

import { OnePole, fall } from '../dsp/parts.js';
import { Halve, Osc } from '../dsp/waves.js';
import { TransistorLadder } from '../dsp/ladders.js';
import { Drift, Envelope, MonoSynth, defaultsOf, hz, presetsOf, spread } from '../dsp/mono.js';

const pick = (id, label, steps, def) => ({ id, label, min: 0, max: steps.length - 1, default: def, steps });
const knob = (id, label, def, min = 0, max = 1, unit) => ({ id, label, min, max, default: def, ...(unit ? { unit } : {}) });
const RANGES = Object.freeze(["16'", "8'", "4'", "2'"]);
const OFF_ON = Object.freeze(['OFF', 'ON']);

export const KNOBS = Object.freeze([
  knob('tune', 'TUNE', 0, -2, 2, 'semitones'),
  { id: 'octave', label: 'OCTAVE', min: -2, max: 2, default: 0, steps: ['-2', '-1', '0', '+1', '+2'] },
  knob('glide', 'GLIDE', 0),
  pick('range1', 'RANGE 1', RANGES, 0), knob('wave1', 'WAVE 1', 0.33), knob('level1', 'LEVEL 1', 0.8),
  pick('range2', 'RANGE 2', RANGES, 0), knob('wave2', 'WAVE 2', 0.33), knob('level2', 'LEVEL 2', 0.7), knob('tune2', 'TUNE 2', 0.06, -7, 7, 'semitones'),
  pick('sync', 'SYNC', OFF_ON, 0),
  knob('cutoff', 'CUTOFF', 0.45), knob('resonance', 'RESONANCE', 0.2), knob('overload', 'OVERLOAD', 0.1),
  pick('slope', 'SLOPE', ['6 dB', '12 dB', '18 dB', '24 dB'], 3),
  knob('track', 'KEYS TO FILTER', 0.5), knob('amount', 'ENVELOPE', 0.4, -1, 1), knob('touch', 'TOUCH TO FILTER', 0.2),
  knob('attack', 'FILTER ATTACK', 0), knob('decay', 'FILTER DECAY', 0.6), knob('sustain', 'FILTER SUSTAIN', 0.3), knob('release', 'FILTER RELEASE', 0.5),
  knob('loudAttack', 'LOUD ATTACK', 0.05), knob('loudDecay', 'LOUD DECAY', 0.6), knob('loudSustain', 'LOUD SUSTAIN', 0.8), knob('loudRelease', 'LOUD RELEASE', 0.4),
  knob('rate', 'WOBBLE SPEED', 0.6),
  pick('source', 'WOBBLE SHAPE', ['TRIANGLE', 'SQUARE', 'FALLING SAW', 'RISING SAW', 'FILTER ENVELOPE', 'OSC 2'], 0),
  pick('target', 'WOBBLE WHAT', ['PITCH', 'PITCH 2', 'FILTER', 'WAVE'], 2),
  knob('wobble', 'WOBBLE', 0),
  pick('order', 'WHICH KEY WINS', ['LOWEST', 'HIGHEST', 'NEWEST'], 2),
  pick('again', 'NEW ENVELOPE EACH KEY', OFF_ON, 0),
  knob('drift', 'AGE', 0.1),
  knob('volume', 'VOLUME', 0.8),
]);
export const defaultParams = () => defaultsOf(KNOBS);

export const PRESETS = presetsOf(KNOBS, [
  { name: 'Lamp Oil Bass', params: { range1: 0, range2: 0, wave1: 0.36, wave2: 0.62, tune2: 0.07, cutoff: 0.33, resonance: 0.3, amount: 0.5, decay: 0.58, sustain: 0.15, overload: 0.3, volume: 0.89 } },
  { name: 'Torn Neon', params: { range1: 1, range2: 1, wave1: 0.33, wave2: 0.4, level1: 0.25, level2: 0.9, sync: 1, tune2: 3, source: 4, target: 1, wobble: 0.85, attack: 0.1, decay: 0.72, sustain: 0.25, cutoff: 0.78, amount: 0.15, overload: 0.35, volume: 0.77 } },
  { name: 'Blown Fuse', params: { range1: 0, range2: 1, wave1: 0.66, wave2: 0.33, tune2: 0.1, cutoff: 0.4, resonance: 0.55, amount: 0.45, overload: 1, slope: 1, decay: 0.62, sustain: 0.4, volume: 0.78 } },
  { name: 'Candle Flute', params: { range1: 1, range2: 1, wave1: 0.05, wave2: 0, level2: 0.4, tune2: 0.04, cutoff: 0.55, resonance: 0.1, amount: 0.1, loudAttack: 0.42, loudRelease: 0.55, source: 0, target: 0, rate: 0.6, wobble: 0.1, overload: 0, volume: 0.82 } },
  { name: 'Wobble Jelly', params: { range1: 0, range2: 0, wave1: 0.33, wave2: 0.66, cutoff: 0.32, resonance: 0.5, amount: 0, target: 2, source: 0, rate: 0.5, wobble: 0.6, loudSustain: 1, overload: 0.35, volume: 0.83 } },
  { name: 'Thin Wire', params: { range1: 1, range2: 1, wave1: 0.9, wave2: 0.85, tune2: 0.1, target: 3, source: 0, rate: 0.3, wobble: 0.25, cutoff: 0.6, resonance: 0.25, slope: 2, amount: 0.3, decay: 0.55, volume: 0.65 } },
]);

export class GlowSynth extends MonoSynth {
  constructor(id, sampleRate) {
    super(id, sampleRate, KNOBS, 2);
    const sr = sampleRate;
    this.o1 = new Osc(0.21); this.o2 = new Osc(0.68);
    this.d1 = new Drift(41); this.d2 = new Drift(5555);
    this.filter = new TransistorLadder(); this.halve = new Halve(); this.dc = new OnePole(sr, 12); // [E]
    this.env = new Envelope(sr); this.loudness = new Envelope(sr);
    this.lfo = 0; this.wob = 0; this.pitch = 60; this.vel = 1; this.last2 = 0; this.first = true;
    this.wobStep = 1 - fall(0.0007, sr); // rounds the corners of the square and saws: no clicks
    this.t1 = 0; this.t2 = 0; this.t3 = 0; this.t4 = 1;
    this.snap();
  }

  settle() {
    const n = this.now, sr2 = this.sr * 2, age = n.drift * 40 / 100;
    this.order = n.order;
    this.r1 = Math.pow(2, n.range1 - 1 + n.octave + this.d1.next() * age / 12) / sr2;
    this.r2 = Math.pow(2, n.range2 - 1 + n.octave + (n.tune2 + this.d2.next() * age) / 12) / sr2;
    // [P] up to 5 s over three octaves: a steady climb, so far jumps take longer.
    this.glideStep = n.glide < 0.001 ? 1000 : 36 / (spread(0.02, 5, n.glide) * this.sr);
    this.base = Math.log2(spread(20, 16000, n.cutoff)); // [P]
    this.k = 4.4 * n.resonance; // [P] up to whistling by itself, [E] from 0.91 on
    // [P] distortion before and after the filter, 6 dB more at full. [E] how it is split.
    this.gain = 0.4 * (1 + 5 * n.overload * n.overload + n.overload);
    this.dirt = 0.4 + 2.6 * n.overload;
    this.after = 1.6 * (1 + n.overload) / this.dirt / Math.pow(this.gain / 0.4, 0.55);
    const s = (v) => spread(0.001, 10, v); // [P] all envelope times
    this.env.set(s(n.attack), s(n.decay), n.sustain, s(n.release) * this.rel);
    this.loudness.set(s(n.loudAttack), s(n.loudDecay), n.loudSustain, s(n.loudRelease) * this.rel);
    this.lfoStep = spread(0.2, 50, n.rate) / this.sr; // [P]
    const w = n.wobble * n.wobble, to = n.target, big = n.source === 4 ? 2 : 1; // [E] reach of each target
    this.toPitch = to === 0 ? 12 * big * w : 0; this.to2 = to === 1 ? 12 * big * w : 0;
    this.toFilter = to === 2 ? 4 * w : 0; this.toWave = to === 3 ? n.wobble * 0.5 : 0;
    // Changing the slope fades from one to the other.
    this.t1 += ((n.slope === 0 ? 1 : 0) - this.t1) * 0.1; this.t2 += ((n.slope === 1 ? 1 : 0) - this.t2) * 0.1;
    this.t3 += ((n.slope === 2 ? 1 : 0) - this.t3) * 0.1; this.t4 = 1 - this.t1 - this.t2 - this.t3;
  }
  snap() {
    super.snap();
    const s = this.now.slope;
    this.t1 = s === 0 ? 1 : 0; this.t2 = s === 1 ? 1 : 0; this.t3 = s === 2 ? 1 : 0; this.t4 = s === 3 ? 1 : 0;
  }

  /** [P] 0 triangle, a third saw, two thirds square, 1 thin pulse. [E] thinnest = 5 %. */
  melt(o, x) {
    const v = 3 * (x < 0 ? 0 : x > 1 ? 1 : x);
    if (v < 1) { o.tri = 1 - v; o.saw = v; o.pulse = 0; o.width = 0.5; }
    else if (v < 2) { o.tri = 0; o.saw = 2 - v; o.pulse = v - 1; o.width = 0.5; }
    else { o.tri = 0; o.saw = 0; o.pulse = 1; o.width = 0.5 - 0.45 * (v - 2); }
  }

  begin(vel, legato) {
    if (this.first) { this.pitch = this.goal; this.first = false; }
    if (legato && !this.now.again) return;
    this.vel = vel;
    this.env.start(); this.loudness.start();
  }
  end() { this.env.stop(); this.loudness.stop(); this.settle(); }
  silence() { this.env.v = 0; this.env.stage = 0; this.loudness.v = 0; this.loudness.stage = 0; this.filter.clear(); this.halve.clear(); this.dc.clear(); }
  busy() { return this.keys.n > 0 || this.loudness.v > 5e-5 || this.env.v > 0.02; }

  sample() {
    const n = this.now, sr = this.sr;
    const d = this.goal - this.pitch, g = this.glideStep;
    this.pitch = d > g ? this.pitch + g : d < -g ? this.pitch - g : this.goal;
    const env = this.env.next();
    let p = this.lfo + this.lfoStep; if (p >= 1) p -= 1; this.lfo = p;
    const s = n.source;
    const raw = s === 0 ? (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) : s === 1 ? (p < 0.5 ? 1 : -1) : s === 2 ? 1 - 2 * p : s === 3 ? 2 * p - 1 : s === 4 ? env : this.last2;
    this.wob = s >= 4 ? raw : this.wob + (raw - this.wob) * this.wobStep;
    const wob = this.wob, shift = this.toWave * wob;
    this.melt(this.o1, n.wave1 + shift); this.melt(this.o2, n.wave2 + shift);

    const f = hz(this.pitch + n.tune + this.toPitch * wob);
    const cut = Math.pow(2, this.base + 5 * n.amount * env + n.track * (this.pitch - 60) / 12 // [E] five octaves
      + this.toFilter * wob + 2 * n.touch * (this.vel - 0.8)); // [P] touch moves only the filter
    this.filter.tune(cut < 22000 ? cut : 22000, sr * 2);
    const dt1 = Math.min(0.45, f * this.r1);
    const dt2 = Math.min(0.45, f * this.r2 * (this.to2 !== 0 ? Math.pow(2, this.to2 * wob / 12) : 1));
    const a = this.half(dt1, dt2), b = this.half(dt1, dt2);
    return this.dc.high(this.halve.next(a, b)) * this.loudness.next();
  }

  half(dt1, dt2) {
    const n = this.now, f = this.filter;
    const v1 = this.o1.next(dt1, -1), v2 = this.o2.next(dt2, n.sync ? this.o1.wrap : -1);
    this.last2 = v2;
    f.run((v1 * n.level1 + v2 * n.level2) * this.gain, this.k);
    const y = f.y1 * this.t1 + f.y2 * this.t2 + f.y3 * this.t3 + f.y4 * this.t4;
    return Math.tanh(y * this.dirt) * this.after;
  }
}
