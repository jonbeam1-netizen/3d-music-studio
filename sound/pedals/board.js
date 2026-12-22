// The whole effects board: six ways in (one per gear spot), a row of pedals in any order, one way out.
// To the outside it looks like a piece of gear: knobs with plain ids, setParam, load. So the 3D board,
// the sound thread and saved songs all speak of the same plain numbers:
//   'fuzz.gain'     a knob of a pedal        'fuzz.on'      its foot switch, 0 or 1
//   'fuzz.place'    its place in the row, 0 = first (two pedals on one place: the older order decides)
//   'way1.on'       gear spot 1 is sent to the board     'way1.amount'  how much, 0..1
//   'way1.mode'     0 = THROUGH: what is sent leaves the plain sound; 1 = MIXED IN: the plain sound stays
//   'level'         the board's way out, 0..1 (0.5 = as it is)
//
// In the sound thread, for every little piece of n samples:
//   board.clock(bpm, beats)                      once per block: tempo, and beats since the start (or left out)
//   board.send(i, l, r, n, at, outL, outR)       for each spot i (0..5) after its gear has played into l, r
//   board.run(outL, outR, n, at)                 adds what comes out of the pedals
// The plain sound is never delayed. A board nobody sends to costs nothing once it has rung out.
import { Beat, STEP, bend, clamp, db, knob, pick } from './base.js';
import { Amp, Fuzz, Heavy, Warm } from './drives.js';
import { Chorus, Flanger, Phaser, Ring, Rotary, Tremolo, Wah } from './movers.js';
import { Bucket, Hall, Spring, Tape } from './spaces.js';
import { Crusher, Octave, Squeeze } from './shapers.js';

/** Every pedal there is, in the order they stand at first. A new pedal is one more name here. */
export const PEDALS = Object.freeze([Squeeze, Wah, Octave, Fuzz, Warm, Heavy, Ring, Crusher, Phaser, Flanger, Chorus, Tremolo, Amp, Rotary, Bucket, Tape, Spring, Hall]);
export const IDS = Object.freeze(PEDALS.map((P) => P.id));
export const WAYS = 6;

/** All knobs of the board as one list, the way a piece of gear lists its own. */
export const KNOBS = Object.freeze([
  ...PEDALS.flatMap((P, i) => [
    ...P.knobs.map((k) => Object.freeze({ ...k, id: `${P.id}.${k.id}` })),
    pick(`${P.id}.on`, 'ON', ['OFF', 'ON'], 0, 'The foot switch: on or off'),
    { id: `${P.id}.place`, label: 'PLACE', min: 0, max: PEDALS.length - 1, default: i, steps: IDS.map((_, j) => String(j + 1)), tip: 'Its place in the row. The sound goes through the pedals one after the other' },
  ]),
  ...Array.from({ length: WAYS }, (_, i) => [
    pick(`way${i + 1}.on`, `SPOT ${i + 1}`, ['OFF', 'ON'], 0, `Sends gear spot ${i + 1} to the pedals`),
    knob(`way${i + 1}.amount`, `SPOT ${i + 1} SEND`, 1, 'How much of it goes to the pedals'),
    pick(`way${i + 1}.mode`, `SPOT ${i + 1} WAY`, ['THROUGH', 'MIXED IN'], 0, 'THROUGH: only the pedals are heard. MIXED IN: the plain sound stays and the pedals are added'),
  ]).flat(),
  knob('level', 'BOARD LEVEL', 0.5, 'How loud everything that comes out of the board is'),
]);
const BY_ID = new Map(KNOBS.map((k) => [k.id, k]));
export const defaultParams = () => Object.fromEntries(KNOBS.map((k) => [k.id, k.default]));

/** Above a loud but normal level the way out gets softer and softer; it never passes 2. A bad number becomes silence. */
const ceiling = (x) => (x > 0 ? 1.2 + 0.8 * bend((x - 1.2) * 1.25) : x < 0 ? -1.2 + 0.8 * bend((x + 1.2) * 1.25) : 0);

export class Board {
  constructor(id = 'board', sampleRate = 48000, block = 128) {
    this.id = id; this.sr = sampleRate; this.knobs = KNOBS; this.params = defaultParams(); this.beat = new Beat(); this.beat.per = this.beat.bpm / 60 / sampleRate;
    this.pedals = PEDALS.map((P) => new P(sampleRate, this.beat)); this.of = Object.fromEntries(this.pedals.map((p) => [p.constructor.id, p]));
    this.places = Int32Array.from(this.pedals, (_, i) => i); this.order = Int32Array.from(this.places); this.wanted = Int32Array.from(this.places); this.dirty = false;
    this.L = new Float64Array(block); this.R = new Float64Array(block); this.fed = false; this.block = block;
    this.way = Array.from({ length: WAYS }, () => ({ on: 0, amount: 1, mode: 0, dry: 1, wet: 0 })); this.level = 1; this.out = 1; this.gate = 1; this.problems = 0;
    this.quick = 1 / (0.009 * sampleRate); this.slow = 1 / (0.012 * sampleRate); this.awake = false;
  }

  // ---- settings ----
  setParam(id, value) {
    const k = BY_ID.get(id); if (!k || !Number.isFinite(value)) return;
    const v = k.steps ? Math.round(clamp(value, k.min, k.max)) : clamp(value, k.min, k.max); this.params[id] = v;
    if (id === 'level') { this.level = v <= 0 ? 0 : db((v - 0.5) * 30) * Math.min(1, v * 12); return; }
    const dot = id.indexOf('.'), who = id.slice(0, dot), what = id.slice(dot + 1);
    if (who.startsWith('way')) { this.way[who.charCodeAt(3) - 49][what] = v; return; }
    const p = this.of[who];
    if (what === 'on') p.turn(v); else if (what === 'place') { this.places[this.pedals.indexOf(p)] = v; this.dirty = true; } else p.setParam(what, v);
  }
  /** Takes over a whole setting. snap: at once, for the start; else it glides over without a click. */
  load(track, snap) {
    const given = track?.params || {}; for (const k of KNOBS) if (k.id in given) this.setParam(k.id, given[k.id]);
    if (!snap) return;
    for (const p of this.pedals) { p.snap(); p.turn(p.on, true); } this.sort(); this.order.set(this.wanted); this.gate = 1; this.out = this.level;
    for (const w of this.way) { w.dry = this.dryOf(w); w.wet = this.wetOf(w); }
  }
  sort() { // a stable little sort of 18 places, without making anything new
    const { wanted, places } = this; this.dirty = false;
    for (let i = 1; i < wanted.length; i++) { const v = wanted[i]; let j = i - 1; while (j >= 0 && places[wanted[j]] > places[v]) { wanted[j + 1] = wanted[j]; j--; } wanted[j + 1] = v; }
  }
  reset() { for (const p of this.pedals) p.reset(); this.L.fill(0); this.R.fill(0); this.fed = this.awake = false; }

  // ---- sound ----
  /** @param {number} bpm @param {number} [beats] beats since the start; left out = it goes on from where it was */
  clock(bpm, beats) { const b = this.beat; if (bpm > 0) { b.bpm = clamp(bpm, 30, 300); b.per = b.bpm / 60 / this.sr; } if (Number.isFinite(beats)) b.beats = beats; }
  // Mixed in, both ways share the room, so that sending more changes the colour and not the loudness.
  dryOf(w) { return !w.on ? 1 : w.mode ? 1 / Math.sqrt(1 + w.amount * w.amount) : 1 - w.amount; }
  wetOf(w) { return !w.on ? 0 : w.mode ? w.amount / Math.sqrt(1 + w.amount * w.amount) : w.amount; }

  /** Spot i has played n samples into l, r from place `at`: adds its plain part to the output and the rest to the board. */
  send(i, l, r, n, at, outL, outR) {
    const w = this.way[i], gd = this.dryOf(w), gw = this.wetOf(w), { L, R } = this, s = this.quick;
    if (w.dry === gd && w.wet === gw) {
      if (gd > 0) for (let k = 0; k < n; k++) { outL[at + k] += l[at + k] * gd; outR[at + k] += r[at + k] * gd; }
      if (gw > 0) { this.fed = true; for (let k = 0; k < n; k++) { L[k] += l[at + k] * gw; R[k] += r[at + k] * gw; } }
      return;
    }
    let d = w.dry, v = w.wet; this.fed = true;
    for (let k = 0; k < n; k++) { d += gd > d ? Math.min(s, gd - d) : Math.max(-s, gd - d); v += gw > v ? Math.min(s, gw - v) : Math.max(-s, gw - v); outL[at + k] += l[at + k] * d; outR[at + k] += r[at + k] * d; L[k] += l[at + k] * v; R[k] += r[at + k] * v; }
    w.dry = d; w.wet = v;
  }
  /** Does the board sound by itself? */
  get tail() { for (let i = 0; i < this.pedals.length; i++) if (this.pedals[i].tail) return true; return false; }

  /** The pedals, one after the other. n must be the same as in the sends before it, at most one block. */
  run(outL, outR, n, at) {
    const { L, R, beat } = this;
    if (this.dirty) this.sort();
    if (!this.fed && !this.tail) { if (this.gate < 1 || !this.same()) { this.order.set(this.wanted); this.gate = 1; } this.out = this.level; beat.beats += beat.per * n; this.awake = false; return false; }
    this.awake = true;
    for (let k = 0; k < n; k++) if (!(L[k] > -16 && L[k] < 16 && R[k] > -16 && R[k] < 16)) { L[k] = 0; R[k] = 0; this.problems++; } // somebody else's bad number
    for (let done = 0; done < n; done += STEP) { // short pieces, so all pedals see the same beat
      const m = Math.min(STEP, n - done); for (let i = 0; i < this.order.length; i++) this.pedals[this.order[i]].part(L, R, m, done); beat.beats += beat.per * m;
    }
    // A new order waits until the board has gone quiet for a blink.
    const swap = !this.same(), goal = swap ? 0 : 1, s = this.slow, g1 = this.level; let g = this.gate, o = this.out;
    for (let k = 0; k < n; k++) {
      g += goal > g ? Math.min(s, goal - g) : Math.max(-s, goal - g); o += (g1 - o) * 0.004; const h = g * o; let a = L[k] * h, b = R[k] * h;
      if (!(a > -1.2 && a < 1.2)) a = ceiling(a); if (!(b > -1.2 && b < 1.2)) b = ceiling(b);
      outL[at + k] += a; outR[at + k] += b; L[k] = 0; R[k] = 0;
    }
    this.gate = g; this.out = o; this.fed = false; if (swap && g <= 0) this.order.set(this.wanted);
    return true;
  }
  same() { for (let i = 0; i < this.order.length; i++) if (this.order[i] !== this.wanted[i]) return false; return true; }
}
