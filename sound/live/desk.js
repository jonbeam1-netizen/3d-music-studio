// The live desk: a channel for each gear spot, one short room, one long space, one tempo echo, the pedal board if
// there is one, and the end of the line: warm wires, tape, glue, limiter. The same stages, in the same order and at
// the same level as in the liked clips (tools/engines_clips.js). No delay anywhere; silence costs next to nothing.
import { Band, Ear, Echo, Limiter, Space, clamp, db, lufs } from './parts.js';
import { AIM, Strip, stages, tamed } from './strip.js';
import { ECHO_TIMES, WHOLE, keep, startsOf } from './controls.js';

export const BLOCK = 128, WAYS = 6; // WAYS: how many channels the pedal board can hear
export const SEND = [0.7, 0.7, 0.6]; // room, space, echo: how much the knob sends all the way up
const DRIVE = 0, TAPE = 1, GLUE = 2, BUSS = 3, OUT = 4.8, TOP = -2; // dB at the end: a piece alone comes out at about -16 LUFS, all six at about -14 (the clips: 2 dB more); nothing passes TOP
export const ROOM = { size: 0.45, time: 0.45, wait: 8, low: 250, high: 7000, dark: 4500, early: 0.8, sway: 0.2 };
export const HALL = { size: 0.9, time: 1.9, wait: 22, low: 300, high: 6000, dark: 3600, early: 0.4, sway: 0.4 };
const BY = new Map(WHOLE.map((k) => [k.id, k])), GLIDING = ['warmth', 'glue'];

export class LiveDesk {
  constructor(sr, spots = 6) {
    this.sr = sr; const buf = () => new Float64Array(BLOCK), f32 = () => new Float32Array(BLOCK);
    this.airs = []; this.strips = []; for (let i = 0; i < spots; i++) this.add(); if (!spots) this.airs.push(stages(sr)); this.air = this.airs[0];
    this.L = f32(); this.R = f32(); this.sL = [buf(), buf(), buf()]; this.sR = [buf(), buf(), buf()]; this.dryL = f32(); this.dryR = f32(); this.wL = f32(); this.wR = f32(); this.fed = [false, false, false];
    this.room = new Space(sr, ROOM); this.hall = new Space(sr, HALL); this.echo = new Echo(sr);
    this.cut = new Band(sr); this.cut.set('cut', 28); this.limiter = new Limiter(sr, TOP); /** What comes back from the effects board: a channel like the others, but nothing is changed on it before somebody turns a knob. */ this.ret = new Strip(sr, BLOCK, this.air, 8); this.ret.set('width', 0.1); this.ret.look(0, []); this.ear = new Ear(sr);
    this.board = null; this.bpm = 92; this.beats = 0; this.light = false; this.awake = false; this.still = 0; this.ride = 0; this.gRide = 1; this.back = 1; this.backTo = 1; this.least = 1; this.peakL = 0; this.peakR = 0; this.problems = 0;
    this.want = startsOf(WHOLE); this.now = { ...this.want }; this.moving = 0; this.had = new Float64Array(4); this.mix = this.tape = this.glued = 0; this.after = 1; this.settle(); this.timing(); this.hold();
  }
  /** How the stages at the end stand now, to glide from there in the next block. */
  hold() { const h = this.had; h[0] = this.mix; h[1] = this.tape; h[2] = this.glued; h[3] = this.after; }
  wake() { if (this.air) return; this.airs = this.airs.map(() => stages(this.sr)); this.air = this.airs[0]; if (!this.air) return; this.strips.forEach((s, i) => s.wake(this.airs[i >> 3])); this.ret.wake(this.air); this.settle(); this.hold(); }
  add() { const i = this.strips.length; if (!(i & 7)) this.airs.push(stages(this.sr)); this.strips.push(new Strip(this.sr, BLOCK, this.airs[i >> 3], i & 7)); }
  set(id, v) {
    const k = BY.get(id); if (!k || id === 'volume') return; this.want[id] = keep(k, v); this.moving = 100;
    if (id === 'echoTime' || id === 'echoAgain') this.timing();
    if (id === 'roomSize') { const m = Math.pow(2, (this.want.roomSize - 0.5) * 2.6); this.room.time(ROOM.time * m); this.hall.time(HALL.time * m); }
    if (id === 'limiter') this.limiter.on = this.want.limiter;
  }
  /** @param {number} [beats] beats since the studio's beat began, for pedals that move with it */
  tempo(bpm, beats) { if (bpm >= 20 && bpm <= 400) { this.bpm = bpm; this.timing(); } if (Number.isFinite(beats)) this.beats = beats; if (this.board) this.board.clock(this.bpm, beats); }
  timing() { this.echo.set(60 / this.bpm * ECHO_TIMES[this.want.echoTime], 0.75 * this.want.echoAgain); }
  /** The lighter way for weak computers: without the wires around the mix and with a plainer tape. */
  quality(light) { this.light = !!light; this.settle(); }
  settle() {
    const w = this.now.warmth, a = this.air; if (!a) return;
    const force = 1.75 * w, mix = Math.min(1, w * 20) * (0.2 + 0.5 * w); this.mix = mix; this.after = tamed(force, mix); this.force = force; this.tape = Math.min(0.85, 2.33 * w); this.glued = Math.min(1, this.now.glue * 20);
    a.put(DRIVE, 1, 0); a.put(DRIVE, 2, 1); a.put(DRIVE, 3, 1); a.put(TAPE, 0, 0.5 + 0.15 * w); a.put(TAPE, 1, 0.2); a.put(TAPE, 2, 0.15); a.put(TAPE, 3, 0.05); a.put(TAPE, 4, 0.5); a.put(TAPE, 5, 1); a.put(GLUE, 0, this.now.glue); a.put(GLUE, 1, 0.5); a.put(GLUE, 2, 1); a.put(BUSS, 0, 0.5);
  }
  /** Adds one finished channel to the mix, and to room, space and echo as far as its knobs say. from, to: how much of it is let through. */
  join(s, x, y, n, from, to) {
    const { L, R, sL, sR, fed } = this;
    if (from === 1 && to === 1) for (let k = 0; k < n; k++) { L[k] += x[k]; R[k] += y[k]; } else if (from > 0 || to > 0) { let g = from; const up = (to - from) / n; for (let k = 0; k < n; k++) { g += up; L[k] += x[k] * g; R[k] += y[k] * g; } }
    for (let q = 0; q < 3; q++) { const end = s.now[8 + q] * SEND[q] * to; let g = s.sent[q]; s.sent[q] = end; if (end < 1e-4 && g < 1e-4) continue; fed[q] = true; const a = sL[q], b = sR[q], up = (end - g) / n; for (let k = 0; k < n; k++) { g += up; a[k] += x[k] * g; b[k] += y[k] * g; } }
  }
  /** Rooms, echo and the effects board fall silent, without a click: for "stop everything". */
  hush() { this.backTo = 0; if (this.board) this.ret.fadeTo = 0; }

  /** One block. playing[i] = the gear of channel i sounds; own[i] = its own volume knob in dB. take = the recorder, or null. @returns {boolean} false = silence */
  run(outL, outR, n, playing, own, take) {
    const { L, R, sL, sR, strips, fed, board, dryL, dryR } = this, auto = this.want.level > 0; let any = false, others = false; const { ret } = this;
    this.beats += this.bpm / 60 * n / this.sr;
    // SOLO: the others fall silent. The board always stays open for what a soloed piece sends to it. SOLO on the board itself:
    // everybody goes on playing into it, but only what comes back is heard.
    for (let i = 0; i < strips.length; i++) if (strips[i].solo) others = true; const only = ret.solo && !!board, blink = n / (0.012 * this.sr);
    L.fill(0); R.fill(0); for (let k = 0; k < 3; k++) if (fed[k]) { sL[k].fill(0); sR[k].fill(0); fed[k] = false; }
    if (this.moving) { this.moving--; const g = this.moving ? 0.05 : 1; for (const id of GLIDING) this.now[id] += (this.want[id] - this.now[id]) * g; this.settle(); }
    for (let i = 0; i < strips.length; i++) {
      const s = strips[i], seen = only && !s.solo ? 0 : 1, was = s.shown, now = (s.shown += clamp(seen - was, -blink, blink)); if (!s.run(n, playing[i], others, auto, own[i], this.light)) continue;
      any = true; let x = s.outL, y = s.outR;
      if (board && i < WAYS) { dryL.fill(0); dryR.fill(0); board.send(i, x, y, n, 0, dryL, dryR); x = dryL; y = dryR; }
      this.join(s, x, y, n, was, now);
    }
    if (board) { ret.L.fill(0); ret.R.fill(0); const on = board.run(ret.L, ret.R, n, 0); if (ret.run(n, on, false, false, 0, true)) { any = true; this.join(ret, ret.outL, ret.outR, n, 1, 1); }
      if (ret.fadeTo === 0 && (ret.fade <= 0.0001 || !ret.awake)) { board.reset?.(); ret.clear(); ret.fade = ret.fadeTo = 1; } }
    const w = this.wL, z = this.wR; let rings = false; w.fill(0); z.fill(0);
    if (this.echo.run(sL[2], sR[2], w, z, n, fed[2])) rings = true;
    if (this.room.run(sL[0], sR[0], w, z, n, fed[0])) rings = true;
    if (this.hall.run(sL[1], sR[1], w, z, n, fed[1])) rings = true;
    if (rings) { any = true; const step = 1 / (0.01 * this.sr); let g = this.back; for (let k = 0; k < n; k++) { g += clamp(this.backTo - g, -step, step); L[k] += w[k] * g; R[k] += z[k] * g; } this.back = g; } else this.back = this.backTo;
    if (this.back === 0 && this.backTo === 0) { this.room.clear(); this.hall.clear(); this.echo.clear(); this.backTo = 1; }
    if (!any && !this.awake) { this.least = 1; this.peakL = this.peakR = 0; outL.fill(0); outR.fill(0); if (take) take.mix(L, R, outL, outR, n); return false; }
    // Makes room when many play: one slow hand on the whole mix, only ever down.
    const loud = lufs(this.ear.hear(L, R, n)), over = loud - (AIM + 1.5), goal = auto && over > 0 ? -0.85 * over : 0, s = n / this.sr;
    this.ride += (goal - this.ride) * Math.min(1, s / (goal < this.ride ? 0.35 : 1.6)); const g1 = db(this.ride); let g = this.gRide; const up = (g1 - g) / n;
    for (let k = 0; k < n; k++) { g += up; L[k] *= g; R[k] *= g; } this.gRide = g1;
    if (take) take.raw(L, R, n);
    if (this.air) {
      if (!this.light) this.air.run(BUSS, L, R, n);
      const h = this.had; if (h[0] > 0 || this.mix > 0) this.air.drive(L, R, n, this.force, h[0], this.mix, h[3], this.after);
      if (h[1] > 0 || this.tape > 0) this.air.run(TAPE, L, R, n, h[1], this.tape);
      if (h[2] > 0 || this.glued > 0) this.air.run(GLUE, L, R, n, h[2], this.glued);
      this.hold();
    }
    this.cut.run(L, R, n);
    const e = db(OUT); for (let k = 0; k < n; k++) { L[k] *= e; R[k] *= e; }
    this.least = this.limiter.run(L, R, n); let a = 0, b = 0, bad = false;
    for (let k = 0; k < n; k++) { let x = L[k], y = R[k]; if (!(x > -2 && x < 2 && y > -2 && y < 2)) { x = y = 0; bad = true; } outL[k] = x; outR[k] = y; if (x > a) a = x; else if (-x > a) a = -x; if (y > b) b = y; else if (-y > b) b = -y; }
    if (bad) { this.problems++; this.ear.clear(); this.cut.clear(); this.limiter.g = 1; this.ride = 0; this.gRide = 1; for (const c of strips) c.clear(); ret.clear(); this.room.clear(); this.hall.clear(); this.echo.clear(); }
    this.peakL = a; this.peakR = b;
    if (any || a > 4e-6 || b > 4e-6) this.still = 0; else this.still += n; this.awake = this.still < 0.1 * this.sr;
    if (take) take.mix(L, R, outL, outR, n);
    return true;
  }
}
