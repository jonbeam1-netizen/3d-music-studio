// The string machine: Plaits' string tones and ensemble (see CREDITS.md). A new piece, up to 12 keys.
import { defaultsOf, presetsOf, spread } from '../dsp/mono.js';
import { EngineGear } from './engine.js';

const knob = (id, label, def, min = 0, max = 1) => ({ id, label, min, max, default: def });
export const KNOBS = Object.freeze([
  knob('low', 'LOW STRINGS', 0.7), knob('hollow', 'HOLLOW', 0.2), knob('high', 'HIGH STRINGS', 0.6), knob('reed', 'REED', 0), knob('top', 'TOP', 0.2),
  knob('attack', 'ATTACK', 0.45), knob('release', 'RELEASE', 0.5), knob('bright', 'BRIGHTNESS', 0.6), knob('thin', 'LOW CUT', 0.25),
  knob('swirl', 'SWIRL', 0.8), knob('depth', 'SWIRL DEPTH', 0.5), knob('tune', 'TUNE', 0, -1, 1), knob('volume', 'VOLUME', 0.8),
]);
export const defaultParams = () => defaultsOf(KNOBS);
export const PRESETS = presetsOf(KNOBS, [
  { name: 'Curtain', params: {} },
  { name: 'Attic Orchestra', params: { low: 1, hollow: 0, high: 0.9, top: 0.4, attack: 0.3, bright: 0.75, depth: 0.7 } },
  { name: 'Cold Window', params: { low: 0.2, hollow: 0.7, high: 0.3, reed: 0.6, top: 0.3, attack: 0.55, release: 0.65, bright: 0.5 } },
]);

export class StringWall extends EngineGear {
  constructor(id, sampleRate) { super(id, sampleRate, KNOBS, 'strings', 128, 1); this.snap(); }
  push(n) {
    const x = this.x, sum = Math.max(1, 0.8 * (n.low + n.hollow + n.high + n.reed + n.top)); // all stops together must not run over
    x.set(0, n.low / sum); x.set(1, n.hollow / sum); x.set(2, n.high / sum); x.set(3, n.reed / sum); x.set(4, 0.7 * n.top / sum); x.set(5, 0); x.set(6, 0.3 * n.top / sum);
    x.set(7, spread(0.005, 3, n.attack)); x.set(8, spread(0.02, 6, n.release)); x.set(9, spread(400, 14000, n.bright)); x.set(10, spread(30, 800, n.thin));
    x.set(11, n.swirl); x.set(12, n.depth); x.set(13, n.tune);
  }
  begin(pitch, vel, pan, rel, slide, semis) { this.x.on(Math.round(pitch), vel, pan, semis + pitch - Math.round(pitch)); }
  end(pitch) { this.x.off(Math.round(pitch)); }
  hush() { this.x.quiet(); }
  sounding() { return this.x.active(); }
}
