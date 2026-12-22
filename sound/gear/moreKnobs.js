// Lets a second version of an instrument add knobs to the first one without touching it.
/** @param {any} synth a MonoSynth or PolySynth, already built @param {readonly any[]} more knobs in the usual shape */
export function addKnobs(synth, more) {
  synth.knobs = [...synth.knobs, ...more];
  for (const k of more) { synth.byId.set(k.id, k); synth.params[k.id] = k.default; synth.now[k.id] = k.default; (k.steps ? synth.stepped : synth.gliding).push(k.id); }
}

/**
 * Several copies of one instrument played as one: each a little out of tune and in its own place.
 * @param {(i: number) => any} make @param {{pan: number, semis: number, late?: number}[]} places `late` = velocity left off, 0..1
 */
export class Stacked {
  constructor(id, make, places) { this.id = id; this.places = places; this.all = places.map((_, i) => make(i)); this.problems = 0; }
  load(track, snap) { for (const s of this.all) s.load(track, snap); }
  setParam(id, value) { for (const s of this.all) s.setParam(id, value); }
  noteOn(pitch, vel, pan, rel, slide, semis) { for (let i = 0; i < this.all.length; i++) { const q = this.places[i]; this.all[i].noteOn(pitch, vel * (1 - (q.late || 0)), Math.max(-1, Math.min(1, (pan || 0) + q.pan)), rel, slide, (semis || 0) + q.semis); } }
  noteOff(pitch) { for (let i = 0; i < this.all.length; i++) this.all[i].noteOff(pitch); }
  allOff() { for (const s of this.all) s.allOff(); }
  activeCount() { let n = 0; for (let i = 0; i < this.all.length; i++) n += this.all[i].activeCount(); return n; }
  render(outL, outR, n, at) { for (let i = 0; i < this.all.length; i++) if (this.all[i].activeCount() > 0) this.all[i].render(outL, outR, n, at); return this.activeCount(); }
}
