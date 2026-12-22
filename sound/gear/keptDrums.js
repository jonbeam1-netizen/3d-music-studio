// A drum machine that plays drums Jon already kept in Wavehouse (gear/keptRecipes.js). Same outside as all
// gear, same buses as boomyDrums2.js: 0 kick and booms, 1 snare, clap and the like, 2 metal.
import { LayeredVoice, compileRecipe, makeScratch, renderHit, startHit } from '../dsp/drumLayers.js';
import { KEPT } from './keptRecipes.js';
import { KEPT2 } from './keptRecipes2.js';

/** As in Wavehouse (data/tuning.json engine.drums.layered). */
const NUMBERS = { maxLayers: 8, velDb: 18, metalRatios: [1, 1.383, 1.719, 2.137, 2.582, 3.211] };
const VOICES = 14, CLOSED = 42, OPEN = 46;

export class KeptDrums {
  /** @param {string} id @param {number} sr @param {string} kit @param {(recipe: any) => any} [change] for more knobs (sound/live/kitBox.js) */
  constructor(id, sr, kit = 'boom', change = (r) => r) {
    this.id = id; this.sr = sr; this.volume = 1; this.problems = 0; this.hits = 0;
    this.rows = (KEPT[kit] || KEPT2[kit] || KEPT.boom).map((r) => ({ ...r, plan: compileRecipe(change(r.recipe), NUMBERS), level: 1 }));
    this.byNote = new Map(this.rows.map((r) => [r.note, r])); this.byId = new Map(this.rows.map((r) => [r.id, r]));
    this.voices = Array.from({ length: VOICES }, () => { const v = new LayeredVoice(NUMBERS.maxLayers); v.bus = 0; v.note = -1; v.order = 0; return v; });
    this.scratch = makeScratch(1024, NUMBERS.maxLayers);
    this.setup = { sr, vel: 1, tone: 0.5, snap: 0.5, color: 0.5, pitchMul: 1, dm: 1, sweepSt: 0, sweepTime: 1, sweepMs: 40, seed: 1, push: 0, after: 1, driveMax: 8 };
  }
  load(track) { if (track && track.params) for (const k of Object.keys(track.params)) this.setParam(k, track.params[k]); }
  /** 'volume', or '<drum>.level' */
  setParam(id, value) { if (!Number.isFinite(value)) return; if (id === 'volume') this.volume = value; else { const r = this.byId.get(id.split('.')[0]); if (r) r.level = value; } }
  noteOn(pitch, vel, pan, rel, slide, semis) {
    const r = this.byNote.get(pitch); if (!r) return;
    let v = null;
    for (const o of this.voices) {
      if (o.active && ((pitch === CLOSED && o.note === OPEN) || (r.bus === 0 && o.note === pitch)) && o.chokeStep === 0) { o.choke = 1; o.chokeStep = 1 / (0.006 * this.sr); }
      if (!o.active) v = v || o;
    }
    if (!v) { v = this.voices[0]; for (const o of this.voices) if (o.order < v.order) v = o; }
    const s = this.setup; s.vel = 0.4 + 0.6 * Math.max(0, Math.min(1, vel)); // soft hits stay hearable in a full beat [E]
    s.pitchMul = Math.pow(2, (semis || 0) / 12); s.seed = (Math.imul(++this.hits, 7919) + r.note * 104729) | 0;
    const g = startHit(v, r.plan, s) * r.level * this.volume, p = Math.max(-1, Math.min(1, r.pan + (pan || 0)));
    v.gL = g * (p > 0 ? 1 - p : 1); v.gR = g * (p < 0 ? 1 + p : 1); v.choke = 1; v.chokeStep = 0; v.bus = r.bus; v.note = pitch; v.order = this.hits;
  }
  noteOff() {}
  allOff() { for (const v of this.voices) v.active = false; }
  activeCount() { let n = 0; for (const v of this.voices) if (v.active) n++; return n; }
  renderTo(buses, n, at) { for (const v of this.voices) if (v.active) renderHit(v, buses[v.bus].L, buses[v.bus].R, at, n, this.sr, this.scratch); return this.activeCount(); }
  render(outL, outR, n, at) { for (const v of this.voices) if (v.active) renderHit(v, outL, outR, at, n, this.sr, this.scratch); return this.activeCount(); }
}
