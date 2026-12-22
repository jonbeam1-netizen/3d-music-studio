// The boomy drum machine, second version: Plaits' analog drum models (see CREDITS.md). Same drums and
// same knobs as sound/gear/boomyDrums.js, so its panel fits. Kick, snare and hats are the models as
// they are; the other drums are put together from parts of the same engine.
import { DRUMS } from '../gear/boomyDrums.js';
import { knobsOf } from '../dsp/drumBox.js';
import { spread } from '../dsp/mono.js';
import { Kit, MODEL as M } from './kit.js';
export { DRUMS };
export const KNOBS = knobsOf(DRUMS);

const tom = (hz, breath, q, level, pan) => ({ model: M.boom, level, pan, make: (k, put) => put(hz * 2 ** ((k.tune - 0.5) * 0.8), 0.35, q + 0.3 * (k.decay - 0.5), 0.5, 0.25, 0, breath, spread(0.03, 0.3, k.decay)) });
const HOW = {
  kick: { model: M.boom, level: 0.72, make: (k, put) => put(50, 0.2 + 0.8 * k.tone, 0.5 + 0.5 * k.decay, 0.6, 0.3, 0.72, 0, 0.1) },
  snare: { model: M.crack, level: 1, make: (k, put) => put(180, 0.2 + 0.7 * k.tone, 0.25 + 0.55 * k.decay, 0.35 + 0.6 * k.snap) },
  lowTom: tom(82, 0.14, 0.46, 0.95, -0.4), midTom: tom(124, 0.12, 0.46, 0.95, -0.1), highTom: tom(168, 0.1, 0.46, 0.95, 0.3),
  lowConga: tom(170, 0, 0.4, 0.85, -0.3), midConga: tom(252, 0, 0.4, 0.85, 0.15), highConga: tom(372, 0, 0.4, 0.85, 0.4),
  rim: { model: M.stick, level: 0.45, pan: 0.25, make: (k, put) => put(1050, 420, 0.005, 0.007, 1, 11, 220) },
  claves: { model: M.stick, level: 0.36, pan: -0.35, make: (k, put) => put(1480, 760, 0.007, 0.008, 0.4, 7, 350) },
  clap: { model: M.clap, level: 1.8, pan: -0.12, make: (k, put) => put(spread(750, 1600, k.tone), 2.2, 0.0105, spread(0.02, 0.09, k.decay), spread(0.06, 0.3, k.decay), 0.4, 500) },
  shaker: { model: M.shake, level: 0.5, pan: 0.4, make: (k, put) => put(3400, 0.009, 0.018) },
  cowbell: { model: M.bell, level: 0.3, pan: 0.2, make: (k, put) => put(430, 636, 700, 0.9, 0.012, 0.045, 0.55) },
  cymbal: { model: M.hat, level: 0.8, pan: -0.3, make: (k, put) => put(300, 0.72 + 0.2 * k.tone, 0.5 + 0.3 * k.decay, 0.85, 0.62 + 0.18 * k.tone, 0.72 + 0.25 * k.decay, 0.6) },
  openHat: { model: M.hat, level: 0.72, pan: 0.22, make: (k, put) => put(330, 0.72 + 0.2 * k.tone, 0.45 + 0.35 * k.decay, 0.8, 0, 0, 0) },
  closedHat: { model: M.hat, level: 0.72, pan: 0.22, shuts: 'openHat', make: (k, put) => put(330, 0.72 + 0.2 * k.tone, 0.08 + 0.35 * k.decay, 0.8, 0, 0, 0) },
};
export class BoomyKit extends Kit { constructor(id, sampleRate) { super(id, sampleRate, KNOBS, DRUMS, HOW, 1.1); } }
