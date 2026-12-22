// What every pedal of the effects board is built on: the knobs that glide, the foot switch that never
// clicks, the "is it still ringing?" flag that lets a silent pedal cost nothing, and a few small tools
// (delay line, filters, clipping at four times the speed). Nothing is allocated while sound runs.
// Own work from textbook maths. The half-band filter and the averaged tanh are the ones of
// sound/dsp/desk.js, copied so that the board stands on its own. Sources: sound/pedals/SOURCES.md

export const TAU = 2 * Math.PI;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const db = (x) => Math.pow(10, x / 20);
/** Keeps dying loops away from the slowest numbers a processor knows. */
export const TINY = 1e-18;
export const flush = (x) => (x > 1e-15 || x < -1e-15 ? x : 0);
/** Knob 0..1 to a frequency, even to the ear. */
export const hz = (u, lo, hi) => lo * Math.pow(hi / lo, u);

/** Knobs glide in steps of this many samples. */
export const STEP = 32;
const QUIET = 2e-6; // -114 dB: nobody hears that

export const knob = (id, label, def, tip, more = {}) => ({ id, label, min: 0, max: 1, default: def, tip, ...more });
export const pick = (id, label, steps, def, tip) => ({ id, label, min: 0, max: steps.length - 1, default: def, steps, tip });

/** Lengths in beats, for everything that keeps time with the studio. */
export const BEATS = Object.freeze([1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 1, 1.5, 2]);
export const BEAT_WORDS = Object.freeze(['1/4', '1/3', '1/2', '2/3', '3/4', '1', '1 1/2', '2']);

/** The studio beat, one for the whole board. `beats` = beats since the start, at the sample now being made. */
export class Beat {
  constructor() { this.bpm = 92; this.beats = 0; this.per = 0; }
}

/**
 * One pedal. A kind of pedal gives: static id, static knobs, and
 *   tune(now)         read the gliding knobs (called once per STEP while one moves)
 *   run(L, R, n, at)  change the sound in place, n is at most STEP
 *   clear()           forget everything that rings
 * `trails` = it adds its sound to the plain one and rings on after it is switched off; such a pedal
 * makes the plain sound itself, with this.k (0 = off, 1 = on, gliding by this.dk per sample), and
 * leaves the loudest sample it added in this.wet.
 */
export class Pedal {
  constructor(sr, beat = new Beat()) {
    this.sr = sr; this.beat = beat; this.knobs = this.constructor.knobs; this.trails = false; this.rest = Math.round(0.1 * sr);
    this.names = this.knobs.map((k) => k.id); this.byId = new Map(this.knobs.map((k) => [k.id, k])); this.jumps = this.knobs.map((k) => !!k.steps);
    this.params = {}; this.now = {}; for (const k of this.knobs) this.params[k.id] = this.now[k.id] = k.default;
    this.share = 1 - Math.exp(-STEP / (0.018 * sr)); this.moving = 0; this.span = Math.ceil(0.16 * sr / STEP);
    this.on = false; this.k = 0; this.dk = 0; this.speed = 1 / (0.014 * sr);
    this.a = new Float64Array(STEP); this.b = new Float64Array(STEP); this.fresh = true;
    this.still = this.rest; this.wet = 0; this.heard = 0; this.problems = 0;
  }
  /** True while the pedal still sounds by itself. A pedal that rests costs nothing. */
  get tail() { return this.still < this.rest; }
  setParam(id, v) {
    const k = this.byId.get(id); if (!k || !Number.isFinite(v)) return;
    v = clamp(v, k.min, k.max); this.params[id] = k.steps ? Math.round(v) : v; this.moving = this.span;
  }
  /** All knobs jump to where they are set. */
  snap() { for (const id of this.names) this.now[id] = this.params[id]; this.moving = 0; this.tune(this.now, true); this.fresh = false; }
  turn(on, atOnce = false) { this.on = !!on; if (atOnce) this.k = on ? 1 : 0; }
  reset() { this.clear(); this.still = this.rest; }
  clear() {} tune() {}

  /** In place, any n. */
  process(L, R, n, at = 0) {
    for (let done = 0; done < n; done += STEP) this.part(L, R, Math.min(STEP, n - done), at + done);
  }
  part(L, R, n, at) {
    const want = this.on ? 1 : 0, resting = this.still >= this.rest;
    if (this.k === 0 && want === 0 && (!this.trails || resting)) { this.fresh ||= this.moving > 0; this.dk = 0; if (!this.trails) this.still = this.rest; return; }
    let loud = 0; for (let i = at, e = at + n; i < e; i += 2) { const v = Math.abs(L[i]) + Math.abs(R[i]); if (v > loud) loud = v; }
    this.heard = loud;
    if (loud < QUIET && resting) { if (this.k !== want) this.k = want; this.dk = 0; return; }
    if (this.k === 0 && !this.trails) this.reset();          // starts clean, not with old sound in it
    if (this.fresh || (resting && this.moving)) this.snap(); // knobs turned in the silence are already there
    else if (this.moving) {
      this.moving--; const { now, params, names, jumps } = this, g = this.moving ? this.share : 1;
      for (let i = 0; i < names.length; i++) { const k = names[i]; if (jumps[i]) now[k] = params[k]; else now[k] += (params[k] - now[k]) * g; }
      this.tune(now, false);
    }
    const goal = want > this.k ? Math.min(want, this.k + this.speed * n) : Math.max(want, this.k - this.speed * n);
    this.dk = (goal - this.k) / n;
    if (this.trails || (this.k === 1 && goal === 1)) this.run(L, R, n, at);
    else {
      const { a, b } = this; for (let i = 0; i < n; i++) { a[i] = L[at + i]; b[i] = R[at + i]; }
      this.run(L, R, n, at);
      let k = this.k; for (let i = 0; i < n; i++) { k += this.dk; L[at + i] = a[i] + (L[at + i] - a[i]) * k; R[at + i] = b[i] + (R[at + i] - b[i]) * k; }
    }
    this.k = goal;
    let out = 0; for (let i = at, e = at + n; i < e; i += 2) { const v = Math.abs(L[i]) + Math.abs(R[i]); if (v > out) out = v; }
    const z = L[at + n - 1] + R[at + n - 1];
    if (!(z > -64 && z < 64)) { this.problems++; this.reset(); for (let i = at; i < at + n; i++) { L[i] = 0; R[i] = 0; } return; }
    // a pedal with trails that is switched off only listens to its own ringing
    if (this.trails ? (loud < QUIET || goal === 0) && this.wet < QUIET : loud < QUIET && out < QUIET) this.still += n; else this.still = 0;
  }
}

// ---- small tools ----

/** Tone control for two sides: 'cut' (low cut), 'top' (high cut), 'low', 'high' (shelves), 'bell'. */
export class Tone {
  constructor(sr) { this.sr = sr; this.b0 = 1; this.b1 = this.b2 = this.a1 = this.a2 = 0; this.clear(); }
  clear() { this.l1 = this.l2 = this.r1 = this.r2 = 0; }
  set(kind, f, gain = 0, q = 0.707) {
    const w = TAU * clamp(f, 5, this.sr * 0.45) / this.sr, c = Math.cos(w), a = Math.sin(w) / (2 * q), A = Math.pow(10, gain / 40);
    let b0, b1, b2, a0, a1, a2;
    if (kind === 'cut') { b0 = b2 = (1 + c) / 2; b1 = -1 - c; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else if (kind === 'top') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else if (kind === 'bell') { b0 = 1 + a * A; b1 = a1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a2 = 1 - a / A; }
    else {
      const s = kind === 'low' ? 1 : -1, z = 2 * Math.sqrt(A) * a;
      b0 = A * (A + 1 - s * (A - 1) * c + z); b1 = 2 * s * A * (A - 1 - s * (A + 1) * c); b2 = A * (A + 1 - s * (A - 1) * c - z);
      a0 = A + 1 + s * (A - 1) * c + z; a1 = -2 * s * (A - 1 + s * (A + 1) * c); a2 = A + 1 + s * (A - 1) * c - z;
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
  }
  run(L, R, n, at) {
    const { b0, b1, b2, a1, a2 } = this; let { l1, l2, r1, r2 } = this;
    for (let i = at, e = at + n; i < e; i++) {
      let x = L[i], y = b0 * x + l1; l1 = b1 * x - a1 * y + l2; l2 = b2 * x - a2 * y; L[i] = y;
      x = R[i]; y = b0 * x + r1; r1 = b1 * x - a1 * y + r2; r2 = b2 * x - a2 * y; R[i] = y;
    }
    this.l1 = flush(l1); this.l2 = flush(l2); this.r1 = flush(r1); this.r2 = flush(r2);
  }
}

/** One side of a delay line; reads between the samples with a smooth curve. */
export class Line {
  constructor(samples) { let s = 8; while (s < samples + 8) s *= 2; this.buf = new Float32Array(s); this.mask = s - 1; this.w = 0; }
  clear() { this.buf.fill(0); }
  write(x) { this.w = (this.w + 1) & this.mask; this.buf[this.w] = x; }
  /** The sound d samples ago, d at least 1. */
  read(d) {
    const p = this.w - d, i = Math.floor(p), f = p - i, m = this.mask, b = this.buf;
    const x0 = b[(i - 1) & m], x1 = b[i & m], x2 = b[(i + 1) & m], x3 = b[(i + 2) & m];
    const c1 = 0.5 * (x2 - x0), c2 = x0 - 2.5 * x1 + 2 * x2 - 0.5 * x3, c3 = 0.5 * (x3 - x0) + 1.5 * (x1 - x2);
    return ((c3 * f + c2) * f + c1) * f + x1;
  }
}

/** A slow, never repeating wander between -1 and 1, for belts, tape and old parts. */
export class Wander {
  constructor(sr, rate, seed) { this.step = rate * STEP / sr; this.s = seed; this.p = 1; this.x = 0; this.y = 0; }
  /** Once per STEP. */
  next() {
    this.p += this.step;
    if (this.p >= 1) { this.p -= 1; this.x = this.y; this.s = (Math.imul(this.s, 1664525) + 1013904223) | 0; this.y = this.s / 2147483648; }
    const t = this.p; return this.x + (this.y - this.x) * t * t * (3 - 2 * t);
  }
}

// ---- drive without false tones ----

// tanh and its running sum ln cosh, from a table with a smooth curve between the points.
const STEPS = 32, REACH = 9, SUM = new Float64Array(STEPS * REACH + 2), BEND = new Float64Array(STEPS * REACH + 2);
for (let i = 0; i < SUM.length; i++) { const x = i / STEPS; SUM[i] = x + Math.log1p(Math.exp(-2 * x)) - Math.LN2; BEND[i] = Math.tanh(x) / STEPS; }
export function logCosh(x) {
  const a = x < 0 ? -x : x; if (a >= REACH) return a - Math.LN2;
  const p = a * STEPS, i = p | 0, t = p - i, y = SUM[i], d = SUM[i + 1] - y, m = BEND[i], n = BEND[i + 1];
  return y + t * (m + t * (3 * d - 2 * m - n + t * (m + n - 2 * d)));
}
/** Hard clipping and its running sum. */
const hardSum = (u) => { const a = u < 0 ? -u : u; return a <= 1 ? 0.5 * u * u : a - 0.5; };
const hard = (u) => (u > 1 ? 1 : u < -1 ? -1 : u);

/** A bend whose value is averaged between each two samples (antiderivative anti-aliasing, first order). */
export class Soft {
  constructor() { this.clear(); }
  clear() { this.u = 0; this.s = 0; }
  next(u) { const d = u - this.u, s = logCosh(u), y = d > 1e-3 || d < -1e-3 ? (s - this.s) / d : Math.tanh(0.5 * (u + this.u)); this.u = u; this.s = s; return y; }
}
export class Hard {
  constructor() { this.clear(); }
  clear() { this.u = 0; this.s = 0; }
  next(u) { const d = u - this.u, s = hardSum(u), y = d > 1e-4 || d < -1e-4 ? (s - this.s) / d : hard(0.5 * (u + this.u)); this.u = u; this.s = s; return y; }
}

/** The numbers of an elliptic half-band filter made of all-passes (Valenzuela and Constantinides, 1983). */
function halfBand(count, edge) {
  const k = Math.tan((1 - 2 * edge) * Math.PI / 4) ** 2, root = Math.pow(1 - k * k, 0.25);
  const e = 0.5 * (1 - root) / (1 + root), e4 = e ** 4, q = e * (1 + e4 * (2 + e4 * (15 + 150 * e4)));
  const order = 2 * count + 1, out = new Float64Array(count);
  for (let c = 1; c <= count; c++) {
    let up = 0, down = 0.5;
    for (let i = 0, s = 1; i < 12; i++, s = -s) up += s * Math.pow(q, i * (i + 1)) * Math.sin((2 * i + 1) * c * Math.PI / order);
    for (let i = 1, s = -1; i < 12; i++, s = -s) down += s * Math.pow(q, i * i) * Math.cos(2 * i * c * Math.PI / order);
    const w = (Math.pow(q, 0.25) * up / down) ** 2, x = Math.sqrt((1 - w * k) * (1 - w / k)) / (1 + w);
    out[c - 1] = (1 - x) / (1 + x);
  }
  return out;
}
const STEEP = halfBand(8, 0.03), EASY = halfBand(4, 0.12);

/** Double speed and back for one side, with almost no delay (a few samples of phase, no waiting). */
export class Twice {
  constructor(easy = false) {
    const c = easy ? EASY : STEEP, h = c.length / 2; this.h = h;
    this.c0 = Float64Array.from({ length: h }, (_, i) => c[2 * i]); this.c1 = Float64Array.from({ length: h }, (_, i) => c[2 * i + 1]);
    this.s = [0, 1, 2, 3].map(() => new Float64Array(2 * h)); this.a = 0; this.b = 0;
  }
  clear() { for (const s of this.s) s.fill(0); }
  way(c, s, v) { for (let i = 0, j = 0; i < c.length; i++, j += 2) { const o = s[j] + c[i] * (v - s[j + 1]); s[j] = v; s[j + 1] = o; v = o; } return v; }
  /** One in, two out: this.a, then this.b. */
  up(x) { this.a = this.way(this.c0, this.s[0], x + TINY); this.b = this.way(this.c1, this.s[1], x + TINY); }
  /** Two in, one out. */
  down(a, b) { return 0.5 * (this.way(this.c0, this.s[2], b) + this.way(this.c1, this.s[3], a)); }
}

/** Mix law of everything that adds to the plain sound: both full in the middle. */
export const dryOf = (mix) => Math.min(1, 2 * (1 - mix));
export const wetOf = (mix) => Math.min(1, 2 * mix);

/** A soft stop for loops, close to tanh and cheap: never above 1. */
export const bend = (x) => { if (x > 3) return 1; if (x < -3) return -1; const q = x * x; return x * (27 + q) / (27 + 9 * q); };
