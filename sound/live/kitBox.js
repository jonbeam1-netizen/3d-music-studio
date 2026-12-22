// One of the ten kits (gear/drumKits.js) dressed as a drum machine: the machine's drums, notes and knobs go in, the kit
// with the very mix of its approved clip (kitMixes.js) comes out, rooms and echo included.
// With all knobs in the middle and all levels at 0.8 nothing is changed: that is the clip.
import { Desk } from '../dsp/desk.js';
import { knobsOf } from '../dsp/drumBox.js';
import { KITS, makeKit } from '../gear/drumKits.js';
import { KeptDrums } from '../gear/keptDrums.js';
import { KIT_LOOKS } from '../kitMixes.js';
import { KIT_KNOB, KIT_MAP, MACHINES } from '../kits.js';

const BLOCK = 128, KNOBS = Object.fromEntries(Object.keys(MACHINES).map((m) => [m, Object.freeze([...knobsOf(MACHINES[m]), KIT_KNOB])]));
const up = (v, most) => Math.pow(most, 2 * v - 1); // a knob 0..1 as a factor: 1 in the middle
const LENGTHS = ['ring', 'ring2', 'fade', 'stay', 'hold', 'buzzRing', 'pipeRing', 'gate'];
/** Kept Wavehouse drums get their tone, snap and click knobs here; in the middle they change nothing. */
const moreKnobs = (r) => {
  const knobs = [{ knob: 'tone', layer: -1, key: 'lowpassHz', at0: 0.25, at1: 2.2 }, { knob: 'tone', layer: -1, key: 'drive', at0: 0.4, at1: 2 }];
  r.layers.forEach((l, layer) => { if (l.kind !== 'tone') knobs.push({ knob: 'tone', layer, key: 'level', at0: 0.5, at1: 1.7 }); if (l.kind === 'noise') knobs.push({ knob: 'snap', layer, key: 'level', at0: 0.25, at1: 2.2 }); if (l.cutHz) knobs.push({ knob: 'tone', layer, key: 'cutHz', at0: 0.6, at1: 1.5 }); if (l.kind !== 'tone') knobs.push({ knob: 'color', layer, key: 'level', at0: 0.15, at1: 3.5 }); if (l.fastSt) knobs.push({ knob: 'color', layer, key: 'fastSt', at0: 0.4, at1: 1.8 }); });
  return { lowpassHz: 16000, ...r, layers: r.layers.map((l) => ({ level: 1, ...l })), knobs };
};

export class KitBox {
  constructor(id, sr, kit, kind = 'boomyDrums') {
    this.id = id; this.sr = sr; this.kit = kit; const kept = KITS[kit].kept; this.kept = !!kept; this.look = KIT_LOOKS[kit];
    this.box = kept ? new KeptDrums(id, sr, kept, moreKnobs) : makeKit(id, sr, kit); this.table = new Desk(sr, this.look, BLOCK);
    this.buses = [0, 1, 2].map((k) => this.table.channel(k)); this.wL = new Float64Array(BLOCK); this.wR = new Float64Array(BLOCK); this.awake = false; this.still = 0; this.g = -1;
    /** How each drum of the kit stands without any knob turned. */
    this.plain = new Map(kept ? [] : this.box.rows.map((r) => [r.note, { p: r.drum.p, was: { ...r.drum.p }, rule: Object.fromEntries(r.drum.list.map((q) => [q[0], q])) }]));
    this.params = {}; this.kind = ''; this.fit(kind);
  }
  get problems() { return this.box.problems; }
  /** Which machine it stands in for. */
  fit(kind) { if (this.kind === kind) return; this.kind = kind; this.knobs = KNOBS[kind]; this.rows = new Map(MACHINES[kind].map((d) => [d.note, { id: d.id, to: KIT_MAP[this.kit][d.id], has: d.knobs, ids: Object.fromEntries(['level', ...d.knobs].map((k) => [k, d.id + '.' + k])) }])); for (const k of this.knobs) if (!(k.id in this.params)) this.params[k.id] = k.default; }
  load(track) { const p = track && track.params; if (p) for (const k in p) this.setParam(k, p[k]); }
  setParam(id, v) { if (id !== 'kit' && id in this.params && Number.isFinite(v)) this.params[id] = Math.max(0, Math.min(1, v)); }
  /** The echo keeps to the studio's beat. */
  tempo(bpm) { const e = this.look.echo; if (e && this.table.echo) this.table.echo.set({ ...e, time: 45 / bpm }); }
  knob(r, k) { const id = r.ids[k]; return id ? this.params[id] : 0.5; }
  noteOn(pitch, vel, pan, rel, slide, semis) {
    const r = this.rows.get(pitch); if (!r) return; const v = this.params[r.ids.level]; if (v < 0.01) return;
    const [note, shift] = r.to, loud = (v / 0.8) ** 2, tune = this.knob(r, 'tune'), tone = this.knob(r, 'tone'), decay = this.knob(r, 'decay'), snap = this.knob(r, 'snap'), attack = this.knob(r, 'attack'), high = shift + (tune - 0.5) * 14;
    if (this.kept) { const s = this.box.setup, q = this.box.byNote.get(note); q.level = loud; s.tone = r.ids.tone ? tone : Math.max(0, Math.min(1, 0.5 + high / 12)); s.snap = snap; s.color = attack; s.dm = up(decay, 3); }
    else this.dress(this.plain.get(note), loud, high, tone, decay, snap, attack);
    this.box.noteOn(note, vel, pan, rel, slide, (semis || 0) + high); this.awake = true; this.still = 0;
  }
  /** Turns the knobs of one drum into settings of the drum it is played on, for this hit. */
  dress(d, loud, high, tone, decay, snap, attack) {
    const { p, was: w, rule } = d; const put = (id, v) => { p[id] = v < rule[id][2] ? rule[id][2] : v > rule[id][3] ? rule[id][3] : v; };
    put('level', w.level * loud);
    const bright = up(tone, 2.4), long = up(decay, 3), f = Math.pow(2, high / 12); // noise has no pitch of its own: its colour moves instead
    put('cut', w.cut * f * Math.sqrt(bright)); if (w.cutTo > 0) put('cutTo', w.cutTo * f * Math.sqrt(bright)); put('top', w.top * f * bright); put('bright', w.bright * (f > 1 ? f : 1) * bright); put('clickHz', w.clickHz * Math.sqrt(bright)); put('buzzCut', w.buzzCut * Math.sqrt(f * bright)); put('dull', w.dull + (0.5 - tone) * 1.4); put('drive', w.drive * up(tone, 1.5));
    for (let i = 0; i < LENGTHS.length; i++) { const id = LENGTHS[i]; put(id, w[id] * long); }
    put('noise', w.noise * up(snap, 2.6)); put('tone', w.tone * up(1 - snap, 1.3)); put('pipe', w.pipe * up(1 - snap, 1.6));
    put('click', w.click * 2 * attack + Math.max(0, attack - 0.5) * 2); put('snap', w.snap * up(attack, 1.8)); if (attack !== 0.5) put('bright', p.bright * up(attack, 2.2));
  }
  noteOff() {}
  allOff() { this.box.allOff(); if (this.awake) this.table.clear(); this.awake = false; }
  /** Notes that sound; at least 1 while its rooms still ring. */
  activeCount() { const n = this.box.activeCount(); return n || (this.awake ? 1 : 0); }
  render(outL, outR, n, at) {
    if (!this.awake) return 0; const { wL, wR } = this, to = (this.params.volume / 0.8) ** 2; if (this.g < 0) this.g = to;
    for (let done = 0; done < n; done += BLOCK) {
      const m = Math.min(BLOCK, n - done), o = at + done; this.box.renderTo(this.buses, m, 0);
      for (let i = 0; i < m; i++) { wL[i] = 0; wR[i] = 0; } this.table.run(wL, wR, m, 0, false); // the live desk has its own limiter
      let g = this.g, top = 0; const s = (to - g) * Math.min(1, m / 400) / m; for (let i = 0; i < m; i++) { g += s; const a = wL[i], b = wR[i], q = a < 0 ? -a : a, u = b < 0 ? -b : b; if (q > top) top = q; if (u > top) top = u; outL[o + i] += a * g; outR[o + i] += b * g; } this.g = g;
      if (top > 2e-5 || this.box.activeCount() > 0) this.still = 0; else this.still += m;
    }
    if (this.still > 0.25 * this.sr) { this.awake = false; this.table.clear(); }
    return this.activeCount();
  }
}
