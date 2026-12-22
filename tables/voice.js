// Does the sound engine of a table exist already? Its line in sound/live/looks.js comes together with it. Until then, or if
// it is taken out again, another machine stands in, so that the table is not dumb.
import { looksOf } from '../sound/live/looks.js';

export const hasEngine = (kind) => looksOf(kind) !== looksOf('nothing like this');
/** What a table needs of the sound, with a stand-in: { kind, note(n) -> n the stand-in plays, or null } */
export class Voice {
  constructor(sound, id, params, stand) {
    this.sound = sound; this.id = id; this.stand = hasEngine(id) ? null : stand; if (this.stand) { console.info(`The sound of ${id} is not there yet: ${stand.kind} plays instead`); sound.put(id, stand.kind, stand.params || {}); } else sound.put(id, id, params);
  }
  param(k, v, time) { if (!this.stand) this.sound.param(this.id, k, v, time); }
  noteOn(n, vel, time, slide) { const q = this.stand ? this.stand.note(n) : n; if (q !== null) this.sound.noteOn(this.id, q, vel, time, this.stand ? 0 : slide); }
  noteOff(n, time) { const q = this.stand ? this.stand.note(n) : n; if (q !== null) this.sound.noteOff(this.id, q, time); }
  quiet() { this.sound.unqueue(this.id); }
}
