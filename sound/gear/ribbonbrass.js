// The ribbon brass synth: eight notes, two complete layers each (wave, low cut, singing filter, their own rise and fall),
// a hand that presses harder and a finger on a ribbon. The big slow brass of late-seventies stage synths is the idea; the
// numbers are all our own [E], the way it works is general knowledge.
import { STEP } from '../dsp/gearBase.js';
import { Drive } from '../dsp/desk.js';
import { hz } from '../dsp/mono.js';
import { Noise, OnePole } from '../dsp/parts.js';
import { PolyGear, Shape, Tone } from '../dsp/polyGear.js';
import { Osc } from '../dsp/waves.js';
import { attackTime, fallTime } from './chordSynth.js';
import { NEW_GEAR } from './newGear.js';
export const KNOBS = NEW_GEAR.ribbonbrass.knobs, PRESETS = NEW_GEAR.ribbonbrass.sounds;

const TAU = 2 * Math.PI, REACH = [2, 12, 24], WORDS = ['octave', 'saw', 'pulse', 'width', 'pure', 'noise', 'thin', 'cutoff', 'peak', 'sweep', 'rise', 'fall', 'attack', 'decay', 'sustain', 'release'];
const IDS = ['a', 'b'].map((p) => Object.fromEntries(WORDS.map((w) => [w, `${p}.${w}`])));

class Layer {
  constructor(sr, seed) { this.sr = sr; this.o = new Osc(seed * 0.37 % 1); this.o.saw = 0; this.sp = 0; this.loud = new Shape(sr); this.noise = new Noise(seed * 7919 + 5); this.h1 = 0; this.h2 = 0; this.l1 = 0; this.l2 = 0; this.g = -1; this.gs = 0; this.fe = 0; this.up = true; this.dt = 0; this.a = 0; this.as = 0; }
  clear() { this.h1 = this.h2 = this.l1 = this.l2 = 0; this.loud.v = 0; this.loud.stage = 0; this.g = -1; this.a = 0; }
  begin() { this.loud.stage = 1; this.fe = 0; this.up = true; this.dt = 0; }
  control(n, id, note, gear, vel, wander, weight) {
    const { sr } = this, T = STEP / sr, dt = Math.min(0.3, hz(note + (n[id.octave] - 2) * 12) / sr); this.ds = this.dt ? (dt - this.dt) / STEP : 0; if (!this.dt) this.dt = dt;
    this.o.saw = 0.5 * n[id.saw]; this.o.pulse = 0.42 * n[id.pulse]; this.o.width = 0.5 + 0.44 * n[id.width]; this.pure = 0.5 * n[id.pure]; this.hiss = 0.8 * n[id.noise] * n[id.noise];
    // The filter opens over RISE, then sinks back to a third: that is the bwaah.
    const rise = attackTime(n[id.rise]), fall = fallTime(n[id.fall]); if (this.up) { this.fe += (1.4 - this.fe) * (1 - Math.exp(-T / (rise * 0.8 + 0.001))); if (this.fe >= 1) { this.fe = 1; this.up = false; } } else this.fe += (0.34 - this.fe) * (1 - Math.exp(-3 * T / fall));
    this.loud.set(attackTime(n[id.attack]), fallTime(n[id.decay]), n[id.sustain], Math.min(8, fallTime(n[id.release]))); const soft = n.touch * (1 - vel);
    const oct = Math.log2(140) + 6.8 * n[id.cutoff] + 4.6 * n[id.sweep] * this.fe * (1 - 0.7 * soft) + 2.4 * (n.bright - 0.5) * 2 + 2.2 * n.pressBright * gear.press - 1.6 * soft + 0.55 * (note + (n[id.octave] - 2) * 12 - 60) / 12 + wander, f = Math.min(sr * 0.4, Math.max(30, Math.pow(2, oct))), g = Math.tan(Math.PI * f / sr); if (this.g < 0) this.g = g; this.gs = (g - this.g) / STEP;
    const res = n[id.peak]; this.k = 1.75 - 1.5 * Math.pow(res, 0.75); const thin = Math.min(9000, 20 * Math.pow(2, 6.6 * n[id.thin])); this.gh = Math.tan(Math.PI * thin / sr); this.dh = 1 / (1 + this.gh * (this.gh + 1.3));
    const a = weight * Math.pow(1 - soft, 1.3) * (1 + 0.9 * n.pressLoud * gear.press) * (1 - 0.3 * res) * 1.5; this.as = (a - this.a) / STEP;
  }
  get done() { return this.loud.stage === 0 && this.loud.v < 3e-5; }
  run(L, R, n, l, r) {
    const { o, k, gh, dh, pure, hiss } = this; let { h1, h2, l1, l2, g, sp, dt, a } = this;
    for (let i = 0; i < n; i++) {
      dt += this.ds; g += this.gs; a += this.as; let v = o.next(dt, -1); if (hiss > 0) v += this.noise.next() * hiss;
      let h = (v - (1.3 + gh) * h1 - h2) * dh, b = gh * h + h1, w = gh * b + h2; h1 = gh * h + b; h2 = gh * b + w; v = h * 1.3;
      v = v / (1 + 0.3 * Math.abs(v)); h = (v - (k + g) * l1 - l2) / (1 + g * (g + k)); b = g * h + l1; w = g * b + l2; l1 = g * h + b; l2 = g * b + w; if (l1 > 1.4) l1 = 1.4; else if (l1 < -1.4) l1 = -1.4;
      sp += dt; if (sp >= 1) sp -= 1; const y = (w + pure * Math.sin(TAU * sp)) * this.loud.next() * a; L[i] += y * l; R[i] += y * r;
    }
    this.h1 = h1; this.h2 = h2; this.l1 = l1; this.l2 = l2; this.g = g; this.sp = sp; this.dt = dt; this.a = a;
  }
}

class Brass extends Tone {
  constructor(i, sr) { super(); this.i = i; this.sr = sr; this.a = new Layer(sr, i * 2 + 1); this.b = new Layer(sr, i * 2 + 2); this.dice = new Noise(900 + i); this.w = 0; this.w2 = 0; this.pitch = 60; this.goal = 60; }
  clear() { this.a.clear(); this.b.clear(); }
  begin(pitch, vel, from) { this.clear(); this.goal = pitch; this.from = from; this.vel = vel; this.fresh = true; this.a.begin(); this.b.begin(); }
  end() { this.a.loud.stage = 0; this.b.loud.stage = 0; }
  control(n, gear) {
    const T = STEP / this.sr; if (this.fresh) { this.pitch = n.glide > 0.01 ? this.from : this.goal; this.fresh = false; } this.pitch += (this.goal - this.pitch) * (n.glide < 0.01 ? 1 : 1 - Math.exp(-T / (0.006 + 0.4 * n.glide * n.glide)));
    this.w += (this.dice.next() * 22 - this.w) * T * 0.9; this.w2 += (this.w - this.w2) * T * 4; const off = n.drift * (0.07 * this.w2 + 0.035 * Math.sin(this.i * 2.4)), note = this.pitch + n.tune + gear.bend + gear.shake + off, apart = 0.22 * n.apart * n.apart + 0.05 * n.apart, x = n.blend * Math.PI / 2;
    this.a.control(n, IDS[0], note - apart, gear, this.vel, 1.2 * off, Math.cos(x)); this.b.control(n, IDS[1], note + apart, gear, this.vel, -0.9 * off, Math.sin(x)); if (this.a.done && this.b.done) this.on = false;
  }
  run(L, R, n) { const p = 0.22 * Math.sin(this.i * 2.1); this.a.run(L, R, n, 1.2 - p, 0.8 + p); this.b.run(L, R, n, 0.8 - p, 1.2 + p); }
}

/** One machine heard three times through short delays that never stand still. */
class Hall {
  constructor(sr) { this.sr = sr; this.x = new Float64Array(4096); this.i = 0; this.p = 0; this.q = 0; this.wet = 0; this.slow = 0; this.fast = 0; this.trem = 0; this.top = [new OnePole(sr, 7500), new OnePole(sr, 7500)]; this.ups = 0; }
  clear() { this.x.fill(0); for (const t of this.top) t.clear(); }
  set(mode, depth) { this.goal = mode === 0 ? [0, 0, 0, 0] : mode === 1 ? [0.75 * depth, 0.0026 * depth, 0, 0] : mode === 2 ? [0.8 * depth, 0.0011 * depth, 0.00033 * depth, 0.1 * depth] : [0.35 * depth, 0, 0.00028 * depth, 0.55 * depth]; this.speed = mode === 2 ? 6.3 : 5.4; }
  read(d) { const n = Math.floor(d), t = d - n, a = this.x[(this.i - n) & 4095], b = this.x[(this.i - n - 1) & 4095]; return a + (b - a) * t; }
  run(L, R, n) {
    const { sr, goal } = this, k = 0.0008; for (let i = 0; i < n; i++) {
      this.wet += (goal[0] - this.wet) * k; this.slow += (goal[1] - this.slow) * k; this.fast += (goal[2] - this.fast) * k; this.trem += (goal[3] - this.trem) * k; this.p += 0.57 / sr; if (this.p >= 1) this.p -= 1; this.q += this.speed / sr; if (this.q >= 1) this.q -= 1;
      const l = L[i], r = R[i]; this.i = (this.i + 1) & 4095; this.x[this.i] = (l + r) * 0.5; if (this.wet < 1e-4 && this.trem < 1e-4) continue; const a = TAU * this.p, b = TAU * this.q, d0 = 0.009, c0 = Math.sin(a), c1 = Math.sin(a + 2.094), c2 = Math.sin(a + 4.189), f0 = Math.sin(b), f1 = Math.sin(b + 2.094), f2 = Math.sin(b + 4.189);
      const u = this.read((d0 + this.slow * c0 + this.fast * f0) * sr), v = this.read((d0 * 1.21 + this.slow * c1 + this.fast * f1) * sr), w = this.read((d0 * 0.83 + this.slow * c2 + this.fast * f2) * sr), g = 1 - 0.35 * this.wet, s = this.wet * 0.75;
      L[i] = (l * g + this.top[0].low(u + 0.5 * v) * s) * (1 - this.trem * (0.5 + 0.5 * f0)); R[i] = (r * g + this.top[1].low(w + 0.5 * v) * s) * (1 - this.trem * (0.5 - 0.5 * f0));
    }
  }
}

export class RibbonBrass extends PolyGear {
  constructor(id, sr) {
    super(id, sr, 'ribbonbrass', { limit: 8, make: (i) => new Brass(i, sr) }); this.press = 0; this.bend = 0; this.shake = 0; this.wob = 0; this.hall = new Hall(sr); this.drive = [new Drive(sr), new Drive(sr)]; for (const d of this.drive) { d.set(3, 0.2, 1); d.clear(); } this.dc = [new OnePole(sr, 18), new OnePole(sr, 18)]; this.snap(); this.settle();
  }
  shared(n) {
    const T = STEP / this.sr, l = this.live; this.press += (l.press - this.press) * (1 - Math.exp(-T / 0.03)); const goal = l.ribbon * REACH[n.ribbonReach], lag = l.ribbon === 0 ? 0.008 + 0.7 * n.ribbonBack * n.ribbonBack : 0.014; this.bend += (goal - this.bend) * (1 - Math.exp(-T / lag));
    this.wob += 2.6 * Math.pow(3, n.wobbleSpeed) * T; if (this.wob >= 1) this.wob -= 1; this.shake = 0.55 * n.pressWobble * n.pressWobble * this.press * Math.sin(TAU * this.wob); this.hall.set(n.ensemble, n.ensembleDepth);
  }
  clearAll() { if (!this.hall) return; this.hall.clear(); for (const f of [...this.drive, ...this.dc]) f.clear(); this.bend = 0; this.press = 0; }
  post(L, R, n) { const [a, b] = this.drive, [c, d] = this.dc; for (let i = 0; i < n; i++) { L[i] = a.next(L[i] * 0.85); R[i] = b.next(R[i] * 0.85); } this.hall.run(L, R, n); for (let i = 0; i < n; i++) { L[i] = c.high(L[i]); R[i] = d.high(R[i]); } }
}
