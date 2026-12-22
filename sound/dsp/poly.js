// What every many-note instrument shares: knobs that glide, a set of voices, stealing the right one
// without a click, and the outside (noteOn, render and so on) that is the same for all gear.
import { fall } from './parts.js';
import { defaultsOf } from './mono.js';

export const EVERY = 16;

/** One choice, one knob: short ways to write the lists of KNOBS. */
export const pick = (id, label, steps, def, more) => ({ id, label, min: 0, max: steps.length - 1, default: def, steps, ...more });
export const knob = (id, label, def, min = 0, max = 1, more) => ({ id, label, min, max, default: def, ...more });
export const OFF_ON = Object.freeze(['OFF', 'ON']);

/**
 * One sounding note. A real one fills in:
 *   begin(pitch, vel)  a key went down (a voice taken over while it sounds gets this too)
 *   end()              the key went up
 *   control(now)       called every 16 samples and once at the start
 *   run(buf, n)        ADD n samples into buf; set this.on = false when there is nothing left
 *   clear()            forget everything at once
 */
export class Voice {
  constructor() { this.on = false; this.held = false; this.key = -1; this.age = 0; this.l = 1; this.r = 1; this.fade = 0; this.rel = 1; }
}

export class PolySynth {
  /**
   * @param {{limit: number, spare?: number, over?: number, mono?: boolean, shared?: object, make: (i: number) => Voice}} how
   *   limit = notes at once; spare = extra voices that let a stolen note fade out (0 = the stolen
   *   voice itself moves on to the new note, like an analog synth); over = 2 for double speed inside;
   *   mono = all voices share one path, the place left to right belongs to the whole instrument;
   *   shared = settings all voices read; its `at` tells them where in the 16 (or 32) samples they are
   */
  constructor(id, sampleRate, knobs, how) {
    this.id = id; this.sr = sampleRate; this.knobs = knobs;
    this.params = defaultsOf(knobs);
    this.now = { ...this.params };
    this.gliding = knobs.filter((k) => !k.steps).map((k) => k.id);
    this.stepped = knobs.filter((k) => k.steps).map((k) => k.id);
    this.byId = new Map(knobs.map((k) => [k.id, k]));
    this.limit = how.limit; this.reuse = !how.spare; this.over = how.over || 1; this.mono = !!how.mono; this.s = how.shared || {};
    this.voices = Array.from({ length: how.limit + (how.spare || 0) }, (_, i) => how.make(i));
    this.fadeStep = 1 / (0.004 * sampleRate * this.over); // [E] a stolen note is gone in 4 ms
    this.g = Math.min(1, EVERY * (1 - fall(0.008, sampleRate)));
    this.buf = new Float64Array(EVERY * this.over); this.mixL = new Float64Array(EVERY * this.over); this.mixR = new Float64Array(EVERY * this.over); this.mid = new Float64Array(EVERY * this.over);
    this.outL = new Float64Array(EVERY); this.outR = new Float64Array(EVERY);
    this.tick = 0; this.count = 0; this.problems = 0; this.loud = 0; this.loudStep = 0; this.active = false; this.l = 1; this.r = 1;
  }

  // What a real instrument may fill in.
  /** Turn the gliding knob values this.now into settings all voices share. */
  settle() {}
  /** Take this.mixL (and mixR), leave n finished samples in this.outL and this.outR. */
  finish(n) { this.outL.set(this.mixL); this.outR.set(this.mono ? this.mixL : this.mixR); }
  /** True while something still rings after the last voice (a delay line). */
  tail() { return false; }
  clear() {}

  snap() { Object.assign(this.now, this.params); this.loud = this.now.volume * this.now.volume; this.loudStep = 0; this.settle(); }

  load(track, snap) {
    if (track && track.params) for (const k of Object.keys(track.params)) this.setParam(k, track.params[k]);
    if (snap) this.snap();
  }

  setParam(id, value) {
    const k = this.byId.get(id);
    if (!k || !Number.isFinite(value)) return;
    const v = Math.max(k.min, Math.min(k.max, value));
    this.params[id] = k.steps ? Math.round(v) : v;
    this.turned = 400; // over a tenth of a second: the glide is long over by then
  }

  /** Knobs turned in the silence are already there when the first note starts. */
  wake() { if (!this.active) { this.snap(); this.active = true; } }

  noteOn(pitch, vel, pan, rel, slide, semis) {
    if (!Number.isFinite(pitch)) return;
    const s = Number.isFinite(semis) ? semis : 0, v = Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8;
    const p = Math.max(-1, Math.min(1, pan || 0));
    this.wake();
    const o = this.choose(pitch);
    o.on = true; o.held = true; o.key = pitch; o.age = ++this.count; o.fade = 0; o.rel = rel > 0 ? Math.min(100, rel) : 1;
    o.l = p > 0 ? 1 - p : 1; o.r = p < 0 ? 1 + p : 1;
    if (this.mono) { this.l = o.l; this.r = o.r; }
    o.begin(pitch + s, v);
    o.control(this.now);
  }

  /** The voice for a new note. Same key again, then a free one, then the oldest let go, then the oldest. */
  choose(pitch) {
    const vs = this.voices;
    let same = null, idle = null, old = null, n = 0;
    for (let i = 0; i < vs.length; i++) {
      const o = vs[i];
      if (!o.on) { if (!idle || o.age < idle.age) idle = o; continue; }
      if (o.fade > 0) continue;
      n++;
      if (o.key === pitch && (!same || o.held)) same = o;
      if (!old || (old.held && !o.held) || (old.held === o.held && o.age < old.age)) old = o;
    }
    const steal = same && (same.held || this.reuse) ? same : n >= this.limit ? old : null;
    if (!steal) if (idle) return idle;
    if (this.reuse) return steal || old;
    if (steal) { steal.fade = 1; steal.held = false; }
    if (idle) { return idle; }
    // Everything is still fading: take the one that is furthest down.
    let low = vs[0];
    for (const o of vs) if (o !== steal && o.fade > 0 && (low.fade === 0 || low === steal || o.fade < low.fade)) low = o;
    low.clear();
    return low;
  }

  noteOff(pitch) {
    const vs = this.voices;
    for (let i = 0; i < vs.length; i++) if (vs[i].on && vs[i].held && vs[i].key === pitch) { vs[i].held = false; vs[i].end(); }
  }

  allOff() { for (const o of this.voices) this.kill(o); this.clear(); this.active = false; }
  kill(o) { o.on = false; o.held = false; o.fade = 0; o.clear(); }

  sounding() { let n = 0; for (let i = 0; i < this.voices.length; i++) if (this.voices[i].on) n++; return n; }
  activeCount() { return this.active ? Math.max(1, this.sounding()) : 0; }

  /** Adds `n` samples to both channels from place `at`. @returns {number} notes still sounding */
  render(outL, outR, n, at) {
    if (!this.active) return 0;
    const vs = this.voices, buf = this.buf, mid = this.mid, mL = this.mixL, mR = this.mixR, over = this.over;
    for (let i = 0; i < n;) {
      if (this.tick === 0) {
        if (this.sounding() === 0 && !this.tail()) { this.active = false; this.clear(); break; }
        const now = this.now, set = this.params, a = this.gliding, b = this.stepped;
        if (this.turned > 0) { // knobs are only looked at while one of them is on its way
          const g = --this.turned === 0 ? 1 : this.g;
          for (let j = 0; j < a.length; j++) { const k = a[j]; now[k] += (set[k] - now[k]) * g; }
          for (let j = 0; j < b.length; j++) { const k = b[j]; now[k] = set[k]; }
        }
        this.loudStep = (now.volume * now.volume - this.loud) / EVERY;
        this.settle();
        for (let j = 0; j < vs.length; j++) if (vs[j].on) vs[j].control(now);
      }
      const m = Math.min(n - i, EVERY - this.tick), w = m * over;
      this.s.at = this.tick * over;
      for (let k = 0; k < w; k++) { mL[k] = 0; mR[k] = 0; mid[k] = 0; }
      for (let j = 0; j < vs.length; j++) {
        const o = vs[j];
        if (!o.on) continue;
        if (o.fade === 0 && (this.mono || (o.l === 1 && o.r === 1))) { o.run(mid, w); continue; }
        for (let k = 0; k < w; k++) buf[k] = 0;
        o.run(buf, w);
        if (o.fade > 0) {
          let f = o.fade;
          for (let k = 0; k < w; k++) { f -= this.fadeStep; if (f < 0) f = 0; buf[k] *= f; }
          if (f === 0) this.kill(o); else o.fade = f;
        }
        const l = this.mono ? 1 : o.l, r = o.r;
        for (let k = 0; k < w; k++) { mL[k] += buf[k] * l; mR[k] += buf[k] * r; }
      }
      for (let k = 0; k < w; k++) { mL[k] += mid[k]; mR[k] += mid[k]; }
      this.finish(m);
      const l = this.l, r = this.r;
      for (let k = 0; k < m; k++) {
        this.loud += this.loudStep;
        let a = this.outL[k] * this.loud, b = this.outR[k] * this.loud;
        if (!(a > -8 && a < 8 && b > -8 && b < 8)) { a = 0; b = 0; this.problems++; for (const o of vs) this.kill(o); this.clear(); }
        outL[at + i + k] += a * l; outR[at + i + k] += b * r;
      }
      this.tick = (this.tick + m) & (EVERY - 1);
      i += m;
    }
    return this.activeCount();
  }
}
