// The acid box, second version: Open303 (see CREDITS.md). Same knobs as sound/gear/acidBox.js.
// `slide` above 0 = the pitch glides, no new envelope. Harder than ACCENT_FROM = an accent.
import { ACCENT_FROM, KNOBS } from '../gear/acidBox.js';
import { spread } from '../dsp/mono.js';
import { EngineGear } from './engine.js';
export { ACCENT_FROM, KNOBS };

export class AcidLine extends EngineGear {
  constructor(id, sampleRate) {
    super(id, sampleRate, KNOBS, 'acid', 32, 2.5);
    this.x.set(6, -12); this.x.set(8, 60);
    this.held = -1; this.on = false; this.silent = 0;
    this.snap();
  }
  push(n) {
    const x = this.x;
    x.set(0, n.wave); x.set(1, spread(314, 2394, n.cutoff)); x.set(2, 100 * n.resonance); x.set(3, 100 * n.amount);
    x.set(4, spread(200, 2000, n.decay)); x.set(5, 100 * n.accent); x.set(7, n.tune);
  }
  begin(pitch, vel, pan, rel, slide) {
    this.x.on(Math.round(pitch), vel > ACCENT_FROM ? 1 : 0, slide > 0 && this.held >= 0 ? 1 : 0);
    this.held = pitch; this.on = true; this.silent = 0;
  }
  end(pitch) { if (pitch === this.held) { this.x.off(); this.held = -1; } }
  hush() { this.x.quiet(); this.held = -1; this.on = false; }
  sounding() { return this.on ? 1 : 0; }
  /** The engine never says when it is done: listen for it. */
  tick(moved) {
    if (moved) this.push(this.now);
    if (this.held >= 0) return;
    let top = 0; for (let i = 0; i < 32; i++) { const v = Math.abs(this.L[i]); if (v > top) top = v; }
    this.silent = top < 2e-5 ? this.silent + 1 : 0;
    if (this.silent > this.sr * 0.05 / 32) this.on = false;
  }
}
