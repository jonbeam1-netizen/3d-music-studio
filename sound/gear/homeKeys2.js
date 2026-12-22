// The home keyboard with its own band, second version: same settings, sounds and built-in names as homeKeys.js, new inside.
// Each of the 20 sounds is two short waves (16 steps in a round, as in the little chips of the early eighties, without
// their false tones), each with its own loudness over time, one moving filter, a puff or a click, and a wooden or tin
// body. Everything leaves through one small warm speaker. The band: bass, four chord notes, arpeggio, seven tiny drums.
//   [P] two waves crossing over, 16 steps, 12.7 strikes a second, 0.9 s sustain, 1.7 s reverb: see homeKeys.js
//   [E] everything else, own choice. No recording of a real one, no numbers copied from one   (sound/SOURCES.md)
import { Band as Tone, Drive, Space } from '../dsp/desk.js';
import { partOf } from '../dsp/grid.js';
import { hz } from '../dsp/mono.js';
import { Noise, OnePole, Svf, fall } from '../dsp/parts.js';
import { EVERY, PolySynth, Voice } from '../dsp/poly.js';
import { Fourier, Wave } from '../dsp/tables.js';
import { KNOBS, PRESETS, TONES } from './homeKeys.js';
export { DRUMS, KNOBS, PRESETS, RHYTHMS, TONES, defaultParams } from './homeKeys.js';

const SIZE = 512, MOST = 200, TAU = 2 * Math.PI, F = new Fourier(SIZE), re = new Float64Array(SIZE), im = new Float64Array(SIZE), ca = new Float64Array(MOST + 1), cb = new Float64Array(MOST + 1);
/** Strengths of the overtones -> 16 steps of a ninth each -> a table without false tones, all equally loud. `soft`: how round the steps are. */
export function chip(parts, soft = 0.35) {
  const s = new Array(16); let top = 0; for (let i = 0; i < 16; i++) { let v = 0; for (let h = 1; h <= parts.length; h++) v += parts[h - 1] * Math.sin(TAU * h * (i + 0.5) / 16 + 0.25 * h * h); s[i] = v; top = Math.max(top, Math.abs(v)); } let mean = 0; for (let i = 0; i < 16; i++) { s[i] = Math.round(s[i] / top * 9) / 9; mean += s[i] / 16; }
  for (let i = 0; i < SIZE; i++) { const x = i / SIZE * 16, k = x | 0, t = Math.max(0, (x - k - 1 + soft) / soft), u = t * t * (3 - 2 * t); re[i] = s[k] * (1 - u) + s[(k + 1) & 15] * u - mean; im[i] = 0; } F.run(re, im); let e = 0; for (let h = 1; h <= MOST; h++) { ca[h] = 2 * re[h] / SIZE; cb[h] = 2 * im[h] / SIZE; e += (ca[h] ** 2 + cb[h] ** 2) / 2; }
  const w = new Wave(SIZE, MOST); w.build(ca, cb, F, re, im, 0.25 / Math.sqrt(e)); return w;
}

/**
 * a, b: the two waves; al, bl: how loud; ra, rb: their pitch against the key; apart: cents between them; ea, eb: [seconds up, seconds falling, what stays];
 * cut: filter in Hz at middle C; q; sweep: octaves it opens by itself, over up s and back over down s; follow: how far it goes with the key;
 * puff: [strength, Hz, seconds, what stays]; click; wob: own tremble [cents, times a second, seconds before it comes]; shake: own loudness tremble [how much, speed];
 * scoop: starts so many half tones away and gets there in the seconds after it; eq: the body, bells [Hz, dB, q]; bite: overdrive; rel: seconds after letting go
 */
const S = (a, b, o) => ({ wa: chip(a, o.soft), wb: chip(b, o.soft), al: 1, bl: 0.5, ra: 1, rb: 1, apart: 0, cut: 3500, q: 0.7, sweep: 0, up: 0.01, down: 0.2, follow: 0.4, puff: null, click: 0, wob: null, shake: null, scoop: null, eq: [], bite: 0, rel: 0.045, strike: false, gain: 1, ...o });
const saw = (n, p) => Array.from({ length: n }, (_, i) => 1 / (i + 1) ** p);
const SOUNDS = {
  ORGAN: S([1, 0.7, 0.9, 0.35, 0, 0.3], [1, 0, 0.35, 0, 0, 0], { rb: 2, bl: 0.55, ea: [0.004, 1, 1], eb: [0.004, 1, 1], cut: 3600, click: 0.35, shake: [0.1, 6.4], eq: [[700, 3, 0.8]], gain: 0.8 }),
  FLUTE: S([1, 0.24, 0.1, 0.03], [0, 1, 0.5, 0.2], { bl: 0.3, ea: [0.065, 1, 1], eb: [0.02, 0.12, 0.12], cut: 2900, sweep: 0.5, up: 0.06, down: 0.3, puff: [0.7, 1700, 0.07, 0.13], wob: [13, 5.1, 0.45], scoop: [-0.35, 0.03], eq: [[900, 2, 0.8]], gain: 1.25 }),
  TRUMPET: S([1, 0.95, 0.9, 0.8, 0.65, 0.5, 0.35, 0.25], saw(8, 0.35), { bl: 0.35, ea: [0.035, 0.25, 0.82], eb: [0.06, 0.4, 0.55], cut: 1250, sweep: 2.1, up: 0.05, down: 0.13, follow: 0.55, wob: [9, 5.4, 0.55], scoop: [-0.7, 0.022], eq: [[1250, 5, 1.1]], gain: 0.9 }),
  OBOE: S([0.16, 0.4, 1, 1, 0.4, 0.2, 0.3, 0.15], [0.2, 1, 0.4, 0.8, 0.2], { bl: 0.3, ea: [0.03, 0.3, 0.9], eb: [0.05, 0.6, 0.6], cut: 2600, follow: 0.05, wob: [14, 5.6, 0.35], scoop: [-0.3, 0.02], eq: [[1120, 9, 2.4], [380, -6, 0.9], [2300, 3, 1.5]], gain: 0.85 }),
  VIOLIN: S(saw(8, 0.75), saw(8, 0.95), { bl: 0.8, apart: 9, ea: [0.11, 0.5, 0.95], eb: [0.16, 0.5, 0.95], cut: 3300, sweep: 0.4, up: 0.15, down: 0.6, puff: [0.16, 2100, 0.09, 0.05], wob: [19, 5.9, 0.28], eq: [[480, 4, 1.8], [1900, 4, 1.4], [820, -3, 1.6]], rel: 0.11, gain: 0.78 }),
  'PIPE ORGAN': S([1, 0.15, 0.4, 0.05], [1, 0.8, 0.15, 0.6], { ra: 0.5, rb: 2, bl: 0.75, apart: 5, ea: [0.05, 1, 1], eb: [0.035, 1, 1], cut: 4200, follow: 0.25, puff: [0.45, 1900, 0.05, 0.03], eq: [[260, 3, 0.8]], rel: 0.22, gain: 0.95 }),
  CLARINET: S([1, 0.03, 0.72, 0.05, 0.42, 0.06, 0.18], [1, 0, 0.3, 0.1], { bl: 0.35, ea: [0.04, 1, 1], eb: [0.07, 0.4, 0.4], cut: 1900, sweep: 0.35, up: 0.05, down: 0.3, puff: [0.12, 1400, 0.05, 0.03], wob: [4, 4.8, 0.6], eq: [[1400, 3, 1.4], [300, 2, 0.8]], gain: 0.92 }),
  HORN: S([1, 0.75, 0.45, 0.25, 0.12, 0.06], [1, 0.4, 0.1], { bl: 0.6, apart: 6, ea: [0.09, 0.6, 0.85], eb: [0.13, 0.6, 0.95], cut: 720, sweep: 1.0, up: 0.1, down: 0.35, follow: 0.6, scoop: [-0.5, 0.045], eq: [[340, 5, 1.1]], rel: 0.12, gain: 1.05 }),
  ACCORDION: S([0.5, 1, 0.12, 0.95, 0.1, 0.7, 0.08, 0.5], [0.9, 0.9, 0.8, 0.5, 0.4, 0.2], { ra: 0.5, bl: 0.9, apart: 21, ea: [0.05, 1, 1], eb: [0.06, 1, 1], cut: 2300, follow: 0.15, puff: [0.1, 1600, 0.05, 0.06], eq: [[620, 4, 1.2], [1400, 3, 1]], rel: 0.07, gain: 0.72 }),
  CELLO: S(saw(8, 0.85), [1, 0.7, 0.3, 0.2], { rb: 0.5, bl: 0.5, ea: [0.09, 0.6, 0.95], eb: [0.12, 0.8, 0.8], cut: 1250, sweep: 0.5, up: 0.12, down: 0.5, puff: [0.2, 900, 0.1, 0.05], wob: [21, 5.0, 0.4], eq: [[210, 5, 1.6], [640, 5, 1.8], [1300, 3, 1.5]], rel: 0.13, gain: 0.85 }),
  PIANO: S([1, 0.6, 0.35, 0.22, 0.12, 0.08], [0.4, 0.8, 1, 0.8, 0.6, 0.5, 0.35], { bl: 0.75, apart: 3, ea: [0.002, 2.1, 0], eb: [0.0015, 0.22, 0.04], cut: 1700, sweep: 1.5, up: 0.002, down: 0.35, follow: 0.6, click: 0.5, eq: [[180, 2, 0.9]], rel: 0.09, gain: 1.45 }),
  HARPSICHORD: S(saw(8, 0.15), saw(8, 0.3), { rb: 2, bl: 0.5, ea: [0.0015, 1.3, 0], eb: [0.0015, 0.7, 0], cut: 2700, sweep: 0.5, up: 0.002, down: 0.2, follow: 0.1, click: 0.75, eq: [[300, -4, 0.8], [1500, 3, 0.9]], rel: 0.06, gain: 1.15 }),
  CELESTA: S([1, 0.05, 0, 0.12], [1], { rb: 3, bl: 0.32, ea: [0.002, 1.3, 0], eb: [0.0015, 0.16, 0], cut: 3600, click: 0.4, eq: [[520, 2, 0.9]], rel: 0.35, soft: 0.8, gain: 1.45 }),
  MANDOLIN: S([1, 0.9, 0.7, 0.55, 0.4, 0.3, 0.2], [0.5, 1, 0.9, 0.7, 0.4], { bl: 0.7, apart: 11, ea: [0.002, 0.3, 0], eb: [0.0015, 0.07, 0.1], cut: 2800, sweep: 0.6, up: 0.002, down: 0.06, click: 0.4, strike: true, eq: [[420, 4, 1.6], [1150, 3, 1.5]], rel: 0.1, gain: 1.35 }),
  FUNNY: S(saw(8, 0.5), saw(8, 0.7), { rb: 0.5, bl: 0.7, ea: [0.003, 0.5, 0.35], eb: [0.003, 0.3, 0.3], cut: 330, q: 4.5, sweep: 2.5, up: 0.05, down: 0.13, scoop: [4, 0.03], eq: [[900, 2, 0.8]], rel: 0.06, gain: 1.15 }),
  'ELEC. PIANO': S([1, 0.12, 0.04], [0.15, 1, 0.25, 0.7], { bl: 0.5, ea: [0.002, 2.4, 0], eb: [0.0015, 0.42, 0.03], cut: 2600, follow: 0.3, click: 0.25, shake: [0.16, 5.2], bite: 0.9, eq: [[330, 2, 0.9], [1300, 2, 0.9]], rel: 0.12, soft: 0.7, gain: 1.25 }),
  VIBRAPHONE: S([1, 0.02], [1], { rb: 4, bl: 0.28, ea: [0.003, 3.4, 0], eb: [0.002, 0.11, 0], cut: 2400, click: 0.2, shake: [0.5, 5.6], eq: [[420, 2, 0.8]], rel: 0.5, soft: 1, gain: 1.5 }),
  HARP: S([1, 0.5, 0.2, 0.12, 0.05], [0.6, 1, 0.9, 0.6, 0.4], { bl: 0.5, ea: [0.002, 1.1, 0], eb: [0.0015, 0.06, 0], cut: 1300, sweep: 1.6, up: 0.002, down: 0.12, follow: 0.5, click: 0.35, eq: [[260, 4, 1.2], [560, 2, 1.2]], rel: 0.6, gain: 1.4 }),
  'ELEC. GUITAR': S([0.8, 1, 0.75, 0.5, 0.5, 0.35, 0.3], [1, 0.4, 1, 0.3, 0.6], { bl: 0.55, apart: 4, ea: [0.002, 1.7, 0], eb: [0.002, 0.35, 0.05], cut: 1250, sweep: 1.3, up: 0.004, down: 0.22, click: 0.7, wob: [8, 5.5, 0.7], bite: 2.6, eq: [[560, 5, 1.2], [1700, 2, 1.2]], rel: 0.06, gain: 1.05 }),
  COSMIC: S([1, 0.6, 0.5, 0.4, 0.3, 0.25], [1, 0.3, 0.7, 0.2, 0.4], { rb: 1.5, bl: 0.5, apart: 13, ea: [0.12, 1, 1], eb: [0.4, 1.6, 0.6], cut: 420, q: 3, sweep: 2.4, up: 0.75, down: 1.5, wob: [11, 4.2, 0.1], shake: [0.18, 2.1], eq: [], rel: 0.4, gain: 0.95 }),
};
const LIST = TONES.map((n) => SOUNDS[n]);

class KeyVoice extends Voice {
  constructor(sr, shared, i) { super(); this.sr = sr; this.s = shared; this.f = new Svf(sr, 2000, 0.7); this.air = new Svf(sr, 1500, 0.8); this.noise = new Noise(211 + 37 * i); this.p = 0; this.q = 0; this.clear(); }
  clear() { this.f.clear(); this.air.clear(); this.a = this.b = this.va = this.vb = this.sa = this.sb = 0; this.up = true; this.sweep = 0; this.opening = true; this.t = 0; this.level = 1; this.click = 0; this.puff = 0; this.hiss = 0; this.dt = 0; }
  begin(pitch, vel) { this.clear(); this.pitch = pitch; this.vel = vel; this.p = 0.02; this.q = 0.31 * Math.abs(this.noise.next()); this.t = 0; this.click = this.s.tone.click * (0.4 + 0.6 * vel) * (this.s.late ? 0.2 : 1); this.start(); }
  start() { this.up = true; this.opening = true; const p = this.s.tone.puff; this.puff = p ? 1 : 0; }
  end() {}
  control() {
    const s = this.s, d = s.tone, { sr } = this, T = EVERY / sr; this.t += T; if (d.strike && s.strike && this.held && this.t > 0.05) { this.start(); this.click = d.click * 0.5; }
    // Two loudnesses: up fast, then down to what stays. The first switch lets the second wave live a different life, the second starts all softly.
    const [aUp, aFall, aStay] = d.ea, eb = d.eb, more = s.late ? 0.14 : 0; let [bUp, bFall, bStay] = eb; if (s.cross) { if (bStay < 0.5) { bStay = 0.75; bFall = 0.8; bUp += 0.1; } else { bStay = 0.05; bFall = 0.35; } } const stay = this.held ? 1 : 0;
    const near = (v, goal, t) => v + (goal - v) * (1 - Math.exp(-T / t)), rise = aUp + more; if (this.up) { this.a = near(this.a, 1.25, rise * 0.62 + 0.0003); if (this.a >= 1) { this.a = 1; this.up = false; } } else this.a = near(this.a, aStay > 0 ? aStay : 0, aFall * 0.42); this.b = this.up && this.t < bUp + more || (this.up && bUp < aUp) ? near(this.b, 1.25, (bUp + more) * 0.62 + 0.0003) : near(this.b, bStay * (aStay > 0 ? 1 : this.a), bFall * 0.42); if (this.b > 1) this.b = 1;
    if (!stay) { const far = (s.reverb ? Math.max(0.5, d.rel) : s.long ? Math.max(0.9, d.rel) : d.rel) * this.rel; this.level *= Math.exp(-(s.long || s.reverb ? 3 : 4.6) * T / far); if (this.level < 2e-4) this.on = false; } if (aStay === 0 && this.a < 1.5e-4 && !d.strike) this.on = false;
    if (this.opening) { this.sweep = near(this.sweep, 1.2, d.up * 0.55 + more * 0.5 + 0.0002); if (this.sweep >= 1) { this.sweep = 1; this.opening = false; } } else this.sweep = near(this.sweep, aStay > 0 ? 0.3 : 0, d.down * 0.6);
    let cents = s.semis * 100; if (d.wob) cents += d.wob[0] * Math.max(0, Math.min(1, (this.t - d.wob[2]) / 0.3)) * Math.sin(TAU * d.wob[1] * this.t + this.key); if (d.scoop) cents += 100 * d.scoop[0] * Math.exp(-this.t / d.scoop[1]); const f = hz(this.pitch + cents / 100), dt = f / sr; this.d = Math.min(0.24, dt * d.ra); this.e = Math.min(0.24, dt * d.rb * Math.pow(2, (d.apart + (s.cross ? 7 : 0)) / 1200)); this.ta = d.wa.level(this.d); this.tb = d.wb.level(this.e);
    this.f.set(Math.min(12000, Math.max(120, d.cut * Math.pow(2, d.follow * (this.pitch - 60) / 12 + d.sweep * this.sweep + 0.5 * (this.vel - 0.8)))), d.q); if (d.puff) { this.air.set(d.puff[1] * Math.pow(2, 0.3 * (this.pitch - 60) / 12), 0.8); this.puff = near(this.puff, 0, d.puff[2] * 0.6); this.hiss = d.puff[0] * (this.puff + d.puff[3]) * Math.min(1, this.t / 0.006); } else this.hiss = 0;
    const g = 0.5 * d.gain * (0.62 + 0.38 * this.vel) * this.level * (d.shake ? 1 - d.shake[0] * (0.5 + 0.5 * Math.sin(TAU * d.shake[1] * s.clock)) : 1) / (1 + 0.45 * d.bl), wa = this.a * d.al * g, wb = this.b * d.bl * g; this.sa = (wa - this.va) / EVERY; this.sb = (wb - this.vb) / EVERY; this.g = g; this.bite = d.bite;
  }
  run(buf, n) {
    const { ta, tb, f, air, noise, bite } = this, thr = this.s.clickFall; let { p, q, va, vb, click } = this, h = this.hiss * this.g * 0.5;
    for (let i = 0; i < n; i++) {
      p += this.d; if (p >= 1) p -= 1; q += this.e; if (q >= 1) q -= 1; va += this.sa; vb += this.sb; const x = p * SIZE, j = x | 0, y = q * SIZE, k = y | 0; let v = (ta[j] + (ta[j + 1] - ta[j]) * (x - j)) * va + (tb[k] + (tb[k + 1] - tb[k]) * (y - k)) * vb;
      if (h > 1e-6 || click > 1e-4) { const w = noise.next(); if (h > 1e-6) { air.run(w * h); v += air.band; } if (click > 1e-4) { v += w * click * 0.1 * this.g; click *= thr; } } f.run(v); v = f.low; if (bite > 0) { const u = v * bite * 6; v = u / (1 + Math.abs(u)) / 6 * (0.5 + 0.5 / bite) * 1.5; } buf[i] += v;
    }
    this.p = p; this.q = q; this.va = va; this.vb = vb; this.click = click;
  }
}

// ---- The band ----
const BASSES = [[chip([1, 0.5, 0.25, 0.12]), 820, 1.5, 0.55, 0.75], [chip(saw(8, 0.9)), 600, 2.3, 0.4, 0.5], [chip([1, 0, 0.4, 0, 0.22]), 950, 1.2, 0.7, 0.8], [chip([0.8, 1, 0.7, 0.5, 0.3]), 1000, 2.0, 0.22, 0.25]]; // wave, filter, opens, seconds, stays
const CHORDS = [[chip([1, 0.6, 0.5, 0.2, 0.15]), 2600, 0.1, 0.5], [chip(saw(8, 0.45)), 2100, 0.06, 0.3], [chip([1, 0, 0.6, 0, 0.35]), 2500, 0.07, 0.45], [chip([1, 0.7, 0.35, 0.3, 0.1]), 1900, 0.8, 0.85]];
const PLUCK = chip([1, 0.55, 0.3, 0.2, 0.08], 0.6), AIR = chip([1, 0, 0.3], 0.8);

class Player {
  constructor(sr) { this.sr = sr; this.f = new Svf(sr, 1000, 0.8); this.stop(); }
  stop() { this.on = false; this.held = false; this.key = -1; this.pitch = 60; this.vel = 1; this.age = 0; this.p = 0; this.v = 0; this.s = 0; this.e = 0; this.up = false; this.t = 0; this.f.clear(); }
  start(key, pitch, vel) { if (this.v < 1e-3) { this.p = 0; this.f.clear(); } this.on = true; this.held = true; this.key = key; this.pitch = pitch; this.vel = vel; this.up = true; this.t = 0; }
  /** up, fall in seconds, stay 0..1, off in seconds, open in octaves on top of cut. */
  control(wave, semis, up, fallS, stay, off, cut, open, q) { // cut in Hz
    if (!this.on) return; const T = EVERY / this.sr; this.t += T; const near = (goal, t) => { this.e += (goal - this.e) * (1 - Math.exp(-T / t)); }; if (this.up && this.held) { near(1.3, up); if (this.e >= 1) { this.e = 1; this.up = false; } } else if (this.held) near(stay, fallS); else near(0, off); if (!this.held && this.e < 1e-4) { this.on = false; }
    const dt = this.dt = Math.min(0.2, hz(this.pitch + semis) / this.sr); this.w = wave.level(dt); this.f.set(Math.min(9000, cut * Math.pow(2, open * this.e * (0.4 + 0.6 * this.vel) + 0.3 * (this.pitch - 60) / 12)), q); this.s = (this.e * (0.35 + 0.65 * this.vel) - this.v) / EVERY;
  }
  next() { this.p += this.dt; if (this.p >= 1) this.p -= 1; const x = this.p * SIZE, j = x | 0; this.v += this.s; this.f.run((this.w[j] + (this.w[j + 1] - this.w[j]) * (x - j)) * this.v); return this.f.low; }
}

/** A skin: a tone that falls a little and fades. */
class Skin {
  constructor(sr, from, to, bend, long) { this.sr = sr; this.from = from; this.to = to; this.kb = fall(bend, sr); this.kv = fall(long, sr); this.clear(); }
  clear() { this.v = 0; this.b = 0; this.p = 0; this.a = 0; }
  hit(v) { if (this.a < 0.02) this.p = 0; this.v = v; this.b = 1; }
  next() { if (this.v < 1e-5) { this.v = 0; this.a = this.a > 1e-6 ? this.a * 0.99 : 0; return Math.sin(this.p) * this.a; } this.a += (this.v - this.a) * 0.03; this.v *= this.kv; this.b *= this.kb; this.p += TAU * (this.to + (this.from - this.to) * this.b) / this.sr; if (this.p > TAU) this.p -= TAU; return Math.sin(this.p) * this.a; }
}

class Combo {
  constructor(sr) {
    this.sr = sr; this.bass = new Player(sr); this.sub = 0; this.chord = Array.from({ length: 4 }, () => new Player(sr)); this.arp = [new Player(sr), new Player(sr), new Player(sr)]; this.all = [this.bass, ...this.chord, ...this.arp]; this.count = 0;
    this.kick = new Skin(sr, 175, 61, 0.014, 0.075); this.body = new Skin(sr, 260, 185, 0.012, 0.04); this.high = new Skin(sr, 380, 318, 0.02, 0.065); this.low = new Skin(sr, 262, 208, 0.025, 0.095); this.woodA = new Skin(sr, 1240, 1180, 0.004, 0.013); this.woodB = new Skin(sr, 1760, 1700, 0.004, 0.008); this.skins = [this.kick, this.body, this.high, this.low, this.woodA, this.woodB];
    this.n = [new Noise(17), new Noise(29), new Noise(43)]; this.snF = new Svf(sr, 2300, 0.55); this.hatF = [new Svf(sr, 6200, 0.7), new Svf(sr, 6500, 0.7)]; this.hatG = [new OnePole(sr, 10500), new OnePole(sr, 10500)]; this.tapF = new Svf(sr, 1500, 0.7);
    this.sn = 0; this.ht = 0; this.cy = 0; this.tap = 0; this.dS = fall(0.05, sr); this.dH = fall(0.017, sr); this.dC = fall(0.13, sr); this.dT = fall(0.003, sr); this.drumsOn = false;
  }
  noteOn(pitch, vel) {
    const part = partOf(pitch), p = pitch - part * 128; if (part === 4) { this.drum(Math.round(p), vel); return; } if (part === 1) { this.bass.start(pitch, p, vel); return; }
    const row = part === 3 ? this.arp : this.chord; let o = row.find((c) => c.key === pitch && c.on); if (!o) { o = row[0]; for (const c of row) if ((c.held ? 9 : 0) + (c.on ? c.v : -1) < (o.held ? 9 : 0) + (o.on ? o.v : -1) || (c.held && o.held && c.age < o.age)) o = c; } o.start(pitch, p, vel); o.age = ++this.count;
  }
  noteOff(pitch) { for (const o of this.all) if (o.key === pitch) o.held = false; }
  drum(n, k) {
    k = k * (0.4 + 0.6 * k); if (n === 36) { this.kick.hit(1.05 * k); this.tap = Math.max(this.tap, 0.6 * k); } else if (n === 38) { this.body.hit(0.42 * k); this.sn = Math.max(this.sn, k); this.tap = Math.max(this.tap, 0.4 * k); } else if (n === 42) { this.ht = Math.max(this.ht, k); this.cy *= 0.3; } else if (n === 49) this.cy = Math.max(this.cy, k); else if (n === 62) { this.high.hit(0.5 * k); this.tap = Math.max(this.tap, 0.35 * k); } else if (n === 64) { this.low.hit(0.58 * k); this.tap = Math.max(this.tap, 0.3 * k); } else if (n === 75) { this.woodA.hit(0.36 * k); this.woodB.hit(0.16 * k); } else return; this.drumsOn = true;
  }
  stop() { for (const o of this.all) o.stop(); for (const s of this.skins) s.clear(); this.sn = this.ht = this.cy = this.tap = 0; this.drumsOn = false; for (const f of [this.snF, this.tapF, ...this.hatF, ...this.hatG]) f.clear(); }
  sounding() { let n = 0; for (const o of this.all) if (o.on) n++; if (this.drumsOn) { let e = this.sn + this.ht + this.cy + this.tap; for (const s of this.skins) e += s.v + s.a; if (e > 3e-5) n++; else this.drumsOn = false; } return n; }
  control(now, semis) {
    const [bw, bc, bo, bf, bs] = BASSES[now.bassKind], [cw, cc, cf, cs] = CHORDS[now.chordKind], bell = now.arpKind === 3; this.bass.control(bw, semis, 0.0022, bf * 0.35, bs * 0.7, 0.018, bc, bo, 1.1); for (const o of this.chord) o.control(cw, semis, now.chordKind === 3 ? 0.02 : 0.003, cf, cs, 0.035, cc, 0.7, 0.7); for (const o of this.arp) o.control(bell ? AIR : PLUCK, semis, 0.002, bell ? 0.32 : 0.13, 0, bell ? 0.2 : 0.09, 900, 1.5, 0.8);
  }
  /** Adds the tuned players: bass in the middle, chords a little left, arpeggio a little right. */
  tones(L, R, n, g) {
    if (this.bass.on) for (let i = 0; i < n; i++) { const v = this.bass.next() * 1.9 * g; L[i] += v; R[i] += v; }
    this.chord.forEach((o, k) => { if (!o.on) return; const l = [1.25, 1.1, 0.85, 0.65][k] * 0.6 * g, r = 1.2 * g - l; for (let i = 0; i < n; i++) { const v = o.next(); L[i] += v * l; R[i] += v * r; } }); this.arp.forEach((o, k) => { if (!o.on) return; const r = [1.25, 0.8, 1.1][k] * 1.0 * g, l = 2 * g - r; for (let i = 0; i < n; i++) { const v = o.next(); L[i] += v * l; R[i] += v * r; } });
  }
  drums(L, R, n, g) {
    if (!this.drumsOn) return; const [na, nb, nc] = this.n, [ha, hb] = this.hatF, [ga, gb] = this.hatG;
    for (let i = 0; i < n; i++) {
      this.sn *= this.dS; this.ht *= this.dH; this.cy *= this.dC; this.tap *= this.dT; const x = na.next(), y = nb.next(), h = this.ht * 0.3 + this.cy * 0.19; this.snF.run(nc.next() * this.sn); this.tapF.run(x * this.tap); ha.run(x * h); hb.run(y * h);
      const m = this.kick.next() * 1.0 + this.body.next() + this.snF.band * 0.62 + this.tapF.band * 0.55, u = this.high.next(), w = this.low.next(), c = this.woodA.next() + this.woodB.next(); L[i] += (m + u * 1.15 + w * 0.85 + c * 0.8 + ga.low(ha.high) * 1.0) * g; R[i] += (m + u * 0.85 + w * 1.15 + c * 1.2 + gb.low(hb.high) * 1.0) * g;
    }
  }
}

export class HomeKeys2 extends PolySynth {
  constructor(id, sampleRate) {
    const sr = sampleRate, shared = { tone: LIST[0], semis: 0, strike: false, reverb: false, long: false, cross: false, late: false, clock: 0, clickFall: fall(0.0022, sr) }; let k = 0;
    super(id, sr, KNOBS, { limit: 8, spare: 3, over: 1, mono: true, shared, make: () => new KeyVoice(sr, shared, k++) }); this.players = new Combo(sr); this.body = [new Tone(sr), new Tone(sr), new Tone(sr)]; this.box = [new Tone(sr), new Tone(sr), new Tone(sr), new Tone(sr)]; this.box[0].set('cut', 80, 0, 0.9); this.box[1].set('bell', 190, 2.5, 0.8); this.box[2].set('bell', 1550, 2, 0.7); this.box[3].set('top', 8200, 0, 0.7);
    this.drive = [new Drive(sr), new Drive(sr)]; for (const d of this.drive) { d.set(3.5, 0.12, 1); d.clear(); } this.space = new Space(sr, { size: 0.62, time: 1.7, wait: 9, low: 260, high: 3600, dark: 2600, early: 0.5, sway: 6 }); this.kl = new Float64Array(EVERY); this.kr = new Float64Array(EVERY); this.wet = 0; this.beat = 0; this.since = 0; this.bandLevel = 0; this.drumLevel = 0; this.rest = 0; this.wasTone = null; this.lag = new Float64Array(1024); this.li = 0; this.lp = 0; this.snap();
  }
  noteOn(pitch, vel, pan, rel, slide, semis) {
    if (!Number.isFinite(pitch)) return; if (partOf(pitch) === 0) { if (!this.voices.some((v) => v.on && v.held)) this.since = 0; super.noteOn(pitch, vel, pan, rel, slide, semis); } else { this.wake(); this.players.noteOn(pitch, Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8); this.players.control(this.now, this.now.tune); }
  }
  noteOff(pitch) { if (partOf(pitch) === 0) super.noteOff(pitch); else this.players.noteOff(pitch); }
  sounding() { return super.sounding() + this.players.sounding(); }
  snap() { super.snap(); this.bandLevel = this.now.band ** 2; this.drumLevel = this.now.drums ** 2; }
  settle() {
    const n = this.now, s = this.s, T = EVERY / this.sr, t = LIST[n.tone] || LIST[0]; s.tone = t; if (t !== this.wasTone) { this.wasTone = t; this.body.forEach((b, i) => { const e = t.eq[i]; if (e) b.set('bell', e[0], e[1], e[2]); else b.set('bell', 1000, 0, 1); }); }
    s.clock += T; this.beat += 12.7 * T; s.strike = this.beat >= 1; if (s.strike) this.beat -= 1; this.since += T; const deep = n.vibrato === 0 ? 0 : n.vibrato === 1 ? 0.16 : 0.24 * Math.max(0, Math.min(1, (this.since - 0.45) / 0.35)); s.semis = n.tune + deep * Math.sin(TAU * 6.1 * s.clock);
    s.cross = n.change1 === 1; s.late = n.change2 === 1; s.reverb = n.sustain === 2; s.long = n.sustain === 1; this.players.control(n, n.tune); this.bandLevel += (n.band * n.band - this.bandLevel) * 0.05; this.drumLevel += (n.drums * n.drums - this.drumLevel) * 0.05;
  }
  finish(n) {
    const { kl, kr, outL: L, outR: R, mixL: x } = this, a = kl.subarray(0, n), b = kr.subarray(0, n);
    // The keys: one voice in the middle; a very short second path, turned round on one side, gives it a little air.
    for (let i = 0; i < n; i++) { this.li = (this.li + 1) & 1023; this.lag[this.li] = x[i]; this.lp += 0.2 * (this.lag[(this.li - 530) & 1023] - this.lp); const w = this.lp * 0.22; a[i] = x[i] + w; b[i] = x[i] - w; } for (const t of this.body) t.run(a, b, n);
    const goal = this.now.sustain === 2 ? 0.34 : 0; for (let i = 0; i < n; i++) { L[i] = a[i]; R[i] = b[i]; } this.players.tones(L, R, n, this.bandLevel * 0.62); this.players.drums(L, R, n, this.drumLevel * 0.74); for (const t of this.box) t.run(L, R, n);
    for (let i = 0; i < n; i++) { L[i] = this.drive[0].next(L[i] * 1.15); R[i] = this.drive[1].next(R[i] * 1.15); }
    if (goal > 0 || this.wet > 1e-4) { for (let i = 0; i < n; i++) { this.wet += (goal - this.wet) * 0.0005; a[i] *= this.wet; b[i] *= this.wet; } this.space.run(a, b, L, R, n); } let r = this.rest; for (let i = 0; i < n; i++) r = Math.max(Math.abs(L[i]), Math.abs(R[i]), r * 0.9995); this.rest = r;
  }
  tail() { return this.rest > 2e-5; }
  clear() { this.players.stop(); for (const f of [...this.body, ...this.box, ...this.drive]) f.clear(); this.lag.fill(0); this.lp = 0; if (this.wet > 0) this.space.clear(); this.rest = 0; }
}
