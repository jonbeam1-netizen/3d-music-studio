// The glass keys, second version: Google's msfa, six sine operators in the arithmetic of the 80s (see
// CREDITS.md). Same knobs as sound/gear/glassKeys.js. All sounds below are our own; none come from a
// factory or a sound bank.
import { KNOBS, PRESETS as OLD } from '../gear/glassKeys.js';
import { presetsOf } from '../dsp/mono.js';
import { ALGORITHMS } from '../dsp/operators.js';
import { EngineGear } from './engine.js';
export { KNOBS };

/** Pitch times, level, rates, levels, and what is unusual: for operators 1 to 6. */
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
export const PRESETS = [...presetsOf(KNOBS, [
  sound('Milk Bottle Piano', { algorithm: 4, feedback: 4, tremolo: 0.3, speed: 0.55, volume: 0.8 }, [
    [1, 97, [96, 26, 20, 64], [99, 88, 0, 0], { quicker: 2, touch: 2, high: 6 }], [1, 87, [96, 34, 20, 58], [99, 92, 70, 0], { touch: 4, quicker: 2, high: 6 }],
    [1, 97, [96, 28, 20, 64], [99, 86, 0, 0], { detune: 4, quicker: 2, touch: 2, high: 6 }], [3, 69, [95, 36, 24, 58], [99, 80, 30, 0], { detune: -2, touch: 5, quicker: 2, high: 48 }],
    [1, 90, [97, 40, 24, 64], [99, 82, 0, 0], { detune: -5, quicker: 3, touch: 3 }], [9, 66, [99, 56, 34, 62], [99, 72, 0, 0], { touch: 5, quicker: 3, high: 45 }]]),
  sound('Rubber Stamp Bass', { algorithm: 15, feedback: 6, volume: 0.8 }, [
    [1, 99, [98, 36, 22, 72], [99, 93, 70, 0], { touch: 2 }], [1, 86, [98, 44, 26, 68], [99, 88, 74, 0], { touch: 4, high: 30 }],
    [0.5, 82, [97, 48, 26, 68], [99, 86, 76, 0], { touch: 3 }], [4, 76, [99, 58, 40, 68], [99, 74, 40, 0], { touch: 6 }],
    [2, 84, [98, 50, 32, 68], [99, 82, 60, 0], { touch: 5 }], [1, 80, [99, 52, 30, 68], [99, 86, 70, 0], { touch: 4 }]]),
  sound('Frost On The Bell', { algorithm: 4, feedback: 2, volume: 0.8 }, [
    [1, 96, [95, 28, 20, 32], [99, 80, 0, 0], { touch: 2 }], [3.5, 72, [97, 36, 26, 34], [99, 74, 0, 0], { touch: 4, high: 45 }],
    [2.01, 90, [95, 32, 24, 34], [99, 78, 0, 0], { touch: 3, detune: 3 }], [3, 64, [98, 44, 32, 38], [99, 60, 0, 0], { touch: 5, high: 50 }],
    [0.5, 84, [90, 32, 22, 32], [99, 80, 0, 0], { touch: 2 }], [1.41, 70, [97, 40, 26, 34], [99, 74, 0, 0], { touch: 5 }]]),
  sound('Slow Lake', { algorithm: 3, feedback: 6, vibrato: 0.1, speed: 0.42, volume: 0.7 }, [
    [1, 97, [44, 34, 30, 36], [99, 96, 92, 0], { detune: -5 }], [1, 82, [36, 26, 24, 32], [99, 94, 88, 0], { touch: 2, high: 10 }],
    [2, 74, [36, 28, 24, 32], [99, 90, 84, 0], { touch: 2, high: 20 }], [1, 97, [46, 34, 30, 36], [99, 96, 92, 0], { detune: 5 }],
    [3, 74, [32, 24, 22, 32], [99, 92, 86, 0], { touch: 2, high: 30 }], [1, 76, [32, 26, 24, 32], [99, 94, 88, 0], {}]]),
  sound('Paper Crown Brass', { algorithm: 21, feedback: 7, vibrato: 0.1, speed: 0.58, delay: 0.5, volume: 0.75 }, [
    [1, 97, [70, 50, 40, 66], [99, 96, 94, 0], { touch: 2 }], [1, 89, [60, 42, 36, 60], [99, 94, 91, 0], { touch: 3, high: 12 }],
    [1, 97, [71, 48, 40, 66], [99, 97, 94, 0], { detune: -4, touch: 2 }], [1, 97, [68, 48, 40, 66], [99, 97, 94, 0], { detune: 4, touch: 2 }],
    [2, 86, [73, 50, 40, 66], [99, 94, 90, 0], { touch: 3 }], [1, 89, [58, 40, 34, 58], [99, 94, 91, 0], { touch: 4, high: 14 }]]),
]), ...OLD.filter((p) => ['Kitchen Marimba', 'Cardboard Organ', 'Wire Fence Pluck'].includes(p.name))];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** How fast each step of the engine's wobble dial turns, worked out as the engine does it. */
const SPEEDS = Array.from({ length: 100 }, (_, r) => { let s = r === 0 ? 1 : (165 * r) >> 6; s *= s < 160 ? 11 : 11 + ((s - 160) >> 4); return s * 0.005865; });

export class GlassFm extends EngineGear {
  constructor(id, sampleRate) {
    super(id, sampleRate, KNOBS, 'fm', 128, 0.5);
    this.op = [1, 2, 3, 4, 5, 6].map((o) => Object.fromEntries(['level', 'ratio', 'detune', 'fixed', 'touch', 'quicker', 'rate1', 'rate2', 'rate3', 'rate4', 'level1', 'level2', 'level3', 'level4', 'split', 'low', 'high', 'lowCurve', 'highCurve'].map((w) => [w, `op${o}.${w}`])));
    this.heard = ALGORITHMS.map((a) => [0, 1, 2, 3, 4, 5].map((o) => a.out.includes(o)));
    this.snap();
  }
  /** Writes the knobs as the 155 numbers the engine reads. */
  push(n) {
    const x = this.x, heard = this.heard[n.algorithm];
    for (let o = 0; o < 6; o++) {
      const k = this.op[o], b = (5 - o) * 21; // the last operator comes first
      for (let i = 0; i < 4; i++) x.set(b + i, clamp(n[i === 0 ? k.rate1 : i === 1 ? k.rate2 : i === 2 ? k.rate3 : k.rate4] - (i === 0 ? 45 * n.attack : i === 3 ? 30 * n.release : 30 * n.decay), 0, 99));
      x.set(b + 4, n[k.level1]); x.set(b + 5, n[k.level2]); x.set(b + 6, n[k.level3]);
      // Every note must end, also where the original would drone on: what is heard goes to nothing after the key.
      x.set(b + 7, heard[o] ? 0 : n[k.level4]); if (heard[o]) x.set(b + 3, clamp(n[k.rate4] - 30 * n.release, 30, 99));
      x.set(b + 8, clamp(n[k.split] - 17, 0, 99)); x.set(b + 9, n[k.low]); x.set(b + 10, n[k.high]); x.set(b + 11, n[k.lowCurve]); x.set(b + 12, n[k.highCurve]);
      x.set(b + 13, n[k.quicker]); x.set(b + 15, clamp(n[k.touch] * n.touch, 0, 7)); x.set(b + 16, clamp(n[k.level] + (heard[o] ? 0 : 24 * n.bright), 0, 99)); x.set(b + 17, n[k.fixed]);
      const r = n[k.ratio] * (heard[o] ? 1 : 2 ** n.bell);
      let coarse, fine;
      if (n[k.fixed]) { const l = Math.log10(Math.max(1, 100 * r)); coarse = Math.min(3, Math.floor(l + 1e-9)); fine = (l - coarse) * 100; } else if (r < 0.995) { coarse = 0; fine = (r / 0.5 - 1) * 100; } else { coarse = Math.min(31, Math.floor(r + 0.005)); fine = (r / coarse - 1) * 100; }
      x.set(b + 18, coarse); x.set(b + 19, clamp(fine, 0, 99)); x.set(b + 20, clamp(n[k.detune] + 7, 0, 14));
    }
    for (let i = 0; i < 4; i++) { x.set(126 + i, 99); x.set(130 + i, 50); }
    x.set(134, n.algorithm); x.set(135, n.feedback); x.set(136, 1);
    const want = 0.06 * 800 ** n.speed; let best = 0; while (best < 99 && SPEEDS[best] < want) best++;
    x.set(137, best); x.set(138, 60 * n.delay); x.set(140, 0); x.set(141, 0); x.set(142, n.wave);
    const semis = 4 * n.vibrato * n.vibrato, small = semis < 1.5; // two reaches of the engine: 1.55 semitones and 12
    x.set(139, clamp(semis / (small ? 1.55 : 12) * 99, 0, 99)); x.set(143, small ? 3 : 7); x.set(144, 24);
    x.set(200, n.tune + 12 * (n.octave - 2)); x.set(201, 1 - 10 ** (-1.2 * n.tremolo * n.tremolo));
  }
  begin(pitch, vel, pan, rel, slide, semis) { this.x.on(Math.round(pitch), vel, pan, semis + pitch - Math.round(pitch)); }
  end(pitch) { this.x.off(Math.round(pitch)); }
  hush() { this.x.quiet(); }
  sounding() { return this.x.active(); }
}
