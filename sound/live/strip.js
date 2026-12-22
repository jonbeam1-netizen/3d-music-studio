// One channel of the live desk: what stands between one gear spot and the mix. In here, in order: level, drive, the
// tone of the look, the tone knobs, squeeze, width, then pan, volume, mute. The drive is Airwindows' (sound/engines).
// The arithmetic is there twice: in the engine file (engines/src/desk.h, about four times as quick, used in the live desk), and
// in parts.js for songs and for a browser that could not start the engine. Knobs, gliding and who is heard are decided here for both.
import { startEngine } from '../engines/engine.js';
import { Band, Ear, Squeeze, Wide, clamp, db, lufs } from './parts.js';

export const AIM = -19; // LUFS: the level the drive, the console and the tape were set for
const MIDDLE = Math.pow(10, (AIM + 0.691) / 10);
const DRIVE = 0, CHANNEL = 10, NAMES = ['volume', 'pan', 'low', 'mid', 'high', 'drive', 'squeeze', 'width', 'room', 'space', 'echo'];
const FORCE = [0, 0.5, 1, 2, 3, 4, 5], LOUDER = [1, 1.26, 1.52, 2.25, 3.2, 4.3, 5.4]; // how much the drive adds by itself at AIM, measured
/** The gain that takes back what the drive adds. */
export function tamed(force, mix) {
  let i = 0; while (i < 5 && FORCE[i + 1] < force) i++;
  const t = clamp((force - FORCE[i]) / (FORCE[i + 1] - FORCE[i]), 0, 1); return 1 / (1 - mix + mix * (LOUDER[i] + t * (LOUDER[i + 1] - LOUDER[i])));
}
/** The DRIVE knob as how often the sound is bent. */
const forceOf = (d) => (d < 0.5 ? 2.5 * d : d < 0.7 ? 1.25 + (d - 0.5) * 12.5 : 3.75 + (d - 0.7) * 4.16);
/** The Airwindows stages, worked on in place. Without them (file missing) the desk goes on without drive. */
export class Stages {
  constructor(sr) { const e = startEngine('finish', sr); this.x = e.x; this.bL = e.L; this.bR = e.R; this.last = new Float32Array(7 * (CHANNEL + 9)).fill(NaN); }
  put(which, i, v) { const k = which * 7 + i; if (Math.abs(this.last[k] - v) < 1e-5) return; this.last[k] = v; this.x.set(which, i, v); }
  /** The drive, `force` times over: 1.3 = once all the way and 0.3 of a second time. Airwindows' Density does the same inside
   *  above its middle, but jumps while its knob turns; asked for one bend at a time it glides, and sounds the same where they meet. */
  drive(L, R, n, force, from, to, g0, g1) {
    const { bL, bR, x } = this; for (let i = 0; i < n; i++) { bL[i] = L[i]; bR[i] = R[i]; }
    let f = force; for (; f > 1; f--) { x.set(DRIVE, 0, 0.4); x.run(DRIVE, n); } x.set(DRIVE, 0, 0.2 + 0.2 * f); x.run(DRIVE, n); this.blend(L, R, n, from, to, g0, g1);
  }
  blend(L, R, n, from, to, g0, g1) { const { bL, bR } = this, s = (to - from) / n, t = (g1 - g0) / n; let k = from, g = g0; for (let i = 0; i < n; i++) { k += s; g += t; L[i] = (L[i] + (bL[i] - L[i]) * k) * g; R[i] = (R[i] + (bR[i] - R[i]) * k) * g; } }
  /** `from` to `to` over the block: how much of the stage is heard. g0 to g1: a gain on everything. */
  run(which, L, R, n, from = 1, to = 1, g0 = 1, g1 = 1) {
    const { bL, bR } = this; for (let i = 0; i < n; i++) { bL[i] = L[i]; bR[i] = R[i]; } this.x.run(which, n);
    if (from === 1 && to === 1 && g0 === 1 && g1 === 1) { for (let i = 0; i < n; i++) { L[i] = bL[i]; R[i] = bR[i]; } return; }
    this.blend(L, R, n, from, to, g0, g1);
  }
}
/** One copy of the stages serves everybody: the drive remembers nothing between two sounds, and the console has a place
 *  for each of up to eight channels. (A browser gives a page room for only so many engines.) null = the file is missing. */
export const stages = (sr) => { try { return new Stages(sr); } catch { return null; } };
/** The WIDTH knob: 0 = everything in the middle, 0.1 = just as the gear plays it, above that wider and wider. */
export const smear = (w) => (w < 0.1 ? 0 : w < 0.2 ? w - 0.1 : 0.5 * w), sides = (w) => Math.min(1, w / 0.1);
export const fader = (v) => (v <= 0 ? 0 : Math.pow(v / 0.75, 2.5));

/** Places in the list of numbers a channel gives the engine for each block; the same names and order as in desk.h. */
const P = Object.freeze(Object.fromEntries('GIN0 GIN1 DRIVING FORCE MIX0 MIX1 AFTER0 AFTER1 SQUEEZE THR SLOPE SQMIX MAKE WIDTH1 WIDTH0 KEEP1 KEEP0 GL0 GL1 GR0 GR1 GATE GATETO FADE FADETO CONSOLE TOP'.split(' ').map((n, i) => [n, i]))), TONES = 32, PARS = TONES + 6 * 7;
/** How many channels the engine has room for; the last one is for what comes back from the effects board. */
export const SEATS = 21;

export class Strip {
  /** air: the shared stages or null, place: which of its eight console channels, seat: its place in the quick engine, -1 = none */
  constructor(sr, block, air = null, place = 0, seat = -1) {
    this.floor = 0; // 1 = stands in the basement (places.js)
    this.seat = seat; /** the engine's numbers, or null: then parts.js does the work */ this.quick = null;
    this.sr = sr; this.L = new Float32Array(block); this.R = new Float32Array(block); // the instrument plays into these
    this.outL = new Float32Array(block); this.outR = new Float32Array(block);         // and this is the finished channel
    this.air = air; this.place = CHANNEL + place; this.aim = AIM; this.ear = new Ear(sr); this.squeeze = new Squeeze(sr); this.wide = new Wide(sr);
    this.eq = Array.from({ length: 4 }, () => new Band(sr)); this.tone = [new Band(sr), new Band(sr), new Band(sr)]; this.used = 0;
    this.want = new Float64Array(NAMES.length); this.now = new Float64Array(NAMES.length); this.at = Object.fromEntries(NAMES.map((n, i) => [n, i]));
    this.want[0] = 0.75; this.want[7] = 0.1; this.shown = 1; /* how much of it goes straight to the mix; less only while the effects board has SOLO */ this.now.set(this.want); this.moving = 0; this.mute = 0; this.solo = 0; this.trim = 1; this.was = 1; this.mix = this.mixWas = 0; this.sent = new Float64Array(3); /* how much went to room, space, echo a block ago */ this.fade = 1; this.fadeTo = 1;
    this.mean = MIDDLE / (this.trim * this.trim); this.heard = 0; this.fix = 0; this.gIn = 1; this.gl = 0; this.gr = 0; this.gate = 1; this.awake = false; this.still = 0; this.peak = 0; this.sit(); this.settle(true);
  }
  /** Takes its seat in the engine, if there is one. */
  sit() {
    const x = this.air?.x, k = this.seat; if (k < 0 || this.quick || !x || !x.spot_run) return; const m = x.memory.buffer, at = x.spot_sound(k), part = (i) => new Float32Array(m, at + i * 512, 128);
    this.L = part(0); this.R = part(1); this.outL = part(2); this.outR = part(3); this.quick = new Float64Array(m, x.spot_numbers(k), PARS); this.x = x;
  }
  /** Knobs of controls.js; they glide. */
  set(id, v) { const i = this.at[id]; if (i !== undefined) { this.want[i] = v; this.moving = Math.ceil(0.25 * this.sr / 128); } else if (id === 'mute') this.mute = v; else if (id === 'solo') this.solo = v; }
  /** Another piece of gear stands here now: its look at once. Only while the channel is silent. */
  look(trim, eq, same, level = 0) {
    const own = eq.find((e) => e[0] === 'level'); if (own) { level += own[1]; eq = eq.filter((e) => e !== own); }
    this.trim = db(trim); this.aim = AIM + level; this.used = Math.min(4, eq.length); for (let i = 0; i < this.used; i++) { this.eq[i].set(eq[i][0], eq[i][1], eq[i][2] || 0, eq[i][3] || 0.707); this.eq[i].clear(); }
    this.now.set(this.want); this.moving = 0; this.settle(true); this.was = this.after; this.mixWas = this.mix; for (let i = 0; i < 3; i++) this.sent[i] = 0; this.clear(); this.level(false); this.gl = this.tl; this.gr = this.tr; if (this.mute) this.gate = 0;
    if (!same) { this.mean = MIDDLE / (this.trim * this.trim); this.heard = 0; this.fix = 0; this.gIn = this.trim; }
  }
  /** The engine file came later than the desk. */
  wake(air) { this.air = air; this.sit(); this.settle(true); this.was = this.after; this.mixWas = this.mix; }
  clear() { this.ear.clear(); this.squeeze.clear(); this.wide.clear(); for (const b of this.tone) b.clear(); for (const b of this.eq) b.clear(); if (this.quick) this.x.spot_clear(this.seat); this.awake = false; }
  settle(atOnce) {
    const n = this.now, d = n[5];
    this.tone[0].set('low', 130, 12 * n[2]); this.tone[1].set('bell', 1000, 10 * n[3], 0.55); this.tone[2].set('high', 4500, 12 * n[4]);
    this.squeeze.set(n[6]); this.wide.set(smear(n[7]), atOnce, sides(n[7]));
    const a = forceOf(d), m = Math.min(1, d * 20) * (0.3 + 0.45 * d); this.mix = m; this.force = a; this.after = tamed(a, m);
    if (this.quick) this.hand(atOnce); else if (this.air) { this.air.put(DRIVE, 1, 0); this.air.put(DRIVE, 2, 1); this.air.put(DRIVE, 3, 1); this.air.put(this.place, 0, 0.5); }
  }
  /** Tells the engine how everything stands that does not change in every block. */
  hand(atOnce) {
    const p = this.quick, s = this.squeeze, w = this.wide; p[P.SQUEEZE] = s.k; p[P.THR] = s.thr; p[P.SLOPE] = s.slope; p[P.SQMIX] = s.mix; p[P.MAKE] = s.make; p[P.FORCE] = this.force;
    p[P.WIDTH1] = w.goal; p[P.KEEP1] = w.keepTo; if (atOnce) { p[P.WIDTH0] = w.goal; p[P.KEEP0] = w.keepTo; }
    for (let b = 0; b < 7; b++) { const o = TONES + 6 * b, t = b < 4 ? this.eq[b] : this.tone[b - 4]; p[o] = b < 4 && b >= this.used ? -1 : t.on ? 1 : 0; p[o + 1] = t.b0; p[o + 2] = t.b1; p[o + 3] = t.b2; p[o + 4] = t.a1; p[o + 5] = t.a2; }
  }
  /** One block in the engine: the same steps as below. */
  runQuick(n, others, to, light) {
    const p = this.quick; p[P.GIN0] = this.gIn; p[P.GIN1] = this.gIn = to; p[P.DRIVING] = this.mix > 0 || this.mixWas > 0 ? 1 : 0; p[P.MIX0] = this.mixWas; p[P.MIX1] = this.mixWas = this.mix; p[P.AFTER0] = this.was; p[P.AFTER1] = this.was = this.after;
    this.level(others); p[P.GL0] = this.gl; p[P.GL1] = this.gl = this.tl; p[P.GR0] = this.gr; p[P.GR1] = this.gr = this.tr; p[P.GATE] = this.gate; p[P.GATETO] = this.gateTo; p[P.FADE] = this.fade; p[P.FADETO] = this.fadeTo; p[P.CONSOLE] = light ? 0 : 1;
    this.x.spot_run(this.seat, n); this.gate = p[P.GATE]; this.fade = p[P.FADE]; return p[P.TOP];
  }
  /** Slowly brings gear that is louder or softer than the rest towards the middle. `own` = the instrument's own volume knob, in dB: that is left alone. */
  even(n, on, own) {
    const s = n / this.sr, power = (this.quick ? this.x.spot_hear(this.seat, n) : this.ear.hear(this.L, this.R, n)) * Math.pow(10, -own / 10);
    if (own > -30 && power > 3e-6) { // as the loudness meters do it: the average of what is less than 10 dB under the average
      if (power > this.mean * 0.1) { this.heard += s; this.mean += (power - this.mean) * Math.min(1, s / Math.min(3, 0.35 + this.heard)); } else this.mean *= 1 - 0.25 * s;
    }
    const goal = on ? clamp(0.92 * (this.aim - lufs(this.mean) - 20 * Math.log10(this.trim)), -10, 12) : 0, most = (goal < this.fix ? 9 : 2.5) * s; this.fix += clamp(goal - this.fix, -most, most);
  }
  /** @returns {boolean} false when there is nothing to hear */
  run(n, playing, others, auto, own, light) {
    const { L, R, outL, outR } = this;
    if (!playing && !this.awake) { if (this.moving) { this.now.set(this.want); this.moving = 0; this.settle(true); } this.level(others); this.gl = this.tl; this.gr = this.tr; this.gate = this.gateTo; this.peak = 0; return false; }
    if (this.moving) { this.moving--; const g = this.moving ? 0.07 : 1; for (let i = 0; i < this.now.length; i++) this.now[i] += (this.want[i] - this.now[i]) * g; this.settle(false); }
    if (playing) this.even(n, auto, own);
    const to = this.trim * db(this.fix); let top = 0;
    if (this.quick) { top = this.runQuick(n, others, to, light); this.peak = top * Math.max(this.gl, this.gr) * this.gate * this.fade; if (playing || top > 2e-6) this.still = 0; else this.still += n; this.awake = this.still < 0.06 * this.sr; return true; }
    let g = this.gIn; const up = (to - g) / n; for (let i = 0; i < n; i++) { g += up; L[i] *= g; R[i] *= g; } this.gIn = to;
    if (this.air && (this.mix > 0 || this.mixWas > 0)) this.air.drive(L, R, n, this.force, this.mixWas, this.mix, this.was, this.after); this.mixWas = this.mix; this.was = this.after;
    for (let k = 0; k < this.used; k++) this.eq[k].run(L, R, n);
    this.tone[0].run(L, R, n); this.tone[1].run(L, R, n); this.tone[2].run(L, R, n);
    this.squeeze.run(L, R, n); this.wide.run(L, R, n);
    this.level(others);
    let a = this.gl, b = this.gr, m = this.gate, f = this.fade; const da = (this.tl - a) / n, dbb = (this.tr - b) / n, ds = 1 / (0.012 * this.sr), df = 1 / (0.005 * this.sr);
    for (let i = 0; i < n; i++) {
      a += da; b += dbb; m += clamp(this.gateTo - m, -ds, ds); f += clamp(this.fadeTo - f, -df, df);
      const x = L[i] * a * m * f, y = R[i] * b * m * f, p = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (p > top) top = p; outL[i] = x; outR[i] = y;
    }
    this.gl = this.tl; this.gr = this.tr; this.gate = m; this.fade = f; this.peak = top * Math.max(a, b) * m * f;
    if (this.air && !light) this.air.run(this.place, outL, outR, n, 1, 1, 2, 2); // at its middle this stage gives half
    if (playing || top > 2e-6) this.still = 0; else this.still += n;
    this.awake = this.still < 0.06 * this.sr; return true;
  }
  level(others) { const v = fader(this.now[0]), p = this.now[1]; this.tl = v * Math.min(1, 1 - p); this.tr = v * Math.min(1, 1 + p); this.gateTo = this.mute || (others && !this.solo) ? 0 : 1; }
}
