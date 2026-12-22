// What every drum machine with 16 steps can do, whatever it looks like: four patterns, loud and
// double hits, swing, mute and solo, and playing it all on the studio clock.
import { clamp, damp } from '../core/util.js';
import { BLANK, Book, REACH, ROW, TUNES, cellOf, letterOf, madeUp, rowsOf, semiLetter, semisOf, signed } from './patterns.js';
import { BPM, swung } from './steps.js';

export const STEP_CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI'];
const MODE = { hit: ['HIT', 'The 16 keys put hits on and off'], loud: ['LOUD', 'The 16 keys make hits loud (key A)'], two: ['DOUBLE', 'The 16 keys make a hit stutter: two quick ones (key S)'],
  note: ['TUNE', 'Every hit gets its own note: drag a step key up or down (key D). Or press its letter, then the arrows up and down'] };

export class Beats {
  /** drums: [{ id, note, name }] in the order of the rows; ready: [{ name, rows }]; jobs: what each drum is for (see madeUp); old(pattern): rows of a save from before;
      tuned: ids of the drums whose hits can each have a note of their own. Their notes are kept as more rows below the others */
  constructor({ drums, ready, jobs, clock, old = null, tuned = [] }) {
    Object.assign(this, { drums, ready, clock, old, ids: drums.map((d) => d.id), n: drums.length, port: null, kit: null, drum: 0, mode: 'hit', swing: 0, accent: 0.6, mute: new Set(), solo: null, rec: false, skip: new Map(), hit: new Float32Array(drums.length), running: false, step: -1, place: null, time: 0, fresh: true, tuned, at: 0, asked: '' });
    this.book = new Book({ empty: () => this.whole([]), isEmpty: (p) => p.slice(0, this.n).every((r) => r === BLANK), copyOf: (p) => [...p], random: () => this.whole(madeUp(jobs)), changed: () => this.edited(), ready, give: (i) => this.whole(rowsOf(ready[i], this.ids)) });
  }
  /** Rows from anywhere: whatever is missing or broken is empty. */
  whole(r) { return [...this.ids.map((_, d) => (ROW.test(r[d]) ? r[d] : BLANK)), ...this.tuned.map((_, k) => (TUNES.test(r[this.n + k]) ? r[this.n + k] : BLANK))]; }
  /** The note of a step, in half steps from the drum's own. */
  semis(i, d = this.drum, rows = this.rows) { const k = this.tuned.indexOf(this.ids[d]); return k < 0 ? 0 : semisOf(rows[this.n + k][i]); }
  setSemis(i, v, d = this.drum) { const k = this.tuned.indexOf(this.ids[d]); if (k < 0) return; const row = [...this.rows[this.n + k]]; row[i] = semiLetter(v); this.rows[this.n + k] = row.join(''); }
  get tunable() { return this.tuned.includes(this.ids[this.drum]); }
  /** What stands on a step key: its note, if it has one or while notes are being set. */
  sign(i) { const v = this.semis(i); return this.cell(i).on && (v || (this.mode === 'note' && this.tunable)) ? signed(v) : undefined; }
  /** Step i goes `by` half steps up. A step without a hit gets one. */
  bend(i, by) {
    const name = this.drums[this.drum].name; this.at = i; if (!this.tunable) { this.kit.say(name, 'HAS NO NOTES OF ITS OWN'); return; }
    const now = this.semis(i), to = clamp(now + by, -REACH, REACH); if (!this.cell(i).on) { const row = [...this.rows[this.drum]]; row[i] = 'x'; this.rows[this.drum] = row.join(''); }
    if (to !== now) this.setSemis(i, to); this.edited(); this.kit.say(`${name}, STEP ${i + 1}`, to ? signed(to) : 'ITS OWN NOTE', (to + REACH) / (2 * REACH)); if (!this.running && (to !== now || !by)) this.strike(this.drum, 0.95, undefined, 0, to);
  }
  edited() { this.fresh = true; this.port?.changed(); }
  get rows() { return this.book.page; }
  cell(i, d = this.drum) { return cellOf(this.rows[d][i]); }
  heard(d) { return !this.mute.has(this.ids[d]) && (!this.solo || this.solo === this.ids[d]); }
  loudness(loud) { return loud ? 1 : 0.95 - 0.45 * this.accent; }
  strike(d, vel, at, where = 0, semis = 0) { this.port?.noteOn(this.drums[d].note, vel, at, where, semis); }
  /** Hit by hand: heard at once, and written into the running beat while recording. where: see the piece (0 = the middle) */
  tap(d, vel = 0.85, where = 0) {
    this.drum = d; this.fresh = true; this.hit[d] = 1; this.strike(d, vel, undefined, where); if (!this.rec || this.place === null) return;
    const n = Math.round(this.place), slot = this.book.slots[this.book.slotFor(n - this.clock.machines.get(this))], row = [...slot[d]]; if (n > this.place) this.skip.set(d, n); // it has just sounded: not a second time
    row[n % 16] = letterOf({ ...cellOf(row[n % 16]), on: true, loud: vel > 0.92 }); slot[d] = row.join(''); this.edited();
  }
  pick(d) { this.drum = d; this.fresh = true; this.strike(d, 0.95); this.kit.say('NOW WRITING', this.drums[d].name); }
  /** A step key was pressed; what it does depends on the mode. */
  write(i) {
    if (this.mode === 'note') { this.bend(i, 0); return; }
    const c = this.cell(i), row = [...this.rows[this.drum]]; if (this.mode === 'hit') { c.on = !c.on; c.loud = c.two = false; } else if (!c.on) c.on = c[this.mode] = true; else c[this.mode] = !c[this.mode];
    row[i] = letterOf(c); this.rows[this.drum] = row.join(''); if (!c.on) this.setSemis(i, 0); if (c.on && !this.running) this.strike(this.drum, this.loudness(c.loud), undefined, 0, this.semis(i)); this.edited();
  }
  shift(by) { const r = this.rows[this.drum]; this.rows[this.drum] = r.slice(by) + r.slice(0, by); const k = this.n + this.tuned.indexOf(this.ids[this.drum]); if (this.tunable) this.rows[k] = this.rows[k].slice(by) + this.rows[k].slice(0, by); this.edited(); this.kit.say(this.drums[this.drum].name, by === 1 ? 'ONE STEP EARLIER' : 'ONE STEP LATER'); }
  play(step, at, len, count) { // asked by the studio clock
    const rows = this.book.slots[this.book.slotFor(count)], t = at + swung(step, len, this.swing);
    for (let d = 0; d < this.n; d++) { const c = cellOf(rows[d][step]); if (!c.on || !this.heard(d)) continue; if (this.skip.has(d)) { const n = this.skip.get(d), now = count + this.clock.machines.get(this); if (n <= now) this.skip.delete(d); if (n === now) continue; } const v = this.loudness(c.loud); const q = this.semis(step, d, rows); if (c.two) this.strike(d, v * 0.7, t, 0, q); this.strike(d, v, c.two ? t + Math.min(0.032, len * 0.4) : t, 0, q); }
  }
  /** Mouse movement -> whole half steps. */
  pull(dy) { this.pulled = (this.pulled || 0) - dy / 9; const n = Math.trunc(this.pulled); this.pulled -= n; return n; }
  start() { if (this.running) return; this.running = true; this.step = -1; this.clock.start(this); }
  stop() { if (!this.running) return; this.running = false; this.rec = false; this.skip.clear(); this.step = -1; this.place = null; this.clock.stop(this); this.port?.unqueue(); }
  /** The song jumped: take back what was planned ahead, and go on from there. */
  forget() { this.skip.clear(); this.port?.unqueue(); }
  get waiting() { return this.running && this.place === null; }
  data() { return { slots: this.book.slots.map((r) => (r.slice(this.n).every((q) => q === BLANK) ? r.slice(0, this.n) : [...r])), now: this.book.now, chain: this.book.chain, swing: this.swing, accent: this.accent, mute: [...this.mute] }; }
  load(p) {
    const b = this.book, num = (v, or) => clamp(Number.isFinite(v) ? v : or, 0, 1); b.reset(); this.drum = 0; this.mode = 'hit'; this.solo = null; this.hit.fill(0); this.fresh = true; if (this.old && Array.isArray(p)) { b.slots[0] = this.whole(this.old(p)); p = null; }
    if (Array.isArray(p?.slots)) p.slots.slice(0, 4).forEach((r, i) => { if (Array.isArray(r)) b.slots[i] = this.whole(r); });
    b.now = clamp(p?.now | 0, 0, 3); b.chain = p?.chain === true; this.swing = num(p?.swing, 0); this.accent = num(p?.accent, 0.6); this.mute.clear(); if (Array.isArray(p?.mute)) for (const id of p.mute) if (this.ids.includes(id)) this.mute.add(id);
  }
  /** Once a picture: which step sounds now, and the lamps that go out by themselves. */
  tick(dt) {
    this.time += dt; if (this.kit && this.asked !== this.mode) { this.asked = this.mode; for (let i = 0; i < 16; i++) { const c = this.kit.by?.['step' + i]; if (c) { c.kind = this.mode === 'note' ? 'knob' : 'key'; c.tip = this.mode === 'note' ? 'Drag up or down: the note of this hit' : c.plainTip ?? (c.plainTip = c.tip); } } this.fresh = true; } // while notes are set, the keys are dragged
    const pos = this.place = this.running ? this.clock.place(this) : null, now = pos === null ? -1 : Math.floor(pos) % 16;
    if (now !== this.step) { this.step = now; this.fresh = true; if (now >= 0) { if (this.book.chain) this.book.now = this.book.slotFor(Math.floor(pos) - this.clock.machines.get(this)); for (let d = 0; d < this.n; d++) if (this.cell(now, d).on && this.heard(d)) this.hit[d] = 1; } }
    for (let d = 0; d < this.n; d++) this.hit[d] = this.hit[d] < 0.01 ? 0 : damp(this.hit[d], 0, 9, dt);
  }
  /** What the usual controls do and say. A piece adds where they are and how they look. */
  common(kit) {
    this.kit = kit; const say = (l, t, u) => kit.say(l, t, u), id = () => this.ids[this.drum], name = () => this.drums[this.drum].name, { clock } = this, unit = (key, label, tip, x) => ({ id: key, label, tip, home: { swing: 0, accent: 0.6 }[key], get: () => this[key], put: (u) => { this[key] = u; say(label, String(Math.round(u * 100)), u); this.port?.changed(); } });
    const mode = (m) => ({ id: 'mode-' + m, label: MODE[m][0], tip: MODE[m][1], text: MODE[m][0], act: () => { this.mode = m; say(m === 'note' ? 'A NOTE FOR EACH HIT' : 'THE KEYS WRITE', m !== 'note' ? MODE[m][0] + ' HITS' : this.tunable ? 'DRAG A KEY UP OR DOWN' : this.drums[this.drum].name + ' HAS NONE'); }, on: undefined });
    const out = {
      step: (i) => ({ id: 'step' + i, kind: 'key', label: 'STEP ' + (i + 1), tip: 'Puts the chosen drum on this step, or takes it off', act: () => this.write(i), touch: () => { this.pulled = 0; this.bend(i, 0); }, drag: (dy) => { const n = this.pull(dy); if (n) this.bend(i, n); } }),
      drum: (d) => ({ id: 'drum' + d, label: this.drums[d].name, tip: 'Hear this drum and write its steps', text: this.drums[d].name, act: () => this.pick(d) }),
      tempo: { id: 'tempo', kind: 'knob', label: 'TEMPO', tip: 'Speed of the whole studio, in beats a minute', home: BPM.home, get: () => (clock.bpm - BPM.min) / (BPM.max - BPM.min), put: (u) => { clock.setBpm(BPM.min + u * (BPM.max - BPM.min)); say('TEMPO', String(clock.bpm)); } },
      swing: unit('swing', 'SWING', 'Every second step comes a little late, so it dances'), accent: unit('accent', 'ACCENT', 'How much louder the loud hits are than the others'),
      hit: mode('hit'), loud: mode('loud'), two: mode('two'), note: mode('note'),
      run: { id: 'run', label: 'START / STOP', tip: 'Starts and stops the beat (space bar)', texts: ['START', 'STOP', 'WAIT'], says: () => (this.waiting ? 'WAIT' : this.running ? 'STOP' : 'START'), act: () => (this.running ? this.stop() : this.start()), lit: () => (this.waiting ? (this.time * 3.2 % 1 < 0.5 ? 1.4 : 0) : this.running ? 0.55 + 0.5 * Math.pow(1 - (this.place / 4 % 1), 2) : 0.05) },
      rec: { id: 'rec', label: 'RECORD', tip: 'While the beat runs, everything you hit is written into it. It keeps going round, so add more each time', text: 'RECORD', act: () => { this.rec = !this.rec; if (this.rec && !this.running) this.start(); say('RECORD', this.rec ? 'HIT AWAY' : 'OFF'); }, lit: () => (this.rec ? (this.time * 2.2 % 1 < 0.6 ? 1.3 : 0.4) : 0) },
      mute: { id: 'mute', label: 'MUTE', tip: 'Silences the chosen drum, or brings it back', text: 'MUTE', act: () => { this.mute.has(id()) ? this.mute.delete(id()) : this.mute.add(id()); say(name(), this.mute.has(id()) ? 'MUTED' : 'BACK'); this.edited(); }, lit: () => (this.mute.has(id()) ? 0.8 : 0) },
      solo: { id: 'solo', label: 'SOLO', tip: 'Only the chosen drum plays. Press again for all', text: 'SOLO', act: () => { this.solo = this.solo === id() ? null : id(); this.fresh = true; say(name(), this.solo ? 'ALONE' : 'WITH ALL'); }, lit: () => (this.solo ? 0.8 : 0) },
      earlier: { id: 'earlier', label: 'EARLIER', tip: 'Moves the chosen drum one step earlier', text: 'EARLIER', act: () => this.shift(1) }, later: { id: 'later', label: 'LATER', tip: 'Moves the chosen drum one step later', text: 'LATER', act: () => this.shift(15) },
    };
    for (const m of ['hit', 'loud', 'two', 'note']) delete out[m].on; return out;
  }
  /** Computer keys: 1-8 and Q-I steps, arrows pick a drum, A loud, S double, space starts. */
  key(gear, code, down) {
    const i = STEP_CODES.indexOf(code), id = code === 'Space' ? 'run' : i >= 0 ? 'step' + i : code === 'KeyA' ? 'mode-' + (this.mode === 'loud' ? 'hit' : 'loud') : code === 'KeyS' ? 'mode-' + (this.mode === 'two' ? 'hit' : 'two') : code === 'KeyD' && this.tuned.length ? 'mode-' + (this.mode === 'note' ? 'hit' : 'note') : null;
    if (id) { if (down) gear.press(id); else { gear.release(id); if (i < 0) for (const c of gear.controls) if (c.id.startsWith('mode-')) c.held = false; } return id; }
    if (this.mode === 'note' && (code === 'ArrowUp' || code === 'ArrowDown')) { if (down) this.bend(this.at, code === 'ArrowUp' ? 1 : -1); return true; }
    const a = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[code]; if (!a) return false;
    if (down) gear.press('drum' + (this.drum + a + this.n) % this.n); else for (let q = 0; q < this.n; q++) gear.by['drum' + q].held = false; return true;
  }
}
