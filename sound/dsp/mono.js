// What every one-note synth shares: knobs that glide, held keys, pitch glide, envelopes, and the
// outside (noteOn, render and so on) that is the same for all gear.
import { Noise, fall } from './parts.js';

/** Attack, decay, sustain, release. A new note climbs on from where the level is, like a real capacitor. */
export class Envelope {
  constructor(sr) { this.sr = sr; this.v = 0; this.stage = 0; this.sustain = 1; this.ca = 1; this.cd = 1; this.cr = 1; }
  /** Seconds: attack until the top; decay and release until 95 % of the way is done. */
  set(attack, decay, sustain, release) {
    this.ca = 1 - Math.exp(-1.4663 / (attack * this.sr)); // aims at 1.3, passes 1 after `attack`
    this.cd = 1 - Math.exp(-3 / (decay * this.sr));
    this.cr = Math.exp(-3 / (release * this.sr));
    this.sustain = sustain;
  }
  start() { this.stage = 1; }
  stop() { this.stage = 0; }
  next() {
    if (this.stage === 1) {
      this.v += (1.3 - this.v) * this.ca;
      if (this.v >= 1) { this.v = 1; this.stage = 2; }
    } else if (this.stage === 2) this.v += (this.sustain - this.v) * this.cd;
    else this.v *= this.cr;
    return this.v;
  }
}

/** Held keys. pick() gives the place of the one that should sound: 0 lowest, 1 highest, 2 newest. */
export class HeldKeys {
  constructor() { this.n = 0; this.pitch = new Float64Array(32); this.semis = new Float64Array(32); this.vel = new Float64Array(32); }
  add(pitch, semis, vel) {
    this.drop(pitch);
    if (this.n === 32) this.drop(this.pitch[0]);
    this.pitch[this.n] = pitch; this.semis[this.n] = semis; this.vel[this.n++] = vel;
  }
  /** @returns {boolean} true if that key was held */
  drop(pitch) {
    for (let i = 0; i < this.n; i++) {
      if (this.pitch[i] !== pitch) continue;
      this.pitch.copyWithin(i, i + 1, this.n); this.semis.copyWithin(i, i + 1, this.n); this.vel.copyWithin(i, i + 1, this.n);
      this.n--;
      return true;
    }
    return false;
  }
  pick(order) {
    let b = this.n - 1;
    if (order !== 2) for (let i = 0; i < this.n; i++) if (order === 0 ? this.pitch[i] < this.pitch[b] : this.pitch[i] > this.pitch[b]) b = i;
    return b;
  }
}

/** Slow, small wandering of an old oscillator, about -1..1. */
export class Drift {
  constructor(seed) { this.noise = new Noise(seed); this.a = 0; this.v = this.noise.next() * 0.5; }
  /** Call 3000 times a second or so. */
  next() { this.a += 0.0012 * (this.noise.next() * 14 - this.a); this.v += 0.0012 * (this.a - this.v); return this.v; }
}

/** A knob that spreads its range evenly to the ear: a at 0, b at 1. */
export const spread = (a, b, k) => a * Math.pow(b / a, k);
/** Pitch number to Hz (69 = 440). */
export const hz = (pitch) => 440 * Math.pow(2, (pitch - 69) / 12);

export const defaultsOf = (knobs) => Object.fromEntries(knobs.map((k) => [k.id, k.default]));
/** Fills up every starting sound with the defaults, so loading one never keeps leftovers of another. */
export const presetsOf = (knobs, list) => Object.freeze(list.map((p) => ({ name: p.name, params: { ...defaultsOf(knobs), ...p.params } })));

const EVERY = 16;

/**
 * A one-note synth. A real one fills in:
 *   settle()            called every 16 samples: turn this.now (gliding knob values) into settings
 *   begin(vel, legato)  a note starts; legato = another was still held
 *   end()               the last key was let go
 *   sample()            the next sample
 *   busy()              still sounding?
 * and sets this.from (pitch now) and this.goal (pitch wanted) through the shared key handling.
 */
export class MonoSynth {
  constructor(id, sampleRate, knobs, order) {
    this.id = id; this.sr = sampleRate; this.knobs = knobs; this.order = order;
    this.params = defaultsOf(knobs);
    this.now = { ...this.params };
    this.gliding = knobs.filter((k) => !k.steps).map((k) => k.id);
    this.stepped = knobs.filter((k) => k.steps).map((k) => k.id);
    this.byId = new Map(knobs.map((k) => [k.id, k]));
    this.keys = new HeldKeys();
    this.goal = 60; this.rel = 1; this.l = 1; this.r = 1; this.active = false; this.tick = 0; this.problems = 0;
    this.g = Math.min(1, EVERY * (1 - fall(0.008, sampleRate)));
    this.loud = 0; this.loudStep = 0;
  }

  /** Jump all gliding knobs to where they are set. */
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
  }

  /** `slide` above 0 = glide here without a new envelope, if a note still sounds. */
  noteOn(pitch, vel, pan, rel, slide, semis) {
    if (!Number.isFinite(pitch)) return;
    const s = Number.isFinite(semis) ? semis : 0, v = Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8;
    const held = this.keys.n > 0;
    const was = held ? this.keys.pitch[this.keys.pick(this.order)] : -1;
    this.keys.add(pitch, s, v);
    const i = this.keys.pick(this.order);
    if (held && this.keys.pitch[i] === was && was !== pitch) return; // another key has the say
    const p = Math.max(-1, Math.min(1, pan || 0));
    this.l = p > 0 ? 1 - p : 1; this.r = p < 0 ? 1 + p : 1;
    this.rel = rel > 0 ? Math.min(100, rel) : 1;
    this.goal = this.keys.pitch[i] + this.keys.semis[i];
    const sounding = this.active;
    if (!sounding) this.snap(); // knobs turned in the silence are already there
    this.active = true;
    this.begin(v, sounding && (slide > 0 || (held && was !== pitch)));
  }

  noteOff(pitch) {
    if (!this.keys.drop(pitch)) return;
    if (this.keys.n === 0) { this.end(); return; }
    const i = this.keys.pick(this.order), goal = this.keys.pitch[i] + this.keys.semis[i];
    if (goal !== this.goal) { this.goal = goal; this.back(); }
  }

  /** A key was let go and an older one takes over. */
  back() {}

  allOff() { this.keys.n = 0; this.active = false; this.silence(); }

  activeCount() { return this.active ? 1 : 0; }

  /** Adds `n` samples to both channels from place `at`. @returns {number} notes still sounding */
  render(outL, outR, n, at) {
    if (!this.active) return 0;
    for (let i = 0; i < n; i++) {
      if (this.tick === 0) {
        const now = this.now, set = this.params;
        for (let j = 0; j < this.gliding.length; j++) { const k = this.gliding[j]; now[k] += (set[k] - now[k]) * this.g; }
        for (let j = 0; j < this.stepped.length; j++) { const k = this.stepped[j]; now[k] = set[k]; }
        this.loudStep = (now.volume * now.volume - this.loud) / EVERY;
        this.settle();
        if (!this.busy()) { this.active = false; this.silence(); break; }
      }
      this.tick = (this.tick + 1) & (EVERY - 1);
      this.loud += this.loudStep;
      let v = this.sample() * this.loud;
      if (!(v > -8 && v < 8)) { v = 0; this.problems++; this.silence(); }
      outL[at + i] += v * this.l;
      outR[at + i] += v * this.r;
    }
    return this.active ? 1 : 0;
  }
}
