// The warm chord synth, second try (HANDOFF item 16). chordSynth.js is untouched and does the work; here each
// of its six voices gets its own fixed small difference in pitch and filter, as six real circuit cards have,
// and two whole machines can be stacked. The chorus keeps the measured figures.   Offsets [E].
import { ChordSynth } from './chordSynth.js';
import { Stacked, addKnobs } from './moreKnobs.js';

export const MORE = Object.freeze([{ id: 'uneven', label: 'UNEVEN', min: 0, max: 1, default: 0.5 }]);
const PITCH = [0.011, -0.024, 0.031, -0.008, 0.019, -0.033], CUT = [0.05, -0.11, 0.08, -0.03, 0.13, -0.07]; // semitones, octaves; at 1

export class ChordSynth2 extends ChordSynth {
  constructor(id, sampleRate, copy = 0) {
    super(id, sampleRate);
    addKnobs(this, MORE);
    const s = this.s;
    this.voices.forEach((v, i) => {
      const plain = Object.getPrototypeOf(v).control, j = (i + copy * 2) % 6, side = copy ? -1 : 1;
      v.control = (now) => {
        const a = s.semis, b = s.base;
        s.semis = a + PITCH[j] * side * now.uneven; s.base = b + CUT[j] * side * now.uneven;
        plain.call(v, now);
        s.semis = a; s.base = b;
      };
    });
    if (copy) { this.chorus.p = 0.37; this.lfo = 0.41; }
    this.snap();
  }
}

export const doubleChord = (id, sr, width = 0.45, cents = 6) => new Stacked(id, (i) => new ChordSynth2(id, sr, i), [{ pan: -width, semis: -cents / 100 }, { pan: width, semis: cents / 100 }]);
