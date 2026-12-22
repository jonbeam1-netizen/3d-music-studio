// The tiny calculator keyboard (gear list no. 21): one note at a time made of nothing but on and off,
// eight digits that make a sound, ten toy rhythms from three beeps, and a memory for 100 notes.
//   [P] published   [E] chosen here, tune by ear   (sound/SOURCES.md)
import { OnePole, fall } from '../dsp/parts.js';
import { Halve } from '../dsp/waves.js';
import { ChipNoise, StepWave, bits } from '../dsp/steps.js';
import { MonoSynth, defaultsOf, hz, presetsOf } from '../dsp/mono.js';
import { knob, pick } from '../dsp/poly.js';
import { PART, lettersAt } from '../dsp/grid.js';

export const DIGITS = Object.freeze(['wave', 'attack', 'decay', 'level', 'hold', 'release', 'vibrato', 'tremolo']);
const TEN = Object.freeze(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
export const TONES = Object.freeze(['PIANO', 'FANTASY', 'VIOLIN', 'FLUTE', 'GUITAR', 'HORN', 'MY OWN']);
export const RHYTHMS = Object.freeze(['MARCH', 'WALTZ', '4 BEAT', 'SWING', 'ROCK 1', 'ROCK 2', 'BOSSA NOVA', 'SAMBA', 'RHUMBA', 'BEGUINE']);
const TEMPOS = Object.freeze(Array.from({ length: 19 }, (_, i) => String(i - 9)));

export const KNOBS = Object.freeze([
  pick('tone', 'SOUND', TONES, 0),
  pick('octave', 'OCTAVE', ['LOW', 'MIDDLE', 'HIGH'], 1),
  knob('balance', 'RHYTHM OR MELODY', 0.5),
  pick('wave', '1 WAVE', TEN, 0), pick('attack', '2 ATTACK', TEN, 0), pick('decay', '3 DECAY', TEN, 5), pick('level', '4 SUSTAIN LEVEL', TEN, 5),
  pick('hold', '5 SUSTAIN TIME', TEN, 5), pick('release', '6 RELEASE', TEN, 3), pick('vibrato', '7 VIBRATO', TEN, 0), pick('tremolo', '8 TREMOLO', TEN, 0),
  pick('rhythm', 'RHYTHM', RHYTHMS, 4), pick('tempo', 'TEMPO', TEMPOS, 9),
  knob('tune', 'TUNE', 0, -1, 1, { unit: 'semitones' }),
  knob('volume', 'VOLUME', 0.8),
]);
export const defaultParams = () => defaultsOf(KNOBS);

/** '61089120' to knob settings and back. Leading zeros may be left out, as on a calculator. */
export function fromDigits(text) {
  const t = String(text).replace(/\D/g, '').slice(-8).padStart(8, '0');
  return Object.fromEntries(DIGITS.map((d, i) => [d, +t[i]]));
}
export const toDigits = (params) => DIGITS.map((d) => params[d]).join('');
/** The fixed sounds, written as eight digits of our own. */
const FIXED = ['00562400', '11678560', '23098240', '32089130', '40741300', '61089120'];

export const PRESETS = presetsOf(KNOBS, [
  { name: 'Plain Piano', params: { tone: 0, volume: 0.89 } },
  { name: 'Creaky Fantasy', params: { tone: 1, volume: 0.87 } },
  { name: 'Matchbox Violin', params: { tone: 2, volume: 0.84 } },
  { name: 'Toothpaste Flute', params: { tone: 3, volume: 0.83 } },
  { name: 'Rubber Band Guitar', params: { tone: 4, volume: 0.88 } },
  { name: 'Low Paper Horn', params: { tone: 5, volume: 0.85 } },
  { name: 'Robot Doorbell', params: { tone: 6, ...fromDigits('80685400'), volume: 0.86 } },
  { name: 'Seasick Radio', params: { tone: 6, ...fromDigits('22088684'), volume: 1 } },
]);

/** [E] The tempo buttons go from -9 to 9; what they mean in beats a minute is our guess. */
export const tempoToBpm = (n) => Math.round(120 * Math.pow(2, Math.max(-9, Math.min(9, n)) / 9));

/** The three drum sounds: send noteOn(note). [P] two beeps and one hiss, never two at once. */
export const DRUMS = Object.freeze([
  { id: 'low', name: 'LOW BEEP', note: PART.drum + 1, letter: 'o' },
  { id: 'high', name: 'HIGH BEEP', note: PART.drum + 2, letter: 'i' },
  { id: 'hiss', name: 'HISS', note: PART.drum + 3, letter: 's' },
]);
// Our own patterns in the usual style of each name; 12 letters are in threes. o low, i high, s hiss.
const ROWS = [
  { steps: 16, row: 'o...s...o...s.ss' }, { steps: 12, row: 'o...s...s.i.' }, { steps: 16, row: 'o...i...o...i.i.' },
  { steps: 16, row: 'o..s.io..s.i' }, { steps: 16, row: 'o.i.s.i.o.o.s.i.' }, { steps: 16, row: 'o.oos..io.i.s.o.' },
  { steps: 16, row: 'o.si..oio.is..oi' }, { steps: 16, row: 'oisio.sioisio.si' }, { steps: 16, row: 'i.sis.i.o.s.i.s.' }, { steps: 16, row: 'o.sso.s.i.s.o.s.' },
];
/** Notes of the rhythm that fall into one step (a sixteenth). Pure. */
export function rhythmNotes(rhythm, step) {
  const r = ROWS[rhythm];
  return r ? lettersAt(r.row, r.steps, step).map(({ letter, at }) => ({ pitch: DRUMS.find((d) => d.letter === letter).note, vel: 0.8, at, length: 1 })) : [];
}

// ---- The memory for 100 notes. Pure: every function gives a new tune and leaves the old one alone.
export const TUNE_LIMIT = 100; // [P]
/** @typedef {{pitch: number|null, length: number}} TuneNote pitch null = a rest; length in steps */
const clean = (n) => ({ pitch: Number.isFinite(n.pitch) ? n.pitch : null, length: Math.max(0.25, Math.min(64, Number.isFinite(n.length) ? n.length : 2)) });
export const tuneAdd = (tune, note) => (tune.length >= TUNE_LIMIT ? tune : [...tune, clean(note)]);
export const tuneInsert = (tune, at, note) => (tune.length >= TUNE_LIMIT ? tune : [...tune.slice(0, at), clean(note), ...tune.slice(at)]);
export const tuneDelete = (tune, at = tune.length - 1) => tune.filter((_, i) => i !== at);
/** The two big buttons: play the next note by hand, and how long it was held becomes its length. */
export const tuneRetime = (tune, at, length) => tune.map((n, i) => (i === at ? clean({ ...n, length }) : n));
export const tuneLength = (tune) => tune.reduce((sum, n) => sum + n.length, 0);
/** Notes of the tune that begin in one step. It plays `times` times, 0 = for ever. */
export function tuneNotes(tune, step, times = 4) {
  const all = tuneLength(tune), found = [];
  if (!(all > 0) || step < 0 || (times > 0 && step >= all * times)) return found;
  for (let round = Math.floor(step / all); round * all < step + 1 && (times === 0 || round < times); round++) {
    let t = round * all;
    for (const n of tune) {
      if (n.pitch !== null && t >= step - 1e-9 && t < step + 1 - 1e-9) found.push({ pitch: n.pitch, vel: 0.8, at: Math.max(0, t - step), length: n.length });
      t += n.length;
    }
  }
  return found;
}

// [P] A wave is up to 16 on/off steps. [P] piano 5 on 11 off, fantasy and flute half and half, horn 1 in
// 8, violin five pulses, guitars two and three. [E] where exactly the violin's and guitars' pulses sit.
const PIANO = bits('1111100000000000'), HALF = bits('1111111100000000'), VIOLIN = bits('1110111011010100'), GUITAR1 = bits('1000001000000000'),
  GUITAR2 = bits('1111000110000100'), HORN = bits('1100000000000000'), WIDE = bits('1111111111110000');
/** [P] pitch against the keys: fantasy an octave up, guitars and horn an octave down. Third number:
 * [E] how loud, so that no sound jumps out. The last three waves change between two. */
const WAVES = [
  [PIANO, 1, 1], [HALF, 2, 0.8], [VIOLIN, 1, 0.68], [HALF, 1, 0.8], [GUITAR1, 0.5, 1.3], [GUITAR2, 0.5, 1], [HORN, 0.5, 1.15],
  [PIANO, 1, 1, WIDE, 0.5], [HALF, 2, 0.8, HALF, 0.5], [VIOLIN, 1, 0.68, VIOLIN, 0.5],
];

export class TinyCalc extends MonoSynth {
  constructor(id, sampleRate) {
    super(id, sampleRate, KNOBS, 2); // [P] the newest key sounds
    const sr = sampleRate;
    this.osc = new StepWave(); this.halve = new Halve(); this.dc = new OnePole(sr, 25); this.lp = new OnePole(sr, 5200); this.lp2 = new OnePole(sr, 9000); // [P] one plain filter for all sounds, [E] its pitch
    this.hiss = new ChipNoise(sr, 14000, 0x1ace); this.beep = 0; // [E] speed of the noise
    this.level = 0; this.stage = 0; this.smooth = 0; this.goalLevel = 0; this.vel = 1; this.drum = 0; this.drumT = 0; this.drumHit = 1;
    this.vib = 0; this.trem = 0; this.jump = 0; this.dt = 0; this.melody = 1; this.beats = 1;
    this.soften = 1 - fall(0.0025, sr); // [P] the 15 steps of loudness are smoothed outside the chip, [E] how much
    this.d = fromDigits(FIXED[0]);
    this.fixed = FIXED.map(fromDigits);
    this.snap();
  }

  noteOn(pitch, vel, pan, rel, slide, semis) {
    if (!(pitch >= PART.drum)) { super.noteOn(pitch, vel, pan, rel, slide, semis); return; }
    const n = Math.round(pitch - PART.drum);
    if (n < 1 || n > 3) return;
    if (!this.active) { this.snap(); this.active = true; }
    this.drum = n; this.drumT = 0; this.drumHit = 0.5 + 0.5 * (Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8);
  }

  settle() {
    const n = this.now, d = this.d = n.tone === 6 ? n : this.fixed[n.tone], T = 16 / this.sr;
    // Loudness goes in straight lines through 15 steps. Times are for the whole way up or down.
    const all = 15;
    if (this.stage === 1) { // [P] even the quickest attack is slow; [E] 12 ms to 0.9 s
      this.level += all * T / (0.012 * Math.pow(75, d.attack / 9));
      if (this.level >= all) { this.level = all; this.stage = 2; }
    } else if (this.stage === 2) { // [P] about 0.08 s a step at the longest
      const to = all * d.level / 9;
      this.level -= all * T / Math.max(0.005, 0.1 * d.decay);
      if (this.level <= to) { this.level = to; this.stage = 3; }
    } else if (this.stage === 3) { // [P] the held part sinks too, unless the digit is 9; about 0.55 s a step
      if (d.hold < 9) this.level -= all * T / Math.max(0.02, 0.75 * d.hold);
    } else this.level -= all * T / Math.max(0.006, 0.25 * d.release); // [P] a quarter second for each digit
    if (this.level < 0) this.level = 0;
    // [P] the last two digits are speeds. [E] how fast and how deep; both move in coarse steps.
    this.vib += (d.vibrato ? 1 + 0.9 * d.vibrato : 0) * T; if (this.vib >= 1) this.vib -= 1;
    this.trem += (d.tremolo ? 0.8 + 1.1 * d.tremolo : 0) * T; if (this.trem >= 1) this.trem -= 1;
    const tri = (p) => (p < 0.5 ? 4 * p - 1 : 3 - 4 * p), v = d.vibrato ? Math.round(tri(this.vib) * 3) / 3 : 0;
    const shake = d.tremolo ? 0.7 + 0.3 * Math.round(tri(this.trem) * 3) / 3 : 1;
    this.goalLevel = Math.ceil(this.level) / 15 * shake * (0.7 + 0.3 * this.vel) * WAVES[d.wave][2];
    // [P] sounds 7 to 9 jump between two pitches in the tempo. [E] once every sixteenth.
    this.jump += tempoToBpm(n.tempo - 9) / 60 * 4 * T; if (this.jump >= 2) this.jump -= 2;
    const w = WAVES[d.wave], second = w.length > 3 && this.jump >= 1;
    this.osc.set(second ? w[3] : w[0], false);
    const f = hz(this.goal + n.tune + (n.octave - 1) * 12 + v * 0.3) * (second ? w[4] : w[1]);
    this.dt = Math.min(0.2, f / (this.sr * 2));
    // Middle = both full, towards one end the other goes away.
    this.melody = Math.min(1, 2 * n.balance); this.beats = Math.min(1, 2 - 2 * n.balance);
  }

  begin(vel) { this.vel = vel; this.stage = 1; if (this.smooth < 1e-3) this.osc.set(this.osc.row, true); } // [P] every key starts the sound again
  back() { if (this.active) this.stage = 1; }
  end() { this.stage = 4; }
  busy() { return this.drum > 0 || this.stage === 1 || this.level > 0 || this.smooth > 3e-5; }
  silence() { this.level = 0; this.stage = 0; this.smooth = 0; this.goalLevel = 0; this.drum = 0; this.osc.clear(); this.halve.clear(); this.dc.clear(); this.lp.clear(); this.lp2.clear(); }

  sample() {
    this.smooth += (this.goalLevel - this.smooth) * this.soften;
    const v = this.lp2.low(this.lp.low(this.halve.next(this.osc.next(this.dt), this.osc.next(this.dt)))) * this.smooth * this.melody * 0.24;
    return this.dc.high(v + this.drums() * this.beats * 0.3);
  }

  /** [P] 769 Hz for 30 ms, 1667 Hz for 20 ms, noise for 160 ms; straight lines in 15 steps, not smoothed. */
  drums() {
    if (this.drum === 0) return 0;
    const t = this.drumT++ / this.sr, n = this.drum;
    const long = n === 1 ? 0.03 : n === 2 ? 0.02 : 0.16;
    if (t >= long) { this.drum = 0; return 0; }
    if (n < 3) return ((t * (n === 1 ? 769 : 1667)) % 1 < 0.5 ? 1 : -1) * Math.ceil(15 * (1 - t / long)) / 15 * this.drumHit * 0.8;
    // [P] two lines: the upper half quick, the rest slower. [E] the bend is after 35 ms.
    const e = t < 0.035 ? 1 - 0.5 * t / 0.035 : 0.5 * (1 - (t - 0.035) / 0.125);
    return this.hiss.next() * Math.ceil(15 * e) / 15 * this.drumHit * 0.55;
  }
}
