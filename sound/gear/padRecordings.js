// The recordings of the pad sampler. None of them is a file: our own ten kits (drumKits.js), chord synth, fat synth, glass keys,
// acid box and air singer play one hit each into memory, the first time a set is used, a little at a time.
// What a pad records: PADS below. How long and how loud each came out was measured once: padLevels.js.
import { Crunch } from '../dsp/forge.js';
import { Drive } from '../dsp/desk.js';
import { StrikeBox } from '../dsp/strikes.js';
import { Forge } from '../dsp/forge.js';
import { AcidBox2 } from './acidBox2.js';
import { ChordSynth2 } from './chordSynth2.js';
import { KITS, makeKit } from './drumKits.js';
import { FatSynth2 } from './fatSynth2.js';
import { GlassKeys, PRESETS as GLASS } from './glassKeys.js';
import { HandWave } from './handwave.js';
import { GAINS, SIZES } from './padLevels.js';

const SYNTHS = {
  stab: [ChordSynth2, { saw: 1, pulse: 1, width: 0.4, widthBy: 1, sub: 0.3, cutoff: 0.6, resonance: 0.2, amount: 0.42, attack: 0, decay: 0.36, sustain: 0.1, release: 0.25, chorus: 1, uneven: 0.6 }],
  pad: [ChordSynth2, { saw: 1, pulse: 1, width: 0.6, sub: 0.3, cutoff: 0.6, resonance: 0.12, amount: 0.12, attack: 0.18, decay: 0.55, sustain: 0.8, release: 0.45, chorus: 2, uneven: 0.7 }],
  church: [ChordSynth2, { saw: 0, pulse: 1, width: 0, widthBy: 1, sub: 0.7, cutoff: 0.62, resonance: 0.05, amount: 0, attack: 0.02, sustain: 1, release: 0.18, chorus: 3, uneven: 0.3 }],
  kettle: [ChordSynth2, { saw: 1, pulse: 0, sub: 0.1, cutoff: 0.45, resonance: 0.62, amount: 0.35, attack: 0.02, decay: 0.45, sustain: 0.25, release: 0.4, chorus: 2, uneven: 0.8 }],
  piano: [GlassKeys, GLASS[0].params], rubber: [GlassKeys, GLASS[1].params], bell: [GlassKeys, { ...GLASS[2].params, bright: -0.35 }],
  sub: [FatSynth2, { range1: 2, range2: 1, range3: 1, wave1: 0, wave2: 0, wave3: 2, level1: 0.8, level2: 0.8, level3: 0.15, cutoff: 0.36, resonance: 0.1, amount: 0.35, decay: 0.4, sustain: 0.5, loudAttack: 0, loudDecay: 0.6, loudSustain: 0.9, drive: 0.5 }],
  growl: [FatSynth2, { range1: 2, range2: 2, range3: 1, wave1: 2, wave2: 3, wave3: 3, level1: 0.8, level2: 0.6, level3: 0.6, tune2: 0.09, cutoff: 0.5, resonance: 0.35, amount: 0.7, decay: 0.36, sustain: 0.25, loudDecay: 0.6, loudSustain: 0.75, drive: 0.7 }],
  lead: [FatSynth2, { range1: 3, range2: 3, range3: 2, wave1: 2, wave2: 2, wave3: 3, level1: 0.8, level2: 0.7, level3: 0.35, tune2: 0.1, tune3: -0.08, cutoff: 0.62, resonance: 0.3, amount: 0.4, decay: 0.5, sustain: 0.55, loudSustain: 0.9, release: 1, drive: 0.5 }],
  acid: [AcidBox2, { cutoff: 0.36, resonance: 0.82, amount: 0.62, decay: 0.42, accent: 0.8, wave: 0, push: 0.5, bite: 0.4, volume: 0.9 }], hollow: [AcidBox2, { cutoff: 0.34, resonance: 0.5, amount: 0.5, decay: 0.55, accent: 0.6, wave: 1, push: 0.4, bite: 0.4, volume: 0.9 }],
  ooh: [HandWave, { voice: 1, mouth: 0.22, bright: 0.55, breath: 0.3, wobble: 0.3, wobbleWait: 0.2, swell: 0.12, warm: 0.2 }], aah: [HandWave, { voice: 1, mouth: 0.52, bright: 0.6, breath: 0.25, wobble: 0.3, wobbleWait: 0.2, swell: 0.12, warm: 0.2 }], bow: [HandWave, { voice: 2, mouth: 0.4, bright: 0.5, breath: 0.2, wobble: 0.3, wobbleWait: 0.3, swell: 0.18, warm: 0.4 }],
};
/** Drums: [name, note in the kit, keys up or down]. Played ones: [name, synth, notes, seconds held, seconds of the whole recording]. */
export const PADS = Object.freeze({
  singing: { push: 3, pads: [['LONG KICK', 36], ['SNARE', 38], ['TICK', 42], ['OPEN TICK', 46], ['CLAP', 39], ['SNAP', 37], ['LOW TOM', 45], ['TOM', 47], ['HIGH TOM', 50], ['CRASH', 49], ['OOH', 'ooh', [69], 0.5, 1], ['OOH LOW', 'ooh', [64], 0.5, 1], ['VOICES', 'aah', [57, 60, 64], 0.9, 1.6], ['VOICES 2', 'aah', [53, 57, 60], 0.9, 1.6], ['BELL', 'bell', [69], 0.3, 1.6], ['DEEP BASS', 'sub', [33], 0.7, 1]] },
  robot: { push: 5, pads: [['KICK', 36], ['SNARE', 38], ['HAT', 42], ['OPEN HAT', 46], ['CLAP', 39], ['RIM', 37], ['ZAP', 45], ['HIGH ZAP', 47], ['TIN', 56], ['CRASH', 49], ['STAB', 'stab', [50, 53, 57, 60], 0.14, 0.7], ['STAB UP', 'stab', [53, 57, 60, 64], 0.14, 0.7], ['BUZZ', 'kettle', [50, 57, 62, 65], 0.5, 1.4], ['SQUELCH', 'acid', [50], 0.16, 0.4], ['SQUELCH LOW', 'acid', [38], 0.2, 0.5], ['BASS', 'growl', [38], 0.22, 0.5]] },
  dusty: { grit: { rate: 19000, bits: 9, top: 6000 }, push: 5, pads: [['KICK', 36], ['SNARE', 38], ['HAT', 42], ['OPEN HAT', 46], ['SNAP', 39], ['CLICK', 37], ['BIG HAND DRUM', 45], ['BONGO', 47], ['SHAKER', 70], ['CRASH', 49], ['PIANO 1', 'piano', [45, 55, 60, 64, 71], 1.0, 1.9], ['PIANO 2', 'piano', [41, 55, 60, 64, 69], 1.0, 1.9], ['PIANO 3', 'piano', [40, 55, 59, 62, 67], 1.0, 1.9], ['BOWED', 'bow', [64], 0.7, 1.2], ['HUM', 'ooh', [57], 0.7, 1.2], ['BASS', 'sub', [33], 0.5, 0.8]] },
  organbox: { push: 2, pads: [['BUMP', 36], ['BRUSH', 38], ['TICK', 42], ['OPEN', 46], ['WOOD', 37], ['LOW WOOD', 75], ['LOW HAND', 45], ['HAND', 47], ['SCRAPER', 50], ['SHAKER', 70], ['CHURCH 1', 'church', [48, 55, 60, 64], 0.7, 1.1], ['CHURCH 2', 'church', [45, 57, 60, 64], 0.7, 1.1], ['CHURCH 3', 'church', [41, 53, 60, 65], 0.7, 1.1], ['CHURCH 4', 'church', [43, 55, 59, 62], 0.7, 1.1], ['PEDAL', 'church', [36], 0.6, 1], ['BASS', 'hollow', [36], 0.3, 0.6]] },
  club: { push: 3, pads: [['KICK', 36], ['CLAP', 39], ['HAT', 42], ['OPEN HAT', 46], ['SNARE', 38], ['RIM', 37], ['LOW HAND', 45], ['HAND', 47], ['SHAKER', 70], ['CRASH', 49], ['CHORD 1', 'stab', [48, 55, 60, 63, 67, 70], 0.2, 1], ['CHORD 2', 'stab', [44, 56, 60, 63, 67], 0.2, 1], ['LONG CHORD', 'pad', [48, 55, 60, 63, 70], 1.1, 2], ['AAH', 'aah', [67], 0.45, 0.9], ['HIGH BASS', 'growl', [48], 0.13, 0.35], ['BASS', 'growl', [36], 0.2, 0.5]] },
  machine: { push: 7, pads: [['KICK', 36], ['SNARE', 38], ['HAT', 42], ['OPEN HAT', 46], ['CLAP', 39], ['RUMBLE', 35], ['IRON', 45], ['RIDE', 51], ['HIGH KICK', 36, 7], ['CRASH', 49], ['ALARM', 'kettle', [52, 59, 64], 0.35, 1.1], ['DARK CHORD', 'pad', [40, 52, 55, 59], 1.1, 2], ['STAB', 'stab', [52, 55, 59], 0.1, 0.6], ['ACID UP', 'acid', [52], 0.18, 0.45], ['ACID', 'acid', [40], 0.22, 0.5], ['BASS', 'growl', [40], 0.3, 0.6]] },
  computer: { grit: { rate: 26000, bits: 8, top: 9000 }, push: 3, pads: [['KICK', 36], ['SNARE', 38], ['HAT', 42], ['OPEN HAT', 46], ['CLAP', 39], ['TIN', 56], ['LOW TOM', 45], ['TOM', 47], ['HIGH TOM', 50], ['CRASH', 49], ['GLASS 1', 'bell', [57, 64, 69], 0.4, 1.6], ['GLASS 2', 'bell', [53, 60, 67], 0.4, 1.6], ['BRIGHT CHORD', 'pad', [57, 60, 64, 71], 0.8, 1.6], ['LEAD', 'lead', [69], 0.35, 0.8], ['RUBBER UP', 'rubber', [57], 0.2, 0.6], ['RUBBER BASS', 'rubber', [45], 0.3, 0.8]] },
  island: { push: 3, pads: [['KICK', 36], ['SKIN', 38], ['HAT', 42], ['OPEN HAT', 46], ['HIGH SKIN', 40], ['WOOD', 37], ['LOW HAND', 45], ['HAND', 47], ['TIN', 56], ['SHAKER', 70], ['PLUCK 1', 'piano', [60, 64, 67], 0.14, 0.6], ['PLUCK 2', 'piano', [59, 62, 67], 0.14, 0.6], ['OFFBEAT', 'church', [60, 64, 67], 0.12, 0.35], ['HEY', 'aah', [64, 67], 0.22, 0.6], ['BASS UP', 'sub', [43], 0.25, 0.5], ['BASS', 'sub', [36], 0.35, 0.6]] },
  breaks: { push: 8, pads: [['KICK', 36], ['SNARE', 38], ['HAT', 42], ['OPEN HAT', 46], ['CLAP', 39], ['GHOST', 40], ['TOM', 45], ['BONGO', 47], ['SHAKER', 70], ['CRASH', 49], ['WARM CHORD', 'pad', [41, 53, 56, 60, 63], 1.2, 2.1], ['COLD CHORD', 'pad', [37, 53, 56, 60, 65], 1.2, 2.1], ['STAB', 'stab', [53, 56, 60, 63], 0.12, 0.8], ['CALL', 'aah', [72], 0.5, 1.1], ['WOBBLY BASS', 'hollow', [41], 0.4, 0.8], ['DEEP BASS', 'sub', [29], 0.7, 1.1]] },
  scrapyard: { push: 6, pads: [['DOOR', 36], ['PIPE SNARE', 38], ['CHAIN', 42], ['STEAM', 46], ['LOW PIPE', 45], ['PIPE', 47], ['HIGH PIPE', 50], ['SCRAPE', 70], ['HIGH DOOR', 36, 7], ['CRASH', 49], ['RUST CHORD', 'pad', [38, 50, 57, 62], 1.2, 2.2], ['LOW BOW', 'bow', [50], 1.0, 1.8], ['WAIL', 'bow', [69], 0.8, 1.5], ['GHOSTS', 'ooh', [50, 57, 58], 1.0, 1.8], ['MOTOR', 'growl', [38], 0.6, 1], ['DEEP', 'sub', [26], 0.8, 1.2]] },
});
export const SET_IDS = Object.freeze(Object.keys(PADS));

/** The player of one recording, started and ready to run. */
function player(sr, set, row) {
  const [, what, how, held] = row;
  if (typeof what === 'number') {
    let k; const kit = KITS[set]; if (kit.kept) k = makeKit('pad', sr, set); else { const at = kit.drums.findIndex((d) => d[1] === what), [d, note, bus, pan, s] = kit.drums[at]; k = new StrikeBox('pad', sr, [{ id: d, note, bus, pan: pan * 0.5, drum: new Forge(sr, 0x2f6e2b1 + at * 104729 + note * 7919, s) }], null); }
    k.noteOn(what, 0.92, 0, 0, 0, how || 0); return { all: [k], off: Infinity, notes: [] };
  }
  const [K, params] = SYNTHS[what], one = K !== HandWave, all = one ? [new K('pad', sr)] : how.map(() => new K('pad', sr));
  for (const g of all) g.load({ params: { volume: 0.8, ...params } }, true); how.forEach((n, i) => (one ? all[0] : all[i]).noteOn(n, 0.85, one || how.length < 2 ? 0 : (i / (how.length - 1) - 0.5) * 0.8, 0, 0, 0));
  return { all, off: Math.round(held * sr), notes: how };
}

export class Recording {
  constructor(sr, set, pad) {
    this.sr = sr; this.set = set; this.pad = pad; this.row = PADS[set].pads[pad]; this.name = this.row[0]; const cents = (SIZES[set] || [])[pad]; this.n = Math.round((cents === undefined ? (typeof this.row[1] === 'number' ? 2.5 : this.row[4]) : cents / 100) * sr); this.gain = ((GAINS[set] || [])[pad]) || 1;
    this.L = null; this.R = null; this.made = 0; this.play = null;
  }
  get ready() { return this.made >= this.n; }
  /** Makes sure the first `upTo` samples are there; at most `most` new ones at a time. @returns how many are there */
  need(upTo, most = Infinity) {
    const goal = Math.min(this.n, upTo); if (this.made >= goal) return this.made; const { sr } = this;
    if (!this.L) { this.L = new Float32Array(this.n + 4); this.R = new Float32Array(this.n + 4); this.play = player(sr, this.set, this.row); this.a = new Float64Array(128); this.b = new Float64Array(128); const s = PADS[this.set]; this.crunch = s.grit ? new Crunch(sr, s.grit) : null; this.drive = [new Drive(sr), new Drive(sr)]; for (const d of this.drive) { d.set(s.push, 0.15, 0.8); d.clear(); } this.level = typeof this.row[1] === 'number' ? 0.7 : 0.9; }
    const { a, b, play, L, R, n } = this; let left = most;
    while (this.made < goal && left > 0) {
      const at = this.made, m = Math.min(128, n - at); a.fill(0); b.fill(0);
      if (at >= play.off) { play.notes.forEach((p, i) => (play.all[i] || play.all[0]).noteOff(p)); play.off = Infinity; }
      for (const g of play.all) if (g.activeCount() > 0) g.render(a, b, m, 0);
      for (let i = 0; i < m; i++) { a[i] = this.drive[0].next(a[i] * this.level); b[i] = this.drive[1].next(b[i] * this.level); } if (this.crunch) this.crunch.run(a, b, m);
      for (let i = 0; i < m; i++) { const f = Math.min(1, (n - at - i) / (0.012 * sr)); L[at + i] = a[i] * this.gain * f; R[at + i] = b[i] * this.gain * f; }
      this.made += m; left -= m;
    }
    if (this.made >= n) { this.play = null; this.drive = null; this.crunch = null; this.a = this.b = null; } return this.made;
  }
}

const shelf = new Map(), ROOM = 4;
/** The sixteen recordings of a set, shared by all pad samplers of this thread. The four sets used last stay. */
export function recordings(sr, set) {
  const key = `${sr}/${set}`; let v = shelf.get(key); if (v) shelf.delete(key); else v = PADS[set].pads.map((_, i) => new Recording(sr, set, i));
  shelf.set(key, v); if (shelf.size > ROOM) shelf.delete(shelf.keys().next().value); return v;
}
