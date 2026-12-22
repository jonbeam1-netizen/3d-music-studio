// The starting boards: whole settings with a name. Only what differs from the start is written down;
// everything else is as in defaultParams(). `chain` = the pedals that are on, in their order; the others
// line up behind them. Which gear spots are sent stays as the players have set it.
import { IDS, KNOBS } from './board.js';

const known = new Set(KNOBS.map((k) => k.id));
/** A board from its pedals: { fuzz: { gain: 0.7 }, ... } in the order of the chain. */
function board(name, what, chain, level = 0.5) {
  const ids = Object.keys(chain), row = [...ids, ...IDS.filter((id) => !ids.includes(id))], params = {};
  for (const k of KNOBS) if (!k.id.startsWith('way')) params[k.id] = k.default;
  params.level = level; // measured, so that no board is much louder than the plain sound
  row.forEach((id, i) => { params[id + '.place'] = i; });
  for (const id of ids) { params[id + '.on'] = 1; for (const [k, v] of Object.entries(chain[id])) { if (!known.has(`${id}.${k}`)) throw new Error(`No knob ${id}.${k}`); params[`${id}.${k}`] = v; } }
  return Object.freeze({ name, what, params: Object.freeze(params) });
}

export const BOARDS = Object.freeze([
  board('Clean Start', 'Everything off. Step on something!', {}),
  board('Dub Echo', 'A worn tape echo that nearly runs away, into dripping springs', { warm: { gain: 0.2, tone: 0.45 }, tape: { beat: 4, again: 0.68, heads: 0, wobble: 0.5, mix: 0.42 }, spring: { time: 0.6, drip: 0.75, tone: 0.4, mix: 0.34 } }, 0.29),
  board('Space Pad', 'Slow swirls and a choir that grows out of a huge hall', { chorus: { speed: 0.22, depth: 0.55, mix: 0.6 }, phaser: { speed: 0.12, depth: 0.7, ring: 0.3, steps: 1 }, bucket: { beat: 6, again: 0.45, dark: 0.5, mix: 0.24 }, hall: { time: 0.72, tone: 0.5, shimmer: 0.6, mix: 0.46 } }, 0.33),
  board('Broken Radio', 'A tiny speaker, a flat battery and rough steps', { crusher: { bits: 0.62, rate: 0.6, tone: 0.5 }, fuzz: { gain: 0.35, tone: 0.55, starve: 0.55, level: 0.45 }, amp: { gain: 0.45, bass: 0.15, mid: 0.8, treble: 0.45, box: 1 }, spring: { time: 0.25, drip: 0.2, tone: 0.35, mix: 0.2 } }, 0.27),
  board('Stadium Lead', 'Squeezed, roaring, doubled, and echoing over the crowd', { squeeze: { sustain: 0.6, snap: 0.35 }, heavy: { gain: 0.6, low: 0.5, mid: 0.68, high: 0.42 }, amp: { gain: 0.3, bass: 0.5, mid: 0.6, treble: 0.5, box: 2 }, chorus: { speed: 0.25, depth: 0.35, mix: 0.38 }, tape: { beat: 4, again: 0.4, heads: 0, wobble: 0.2, mix: 0.24 }, hall: { time: 0.5, tone: 0.5, mix: 0.24 } }, 0.31),
  board('Sunday Organ', 'Warm tubes into a slowly turning speaker', { octave: { down: 0.35, up: 0.3, dry: 0.85 }, warm: { gain: 0.3, body: 0.6, tone: 0.4 }, rotary: { speed: 1, growl: 0.4, width: 0.85 }, spring: { time: 0.35, drip: 0.25, tone: 0.45, mix: 0.2 } }, 0.38),
  board('Pocket Funk', 'A quacking wah that listens to your notes', { squeeze: { sustain: 0.55, snap: 0.6 }, wah: { by: 1, foot: 0.12, sweep: 0.85, bite: 0.6 }, warm: { gain: 0.3, body: 0.6 }, bucket: { beat: 2, again: 0.2, dark: 0.55, mix: 0.18 } }, 0.4),
  board('Jet Runway', 'A whoosh that takes off in time with the song', { warm: { gain: 0.42 }, flanger: { bars: 1, depth: 0.85, jet: 0.88, mix: 0.6 }, tremolo: { beat: 0, depth: 0.45, shape: 0.35, sides: 0.7 }, hall: { time: 0.35, tone: 0.5, mix: 0.2 } }, 0.4),
  board('Robot Choir', 'Notes turned into metal voices with a deep floor', { octave: { two: 0.3, down: 0.6, up: 0.2, dry: 0.7 }, ring: { pitch: 0.38, wobble: 0.18, speed: 0.35, mix: 0.5 }, phaser: { speed: 0.3, ring: 0.6, steps: 2 }, bucket: { beat: 4, again: 0.5, dark: 0.4, mix: 0.28 }, hall: { time: 0.4, mix: 0.24 } }, 0.38),
  board('Desert Surf', 'Shaking loudness and springs that splash', { warm: { gain: 0.22, tone: 0.62 }, tremolo: { beat: 1, depth: 0.62, shape: 0.12 }, amp: { gain: 0.25, bass: 0.45, mid: 0.5, treble: 0.62, box: 2 }, spring: { time: 0.7, drip: 0.85, tone: 0.65, mix: 0.44 } }, 0.22),
]);
