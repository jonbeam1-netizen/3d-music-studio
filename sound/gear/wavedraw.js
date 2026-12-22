// The wave drawing board: four drawn waves in the corners of a square, the note plays what lies at one point between
// them. Then a warm filter. A drawing becomes a table without false tones each time it changes. All numbers [E].
import { STEP } from '../dsp/gearBase.js';
import { Drive } from '../dsp/desk.js';
import { hz } from '../dsp/mono.js';
import { Noise, OnePole } from '../dsp/parts.js';
import { PolyGear, Shape, Tone } from '../dsp/polyGear.js';
import { Fourier, Wave } from '../dsp/tables.js';
import { attackTime, fallTime } from './chordSynth.js';
import { NEW_GEAR, POINTS } from './newGear.js';
export const KNOBS = NEW_GEAR.wavedraw.knobs, PRESETS = NEW_GEAR.wavedraw.sounds;

const SIZE = 1024, MOST = 250, TAU = 2 * Math.PI, NAMES = ['drawA', 'drawB', 'drawC', 'drawD'], PLACES = [[0], [-0.55, 0.55], [-0.8, 0.27, -0.27, 0.8]], TUNES = [[0], [-0.5, 0.5], [-0.9, 0.33, -0.31, 1]];
const F = new Fourier(SIZE), re = new Float64Array(SIZE), im = new Float64Array(SIZE), ca = new Float64Array(MOST + 1), cb = new Float64Array(MOST + 1);
/** A drawing into a table: straight lines between its points, no standing offset, an even loudness (a nearly flat line stays quiet). */
function fill(wave, points) {
  let mean = 0, e = 0; for (let i = 0; i < SIZE; i++) { const x = i * POINTS / SIZE, k = Math.floor(x), t = x - k; re[i] = points[k] * (1 - t) + points[(k + 1) % POINTS] * t; im[i] = 0; mean += re[i]; } mean /= SIZE; for (let i = 0; i < SIZE; i++) e += (re[i] - mean) ** 2;
  const g = 0.25 / Math.max(0.1, Math.sqrt(e / SIZE)); F.run(re, im); for (let h = 1; h <= MOST; h++) { ca[h] = 2 * re[h] / SIZE; cb[h] = 2 * im[h] / SIZE; } wave.build(ca, cb, F, re, im, g);
}
/** Where the point between the drawings is at a moment, for the panel's light: [x, y]. t: seconds, note: seconds since the note began. */
export function pointAt(p, t, note = 0) {
  const s = p.moveSize, f = 0.05 * Math.pow(240, p.moveSpeed); let x = p.x, y = p.y; if (p.move === 1) { x += 0.5 * s * Math.sin(TAU * f * t); y += 0.25 * s * Math.sin(TAU * f * t * 0.5 + 1); } else if (p.move === 2) { x += 0.5 * s * Math.cos(TAU * f * t); y += 0.5 * s * Math.sin(TAU * f * t); }
  else if (p.move === 3) { const e = s * (1 - Math.exp(-note / (3 * Math.pow(0.008, p.moveSpeed)))); x += (x < 0.5 ? 1 : -1) * e; y += (y < 0.5 ? 1 : -1) * e * 0.8; } else if (p.move === 4) { x += 0.5 * s * (Math.sin(TAU * f * t * 0.71) + Math.sin(TAU * f * t * 0.43 + 2)) * 0.7; y += 0.5 * s * (Math.sin(TAU * f * t * 0.57 + 1) + Math.sin(TAU * f * t * 0.31 + 4)) * 0.7; }
  return [Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y))];
}

class Drawn extends Tone {
  constructor(i, sr) { super(); this.i = i; this.sr = sr; this.p = new Float64Array(4); this.dt = new Float64Array(4); this.sp = 0; this.w = new Float64Array(4); this.w1 = new Float64Array(4); this.dw = new Float64Array(4); this.tabs = [null, null, null, null]; this.shape = new Shape(sr); this.z = new Float64Array(8); this.dice = new Noise(500 + i * 77); this.count = 1; }
  clear() { this.z.fill(0); this.shape.v = 0; this.shape.stage = 0; this.g = -1; }
  begin(pitch, vel, from) { this.goal = pitch; this.pitch = from; this.vel = vel; this.clear(); this.shape.stage = 1; this.t = 0; this.fresh = true; for (let k = 0; k < 4; k++) this.p[k] = (Math.abs(this.dice.next()) * 0.12 + k * 0.29) % 1; this.sp = 0; }
  end() { this.shape.stage = 0; }
  control(n, gear) {
    const { sr } = this, dt = STEP / sr; this.t += dt; this.pitch += (this.goal - this.pitch) * (n.glide < 0.01 || this.fresh && this.pitch === this.goal ? 1 : 1 - Math.exp(-dt / (0.006 + 0.35 * n.glide * n.glide)));
    const note = this.pitch + n.tune + (n.octave - 2) * 12, base = hz(note) / sr, twins = PLACES[n.twins].length, apart = 0.32 * n.apart * n.apart + 0.03 * n.apart; this.count = twins; this.places = PLACES[n.twins]; for (let k = 0; k < twins; k++) this.dt[k] = Math.min(0.3, base * Math.pow(2, TUNES[n.twins][k] * apart / 12)); this.sdt = base / 2; this.sub = 0.42 * n.sub * n.sub + 0.1 * n.sub;
    // One point between four drawings, as four strengths; the strengths glide.
    const [x, y] = pointAt(n, gear.clock + (n.move === 4 ? this.i * 0.6 : 0), this.t), w = this.w1; w[0] = (1 - x) * (1 - y); w[1] = x * (1 - y); w[2] = (1 - x) * y; w[3] = x * y;
    const k = this.bend = 0.5 - 0.42 * n.squash, steep = 0.5 / Math.min(k, 1 - k); for (let i = 0; i < 4; i++) { if (this.fresh) this.w[i] = w[i]; this.dw[i] = (w[i] - this.w[i]) / STEP; this.tabs[i] = gear.waves[i].level(base * steep * 1.01, 0.4); }
    // The old computer: so many steps a round, so many heights. High notes get fewer, so nothing folds back.
    this.old = n.old < 0.01 ? 0 : 1; if (this.old) { this.steps = Math.max(8, Math.round(Math.min(128 * Math.pow(2, -3 * n.old), 0.42 / base))); this.high = Math.pow(2, 6.5 - 4 * n.old); this.mixOld = Math.min(1, n.old * 5); }
    this.shape.set(attackTime(n.attack), fallTime(n.decay), n.sustain, Math.min(8, fallTime(n.release))); const e = this.shape.v, touch = n.touch * (1 - this.vel);
    const oct = Math.log2(95) + 7.6 * n.cutoff + 5 * n.amount * e * (1 - 0.6 * touch) + n.track * (note - 60) / 12 - 2 * touch, f = Math.min(sr * 0.42, Math.max(20, Math.pow(2, oct))), g = Math.tan(Math.PI * f / sr); if (this.g < 0) this.g = g; this.gs = (g - this.g) / STEP; this.k1 = 1.9 - 1.72 * Math.pow(n.resonance, 0.7); this.lv = Math.pow(1 - touch, 1.5) * (1 - 0.35 * n.resonance) * 1.25 / Math.sqrt(twins); this.fresh = false;
    if (this.shape.stage === 0 && e < 3e-5) this.on = false;
  }
  run(L, R, n) {
    const { p, dt, w, dw, z, count, places, bend, old, k1, sub } = this, [a, b, c, d] = this.tabs, w0 = this.w1; let { g, sp } = this; const up = 0.5 / bend, down = 0.5 / (1 - bend);
    for (let i = 0; i < n; i++) {
      w[0] += dw[0]; w[1] += dw[1]; w[2] += dw[2]; w[3] += dw[3]; let l = 0, r = 0;
      for (let j = 0; j < count; j++) {
        let q = p[j] + dt[j]; if (q >= 1) q -= 1; p[j] = q; const s = q < bend ? q * up : 0.5 + (q - bend) * down, x = s * SIZE, m = Math.min(SIZE - 1, x | 0), f = x - m; let v = w[0] * (a[m] + (a[m + 1] - a[m]) * f) + w[1] * (b[m] + (b[m + 1] - b[m]) * f) + w[2] * (c[m] + (c[m + 1] - c[m]) * f) + w[3] * (d[m] + (d[m + 1] - d[m]) * f);
        if (old) { const y = Math.floor(s * this.steps) / this.steps * SIZE | 0, o = Math.round((w[0] * a[y] + w[1] * b[y] + w[2] * c[y] + w[3] * d[y]) * this.high * 1.6) / (this.high * 1.6); v += (o - v) * this.mixOld; }
        const pan = places[j]; l += v * (1 - 0.7 * pan); r += v * (1 + 0.7 * pan);
      }
      if (sub > 0) { sp += this.sdt; if (sp >= 1) sp -= 1; const v = Math.sin(TAU * sp) * sub * Math.sqrt(count); l += v; r += v; }
      // Two filters in a row, the first one sings; what goes in is bent a little, like a warm wire.
      g += this.gs; const e = this.shape.next() * this.lv, d1 = 1 / (1 + g * (g + k1)), d2 = 1 / (1 + g * (g + 1.5));
      for (let side = 0; side < 2; side++) { const o = side * 4; let v = side ? r : l; v = v * 1.4; v = v / (1 + 0.25 * Math.abs(v)); let h = (v - (k1 + g) * z[o] - z[o + 1]) * d1, bp = g * h + z[o], lp = g * bp + z[o + 1]; z[o] = g * h + bp; z[o + 1] = g * bp + lp; if (z[o] > 1.5) z[o] = 1.5; else if (z[o] < -1.5) z[o] = -1.5; h = (lp - (1.5 + g) * z[o + 2] - z[o + 3]) * d2; bp = g * h + z[o + 2]; lp = g * bp + z[o + 3]; z[o + 2] = g * h + bp; z[o + 3] = g * bp + lp; if (side) R[i] += lp * e; else L[i] += lp * e; }
    }
    this.g = g; this.sp = sp; void w0;
  }
}

export class WaveDraw extends PolyGear {
  constructor(id, sr) {
    super(id, sr, 'wavedraw', { limit: 8, make: (i) => new Drawn(i, sr) }); this.clock = 0; this.dc = [new OnePole(sr, 18), new OnePole(sr, 18)]; this.drive = [new Drive(sr), new Drive(sr)]; for (const d of this.drive) { d.set(2.5, 0.12, 1); d.clear(); }
    this.waves = NAMES.map(() => new Wave(SIZE, MOST)); this.next = NAMES.map(() => new Wave(SIZE, MOST)); this.way = new Int16Array(4); NAMES.forEach((k, i) => { fill(this.waves[i], this.params[k]); }); this.snap(); this.settle();
  }
  /** A new drawing: at once in the silence, else the old wave melts into it within 40 ms. */
  drawn(id, v) { const i = NAMES.indexOf(id); if (!this.active) { fill(this.waves[i], v); this.way[i] = 0; } else { fill(this.next[i], v); this.way[i] = 90; } }
  shared() {
    this.clock += STEP / this.sr;
    for (let i = 0; i < 4; i++) if (this.way[i] > 0) { const last = --this.way[i] === 0, k = last ? 1 : 0.06; for (let l = 0; l < this.waves[i].levels; l++) { const a = this.waves[i].all[l], b = this.next[i].all[l]; for (let j = 0; j <= SIZE; j++) a[j] += (b[j] - a[j]) * k; } }
  }
  clearAll() { for (const f of [...this.dc, ...this.drive]) f.clear(); for (let i = 0; i < 4; i++) if (this.way[i] > 0) { for (let l = 0; l < this.waves[i].levels; l++) this.waves[i].all[l].set(this.next[i].all[l]); this.way[i] = 0; } }
  post(L, R, n) { const [a, b] = this.drive, [c, d] = this.dc; for (let i = 0; i < n; i++) { L[i] = c.high(a.next(L[i])); R[i] = d.high(b.next(R[i])); } }
}
