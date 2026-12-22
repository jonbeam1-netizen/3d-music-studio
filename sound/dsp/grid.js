// Rhythms as rows of letters, read by step number, so the studio's one shared tempo can play them.
// A step is a sixteenth note. Rhythms in threes do not fall on whole steps: each note then carries
// `at`, how far into its step it comes (0..1), and a `length` in steps.

/** One instrument with several players in it: which one a pitch belongs to. Send pitch + PART. */
export const PART = Object.freeze({ keys: 0, bass: 128, chord: 256, arp: 384, drum: 512 });
/** @returns {number} 0 keys, 1 bass, 2 chord, 3 arpeggio, 4 drums */
export const partOf = (pitch) => Math.max(0, Math.min(4, Math.floor(pitch / 128)));

/**
 * The letters of a row that fall into one step.
 * @param {string} row one bar (or more), any number of letters @param {number} steps how long it lasts
 * @returns {{letter: string, at: number, cell: number, long: number}[]} without the dots; `long` = steps until the next letter
 */
export function lettersAt(row, steps, step) {
  const s = ((Math.floor(step) % steps) + steps) % steps, one = steps / row.length, found = [];
  for (let c = Math.ceil(s / one - 1e-9); c < row.length && c * one < s + 1 - 1e-9; c++) {
    if (row[c] === '.' || row[c] === '-') continue;
    let e = c + 1;
    while (e < row.length && row[e] === '-') e++; // '-' holds the note before it
    found.push({ letter: row[c], at: Math.max(0, c * one - s), cell: c, long: (e - c) * one });
  }
  return found;
}
