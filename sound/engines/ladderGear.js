// What the fat and the glowing synth share: one note at a time on the ladder engine (src/ladder.cpp).
import { HeldKeys } from '../dsp/mono.js';
import { EngineGear } from './engine.js';

/** The settings of the engine, in its order. */
export const S = Object.freeze(Object.fromEntries(['RATIO1', 'RATIO2', 'RATIO3', 'LEVEL1', 'LEVEL2', 'LEVEL3', 'WAVE1', 'WAVE2', 'WAVE3', 'NOISE', 'PINK', 'INPUT', 'OUTPUT', 'MODEL', 'SLOPE', 'RESONANCE',
  'GLIDE', 'STEADY', 'BASE', 'AMOUNT', 'TRACK', 'ATTACK', 'DECAY', 'SUSTAIN', 'RELEASE', 'ATTACK2', 'DECAY2', 'SUSTAIN2', 'RELEASE2', 'KEYS3', 'WHEEL', 'TO_PITCH3', 'TO_FILTER3',
  'LFO', 'SOURCE', 'W_PITCH', 'W_PITCH2', 'W_FILTER', 'W_WAVE', 'SYNC', 'DIRT', 'MELT', 'TOUCH'].map((n, i) => [n, i])));
/** The three filters that may be used (CREDITS.md says whose they are). */
export const FILTER = Object.freeze({ simulation: 0, improved: 1, tuned: 2 });

export class LadderGear extends EngineGear {
  constructor(id, sampleRate, knobs, order, gain) {
    super(id, sampleRate, knobs, 'ladder', 16, gain);
    this.keys = new HeldKeys(); this.order = order; this.goal = 60; this.rel = 1;
    this.sent = new Float64Array(64).fill(NaN); this.l = 1; this.r = 1;
  }
  /** Hands one setting over, only if it is new. */
  put(i, v) { if (this.sent[i] !== v) { this.sent[i] = v; this.x.set(i, v); } }
  tick() { this.push(this.now); } // always: the oscillators wander a little
  begin(pitch, vel, pan, rel, slide, semis) {
    const held = this.keys.n > 0, was = held ? this.keys.pitch[this.keys.pick(this.order)] : -1;
    this.keys.add(pitch, semis, vel);
    const i = this.keys.pick(this.order);
    if (held && this.keys.pitch[i] === was && was !== pitch) return; // another key has the say
    this.rel = rel; this.goal = this.keys.pitch[i] + this.keys.semis[i];
    const sounding = this.sounding() > 0;
    if (!sounding) this.push(this.now);
    this.x.on(this.goal, this.force(vel), sounding && (slide > 0 || (held && was !== pitch)) && !this.now.again ? 1 : 0);
  }
  force(vel) { return vel; }
  end(pitch) {
    if (!this.keys.drop(pitch)) return;
    if (this.keys.n === 0) { this.x.off(); return; }
    const i = this.keys.pick(this.order), goal = this.keys.pitch[i] + this.keys.semis[i];
    if (goal !== this.goal) { this.goal = goal; this.x.move(goal); }
  }
  hush() { this.keys.n = 0; this.x.quiet(); }
  sounding() { return this.x.active(); }
}
