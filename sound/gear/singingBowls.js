// Four singing bowls on one table: struck, and rubbed round the rim until they hum. Every bowl is a handful of ringing
// tones, each of them twice, a hair apart, as in a real bowl that is never quite round: that is where the slow waves come
// from. Rubbing feeds the lowest tone a little at every turn, so it swells and dies slowly. Tones above 1500 Hz stay small and short.
//   [P] how metal bowls ring: about 1 : 2.7 : 5 : 8, glasses 1 : 2.3 : 4.3   [E] every other number here, and all seven sets
import { GearBase, STEP } from '../dsp/gearBase.js';
import { Drive } from '../dsp/desk.js';
import { hz } from '../dsp/mono.js';
import { Noise, OnePole, Svf, fall } from '../dsp/parts.js';
import { BOWLS, ROOM_GEAR } from './roomGear.js';
import { ringSeconds, rubForce, rubJumps, swellSeconds } from './roomPlay.js';
export const KNOBS = ROOM_GEAR.bowls.knobs, PRESETS = ROOM_GEAR.bowls.sounds;

/** How strongly rubbing feeds each tone [E]. */
const SUNG = [1, 0.62, 0.55, 0.3, 0.16];
const TAU = 2 * Math.PI, MODES = 5, N = MODES * 2, T0 = 1e-5;
/** notes: the four bowls; r: how high each tone is, a: how strong after a strike, t: how long (share of RING); waves: how far the two halves of a tone are apart (Hz, times SLOW WAVES);
 *  tick: what the stick itself says [Hz, strength, seconds]; bend: the note sinks a little after a hard strike (semitones); drift: wanders (cents); hit, hum: how loud a strike and the rubbed hum are, set by tools/sound_bowllevels.py; color: how much the hum
 *  adds of its octave and twelfth, which is most of what small speakers play of a deep bowl */
const S = [
  { notes: [50, 57, 62, 66], r: [1, 2.71, 5.04, 7.9, 11.1], a: [0.62, 0.85, 0.62, 0.36, 0.16], t: [1, 0.85, 0.55, 0.32, 0.14], waves: 1, tick: [900, 0.5, 0.012], hit: 1.62, hum: 0.705, color: [0.25, 0.3] }, // MOUNTAIN
  { notes: [45, 52, 57, 60], r: [1, 1.49, 2.56, 4.08, 5.9], a: [0.55, 0.6, 0.95, 0.8, 0.45], t: [1, 0.9, 0.8, 0.7, 0.55], waves: 0.7, tick: [420, 0.6, 0.02], hit: 1.1, hum: 0.719, color: [0.7, 0.5] }, // TEMPLE
  { notes: [60, 64, 67, 71], r: [1, 2.32, 4.25, 6.63, 1.003], a: [0.8, 0.6, 0.36, 0.14, 0.3], t: [0.7, 0.5, 0.3, 0.16, 0.9], waves: 0.8, tick: [1700, 0.3, 0.005], hit: 1.31, hum: 0.905, color: [0, 0.15] }, // WINE GLASSES
  { notes: [59, 64, 66, 71], r: [1, 2.004, 3.01, 4.72, 6.1], a: [0.8, 0.7, 0.45, 0.26, 0.12], t: [1, 0.8, 0.6, 0.35, 0.2], waves: 1.3, tick: [1200, 0.25, 0.007], hit: 1.74, hum: 0.875, color: [0.65, 0] }, // MOONLIGHT
  { notes: [50, 53, 57, 62], r: [1, 1.52, 2.44, 3.31, 4.42], a: [0.7, 0.75, 0.8, 0.7, 0.5], t: [1, 0.8, 0.6, 0.5, 0.4], waves: 2.4, tick: [1500, 1.2, 0.009], bend: 0.35, hit: 1.33, hum: 0.551, color: [0.35, 1.7] }, // RAIN TINS
  { notes: [43, 50, 53, 58], r: [1, 2.61, 4.62, 7.2, 1.5], a: [0.6, 0.95, 0.9, 0.55, 0.4], t: [1, 0.8, 0.6, 0.4, 0.8], waves: 0.4, tick: [260, 0.7, 0.035], bend: 0.5, hit: 1.05, hum: 0.624, color: [1.5, 1.3] }, // DEEP SEA
  { notes: [52, 57, 59, 64], r: [1, 1.414, 2.83, 3.97, 5.9], a: [0.6, 0.75, 0.75, 0.55, 0.3], t: [1, 0.9, 0.7, 0.5, 0.3], waves: 2, tick: [700, 0.4, 0.012], bend: -0.6, drift: 22, hit: 1.23, hum: 0.671, color: [0.1, 1.1] }, // FAR PLANETS
];
/** cut: Hz above which a strike wakes less, tick and rub: how much of the stick is heard, up: how much of the second tone rubbing wakes, touch: samples it stays on the bowl */
const STICKS = [{ cut: 2600, tick: 1.1, rub: 1, up: 1, touch: 16 }, { cut: 2000, tick: 0.8, rub: 0.7, up: 0.85, touch: 26 }, { cut: 1000, tick: 0.4, rub: 0.35, up: 0.6, touch: 64 }, { cut: 4200, tick: 1.3, rub: 1.25, up: 1.2, touch: 8 }];
const PLACE = [0.3, 0.62, 0.38, 0.7]; // where the bowls stand, 0 = left

class Bowl {
  constructor(sr, i) {
    this.sr = sr; this.i = i; for (const k of ['x', 'y', 'c', 's', 'f', 'level', 'cos', 'sin', 'fIs', 'feed']) this[k] = new Float64Array(N); this.dice = new Noise(311 + 97 * i); this.stick = new Noise(77 + 13 * i); this.band = new Svf(sr, 900, 1.2); this.rubBand = new Svf(sr, 800, 1.1); this.noise = new Noise(501 + 7 * i);
    this.metal = new Svf(sr, 2300, 0.8); this.metalFall = fall(0.016, sr); this.place = PLACE[i]; this.clear();
  }
  clear() { this.x.fill(0); this.y.fill(0); this.feed.fill(0); this.left = 0; this.chokeLeft = 0; this.level.fill(0); this.fIs.fill(0); this.band.clear(); this.rubBand.clear(); this.metal.clear(); this.glint = 0; this.tick = 0; this.tickFall = 0.9; this.rub = 0; this.turn = 0; this.slosh = 0; this.sloshAt = 0; this.bend = 0; this.jump = 0; this.hiss = 0; this.hissTo = 0; this.low = 0; this.lowAt = 0; this.lowTo = 0; this.g = 1; this.gs = 0; this.loud = 0; this.wander = 0; this.hand = 0; }
  strike(vel, where, n) {
    const D = S[n.set], K = STICKS[n.stick], hard = 1 - n.touch * (1 - vel), cut = K.cut * Math.pow(4, n.bright - 0.4) * (0.5 + 0.8 * hard) * (1 - 0.5 * where), much = 0.62 * hard * hard * D.hit;
    for (let k = 0; k < N; k++) {
      const m = k >> 1, f = Math.max(30, this.f[k] || 100); let a = D.a[m] / (1 + (f / cut) ** 2) * (k & 1 ? 0.45 : 0.62) * (m === 0 ? 1 : 1 - 0.55 * where) * (1 + 0.25 * this.dice.next()); if (f > 1800) a *= (1800 / f) ** 2.5;
      this.feed[k] = (this.left > 0 ? this.feed[k] * this.left : 0) / K.touch + a * much / K.touch;
    }
    this.left = K.touch; this.choke = Math.log(1 - 0.45 * hard) / 5; this.chokeLeft = 5; // the stick stays on for a moment, and stops a little of what still rang
    this.glint = Math.max(this.glint, 0.5 * (K.cut < 1100 ? 0.25 : 1) * hard * hard * (0.5 + n.bright)); this.tick = Math.max(this.tick, D.tick[1] * K.tick * (0.25 + 0.75 * hard) * hard * (1 - 0.3 * where)); this.band.set(Math.min(2200, D.tick[0] * (0.8 + 0.5 * n.bright)) * (1 - 0.4 * where), 1.1); this.tickFall = fall(D.tick[2] * (K.cut < 1100 ? 1.8 : 1), this.sr); this.slosh = Math.min(1, this.slosh + 0.8 * vel); this.bend = Math.min(1, this.bend + hard * hard * 0.8);
  }
  /** Every 32 samples. others: how loud the neighbours hum. */
  control(n, speed, hand, water, others, T) {
    const D = S[n.set], K = STICKS[n.stick], { sr } = this; this.rub += (speed - this.rub) * (1 - Math.exp(-T / 0.09)); if (speed === 0 && this.rub < 0.002) this.rub = 0; this.hand += (hand - this.hand) * (1 - Math.exp(-T / 0.03));
    const jumps = rubJumps(this.rub, n.rattle), force = rubForce(this.rub) * (1 - 0.55 * jumps), turns = this.rub > 0 ? -Math.log(1 - Math.min(0.99, this.rub)) / 0.55 : 0, ring = ringSeconds(n, water), swell = swellSeconds(n);
    const choke = this.chokeLeft > 0 ? Math.exp(this.choke) : 1; if (this.chokeLeft > 0) this.chokeLeft--;
    this.turn += turns * T; if (this.turn > 1) this.turn -= 1; this.slosh += (0.35 * force - this.slosh) * T * 0.45; this.sloshAt += (2.6 + 0.4 * this.i) * T; if (this.sloshAt > 1) this.sloshAt -= 1; this.bend *= Math.exp(-T / 0.35); this.wander += (this.dice.next() * 14 - this.wander) * T * 0.6;
    const wave = Math.sin(TAU * this.sloshAt), semi = n.tune - 5 * water + 0.28 * water * this.slosh * wave + (D.bend || 0) * this.bend + (D.drift || 0) * (0.015 * this.wander + 0.012 * Math.sin(TAU * (this.sloshAt + 0.3 * this.i))), base = hz(D.notes[this.i] + semi) * (1 + 0.0011 * this.i), split = (0.15 + 3.2 * n.waves * n.waves) * D.waves; let sum = 0;
    for (let k = 0; k < N; k++) {
      const m = k >> 1, f = base * (m ? 1 + (D.r[m] - 1) * (1 + 0.02 * water) : 1) + (k & 1 ? 0.5 : -0.5) * split * (1 + 0.6 * m), pitch = Math.min(f, sr * 0.4); this.f[k] = pitch;
      const x = this.x[k], y = this.y[k], a = Math.sqrt(x * x + y * y); let t = ring * D.t[m] * Math.pow(200 / Math.max(60, base), 0.45); t = Math.min(24, t); if (f > 1700) t = Math.min(t, 1.4 * (1700 / f) ** 3);
      let r = Math.exp(-(6.9 / Math.max(0.03, t) + this.hand * (10 + 14 * m)) * T), want = 0, slow = swell;
      const high = f > 1500 ? (1500 / f) ** 3 : 1; if (m === 0) want = (k & 1 ? 0.24 : 0.44) * force; else want = SUNG[m] * force * D.a[m] * (0.45 + 1.1 * n.sing) * K.up * (0.6 + 0.4 * n.bright) * Math.min(1, 0.5 + this.rub) * (k & 1 ? 0.6 : 1.15) * high; want *= D.hum * (1 - 0.8 * this.hand);
      if (m === 0) { const along = 0.2 * n.friends * others * (1 - this.hand); if (along > want) { want = along; slow = 1.4; } }
      if (want > a && want > 4e-4) { const b = a + (want - a) * (1 - Math.exp(-T / slow)); if (a < 1e-4) { this.x[k] = 0; this.y[k] = 2e-4; r = 1; } else r = Math.max(r, b / a); }
      if (a < 1e-7 && want === 0) { this.x[k] = 0; this.y[k] = 0; }
      if (this.fIs[k] !== pitch) { this.fIs[k] = pitch; const w = TAU * pitch / sr; this.cos[k] = Math.cos(w); this.sin[k] = Math.sin(w); } r = Math.pow(r * choke, 1 / STEP); this.c[k] = this.cos[k] * r; this.s[k] = this.sin[k] * r; this.level[k] = a; if (m === 0) sum += a;
    }
    this.loud = Math.min(1, sum); this.lowTo = 0.75 * n.deep * sum * (base > 90 ? 1 : base / 90); this.lowF = base / 2 / sr; const col = D.color, more = 0.45 + 1.4 * n.bright, fair = base > 420 ? 420 / base : 1; this.h2 = col[0] * more * fair; this.h3 = col[1] * more * fair;
    // Too fast: the stick leaves the rim and lands again, many times a second.
    if (jumps > 0) { this.jump -= T * (15 + 14 * this.rub); if (this.jump <= 0) { this.jump = 0.6 + 0.8 * Math.abs(this.dice.next()); const h = jumps * (0.5 + 0.5 * Math.abs(this.dice.next())); this.tick = Math.max(this.tick, 0.5 * h * D.tick[1]); this.band.set(Math.min(2000, D.tick[0] * 1.2), 1.2); this.tickFall = fall(0.006, sr); for (let k = 0; k < N; k++) this.y[k] += 0.05 * h * S[n.set].a[k >> 1] * (this.f[k] > 1500 ? (1500 / this.f[k]) ** 2 : 1) * this.dice.next(); } }
    this.hissTo = 0.16 * n.scrape * n.scrape * K.rub * Math.min(1, this.rub * 1.6) * (1 - 0.6 * this.hand); this.rubBand.set(Math.min(1900, 420 + 900 * this.rub + base), 0.9);
    const go = 1 + 0.16 * force * Math.sin(TAU * this.turn) + 0.12 * water * this.slosh * wave; this.gs = (go - this.g) / STEP;
  }
  get on() { return this.left > 0 || this.glint > T0 || this.tick > T0 || this.low > T0 || this.rub > 0 || this.level.some((v) => v > T0); }
  run(L, R, n) {
    const { x, y, c, s, h2, h3 } = this; let { tick, low, lowAt, g, hiss } = this; const l = 1.3 * (1 - this.place), r = 1.3 * this.place;
    for (let i = 0; i < n; i++) {
      if (this.left > 0) { this.left--; for (let k = 0; k < N; k++) y[k] += this.feed[k]; } let a = 0, b = 0; for (let k = 0; k < N; k += 2) { let p = x[k], q = y[k]; x[k] = p * c[k] + q * s[k]; y[k] = q * c[k] - p * s[k]; a += x[k]; p = x[k + 1]; q = y[k + 1]; x[k + 1] = p * c[k + 1] + q * s[k + 1]; y[k + 1] = q * c[k + 1] - p * s[k + 1]; b += x[k + 1]; }
      low += (this.lowTo - low) * 0.0004; lowAt += this.lowF; if (lowAt >= 1) lowAt -= 1; g += this.gs; let m = low > 1e-6 ? low * Math.sin(TAU * lowAt) : 0;
      if (tick > 1e-6) { tick *= this.tickFall; this.band.run(this.stick.next() * tick); m += this.band.band * 0.7; } hiss += (this.hissTo - hiss) * 0.002; if (this.glint > 1e-6) { this.glint *= this.metalFall; this.metal.run(this.stick.next() * this.glint); m += this.metal.band * 0.5; } if (hiss > 1e-6) { this.rubBand.run(this.noise.next()); m += this.rubBand.band * hiss * (0.7 + 6 * Math.abs(a)); } const z = a + b; m += z * z * (h2 + h3 * z);
      const wide = 0.35; L[i] += (a * (1 + wide) + b * (1 - wide) + m) * g * l; R[i] += (a * (1 - wide) + b * (1 + wide) + m) * g * r;
    }
    this.tick = tick < 1e-6 ? 0 : tick; this.low = low < 1e-6 && this.lowTo < 1e-6 ? 0 : low; this.lowAt = lowAt; this.g = g; this.hiss = hiss;
  }
}

export class SingingBowls extends GearBase {
  constructor(id, sr) {
    super(id, sr, ROOM_GEAR.bowls); this.bowls = Array.from({ length: BOWLS.count }, (_, i) => new Bowl(sr, i)); this.drive = [new Drive(sr), new Drive(sr)]; for (const d of this.drive) { d.set(3, 0.08, 1); d.clear(); } this.dc = [new OnePole(sr, 24), new OnePole(sr, 24)]; this.tail = 0; this.snap(); this.settle();
  }
  hands(id, v) { if (id.startsWith('rub') && v > 0.02) this.wake(); }
  noteOn(pitch, vel, pan, rel, slide) { const i = Math.round(pitch) - BOWLS.first, b = this.bowls && this.bowls[i]; if (!b) return; this.wake(); b.strike(Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8, Math.max(0, Math.min(1, slide || 0)), this.now); }
  noteOff() {}
  /** How much every bowl hums now, 0 to 1. */
  levels() { return this.bowls.map((b) => b.loud); }
  busy() { return this.tail > 1.5e-5 || this.bowls.some((b, i) => b.on || this.live['rub' + (i + 1)] > 0.02); }
  silence() { for (const b of this.bowls) b.clear(); for (const f of [...this.drive, ...this.dc]) f.clear(); this.tail = 0; }
  settle() {
    const T = STEP / this.sr, n = this.now, { live } = this; this.tail *= 0.5; if (!this.bowls) return;
    for (let i = 0; i < 4; i++) { let others = 0; for (let j = 0; j < 4; j++) if (j !== i) others = Math.max(others, this.bowls[j].loud); const v = live[RUB[i]]; this.bowls[i].control(n, v > 0.02 ? v : 0, live[HAND[i]], n[WATER[i]], others, T); }
  }
  run(L, R, n) {
    for (const b of this.bowls) b.run(L, R, n); const [p, q] = this.drive, [u, w] = this.dc; let t = this.tail; for (let i = 0; i < n; i++) { const a = L[i] = p.next(u.high(L[i] * 0.78)), b = R[i] = q.next(w.high(R[i] * 0.78)); t = Math.max(t, Math.abs(a), Math.abs(b)); } this.tail = t;
  }
}
const RUB = [1, 2, 3, 4].map((n) => 'rub' + n), HAND = [1, 2, 3, 4].map((n) => 'hand' + n), WATER = [1, 2, 3, 4].map((n) => 'water' + n);
