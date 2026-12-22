// The warm chord synth (gear list no. 11): six voices, one oscillator each that gives pulse, saw and a
// low square together, a filter that sings, one envelope, and the famous two-button stereo chorus.
//   [P] published or measured   [E] chosen here, tune by ear   (sound/SOURCES.md)
import { Noise, OnePole } from '../dsp/parts.js';
import { Halve, Osc } from '../dsp/waves.js';
import { BucketChorus } from '../dsp/bucketChorus.js';
import { defaultsOf, hz, presetsOf } from '../dsp/mono.js';
import { OFF_ON, PolySynth, Voice, knob, pick } from '../dsp/poly.js';

export const KNOBS = Object.freeze([
  pick('range', 'RANGE', ["16'", "8'", "4'"], 1),
  pick('pulse', 'PULSE WAVE', OFF_ON, 0), pick('saw', 'SAW WAVE', OFF_ON, 1),
  knob('width', 'PULSE WIDTH', 0.3), pick('widthBy', 'WIDTH MOVED BY', ['WOBBLE', 'HAND', 'ENVELOPE'], 0),
  knob('sub', 'LOW WAVE', 0.3), knob('noise', 'NOISE', 0),
  pick('lowCut', 'LOW CUT', ['BASS BOOST', 'OFF', '225 Hz', '720 Hz'], 1),
  knob('cutoff', 'CUTOFF', 0.55), knob('resonance', 'RESONANCE', 0.15),
  knob('amount', 'ENVELOPE', 0.3, -1, 1), knob('filterWobble', 'WOBBLE TO FILTER', 0), knob('track', 'KEYS TO FILTER', 0.5),
  pick('shape', 'LOUDNESS BY', ['ENVELOPE', 'KEY'], 0),
  knob('attack', 'ATTACK', 0.05), knob('decay', 'DECAY', 0.5), knob('sustain', 'SUSTAIN', 0.6), knob('release', 'RELEASE', 0.35),
  knob('rate', 'WOBBLE SPEED', 0.4), knob('delay', 'WOBBLE DELAY', 0), knob('pitchWobble', 'WOBBLE TO PITCH', 0),
  pick('chorus', 'CHORUS', ['OFF', 'I', 'II', 'I + II'], 1),
  knob('tune', 'TUNE', 0, -1, 1, { unit: 'semitones' }), knob('touch', 'TOUCH', 0.3),
  knob('volume', 'VOLUME', 0.8),
]);
export const defaultParams = () => defaultsOf(KNOBS);

export const PRESETS = presetsOf(KNOBS, [
  { name: 'Blanket Fort', params: { saw: 1, pulse: 1, width: 0.55, sub: 0.35, cutoff: 0.47, resonance: 0.12, amount: 0.12, attack: 0.5, decay: 0.55, sustain: 0.75, release: 0.52, rate: 0.12, chorus: 1, volume: 0.74 } },
  { name: 'Window Rain', params: { saw: 0, pulse: 1, width: 0.7, sub: 0.1, cutoff: 0.42, resonance: 0.35, amount: 0.45, attack: 0, decay: 0.42, sustain: 0.05, release: 0.42, rate: 0.2, chorus: 2, volume: 0.97 } },
  { name: 'Paper Strings', params: { saw: 1, pulse: 1, width: 0.8, sub: 0, lowCut: 2, cutoff: 0.72, resonance: 0.05, amount: 0.05, attack: 0.42, decay: 0.5, sustain: 0.9, release: 0.45, rate: 0.45, chorus: 2, volume: 0.71 } },
  { name: 'Brass Buttons', params: { saw: 1, pulse: 0, sub: 0.2, cutoff: 0.4, resonance: 0.1, amount: 0.4, attack: 0.22, decay: 0.45, sustain: 0.6, release: 0.25, chorus: 1, volume: 0.75 } },
  { name: 'Low Sofa', params: { range: 0, saw: 1, pulse: 1, width: 0.2, widthBy: 1, sub: 0.7, lowCut: 0, cutoff: 0.42, resonance: 0.25, amount: 0.4, attack: 0, decay: 0.38, sustain: 0.3, release: 0.15, chorus: 0, volume: 1 } },
  { name: 'Church Of Tape', params: { range: 1, saw: 0, pulse: 1, width: 0, widthBy: 1, sub: 0.8, cutoff: 0.55, resonance: 0.05, amount: 0, shape: 1, chorus: 3, volume: 0.46 } },
  { name: 'Whistling Kettle Sky', params: { saw: 1, pulse: 0, sub: 0, noise: 0.12, cutoff: 0.5, resonance: 0.72, amount: 0.25, attack: 0.55, decay: 0.7, sustain: 0.4, release: 0.6, filterWobble: 0.12, rate: 0.08, chorus: 2, volume: 0.75 } },
  // The softer clips Jon found good (sound/softerMixes.js, round 2)
  { name: 'Soft Boiled Plucks', params: { saw: 1, pulse: 0, sub: 0.4, lowCut: 1, cutoff: 0.53, resonance: 0.08, amount: 0.41, track: 0.5, attack: 0.02, decay: 0.42, sustain: 0.12, release: 0.3, chorus: 1, volume: 0.92 } },
  { name: 'Pebbles In A Well', params: { saw: 1, pulse: 1, width: 0.6, widthBy: 1, sub: 0.35, lowCut: 1, cutoff: 0.5, resonance: 0.18, amount: 0.42, track: 0.6, attack: 0.02, decay: 0.46, sustain: 0.05, release: 0.42, chorus: 2, volume: 0.92 } },
  { name: 'Wool Curtain', params: { saw: 1, pulse: 1, width: 0.5, rate: 0.12, sub: 0.3, lowCut: 1, cutoff: 0.66, resonance: 0.05, amount: 0.12, track: 0.5, attack: 0.36, decay: 0.55, sustain: 0.8, release: 0.5, filterWobble: 0.04, chorus: 1, volume: 0.66 } },
]);

/** The notes of an arpeggio: which held key sounds at a step. Pure, so the shared tempo can drive it.
 * @param {number[]} held pitches @param {0|1|2} mode up, down, up and down @param {number} octaves 1..3 */
export function arpNote(held, mode, octaves, step) {
  if (!held.length) return null;
  const up = [...new Set(held)].sort((a, b) => a - b), row = [];
  for (let o = 0; o < octaves; o++) for (const p of up) row.push(p + 12 * o);
  if (mode === 1) row.reverse();
  else if (mode === 2) for (let i = row.length - 2; i > 0; i--) row.push(row[i]);
  return row[((step % row.length) + row.length) % row.length];
}

// [P] The two curves fitted to times measured on a real one; k = slider 0..1.
export const attackTime = (k) => 0.001 + (Math.exp(5 * k) - 1) / (Math.exp(5) - 1) * 3.25;
export const fallTime = (k) => 0.002 + (Math.exp(4 * k) - 1) / (Math.exp(4) - 1) * k * 17.46;

/** tanh(x) / x for speed; right to 0.003 up to 3, and always falling on. */
const soften = (x) => { const q = x * x; return (27 + q) / (27 + 9 * q); };

/** [P] A falling envelope aims 3 % under its goal and so really gets there when its time is over. */
const UNDER = -Math.exp(-3.5) / (1 - Math.exp(-3.5));

class ChordVoice extends Voice {
  constructor(i, sr, shared) {
    super(); this.sr = sr; this.s = shared; this.main = new Osc((i * 0.37) % 1); this.main.saw = 0;
    this.low = new Osc((i * 0.37 % 1) / 2); this.low.saw = 0; this.low.pulse = 1; this.low.width = 0.5;
    this.pitch = 60; this.vel = 1; this.hot = 1; this.cut = 1000; this.dt = 0;
    this.clear();
  }
  clear() { this.env = 0; this.stage = 0; this.gate = 0; this.y1 = 0; this.y2 = 0; this.y3 = 0; this.y4 = 0; this.z1 = 0; this.z2 = 0; this.z3 = 0; this.z4 = 0; this.g = -1; this.vca = 0; }
  begin(pitch, vel) { this.pitch = pitch; this.vel = vel; this.stage = 1; }
  end() { this.stage = 0; }
  control(n) {
    const s = this.s, vel = 1 - n.touch * 0.75 * (1 - this.vel); // [E] the original had no touch at all
    this.dt = Math.min(0.24, hz(this.pitch + s.semis) / (this.sr * 2));
    this.velocity = vel;
    this.cr = 1 - Math.exp(-3.5 / (fallTime(n.release) * this.rel * this.sr));
    const cut = s.base + s.trim + n.track * (this.pitch - 60) / 12 + s.wobCut + 2 * n.touch * (this.vel - 0.8);
    // Aim the filter where the envelope will be; run() glides there over the next 16 samples.
    const f = Math.min(20000, Math.pow(2, cut + s.reach * this.env)), g = Math.tan(Math.PI * f / (this.sr * 2));
    if (this.g < 0) this.g = g;
    this.gStep = (g - this.g) / 32;
    if (this.stage === 0 && (s.byKey ? this.gate : this.env) < 3e-5) this.on = false;
  }
  run(buf, n) {
    const s = this.s, a = this.main, b = this.low, k = s.k, drive = s.drive, back = s.back, byKey = s.byKey;
    a.saw = s.saw; a.pulse = s.pulse;
    const halfSub = s.sub, hiss = s.hiss, at = s.at, vel = this.velocity, dt = this.dt, gs = this.gStep;
    let { y1, y2, y3, y4, z1, z2, z3, z4, g, env, vca } = this;
    for (let i = 0; i < n; i++) {
      if ((i & 1) === 0) { // the envelope runs at normal speed
        if (this.stage === 1) { env += (1.582 - env) * s.ca; if (env >= 1) { env = 1; this.stage = 2; } }
        else if (this.stage === 2) { env += (s.floor - env) * s.cd; if (env < s.sustain) env = Math.min(s.sustain, env + s.climb); }
        else { env += (UNDER - env) * this.cr; if (env < 0) env = 0; }
        this.gate += ((this.stage > 0 ? 1 : 0) - this.gate) * s.gateStep;
        vca = byKey ? this.gate : env;
        a.width = s.width + s.widthEnv * env;
      }
      g += gs;
      const x = (a.next(dt, -1) + b.next(dt * 0.5, -1) * halfSub + hiss[at + i]) * drive;
      // Four stages that each bend softly, one loop, no delay in it: how far each one bends is taken
      // from the sample before, the rest is solved exactly.
      const kk = k * soften(1.6 * y4); // [E] the loop gives way first, so the whistle stays small and in tune
      const g1 = g * soften(x - kk * y4 - y1), g2 = g * soften(y1 - y2), g3 = g * soften(y2 - y3), g4 = g * soften(y3 - y4);
      const h1 = 1 / (1 + g1), h2 = 1 / (1 + g2), h3 = 1 / (1 + g3), h4 = 1 / (1 + g4);
      const b1 = g1 * h1, b2 = g2 * h2, b3 = g3 * h3, b4 = g4 * h4;
      const r = z4 * h4 + b4 * (z3 * h3 + b3 * (z2 * h2 + b2 * z1 * h1));
      const out = (b1 * b2 * b3 * b4 * x + r) / (1 + kk * b1 * b2 * b3 * b4);
      y1 = b1 * (x - kk * out) + z1 * h1; y2 = b2 * y1 + z2 * h2; y3 = b3 * y2 + z3 * h3; y4 = b4 * y3 + z4 * h4;
      z1 = 2 * y1 - z1; z2 = 2 * y2 - z2; z3 = 2 * y3 - z3; z4 = 2 * y4 - z4;
      buf[i] += y4 * vca * vel * back;
    }
    this.y1 = y1; this.y2 = y2; this.y3 = y3; this.y4 = y4; this.z1 = z1; this.z2 = z2; this.z3 = z3; this.z4 = z4;
    this.g = g; this.env = env; this.vca = vca;
  }
}

export class ChordSynth extends PolySynth {
  constructor(id, sampleRate) {
    const sr = sampleRate, shared = { hiss: new Float64Array(32) };
    super(id, sr, KNOBS, { limit: 6, over: 2, mono: true, shared, make: (i) => new ChordVoice(i, sr, shared) }); // [P] six voices
    this.noise = new Noise(77777); this.hissLp = new OnePole(sr * 2, 5000);
    this.halve = new Halve(); this.cutLow = new OnePole(sr, 225); this.boost = new OnePole(sr, 65); this.dc = new OnePole(sr, 8);
    this.chorus = new BucketChorus(sr);
    this.lfo = 0; this.since = 0; this.mix = [0, 1, 0]; this.rest = 0; this.width0 = -1;
    this.snap();
  }
  noteOn(pitch, vel, pan, rel, slide, semis) {
    if (!this.voices.some((v) => v.on && v.held)) this.since = 0; // the wobble waits again
    super.noteOn(pitch, vel, pan, rel, slide, semis);
  }
  snap() { super.snap(); this.width0 = -1; this.settle(); }
  settle() {
    const n = this.now, s = this.s, sr = this.sr, T = 16 / sr;
    // [P] 0.3 to 20 Hz, waits up to 2 s; [E] then swells in.
    this.lfo += 0.3 * Math.pow(66.7, n.rate) * T; if (this.lfo >= 1) this.lfo -= 1;
    this.since += T;
    const wait = 2 * n.delay, depth = wait < 0.01 ? 1 : Math.max(0, Math.min(1, (this.since - wait) / (0.2 + wait * 0.4)));
    const tri = (this.lfo < 0.5 ? 4 * this.lfo - 1 : 3 - 4 * this.lfo), w = tri * depth;
    s.semis = n.tune + (n.range - 1) * 12 + 3 * n.pitchWobble * n.pitchWobble * w; // [E] reach
    s.wobCut = 3.5 * n.filterWobble * w; // octaves [E]
    s.saw = n.saw ? 0.5 : 0; s.pulse = n.pulse ? 0.42 : 0;
    // Half to 5 % wide. [E], as far as known 50 to 95 %.
    this.chorus.set(n.chorus, this.width0 < 0);
    const by = n.widthBy, m = by === 0 ? n.width * (0.5 + 0.5 * tri) : by === 1 ? n.width : 0;
    const goal = 0.5 + 0.45 * m;
    s.width = this.width0 < 0 ? goal : this.width0 + (goal - this.width0) * 0.3; this.width0 = s.width;
    s.widthEnv = by === 2 ? 0.45 * n.width : 0;
    s.sub = 0.55 * n.sub;
    s.base = Math.log2(12 * Math.pow(1500, n.cutoff)); // [E] 12 Hz to 18 kHz
    s.reach = 9 * n.amount; // [E] octaves
    s.k = 4.25 * n.resonance; s.trim = 0.08 * n.resonance ** 4; // [E] set so that the whistle is in tune, as a repair shop does
    // [P] whistles by itself near the top (from 4 on)
    s.drive = 0.62 * (1 + 0.22 * s.k); s.back = 1.15; // [E] some loudness given back at high resonance
    s.byKey = n.shape === 1; s.gateStep = 1 - Math.exp(-1 / (0.0025 * sr));
    // [P] the attack aims 58 % over the top.
    s.ca = 1 - Math.exp(-1 / (attackTime(n.attack) * sr));
    s.cd = 1 - Math.exp(-3.5 / (fallTime(n.decay) * sr));
    s.sustain = n.sustain; s.floor = n.sustain + (1 - n.sustain) * UNDER; s.climb = 1 / (0.01 * sr); // turned up while held: 10 ms
    // [P] low cut switch: +6 dB under 65 Hz, nothing, 225 or 720 Hz with 6 dB per octave.
    const way = Math.min(2, n.lowCut);
    for (let i = 0; i < 3; i++) this.mix[i] += ((i === way ? 1 : 0) - this.mix[i]) * 0.15;
    if (n.lowCut > 1) this.cutLow.set(n.lowCut === 2 ? 225 : 720);
    const level = 1.5 * n.noise * n.noise;
    for (let i = 0; i < 32; i++) s.hiss[i] = level > 0 ? this.hissLp.low(this.noise.next()) * level * 2 : 0; // [P] dulled at 5 kHz
  }
  finish(n) {
    const c = this.chorus, m = this.mix;
    for (let i = 0; i < n; i++) {
      let v = this.dc.high(this.halve.next(this.mixL[2 * i], this.mixL[2 * i + 1]));
      const hp = this.cutLow.high(v), lift = this.boost.low(v);
      v = v * (m[0] + m[1]) + lift * m[0] + hp * m[2];
      this.rest = Math.max(Math.abs(v), this.rest * 0.995);
      c.next(v);
      this.outL[i] = c.L; this.outR[i] = c.R;
    }
  }
  tail() { return this.rest > 1e-5; }
  clear() { this.halve.clear(); this.cutLow.clear(); this.boost.clear(); this.dc.clear(); this.chorus.clear(); this.rest = 0; }
}
