// The tiny calculator, second version: VL1-emulator (see CREDITS.md). Same knobs and same three beat
// notes as sound/gear/tinyCalc.js; beats and patterns stay ours, the demo song of the original is not here.
import { DIGITS, DRUMS, KNOBS } from '../gear/tinyCalc.js';
import { HeldKeys, hz } from '../dsp/mono.js';
import { EngineGear } from './engine.js';
export { DRUMS, KNOBS };

/** The fixed tones as eight digits: the first five are the emulator's own, the horn is ours. */
export const FIXED = Object.freeze(['00453200', '10099630', '23099130', '33099130', '41071200', '61089120']);
export class PocketCalc extends EngineGear {
  constructor(id, sampleRate) {
    super(id, sampleRate, KNOBS, 'calc', 128, 0.15);
    this.keys = new HeldKeys(); this.beat = new Map(DRUMS.map((d, i) => [d.note, i]));
    this.snap();
  }
  push(n) {
    for (let i = 0; i < 8; i++) this.x.set(i, n.tone < 6 ? +FIXED[n.tone][i] : n[DIGITS[i]]);
    this.x.set(8, n.tempo - 9); this.x.set(9, Math.min(1, 2 * n.balance)); this.x.set(10, Math.min(1, 2 - 2 * n.balance));
  }
  pitchOf() { const i = this.keys.pick(2); return hz(this.keys.pitch[i] + this.keys.semis[i] + this.now.tune + 12 * (this.now.octave - 1)); }
  begin(pitch, vel, pan, rel, slide, semis) {
    const b = this.beat.get(pitch);
    if (b !== undefined) { this.x.drum(b, 0.3 + 0.7 * vel); return; }
    this.keys.add(pitch, semis, vel); this.x.on(this.pitchOf(), 0.5 + 0.5 * vel);
  }
  end(pitch) { if (this.keys.drop(pitch) && this.keys.n === 0) this.x.off(); }
  hush() { this.keys.n = 0; this.x.quiet(); }
  sounding() { return this.x.active(); }
}
