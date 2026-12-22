// The glassy 80s keys (gear list no. 14): 16 notes, six sine operators each, 32 ways to wire them.
// All sounds are our own; no factory sound data is used.
//   [P] published   [R] remembered, not confirmed   [E] chosen here, tune by ear   (sound/SOURCES.md)
import { Noise } from '../dsp/parts.js';
import { defaultsOf, hz, presetsOf } from '../dsp/mono.js';
import { EVERY, OFF_ON, PolySynth, Voice, knob, pick } from '../dsp/poly.js';
import { ALGORITHMS, DbEnvelope, FLOOR, SixOps, levelDb } from '../dsp/operators.js';

const deep = { deep: true };
const CURVES = Object.freeze(['FALLS EVENLY', 'FALLS STEEPER', 'RISES STEEPER', 'RISES EVENLY']);
const OPS = [1, 2, 3, 4, 5, 6];
/** The knobs of one operator. All are `deep`: a panel may leave them out and still have every sound. */
const operator = (o) => {
  const k = (id, label, def, min, max) => knob(`op${o}.${id}`, `${o} ${label}`, def, min, max, deep);
  return [
    k('level', 'LEVEL', o === 1 ? 99 : 0, 0, 99), k('ratio', 'PITCH TIMES', 1, 0.5, 31), k('detune', 'DETUNE', 0, -7, 7),
    pick(`op${o}.fixed`, `${o} SAME PITCH ON ALL KEYS`, OFF_ON, 0, deep), k('touch', 'TOUCH', 0, 0, 7), k('quicker', 'QUICKER UP HIGH', 0, 0, 7),
    ...[99, 50, 50, 60].map((d, i) => k('rate' + (i + 1), 'RATE ' + (i + 1), d, 0, 99)),
    ...[99, 99, 99, 0].map((d, i) => k('level' + (i + 1), 'LEVEL ' + (i + 1), d, 0, 99)),
    k('split', 'MIDDLE KEY', 60, 21, 108), k('low', 'CHANGE BELOW', 0, 0, 99), k('high', 'CHANGE ABOVE', 0, 0, 99),
    pick(`op${o}.lowCurve`, `${o} BELOW`, CURVES, 0, deep), pick(`op${o}.highCurve`, `${o} ABOVE`, CURVES, 0, deep),
  ];
};
export const KNOBS = Object.freeze([
  pick('algorithm', 'WIRING', Array.from({ length: 32 }, (_, i) => String(i + 1)), 4),
  pick('feedback', 'FEEDBACK', ['0', '1', '2', '3', '4', '5', '6', '7'], 0),
  knob('bright', 'BRIGHTNESS', 0, -1, 1), knob('bell', 'BELL PITCH', 0, -1, 1),
  knob('attack', 'ATTACK', 0, -1, 1), knob('decay', 'DECAY', 0, -1, 1), knob('release', 'RELEASE', 0, -1, 1), knob('touch', 'TOUCH', 1, 0, 1.5),
  pick('wave', 'WOBBLE SHAPE', ['TRIANGLE', 'FALLING SAW', 'RISING SAW', 'SQUARE', 'SINE', 'RANDOM'], 4),
  knob('speed', 'WOBBLE SPEED', 0.5), knob('delay', 'WOBBLE DELAY', 0), knob('vibrato', 'VIBRATO', 0), knob('tremolo', 'TREMOLO', 0),
  pick('octave', 'OCTAVE', ['-2', '-1', '0', '+1', '+2'], 2), knob('tune', 'TUNE', 0, -1, 1, { unit: 'semitones' }),
  knob('volume', 'VOLUME', 0.8),
  ...OPS.flatMap(operator),
]);
export const defaultParams = () => defaultsOf(KNOBS);

/** Shorthand for our own sounds: pitch times, level, rates, levels, and what is unusual. */
const sound = (name, main, ops) => {
  const params = { ...main };
  ops.forEach(([ratio, level, rates, levels, more = {}], i) => {
    const p = `op${i + 1}.`;
    params[p + 'ratio'] = ratio; params[p + 'level'] = level;
    rates.forEach((v, j) => { params[p + 'rate' + (j + 1)] = v; }); levels.forEach((v, j) => { params[p + 'level' + (j + 1)] = v; });
    for (const k in more) params[p + k] = more[k];
  });
  return { name, params };
};
export const PRESETS = presetsOf(KNOBS, [
  sound('Milk Bottle Piano', { algorithm: 4, feedback: 4, tremolo: 0.12, speed: 0.55, volume: 0.79 }, [
    [1, 97, [96, 32, 24, 62], [99, 82, 0, 0], { quicker: 3, touch: 2 }], [1, 69, [97, 42, 26, 60], [99, 74, 30, 0], { touch: 5, quicker: 2, high: 28 }],
    [1, 92, [96, 36, 25, 62], [99, 78, 0, 0], { detune: 3, quicker: 3, touch: 2 }], [11, 61, [99, 60, 44, 66], [99, 52, 0, 0], { touch: 6, quicker: 4, high: 45 }],
    [2, 80, [96, 44, 30, 62], [99, 70, 0, 0], { detune: -3, quicker: 3, touch: 3 }], [3, 58, [98, 54, 36, 62], [99, 62, 0, 0], { touch: 6, high: 35 }]]),
  sound('Rubber Stamp Bass', { algorithm: 15, feedback: 5, octave: 1, volume: 0.78 }, [
    [1, 99, [97, 46, 26, 74], [99, 92, 70, 0], { touch: 2 }], [1, 78, [98, 52, 34, 70], [99, 74, 48, 0], { touch: 4, high: 30 }],
    [0.5, 74, [96, 58, 30, 70], [99, 66, 50, 0], { touch: 3 }], [5, 58, [99, 72, 50, 70], [99, 40, 0, 0], { touch: 6 }],
    [2, 66, [98, 62, 40, 70], [99, 56, 20, 0], { touch: 5 }], [1, 72, [98, 50, 32, 70], [99, 70, 40, 0], {}]]),
  sound('Frost On The Bell', { algorithm: 4, feedback: 0, volume: 0.87 }, [
    [1, 95, [95, 30, 22, 34], [99, 80, 0, 0], { touch: 2 }], [3.53, 76, [97, 32, 24, 34], [99, 72, 0, 0], { touch: 4, high: 25 }],
    [2.01, 88, [95, 34, 26, 36], [99, 74, 0, 0], { touch: 3 }], [7.07, 70, [98, 40, 30, 38], [99, 64, 0, 0], { touch: 5, high: 35 }],
    [0.5, 82, [90, 34, 24, 34], [99, 76, 0, 0], { touch: 2 }], [2.76, 66, [97, 44, 30, 36], [99, 58, 0, 0], { touch: 5 }]]),
  sound('Paper Crown Brass', { algorithm: 21, feedback: 6, vibrato: 0.1, speed: 0.58, delay: 0.5, volume: 0.78 }, [
    [1, 95, [68, 50, 40, 64], [99, 95, 92, 0], { touch: 2 }], [1, 77, [58, 44, 38, 60], [99, 84, 80, 0], { touch: 3, high: 20 }],
    [1, 97, [70, 48, 40, 64], [99, 96, 92, 0], { detune: -4, touch: 2 }], [1, 95, [66, 48, 40, 64], [99, 96, 92, 0], { detune: 4, touch: 2 }],
    [2, 80, [72, 50, 40, 66], [99, 90, 84, 0], { touch: 3 }], [1, 80, [56, 42, 36, 58], [99, 88, 84, 0], { touch: 4, high: 22 }]]),
  sound('Kitchen Marimba', { algorithm: 6, feedback: 2, volume: 1 }, [
    [1, 99, [98, 48, 36, 56], [99, 80, 0, 0], { touch: 3, quicker: 5 }], [3.98, 62, [99, 68, 50, 60], [99, 40, 0, 0], { touch: 5, quicker: 4 }],
    [4, 76, [99, 60, 46, 60], [99, 60, 0, 0], { touch: 5, quicker: 5 }], [9.9, 66, [99, 78, 60, 66], [99, 30, 0, 0], { touch: 6, quicker: 4 }],
    [2.4, 60, [99, 76, 60, 66], [99, 30, 0, 0], { touch: 5 }], [1, 60, [99, 80, 60, 66], [99, 0, 0, 0], {}]]),
  sound('Slow Lake', { algorithm: 3, feedback: 5, vibrato: 0.1, speed: 0.42, volume: 0.5 }, [
    [1, 97, [42, 34, 30, 34], [99, 96, 92, 0], { detune: -5 }], [1, 68, [34, 26, 24, 32], [99, 88, 78, 0], { touch: 2 }],
    [2, 54, [36, 28, 24, 32], [99, 80, 70, 0], { touch: 2, high: 20 }], [1, 96, [44, 34, 30, 34], [99, 96, 92, 0], { detune: 5 }],
    [3, 58, [30, 24, 22, 32], [99, 84, 70, 0], { touch: 2, high: 30 }], [1, 56, [32, 26, 24, 32], [99, 86, 76, 0], {}]]),
  sound('Cardboard Organ', { algorithm: 31, feedback: 3, vibrato: 0.16, speed: 0.6, volume: 0.73 }, [
    [0.5, 90, [88, 60, 50, 76], [99, 98, 97, 0]], [1, 97, [88, 60, 50, 76], [99, 98, 97, 0]], [1.5, 86, [88, 60, 50, 76], [99, 98, 97, 0]],
    [2, 90, [88, 60, 50, 76], [99, 98, 97, 0]], [3, 80, [96, 56, 50, 76], [99, 80, 70, 0]], [4, 82, [88, 60, 50, 76], [99, 98, 96, 0]]]),
  sound('Wire Fence Pluck', { algorithm: 1, feedback: 6, volume: 0.8 }, [
    [1, 97, [98, 40, 28, 68], [99, 80, 0, 0], { touch: 2, quicker: 3 }], [1, 80, [99, 48, 32, 68], [99, 70, 30, 0], { touch: 4, high: 25 }],
    [1, 92, [98, 44, 30, 68], [99, 76, 0, 0], { touch: 3, detune: 4, quicker: 3 }], [3, 78, [99, 54, 36, 68], [99, 60, 20, 0], { touch: 5, high: 30 }],
    [1, 58, [99, 50, 36, 66], [99, 60, 0, 0], { touch: 3 }], [7, 50, [99, 66, 46, 66], [99, 40, 0, 0], { touch: 5 }]]),
]);

const WORDS = ['level', 'ratio', 'detune', 'fixed', 'touch', 'quicker', 'rate1', 'rate2', 'rate3', 'rate4', 'level1', 'level2', 'level3', 'level4', 'split', 'low', 'high', 'lowCurve', 'highCurve'];
const AT = Object.fromEntries(WORDS.map((w, i) => [w, i]));
const STAGES = OPS.flatMap((o) => ['rate1', 'rate2', 'rate3', 'rate4', 'level1', 'level2', 'level3', 'level4'].map((w) => `op${o}.${w}`));
const NAMES = OPS.flatMap((o) => WORDS.map((w) => `op${o}.${w}`));

/** How far a level moves for a key `away` semitones from the middle key. [R] size of the even kind, [E] the rest. */
function keyChange(away, depth, curve) {
  const v = curve === 0 || curve === 3 ? depth / 99 * 2.65 * away : depth / 99 * 9 * (Math.pow(2, away / 14) - 1);
  return curve < 2 ? -v : v;
}

class GlassVoice extends Voice {
  constructor(sr, shared) {
    super(); this.sr = sr; this.s = shared; this.ops = new SixOps(); this.envs = OPS.map(() => new DbEnvelope());
    this.key0 = new Float64Array(6); this.soft = new Float64Array(6); this.pitch = 60;
  }
  clear() { this.ops.clear(); for (const e of this.envs) e.clear(); }
  begin(pitch, vel) {
    this.clear(); this.pitch = pitch; this.quiet = false;
    const k = this.s.k;
    for (let o = 0; o < 6; o++) {
      const b = o * WORDS.length, away = pitch - k[b + AT.split];
      this.key0[o] = away < 0 ? keyChange(-away, k[b + AT.low], k[b + AT.lowCurve]) : keyChange(away, k[b + AT.high], k[b + AT.highCurve]);
      // [P] at 7 a very slow key press gives almost nothing. [E] the curve.
      this.soft[o] = -7 * (1 - Math.pow(vel, 0.6));
      this.envs[o].more = k[b + AT.quicker] * Math.max(0, pitch - 21) / 24; // [R]
      this.envs[o].start();
    }
  }
  end() { for (const e of this.envs) e.stop(); }
  control(now) {
    const s = this.s, k = s.k, dt = EVERY / this.sr, base = hz(this.pitch + s.semis) / this.sr;
    let alive = false;
    this.ops.back = s.back;
    for (let o = 0; o < 6; o++) {
      const b = o * WORDS.length, e = this.envs[o], heard = s.heard[o] === 1;
      let db = e.next(dt, s.rates, s.levels, o * 4);
      if (heard && (!e.done || (e.stage === 2 && db > -88))) alive = true;
      if (db > -88 && k[b] > 0) {
        const l = k[b] + this.key0[o] + (heard ? 0 : s.bright);
        db += levelDb(l < 0 ? 0 : l > 99 ? 99 : l) + this.soft[o] * k[b + AT.touch] * now.touch + (heard ? s.trem[1] : s.trem[0]);
      } else db = -99;
      this.ops.aim(o, db <= -88 ? 0 : Math.exp(db * 0.115129254649702));
      const ratio = k[b + AT.ratio] * (heard ? 1 : s.bell);
      this.ops.inc[o] = Math.min(0.49, k[b + AT.fixed] ? 100 * ratio / this.sr : base * ratio * (1 + k[b + AT.detune] * 0.00058)); // [E] one cent each
    }
    if (!alive && this.quiet) this.on = false;
    this.quiet = !alive; // one more round so the last fade is played
  }
  run(buf, n) { this.ops.run(this.s.alg, buf, n); }
}

export class GlassKeys extends PolySynth {
  constructor(id, sampleRate) {
    const shared = { k: new Float64Array(6 * WORDS.length), alg: ALGORITHMS[4], heard: new Uint8Array(6), trem: new Float64Array(2), semis: 0, back: 0, bright: 0, bell: 1, rates: new Float64Array(24), levels: new Float64Array(24) };
    super(id, sampleRate, KNOBS, { limit: 16, spare: 3, mono: false, shared, make: () => new GlassVoice(sampleRate, shared) }); // [P] 16 notes
    this.lfo = 0; this.since = 0; this.random = 0; this.dice = new Noise(31337); this.moving = 0;
    this.snap();
  }
  setParam(id, value) { super.setParam(id, value); this.moving = 401; }
  snap() { this.moving = 1; super.snap(); }
  noteOn(pitch, vel, pan, rel, slide, semis) {
    if (!this.voices.some((v) => v.on && v.held)) this.since = 0;
    super.noteOn(pitch, vel, pan, rel, slide, semis);
  }
  settle() {
    const n = this.now, s = this.s, T = EVERY / this.sr;
    if (this.moving > 0) { // the many operator knobs are only looked at while one of them moves
      this.moving--;
      for (let i = 0; i < NAMES.length; i++) s.k[i] = n[NAMES[i]];
      s.alg = ALGORITHMS[n.algorithm];
      for (let o = 0; o < 6; o++) s.heard[o] = s.alg.out.includes(o) ? 1 : 0;
      for (let o = 0; o < 6; o++) for (let i = 0; i < 4; i++) {
        s.rates[o * 4 + i] = Math.max(0, Math.min(99, n[STAGES[o * 8 + i]] - (i === 0 ? 45 * n.attack : i === 3 ? 30 * n.release : 30 * n.decay))); // [E]
        s.levels[o * 4 + i] = Math.max(FLOOR, levelDb(n[STAGES[o * 8 + 4 + i]]));
      }
      s.back = n.feedback === 0 ? 0 : Math.pow(2, n.feedback - 8); // [P] doubles with each step, [R] a half at 7
      s.bright = 24 * n.bright; s.bell = Math.pow(2, n.bell); // [E]
    }
    this.since += T;
    let p = this.lfo + 0.06 * Math.pow(800, n.speed) * T; // [E] 0.06 to 48 Hz
    if (p >= 1) { p -= 1; this.random = this.dice.next(); }
    this.lfo = p;
    const w = n.wave, v = w === 0 ? (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) : w === 1 ? 1 - 2 * p : w === 2 ? 2 * p - 1 : w === 3 ? (p < 0.5 ? 1 : -1) : w === 4 ? Math.sin(2 * Math.PI * p) : this.random;
    const wait = 3 * n.delay, depth = wait < 0.01 ? 1 : Math.max(0, Math.min(1, (this.since - wait) / (0.3 + wait * 0.3)));
    s.semis = n.tune + (n.octave - 2) * 12 + 4 * n.vibrato * n.vibrato * v * depth; // [E]
    s.trem[1] = -24 * n.tremolo * n.tremolo * (0.5 - 0.5 * v) * depth; s.trem[0] = s.trem[1] * 0.5; // [E] the pushers get half
  }
}
