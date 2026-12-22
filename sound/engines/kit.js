// What both drum machines share: the knobs of each drum handed to its own copy of a drum model.
import { EngineGear } from './engine.js';

/** Which model stands in a slot (see src/drums.cpp). */
export const MODEL = Object.freeze({ boom: 0, thud: 1, crack: 2, snap: 3, hat: 4, ring: 5, clap: 6, bell: 7, stick: 8, shake: 9 });

export class Kit extends EngineGear {
  /**
   * @param {readonly {id: string, note: number, knobs: string[]}[]} drums
   * @param {Record<string, {model: number, level: number, make: (k: object, put: Function) => void, shuts?: string, pan?: number}>} how
   *   make turns the knobs of one drum (all 0..1) into the up to eight settings of its model
   */
  constructor(id, sampleRate, knobs, drums, how, gain) {
    super(id, sampleRate, knobs, 'drums', 128, gain);
    this.rows = drums.map((d, slot) => {
      const h = how[d.id];
      this.x.kind(slot, h.model);
      return { slot, h, k: {}, ids: ['level', ...d.knobs].map((k) => [k, d.id + '.' + k]), shuts: h.shuts ? drums.findIndex((o) => o.id === h.shuts) : -1 };
    });
    this.slot = 0;
    this.put = (a, b, c, d = 0, e = 0, f = 0, g = 0, h = 0) => { const x = this.x, s = this.slot; x.set(s, 0, a); x.set(s, 1, b); x.set(s, 2, c); x.set(s, 3, d); x.set(s, 4, e); x.set(s, 5, f); x.set(s, 6, g); x.set(s, 7, h); };
    this.byNote = new Map(drums.map((d, i) => [d.note, this.rows[i]]));
    this.snap();
  }
  push(now) {
    for (let j = 0; j < this.rows.length; j++) {
      const r = this.rows[j];
      for (let i = 0; i < r.ids.length; i++) r.k[r.ids[i][0]] = now[r.ids[i][1]];
      this.slot = r.slot; r.h.make(r.k, this.put);
      this.x.set(r.slot, 8, r.k.level * r.k.level * r.h.level);
    }
  }
  begin(pitch, vel, pan, rel, slide, semis) {
    const r = this.byNote.get(pitch);
    if (!r) return;
    if (r.shuts >= 0) this.x.choke(r.shuts);
    this.x.on(r.slot, vel, pan || r.h.pan || 0, semis);
  }
  end() {}
  hush() { this.x.quiet(); }
  sounding() { return this.x.active(); }
}
