// Many notes at once for the new gear: which voice gets a note, how a stolen one leaves without a click. On top of gearBase.js.
// A voice fills in:  begin(pitch, vel, from)  from = the pitch of the note before, for glides    end()
//   control(now, gear)  every 32 samples and once when it starts    run(L, R, n)  ADD n samples; sets on = false when it is done    clear()
import { GearBase, STEP } from './gearBase.js';

export class Tone { constructor() { this.on = false; this.held = false; this.key = -1; this.age = 0; this.fade = 0; } begin() {} end() {} control() {} run() {} clear() {} }

/** Loudness over time: up in a curve like a filling bucket, then falls towards what stays, then away. Same shape as the chord synth's. */
export class Shape {
  constructor(sr) { this.dt = 1 / sr; this.v = 0; this.stage = 0; }
  /** Seconds: attack to the top, decay and release until 97 % of the way. */
  set(attack, decay, sustain, release) { this.ca = 1 - Math.exp(-this.dt / Math.max(0.0008, attack)); this.cd = 1 - Math.exp(-3.5 * this.dt / Math.max(0.002, decay)); this.cr = Math.exp(-3.5 * this.dt / Math.max(0.004, release)); this.sustain = sustain; }
  next() { if (this.stage === 1) { this.v += (1.582 - this.v) * this.ca; if (this.v >= 1) { this.v = 1; this.stage = 2; } } else if (this.stage === 2) this.v += (this.sustain - this.v) * this.cd; else this.v *= this.cr; return this.v; }
}

export class PolyGear extends GearBase {
  constructor(id, sr, kind, { limit, spare = 3, make }) { super(id, sr, kind); this.limit = limit; this.voices = Array.from({ length: limit + spare }, (_, i) => make(i)); this.count = 0; this.before = null; this.tl = new Float64Array(STEP); this.tr = new Float64Array(STEP); this.fadeStep = 1 / (0.005 * sr); this.tail = 0; }
  /** What happens to all voices together afterwards, in place. */
  post() {} shared() {} clearAll() {}
  choose(key) {
    let idle = null, old = null, n = 0, low = null; for (const o of this.voices) { if (!o.on) { if (!idle || o.age < idle.age) idle = o; continue; } if (o.fade > 0) { if (!low || o.fade < low.fade) low = o; continue; } if (o.key === key) { o.fade = 1; o.held = false; continue; } n++; if (!old || (old.held && !o.held) || (old.held === o.held && o.age < old.age)) old = o; }
    if (n >= this.limit && old) { old.fade = 1; old.held = false; } const v = idle || low || old || this.voices[0]; if (v.on) v.clear(); return v;
  }
  noteOn(pitch, vel, pan, rel, slide, semis) {
    if (!Number.isFinite(pitch)) return; const p = pitch + (semis || 0), key = Math.round(pitch); this.wake(); const v = this.choose(key);
    v.on = true; v.held = true; v.key = key; v.age = ++this.count; v.fade = 0; v.begin(p, Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8, this.before === null ? p : this.before, slide || 0); this.before = p; v.control(this.now, this);
  }
  noteOff(pitch) { const key = Math.round(pitch); for (const v of this.voices) if (v.on && v.held && v.key === key) { v.held = false; v.end(); } }
  busy() { if (this.tail > 1.5e-5) return true; for (const v of this.voices) if (v.on) return true; return false; }
  silence() { for (const v of this.voices) { v.on = false; v.held = false; v.fade = 0; v.clear(); } this.tail = 0; this.before = null; this.clearAll(); }
  settle() { this.tail *= 0.5; this.shared(this.now); if (this.voices) for (const v of this.voices) if (v.on) v.control(this.now, this); }
  run(L, R, n) {
    const { tl, tr } = this;
    for (const v of this.voices) {
      if (!v.on) continue; if (v.fade === 0) { v.run(L, R, n); continue; } for (let i = 0; i < n; i++) { tl[i] = 0; tr[i] = 0; } v.run(tl, tr, n); let f = v.fade; for (let i = 0; i < n; i++) { f -= this.fadeStep; if (f <= 0) { f = 0; break; } L[i] += tl[i] * f; R[i] += tr[i] * f; } if (f === 0) { v.on = false; v.fade = 0; v.clear(); } else v.fade = f;
    }
    this.post(L, R, n); let t = this.tail; for (let i = 0; i < n; i++) { const a = Math.abs(L[i]), b = Math.abs(R[i]); if (a > t) t = a; if (b > t) t = b; } this.tail = t;
  }
}
