// The music box: a comb of tuned teeth, a hand crank and a strip of paper with holes. Every tooth is a handful of fading
// tones (how a bar, a glass or a cup rings), in a wooden box. Nothing is allowed to ring long above 2 kHz.
//   [P] a bar held at one end sounds at 1 : 6.27 : 17.5, a free one at 1 : 2.76 : 5.4, tuned wooden bars at 1 : 4 : 9 or so
//   [E] all strengths, lengths, and the cups and the glass
import { GearBase, STEP } from '../dsp/gearBase.js';
import { Drive } from '../dsp/desk.js';
import { hz } from '../dsp/mono.js';
import { Noise, OnePole, Svf, fall } from '../dsp/parts.js';
import { NEW_GEAR } from './newGear.js';
export const KNOBS = NEW_GEAR.musicbox.knobs, PRESETS = NEW_GEAR.musicbox.sounds;

const VOICES = 24, MODES = 5, TWIN = MODES * 2, TAU = 2 * Math.PI;
const luckOf = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
/** r: how high each part is, a: how strong, t: how long (share of the first), ring: seconds the first takes to fall 60 dB at middle C, down: shorter when higher,
 *  rise: ms, soft: how much a soft pluck takes from the upper parts, tick: the little noise of the pluck [Hz, strength, seconds].
 *  These three count for the main comb only. lift and push: louder, and dB into the soft ceiling at the end, for combs whose knock is far above what rings
 *  after it; rest: dB a second that old teeth fade faster from 1.6 s on, so a slow tail does not go on for ever (not with RING all the way up) */
const M = {
  STEEL: { r: [1, 2.003, 3.01, 6.27, 8.9], a: [1, 0.5, 0.26, 0.62, 0.3], t: [1, 0.7, 0.45, 0.2, 0.1], ring: 3.6, down: 0.55, rise: 0.5, soft: 0.5, tick: [1900, 0.6, 0.006], gain: 0.62 },
  WOOD: { r: [1, 3.93, 9.1, 2.02, 6.1], a: [1, 0.6, 0.35, 0.05, 0.2], t: [1, 0.32, 0.12, 0.5, 0.14], ring: 0.75, down: 0.75, rise: 0.7, soft: 0.6, tick: [1000, 1.1, 0.011], gain: 0.95, lift: 1.42, push: 7 },
  GLASS: { r: [1, 2.32, 4.25, 1.004, 6.6], a: [0.8, 0.7, 0.45, 0.55, 0.15], t: [1, 0.55, 0.3, 1.1, 0.12], ring: 4.6, down: 0.6, rise: 2.4, soft: 0.45, tick: [2000, 0.35, 0.005], gain: 0.5 },
  FELT: { r: [1, 2.004, 3.013, 4.03, 5.05], a: [1, 0.7, 0.42, 0.2, 0.1], t: [1, 0.7, 0.5, 0.35, 0.25], ring: 2.2, down: 0.5, rise: 4.5, soft: 0.7, tick: [320, 1.1, 0.022], gain: 0.72 },
  'BRASS CUPS': { r: [1, 1.19, 1.51, 2.0, 2.74], a: [0.7, 0.5, 0.42, 0.6, 0.55], t: [1, 0.6, 0.5, 0.42, 0.28], ring: 5.6, down: 0.6, rise: 1.6, soft: 0.45, tick: [1300, 0.4, 0.008], gain: 0.5, rest: 3.8 },
  STONE: { r: [1, 2.76, 5.4, 1.62, 8.9], a: [1, 0.8, 0.6, 0.3, 0.3], t: [1, 0.5, 0.28, 0.55, 0.12], ring: 0.42, down: 0.5, rise: 0.3, soft: 0.4, tick: [1250, 1.1, 0.009], gain: 1.15, lift: 1.52, push: 8 },
};
const COMBS = Object.values(M);

class Comb {
  constructor(sr, seed) { this.sr = sr; this.x = new Float64Array(TWIN); this.y = new Float64Array(TWIN); this.c = new Float64Array(TWIN); this.s = new Float64Array(TWIN); this.f = new Float64Array(TWIN); this.q = new Float64Array(TWIN); this.r = new Float64Array(TWIN); this.on = false; this.band = new Svf(sr, 1000, 1.2); this.noise = new Noise(seed); this.tick = 0; }
  pluck(kind, note, n, vel, bend, lift = 1) {
    const D = COMBS[kind], { sr } = this, base = hz(note), ring = Math.min(9, D.ring * Math.pow(6, 2 * n.length - 1) * Math.pow(2, -D.down * (note - 60) / 12)), hard = 1 - n.touch * (1 - vel), gentle = D.soft * (0.05 + 0.95 * n.soft) + 0.9 * (1 - hard); this.count = n.twin > 0.01 ? TWIN : MODES;
    for (let i = 0; i < TWIN; i++) {
      const k = i % MODES, two = i >= MODES, f = base * D.r[k] * (two ? Math.pow(2, (0.05 + 0.13 * n.twin) * (1 + 0.3 * luckOf(note, k)) / 12) : 1); let a = D.a[k] * Math.exp(-gentle * Math.log2(D.r[k]) * 0.8), t = ring * D.t[k];
      // Whatever lies above 2 kHz is only a glint: short and weak, more so the higher it is.
      if (f > 1600) { const over = f / 1600; a /= over; t = Math.min(t, 0.55 / (over * over)); } if (f > 9000) a = 0;
      a *= two ? 0.75 * n.twin : 1 - 0.25 * n.twin; this.f[i] = f; this.r[i] = Math.exp(-6.9 / (Math.max(0.02, t) * sr)); const p = luckOf(note, k + 20) * 0.4; this.x[i] = a * Math.sin(p); this.y[i] = a * Math.cos(p);
    }
    this.old = 0; this.rest = (COMBS[n.material].rest || 0) * Math.min(1, 4 * (1 - n.length)); this.gain = D.gain * lift * hard * hard; this.up = 0; this.rise = 1 - fall((D.rise * (0.4 + 2.2 * n.soft) + 0.05) / 1000, sr); this.tick = D.tick[1] * (1 - 0.7 * n.soft) * (0.4 + 0.6 * hard); this.tickFall = fall(D.tick[2], sr); this.band.set(D.tick[0], 1.1); this.band.clear(); this.on = true; this.turn(bend);
  }
  /** All tones follow the crank a little. */
  turn(bend) { const k = TAU * bend / this.sr; for (let i = 0; i < this.count; i++) { const w = Math.min(2.9, this.f[i] * k); this.c[i] = Math.cos(w) * this.r[i]; this.s[i] = Math.sin(w) * this.r[i]; } }
  /** Every 32 samples, T seconds. */
  tire(T) { this.old += T; if (this.rest > 0 && this.old > 1.6) { const k = Math.exp(-0.1151 * this.rest * Math.min(1, (this.old - 1.6) / 1.5) * T); for (let i = 0; i < this.count; i++) { this.x[i] *= k; this.y[i] *= k; } } }
  run(out, n, g0, gs) {
    const { x, y, c, s, count, gain } = this; let { up, tick } = this; let g = g0;
    for (let i = 0; i < n; i++) { let v = 0; for (let k = 0; k < count; k++) { const a = x[k], b = y[k]; x[k] = a * c[k] + b * s[k]; y[k] = b * c[k] - a * s[k]; v += x[k]; } up += (1 - up) * this.rise; g += gs; if (tick > 1e-5) { tick *= this.tickFall; this.band.run(this.noise.next() * tick); v = v * up + this.band.band * 0.8; } else v *= up; out[i] += v * g * gain; }
    this.up = up; this.tick = tick;
  }
  level() { let v = this.tick; for (let k = 0; k < this.count; k++) v += Math.abs(this.x[k]) + Math.abs(this.y[k]); return v * this.gain; }
}

class Tooth { constructor(sr, i) { this.a = new Comb(sr, 100 + i); this.b = new Comb(sr, 700 + i); this.on = false; this.key = -1; this.age = 0; this.wait = 0; this.g = 1; this.goal = 1; this.next = null; } }

/** The wooden box: a few broad humps and two short, dull echoes a side. */
class Wood {
  constructor(sr) { this.sr = sr; this.humps = [1, 1.63, 2.71, 4.3].map(() => [new Svf(sr, 200, 3), new Svf(sr, 200, 3)]); this.x = [new Float64Array(4096), new Float64Array(4096)]; this.i = 0; this.dull = [new OnePole(sr, 2500), new OnePole(sr, 2500)]; this.at = -1; }
  clear() { for (const h of this.humps) for (const f of h) f.clear(); for (const x of this.x) x.fill(0); for (const f of this.dull) f.clear(); }
  set(size) { if (Math.abs(size - this.at) < 1e-4) return; this.at = size; const low = 330 * Math.pow(0.3, size); [1, 1.63, 2.71, 4.3].forEach((m, i) => { this.humps[i][0].set(low * m, 2.6 - 0.3 * i); this.humps[i][1].set(low * m * 1.06, 2.6 - 0.3 * i); }); this.d = [0.0021, 0.0033, 0.0026, 0.0041].map((t) => t * (1 + 3 * size) * this.sr); this.again = 0.3 + 0.28 * size; }
  read(x, d) { const n = Math.floor(d), t = d - n, a = x[(this.i - n) & 4095]; return a + (x[(this.i - n - 1) & 4095] - a) * t; }
  run(L, R, n, much) {
    const { x, d, humps, dull, again } = this; for (let i = 0; i < n; i++) {
      this.i = (this.i + 1) & 4095; const m = (L[i] + R[i]) * 0.5, e = this.read(x[0], d[0]) + this.read(x[1], d[1]), f = this.read(x[1], d[2]) - this.read(x[0], d[3]); x[0][this.i] = dull[0].low(L[i] + e * 0.5 * again); x[1][this.i] = dull[1].low(R[i] + f * 0.5 * again); let a = 0, b = 0; for (let k = 0; k < humps.length; k++) { const p = humps[k][0], q = humps[k][1]; p.run(m); q.run(m); const s = 0.4 + 0.02 * k; a += p.band * s; b += q.band * s; }
      L[i] = L[i] * (1 - 0.3 * much) + (a + e * 0.42) * much; R[i] = R[i] * (1 - 0.3 * much) + (b + f * 0.42) * much;
    }
  }
}

export class MusicBox extends GearBase {
  constructor(id, sr) {
    super(id, sr, 'musicbox'); this.teeth = Array.from({ length: VOICES }, (_, i) => new Tooth(sr, i)); this.count = 0; this.bend = 1; this.semis = 0; this.turning = 0; this.cog = 0; this.dice = new Noise(4711); this.wood = new Wood(sr); this.m = new Float64Array(STEP); this.tl = 0; this.tail = 0;
    this.rat = 0; this.ratFall = fall(0.007, sr); this.ratN = new Noise(99); this.ratF = new Svf(sr, 900, 1.6); this.whirF = new Svf(sr, 420, 0.8); this.ratP = 0; this.pap = [new Svf(sr, 1300, 0.7), new Svf(sr, 1450, 0.7)]; this.papN = [new Noise(12), new Noise(13)]; this.papE = 0; this.papFall = fall(0.02, sr); this.dc = [new OnePole(sr, 30), new OnePole(sr, 30)]; this.drive = [new Drive(sr), new Drive(sr)]; this.push = 2; for (const d of this.drive) { d.set(2, 0.05, 1); d.clear(); } this.snap(); this.settle();
  }
  /** The crank turning alone is already a sound. */
  hands(id, v) { if (id === 'crank' && v > 0.02) this.wake(); }
  noteOn(pitch, vel, pan, rel, slide, semis) {
    if (!Number.isFinite(pitch)) return; this.wake(); const p = pitch + (semis || 0), key = Math.round(pitch), v = Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8, n = this.params; if (this.live.crank < 0.05) this.semis = 0;
    let t = null, old = null; for (const o of this.teeth) { if (o.on && o.key === key) { t = o; break; } if (!o.on) t = t || o; else if (!old || o.age < old.age) old = o; } t = t && (!t.on || t.key === key) ? t : old;
    // A tooth that still rings is stopped by the pin first, as in the real thing, and then plucked.
    const late = 0.03 * n.worn * n.worn * (0.5 + 0.5 * luckOf(++this.count, 3)); t.next = { p, v, wait: Math.round(late * this.sr / STEP) + (t.on ? 5 : 0) }; if (t.on) t.goal = 0; t.on = true; t.key = key; t.age = this.count;
  }
  noteOff() {}
  start(t) {
    const n = this.now, { p, v } = t.next; t.next = null; let note = p + n.tune + (n.octave - 2) * 12; while (p + n.tune > 96.5 && note > 84.5 - 12 * (2 - n.octave)) note -= 12; note += 0.45 * n.worn * n.worn * luckOf(Math.round(p), 7);
    t.a.pluck(n.material, note, n, v, this.bend, COMBS[n.material].lift); t.b.on = false; if (n.second > 0) t.b.pluck(n.second - 1, note + 0.03, n, v, this.bend); t.g = 1; t.goal = 1; t.pan = 0.5 + 0.3 * Math.max(-1, Math.min(1, (p - 72) / 24)); this.rat = Math.max(this.rat, 0.5 * n.rattle * (0.4 + 0.6 * v));
  }
  busy() { if (this.tail > 1.5e-5 || (this.live.crank > 0.02 && this.now.rattle > 0.001) || this.turning > 0.001) return true; for (const t of this.teeth) if (t.on) return true; return false; }
  silence() { this.push = COMBS[this.params.material].push || 2; for (const d of this.drive) d.set(this.push, 0.05, 1); for (const t of this.teeth) { t.on = false; t.next = null; t.g = 1; t.goal = 1; t.a.on = false; t.b.on = false; } this.tail = 0; this.rat = 0; this.papE = 0; this.turning = 0; this.semis = 0; this.wood.clear(); for (const f of [...this.drive, ...this.pap, ...this.dc, this.ratF, this.whirF]) f.clear(); }
  settle() {
    const n = this.now, T = STEP / this.sr, c = this.live.crank; this.tail *= 0.5; this.turning += (c - this.turning) * (1 - Math.exp(-T / 0.05)); if (c === 0 && this.turning < 0.001) this.turning = 0;
    // Slower than the tempo = lower. When the crank stands still, what rings keeps its last bend.
    if (c <= 0.05) this.still = true; else if (this.still) { this.still = false; if (!this.teeth.some((t) => t.on)) this.semis = 12 * n.bend * Math.log2(Math.max(0.25, c)); }
    if (c > 0.05) this.semis += (12 * n.bend * Math.log2(Math.max(0.25, c)) - this.semis) * (1 - Math.exp(-T / 0.06)); const b = Math.pow(2, this.semis / 12), moved = Math.abs(b - this.bend) > 1e-6; this.bend = b;
    for (const t of this.teeth) {
      if (!t.on) continue; if (t.next && --t.next.wait < 0) this.start(t); if (t.next && t.g < 0.01) { t.a.on = false; t.b.on = false; } t.step = 0; if (t.goal < 1 && t.g > 0) t.step = -Math.min(0.25, t.g) / STEP; if (moved) { if (t.a.on) t.a.turn(b); if (t.b.on) t.b.turn(b); }
      if (t.a.on) t.a.tire(T); if (t.b.on) t.b.tire(T); if (!t.next && t.a.level() + (t.b.on ? t.b.level() : 0) < 3e-5) { t.on = false; t.a.on = false; t.b.on = false; }
    }
    this.cog += 9 * this.turning * T; if (this.cog >= 1) { this.cog -= 1; this.rat = Math.max(this.rat, n.rattle * (0.28 + 0.22 * Math.abs(this.dice.next())) * Math.min(1, this.turning * 2)); this.ratF.set(680 + 420 * Math.abs(this.dice.next()), 1.7); }
    this.mixA = n.second > 0 ? 1 - 0.5 * n.blend : 1; this.mixB = n.second > 0 ? n.blend : 0; this.wood.set(n.boxSize); const push = COMBS[n.material].push || 2; if (this.push !== push) { this.push += Math.max(-0.1, Math.min(0.1, push - this.push)); for (const d of this.drive) d.set(this.push, 0.05, 1); } this.whir = 0.012 * n.rattle * n.rattle * Math.min(1.5, this.turning);
  }
  run(L, R, n) {
    const { m, now } = this;
    for (const t of this.teeth) {
      if (!t.on || !(t.a.on || t.b.on)) continue; for (let i = 0; i < n; i++) m[i] = 0; if (t.a.on) t.a.run(m, n, t.g * this.mixA, t.step * this.mixA); if (t.b.on) t.b.run(m, n, t.g * this.mixB, t.step * this.mixB); t.g = Math.max(0, t.g + t.step * n); const l = 1.25 * (1 - t.pan), r = 1.25 * t.pan; for (let i = 0; i < n; i++) { L[i] += m[i] * l; R[i] += m[i] * r; }
    }
    const paper = 2.6 * now.paper * now.paper, loose = now.rattle * now.rattle; for (let i = 0; i < n; i++) {
      // Paper lying on the teeth: only where they swing far does it buzz.
      if (paper > 1e-4) { const e = Math.max(0, Math.abs(L[i] + R[i]) - 0.08); if (e > this.papE) this.papE = e; this.papE *= this.papFall; for (let s = 0; s < 2; s++) { const o = s ? R : L, f = this.pap[s]; f.run((Math.max(0, Math.abs(o[i]) - 0.05) * 1.1 + 0.5 * this.papE * this.papN[s].next()) * paper); o[i] += f.band; } }
      this.rat *= this.ratFall; const z = this.ratN.next(); this.ratF.run(z * this.rat); this.whirF.run(z * this.whir); const k = this.ratF.band * 0.55 * loose + this.whirF.band; L[i] += k; R[i] += k;
    }
    this.wood.run(L, R, n, 1.1 * now.box); let t = this.tail; for (let i = 0; i < n; i++) { const a = L[i] = this.drive[0].next(this.dc[0].high(L[i] * 0.95)), b = R[i] = this.drive[1].next(this.dc[1].high(R[i] * 0.95)); t = Math.max(t, Math.abs(a), Math.abs(b)); } this.tail = t;
  }
}

/** The hand crank. It has weight: it takes a moment to get going and rolls on a little when let go.
 *  turn(speed, dt): the speed the hand wants (1 = the tempo, null = nobody holds it) and the seconds gone by; gives the beats the paper moved. */
export class Crank {
  constructor() { this.speed = 0; }
  turn(want, dt) { const t = want === null ? 0.35 : 0.09, goal = want === null ? 0 : Math.max(0, Math.min(3, want)), was = this.speed, k = Math.exp(-dt / t); this.speed = goal + (was - goal) * k; if (this.speed < 0.004 && goal === 0) this.speed = 0; return dt <= 0 ? 0 : (goal * dt + (was - goal) * t * (1 - k)) * (this.bpm || 90) / 60; }
}

const strip = (name, bpm, beats, ...holes) => Object.freeze({ name, bpm, beats, holes: Object.freeze(holes.flatMap(([at, notes]) => (Array.isArray(notes) ? notes : [notes]).map((note) => Object.freeze({ at, note })))) });
/** Ready paper strips, our own tunes: { name, bpm, beats (length of the loop), holes: [{ at (beats), note }] }. */
export const STRIPS = Object.freeze([
  strip('SNOW ON THE SILL', 84, 24, [0, [52, 79]], [1, 71], [2, 76], [3, [59, 74]], [3.5, 72], [4, 71], [5, 67], [6, [48, 76]], [7, 67], [8, 72], [9, [55, 71]], [9.5, 69], [10, 67], [11, 64], [12, [57, 72]], [13, 64], [14, 69], [15, [52, 67]], [16, 71], [17, 76], [18, [50, 74]], [19, 66], [20, 69], [21, [59, 71]], [22, 66], [23, 63]),
  strip('THE CAT COUNTS SHEEP', 112, 16, [0, [53, 69]], [0.5, 72], [1, 77], [1.5, 72], [2, [60, 69]], [3, 65], [4, [58, 70]], [4.5, 74], [5, 77], [5.5, 74], [6, [53, 70]], [7, 65], [8, [55, 70]], [8.5, 74], [9, 79], [9.5, 77], [10, [62, 74]], [11, 70], [12, [48, 72]], [12.5, 76], [13, 79], [13.5, 76], [14, [55, 72]], [15, [60, 67]]),
  strip('TWO SMALL BOATS', 72, 16, [0, [50, 66]], [0.5, 69], [1, 74], [2, 73], [2.5, 69], [3, 66], [4, [47, 67]], [4.5, 71], [5, 74], [6, 71], [7, 67], [8, [55, 66]], [8.5, 71], [9, 78], [10, 76], [10.5, 74], [11, 71], [12, [57, 73]], [12.5, 69], [13, 76], [14, 73], [15, [52, 69]]),
]);
