// The live desk: a channel for each gear spot, one short room, one long space, one tempo echo, the pedal board if
// there is one, and the end of the line: warm wires, tape, glue, limiter. The same stages, in the same order and at
// the same level as in the liked clips (tools/engines_clips.js). No delay anywhere; silence costs next to nothing.
import { Band, Ear, Echo, Limiter, Space, clamp, db, lufs } from './parts.js';
import { AIM, SEATS, Strip, stages, tamed } from './strip.js';
import { Ears } from './floors.js';
import { ECHO_TIMES, WHOLE, keep, startsOf } from './controls.js';

export const BLOCK = 128, WAYS = 6; // WAYS: how many channels the pedal board can hear
export const SEND = [0.7, 0.7, 0.6]; // room, space, echo: how much the knob sends all the way up
const HERE = SEATS - 1; // channels the quick engine has room for (engines/src/desk.h); any more take the slower way and sound the same
const E = Object.freeze({ LIGHT: 0, FORCE: 1, MIX0: 2, MIX1: 3, AFTER0: 4, AFTER1: 5, TAPE0: 6, TAPE1: 7, GLUE0: 8, GLUE1: 9, LOUDER: 10, CEILING: 11, SAFE: 12, CUT: 13, LEAST: 24, PEAKL: 25, PEAKR: 26, BAD: 27 }); // its numbers for the end of the line
const WITHOUT = 0.442; // LIGHT leaves out the console, which halves what comes in; the same number as in desk.h
const DRIVE = 0, TAPE = 1, GLUE = 2, BUSS = 3, OUT = 4.8, TOP = -2; // dB at the end: a piece alone comes out at about -16 LUFS, all six at about -14 (the clips: 2 dB more); nothing passes TOP
export const ROOM = { size: 0.45, time: 0.45, wait: 8, low: 250, high: 7000, dark: 4500, early: 0.8, sway: 0.2 };
export const HALL = { size: 0.9, time: 1.9, wait: 22, low: 300, high: 6000, dark: 3600, early: 0.4, sway: 0.4 };
const BY = new Map(WHOLE.map((k) => [k.id, k])), GLIDING = ['warmth', 'glue'];

export class LiveDesk {
  constructor(sr, spots = 6) {
    this.sr = sr; const buf = () => new Float64Array(BLOCK), f32 = () => new Float32Array(BLOCK);
    this.airs = [stages(sr)]; this.air = this.airs[0]; this.strips = []; for (let i = 0; i < spots; i++) this.add();
    this.L = f32(); this.R = f32(); this.sL = [buf(), buf(), buf()]; this.sR = [buf(), buf(), buf()]; this.dryL = f32(); this.dryR = f32(); this.wL = f32(); this.wR = f32(); this.fed = [false, false, false];
    this.room = new Space(sr, ROOM); this.hall = new Space(sr, HALL); this.echo = new Echo(sr);
    this.cut = new Band(sr); this.cut.set('cut', 28); this.limiter = new Limiter(sr, TOP); /** What comes back from the effects board: a channel like the others, but nothing is changed on it before somebody turns a knob. */ this.ret = new Strip(sr, BLOCK, this.air, 8, HERE); this.ret.set('width', 0.1); this.ret.look(0, []); this.ret.floor = 0; /** what this player hears of it all */ this.ears = new Ears(this, () => new LiveDesk(sr, 0)); this.ear = new Ear(sr);
    this.quick = null; this.numbers = null; this.board = null; this.bpm = 92; this.beats = 0; this.light = false; this.awake = false; this.still = 0; this.ride = 0; this.gRide = 1; this.back = 1; this.backTo = 1; this.least = 1; this.peakL = 0; this.peakR = 0; this.problems = 0;
    this.want = startsOf(WHOLE); this.now = { ...this.want }; this.moving = 0; this.had = new Float64Array(4); this.mix = this.tape = this.glued = 0; this.after = 1; this.sit(); this.settle(); this.timing(); this.hold();
  }
  /** The quick engine takes over the meeting of the channels, the rooms and the end of the line, if it is there. */
  sit() {
    const x = this.air?.x; if (this.quick || !x || !x.end_run) return; const m = x.memory.buffer, at = x.bus_sound(), part = (i) => new Float32Array(m, at + i * 512, 128);
    this.quick = x; this.L = part(0); this.R = part(1); this.dryL = part(2); this.dryR = part(3); this.numbers = new Float64Array(m, x.end_numbers(), 32); this.longs(); this.timing(); // echo and rooms as they stand
    const n = this.numbers, c = this.cut; n[E.LOUDER] = db(OUT); n[E.CEILING] = db(TOP); n[E.CUT + 1] = c.b0; n[E.CUT + 2] = c.b1; n[E.CUT + 3] = c.b2; n[E.CUT + 4] = c.a1; n[E.CUT + 5] = c.a2;
  }
  longs() { const m = Math.pow(2, (this.want.roomSize - 0.5) * 2.6); this.room.time(ROOM.time * m); this.hall.time(HALL.time * m); if (this.quick) { this.quick.room_time(0, ROOM.time * m); this.quick.room_time(1, HALL.time * m); } }
  /** How the stages at the end stand now, to glide from there in the next block. */
  hold() { const h = this.had; h[0] = this.mix; h[1] = this.tape; h[2] = this.glued; h[3] = this.after; }
  wake() { this.ears.twin?.wake(); if (this.air) return; this.airs = this.airs.map(() => stages(this.sr)); this.air = this.airs[0]; if (!this.air) return; this.strips.forEach((s, i) => s.wake(this.airs[this.airOf(i)])); this.ret.wake(this.air); this.sit(); this.settle(); this.hold(); }
  airOf(i) { return i < HERE ? 0 : 1 + ((i - HERE) >> 3); }
  add() { const i = this.strips.length, a = this.airOf(i); if (a >= this.airs.length) this.airs.push(stages(this.sr)); this.strips.push(new Strip(this.sr, BLOCK, this.airs[a], i < HERE ? i & 7 : (i - HERE) & 7, i < HERE ? i : -1)); }
  set(id, v) {
    const k = BY.get(id); if (!k || id === 'volume') return; this.want[id] = keep(k, v); this.moving = 100;
    if (id === 'echoTime' || id === 'echoAgain') this.timing();
    if (id === 'roomSize') this.longs();
    if (id === 'limiter') this.limiter.on = this.want.limiter;
    if (this.ears.on) this.ears.twin.set(id, v);
  }
  /** @param {number} [beats] beats since the studio's beat began, for pedals that move with it */
  tempo(bpm, beats) { if (bpm >= 20 && bpm <= 400) { this.bpm = bpm; this.timing(); } if (Number.isFinite(beats)) this.beats = beats; if (this.board) this.board.clock(this.bpm, beats); if (this.ears.on) this.ears.twin.tempo(bpm, beats); }
  timing() { this.echo.set(60 / this.bpm * ECHO_TIMES[this.want.echoTime], 0.75 * this.want.echoAgain); if (this.quick) this.quick.echo_set(this.echo.want, this.echo.more); }
  /** The lighter way for weak computers: without the wires around the mix and with a plainer tape. */
  quality(light) { this.light = !!light; if (this.quick) this.quick.rooms_light?.(light ? 1 : 0); this.settle(); if (this.ears.on) this.ears.twin.quality(light); }
  settle() {
    const w = this.now.warmth, a = this.air; if (!a) return;
    const force = 1.75 * w, mix = Math.min(1, w * 20) * (0.2 + 0.5 * w); this.mix = mix; this.after = tamed(force, mix); this.force = force; this.tape = Math.min(0.85, 2.33 * w); this.glued = Math.min(1, this.now.glue * 20);
    a.put(DRIVE, 1, 0); a.put(DRIVE, 2, 1); a.put(DRIVE, 3, 1); a.put(TAPE, 0, 0.5 + 0.15 * w); a.put(TAPE, 1, 0.2); a.put(TAPE, 2, 0.15); a.put(TAPE, 3, 0.05); a.put(TAPE, 4, 0.5); a.put(TAPE, 5, 1); a.put(GLUE, 0, this.now.glue); a.put(GLUE, 1, 0.5); a.put(GLUE, 2, 1); a.put(BUSS, 0, 0.5);
  }
  /** Adds one finished channel to the mix, and to room, space and echo as far as its knobs say. from, to: how much of it is let through. */
  join(s, x, y, n, from, to, seat) {
    const { L, R, sL, sR, fed } = this;
    if (this.quick) {
      const g = s.sent, a = g[0], b = g[1], c = g[2]; for (let q = 0; q < 3; q++) { const end = s.now[8 + q] * SEND[q] * to; if (end >= 1e-4 || g[q] >= 1e-4) fed[q] = true; g[q] = end; }
      this.quick.bus_add(seat, n, from, to, a, g[0], b, g[1], c, g[2]); return;
    }
    if (from === 1 && to === 1) for (let k = 0; k < n; k++) { L[k] += x[k]; R[k] += y[k]; } else if (from > 0 || to > 0) { let g = from; const up = (to - from) / n; for (let k = 0; k < n; k++) { g += up; L[k] += x[k] * g; R[k] += y[k] * g; } }
    for (let q = 0; q < 3; q++) { const end = s.now[8 + q] * SEND[q] * to; let g = s.sent[q]; s.sent[q] = end; if (end < 1e-4 && g < 1e-4) continue; fed[q] = true; const a = sL[q], b = sR[q], up = (end - g) / n; for (let k = 0; k < n; k++) { g += up; a[k] += x[k] * g; b[k] += y[k] * g; } }
  }
  /** Rooms, echo and the effects board fall silent, without a click: for "stop everything". */
  hush() { this.backTo = 0; if (this.quick) this.quick.rooms_hush(); if (this.board) this.ret.fadeTo = 0; if (this.ears.on) this.ears.twin.hush(); }

  /** Makes room when many play: one slow hand on the whole mix, only ever down. @returns its gain now */
  makeRoom(loud, n, auto) { const over = loud - (AIM + 1.5), goal = auto && over > 0 ? -0.85 * over : 0; this.ride += (goal - this.ride) * Math.min(1, n / this.sr / (goal < this.ride ? 0.35 : 1.6)); return db(this.ride); }
  /** The second half of run() in the engine: rooms, echo and the end of the line, the same steps as below. */
  finish(outL, outR, n, any, auto, take) {
    const { quick: x, L, R, fed, numbers: e } = this;
    if (x.rooms_run(n, (fed[0] ? 1 : 0) | (fed[1] ? 2 : 0) | (fed[2] ? 4 : 0))) any = true;
    if (!any && !this.awake) { this.least = 1; this.peakL = this.peakR = 0; outL.fill(0); outR.fill(0); if (take) take.mix(L, R, outL, outR, n); return false; }
    const g = this.makeRoom(lufs(x.bus_hear(n)), n, auto); x.bus_gain(n, this.gRide, g); this.gRide = g; if (take) take.raw(L, R, n);
    const h = this.had; e[E.LIGHT] = this.light ? 1 : 0; e[E.FORCE] = this.force; e[E.MIX0] = h[0]; e[E.MIX1] = this.mix; e[E.AFTER0] = h[3]; e[E.AFTER1] = this.after; e[E.TAPE0] = h[1]; e[E.TAPE1] = this.tape; e[E.GLUE0] = h[2]; e[E.GLUE1] = this.glued; e[E.SAFE] = this.limiter.on; this.hold();
    x.end_run(n); outL.set(L); outR.set(R); this.least = e[E.LEAST]; const a = this.peakL = e[E.PEAKL], b = this.peakR = e[E.PEAKR];
    if (e[E.BAD]) { this.problems++; this.ride = 0; this.gRide = 1; x.end_clear(); x.rooms_clear(); for (const c of this.strips) c.clear(); this.ret.clear(); }
    if (any || a > 4e-6 || b > 4e-6) this.still = 0; else this.still += n; this.awake = this.still < 0.1 * this.sr;
    if (take) take.mix(L, R, outL, outR, n); return true;
  }

  /** The start of a block: nothing in the mix yet, and the knobs of the whole go one step further. */
  empty() { const { fed, sL, sR } = this; if (this.quick) { this.quick.bus_clear(); fed[0] = fed[1] = fed[2] = false; return; } this.L.fill(0); this.R.fill(0); for (let k = 0; k < 3; k++) if (fed[k]) { sL[k].fill(0); sR[k].fill(0); fed[k] = false; } }
  glide() { if (this.moving) { this.moving--; const g = this.moving ? 0.05 : 1; for (const id of GLIDING) this.now[id] += (this.want[id] - this.now[id]) * g; this.settle(); } }
  /** One block. playing[i] = the gear of channel i sounds; own[i] = its own volume knob in dB. take = the recorder, or null. heard = [left, right] for what this player hears (floors.js), if anybody asks. @returns {boolean} false = silence */
  run(outL, outR, n, playing, own, take, heard = null) {
    const { strips, board, dryL, dryR, quick } = this, ears = heard && this.ears.begin(n, playing) ? this.ears : null, auto = this.want.level > 0; let any = false, others = false; const { ret } = this;
    this.beats += this.bpm / 60 * n / this.sr;
    // SOLO: the others fall silent. The board always stays open for what a soloed piece sends to it. SOLO on the board itself:
    // everybody goes on playing into it, but only what comes back is heard.
    for (let i = 0; i < strips.length; i++) if (strips[i].solo) others = true; const only = ret.solo && !!board, blink = n / (0.012 * this.sr);
    this.empty(); this.glide();
    for (let i = 0; i < strips.length; i++) {
      const s = strips[i], seen = only && !s.solo ? 0 : 1, was = s.shown, now = (s.shown += clamp(seen - was, -blink, blink)); if (!s.run(n, playing[i], others, auto, own[i], this.light)) continue;
      any = true; let x = s.outL, y = s.outR, seat = s.seat;
      if (board && i < WAYS) { dryL.fill(0); dryR.fill(0); board.send(i, x, y, n, 0, dryL, dryR); x = dryL; y = dryR; seat = -1; } else if (quick && seat < 0) { dryL.set(x); dryR.set(y); }
      this.join(s, x, y, n, was, now, seat); if (ears) ears.join(i, s, x, y, n, was, now);
    }
    if (board) { ret.L.fill(0); ret.R.fill(0); const on = board.run(ret.L, ret.R, n, 0); if (ret.run(n, on, false, false, 0, true)) { any = true; this.join(ret, ret.outL, ret.outR, n, 1, 1, HERE); if (ears) ears.join(-1, ret, ret.outL, ret.outR, n, 1, 1); }
      if (ret.fadeTo === 0 && (ret.fade <= 0.0001 || !ret.awake)) { board.reset?.(); ret.clear(); ret.fade = ret.fadeTo = 1; } }
    const sounds = this.end(outL, outR, n, any, auto, take); if (heard) this.ears.end(heard[0], heard[1], outL, outR, n, auto); return sounds;
  }
  /** Rooms, echo and the end of the line, for what the channels have left in the mix and in the sends. */
  end(outL, outR, n, any, auto, take) {
    if (this.quick) return this.finish(outL, outR, n, any, auto, take); const { L, R, sL, sR, strips, fed, ret } = this;
    const w = this.wL, z = this.wR; let rings = false; w.fill(0); z.fill(0);
    if (this.echo.run(sL[2], sR[2], w, z, n, fed[2])) rings = true;
    if (this.room.run(sL[0], sR[0], w, z, n, fed[0])) rings = true;
    if (this.hall.run(sL[1], sR[1], w, z, n, fed[1])) rings = true;
    if (rings) { any = true; const step = 1 / (0.01 * this.sr); let g = this.back; for (let k = 0; k < n; k++) { g += clamp(this.backTo - g, -step, step); L[k] += w[k] * g; R[k] += z[k] * g; } this.back = g; } else this.back = this.backTo;
    if (this.back === 0 && this.backTo === 0) { this.room.clear(); this.hall.clear(); this.echo.clear(); this.backTo = 1; }
    if (!any && !this.awake) { this.least = 1; this.peakL = this.peakR = 0; outL.fill(0); outR.fill(0); if (take) take.mix(L, R, outL, outR, n); return false; }
    const g1 = this.makeRoom(lufs(this.ear.hear(L, R, n)), n, auto); let g = this.gRide; const up = (g1 - g) / n;
    for (let k = 0; k < n; k++) { g += up; L[k] *= g; R[k] *= g; } this.gRide = g1;
    if (take) take.raw(L, R, n);
    if (this.air) {
      if (!this.light) this.air.run(BUSS, L, R, n); else for (let k = 0; k < n; k++) { L[k] *= WITHOUT; R[k] *= WITHOUT; }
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
