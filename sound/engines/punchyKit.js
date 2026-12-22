// The punchy drum machine, second version: Plaits' synthetic drum models (see CREDITS.md). Same drums
// and same knobs as sound/gear/punchyDrums.js. Kick, snare and hats are the models as they are; toms
// use the kick model, clap, rim and cymbals are put together from parts of the same engine.
import { DRUMS, KNOBS } from '../gear/punchyDrums.js';
import { spread } from '../dsp/mono.js';
import { Kit, MODEL as M } from './kit.js';
export { DRUMS, KNOBS };

const tom = (hz, pan) => ({ model: M.thud, level: 0.75, pan, make: (k, put) => put(hz * 2 ** ((k.tune - 0.5) * 0.8), 0.45, 0.45 + 0.35 * k.decay, 0.2, 0.5, 0.4, 0.35, spread(0.02, 0.09, k.decay)) });
const HOW = {
  kick: { model: M.thud, level: 0.72, make: (k, put) => put(spread(40, 68, k.tune), 0.4 + 0.6 * k.attack, 0.42 + 0.45 * k.decay, 0.4, 0.35 + 0.65 * k.attack, 0.35, 0, 0.1) },
  snare: { model: M.snap, level: 0.95, make: (k, put) => put(spread(145, 265, k.tune), 0.15 + 0.4 * k.tone, 0.25 + 0.45 * k.tone, 0.4 + 0.6 * k.snap) },
  lowTom: tom(88, -0.35), midTom: tom(130, -0.05), highTom: tom(180, 0.3),
  rim: { model: M.stick, level: 0.55, pan: 0.25, make: (k, put) => put(640, 330, 0.007, 0.01, 0.9, 12, 200) },
  clap: { model: M.clap, level: 2.2, pan: -0.12, make: (k, put) => put(1150, 1.3, 0.0105, 0.03, 0.1, 0.4, 650) },
  closedHat: { model: M.ring, level: 0.44, pan: 0.22, shuts: 'openHat', make: (k, put) => put(360, 0.84, 0.25 + 0.35 * k.decay, 0.95, 0, 0, 0) },
  openHat: { model: M.ring, level: 0.44, pan: 0.22, make: (k, put) => put(360, 0.82, 0.55 + 0.4 * k.decay, 0.95, 0, 0, 0) },
  crash: { model: M.ring, level: 0.7, pan: -0.3, make: (k, put) => put(spread(200, 400, k.tune), 0.8, 1.12, 0.98, 0.62, 0.9, 0.5) },
  ride: { model: M.ring, level: 0.26, pan: 0.4, make: (k, put) => put(spread(260, 460, k.tune), 0.76, 0.85, 0.93, 0.84, 0.4, 0.7) },
};
export class PunchyKit extends Kit { constructor(id, sampleRate) { super(id, sampleRate, KNOBS, DRUMS, HOW, 1.3); } }
