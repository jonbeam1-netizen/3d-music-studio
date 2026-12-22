// The glowing synth, second version: our melting oscillators through the "Improved" ladder filter
// (see CREDITS.md). Same knobs as sound/gear/glowSynth.js.
import { KNOBS } from '../gear/glowSynth.js';
import { Drift, spread } from '../dsp/mono.js';
import { FILTER, LadderGear, S } from './ladderGear.js';
export { KNOBS };

const s = (v) => spread(0.001, 10, v); // seconds
export class GlowLadder extends LadderGear {
  constructor(id, sampleRate) {
    super(id, sampleRate, KNOBS, 2, 0.7);
    this.d1 = new Drift(41); this.d2 = new Drift(5555);
    this.put(S.MODEL, FILTER.improved); this.put(S.STEADY, 1); this.put(S.MELT, 1); this.put(S.RATIO3, 1); this.put(S.LEVEL3, 0); this.put(S.NOISE, 0); this.put(S.WHEEL, 0); this.put(S.KEYS3, 1);
    this.snap();
  }
  push(n) {
    const age = n.drift * 0.4;
    this.order = n.order;
    this.put(S.RATIO1, 2 ** (n.range1 - 1 + n.octave + (n.tune + this.d1.next() * age) / 12)); this.put(S.RATIO2, 2 ** (n.range2 - 1 + n.octave + (n.tune + n.tune2 + this.d2.next() * age) / 12));
    this.put(S.LEVEL1, n.level1); this.put(S.LEVEL2, n.level2); this.put(S.WAVE1, n.wave1); this.put(S.WAVE2, n.wave2); this.put(S.SYNC, n.sync);
    this.put(S.GLIDE, n.glide < 0.001 ? 1000 : 36 / (spread(0.02, 5, n.glide) * this.sr));
    this.put(S.BASE, Math.log2(spread(20, 16000, n.cutoff))); this.put(S.AMOUNT, 5 * n.amount); this.put(S.TRACK, n.track); this.put(S.TOUCH, 2 * n.touch);
    const gain = 0.4 * (1 + 5 * n.overload * n.overload + n.overload), dirt = 0.4 + 2.6 * n.overload;
    this.put(S.INPUT, gain); this.put(S.DIRT, dirt); this.put(S.SLOPE, n.slope); this.put(S.RESONANCE, 4.3 * n.resonance);
    this.put(S.OUTPUT, 1.6 * (1 + n.overload) / (gain / 0.4) ** 0.55 * (1 + 0.5 * n.resonance));
    this.put(S.ATTACK, s(n.attack)); this.put(S.DECAY, s(n.decay)); this.put(S.SUSTAIN, n.sustain); this.put(S.RELEASE, s(n.release) * this.rel);
    this.put(S.ATTACK2, s(n.loudAttack)); this.put(S.DECAY2, s(n.loudDecay)); this.put(S.SUSTAIN2, n.loudSustain); this.put(S.RELEASE2, s(n.loudRelease) * this.rel);
    this.put(S.LFO, spread(0.2, 50, n.rate) / this.sr); this.put(S.SOURCE, n.source);
    const w = n.wobble * n.wobble, to = n.target, big = n.source === 4 ? 2 : 1;
    this.put(S.W_PITCH, to === 0 ? 12 * big * w : 0); this.put(S.W_PITCH2, to === 1 ? 12 * big * w : 0); this.put(S.W_FILTER, to === 2 ? 4 * w : 0); this.put(S.W_WAVE, to === 3 ? n.wobble * 0.5 : 0);
  }
}
