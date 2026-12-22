// The players of the dice orchestra and of the floor of lights: one voice that can be a plucked string, a struck thing
// that rings, or a wave through a filter (keys, pipes, brass, a choir), told what to be by a recipe of plain numbers.
//   [P] a plucked string as a loop of one round of its wave that loses a little every time (Karplus and Strong, 1983, tuned as Jaffe
//       and Smith, 1983, describe)   [P] struck bars at 1 : 2.76 : 5.4, tuned wooden ones at 1 : 4 : 9 or so   [E] every number in the recipes
import { STEP } from './gearBase.js';
import { hz } from './mono.js';
import { Mouth, shapeAt } from './mouth.js';
import { Noise, Svf, fall } from './parts.js';
import { Shape } from './polyGear.js';
import { waveOf } from './tables.js';

const TAU = 2 * Math.PI, MODES = 10, OSC = 3, LOOP = 4096, TOP = 1600;
const has = (list) => (h) => list[h - 1] || 0;
const WAVES = {
  sine: [has([1]), 1], round: [(h) => 1 / h ** 2, 60], saw: [(h) => 1 / h, 700], square: [(h) => (h % 2 ? 1 / h : 0), 700], thin: [(h) => Math.sin(Math.PI * h * 0.2) / h, 700],
  reed: [(h) => (h % 2 ? 1 : 0.3) / h ** 1.05, 300], organ: [has([0.9, 0.8, 0.5, 0.34, 0.06, 0.1, 0, 0.06]), 8], pipe: [has([1, 0.16, 0.3, 0.04, 0.1, 0.02, 0.04]), 7], voice: [(h) => 1 / h ** 0.85, 500], whistle: [has([1, 0.07, 0.025]), 3],
};
const made = {}, table = (name) => (made[name] ||= waveOf(WAVES[name][0], { most: WAVES[name][1] }));

/** What every sound is made of.
 *  osc: up to three waves [wave, times the pitch, cents, strength, side -1..1]   fm: [times the pitch, strength, seconds, what stays]
 *  env: seconds up, seconds down, what stays, seconds away   cut: [Hz at middle C, how much it follows the pitch, octaves opened by the start, seconds, sharpness, steep]
 *  rise: seconds until the filter has opened   vib: [Hz, cents, seconds until it comes]   trem: [Hz, depth, sideways]   scoop: [semitones below at the start, seconds]
 *  breath: [strength, times the pitch, sharpness]   chiff: seconds of extra breath at the start   mouth: [vowel 0..1, size]   string: [seconds, dullness 0..1, where it is plucked, hiss]
 *  modes: r how high, a how strong, t how long, ring seconds at middle C, down shorter when higher, twin Hz between the two halves
 *  tick: the noise of finger or stick [Hz, strength, seconds]   bend: into the soft ceiling [push, lean]   halo: a soft tone that stays under somebody who stands there
 *  roll: hits again while somebody stands there [times a second, strength, how uneven]   body: [Hz, sharpness, strength]   gain: made equally loud by measuring */
export const PLAYERS = {
  // the tune cup
  PLUCK: { string: [1.7, 0.36, 0.17, 0.12], tick: [1300, 0.25, 0.004], body: [420, 1.2, 0.5], gain: 0.568 },
  WHISTLE: { osc: [['whistle', 1, 0, 1, 0]], env: [0.035, 0.2, 0.86, 0.09], vib: [5.3, 22, 0.22], scoop: [1.4, 0.035], breath: [0.5, 1, 7], gain: 0.496 },
  BELL: { modes: { r: [1, 2.003, 2.42, 3.01, 4.2], a: [1, 0.55, 0.3, 0.3, 0.2], t: [1, 0.55, 0.4, 0.35, 0.2], ring: 3, down: 0.6, twin: 2.2 }, tick: [1500, 0.25, 0.006], gain: 0.739 },
  REED: { osc: [['reed', 1, -5, 1, -0.5], ['reed', 1, 6, 0.8, 0.6]], env: [0.022, 0.3, 0.84, 0.07], cut: [1500, 0.35, 0.5, 0.09, 0.8, 0], trem: [5.6, 0.09, 0], tick: [900, 0.12, 0.006], gain: 0.356 },
  'TOY PIANO': { modes: { r: [1, 2.76, 5.4, 1.99, 3.4], a: [0.75, 1, 0.45, 0.35, 0.3], t: [1, 0.42, 0.16, 0.5, 0.2], ring: 1.1, down: 0.5, twin: 5 }, tick: [1150, 1.3, 0.008], body: [620, 1.5, 0.8], gain: 1.01 },
  ROBOT: { osc: [['thin', 1, 0, 1, 0], ['square', 0.5, 4, 0.45, 0]], env: [0.003, 0.24, 0.55, 0.05], cut: [560, 0.4, 1.9, 0.09, 3, 0], vib: [7, 30, 0.12], scoop: [-7, 0.012], bend: [1.6, 0.15], gain: 0.624 },
  // the bass cup
  ROUND: { osc: [['round', 1, 0, 1, 0], ['round', 2, 0, 0.4, 0]], env: [0.006, 0.7, 0.55, 0.09], cut: [2600, 0.3, 1.6, 0.07, 0.8, 0], bend: [2.6, 0.25], tick: [500, 0.2, 0.006], gain: 1.28 },
  GROWL: { osc: [['saw', 1, -6, 1, 0], ['square', 1, 7, 0.7, 0], ['sine', 1, 0, 0.6, 0]], env: [0.005, 0.5, 0.7, 0.06], cut: [900, 0.3, 1.9, 0.16, 2.6, 1], vib: [3.1, 5, 0.1], bend: [2.6, 0.2], gain: 1.26 },
  STRING: { string: [2.1, 0.5, 0.21, 0.06], tick: [620, 0.8, 0.012], body: [240, 1.2, 0.9], gain: 0.548 },
  TUBA: { osc: [['saw', 1, 0, 1, 0], ['round', 1, 3, 0.5, 0]], env: [0.045, 0.3, 0.8, 0.08], cut: [1350, 0.35, 0.8, 0.13, 0.9, 1], scoop: [0.7, 0.03], breath: [0.1, 2, 1.5], rise: 0.05, gain: 0.738 },
  DEEP: { osc: [['sine', 1, 0, 1, 0], ['sine', 3, 3, 0.16, 0]], env: [0.008, 1.6, 0.6, 0.16], scoop: [-5, 0.018], bend: [3.6, 0.5], gain: 1.47 },
  RUBBER: { osc: [['sine', 1, 0, 1, 0], ['square', 1, 0, 0.3, 0]], fm: [1, 3.2, 0.07, 0.3], env: [0.003, 0.34, 0.2, 0.07], cut: [1250, 0.3, 1.8, 0.055, 3.4, 0], scoop: [-9, 0.03], gain: 1.57 },
  // the chords cup
  'SOFT KEYS': { osc: [['sine', 1, -2, 1, -0.4], ['sine', 1, 3, 0.8, 0.5]], fm: [1, 1.5, 0.35, 0.25], env: [0.004, 1.9, 0.28, 0.22], trem: [4.2, 0.16, 0.6], tick: [760, 0.3, 0.007], gain: 0.203 },
  STRINGS: { osc: [['saw', 1, -9, 1, -0.9], ['saw', 1, 0, 0.8, 0.1], ['saw', 1, 11, 1, 0.9]], env: [0.16, 0.6, 0.86, 0.32], cut: [1500, 0.35, 0.4, 0.3, 0.7, 0], vib: [5, 9, 0.3], gain: 0.124 },
  CHOIR: { osc: [['voice', 1, -8, 1, -0.8], ['voice', 1, 9, 1, 0.8]], env: [0.13, 0.5, 0.9, 0.36], mouth: [0.42, 1.03], vib: [4.7, 16, 0.25], breath: [0.12, 3, 0.8], gain: 0.0201 },
  HARP: { string: [3.4, 0.5, 0.36, 0.03], tick: [700, 0.18, 0.005], body: [260, 1.2, 0.5], gain: 0.184 },
  ORGAN: { osc: [['organ', 1, 0, 1, -0.35], ['organ', 1, 3, 0.55, 0.8]], env: [0.006, 0.1, 0.95, 0.05], cut: [3200, 0.2, 0, 1, 0.7, 0], vib: [6.4, 11, 0], trem: [6.4, 0.1, 0.5], tick: [1250, 0.22, 0.003], bend: [1.3, 0.1], gain: 0.241 },
  BRASS: { osc: [['saw', 1, -5, 1, -0.6], ['saw', 1, 6, 1, 0.6]], env: [0.028, 0.4, 0.72, 0.1], cut: [900, 0.45, 1.25, 0.2, 0.9, 1], scoop: [0.6, 0.025], rise: 0.045, gain: 0.166 },
  // the tiles of the floor
  'GLOW KEYS': { osc: [['sine', 1, -3, 1, -0.6], ['sine', 1, 4, 0.7, 0.7], ['sine', 2, 0, 0.05, 0]], fm: [2, 1.1, 0.16, 0.08], env: [0.006, 0.9, 0.5, 0.5], trem: [3.4, 0.1, 0.7], gain: 0.418 },
  'LIGHT BELLS': { modes: { r: [1, 2.004, 2.68, 3.9, 5.3], a: [0.8, 0.75, 0.45, 0.3, 0.15], t: [1, 0.7, 0.4, 0.25, 0.14], ring: 2.6, down: 0.5, twin: 4 }, halo: 0.12, tick: [1300, 0.16, 0.005], gain: 0.851 },
  'FLOOR HARP': { string: [3, 0.34, 0.13, 0.07], halo: 0.07, tick: [800, 0.18, 0.005], body: [240, 1.2, 0.5], gain: 0.513 },
  'FLOOR CHOIR': { osc: [['voice', 1, -8, 1, -0.8], ['voice', 1, 9, 1, 0.8]], env: [0.07, 0.5, 0.9, 0.4], mouth: [0.36, 1.06], vib: [4.9, 17, 0.25], breath: [0.14, 3, 0.8], gain: 0.0428 },
  PIPES: { osc: [['pipe', 1, 0, 1, -0.3], ['pipe', 2, 4, 0.22, 0.6]], env: [0.03, 0.12, 0.88, 0.12], scoop: [0.35, 0.03], breath: [0.4, 2, 2.5], chiff: 0.06, trem: [4.8, 0.05, 0.2], gain: 0.457 },
  BUBBLES: { osc: [['sine', 1, 0, 1, 0]], env: [0.004, 0.16, 0.06, 0.12], scoop: [9, 0.045], roll: [6.5, 0.6, 1], fm: [0.5, 0.5, 0.05, 0], gain: 1.59 },
  'WARM BRASS': { osc: [['saw', 1, -6, 1, -0.7], ['saw', 1, 7, 1, 0.7], ['round', 0.5, 0, 0.4, 0]], env: [0.035, 0.45, 0.78, 0.16], cut: [1150, 0.45, 1.2, 0.24, 0.9, 1], scoop: [0.5, 0.03], rise: 0.05, vib: [4.9, 8, 0.4], gain: 0.317 },
  'WOOD BARS': { modes: { r: [1, 3.93, 9.1, 2.02, 6.1], a: [1, 0.5, 0.2, 0.05, 0.12], t: [1, 0.3, 0.1, 0.5, 0.14], ring: 0.95, down: 0.7, twin: 0 }, roll: [10.5, 0.34, 0.25], tick: [820, 0.7, 0.009], body: [330, 1.4, 0.4], gain: 1.44 },
};
export const readyTables = () => { for (const r of Object.values(PLAYERS)) for (const o of r.osc || []) table(o[0]); };

/** How strongly a mouth lets a voice at pitch f through, so high notes that hit a resonance do not jump out. */
function heard(form, f) { let e = 0; for (let h = 1; h <= 9; h++) { const x = h * f; let g = 1 / Math.pow(h, 1.7); for (let i = 0; i < 5; i++) { const r = x / form[i], k = MOUTH[i] * 1.5 * Math.max(1, form[i] / 2500) / form[i], q = 1 - r * r; g /= q * q + k * k * r * r; } e += g; } return Math.sqrt(e); }
const MOUTH = [70, 90, 130, 200, 280];

export class Player {
  constructor(sr, i) {
    this.sr = sr; this.on = false; this.held = false; this.group = 0; this.key = -1; this.age = 0; this.fade = 0; this.env = new Shape(sr); this.noise = new Noise(1009 + 131 * i); this.luck = new Noise(77 + 17 * i);
    this.ph = new Float64Array(OSC); this.dt = new Float64Array(OSC); this.wave = new Array(OSC).fill(null); this.am = new Float64Array(OSC); this.as = new Float64Array(OSC);
    this.fm = new Svf(sr, 1000, 1); this.fs = new Svf(sr, 1000, 1); this.fm2 = new Svf(sr, 1000, 0.7); this.fs2 = new Svf(sr, 1000, 0.7); this.air = new Svf(sr, 1000, 1); this.band = new Svf(sr, 1000, 1); this.box = new Svf(sr, 300, 1); this.mouth = new Mouth(sr); this.form = new Float64Array(5);
    this.loop = new Float64Array(LOOP); this.x = new Float64Array(MODES); this.y = new Float64Array(MODES); this.c = new Float64Array(MODES); this.s = new Float64Array(MODES); this.feed = new Float64Array(MODES); this.clear();
  }
  clear() { this.on = false; this.held = false; this.fade = 0; this.env.v = 0; this.env.stage = 0; this.x.fill(0); this.y.fill(0); this.loop.fill(0); this.w = 0; this.lp = 0; this.tick = 0; this.loud = 0; this.gl = 0; this.gr = 0; this.haloV = 0; this.haloTo = 0; this.haloAt = 0; this.pm = 0; this.push = 0; for (const f of [this.fm, this.fs, this.fm2, this.fs2, this.air, this.band, this.box, this.mouth]) f.clear(); }
  /** how: { hard 0..1, bright 0..1, pan -1..1, gain, up seconds more to begin, away times the seconds to die, stay 0..1, or none when nobody stands } */
  begin(R, pitch, how) {
    const { sr } = this; this.noise.s = (Math.imul(this.age + 7 * this.key + 1, 0x9e3779b1) >>> 0) || 1; this.luck.s = (Math.imul(this.age + 13 * this.key + 5, 0x85ebca6b) >>> 0) || 1; this.noise.next(); this.luck.next(); this.R = R; this.pitch = pitch; this.hard = how.hard; this.bright = how.bright; this.pan = how.pan || 0; this.much = how.gain * R.gain * (R.osc ? 1 : Math.pow(2, Math.max(0, pitch - 62) / (R.string ? 24 : 27))); this.even = 1; this.stay = how.stay ?? -1; this.time = 0; this.sung = 0; this.tired = 1; this.on = true; this.held = true; this.fade = 0; this.lfo = 0.25 + 0.2 * this.luck.next(); this.tremAt = this.lfo; this.kick = 1; this.fmNow = 1; this.next = 0; this.up = how.up || 0; this.off = 1; this.was = true;
    const e = R.env || [0.001, 1, 1, R.string ? 0.35 : 0.5], away = how.away || 1; this.env.set(Math.max(e[0], this.up), e[1] * (this.stay < 0 ? 1 : 0.6 + 0.8 * this.stay), e[2], e[3] * away); this.env.v = 0; this.env.stage = 1; this.damp = e[3] * away;
    if (R.osc) for (let k = 0; k < OSC; k++) { const o = R.osc[k]; if (!o) { this.am[k] = 0; this.as[k] = 0; continue; } this.ph[k] = 0.5 + 0.49 * this.luck.next(); this.am[k] = o[3]; this.as[k] = o[3] * o[4] * 0.8; } this.side = !!(R.osc && R.osc.some((o) => o[4])); this.pm = 0;
    if (R.string) this.pluck(); if (R.modes) { this.tune(hz(pitch), 1); this.hit(1); } if (R.body) this.box.set(R.body[0], R.body[1]);
    if (R.tick) { this.tick = R.tick[1] * (0.3 + 0.7 * this.hard) * (this.up > 0.05 ? 0.3 : 1); this.tickFall = fall(R.tick[2], sr); this.band.set(R.tick[0] * (0.75 + 0.5 * this.bright), 1.1); } this.gl = this.gr = -1;
  }
  end() { this.held = false; this.env.stage = 3; }
  /** One round of a plucked string's wave, dulled by a soft finger. */
  pluck() {
    const R = this.R.string, f = hz(this.pitch), round = this.sr / f, n = Math.min(LOOP - 8, Math.ceil(round) + 6), cut = Math.min(9000, (500 + 5200 * this.hard * (0.35 + 1.3 * this.bright)) * Math.pow(f / 260, 0.35)), a = 1 - Math.exp(-TAU * cut / this.sr), b = this.loop, at = R[2] * round; let z = 0, q = 0, e = 0, m = 0;
    for (let t = 0; t < 2; t++) for (let i = 0; i < n; i++) { const p = i % round, v = (p < at ? 1 - R[2] : -R[2]) + R[3] * this.noise.next(); z += a * (v - z); q += a * (z - q); if (t) b[i] = q; } for (let i = 0; i < n; i++) m += b[i]; m /= n; for (let i = 0; i < n; i++) { b[i] -= m; e += b[i] * b[i]; } const g = 0.3 / Math.sqrt(e / n + 1e-9); for (let i = 0; i < n; i++) b[i] *= g; this.w = n; this.lp = 0;
  }
  tune(f, off) {
    const M = this.R.modes, { sr } = this, ring = Math.min(7, M.ring * Math.pow(2, -M.down * (this.pitch - 60) / 12)) * (this.stay >= 0 ? 0.6 + 0.8 * this.stay : 1); this.count = M.twin ? MODES : 5;
    for (let i = 0; i < this.count; i++) { const k = i % 5, h = f * M.r[k] + (i < 5 ? 0 : M.twin * (0.4 + 0.3 * k)); let t = ring * M.t[k]; if (h > TOP) t = Math.min(t, 0.45 * (TOP / h) ** 2); if (off < 1) t = Math.min(t, 0.25 + this.damp); const r = Math.exp(-6.9 / (Math.max(0.02, t) * sr)), w = TAU * Math.min(h, sr * 0.4) / sr; this.c[i] = r * Math.cos(w); this.s[i] = r * Math.sin(w); }
  }
  hit(much) { // the mallet stays on for a moment, so nothing jumps
    const M = this.R.modes, f = hz(this.pitch), dull = (1 - this.bright) * 1.1 + (1 - this.hard) * 0.9; this.push = Math.max(8, Math.round(this.sr * (0.0004 + 0.0012 * (1 - this.hard)))); for (let i = 0; i < this.count; i++) { const k = i % 5, h = f * M.r[k]; let a = M.a[k] * Math.pow(M.r[k], -dull * 0.75) * (i < 5 ? 0.66 : 0.42); if (h > TOP) a *= TOP / h; if (h > 8000) a = 0; this.feed[i] = a * much / this.push * (0.9 + 0.1 * this.luck.next()); }
  }
  /** Every 32 samples. level: loudness of its group, open: octaves the filter opens now. */
  control(level, open, T) {
    const { R, sr } = this; if (this.sung > 0.06 + this.up && this.loud < 2e-5 && !(this.held && this.stay > 0 && this.tired > 0.01 && (R.roll || R.halo))) { this.clear(); return; } this.time += T; this.sung += T; const t = this.time;
    if (this.held && this.stay >= 0 && this.stay < 0.97 && this.sung > 0.35) this.tired *= Math.exp(-T / (0.35 * Math.pow(100, this.stay)));
    let cents = 0; if (R.vib) { this.lfo += R.vib[0] * T; if (this.lfo > 1) this.lfo -= 1; const v = R.vib[2] ? Math.min(1, Math.max(0, (t - R.vib[2]) / 0.3)) : 1; cents = R.vib[1] * v * Math.sin(TAU * this.lfo); } if (R.scoop) cents -= 100 * R.scoop[0] * Math.exp(-t / R.scoop[1]) * this.kick;
    const f = hz(this.pitch + cents / 100); this.f = f;
    if (R.osc) {
      for (let k = 0; k < R.osc.length; k++) { const o = R.osc[k], d = f * o[1] * Math.pow(2, o[2] / 1200) / sr; this.dt[k] = Math.min(0.4, d); this.wave[k] = table(o[0]).level(d); } if (R.fm) { this.fmNow *= Math.exp(-T / R.fm[2]); this.idx = (R.fm[3] + (R.fm[1] - R.fm[3]) * this.fmNow * (0.4 + 0.6 * this.hard)) * (0.45 + 1.1 * this.bright) * Math.min(1, Math.pow(440 / f, 1.6)); this.pd = f * R.fm[0] / sr; }
      if (R.cut) { const C = R.cut, rise = R.rise ? 1 - Math.exp(-t / R.rise) : 1, o = (C[2] * Math.exp(-t / C[3]) * (0.25 + 0.75 * this.hard) + 2.4 * (this.bright - 0.5) + open + 0.7 * (this.hard - 0.7)) * rise - (1 - rise) * 1.4; const c = Math.max(60, Math.min(C[5] ? 6500 : 5200, C[0] * Math.pow(f / 261.6, C[1]) * Math.pow(2, o))); this.fm.set(c, C[4]); if (this.side) this.fs.set(c, C[4]); if (C[5]) { this.fm2.set(c * 1.15, 0.7); if (this.side) this.fs2.set(c * 1.15, 0.7); } }
      if (R.breath) this.air.set(Math.min(5000, f * R.breath[1]), R.breath[2]); this.wind = R.breath ? R.breath[0] * (0.5 + 0.7 * this.bright) * (R.chiff ? 0.25 + 1.6 * Math.exp(-t / R.chiff) : 1) : 0;
      if (R.mouth) { shapeAt(Math.max(0, Math.min(1, R.mouth[0] + 0.22 * (this.bright - 0.5) + 0.05 * open + 0.05 * Math.sin(1.7 * t + this.pitch))), R.mouth[1], this.form); if (this.form[0] < f * 1.05) this.form[0] = f * 1.05; if (this.form[1] < this.form[0] * 1.3) this.form[1] = this.form[0] * 1.3; this.mouth.set(this.form, 1.5); this.even = 9 / heard(this.form, f); }
    }
    if (R.string) { const S = R.string, b = Math.max(0.02, Math.min(0.75, S[1] * (1.15 - 0.5 * this.bright) * Math.pow(f / 260, -0.15) * 0.62)), w = TAU * f / sr, long = this.held ? S[0] * Math.pow(2, -(this.pitch - 60) / 30) * (this.stay >= 0 ? 0.5 + this.stay : 1) : Math.min(S[0], 0.12 + this.damp); this.b = b; this.lg = Math.pow(10, -3 / (Math.max(0.05, long) * f)); this.delay = Math.max(4, Math.min(LOOP - 8, sr / f - Math.atan2(b * Math.sin(w), 1 - b * Math.cos(w)) / w)); }
    if (R.modes && this.held !== this.was) { this.tune(f, this.held ? 1 : 0); this.was = this.held; }
    if (R.roll && this.held && this.stay > 0.12 && this.sung > 0.3) { this.next -= T * R.roll[0]; if (this.next <= 0) { this.next = 1 + R.roll[2] * 0.6 * this.luck.next(); const h = R.roll[1] * Math.min(1, this.stay * 1.6) * (0.8 + 0.2 * this.luck.next()) * this.tired; if (R.modes) this.hit(h); else { this.time = 0; this.env.stage = 1; this.kick = 0.6 + 0.4 * this.luck.next(); this.off = h; } } }
    if (R.halo) this.haloTo = this.held && this.stay > 0 ? R.halo * Math.min(1, this.stay * 1.5) * this.tired : 0;
    let g = level * this.much * this.even * this.hard * this.hard * this.off * (R.osc ? this.tired : 1), move = 0; if (R.trem) { this.tremAt += R.trem[0] * T; if (this.tremAt > 1) this.tremAt -= 1; const s = Math.sin(TAU * this.tremAt); g *= 1 + R.trem[1] * s; move = R.trem[1] * R.trem[2] * 1.5 * s; }
    const p = Math.max(-1, Math.min(1, this.pan + move)), l = g * Math.min(1, 1 - 0.7 * p), r = g * Math.min(1, 1 + 0.7 * p); if (this.gl < 0) { this.gl = l; this.gr = r; } this.dl = (l - this.gl) / STEP; this.dr = (r - this.gr) / STEP;
    this.loud *= 0.6;
  }
  run(L, R, n) {
    const Q = this.R, { sr } = this; let { gl, gr, loud } = this; const O = Q.osc ? Q.osc.length : 0, C = Q.cut, B = Q.bend, rest = B ? Math.tanh(B[1]) : 0, inv = B ? 0.3 / Math.pow(B[0], 0.7) : 1;
    for (let i = 0; i < n; i++) {
      const e = this.env.next(); let m = 0, s = 0;
      if (O) {
        let push = 0; if (Q.fm) { this.pm += this.pd; if (this.pm >= 1) this.pm -= 1; push = this.idx * Math.sin(TAU * this.pm) / TAU; }
        for (let k = 0; k < O; k++) { let p = this.ph[k] + this.dt[k]; if (p >= 1) p -= 1; this.ph[k] = p; if (push && k < 2) { p += push; p -= Math.floor(p); } const x = p * 2048, j = x | 0, w = this.wave[k], v = w[j] + (w[j + 1] - w[j]) * (x - j); m += v * this.am[k]; s += v * this.as[k]; }
        if (this.wind) { this.air.run(this.noise.next()); m += this.air.band * this.wind; } if (C) { this.fm.run(m); m = this.fm.low; if (C[5]) { this.fm2.run(m); m = this.fm2.low; } if (this.side) { this.fs.run(s); s = this.fs.low; if (C[5]) { this.fs2.run(s); s = this.fs2.low; } } }
        if (Q.mouth) { m = this.mouth.run(m, 0); s = this.mouth.run(s, 1); } if (B) m = (Math.tanh(4 * m * B[0] * e + B[1]) - rest) * inv; else m *= e; s *= e;
      }
      if (Q.string) { const b = this.loop, d = this.w - this.delay, j = Math.floor(d), f = d - j, p0 = b[(j - 1) & 4095], p1 = b[j & 4095], p2 = b[(j + 1) & 4095], p3 = b[(j + 2) & 4095], v = p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0))); this.lp = (1 - this.b) * v + this.b * this.lp; b[this.w & 4095] = this.lp * this.lg; this.w++; if (this.w > 1048576) this.w -= 1044480; m += v * e; s += 0.25 * (v - this.lp) * e; }
      if (Q.modes) { const { x, y, c, s: z, count } = this; if (this.push > 0) { this.push--; for (let k = 0; k < count; k++) y[k] += this.feed[k]; } let a = 0, b = 0; for (let k = 0; k < count; k++) { const p = x[k], q = y[k]; x[k] = p * c[k] + q * z[k]; y[k] = q * c[k] - p * z[k]; if (k < 5) a += x[k]; else b += x[k]; } const u = this.env.stage === 1 ? e : 1; m += (a + b) * 0.35 * u; s += (a - b) * 0.12 * u; }
      if (Q.halo && (this.haloTo > 0 || this.haloV > 1e-6)) { this.haloV += (this.haloTo - this.haloV) * (this.haloTo > this.haloV ? 0.00006 : 0.0002); this.haloAt += this.f / sr; if (this.haloAt >= 1) this.haloAt -= 1; const q = TAU * this.haloAt; m += this.haloV * (Math.sin(q) + 0.22 * Math.sin(2 * q)); }
      if (this.tick > 1e-5) { this.tick *= this.tickFall; this.band.run(this.noise.next() * this.tick); m += this.band.band * 0.6; } if (Q.body) { this.box.run(m); m += this.box.band * Q.body[2]; }
      gl += this.dl; gr += this.dr; const a = (m + s) * gl, b = (m - s) * gr; L[i] += a; R[i] += b; const q = a < 0 ? -a : a; if (q > loud) loud = q; const o = b < 0 ? -b : b; if (o > loud) loud = o;
    }
    this.gl = gl; this.gr = gr; this.loud = loud;
  }
}

/** All players of one piece, in groups; each group has its own most notes at once. A note that must go fades in 5 ms. */
export class Crowd {
  constructor(sr, count) { this.all = Array.from({ length: count }, (_, i) => new Player(sr, i)); this.count = 0; this.step = 1 / (0.005 * sr); this.tl = new Float64Array(STEP); this.tr = new Float64Array(STEP); this.T = STEP / sr; readyTables(); }
  start(group, most, key, recipe, pitch, how, level, open = 0) {
    let idle = null, old = null, low = null, n = 0; for (const v of this.all) { if (!v.on) { if (!idle) idle = v; continue; } if (v.fade > 0) { if (!low || v.fade < low.fade) low = v; continue; } if (v.group !== group) continue; if (v.key === key) { v.fade = 1; v.held = false; continue; } n++; if (!old || (old.held && !v.held) || (old.held === v.held && v.age < old.age)) old = v; }
    if (n >= most && old) { old.fade = 1; old.held = false; } const v = idle || low || old || this.all[0]; if (v.on) v.clear(); v.group = group; v.key = key; v.age = ++this.count; v.begin(recipe, pitch, how); v.control(level, open, this.T); return v;
  }
  stop(group, key) { for (const v of this.all) if (v.on && v.held && v.group === group && v.key === key) v.end(); }
  get on() { for (const v of this.all) if (v.on) return true; return false; }
  clear() { for (const v of this.all) v.clear(); }
  control(levels, opens) { for (const v of this.all) if (v.on) v.control(levels[v.group], opens[v.group], this.T); }
  run(L, R, n) {
    const { tl, tr } = this; for (const v of this.all) {
      if (!v.on) continue; if (v.fade === 0) { v.run(L, R, n); continue; } for (let i = 0; i < n; i++) { tl[i] = 0; tr[i] = 0; } v.run(tl, tr, n); if (!v.on) continue;
      let f = v.fade; for (let i = 0; i < n; i++) { f -= this.step; if (f <= 0) { f = 0; break; } L[i] += tl[i] * f; R[i] += tr[i] * f; } if (f === 0) v.clear(); else v.fade = f;
    }
  }
}
