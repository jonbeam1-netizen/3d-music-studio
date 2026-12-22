// The fat wooden synth, second try (HANDOFF item 16). fatSynth.js is untouched. New: every voice has its own
// fixed place beside the pitch (real ones never agree), with only a little wander on top; the three voices
// are pushed together before the filter and bend; playing harder opens the filter; ringing no longer
// thins out the lows.   All numbers [E], tune by ear.
import { hz } from '../dsp/mono.js';
import { Noise } from '../dsp/parts.js';
import { logCosh } from '../dsp/desk.js';
import { FatSynth } from './fatSynth.js';
import { Stacked, addKnobs } from './moreKnobs.js';

export const MORE = Object.freeze([
  { id: 'apart', label: 'APART', min: 0, max: 1, default: 0.5 },   // fixed offsets: at 1 the voices sit up to 12 cents apart
  { id: 'touch', label: 'TOUCH', min: 0, max: 1, default: 0.5 },   // hard notes open the filter, up to 2 octaves
  { id: 'warm', label: 'WARMTH', min: 0, max: 1, default: 0.4 },   // lopsided bend before the filter
  { id: 'sway', label: 'SWAY', min: 0, max: 1, default: 0 },       // vibrato of its own, so the third voice stays free to sound
  { id: 'body', label: 'BODY', min: 0, max: 1, default: 0.5 },     // gives back the lows that ringing takes
]);
const PLACES = [[-0.021, 0.043, -0.06], [0.034, -0.052, 0.018], [-0.047, 0.012, 0.058]]; // semitones, one row for each copy

export class FatSynth2 extends FatSynth {
  /** @param {number} copy 0, 1 or 2: another example of the same machine */
  constructor(id, sampleRate, copy = 0) {
    super(id, sampleRate);
    addKnobs(this, MORE);
    this.place = PLACES[copy % 3]; this.luck = new Noise(4711 + copy * 97); this.nudge = 0; this.lastU = 0; this.lastS = 0; this.lfo = 0; this.bow = 0;
    this.o1.p = (0.13 + copy * 0.29) % 1; this.o2.p = (0.51 + copy * 0.41) % 1; this.o3.p = (0.82 + copy * 0.17) % 1; // never reset: free running
    this.snap();
  }
  settle() {
    super.settle();
    const n = this.now;
    if (n.apart === undefined || !this.place) return;
    const w = (i) => Math.pow(2, (this.place[i] * 2 * n.apart + this.nudge) / 12);
    this.r1 *= w(0); this.r2 *= w(1); this.r3 *= w(2);
    this.lift = 2 * n.touch * (this.hard - 0.75) || 0;
    this.lfo += 5.3 * 16 / this.sr; if (this.lfo >= 1) this.lfo -= 1;
    this.bow = 0.45 * n.sway * Math.sin(2 * Math.PI * this.lfo); // semitones
    this.lop = 0.5 * n.warm; this.rest = Math.tanh(this.lop);
  }
  begin(vel, legato) { this.hard = vel; this.nudge = 0.012 * this.luck.next(); super.begin(vel, legato); }
  sample() {
    const n = this.now;
    this.pitch += (this.goal - this.pitch) * this.glideStep;
    const mod = this.bend3 * this.last3, f = hz(this.pitch + n.tune + this.bow + (n.wheelPitch ? 7 * mod : 0)), f3 = n.keys3 ? f : 261.63;
    const cut = Math.pow(2, this.base + 4 * n.amount * this.env.next() + n.track * (this.pitch - 60) / 36 + (n.wheelFilter ? 2 * mod : 0) + this.lift);
    this.filter.tune(cut < 22000 ? cut : 22000, this.sr * 2);
    const k = this.k / Math.sqrt(1 + 4760 / (cut * cut));
    this.fill = 1 + 0.5 * n.body * k;
    const a = this.half(f, f3, k), b = this.half(f, f3, k);
    return this.dc.high(this.halve.next(a, b)) * this.after * this.loudness.next() * this.vel;
  }
  half(f, f3, k) {
    const n = this.now, w3 = this.o3.next(Math.min(0.45, f3 * this.r3), -1);
    this.last3 = w3;
    let v = this.o1.next(Math.min(0.45, f * this.r1), -1) * n.level1 + this.o2.next(Math.min(0.45, f * this.r2), -1) * n.level2 + w3 * n.level3;
    if (n.noise > 0.0005) v += n.noise * this.white.next();
    // The mixer bends first. Averaged between samples like the desk's overdrive, so high notes stay clean.
    const u = v * this.gain * 0.7 + this.lop, d = u - this.lastU, s = logCosh(u);
    v = (d > 1e-3 || d < -1e-3 ? (s - this.lastS) / d : Math.tanh(0.5 * (u + this.lastU))) - this.rest;
    this.lastU = u; this.lastS = s;
    return this.filter.run(v * 1.4 * this.fill, k);
  }
}

/** Two whole machines side by side playing the same notes. */
export const doubleFat = (id, sr, width = 0.7, cents = 5) => new Stacked(id, (i) => new FatSynth2(id, sr, i), [{ pan: -width, semis: -cents / 100 }, { pan: width, semis: cents / 100 }]);
