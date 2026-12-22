// The backing band of the home keyboard, second version: same buttons, same way to ask (bandNotes), new playing.
// The drums run over two bars and have soft strokes, offbeats lean back a little, bass and arpeggio have accents,
// and there are three fill-ins. All patterns are our own, in the usual style of each name.
import { PART, lettersAt } from '../dsp/grid.js';
import { RHYTHMS, barSteps } from './homeBand.js';
export { CHORD_KEYS, CHORD_MODES, DRUMS, RHYTHMS, barSteps, readChord } from './homeBand.js';

// Drums: o soft, x normal, X strong. Bass: 1 root, 3 third, 5 fifth, 6 sixth, 7 seventh, 8 octave; '-' holds.
// Chord: x normal, X strong. 12 letters over 16 steps are threes. late: how far the steps between fall behind, in steps.
const K = 36, S = 38, H = 42, C = 49, HC = 62, LC = 64, CL = 75;
const STYLES = [
  { late: 0.06, drums: { [K]: 'X.....x.X.......X..x..x.X.....x.', [S]: '....X..o....X.......X..o.o..X...', [H]: 'X.x.X.x.X.x.X.x.X.x.X.x.X.x.X.xo' }, // ROCK
    bass: ['1-1-1-1-1-1-5-6-', '1--1..8-1--1..5-', '1-.13-.35-.56-5-', '1-8.1-8.5-8.7-8.'], chord: ['....X-......X-..', 'X--x..x-..x-x...', '..x-..x-..x-..x-', 'X-------x-------'] },
  { late: 0.12, drums: { [K]: 'X..x....X.x.....X..x....X.x....x', [S]: '....X..o....X..o....X..o.o..X...', [H]: 'X.xox.x.X.xox.x.X.xox.x.X.x.X.xo' }, // POPS
    bass: ['1-..5-.51-..5-6-', '1-.1..5-1-.1..8-', '1-3-5-6-8-6-5-3-', '1..1.18.1..1.18.'], chord: ['....x...x.....x-', '..x...x-..x...x-', 'X-....x-..x-....', 'X-------x---x---'] },
  { late: 0, drums: { [K]: 'X...X...X...X...X...X...X...X..x', [S]: '....X.......X.......X.......X.xo', [H]: 'x.o.x.o.x.o.x.o.x.o.x.o.x.o.x.o.', [C]: '..x...x...x...x...x...x...x...x.' }, // DISCO
    bass: ['1.8.1.8.1.8.1.8.', '1-.8..8.1-.8.58.', '1.8.3.8.5.8.6.7.', '1.181.185.585.58'], chord: ['..X...X...X...X.', '..x-..x-..xx..x-', 'X..x..X..x..X.x.', 'X-------x-------'] },
  { late: 0.1, drums: { [K]: 'X..x..x...X..x..X..x..x..xX.....', [S]: '....X..o.o..X..o....X..o.o..X.ox', [H]: 'XoxoXoxoXoxoXoxoXoxoXoxoXoxoX.oo' }, // 16 BEAT
    bass: ['1..1..8.1..5.78.', '1-.1.8.75-.5.1.8', '1.1..5.8..7.5.1.', '1..8.15..5.8.31.'], chord: ['...x..X....x..X.', 'X..x..x...X..x..', '..xx..xx..xx..xx', 'X-----..x-----..'] },
  { drums: { [K]: 'X.....x.....X.....x..x..', [S]: '...x.....x.....x.....x.o', [C]: 'X..x.oX..x.oX..x.oX..x.o' }, // SWING
    bass: ['1--3--5--6--', '1--5--8--5--', '1--3--5--7-8', '8--7--6--5-3'], chord: ['...x.....x..', '..x-....x-..', 'X....x-.....', 'X-----x-----'] },
  { drums: { [K]: 'X....xx....xX....xx.....', [C]: 'X..x.oX..x.oX..x.oX..x.o', [HC]: '..x.....x.....x....ox.x.', [LC]: '...x.x...x.x...x.x......', [CL]: 'x..x....x...x..x....x...' }, // LATIN SWING
    bass: ['1-...55-...1', '1--5--8--5--', '1-.3-.5-.6-.', '1--8-55--3-1'], chord: ['..x..x..x..x', '...x-x...x-x', 'X..x..X..x..', 'X-----..x---'] },
  { late: 0.05, drums: { [K]: 'X..xX..xX..xX..xX..xX..xX..xX..x', [H]: 'xoooxoooxoooxoooxoooxoooxoooxooo', [CL]: 'x..x..x...x..x..x..x..x...x..x..' }, // BOSSA NOVA
    bass: ['1--15--51--15--5', '1-----5-5-----8-', '1--1..3-5-.5..6-', '1--38--55--36--5'], chord: ['..x-.x-...x-.x-.', 'X..x..x-..x..x-.', '....x-.x..x-..x-', 'X-----x-----x---'] },
  { late: 0.14, drums: { [K]: 'X..xX..xX..xX..xX..xX..xX..xX..x', [S]: 'o.x.ox.xo.x.ox.xo.x.ox.xo.xox.xo', [H]: 'X.xoX.xoX.xoX.xoX.xoX.xoX.xoX.xo', [LC]: '......X.......xx......X.....x.xx', [HC]: '...x........x......x.......x....' }, // SAMBA
    bass: ['1--1..5-5--5..8-', '1..15..18..15..5', '1-.55-.88-.55-.1', '1-3-5-8-5-3-1-5-'], chord: ['x.x..x.X.x..x.X.', '..x..x-.x..x..x-', 'X..x.x.X..x.x..x', 'X---x-..X---x-..'] },
  { late: 0.08, drums: { [K]: 'X.....x.X.....x.X.....x.X.....x.', [S]: '..xoo.....xoo.....xoo.....xoo.oo', [H]: 'x.xxx.x.x.xxx.x.x.xxx.x.x.xxx.x.', [HC]: '....X.......X.......X.......X.x.', [LC]: '......X.......X.......X......X..' }, // BEGUINE
    bass: ['1-----5-8-----5-', '1---5-6-8-6-5---', '1--3..5-8--5..3-', '1---3---5---6---'], chord: ['..x-x-x-..x-x-x-', '..xxX.x...xxX.x.', '....X-..x-..X-..', 'X-------x-------'] },
  { late: 0, drums: { [K]: 'X...X...X...X...X...X...X...X...', [S]: 'x...x...x...x.ooX...x...x...xoxX', [H]: '....x.......x.......x.......x...' }, // TANGO
    bass: ['1-..1-..5-..5-..', '1-..5-..8-..5-..', '1-..3-..5-..1-5-', '1--.8-5-1--.5-3-'], chord: ['X...x...x...x.X.', 'X.......X.....X.', '..x...x...x...x.', 'X---x---X---x---'] },
  { late: 0.08, drums: { [K]: 'X...........X.........x.', [S]: '....x...x.......x...x.oo', [H]: 'o...x.o.x.o.o...x.o.x.o.' }, // WALTZ
    bass: ['1---........', '1---5---3---', '1-..3-5-8-5-', '1-3-5-8-6-5-'], chord: ['....x-..x-..', '....x.x.x.x.', '..x...x...x.', 'X-----------'] },
  { drums: { [K]: 'X....xX.....X....xX..x..', [S]: '...X.....X.....X.....X.o', [H]: 'XoxXoxXoxXoxXoxXoxXoxXox' }, // SLOW ROCK
    bass: ['1----18--5--', '1--5--8--7-5', '1-3-5-8-6-5-', '1--1-35--5-6'], chord: ['...X-....X-.', 'XxxXxxXxxXxx', '.xx.xx.xx.xx', 'X-----x-----'] },
];
// Arpeggio: 1..4 the chord's notes from below, 5..8 the same an octave up. '-' lets it ring.
const ARPS = {
  16: ['1.3.5.3.2.3.5.3.', '1235632156532153', '5.3.6.5.3.2.3.1.', '1-..3.5-..6.5.3.'],
  12: ['1.2.3.5.3.2.', '123565321235', '5.3.2.6.5.3.', '1-.3.5-.6.5.'],
};
const FILLS = {
  16: [{ [K]: 'X.......X.......', [S]: 'x.xoX.xoxxXx....', [HC]: '............XX..', [LC]: '..............XX' }, { [K]: 'X.....X...X.....', [S]: 'X..X..x.oxox.xXX', [C]: '........x...x...' }, { [K]: 'X...X...X...X...', [HC]: 'x.xx..x.x.xx....', [LC]: '....xx.x....xxXX', [S]: '..............xX' }],
  12: [{ [K]: 'X.....X.....', [S]: 'x.xXoxXxx...', [HC]: '.........XX.', [LC]: '...........X' }, { [K]: 'X...X...X...', [S]: 'X.oxX.oxXxxX' }, { [K]: 'X.....X.....', [HC]: 'xx.x..xx....', [LC]: '..x.xx..xxXX' }],
};
const HARD = { o: 0.3, x: 0.62, X: 1 };

/** What the band plays in one step (a sixteenth); see homeBand.js. Pitches already say which player each note is for. */
export function bandNotes({ step, rhythm, chord = null, bass = 0, chords = 0, arps = 0, arpeggio = false, fill = false, drums = true }) {
  const s = STYLES[rhythm], out = []; if (!s || !(step >= 0)) return out;
  const cells = s.chord[0].length, steps = barSteps(rhythm), late = cells === steps && Math.floor(step) % 2 ? s.late || 0 : 0;
  const read = (row) => lettersAt(row, steps * row.length / cells, step), push = (pitch, vel, at, length) => out.push({ pitch, vel, at: Math.min(0.9, at + late), length });
  if (drums) { const rows = fill ? FILLS[cells][rhythm % 3] : s.drums; for (const n in rows) for (const { letter, at } of read(rows[n])) push(PART.drum + +n, HARD[letter], at, 1); }
  if (!chord) return out;
  const beat = (cell) => (cells === 12 && steps === 16 ? cell % 3 === 0 : cell % 4 === 0), third = chord.kind === 'minor' || chord.kind === 'minor7' ? 3 : 4, up = { 1: 0, 3: chord.kind === 'other' ? 7 : third, 5: 7, 6: 9, 7: 10, 8: 12 };
  for (const { letter, at, long, cell } of read(s.bass[bass & 3])) push(PART.bass + 36 + chord.root + up[letter], cell === 0 ? 1 : beat(cell) ? 0.85 : letter === '8' ? 0.8 : 0.66, at, Math.max(0.35, long * (long > 1 ? 0.88 : 0.62) - late));
  for (const { letter, at, long } of read(s.chord[chords & 3])) for (const p of chord.notes) push(PART.chord + p, letter === 'X' ? 1 : 0.7, at, Math.max(0.3, long * (long > 1.4 ? 0.85 : 0.5) - late));
  if (arpeggio) for (const { letter, at, long, cell } of read(ARPS[cells][arps & 3])) { const i = +letter - 1, n = chord.notes.length, j = i & 3; push(PART.arp + 12 + chord.notes[j % n] + 12 * (Math.floor(j / n) + (i >> 2)), beat(cell) ? 0.95 : cell % 2 ? 0.55 : 0.72, at, long * 0.8); }
  return out;
}
/** @returns {string[]} what is wrong with the patterns, for the check */
export function patternFaults() {
  const bad = []; if (STYLES.length !== RHYTHMS.length) bad.push('rhythms');
  STYLES.forEach((s, r) => { const n = s.chord[0].length; if (n !== 12 && n !== 16) bad.push(RHYTHMS[r]); for (const row of [...s.bass, ...s.chord]) if (row.length !== n || /[^135678xX.-]/.test(row)) bad.push(RHYTHMS[r] + ' ' + row); for (const row of Object.values(s.drums)) if (row.length !== 2 * n || /[^oxX.]/.test(row)) bad.push(RHYTHMS[r] + ' ' + row); if (s.bass.length !== 4 || s.chord.length !== 4) bad.push(RHYTHMS[r] + ' variations'); });
  for (const n of [12, 16]) for (const row of [...ARPS[n], ...FILLS[n].flatMap((f) => Object.values(f))]) if (row.length !== n) bad.push(row);
  return bad;
}
