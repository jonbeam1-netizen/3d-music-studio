// What drum machines share: one row per drum with gliding knobs, notes to drums, and the outside that
// is the same for all gear. (The boomy drum machine came first and still has its own copy of this.)
import { fall } from './parts.js';

export const SILENT = 2e-5;

/** One drum: on/off, how hard it was hit, its place left to right. next(knobs) gives a sample. */
export class Drum {
  constructor(sr) { this.sr = sr; this.on = false; this.hit = 1; this.t = 0; this.l = 1; this.r = 1; this.semis = 1; this.row = null; }
  start(hit, pan, semis) {
    this.hit = hit; this.t = 0; this.on = true;
    this.l = pan > 0 ? 1 - pan : 1;
    this.r = pan < 0 ? 1 + pan : 1;
    this.semis = Math.pow(2, semis / 12);
    this.begin();
  }
  begin() {}
}

const NAMES = { level: 'LEVEL', tune: 'TUNE', attack: 'ATTACK', decay: 'DECAY', tone: 'TONE', snap: 'SNAP' };
/** @param {readonly {id: string, name: string, knobs: string[]}[]} drums the knobs of a whole machine, all 0..1 */
export const knobsOf = (drums) => Object.freeze([
  ...drums.flatMap((d) => ['level', ...d.knobs].map((k) => ({ id: d.id + '.' + k, label: d.name + ' ' + NAMES[k], min: 0, max: 1, default: k === 'level' ? 0.8 : 0.5 }))),
  { id: 'volume', label: 'VOLUME', min: 0, max: 1, default: 0.8 },
]);

export class DrumBox {
  /** @param {Record<string, Drum>} voices one for each of `drums`; two drums may share one voice */
  constructor(id, sampleRate, drums, params, voices, gain = 1) {
    this.id = id; this.sr = sampleRate; this.problems = 0; this.params = params; this.gain = gain;
    this.rows = drums.map((d) => ({ id: d.id, voice: voices[d.id], names: ['level', ...d.knobs], set: {}, now: {} }));
    this.byNote = new Map(drums.map((d, i) => [d.note, this.rows[i]]));
    this.byId = new Map(drums.map((d, i) => [d.id, this.rows[i]]));
    this.volume = 0; this.tick = 0; this.glide = Math.min(1, 16 * (1 - fall(0.008, sampleRate)));
    for (const key of Object.keys(params)) this.setParam(key, params[key]);
    this.snap();
  }

  snap() { for (const r of this.rows) Object.assign(r.now, r.set); this.volume = this.params.volume; }
  load(track, snap) {
    if (track && track.params) for (const k of Object.keys(track.params)) this.setParam(k, track.params[k]);
    if (snap) this.snap();
  }
  setParam(id, value) {
    if (!Number.isFinite(value) || !(id in this.params)) return;
    const v = Math.max(0, Math.min(1, value)), dot = id.indexOf('.');
    this.params[id] = v;
    if (dot > 0) this.byId.get(id.slice(0, dot)).set[id.slice(dot + 1)] = v;
  }

  /** How hard a velocity hits. A soft note keeps some of the force, like a machine without accent. */
  force(vel) { return 0.35 + 0.65 * vel; }
  noteOn(pitch, vel, pan, rel, slide, semis) {
    const row = this.byNote.get(pitch);
    if (!row) return;
    if (this.activeCount() === 0) this.snap();
    this.strike(row, this.force(Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8), Math.max(-1, Math.min(1, pan || 0)), Number.isFinite(semis) ? semis : 0);
  }
  strike(row, hit, pan, semis) { row.voice.row = row; row.voice.start(hit, pan, semis); }
  noteOff() {}
  allOff() { for (const r of this.rows) r.voice.on = false; }
  activeCount() { let n = 0; for (const r of this.rows) if (r.voice.on && r.voice.row === r) n++; return n; }

  render(outL, outR, n, at) {
    const rows = this.rows, g = this.glide;
    for (let i = 0; i < n; i++) {
      if (this.tick === 0) {
        for (let j = 0; j < rows.length; j++) { const r = rows[j]; for (let k = 0; k < r.names.length; k++) { const q = r.names[k]; r.now[q] += (r.set[q] - r.now[q]) * g; } }
        this.volume += (this.params.volume - this.volume) * g;
      }
      this.tick = (this.tick + 1) & 15;
      let L = 0, R = 0;
      for (let j = 0; j < rows.length; j++) {
        const r = rows[j], o = r.voice;
        if (!o.on || o.row !== r) continue;
        const v = o.next(r.now) * r.now.level * r.now.level;
        L += v * o.l; R += v * o.r;
      }
      outL[at + i] += L * this.volume * this.gain;
      outR[at + i] += R * this.volume * this.gain;
    }
    return this.activeCount();
  }
}
