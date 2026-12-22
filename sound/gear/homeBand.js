// The backing band of the home keyboard: reads the held chord keys and tells, step by step, what the
// drums, bass, chords and arpeggio play. Pure: the studio's one shared tempo asks for each step.
// All patterns are our own, in the usual style of each name. The original had 4 variations each for
// bass, chord and arpeggio in all 12 rhythms [P]; what they played is not copied.
import { PART, lettersAt } from '../dsp/grid.js';

export const RHYTHMS = Object.freeze(['ROCK', 'POPS', 'DISCO', '16 BEAT', 'SWING', 'LATIN SWING', 'BOSSA NOVA', 'SAMBA', 'BEGUINE', 'TANGO', 'WALTZ', 'SLOW ROCK']);
export const CHORD_MODES = Object.freeze(['OFF', 'FINGERED', 'ONE FINGER']);
/** [P] from the picture: the lowest 18 keys, C to F, are the chord keys. */
export const CHORD_KEYS = Object.freeze({ from: 36, to: 53 });
export const DRUMS = Object.freeze([
  { id: 'kick', name: 'KICK', note: PART.drum + 36 }, { id: 'snare', name: 'SNARE', note: PART.drum + 38 },
  { id: 'hat', name: 'HAT', note: PART.drum + 42 }, { id: 'cymbal', name: 'CYMBAL', note: PART.drum + 49 },
  { id: 'highConga', name: 'HIGH CONGA', note: PART.drum + 62 }, { id: 'lowConga', name: 'LOW CONGA', note: PART.drum + 64 },
  { id: 'claves', name: 'CLAVES', note: PART.drum + 75 },
]);

const SHAPES = { major: [0, 4, 7], minor: [0, 3, 7], seventh: [0, 4, 7, 10], minor7: [0, 3, 7, 10] };

/**
 * What chord do the held chord keys mean?
 * One finger: the lowest key names the chord; one more key above makes it minor, two a seventh, three
 * a minor seventh. (How the maker's later keyboards do it; for this one it is our guess.)
 * Fingered: the keys are played as they are [P]; a known chord in any order is found for the bass.
 * @param {number[]} keys held pitches @param {0|1|2} mode see CHORD_MODES
 * @returns {{root: number, kind: string, notes: number[]}|null} root 0..11, notes = pitches to play
 */
export function readChord(keys, mode) {
  const k = [...new Set(keys)].filter((p) => p >= CHORD_KEYS.from && p <= CHORD_KEYS.to).sort((a, b) => a - b);
  if (!mode || !k.length) return null;
  if (mode === 2) {
    const kind = ['major', 'minor', 'seventh', 'minor7'][Math.min(3, k.length - 1)], root = k[0] % 12;
    return { root, kind, notes: SHAPES[kind].map((i) => { const p = 48 + root + i; return p > 60 ? p - 12 : p; }).sort((a, b) => a - b) };
  }
  const notes = k.slice(0, 4).map((p) => p + 12); // [P] four chord notes at most
  let best = null;
  for (const p of k) {
    const has = new Set(k.map((q) => (((q - p) % 12) + 12) % 12)), only = (list) => [...has].every((i) => list.includes(i));
    const kind = has.has(4) && has.has(10) && only([0, 4, 7, 10]) ? 'seventh' : has.has(3) && has.has(10) && only([0, 3, 7, 10]) ? 'minor7'
      : has.has(4) && only([0, 4, 7]) ? 'major' : has.has(3) && only([0, 3, 7]) ? 'minor' : null;
    if (kind && (!best || has.has(7) && !best.full)) best = { root: p % 12, kind, full: has.has(7) };
  }
  return { root: best ? best.root : k[0] % 12, kind: best ? best.kind : 'other', notes };
}

// Bass: 1 root, 3 third, 5 fifth, 6 sixth, 7 seventh, 8 octave; '-' holds. Chord: x normal, X stronger.
// Drums: x normal, X stronger. 12 letters over 16 steps are threes.
const K = 36, S = 38, H = 42, C = 49, HC = 62, LC = 64, CL = 75;
const STYLES = [
  { steps: 16, drums: { [K]: 'X.....x.x.......', [S]: '....X.......X...', [H]: 'x.x.x.x.x.x.x.x.' },
    bass: ['1--...1-1--.....', '1-1-1-1-1-1-5-5-', '1--.1-3-5--.3-5-', '1-8-1-8-5-8-7-8-'], chord: ['....x-......x-..', 'x--.x...x--.x...', '..x...x...x...x.', 'X-------........'] },
  { steps: 16, drums: { [K]: 'X.....x...x.....', [S]: '....X.......X...', [H]: 'x.xxx.xxx.xxx.x.' },
    bass: ['1--...5-1--...5-', '1-..1-..5-..5-..', '1--.5-1-..1-5-6-', '1-1-3-3-5-5-6-5-'], chord: ['....x-......x-x-', '..x-..x-..x-..x-', 'x-....x-....x-..', 'x-------x---x---'] },
  { steps: 16, drums: { [K]: 'X...X...X...X...', [S]: '....x.......x..x', [H]: 'xxx.xxx.xxx.xxx.', [C]: '..x...x...x...x.' },
    bass: ['1-8-1-8-1-8-1-8-', '1-..8-1-..1-8-5-', '1-1-8-..5-5-8-..', '1-8-3-8-5-8-6-8-'], chord: ['..x...x...x...x.', '..x-..x-..xx..x-', 'x..x..x.x..x..x.', 'X-------x-------'] },
  { steps: 16, drums: { [K]: 'X..x..x...x..x..', [S]: '....X..x.x..X...', [H]: 'xxxxxxxxxxxxxxxx' },
    bass: ['1-.1..1-..5-..1.', '1--.8.7.5--.1.1.', '1.11..5.1.11..8.', '1-..1.3.5-..5.3.'], chord: ['...x..x....x..x.', 'x..x..x.x..x..x.', '..xx..xx..xx..xx', 'X---....x---....'] },
  { steps: 16, drums: { [K]: 'x.....x.....', [S]: '...x.....x..', [C]: 'x..x.xx..x.x' },
    bass: ['1--5--1--5--', '1--3--5--6--', '1--3--5--3--', '8--7--5--3--'], chord: ['...x.....x..', '..x.....x...', 'x.....x....x', 'x-----x-----'] },
  { steps: 16, drums: { [K]: 'x.....x.....', [C]: 'x..x.xx..x.x', [HC]: '..x.....x...', [LC]: '...x.x......', [CL]: 'x..x....x...' },
    bass: ['1-...55-...1', '1--5--8--5--', '1-.1-.5-.5-.', '1--3-55--3-1'], chord: ['..x..x..x..x', '...x.x...x.x', 'x..x..x..x..', 'x-----..x---'] },
  { steps: 16, drums: { [K]: 'x..xx..xx..xx..x', [H]: 'xxxxxxxxxxxxxxxx', [CL]: 'x..x..x...x..x..' },
    bass: ['1--15--51--15--5', '1-----5-5-----1-', '1--1..5-..5.1-..', '1--38--55--36--5'], chord: ['..x..x....x..x..', 'x..x..x...x..x..', '....x..x..x...x.', 'x-----x-----x---'] },
  { steps: 16, drums: { [K]: 'x..xx..xx..xx..x', [S]: '..x..x.x..x..x..', [H]: 'x.xxx.xxx.xxx.xx', [LC]: '......x.......xx' },
    bass: ['1--1..5-1--1..5-', '1...5-..1...5-5-', '1-.55-.11-.55-.8', '1-3-5-8-5-3-1-5-'], chord: ['x.x..x.x.x..x.x.', '..x..x..x..x..x.', 'x..x.x.x..x.x..x', 'x---x-..x---x-..'] },
  { steps: 16, drums: { [K]: 'x.....x.x.....x.', [S]: '..x.x.....x.x...', [H]: 'x.xxx.x.x.xxx.x.', [HC]: '....x.......x...', [LC]: '......x.......x.' },
    bass: ['1-----5-8-----5-', '1---5---1-5-8-5-', '1--.3-5-8--.5-3-', '1---3---5---6---'], chord: ['..x-x-x-..x-x-x-', '..xxx.x...xxx.x.', '....x...x...x...', 'x-------x-------'] },
  { steps: 16, drums: { [K]: 'X...x...X...x...', [S]: 'x...x...x...x.xx', [H]: '....x.......x...' },
    bass: ['1-..1-..5-..5-..', '1-..5-..8-..5-..', '1-..3-..5-..1-5-', '1-.55-..1-.55-1-'], chord: ['x...x...x...x.x.', 'X.......X.....x.', '..x...x...x...x.', 'X---x---X---x---'] },
  { steps: 12, drums: { [K]: 'X...........', [S]: '....x...x...', [H]: '....x...x.x.' },
    bass: ['1-----------', '1---5---3---', '1---..5-5---', '1-3-5-8-5-3-'], chord: ['....x-..x-..', '....x-x-x-..', '..x...x...x.', 'x-----------'] },
  { steps: 16, drums: { [K]: 'X....xx..x..', [S]: '...X.....X..', [H]: 'xxxxxxxxxxxx' },
    bass: ['1----11--5--', '1--5--8--5--', '1-3-5-8-5-3-', '1--1-35--5-3'], chord: ['...x-....x-.', 'xxxxxxxxxxxx', '.xx.xx.xx.xx', 'x-----x-----'] },
];
// Arpeggio: 1..4 the chord's notes from below, 5..8 the same an octave up.
const ARPS = {
  16: ['1.2.3.5.3.2.3.2.', '1235321512353215', '5.3.2.1.5.3.2.1.', '1..3..5...7..5..'],
  12: ['1.2.3.5.3.2.', '123532123532', '5.3.2.5.3.2.', '1..3..5..3..'],
};
const FILLS = {
  16: { [K]: 'X.......X.......', [S]: 'x.xxx.xxX.XxXxXX', [C]: '..............x.' },
  12: { [K]: 'X.....X.....', [S]: 'x.xxxxX.XXXX', [C]: '..........x.' },
};

/**
 * What the band plays in one step (a sixteenth). Send every note to the keyboard as it is: the pitch
 * already says which player it is for. `at` = how far into the step, `length` in steps.
 * @param {{step: number, rhythm: number, chord?: ReturnType<typeof readChord>, bass?: number, chords?: number,
 *   arps?: number, arpeggio?: boolean, fill?: boolean, drums?: boolean}} o variations 0..3; fill = drums play their fill
 */
export function bandNotes({ step, rhythm, chord = null, bass = 0, chords = 0, arps = 0, arpeggio = false, fill = false, drums = true }) {
  const s = STYLES[rhythm], out = [];
  if (!s || !(step >= 0)) return out;
  const cells = s.chord[0].length;
  if (drums) {
    const rows = fill ? FILLS[cells] : s.drums;
    for (const n in rows) for (const { letter, at } of lettersAt(rows[n], s.steps, step)) out.push({ pitch: PART.drum + +n, vel: letter === 'X' ? 1 : 0.6, at, length: 1 });
  }
  if (!chord) return out;
  const third = chord.kind === 'minor' || chord.kind === 'minor7' ? 3 : 4, up = { 1: 0, 3: third, 5: 7, 6: 9, 7: 10, 8: 12 };
  for (const { letter, at, long } of lettersAt(s.bass[bass & 3], s.steps, step)) {
    out.push({ pitch: PART.bass + 36 + chord.root + (chord.kind === 'other' && letter === '3' ? 7 : up[letter]), vel: 0.8, at, length: long * 0.85 });
  }
  for (const { letter, at, long } of lettersAt(s.chord[chords & 3], s.steps, step)) {
    for (const p of chord.notes) out.push({ pitch: PART.chord + p, vel: letter === 'X' ? 1 : 0.75, at, length: long * 0.8 });
  }
  if (arpeggio) {
    for (const { letter, at } of lettersAt(ARPS[cells][arps & 3], s.steps, step)) {
      const i = +letter - 1, high = i >> 2, n = chord.notes.length, j = i & 3;
      out.push({ pitch: PART.arp + 12 + chord.notes[j % n] + 12 * (Math.floor(j / n) + high), vel: 0.8, at, length: 0.5 });
    }
  }
  return out;
}
/** How many steps one bar of a rhythm has: 12 for the waltz, else 16. */
export const barSteps = (rhythm) => STYLES[rhythm].steps;
/** @returns {string[]} what is wrong with the patterns, for the check */
export function patternFaults() {
  const bad = [];
  STYLES.forEach((s, r) => {
    const n = s.chord[0].length, all = [...Object.values(s.drums), ...s.bass, ...s.chord];
    if (n !== 12 && n !== 16) bad.push(RHYTHMS[r]);
    for (const row of all) if (row.length !== n) bad.push(RHYTHMS[r] + ' ' + row);
    if (s.bass.length !== 4 || s.chord.length !== 4) bad.push(RHYTHMS[r] + ' variations');
  });
  for (const n of [12, 16]) for (const row of [...ARPS[n], ...Object.values(FILLS[n])]) if (row.length !== n) bad.push(row);
  return bad;
}
