// The tape keyboard: every key pulls its own strip of tape past a head, and a strip ends. Nothing here is a recording:
// what is "on the tape" is worked out while it runs, the same way every time for the same key, by a small group of
// singers, flutes, strings, brass, reeds or pipes. The machine around it (motor, wear, winding back) does the rest.
//   [P] how such a machine behaves: one strip of about 8 seconds a key, no touch, one motor for all   [E] every number here
import { GearBase, STEP } from '../dsp/gearBase.js';
import { Drive } from '../dsp/desk.js';
import { Mouth, shapeAt } from '../dsp/mouth.js';
import { hz } from '../dsp/mono.js';
import { Noise, OnePole, Svf, fall } from '../dsp/parts.js';
import { waveOf } from '../dsp/tables.js';
import { NEW_GEAR, TAPES } from './newGear.js';
export const KNOBS = NEW_GEAR.tapekeys.knobs, PRESETS = NEW_GEAR.tapekeys.sounds;

const SIZE = 2048, VOICES = 12, MOST = 5, TAU = 2 * Math.PI, luckOf = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
/** How long a strip lasts, in seconds of tape at normal speed. */
export const stripSeconds = (p) => 2 + 12 * p.length;
/** How many times faster than playing it winds back. */
export const rewindTimes = (p) => 60 * Math.pow(1 / 40, p.rewind);
/** The same inside the sound, but at its very fastest even the longest strip is back within an eighth of a second: the panel's ALL BACK button sets it there for 0.16 s. */
const windTimes = (p) => (p.rewind <= 0 ? 120 : rewindTimes(p));

/** players: how many, cents: how far apart, vib: cents, vibHz, wait: s until the tremble is there; rise: s, late: s between the first and the last to come in;
 *  mouth: [start, end, size] or none; body: [Hz, q, strength]...; cut: Hz while it stands, burst: how much brighter the start is, follow: how much the cut goes with the note;
 *  air: hiss, airHz, airQ, chiff: extra hiss at the start; scoop: starts that many cents low; swim: slow loudness changes */
const T = {
  LADIES: { wave: waveOf((h) => 1 / h ** 0.95, { turn: (h) => 0.02 * h }), players: 5, cents: 9, vib: 24, vibHz: 5.5, wait: 0.5, rise: 0.16, late: 0.07, mouth: [0.42, 0.52, 1.16], cut: 7500, burst: 0, follow: 0.1, air: 0.055, airHz: 2600, airQ: 0.5, chiff: 0.6, scoop: 18, swim: 0.12, gain: 0.72 },
  MEN: { wave: waveOf((h) => 1 / h ** 0.9, { turn: (h) => 0.02 * h }), players: 5, cents: 8, vib: 16, vibHz: 4.9, wait: 0.6, rise: 0.18, late: 0.08, mouth: [0.2, 0.34, 0.97], cut: 6000, burst: 0, follow: 0.1, air: 0.03, airHz: 1700, airQ: 0.5, chiff: 0.6, scoop: 22, swim: 0.12, gain: 0.62 },
  FLUTES: { wave: waveOf((h) => [0, 1, 0.42, 0.2, 0.09, 0.05, 0.02][h] || 0, { turn: (h) => 0.11 * h }), players: 3, cents: 7, vib: 13, vibHz: 5.0, wait: 0.35, rise: 0.055, late: 0.03, body: [[1100, 1, 0.3]], cut: 5200, burst: 0.4, follow: 0.4, air: 0.11, airHz: 1900, airQ: 0.8, chiff: 2.4, scoop: 12, swim: 0.2, gain: 0.85 },
  STRINGS: { wave: waveOf((h) => (h % 5 === 0 ? 0.6 : 1) / h ** 0.95), players: 5, cents: 11, vib: 17, vibHz: 5.7, wait: 0.3, rise: 0.11, late: 0.05, body: [[290, 3, 0.6], [470, 3, 0.5], [1050, 2, 0.45], [2600, 1.2, 0.5]], cut: 4300, burst: 0.3, follow: 0.35, air: 0.045, airHz: 3200, airQ: 0.6, chiff: 1.6, scoop: 8, swim: 0.1, gain: 0.72 },
  CELLO: { wave: waveOf((h) => (h % 6 === 0 ? 0.5 : 1) / h ** 0.9), players: 2, cents: 5, vib: 22, vibHz: 5.1, wait: 0.35, rise: 0.09, late: 0.02, body: [[110, 3, 0.5], [205, 4, 0.8], [330, 4, 0.5], [680, 2.5, 0.5], [1500, 1.5, 0.45]], cut: 2900, burst: 0.5, follow: 0.45, air: 0.05, airHz: 1800, airQ: 0.7, chiff: 2.2, scoop: 14, swim: 0.14, gain: 0.66 },
  BRASS: { wave: waveOf((h) => 1 / h ** 0.62), players: 3, cents: 7, vib: 7, vibHz: 5.2, wait: 0.8, rise: 0.05, late: 0.03, body: [[620, 1.6, 0.5], [1300, 1.4, 0.4]], cut: 1250, burst: 1.3, burstS: 0.17, follow: 0.55, air: 0.02, airHz: 1400, airQ: 0.6, chiff: 1.5, scoop: 26, swim: 0.08, gain: 0.72 },
  REEDS: { wave: waveOf((h) => (h % 2 ? 1 : 0.22) / h ** 0.72 / (1 + (h / 18) ** 2)), players: 2, cents: 8, vib: 5, vibHz: 4.6, wait: 0.9, rise: 0.045, late: 0.015, body: [[950, 3, 1.1], [2300, 2, 0.4]], cut: 3000, burst: 0.2, follow: 0.35, air: 0.03, airHz: 2200, airQ: 0.6, chiff: 1.2, scoop: 10, swim: 0.08, gain: 0.7 },
  PIPES: { wave: waveOf((h) => ({ 1: 1, 2: 0.7, 3: 0.32, 4: 0.42, 5: 0.06, 6: 0.16, 8: 0.2, 12: 0.05, 16: 0.05 })[h] || 0, { turn: (h) => 0.07 * h * h }), players: 2, cents: 4, vib: 2, vibHz: 5.8, wait: 0, rise: 0.035, late: 0.01, body: [], cut: 5200, burst: 0, follow: 0.3, air: 0.035, airHz: 2400, airQ: 0.7, chiff: 3.5, scoop: 5, swim: 0.03, gain: 0.8 },
};
const LIST = TAPES.map((n) => T[n]);

/** One track of one strip: a small group of players and the thing they play in. */
class Track {
  constructor(sr, seed) { this.sr = sr; this.p = new Float64Array(MOST); this.d = new Float64Array(MOST); this.dt = new Float64Array(MOST); this.w = new Float64Array(MOST); this.g = new Float64Array(MOST); this.gs = new Float64Array(MOST); this.t = []; this.mouth = new Mouth(sr); this.f = new Float64Array(5); this.noise = [new Noise(seed), new Noise(seed * 7 + 1)]; this.body = Array.from({ length: 5 }, () => [new Svf(sr, 500, 1), new Svf(sr, 500, 1)]); this.cut = [new Svf(sr, 3000, 0.7), new Svf(sr, 3000, 0.7)]; this.air = [new Svf(sr, 2000, 0.6), new Svf(sr, 2000, 0.6)]; }
  begin(kind, key, uneven) { this.kind = kind; this.key = key; const D = this.D = LIST[kind]; this.uneven = uneven; for (let i = 0; i < MOST; i++) { this.p[i] = (luckOf(key, i + 3 * kind) + 1) / 2; this.dt[i] = 0; this.g[i] = 0; } this.mouth.clear(); for (const b of [this.cut, this.air, ...this.body]) for (const f of b) f.clear(); this.first = true; }
  /** at: seconds of tape gone by, speed: how fast the tape runs now. */
  control(at, speed, tune) {
    const { D, key, sr } = this, base = hz(key + tune), n = D.players, un = this.uneven; let mean = 0;
    for (let i = 0; i < n; i++) {
      const own = luckOf(key + 11 * i, this.kind + 1), late = D.late * (i / Math.max(1, n - 1)) * (1 + 0.5 * own), t = at - late, up = t <= 0 ? 0 : t >= D.rise ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * t / D.rise);
      const tremble = D.wait > 0 ? Math.max(0, Math.min(1, (at - 0.4 * D.wait) / D.wait)) : 1, rate = D.vibHz * (1 + 0.07 * luckOf(key + i, 5)), v = Math.sin(TAU * (rate * at + (own + 1) / 2 + 0.07 * Math.sin(at * 1.7 + i)));
      const cents = D.cents * (n > 1 ? (2 * i / (n - 1) - 1) : 0) + 3 * own + D.vib * tremble * v * (1 + 0.2 * own) - D.scoop * Math.exp(-Math.max(0, t) / 0.045) + 3.5 * Math.sin(at * (0.7 + 0.13 * i) + 5 * own) + 9 * un * luckOf(key, 40);
      const dt = Math.min(0.3, base * speed * Math.pow(2, cents / 1200) / sr); if (this.dt[i] === 0) this.dt[i] = dt; this.d[i] = (dt - this.dt[i]) / STEP; this.t[i] = D.wave.level(dt, 0.4);
      const g = up * (1 + 0.14 * tremble * v * (D.vib > 10 ? 1 : 0.4)) * (1 + D.swim * Math.sin(at * (1.1 + 0.2 * i) + own * 6)) / Math.sqrt(n); this.gs[i] = (g - this.g[i]) / STEP; mean += up / n;
    }
    const start = Math.exp(-at / (D.burstS || 0.09)), bright = Math.pow(2, D.burst * start * 1.4 + D.follow * (key - 60) / 12) * (1 + 0.35 * un * luckOf(key, 41)) * (0.55 + 0.45 * mean); const c = Math.min(11000, D.cut * bright * speed); this.cut[0].set(c, 0.62); this.cut[1].set(c * 1.02, 0.62);
    if (D.mouth) { const m = D.mouth, f = shapeAt(m[0] + (m[1] - m[0]) * Math.min(1, at / 0.5) + 0.04 * Math.sin(at * 1.3 + key) + 0.05 * un * luckOf(key, 42), m[2] * speed, this.f), low = base * speed; if (f[0] < low * 1.05) f[0] = Math.min(1600, low * 1.05); if (f[1] < f[0] * 1.25) f[1] = f[0] * 1.25; f[3] += (f[2] * 1.17 - f[3]) * 0.6; f[4] += (f[2] * 1.38 - f[4]) * 0.6; this.mouth.set(f, 1.6); }
    else for (let k = 0; k < D.body.length; k++) { const [h, q] = D.body[k]; this.body[k][0].set(h * speed, q); this.body[k][1].set(h * 1.03 * speed, q); }
    if (this.first || this.D.follow > 0.3) { const a = Math.min(9000, D.airHz * speed * Math.pow(2, D.follow * (key - 60) / 12)); this.air[0].set(a, D.airQ); this.air[1].set(a * 1.05, D.airQ); } this.first = false;
    this.hiss = D.air * (0.28 * mean + 0.65 * Math.min(1, at / 0.01) * D.chiff * Math.exp(-at / 0.035)); this.level = D.gain * (1 + 0.25 * un * luckOf(key, 43));
  }
  /** Adds n samples to L and R, g to g + n * gs. */
  run(L, R, x, y, n, g0, gs) {
    const { D, p, dt, d, g, gs: q } = this, many = D.players; for (let i = 0; i < n; i++) { x[i] = 0; y[i] = 0; }
    for (let k = 0; k < many; k++) { const t = this.t[k], side = many === 1 ? 0.5 : k / (many - 1), l = 0.5 + 0.5 * (1 - side), r = 0.5 + 0.5 * side; let a = p[k], s = dt[k], v = g[k]; for (let i = 0; i < n; i++) { s += d[k]; v += q[k]; a += s; if (a >= 1) a -= 1; const z = a * SIZE, j = z | 0, w = (t[j] + (t[j + 1] - t[j]) * (z - j)) * v; x[i] += w * l; y[i] += w * r; } p[k] = a; dt[k] = s; g[k] = v; }
    for (let side = 0; side < 2; side++) {
      const b = side ? y : x, out = side ? R : L, cut = this.cut[side], air = this.air[side], noise = this.noise[side]; let gg = g0;
      for (let i = 0; i < n; i++) {
        gg += gs; air.run(noise.next()); let v = b[i]; if (D.mouth) v = this.mouth.run(v + air.band * this.hiss * 2, side) * 0.42; else { let w = v * 0.75; for (let k = 0; k < D.body.length; k++) { const f = this.body[k][side]; f.run(v); w += f.band * D.body[k][2]; } v = w + air.band * this.hiss * 2.2; }
        cut.run(v); out[i] += cut.low * gg * this.level;
      }
    }
  }
}

class Strip { constructor(sr, i) { this.a = new Track(sr, 901 + i * 31); this.b = new Track(sr, 77 + i * 53); this.on = false; this.held = false; this.key = -1; this.age = 0; this.at = 0; this.amp = 0; this.step = 0; this.start = 0; this.hole = 1; this.holeTo = 1; this.vel = 1; this.dice = new Noise(3001 + i); } }

export class TapeKeys extends GearBase {
  constructor(id, sr) {
    super(id, sr, 'tapekeys'); this.strips = Array.from({ length: VOICES }, (_, i) => new Strip(sr, i)); this.count = 0; this.left = new Float64Array(128); this.motor = 1; this.speed = 1; this.x = new Float64Array(STEP); this.y = new Float64Array(STEP);
    this.slow = new Noise(5150); this.w1 = 0; this.w2 = 0; this.hissN = [new Noise(61), new Noise(67)]; this.hissF = [new Svf(sr, 3800, 0.5), new Svf(sr, 3800, 0.5)]; this.out = [new Svf(sr, 9000, 0.6), new Svf(sr, 9000, 0.6)]; this.low = [new OnePole(sr, 45), new OnePole(sr, 45)]; this.drive = [new Drive(sr), new Drive(sr)];
    this.knock = 0; this.knockF = new Svf(sr, 260, 1.4); this.knockH = new Svf(sr, 1500, 0.8); this.knockN = new Noise(8); this.knockFall = fall(0.012, sr); this.hiss = 0; this.tail = 0; this.p1 = 0; this.p2 = 0; this.p3 = 0; this.snap(); this.settle();
  }
  noteOn(pitch, vel, pan, rel, slide, semis) {
    if (!Number.isFinite(pitch)) return; this.wake(); const n = this.params, k = Math.max(0, Math.min(127, Math.round(pitch))); let v = null, old = this.strips[0];
    for (const s of this.strips) { if (s.on && s.key === k) { if (s.held) this.keep(s); v = s; break; } if (!s.on) v = v && !v.on ? v : s; else if (!old.on || (old.held && !s.held) || (old.held === s.held && s.age < old.age)) old = s; } if (!v) { v = old; if (v.held) this.keep(v); }
    // Hit again too soon: the strip has not wound back all the way.
    const from = this.left[k], same = v.on && v.amp > 0.02;
    this.left[k] = 0; v.on = true; v.held = true; v.key = k; v.note = pitch + (semis || 0); v.age = ++this.count; v.at = from + 0.9 * n.head; v.ran = 0; v.vel = 1 - n.touch * (1 - (Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8)); if (!same) { v.amp = 0; v.now = 0; } v.spin = 0; v.gone = false;
    v.tapeA = n.tapeA; v.tapeB = n.tapeB; v.a.begin(n.tapeA, v.note, n.uneven); v.b.begin(n.tapeB, v.note, n.uneven); v.fresh = true; this.knock = Math.max(this.knock, 0.6 + 0.4 * v.vel);
  }
  keep(s) { this.left[s.key] = Math.min(stripSeconds(this.params), s.at); }
  /** The brake in the silence: nothing is worked out then, so the motor is simply where the hand has it. */
  hands(id, v) { if (id === 'brake' && !this.active) this.motor = 1 - v; }
  noteOff(pitch) { const k = Math.max(0, Math.min(127, Math.round(pitch))); for (const s of this.strips) if (s.on && s.held && s.key === k) { s.held = false; this.keep(s); this.knock = Math.max(this.knock, 0.35); } }
  busy() { if (this.tail > 2e-5) return true; for (const s of this.strips) if (s.on) return true; return false; }
  silence() { for (const s of this.strips) { s.on = false; s.held = false; s.amp = 0; } for (const p of [this.hissF, this.out, this.low, this.drive]) for (const f of p) f.clear(); this.knock = 0; this.hiss = 0; this.tail = 0; this.left.fill(0); this.motor = 1 - this.live.brake; }
  settle() {
    const n = this.now, dt = STEP / this.sr, r = this.slow.next(); const back = dt * windTimes(this.params), left = this.left; for (let k = 0; k < 128; k++) if (left[k] > 0) left[k] = left[k] > back ? left[k] - back : 0; let down = 0; for (const s of this.strips) if (s.on && s.held) down++;
    // One motor for all: it swims slowly, trembles quickly, and labours when many keys are down.
    this.w1 += (r * 14 - this.w1) * dt * 1.1; this.w2 += (r * 6 - this.w2) * dt * 9; this.p1 += 0.62 * dt; this.p2 += 7.3 * dt; this.p3 += 1.27 * dt; const w = n.wobble * n.wobble, cents = w * (34 * Math.sin(TAU * this.p1) + 15 * Math.sin(TAU * this.p3 + 1) + 30 * this.w1) + n.wobble * (2.2 * Math.sin(TAU * this.p2) + 2 * this.w2) - 1.6 * n.wobble * down;
    const want = 1 - this.live.brake; this.motor += (want - this.motor) * dt * (want < this.motor ? 2.2 : 4.5); if (want < 0.004 && this.motor < 0.004) this.motor = 0; /* only under the hand: one step up from a standstill is smaller than this */ this.speed = Math.pow(2, n.speed / 12 + cents / 1200) * this.motor;
    const strip = stripSeconds(this.params), rel = 0.018 + 3.2 * n.release ** 3 + 0.25 * n.release, att = 0.006 + 2.2 * n.attack ** 3 + 0.2 * n.attack, ka = 1 - Math.exp(-dt / (att * 0.5)), kr = Math.exp(-dt * 3 / rel), ends = n.runsOut === 0; this.mixA = Math.cos(n.blend * Math.PI / 2); this.mixB = Math.sin(n.blend * Math.PI / 2);
    for (const s of this.strips) {
      if (!s.on) continue; s.fresh = false; s.spin += (1 - s.spin) * (1 - Math.exp(-dt / 0.007)); const speed = this.speed * (0.25 + 0.75 * s.spin); s.at += speed * dt; if (ends && s.at >= strip && !s.gone) { s.gone = true; if (s.held) { this.knock = Math.max(this.knock, 0.5); s.held = false; this.keep(s); } }
      if (s.a.kind !== n.tapeA) s.a.begin(n.tapeA, s.note, n.uneven); if (s.b.kind !== n.tapeB) s.b.begin(n.tapeB, s.note, n.uneven);
      let amp = s.gone ? s.amp * Math.exp(-dt / 0.02) : s.held ? s.amp + (1 - s.amp) * ka : s.amp * kr; if (amp < 1e-4 && !s.held) { s.on = false; continue; }
      // Little holes where the coating is gone, and old edges that lift off the head.
      if (s.dice.next() > 1 - 0.0022 * n.worn * n.worn) s.holeTo = 0.15 + 0.35 * Math.abs(s.dice.next()); if (s.holeTo < 1 && s.dice.next() > 0.955) s.holeTo = 1; s.hole += (s.holeTo * (1 - 0.18 * n.worn * Math.abs(Math.sin(s.at * 2.1 + s.key))) - s.hole) * 0.12;
      const goal = amp * s.vel * s.vel * s.hole; s.step = (goal - (s.now || 0)) / STEP; s.g = s.now || 0; s.now = goal; s.amp = amp; if (this.mixA > 0.01) s.a.control(s.at, speed, 0); if (this.mixB > 0.01) s.b.control(s.at, speed, 0);
    }
    const open = Math.min(15000, 1500 * Math.pow(2, 3.6 * n.tone)) * (1 - 0.62 * n.worn); this.out[0].set(open, 0.6); this.out[1].set(open, 0.6); for (const d of this.drive) d.set(2 + 7 * n.worn, 0.1 + 0.15 * n.worn, 0.9); this.hissTo = down || this.sounding ? 0.0011 * Math.pow(12, n.worn) * (n.worn > 0.01 ? 1 : 0) * Math.min(1, this.motor * 2) : 0; this.sounding = false; for (const s of this.strips) if (s.on) this.sounding = true; this.tail *= 0.5;
  }
  run(L, R, n) {
    for (const s of this.strips) if (s.on && !s.fresh) { if (this.mixA > 0.01) s.a.run(L, R, this.x, this.y, n, s.g * this.mixA, s.step * this.mixA); if (this.mixB > 0.01) s.b.run(L, R, this.x, this.y, n, s.g * this.mixB, s.step * this.mixB); s.g += s.step * n; }
    const c = this.now.clunk, k = c * c * 0.9; for (let i = 0; i < n; i++) {
      this.hiss += (this.hissTo - this.hiss) * 0.0004; let t = 0; if (this.knock > 1e-4) { this.knock *= this.knockFall; const z = this.knockN.next() * this.knock; this.knockF.run(z); this.knockH.run(z); t = (this.knockF.band * 1.6 + this.knockH.band * 0.35) * k; }
      this.hissF[0].run(this.hissN[0].next()); this.hissF[1].run(this.hissN[1].next()); const a = this.out[0], b = this.out[1]; a.run(this.low[0].high(this.drive[0].next(L[i] + t)) + this.hissF[0].band * this.hiss); b.run(this.low[1].high(this.drive[1].next(R[i] + t)) + this.hissF[1].band * this.hiss); L[i] = a.low; R[i] = b.low; this.tail = Math.max(this.tail, Math.abs(L[i]), Math.abs(R[i]));
    }
  }
}
