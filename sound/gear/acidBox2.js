// The acid box, second try (HANDOFF item 16). Same circuit as acidBox.js (accent capacitor, slide, uneven
// square), with what was missing: the wave is pushed INTO the ringing filter so it bends inside the loop,
// the loudness stage bends too, everything up to there runs at four times the speed, and it opens further.
//   [P] published   [E] own choice, tune by ear   (sound/SOURCES.md)
import { Halve } from '../dsp/waves.js';
import { DiodeLadder } from '../dsp/ladders.js';
import { hz, spread } from '../dsp/mono.js';
import { AcidBox } from './acidBox.js';
import { addKnobs } from './moreKnobs.js';

export const MORE = Object.freeze([
  { id: 'push', label: 'PUSH', min: 0, max: 1, default: 0.45 },   // how hard the wave hits the filter
  { id: 'bite', label: 'BITE', min: 0, max: 1, default: 0.35 },   // how hard the loudness stage is hit
]);

const REST = Math.tanh(0.12);

export class AcidBox2 extends AcidBox {
  constructor(id, sampleRate) {
    super(id, sampleRate);
    addKnobs(this, MORE);
    this.filter = new DiodeLadder(sampleRate * 4, 92);
    this.halve2 = new Halve(); this.ring = 0;
    this.snap();
  }
  settle() {
    super.settle();
    const n = this.now;
    if (n.push === undefined) return; // still inside the first constructor
    this.base = Math.log2(spread(240, 3400, n.cutoff)); // [E]
    this.sweep = 0.4 + 3.9 * n.amount; // [E] octaves
    this.feed = 0.4 * spread(1, 7, n.push) * (1 + 0.05 * this.k); // [E] some of the lows the ringing eats are given back
    this.hit = spread(0.7, 5, n.bite); // [E]
    this.after = 2.6 * (1 + 0.16 * this.k) / Math.pow(this.feed / 0.4, 0.55);
    this.out = 1 / Math.pow(this.hit, 0.6);
  }
  silence() { super.silence(); if (this.halve2) this.halve2.clear(); this.ring = 0; }
  /** Stays awake until the low cut behind the filter has settled too: stopping sooner clicks. */
  busy() { return super.busy() || this.ring > 1e-5; }

  sample() {
    const sr = this.sr;
    this.pitch += (this.goal - this.pitch) * this.slideStep;
    this.main *= this.accented ? this.accentFall : this.mainFall;
    this.rise += (this.main - this.rise) * this.riseStep;

    // The accent circuit, as in acidBox.js: its capacitor has no time to empty between close accents,
    // so each one in a row opens the filter further. [P]
    const push = this.accented ? this.rise * this.now.accent : 0, gc = this.gCap, gi = this.gIn;
    let mid = (push * gi + this.cap * gc) / (gi + gc + 1e-5);
    if (mid > push) mid = this.cap * gc / (gc + 1e-5);
    this.cap += (mid - this.cap) * gc * this.capStep;
    this.punch += (push - this.punch) * this.punchStep;

    let gate = 1;
    if (this.gate > 0) {
      this.gate--;
      gate = Math.min(1, this.gate / (this.gateHold * this.rel));
      if (this.gate === 0) { this.loudEnv = 0; gate = 0; }
    }
    if (this.attack) { this.loudEnv += this.attackStep; if (this.loudEnv >= 1) { this.loudEnv = 1; this.attack = false; } } else this.loudEnv *= this.loudFall;

    const cut = Math.pow(2, this.base + this.sweep * (this.rise - 0.22) + 4.8 * mid);
    this.filter.tune(cut < 19000 ? cut : 19000);
    const dt = Math.min(0.1, hz(this.pitch + this.now.tune) / (4 * sr)), k = Math.min(16.6, this.k * (1 + 0.12 * this.punch)); // [E] accents ring a little more
    const amp = this.after * this.loudEnv * gate * (0.72 + 0.95 * this.punch + 0.95 * mid) * this.hit;
    const a = this.step(dt, k, amp), b = this.step(dt, k, amp), c = this.step(dt, k, amp), d = this.step(dt, k, amp);
    const v = this.bass.high(this.halve.next(this.halve2.next(a, b), this.halve2.next(c, d))) * this.out;
    this.ring = Math.max(v < 0 ? -v : v, this.ring * 0.997);
    return v;
  }
  /** One of four small steps: wave, bending filter, bending loudness stage. */
  step(dt, k, amp) {
    const v = this.filter.run(this.osc.next(dt) * this.feed + 0.06, k) * amp;
    return Math.tanh(v * 0.8 + 0.12) - REST;
  }
}
