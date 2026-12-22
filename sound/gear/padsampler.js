// The pad sampler: sixteen short recordings, each with its own pitch, cut, direction, grain, tone and group. All numbers [E].
import { GearBase, STEP } from '../dsp/gearBase.js';
import { Drive } from '../dsp/desk.js';
import { OnePole, Svf, fall } from '../dsp/parts.js';
import { NEW_GEAR, SCALES } from './newGear.js';
import { PADS, Recording, SET_IDS, recordings } from './padRecordings.js';
export const KNOBS = NEW_GEAR.padsampler.knobs, PRESETS = NEW_GEAR.padsampler.sounds;

/** Sixteen short names for the pads. `set` = the number of the SET switch. */
export const padNames = (set) => PADS[SET_IDS[set]].pads.map((p) => p[0]);
/** Heights 0..1 to draw a pad's recording with. Works one out if need be (some thousandths of a second), so ask for the pad that is shown. `own`: a recording of the player's. */
export function padPicture(set, pad, width = 64, own = null, sr = 24000) {
  let x = own, n; if (x) n = x.length; else { const r = new Recording(sr, SET_IDS[set], pad); n = r.need(r.n); x = r.L; }
  const out = new Array(width).fill(0); for (let i = 0; i < n; i++) { const k = Math.min(width - 1, Math.floor(i / n * width)), v = Math.abs(x[i]); if (v > out[k]) out[k] = v; } const top = Math.max(0.05, ...out); return out.map((v) => v / top);
}

/** Fewer moments a second and coarser steps, from none to a lot; dulled before and after so it stays soft on the ears. */
class Grit {
  constructor(sr) { this.sr = sr; this.a = new OnePole(sr, 9000); this.b = new OnePole(sr, 9000); this.x = 1; this.h = 0; this.set(0); }
  set(c) { this.on = c > 0.01; this.mix = Math.min(1, c * 8); this.step = Math.min(1, 40000 * Math.pow(2, -3 * c) / this.sr); this.q = Math.pow(2, 11 - 6.5 * c); const f = 16000 * Math.pow(2, -2.1 * c); this.a.set(f); this.b.set(f); }
  next(v) { const p = this.a.low(v); this.x += this.step; if (this.x >= 1) { this.x -= 1; this.h = Math.round(p * this.q) / this.q; } const w = this.b.low(this.h); return v + (w - v) * this.mix; }
  clear() { this.a.clear(); this.b.clear(); this.h = 0; }
}
/** A smooth curve through four neighbours. */
const read = (x, p) => { const i = p | 0, t = p - i, a = i > 0 ? x[i - 1] : 0, b = x[i], c = x[i + 1] || 0, e = x[i + 2] || 0; return b + t * (0.5 * (c - a) + t * (a - 2.5 * b + 2 * c - 0.5 * e + t * (1.5 * (b - c) + 0.5 * (e - a)))); };

class Head {
  constructor(sr) { this.sr = sr; this.gl = new Grit(sr); this.gr = new Grit(sr); this.fl = new Svf(sr, 9000, 0.7); this.fr = new Svf(sr, 9000, 0.7); this.on = false; this.pad = -1; this.key = -1; this.age = 0; }
  start(rec, L, R, n, o) {
    this.rec = rec; this.L = L; this.R = R; const a = Math.min(o.start, o.end), b = Math.max(o.start, o.end), least = 0.012 * this.sr; this.a = a * n; this.b = Math.max(this.a + least, b * n); if (this.b > n) { this.b = n; this.a = Math.max(0, Math.min(this.a, n - least)); }
    this.back = o.back; this.rate = o.rate; this.p = o.back ? this.b - 2 : this.a; this.q = -1; this.hold = o.hold; this.l = o.l; this.r = o.r; this.env = o.back || this.a > 0 ? 0 : 1; this.up = 1 / (0.0015 * this.sr); this.fade = 1; this.down = 0; this.on = true; this.cross = Math.min(0.02 * this.sr * this.rate, (this.b - this.a) / 3); this.edge = Math.min(0.004 * this.sr * this.rate, (this.b - this.a) / 3);
    this.gl.clear(); this.gr.clear(); this.fl.clear(); this.fr.clear(); this.gl.set(o.crunch); this.gr.set(o.crunch); this.way = o.tone > 0.02 ? 1 : o.tone < -0.02 || o.dull > 0.02 ? -1 : 0;
    if (this.way) { const f = this.way > 0 ? 40 * Math.pow(2, 5.6 * o.tone) : 17000 * Math.pow(2, 5.4 * Math.min(0, o.tone) - 2.2 * o.dull); this.fl.set(f, 0.7); this.fr.set(f, 0.7); }
  }
  stop(sec) { const d = 1 / (sec * this.sr); if (d > this.down) this.down = d; }
  run(L, R, n) {
    const { rate, L: x, R: y, back, a, b, cross, edge, way } = this, far = this.rec ? (back ? b : Math.min(b, this.p + rate * n + 4)) : 0;
    if (this.rec && this.rec.need(Math.ceil(far), 512) < Math.min(this.rec.n, Math.floor(far))) return; // still being made: a moment's patience, only the first time
    for (let i = 0; i < n; i++) {
      let p = this.p, u = read(x, p), v = y === x ? u : read(y, p); const left = back ? p - a : b - p;
      if (this.hold === 2) { // round and round: the end melts into the start
        if (left <= cross) { const t = 1 - left / cross, q = back ? b - (cross - left) : a + (cross - left), g = Math.cos(t * Math.PI / 2), h = Math.sin(t * Math.PI / 2); u = u * g + read(x, q) * h; v = y === x ? u : v * g + read(y, q) * h; if (left <= rate) p = back ? b - cross : a + cross; }
      } else if (left < edge) { const g = Math.max(0, left / edge); u *= g; v *= g; }
      this.p = back ? p - rate : p + rate; if (this.env < 1) this.env = Math.min(1, this.env + this.up); let g = this.env; if (this.down > 0) { this.fade -= this.down; if (this.fade <= 0) { this.on = false; return; } g *= this.fade * this.fade; }
      if (this.gl.on) { u = this.gl.next(u); v = this.gr.next(v); } if (way) { this.fl.run(u); this.fr.run(v); u = way > 0 ? this.fl.high : this.fl.low; v = way > 0 ? this.fr.high : this.fr.low; }
      L[i] += u * g * this.l; R[i] += v * g * this.r; if (this.hold !== 2 && left <= rate) { this.on = false; return; }
    }
  }
}

export class PadSampler extends GearBase {
  constructor(id, sr) {
    super(id, sr, 'padsampler'); this.heads = Array.from({ length: 24 }, () => new Head(sr)); this.count = 0; this.set = -1; this.list = null; this.next = 0; this.g = [new Grit(sr), new Grit(sr)]; this.drive = [new Drive(sr), new Drive(sr)]; this.dc = [new OnePole(sr, 20), new OnePole(sr, 20)]; this.tail = 0;
    this.ids = Array.from({ length: 16 }, (_, i) => Object.fromEntries(['pitch', 'start', 'end', 'reverse', 'hold', 'crunch', 'tone', 'choke', 'pan', 'level', 'own'].map((k) => [k, `pad${i + 1}.${k}`]))); this.how = {}; this.snap(); this.settle();
  }
  /** Own recordings stay when everything is hushed; they go with load(null), when the box is put away. */
  rest() { if (!this.live['pad1.own'] && this.live['pad1.own'] !== null) super.rest(); }
  load(track, snap) { if (track === null) for (const k in this.live) this.live[k] = null; super.load(track, snap); }
  hands(id, v) { if (v === null) return; const n = Math.min(v && v.length || 0, Math.round(10 * this.sr)); if (n < 64) { this.live[id] = null; return; } const x = new Float32Array(n + 4); for (let i = 0; i < n; i++) x[i] = Number.isFinite(v[i]) ? Math.max(-2, Math.min(2, v[i])) : 0; this.live[id] = x; }
  noteOn(pitch, vel, pan, rel, slide, semis) {
    if (!Number.isFinite(pitch)) return; const n = this.params, key = Math.round(pitch); let pad = key - 36, up = semis || 0;
    if (key >= 60 && key <= 96) { pad = n.from; up += pitch - 72; } else if (pad < 0 || pad > 15) return; else if (n.spread) { const s = SCALES[n.scale], i = pad - 4; up += Math.floor(i / s.length) * 12 + s[((i % s.length) + s.length) % s.length]; pad = n.from; }
    const k = this.ids[pad], own = this.live[k.own], choke = n[k.choke], v0 = Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8, solo = key < 60 && !n.spread; this.wake(); let v = null, old = this.heads[0];
    for (const h of this.heads) { if (!h.on) { v = v || h; continue; } if (solo && h.pad === pad) h.stop(0.012); else if (choke > 0 && h.choke === choke && h.pad !== pad) h.stop(0.006); else if (!own && pad === 2 && h.pad === 3 && !h.own) h.stop(0.008); if (h.age < old.age) old = h; } v = v || old;
    const rec = own ? null : this.list[pad], p = Math.max(-1, Math.min(1, n[k.pan] + (pan || 0))), force = Math.pow(1 - n.touch * (1 - v0), 1.7) * n[k.level] * n[k.level] * 1.5625, o = this.how;
    if (rec && !rec.L) rec.need(1); o.start = n[k.start]; o.end = n[k.end]; o.back = n[k.reverse] === 1; o.rate = Math.min(8, Math.pow(2, (n.pitch + n[k.pitch] + up) / 12)); o.hold = n[k.hold]; o.crunch = n[k.crunch]; o.tone = n[k.tone]; o.dull = n.touch * (1 - v0); o.l = force * Math.min(1, 1 - p); o.r = force * Math.min(1, 1 + p);
    v.pad = pad; v.key = key; v.choke = choke; v.own = !!own; v.age = ++this.count; v.start(rec, rec ? rec.L : own, rec ? rec.R : own, rec ? rec.n : own.length - 4, o);
  }
  noteOff(pitch) { const key = Math.round(pitch); for (const h of this.heads) if (h.on && h.key === key && h.hold > 0) h.stop(0.03); }
  /** Stays awake until all sixteen recordings of the set are made. */
  busy() { if (this.next < 16 || this.tail > 1e-5) return true; for (const h of this.heads) if (h.on) return true; return false; }
  silence() { for (const h of this.heads) h.on = false; for (const f of [...this.g, ...this.drive, ...this.dc]) f.clear(); this.tail = 0; }
  settle() {
    const n = this.now; if (n.set !== this.set) { this.set = n.set; this.list = recordings(this.sr, SET_IDS[n.set]); this.next = 0; }
    if (this.active && this.next < 16) { const r = this.list[this.next]; if (r.need(r.made + 128, 128) >= r.n) this.next++; }
    for (const g of this.g) g.set(n.crunch); for (const d of this.drive) d.set(18 * n.drive * n.drive + 4 * n.drive, 0.15 * n.drive, 1); this.tail *= 0.5;
  }
  turned(id) { if (id === 'set' && !this.active) { this.now.set = this.params.set; this.settle(); } }
  run(L, R, n) {
    for (const h of this.heads) if (h.on) h.run(L, R, n);
    const [a, b] = this.g, [c, d] = this.drive, [e, f] = this.dc; for (let i = 0; i < n; i++) { let u = L[i] * 1.25, v = R[i] * 1.25; if (a.on) { u = a.next(u); v = b.next(v); } L[i] = e.high(c.next(u)); R[i] = f.high(d.next(v)); this.tail = Math.max(this.tail, Math.abs(L[i]), Math.abs(R[i])); }
  }
}
