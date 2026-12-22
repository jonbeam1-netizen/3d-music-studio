// Four patterns A to D for a machine with steps: pick, copy, clear, make one up, play all in a row.
import { BAR } from './steps.js';

export const LETTERS = ['A', 'B', 'C', 'D'];
export class Book {
  /** empty() makes an empty pattern; isEmpty(p); copyOf(p); random() makes one up; changed(): something was edited;
      ready: [{ name, ... }] with give(i) making the pattern of a ready-made one */
  constructor({ empty, isEmpty, copyOf, random, changed, ready, give }) { Object.assign(this, { empty, isEmpty, copyOf, random, changed, ready, give }); this.reset(); }
  reset() { this.slots = LETTERS.map((_, i) => (i ? this.empty() : this.give(0))); this.now = 0; this.chain = false; this.copying = false; this.undo = null; this.name = 0; }
  get page() { return this.slots[this.now]; }
  set page(p) { this.slots[this.now] = p; this.changed(); }
  /** Which pattern sounds in a bar, counted from the start. */
  slotFor(count, long = BAR) { if (!this.chain) return this.now; const full = this.slots.map((_, i) => i).filter((i) => !this.isEmpty(this.slots[i])); return full.length ? full[Math.floor(count / long) % full.length] : this.now; }
  choose(i) { if (this.copying) { this.slots[i] = this.copyOf(this.page); this.copying = false; } this.now = i; this.undo = null; this.changed(); }
  clear() { if (this.isEmpty(this.page) && this.undo) { this.page = this.undo; this.undo = null; } else { this.undo = this.copyOf(this.page); this.page = this.empty(); } }
  shake() { this.undo = this.copyOf(this.page); this.page = this.random(); this.name = -1; }
  step(dir) { const n = this.ready.length; this.name = ((this.name < 0 ? (dir > 0 ? -1 : 0) : this.name) + dir + n) % n; this.page = this.give(this.name); return this.ready[this.name]; }
  /** Put the buttons on a panel. where: { slots: (i) => {x, z}, chain, copy, clear, shake, before, next }, sets: { letter, word } names of kinds in the kit */
  buttons(kit, where, sets, { w = 0.034, W = 0.062, d = 0.026, on = '#ffd58a', what = 'beat', heard = () => {} } = {}) {
    const say = (t) => kit.say('PATTERN ' + LETTERS[this.now], t), b = (set, id, label, tip, act, more = {}) => where[id] && kit.add(set, { id, label, tip, text: label, w: W, d, ...where[id], act, ...more });
    LETTERS.forEach((t, i) => kit.add(sets.letter, { id: 'slot' + t, label: 'PATTERN ' + t, tip: 'Pick this pattern. Each letter keeps its own', text: t, ...where.slots(i), w, d, act: () => { const c = this.copying; this.choose(i); say(c ? 'COPIED HERE' : this.isEmpty(this.page) ? 'EMPTY' : 'PICKED'); }, lit: () => (this.now === i ? 1 : this.copying ? 0.35 : 0), tint: () => (this.now === i ? on : this.isEmpty(this.slots[i]) ? '#8d8a88' : '#d9d2c4') }));
    b(sets.word, 'chain', 'ALL', 'Plays all filled patterns one after the other', () => { this.chain = !this.chain; this.changed(); say(this.chain ? 'ALL IN A ROW' : 'JUST THIS ONE'); }, { lit: () => (this.chain ? 1 : 0), tint: () => (this.chain ? on : '#d9d2c4') });
    b(sets.word, 'copy', 'COPY', 'Copies this pattern: press it, then press the letter it should go to', () => { this.copying = !this.copying; say(this.copying ? 'NOW PRESS A LETTER' : 'NOT COPIED'); }, { lit: () => (this.copying ? 1.2 : 0), tint: () => (this.copying ? on : '#d9d2c4') });
    b(sets.word, 'clear', 'CLEAR', 'Empties this pattern. Press again to get it back', () => { const had = !this.isEmpty(this.page); this.clear(); say(had ? 'CLEARED' : this.isEmpty(this.page) ? 'EMPTY' : 'BACK AGAIN'); });
    b(sets.word, 'shake', 'RANDOM', `Makes up a new ${what}`, () => { this.shake(); say('A NEW ONE'); heard(); });
    b(sets.arrow || sets.word, 'before', '\u25C0', `The ready-made ${what} before this one`, () => { kit.say(what.toUpperCase(), this.step(-1).name.toUpperCase()); heard(); });
    b(sets.arrow || sets.word, 'next', '\u25B6', `The next ready-made ${what}`, () => { kit.say(what.toUpperCase(), this.step(1).name.toUpperCase()); heard(); });
  }
}
/** Drum rows as letters: '.' nothing, 'x' a hit, 'X' a loud one, 'f' a double hit, 'F' a loud double. */
export const ROW = /^[.xXfF]{16}$/, BLANK = '................';
export const cellOf = (c) => ({ on: c !== '.', loud: c === 'X' || c === 'F', two: c === 'f' || c === 'F' });
export const letterOf = ({ on, loud, two }) => (on ? (two ? (loud ? 'F' : 'f') : loud ? 'X' : 'x') : '.');
/** The note of a hit, in half steps up or down: '.' as it is, a to l = 1 to 12 up, A to L = 1 to 12 down. */
export const TUNES = /^[.a-lA-L]{16}$/, REACH = 12;
export const semisOf = (c) => (c === '.' || c === undefined ? 0 : c >= 'a' ? c.charCodeAt(0) - 96 : 64 - c.charCodeAt(0));
export const semiLetter = (n) => (n > 0 ? String.fromCharCode(96 + Math.min(REACH, n)) : n < 0 ? String.fromCharCode(64 + Math.min(REACH, -n)) : '.');
export const signed = (n) => (n > 0 ? '+' : n < 0 ? '\u2212' : '') + Math.abs(n);
/** All that can stand on a step key. */
export const SEMI_WORDS = Array.from({ length: 2 * REACH + 1 }, (_, i) => signed(i - REACH));
/** ready: { name, rows: { drumId: '16 letters' } } -> rows in the order of ids */
export const rowsOf = (beat, ids) => ids.map((id) => (ROW.test(beat?.rows?.[id] || '') ? beat.rows[id] : BLANK));
/** A made-up beat that still sounds like one: chances per drum and step, by the job of the drum. */
export function madeUp(jobs) { // jobs: one word per drum
  const r = Math.random, pick = (l) => l[Math.floor(r() * l.length)], four = r() < 0.5, busy = 0.25 + r() * 0.5, extra = new Set(); const spare = jobs.map((j, i) => [j, i]).filter(([j]) => j === 'extra'); for (let k = 0; k < 2 && spare.length; k++) extra.add(pick(spare)[1]);
  const row = (f) => Array.from({ length: 16 }, (_, s) => f(s)).join(''), hat = pick([(s) => s % 2 === 0, (s) => s % 4 === 2, () => true, (s) => s % 4 !== 3]);
  return jobs.map((job, i) => {
    if (job === 'kick') return four ? row((s) => (s % 4 === 0 ? 'X' : r() < busy * 0.12 ? 'x' : '.')) : row((s) => (s === 0 ? 'X' : s % 8 === 4 ? '.' : r() < (s % 2 ? 0.10 : 0.30) * (0.5 + busy) ? 'x' : '.'));
    if (job === 'snare') return row((s) => (s % 8 === 4 ? 'X' : r() < busy * 0.10 ? 'x' : '.'));
    if (job === 'clap') return r() < 0.5 ? row((s) => (s % 8 === 4 ? 'x' : '.')) : BLANK;
    if (job === 'hat') return row((s) => (hat(s) ? (s % 4 === 2 ? 'X' : 'x') : r() < busy * 0.2 ? 'x' : '.'));
    if (job === 'open') return r() < 0.7 ? row((s) => (s % 4 === 2 && r() < 0.45 ? 'x' : '.')) : BLANK;
    if (extra.has(i)) return row((s) => (r() < 0.12 + busy * 0.14 ? 'x' : '.'));
    return BLANK;
  });
}
