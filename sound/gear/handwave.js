// The air singer: one hand in the air is the pitch, the other the loudness. A voice that never stops between notes.
// A bent source wave goes through a mouth (dsp/mouth.js); a bowed string gets a wooden body instead of most of the mouth.
// All numbers [E], own choices, unless marked.
import { GearBase, STEP } from '../dsp/gearBase.js';
import { Drive } from '../dsp/desk.js';
import { Mouth, shapeAt } from '../dsp/mouth.js';
import { hz } from '../dsp/mono.js';
import { Noise, OnePole, Svf, fall } from '../dsp/parts.js';
import { waveOf } from '../dsp/tables.js';
import { NEW_GEAR, SCALES } from './newGear.js';
export const KNOBS = NEW_GEAR.handwave.knobs, PRESETS = NEW_GEAR.handwave.sounds;

const LOW = [36, 48, 60, 72], SIZE = 2048;
const T = (rule, more) => waveOf(rule, more);
/** wave: the source. wet: how much goes through the mouth. body: wood. air: how much breath it has by nature. edge: how far BRIGHT and loud open it. */
const VOICES = [
  { wave: T((h) => 1 / h ** 1.75 * (h % 2 ? 1 : 0.7)), wet: 0.3, body: 0, air: 0.3, edge: 0.85, ring: 0.3, gain: 0.75 },
  { wave: T((h) => 1 / h ** 0.85, { turn: (h) => 0.02 * h }), wet: 1, body: 0, air: 1, edge: 1, ring: 1, gain: 0.95 },
  { wave: T((h) => 1 / h * (h % 6 === 0 ? 0.45 : 1)), wet: 0.35, body: 1, air: 0.7, edge: 0.75, ring: 0.2, gain: 1.35 },
  { wave: T((h) => (h % 2 ? 1 : 0.35) / h ** 0.85 / (1 + (h / 14) ** 2)), wet: 0.65, body: 0, air: 0.4, edge: 0.75, ring: 0.5, gain: 1.05 },
  { wave: T((h) => ({ 1: 1, 2: 0.16, 3: 0.09, 4: 0.03, 5: 0.02 })[h] || 0), wet: 0.12, body: 0, air: 1.6, edge: 0.6, ring: 0, gain: 0.95 },
];
const BODY = [[118, 5, 0.5], [196, 6, 0.8], [285, 7, 0.7], [440, 6, 0.55], [710, 4, 0.5], [1250, 2.5, 0.5], [2300, 1.6, 0.35]];
const WARP = [1, 2, 4.5, 40];

/** Where the pitch hand is, in notes. hand: untouched; note: with the help; right: the nearest right note.
 *  @param {any} p settings (low, reach, help, scale, key) @param {number} at 0..1 @param {number} [keep] a right note to stay with a little longer */
export function handNote(p, at, keep) {
  const hand = LOW[Math.round(p.low)] + 12 * (Math.round(p.reach) + 1) * Math.max(0, Math.min(1, at)), row = SCALES[Math.round(p.scale)] || SCALES[0], key = Math.round(p.key);
  let below = -99, above = 199; const base = Math.floor((hand - key) / 12) * 12 + key;
  for (let o = -12; o <= 12; o += 12) for (let i = 0; i < row.length; i++) { const n = base + o + row[i]; if (n <= hand && n > below) below = n; if (n > hand && n < above) above = n; }
  const half = (above - below) / 2, middle = below + half, warp = WARP[Math.round(p.help)] || 1;
  let right = hand < middle ? below : above; if (keep !== undefined && (keep === below || keep === above) && Math.abs(hand - middle) < 0.16) right = keep;
  if (warp > 20) return { hand, note: right, right };
  const d = hand < middle ? hand - below : hand - above, note = (hand < middle ? below : above) + Math.sign(d) * half * Math.pow(Math.abs(d) / half, warp);
  return { hand, note, right };
}

class Singer {
  constructor(i) { this.i = i; this.p = i * 0.31; this.p2 = i * 0.17; this.dt = 0; this.d = 0; this.a = 0; this.pitch = 60; this.speed = 0; this.vib = i * 0.37; this.w = 0; this.w2 = 0; this.slow = 0; this.want = 0; this.l = 1; this.r = 1; this.t = null; this.t2 = null; }
}

export class HandWave extends GearBase {
  constructor(id, sr) {
    super(id, sr, 'handwave'); this.singers = [new Singer(0), new Singer(1), new Singer(2)]; this.noise = [new Noise(4711), new Noise(1147)]; this.slowNoise = new Noise(99);
    this.mouth = new Mouth(sr); this.f = new Float64Array(5); this.keys = []; this.goal = 60; this.vel = 0; this.level = 0; this.level2 = 0; this.gain = 0; this.gainStep = 0; this.still = 0; this.shift = 0; this.keep = undefined;
    this.cut = [new Svf(sr, 3000, 0.6), new Svf(sr, 3000, 0.6)]; this.air = [new OnePole(sr, 900), new OnePole(sr, 900)]; this.dc = [new OnePole(sr, 25), new OnePole(sr, 25)]; this.body = BODY.map(([f, q]) => [new Svf(sr, f, q), new Svf(sr, f * 1.012, q)]);
    this.drive = [new Drive(sr), new Drive(sr)]; this.wet = 1; this.wood = 0; this.breathy = 0; this.x = new Float64Array(STEP); this.y = new Float64Array(STEP); this.snap(); this.settle();
  }
  noteOn(pitch, vel, pan, rel, slide, semis) {
    if (!Number.isFinite(pitch)) return; const was = this.active && (this.keys.length > 0 || this.gain > 0.01);
    this.keys = this.keys.filter((k) => k.key !== pitch); if (this.keys.length > 15) this.keys.shift(); this.keys.push({ key: pitch, note: pitch + (semis || 0), vel: Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8 });
    if (!was) this.jump(pitch + (semis || 0) - 0.7); this.wake();
  }
  noteOff(pitch) { this.keys = this.keys.filter((k) => k.key !== pitch); }
  jump(note) { for (const s of this.singers) { s.pitch = note; s.speed = 0; } this.still = 0; }
  hands(id, v) { if (id === 'loudHand' && v > 0 && !this.active) { this.jump(handNote(this.params, this.live.pitchHand).note); this.wake(); } }
  busy() { return this.keys.length > 0 || this.live.loudHand > 0 || this.gain > 1e-5 || this.level > 1e-5; }
  silence() { this.keys = []; this.level = this.level2 = this.gain = this.gainStep = 0; this.mouth.clear(); for (const q of [this.cut, this.air, this.dc, this.drive, ...this.body]) for (const f of q) f.clear(); }
  settle() {
    const n = this.now, T = STEP / this.sr, V = VOICES[n.voice], live = this.live, top = this.keys[this.keys.length - 1];
    let goal, loud; if (top) { goal = top.note; loud = 0.25 + 0.75 * top.vel; } else { if (live.loudHand > 0 || this.goalByHand) { const h = handNote(n, live.pitchHand, this.keep); this.keep = h.right; if (live.loudHand > 0) this.goal = h.note; } goal = this.goal; loud = live.loudHand; }
    this.goalByHand = !top; this.goal = goal; goal += live.shake;
    // Loudness: two lazy steps after each other, so nothing jumps even when the hand sends only 30 times a second.
    const slow = 0.007 + 0.35 * n.swell * n.swell, kl = 1 - Math.exp(-T / slow); this.level += (loud - this.level) * kl; this.level2 += (this.level - this.level2) * kl; const lv = this.level2;
    const gain = Math.pow(lv, 1.4) * V.gain; this.gainStep = (gain - this.gain) / STEP;
    // The tremble comes in when the pitch stands still, and is never quite even.
    const main = this.singers[0], far = Math.abs(goal - main.pitch); const calm = far < 0.25 ? 1 : 0; this.still += (calm - this.still) * (1 - Math.exp(-T / (calm ? 0.05 + 0.7 * n.wobbleWait : 0.06)));
    const depth = 1.15 * Math.pow(n.wobble, 1.5) * (n.wobbleWait < 0.02 ? 1 : this.still) + 0.02 * n.wobble, speed = 3.2 * Math.pow(2.6, n.wobbleSpeed), three = n.singers === 1, ks = Math.exp(-T / 0.9);
    const lag = 0.004 + 0.13 * n.slide * n.slide + 0.02 * n.slide;
    for (let i = 0; i < 3; i++) {
      const s = this.singers[i]; if (i > 0 && !three) { s.want = 0; s.a *= 0.9; if (s.a < 1e-4) { s.a = 0; s.pitch = main.pitch; s.speed = main.speed; continue; } } else s.want = three ? 0.62 : 1;
      s.a += (s.want - s.a) * 0.03; if (i === 0 && !this.active) s.a = s.want;
      // A weight on a soft spring, without overshoot: the hand leads, the voice follows.
      const w = 2 / (lag * (1 + 0.35 * i)), x = goal - s.pitch, e = Math.min(1, w * T); s.speed += e * (w * x - 2 * s.speed); s.pitch += s.speed * T; if (e >= 1) { s.pitch = goal; s.speed = 0; }
      s.w = s.w * ks + this.slowNoise.next() * (1 - ks) * 9; s.w2 += (s.w - s.w2) * 0.03; s.vib += speed * (1 + 0.14 * s.w2 + 0.045 * i) * T; s.vib -= Math.floor(s.vib);
      const v = Math.sin(2 * Math.PI * s.vib), cents = depth * (1 + 0.3 * s.w2) * v + (three ? 0.05 : 0.015) * s.w2 + (three ? [0, 0.045, -0.05][i] : 0);
      const dt = Math.min(0.2, hz(s.pitch + cents + n.tune) / this.sr); s.d = (dt - (s.dt || dt)) / STEP; if (!s.dt) s.dt = dt;
      s.t = V.wave.level(dt); s.t2 = V.wave.level(dt / 2); const pan = three ? [0, -0.65, 0.65][i] : 0; s.l = Math.cos((pan + 1) * Math.PI / 4) * 1.414; s.r = Math.sin((pan + 1) * Math.PI / 4) * 1.414; s.swell = 1 + 0.12 * n.wobble * v;
    }
    const ring = V.ring * (0.35 + 0.6 * n.bright);
    // The mouth; a high note opens the jaw so its first tone is still carried, as trained singers do.
    const f = shapeAt(n.mouth, 1.04, this.f), base = main.dt * this.sr; if (f[0] < base * 1.05) f[0] = Math.min(1500, base * 1.05); if (f[1] < f[0] * 1.25) f[1] = f[0] * 1.25;
    f[3] += (f[2] * 1.17 - f[3]) * ring; f[4] += (f[2] * 1.38 - f[4]) * ring; // [P] trained singers pull the upper resonances together, which carries over a band
    this.mouth.set(f, 1.35); this.wet += (V.wet - this.wet) * 0.2; this.wood += (V.body - this.wood) * 0.2; this.breathy = (0.35 * n.breath * n.breath + 0.05 * n.breath) * V.air;
    const open = Math.min(9500, 950 * Math.pow(2, (1.1 + 3.1 * n.bright + 1.5 * (lv - 0.6)) * V.edge + 0.35 * (main.pitch - 60) / 12)); this.cut[0].set(open, 0.6); this.cut[1].set(open, 0.6);
    this.deep = n.below; for (const d of this.drive) d.set(1 + 17 * n.warm * n.warm + 3 * n.warm, 0.3 * n.warm, Math.min(1, 0.15 + n.warm));
  }
  run(L, R, n) {
    const { singers, x, y, mouth, wet, wood, body, deep, breathy } = this; for (let i = 0; i < n; i++) { x[i] = 0; y[i] = 0; }
    for (let j = 0; j < 3; j++) {
      const s = singers[j]; if (s.a === 0) continue; const t = s.t, u = s.t2, a = s.a * s.swell; let { p, p2, dt } = s;
      for (let i = 0; i < n; i++) { dt += s.d; p += dt; if (p >= 1) p -= 1; p2 += dt / 2; if (p2 >= 1) p2 -= 1; let q = p * SIZE, k = q | 0, v = t[k] + (t[k + 1] - t[k]) * (q - k); if (deep > 0.001) { q = p2 * SIZE; k = q | 0; v += deep * 0.95 * (u[k] + (u[k + 1] - u[k]) * (q - k)); } v *= a; x[i] += v * s.l; y[i] += v * s.r; }
      s.p = p; s.p2 = p2; s.dt = dt;
    }
    for (let side = 0; side < 2; side++) {
      const b = side ? y : x, out = side ? R : L, cut = this.cut[side], air = this.air[side], dc = this.dc[side], drive = this.drive[side], noise = this.noise[side]; let g = this.gain;
      for (let i = 0; i < n; i++) {
        g += this.gainStep; let v = b[i] + air.high(noise.next()) * breathy; const m = mouth.run(v, side) * 0.33; v = v * (1 - wet) + m * wet;
        if (wood > 0.01) { let w = 0; for (let k = 0; k < BODY.length; k++) { const q = body[k][side]; q.run(v); w += q.band * BODY[k][2]; } v = v * (1 - 0.65 * wood) + w * 1.25 * wood; }
        cut.run(v); out[i] += drive.next(dc.high(cut.low) * g * 1.5);
      }
      if (side) this.gain = g;
    }
  }
}
