// The fat wooden synth, second version: our oscillators through a circuit simulation of the ladder
// filter (see CREDITS.md). Same knobs as sound/gear/fatSynth.js; the lowest key wins.
import { KNOBS } from '../gear/fatSynth.js';
import { Drift, spread } from '../dsp/mono.js';
import { FILTER, LadderGear, S } from './ladderGear.js';
export { KNOBS };

// Outside of push, because push runs all the time and must not make anything new.
const ratio = (range, semis) => 2 ** ((range === 0 ? -7 : range - 3) + semis / 12), a = (v) => spread(0.001, 10, v), d = (v) => spread(0.004, 35, v);
const WAVE3 = [0, 6, 2, 3, 4, 5]; // the third oscillator has a falling saw where the others have the shark
export class FatLadder extends LadderGear {
  constructor(id, sampleRate) {
    super(id, sampleRate, KNOBS, 0, 1);
    this.d1 = new Drift(11); this.d2 = new Drift(222); this.d3 = new Drift(3333);
    this.put(S.MODEL, FILTER.simulation); this.put(S.SLOPE, 3); this.put(S.STEADY, 0); this.put(S.MELT, 0); this.put(S.LFO, 0); this.put(S.SOURCE, 0); this.put(S.TOUCH, 0.6);
    this.snap();
  }
  push(n) {
    const age = n.drift * 0.4;
    this.put(S.RATIO1, ratio(n.range1, n.tune + this.d1.next() * age)); this.put(S.RATIO2, ratio(n.range2, n.tune + n.tune2 + this.d2.next() * age)); this.put(S.RATIO3, ratio(n.range3, n.tune + n.tune3 + this.d3.next() * age));
    this.put(S.LEVEL1, n.level1); this.put(S.LEVEL2, n.level2); this.put(S.LEVEL3, n.level3); this.put(S.WAVE1, n.wave1); this.put(S.WAVE2, n.wave2); this.put(S.WAVE3, WAVE3[n.wave3]);
    this.put(S.NOISE, n.noise); this.put(S.PINK, n.pink); this.put(S.KEYS3, n.keys3);
    const gain = 0.35 * spread(0.5, 8, n.drive);
    this.put(S.INPUT, gain);
    // A ringing ladder loses its bass, that is its character; a little of the loudness is given back.
    this.put(S.OUTPUT, 1.5 / (gain / 0.35) ** 0.6 * (1 + 0.5 * n.resonance));
    this.put(S.RESONANCE, n.resonance * 4.4);
    this.put(S.GLIDE, n.glide < 0.001 ? 1 : 1 - Math.exp(-3 / (spread(0.005, 10, n.glide) * this.sr)));
    this.put(S.BASE, Math.log2(spread(20, 20000, n.cutoff))); this.put(S.AMOUNT, 4 * n.amount); this.put(S.TRACK, n.track / 3);
    this.put(S.ATTACK, a(n.attack)); this.put(S.DECAY, d(n.decay)); this.put(S.SUSTAIN, n.sustain); this.put(S.RELEASE, n.release ? d(n.decay) * this.rel : 0.015);
    this.put(S.ATTACK2, a(n.loudAttack)); this.put(S.DECAY2, d(n.loudDecay)); this.put(S.SUSTAIN2, n.loudSustain); this.put(S.RELEASE2, n.release ? d(n.loudDecay) * this.rel : 0.015);
    this.put(S.WHEEL, n.wheel * n.wheel); this.put(S.TO_PITCH3, n.wheelPitch ? 7 : 0); this.put(S.TO_FILTER3, n.wheelFilter ? 2 : 0);
  }
}
