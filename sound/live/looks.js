// How each kind of gear stands on the live desk: numbers taken from the clips Jon liked (tools/engines_clips.js).
// `mix` holds the desk knobs of controls.js; what it leaves out is as listed there. `eq` is the fixed tone of the
// look: [kind, Hz, dB, q]; ['level', dB] = this look a little louder or softer. `trim` (dB) brings the kind to the level the desk was made for (-19 LUFS); `level` (dB) evens out what is left at the end.
// The first look of a kind is how it starts; the others are the liked clips themselves, each with the knobs of the
// instrument it was played with (`knobs`), so a page can offer "sound like that clip".
// A clip had its own tone and drive over everything; here each piece brings its own along, so six can play at once.

import { KIT_IDS, KIT_TITLES } from '../kits.js';

import { SOFTER_LOOKS as SOFT } from '../softerMixes.js';

const KIT_TRIMS = { singing: -6.3, robot: -4.7, dusty: -3.6, organbox: -5.1, club: -6.9, machine: -8, computer: -7.2, island: -6, breaks: -3.6, scrapyard: -7.5 }; // dB, measured with their own beats
/** The widths below are how much is ADDED, twice over. The knob has more to say: 0 is the exact middle, 0.1 is as the gear plays (strip.js). */
const knobFor = (w) => (w < 0.2 ? +(0.1 + w / 2).toFixed(3) : w);
const look = (id, name, mix, eq = [], knobs = null, more = {}) => Object.freeze({ id, name, mix: Object.freeze('width' in mix ? { ...mix, width: knobFor(mix.width) } : mix), eq: Object.freeze(eq), knobs, ...more });

export const LOOKS = Object.freeze({
  // Not machines: the effects board's way back and the giant cable synth. They come as they are.
  board: { trim: 0, looks: [look('start', 'As it comes', { drive: 0, width: 0, room: 0 })] },
  wall: { trim: 0, looks: [look('start', 'As it comes', { drive: 0, width: 0, room: 0 })] },
  boomyDrums: { trim: 0, looks: [
    look('start', 'Studio', { drive: 0.28, width: 0.3, room: 0.28, space: 0.05 }, [['bell', 180, 1, 0.8], ['bell', 1500, 1, 0.7]]),
    look('engine-boomy-a', 'Slow and huge', { drive: 0.7, width: 0.36, room: 0.44, space: 0.2 }, [['bell', 180, 2, 0.8], ['bell', 1500, 2, 0.7]], { 'kick.decay': 0.8, 'kick.tone': 0.8, 'kick.level': 0.68, 'clap.decay': 0.8, 'clap.tone': 0.3, 'clap.level': 0.95, 'closedHat.decay': 0.3, 'closedHat.tone': 0.3 }),
    look('engine-boomy-b', 'Hand drums', { drive: 0.2, width: 0.28, room: 0.2 }, [], { 'kick.decay': 0.1, 'kick.tone': 0.8, 'kick.level': 0.7, 'lowConga.level': 0.95, 'midConga.level': 0.9, 'highConga.level': 0.9, 'lowTom.level': 0.9 }),
  ] },
  punchyDrums: { trim: -1.8, looks: [
    look('start', 'Studio', { drive: 0.2, width: 0.24, room: 0.2 }, [['high', 6000, -1]]),
    look('engine-punchy-a', 'Dance floor', { drive: 0, width: 0.24, room: 0.23 }, [], { 'kick.level': 0.95, 'kick.attack': 0.7, 'kick.decay': 0.5, 'kick.tune': 0.5, 'clap.level': 0.8, 'openHat.level': 0.7, 'closedHat.level': 0.7 }),
    look('engine-punchy-b', 'Dusty and crooked', { drive: 0.7, width: 0.24, room: 0.14 }, [['high', 6000, -2]], { 'kick.level': 0.85, 'kick.tune': 0.75, 'kick.decay': 0.25, 'kick.attack': 0.35, 'snare.level': 0.95, 'snare.snap': 0.55, 'snare.tone': 0.7, 'snare.tune': 0.15, 'closedHat.level': 0.6, 'closedHat.decay': 0.7 }),
  ] },
  acidBox: { trim: 0, level: 0.9, looks: [
    look('start', 'Studio', { drive: 0.4, width: 0.65, room: 0.18, echo: 0.22 }, [['low', 90, 1]]),
    look('engine-acid-a', 'Alone, opening up', { drive: 0.44, width: 0.7, room: 0.17, echo: 0.27 }, [['low', 90, 2]], { wave: 0, resonance: 0.7, decay: 0.4, accent: 0.75, amount: 0.5, cutoff: 0.35 }),
    look('engine-acid-b', 'Slow and hollow', { drive: 0.32, width: 0.6, room: 0.2, echo: 0.17 }, [], { wave: 1, resonance: 0.5, decay: 0.75, accent: 0.55, amount: 0.4, cutoff: 0.42 }),
  ] },
  fatSynth: { trim: -1.5, looks: [
    look('start', 'Studio', { drive: 0.4, width: 0.7, room: 0.2, space: 0.08 }, [['bell', 1300, 3, 0.6], ['high', 4000, 3.7]]),
    look('engine-fat-bass', 'Bass', { drive: 0.52, width: 0.6, room: 0.2 }, [['bell', 1300, 5, 0.6], ['high', 3500, 5]], { range1: 3, range2: 3, range3: 2, wave1: 2, wave2: 3, wave3: 2, level1: 0.8, level2: 0.55, level3: 0.6, tune2: 0.08, tune3: -0.05, drive: 0.5, cutoff: 0.56, resonance: 0.3, amount: 0.74, attack: 0, decay: 0.42, sustain: 0.2, loudAttack: 0.03, loudDecay: 0.6, loudSustain: 0.75, track: 1 }),
    look('engine-fat-lead', 'Lead', { drive: 0.2, width: 0.9, space: 0.43, room: 0, echo: 0.47 }, [['high', 5500, 3]], { range1: 3, range2: 3, range3: 2, wave1: 2, wave2: 2, wave3: 3, level1: 0.8, level2: 0.7, level3: 0.35, tune2: 0.1, tune3: -0.08, glide: 0.38, drive: 0.55, cutoff: 0.74, resonance: 0.3, amount: 0.35, decay: 0.55, sustain: 0.55, track: 2, loudAttack: 0.2, loudSustain: 0.9, release: 1, loudDecay: 0.45 }),
    look('fat-lead-c', 'Big and warm', { drive: 0.35, width: 0.9, room: 0.1, space: 0.3, echo: 0.3 }, [['level', -1.8], ['bell', 240, 2, 0.8], ['bell', 3100, -2, 0.6], ['top', 10000, 0]], SOFT.leadC.knobs),
    look('fat-lead-d', 'Smooth and warm', { drive: 0.2, width: 0.6, room: 0.1, space: 0.3, echo: 0.3 }, [['bell', 350, -1, 0.8], ['bell', 2800, -2, 0.6], ['top', 9000, 0]], SOFT.leadD.knobs),
  ] },
  glowSynth: { trim: -2, level: -0.4, looks: [
    look('start', 'Studio', { drive: 0, width: 0.92, room: 0.16, space: 0.14, echo: 0.36 }, [['bell', 2400, -2, 0.8]]),
    look('engine-glow-a', 'Rolling pattern', { drive: 0, width: 0.9, room: 0.26, echo: 0.42 }, [['high', 6000, 1]], { range1: 1, range2: 1, wave1: 0.36, wave2: 0.6, tune2: 0.09, cutoff: 0.6, resonance: 0.35, amount: 0.45, attack: 0, decay: 0.45, sustain: 0.1, release: 0.4, loudDecay: 0.6, loudSustain: 0.5, loudRelease: 0.35, overload: 0.35, touch: 0.5 }),
    look('engine-glow-b', 'Slow tune', { drive: 0, width: 1, room: 0, space: 0.5, echo: 0.42 }, [['top', 9000, 0], ['bell', 2400, -5, 0.8]], { range1: 1, range2: 1, wave1: 0.45, wave2: 0.72, tune2: 0.08, glide: 0.25, cutoff: 0.63, resonance: 0.18, amount: 0.25, decay: 0.6, sustain: 0.5, loudAttack: 0.35, loudSustain: 0.95, loudRelease: 0.55, source: 0, target: 0, rate: 0.58, wobble: 0.1, overload: 0.3 }),
  ] },
  glassKeys: { trim: -2, looks: [
    look('start', 'Studio', { drive: 0, width: 0.6, room: 0.16, space: 0.14 }, [['bell', 300, 0.5, 0.7], ['high', 7000, -1]]),
    look('engine-glass-a', 'Electric piano', { drive: 0, width: 0.6, room: 0.06, space: 0.24 }, [['bell', 300, 1.5, 0.7], ['top', 6500, 0]]),
    look('engine-glass-b', 'Bass, pad, bell, brass', { drive: 0, width: 0.4, room: 0.4 }, [['high', 6000, 1]]),
  ] },
  tinyCalc: { trim: -2, looks: [
    look('start', 'Studio', { drive: 0, width: 0.8, room: 0.42 }, [['top', 3400, 0], ['bell', 2300, -7, 0.7], ['bell', 450, 2, 0.7]]),
    look('engine-calc-a', 'Toy tune', { drive: 0, width: 0.8, room: 0.42 }, [['top', 3400, 0], ['bell', 2300, -7, 0.7], ['bell', 450, 2, 0.7]], { tone: 3, octave: 1, balance: 0.5 }),
  ] },
  stringWall: { trim: -2.8, level: 0.7, looks: [
    look('start', 'Studio', { drive: 0, width: 0, space: 0.5, room: 0 }, [['top', 9000, 0], ['bell', 2300, -3, 0.8]]),
    look('engine-strings', 'Slow chords', { drive: 0, width: 0, space: 0.5, room: 0 }, [['top', 9000, 0], ['bell', 2300, -3, 0.8]], { low: 0.9, hollow: 0.1, high: 0.8, top: 0.3, attack: 0.42, release: 0.5, bright: 0.65, thin: 0.15, swirl: 0.85, depth: 0.55 }),
  ] },
  // No engine for these two: our own sounds. The chord synth follows its softer clips of round 2.
  chordSynth: { trim: 0, looks: [look('start', 'Studio', { drive: 0.12, width: 0.2, room: 0.1, space: 0.3 }, [['cut', 85, 0], ['bell', 280, -1.5, 0.8], ['bell', 3300, -1, 0.6]]),
    look('chord-pluck-c', 'Soft plucks', { drive: 0.12, width: 0.3, room: 0.2, space: 0.14 }, [['level', 1], ['cut', 85, 0], ['bell', 300, -1, 0.8], ['bell', 3300, -2, 0.6], ['top', 11000, 0]], SOFT.pluckC.knobs),
    look('chord-pluck-d', 'Soft with echo', { drive: 0.12, width: 0.6, room: 0.14, space: 0.12, echo: 0.42 }, [['level', 1.2], ['cut', 85, 0], ['bell', 320, -1, 0.8], ['bell', 3300, -2, 0.6], ['top', 10000, 0]], SOFT.pluckD.knobs)] },
  homeKeys: { trim: -3, looks: [look('start', 'Studio', { drive: 0.05, width: 0.1, room: 0.16, space: 0.08 })] },
  // New pieces without an engine; their numbers come from gear/NEW-GEAR.md
  handwave: { trim: -5, looks: [look('start', 'Studio', { drive: 0, width: 0.2, room: 0.1, space: 0.38, echo: 0.12 }, [['cut', 60, 0]])] },
  hexpads: { trim: -3, looks: [look('start', 'Studio', { drive: 0.1, width: 0.2, room: 0.24, space: 0.06 })] },
  padsampler: { trim: -3, looks: [look('start', 'Studio', { drive: 0.1, width: 0.1, room: 0.14, space: 0.03 })] },
  tapekeys: { trim: -4, looks: [look('start', 'Studio', { drive: 0, width: 0.1, room: 0.12, space: 0.3 }, [['cut', 60, 0]])] },
  wavedraw: { trim: -4, looks: [look('start', 'Studio', { drive: 0.1, width: 0.2, room: 0.12, space: 0.14, echo: 0.1 })] },
  ribbonbrass: { trim: -4, looks: [look('start', 'Studio', { drive: 0.05, width: 0.2, room: 0.08, space: 0.26 }, [['cut', 35, 0]])] },
  musicbox: { trim: -3, looks: [look('start', 'Studio', { drive: 0, width: 0.1, room: 0.18, space: 0.24, echo: 0.06 }, [['cut', 45, 0]])] },
  talkbox: { trim: -6, looks: [look('start', 'Studio', { drive: 0, width: 0.15, room: 0.14, space: 0.14, echo: 0.1 }, [['cut', 80, 0]])] },
  bowls: { trim: -2.5, looks: [look('start', 'Studio', { drive: 0, width: 0.2, room: 0.1, space: 0.42 }, [['cut', 30, 0]])] },
  dice: { trim: -1.5, looks: [look('start', 'Studio', { drive: 0.1, width: 0.15, room: 0.18, space: 0.1 }, [['cut', 28, 0]])] },
  deck: { trim: 0, looks: [look('start', 'Studio', { drive: 0, width: 0, room: 0, space: 0 })] },
  drumSet: { trim: 0, looks: [look('start', 'Studio', { drive: 0.08, width: 0, room: 0.04, space: 0 }, [['cut', 30, 0]])] },
  floor: { trim: -10.5, level: -10, looks: [look('start', 'Studio', { drive: 0.1, width: 0.15, room: 0.12, space: 0.2 }, [['cut', 28, 0]])] },
});
// The ten kits (kits.js) bring the whole mix of their approved clips along (kitMixes.js), so nothing is added here.
const KIT = (name, trim, level = 0) => ({ trim, level, looks: [look('start', name, { drive: 0, width: 0, room: 0 })] });
const KIT_DESKS = Object.freeze(Object.fromEntries(KIT_IDS.map((k) => ['kit:' + k, KIT(KIT_TITLES[k], KIT_TRIMS[k] || 0)])));
const PLAIN = Object.freeze({ trim: 0, looks: [look('start', 'Studio', { width: 0.3, room: 0.2 })] });
export const looksOf = (kind) => LOOKS[kind] || KIT_DESKS[kind] || PLAIN;
export const lookOf = (kind, id) => looksOf(kind).looks.find((l) => l.id === id) || looksOf(kind).looks[0];
