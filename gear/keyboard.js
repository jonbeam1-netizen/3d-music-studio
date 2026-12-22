// What every piece with piano keys shares: notes from the computer keys and the mouse, the robot's
// hands on the keys, and starting sounds by name.
import { Notes, same } from './parts.js';
import { Hands, shouldersAt } from './hands.js';

/** The starting sounds of a piece: pick one, or go one on or back. */
export class Shelf {
  constructor({ values, presets, limit = 6 }) { this.values = values; this.port = null; this.preset = -1; this.presets = presets.slice(0, limit).map((p) => ({ name: p.name, params: { ...Object.fromEntries([...values.k].map(([id, k]) => [id, k.default])), ...p.params } })); }
  choose(i) { const p = this.presets[i]; if (!p) return; for (const id of Object.keys(p.params)) this.values.set(id, p.params[id]); this.preset = i; this.port?.changed(); }
  /** One sound on (1) or back (-1). */
  step(dir) { const n = this.presets.length, now = this.current(); this.choose(((now < 0 ? Math.max(0, this.preset) : now) + dir + n) % n); }
  /** Which starting sound is on now, or -1 once a knob was turned. */
  current() { return this.presets.findIndex((p) => Object.keys(p.params).every((id) => !this.values.has(id) || same(this.values.v[id], p.params[id]))); }
}
export class Keyboard extends Shelf {
  /** piano: Piano; values: Values; presets: [{ name, params }]; stand: where the robot stands;
      rail: { y, z } the front edge where the hands rest; on, off: who gets the notes (left out = the sound) */
  constructor({ piano, values, presets, stand, rail, on, off, limit = 6 }) {
    super({ values, presets, limit }); this.piano = piano; this.rail = rail;
    const s = shouldersAt(stand.x), edge = [piano.x + 0.02, piano.x + piano.width - 0.02];
    this.hands = new Hands({ L: [s[0] - 0.02, rail.y, rail.z], R: [Math.max(s[1] + 0.05, piano.x + 0.17), rail.y, rail.z] }, { shoulders: s, range: edge, look: [0, 0.10, 0.02] });
    this.notes = new Notes(
      (p, v) => { (on || ((q, w) => this.port?.noteOn(q, w)))(p, v); const k = piano.place(p); if (k) this.hands.note(p, [k.x, piano.y + (k.black ? 0.011 : 0), this.touchZ(k)]); },
      (p) => { (off || ((q) => this.port?.noteOff(q)))(p); this.hands.off(p); });
  }
  touchZ(k) { return this.piano.z + (k.black ? this.piano.LB * 0.80 : this.piano.length * 0.80); }
  /** A computer key. Returns true if it is one of the piano keys. */
  key(code, down) {
    const p = this.piano.pitchOf(code); if (p === null) return false;
    down ? this.notes.down(code, p, 0.8) : this.notes.up(code); return true;
  }
  press(c) { this.notes.down('mouse', c.pitch, 0.55 + 0.45 * Math.max(0, Math.min(1, (c.hz ?? 0) / c.d + 0.5))); } // nearer the front edge = harder
  release() { this.notes.up('mouse'); }
  letGo() { this.notes.all(); this.hands.all(); }
}

// HOLD, SURPRISE and ONE BACK for a synth that plays one note at a time.
export class Extras {
  /** kb, kit, values: of the piece; groups: [[parameter ids that belong together]]: a new sound takes each group from one of the named sounds */
  constructor({ kit, values, groups }) { Object.assign(this, { kit, values, groups, port: null, kb: null, hold: false, down: new Set(), ringing: new Set(), before: null }); }
  on(p, v) { if (this.hold && !this.down.size) this.hush(); this.ringing.delete(p); this.down.add(p); this.port?.noteOn(p, v); }
  off(p) { this.down.delete(p); if (this.hold) this.ringing.add(p); else this.port?.noteOff(p); }
  hush() { for (const p of this.ringing) this.port?.noteOff(p); this.ringing.clear(); }
  letGo() { this.hush(); this.down.clear(); }
  load(p) { this.hold = p?.hold === true; this.before = null; }
  data() { return { hold: this.hold }; }
  choose(i) { this.before = this.values.all(); this.kb.choose(i); this.kit.left = 0; }
  step(d) { this.before = this.values.all(); this.kb.step(d); this.kit.left = 0; }
  take(params) { for (const id in params) this.values.set(id, params[id]); this.port?.changed(); }
  controls() {
    const { kit, values, kb } = this, pick = (l) => l[Math.floor(Math.random() * l.length)];
    return {
      hold: { id: 'hold', label: 'HOLD', tip: 'The note stays after you let go, until you play another one (space bar)', text: 'HOLD', act: () => { this.hold = !this.hold; if (!this.hold) this.hush(); kit.say('HOLD', this.hold ? 'THE NOTE STAYS' : 'OFF'); this.port?.changed(); }, lit: () => (this.hold ? 0.8 : 0) },
      surprise: { id: 'surprise', label: 'SURPRISE', tip: 'Mixes a new sound out of parts of the others', text: 'SURPRISE', act: () => { this.before = values.all(); const out = { tune: 0 }; let loud = 1; for (const g of this.groups) { const from = pick(kb.presets).params; for (const id of g) out[id] = from[id]; loud = Math.min(loud, from.volume); } out.volume = loud; this.take(out); kit.say('A NEW SOUND', 'PLAY A KEY'); } },
      back: { id: 'back', label: 'ONE BACK', tip: 'Goes back to the sound before the last change of sound', text: 'ONE BACK', act: () => { if (!this.before) { kit.say('ONE BACK', 'NOTHING YET'); return; } const now = values.all(); this.take(this.before); this.before = now; kit.say('ONE BACK', 'THE SOUND BEFORE'); } },
      before: { id: 'before', label: 'SOUND BEFORE', tip: 'The sound before this one', text: '\u25C0', act: () => this.step(-1) }, next: { id: 'next', label: 'NEXT SOUND', tip: 'The next sound. The number keys pick one directly', text: '\u25B6', act: () => this.step(1) },
    };
  }
}

// Little pictures of the waves, for printing: kind at (a, b), w wide, h high.
const WAVES = {
  triangle: [[0, 0], [0.25, 1], [0.75, -1], [1, 0]], shark: [[0, -1], [0.12, 0.35], [0.62, 1], [0.62, -1], [0.74, 0.35], [1, 0.66]], saw: [[0, -1], [0.5, 1], [0.5, -1], [1, 1], [1, -1]], falling: [[0, -1], [0, 1], [0.5, -1], [0.5, 1], [1, -1]],
  square: [[0, -1], [0, 1], [0.5, 1], [0.5, -1], [1, -1], [1, 1]], wide: [[0, -1], [0, 1], [0.34, 1], [0.34, -1], [1, -1], [1, 1]], narrow: [[0, -1], [0, 1], [0.15, 1], [0.15, -1], [1, -1], [1, 1]],
  low: [[0, -1], [0, 1], [0.98, 1], [0.98, -1], [1, -1]], sine: Array.from({ length: 17 }, (_, i) => [i / 16, Math.sin(i / 16 * Math.PI * 2)]), random: [[0, 0.2], [0.2, 0.2], [0.2, 1], [0.4, 1], [0.4, -0.6], [0.6, -0.6], [0.6, 0.5], [0.8, 0.5], [0.8, -1], [1, -1]],
};
/** One of them for a small screen: points 0..1, y up. */
export const waveCurve = (kind, x0 = 0.56, x1 = 0.95, y0 = 0.20, y1 = 0.80) => [...WAVES[kind], ...WAVES[kind].map(([a, b]) => [a + 1, b])].map(([a, b]) => [x0 + a / 2 * (x1 - x0), (y0 + y1) / 2 + b * (y1 - y0) / 2]);
/** What a filter lets through: low notes at the left, high ones at the right. steep: 0..1 */
export const filterCurve = (cutoff, resonance, steep = 1, x0 = 0.56, x1 = 0.95, y0 = 0.14, y1 = 0.88) => Array.from({ length: 41 }, (_, i) => {
  const f = 2 ** ((i / 40 - (0.08 + cutoff * 0.84)) * 9), n = 1 + 3 * steep, low = 1 / Math.sqrt(1 + f ** (2 * n)), peak = resonance * 0.75 * Math.exp(-((Math.log2(f) * 1.5) ** 2)); return [x0 + i / 40 * (x1 - x0), y0 + (y1 - y0) * Math.min(1, low * (0.62 - 0.18 * resonance) + peak * 0.75)];
});
export function waveIcon(p, kind, a, b, w, h, c, t = 0.0013) {
  const { x } = p; x.strokeStyle = c; x.lineWidth = p.S(t); x.lineJoin = 'round'; x.lineCap = 'round'; x.beginPath();
  WAVES[kind].forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](p.X(a + (u - 0.5) * w), p.Z(b - v * h / 2))); x.stroke();
}
