// Six-operator FM: sine waves that push each other's phase. The 32 ways to wire six operators, the
// levels, and the four-rate four-level envelopes follow what is published about the classic keys.
//   [P] published   [R] remembered, not confirmed   [E] chosen here   (sound/SOURCES.md)

/** [P] Who pushes whom, "pusher>pushed"; `out` are heard; `loop` is the operator fed back into (from `from`). */
const W = (wires, out, loop, from = loop) => {
  const into = [[], [], [], [], [], []];
  for (const w of wires.split(' ').filter(Boolean)) into[+w[2] - 1].push(+w[0] - 1);
  return Object.freeze({ into, out: [...out].map((c) => +c - 1), loop: loop - 1, from: from - 1 });
};
export const ALGORITHMS = Object.freeze([
  W('2>1 6>5 5>4 4>3', '13', 6), W('2>1 6>5 5>4 4>3', '13', 2), W('3>2 2>1 6>5 5>4', '14', 6), W('3>2 2>1 6>5 5>4', '14', 6, 4),
  W('2>1 4>3 6>5', '135', 6), W('2>1 4>3 6>5', '135', 6, 5), W('2>1 4>3 5>3 6>5', '13', 6), W('2>1 4>3 5>3 6>5', '13', 4),
  W('2>1 4>3 5>3 6>5', '13', 2), W('3>2 2>1 5>4 6>4', '14', 3), W('3>2 2>1 5>4 6>4', '14', 6), W('2>1 4>3 5>3 6>3', '13', 2),
  W('2>1 4>3 5>3 6>3', '13', 6), W('2>1 4>3 5>4 6>4', '13', 6), W('2>1 4>3 5>4 6>4', '13', 2), W('2>1 3>1 5>1 4>3 6>5', '1', 6),
  W('2>1 3>1 5>1 4>3 6>5', '1', 2), W('2>1 3>1 4>1 5>4 6>5', '1', 3), W('3>2 2>1 6>4 6>5', '145', 6), W('3>1 3>2 5>4 6>4', '124', 3),
  W('3>1 3>2 6>4 6>5', '1245', 3), W('2>1 6>3 6>4 6>5', '1345', 6), W('3>2 6>4 6>5', '1245', 6), W('6>3 6>4 6>5', '12345', 6),
  W('6>4 6>5', '12345', 6), W('3>2 5>4 6>4', '124', 6), W('3>2 5>4 6>4', '124', 3), W('2>1 4>3 5>4', '136', 5),
  W('4>3 6>5', '1235', 6), W('4>3 5>4', '1236', 5), W('6>5', '12345', 6), W('', '123456', 6),
]);

const STEP = 20 * Math.log10(2) / 8; // [P] 0.7526 dB for each step of a level from 20 up
export const FLOOR = -90; // [P] about 90 dB from full to nothing
/** Level 0..99 to dB under full. [E] below 20, where the maker used a table we do not have. */
export const levelDb = (l) => (l >= 99 ? 0 : l >= 20 ? (l - 99) * STEP : -79 * STEP - (20 - l) * 1.6);
/** [P] A full pusher moves the phase by 13.1 radians: pi * 2^(33/16). Here in turns. */
export const FULL = Math.pow(2, 33 / 16) / 2;
/** [P] dB per second for a rate 0..99; `more` = quicker by key scaling, in 64ths. */
const RATES = Float64Array.from({ length: 65 }, (_, i) => { const n = Math.min(63, i); return 0.2819 * Math.pow(2, n >> 2) * (1 + 0.25 * (n & 3)); });
export function rateDb(r, more = 0) {
  let q = r * 41 / 64 + more; q = q < 0 ? 0 : q > 63 ? 63 : q;
  const w = q | 0;
  return RATES[w] + (RATES[w + 1] - RATES[w]) * (q - w); // the original only has whole steps
}

/** Four rates, four levels, in dB. Falls are straight in dB; rises are quick first, then slower [P]. */
export class DbEnvelope {
  constructor() { this.clear(); this.more = 0; }
  clear() { this.v = FLOOR; this.stage = 3; this.done = true; }
  start() { this.stage = 0; this.done = false; if (this.v < FLOOR + 40) this.v = FLOOR + 40; } // [P] jumps up 40 dB at once
  stop() { this.stage = 3; this.done = false; }
  /** @param {number} dt seconds @param {Float64Array} rate @param {Float64Array} level four of each from place `at` @returns {number} dB */
  next(dt, rate, level, at) {
    if (this.done && this.v === (this.stage === 3 ? FLOOR : level[at + this.stage])) return this.v;
    let left = dt;
    for (let n = 0; n < 4 && !this.done; n++) {
      const goal = this.stage === 3 ? FLOOR : level[at + this.stage]; // [E] every note ends, also where the original would drone on
      let r = rateDb(rate[at + this.stage], this.more), took = 0;
      if (this.stage === 3 && r < 8) r = 8; // [E] a note that was let go is always gone within 12 s
      if (goal > this.v) {
        // [P] rises by 2 + (6 dB steps still missing) times the rate; here as one smooth curve.
        const c = 9.03, x = c - this.v, y = c - goal, k = r / 6.02;
        took = Math.log(x / y) / k;
        this.v = took <= left ? goal : c - x * Math.exp(-k * left);
      } else {
        took = (this.v - goal) / r;
        this.v = took <= left ? goal : this.v - r * left;
      }
      if (took > left) break;
      left -= took;
      if (this.stage === 2 || this.stage === 3) this.done = true; else this.stage++;
    }
    return this.v;
  }
}

const SIZE = 4096, MASK = SIZE - 1, SINE = new Float64Array(SIZE + 1);
for (let i = 0; i <= SIZE; i++) SINE[i] = Math.sin(2 * Math.PI * i / SIZE);
const HIGH = SIZE * 256;

/**
 * Six operators of one note. Fill in `inc` (turns per sample) and call aim() with new gains every so
 * often; run() glides there, so nothing steps.
 */
export class SixOps {
  constructor() {
    this.phase = new Float64Array(6); this.inc = new Float64Array(6);
    this.gain = new Float64Array(6); this.step = new Float64Array(6);
    this.out = Array.from({ length: 6 }, () => new Float64Array(16));
    this.f1 = 0; this.f2 = 0; this.back = 0; this.still = new Uint8Array(6);
  }
  clear() { this.phase.fill(0); this.gain.fill(0); this.step.fill(0); this.f1 = 0; this.f2 = 0; }
  aim(op, gain) { this.step[op] = (gain - this.gain[op]) / 16; }
  /** Adds n (up to 16) samples to buf. `back` = how much of its own sound comes back, 0..1. */
  run(alg, buf, n) {
    const { phase, inc, gain, step, out, still } = this;
    let first = 5;
    if (alg.loop !== alg.from) { // the loop runs through two or three operators: one sample at a time
      const from = alg.from, back = this.back * FULL * 0.5, three = from === 3;
      const xa = out[5], xb = out[4], xc = out[3], wa = inc[5], wb = inc[4], wc = inc[3], da = step[5], db = step[4], dc = step[3];
      let f1 = this.f1, f2 = this.f2, pa = phase[5], pb = phase[4], pc = phase[3], ga = gain[5], gb = gain[4], gc = gain[3];
      for (let i = 0; i < n; i++) {
        let q = (pa + (f1 + f2) * back) * SIZE + HIGH, j = q | 0, a = SINE[j & MASK];
        let s = (a + (SINE[(j & MASK) + 1] - a) * (q - j)) * ga;
        xa[i] = s; ga += da; pa += wa; if (pa >= 1) pa -= 1;
        q = (pb + s * FULL) * SIZE + HIGH; j = q | 0; a = SINE[j & MASK];
        s = (a + (SINE[(j & MASK) + 1] - a) * (q - j)) * gb;
        xb[i] = s; gb += db; pb += wb; if (pb >= 1) pb -= 1;
        if (three) {
          q = (pc + s * FULL) * SIZE + HIGH; j = q | 0; a = SINE[j & MASK];
          s = (a + (SINE[(j & MASK) + 1] - a) * (q - j)) * gc;
          xc[i] = s; gc += dc; pc += wc; if (pc >= 1) pc -= 1;
        }
        f2 = f1; f1 = s;
      }
      phase[5] = pa; phase[4] = pb; gain[5] = ga; gain[4] = gb;
      if (three) { phase[3] = pc; gain[3] = gc; }
      this.f1 = f1; this.f2 = f2; first = from - 1;
      for (let o = 5; o >= from; o--) still[o] = 0;
    }
    for (let o = first; o >= 0; o--) {
      const x = out[o], from = alg.into[o], w = inc[o], d = step[o];
      let p = phase[o], g = gain[o];
      if (g === 0 && d === 0) {
        still[o] = 1; // nothing to hear: only its place moves on
        p += w * n; phase[o] = p - Math.floor(p);
        if (o === alg.loop) { this.f1 = 0; this.f2 = 0; }
        continue;
      }
      still[o] = 0;
      if (o === alg.loop) {
        const back = this.back * FULL * 0.5;
        let f1 = this.f1, f2 = this.f2;
        for (let i = 0; i < n; i++) {
          const q = (p + (f1 + f2) * back) * SIZE + HIGH, j = q | 0, a = SINE[j & MASK]; // [P] mean of the last two
          f2 = f1; f1 = (a + (SINE[(j & MASK) + 1] - a) * (q - j)) * g; x[i] = f1;
          g += d; p += w; if (p >= 1) p -= 1;
        }
        this.f1 = f1; this.f2 = f2;
      } else {
        let some = false;
        for (let k = 0; k < from.length; k++) {
          if (still[from[k]]) continue;
          const b = out[from[k]];
          if (some) for (let i = 0; i < n; i++) x[i] += b[i]; else for (let i = 0; i < n; i++) x[i] = b[i];
          some = true;
        }
        if (!some) for (let i = 0; i < n; i++) x[i] = 0;
        for (let i = 0; i < n; i++) {
          const q = (p + x[i] * FULL) * SIZE + HIGH, j = q | 0, a = SINE[j & MASK];
          x[i] = (a + (SINE[(j & MASK) + 1] - a) * (q - j)) * g;
          g += d; p += w; if (p >= 1) p -= 1;
        }
      }
      phase[o] = p; gain[o] = g;
    }
    const heard = alg.out, part = 1 / heard.length; // [P] shared out evenly, so more voices are not louder
    for (let k = 0; k < heard.length; k++) { if (still[heard[k]]) continue; const x = out[heard[k]]; for (let i = 0; i < n; i++) buf[i] += x[i] * part; }
  }
}
