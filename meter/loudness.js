// Loudness as the broadcast world measures it (ITU-R BS.1770-4, EBU Tech 3341 and 3342).
// Pure numbers, no page and no clock, so it runs in the sound thread and in tests alike.
// Written from the standards' own formulas. Nothing is allocated after the constructor.

const FLOOR = -70;            // the absolute gate; anything softer does not count
const LOW = -70, STEP = 0.05, BINS = 1700;   // histogram of block loudness from -70 to +15 LUFS

/** Second order filter, one state for each side. */
class Biquad {
  constructor(b0, b1, b2, a1, a2) { Object.assign(this, { b0, b1, b2, a1, a2 }); this.s = new Float64Array(4); }
  run(x, c) {
    const s = this.s, i = c * 2, y = this.b0 * x + s[i];
    s[i] = this.b1 * x - this.a1 * y + s[i + 1]; s[i + 1] = this.b2 * x - this.a2 * y;
    return y;
  }
  clear() { this.s.fill(0); }
}

/** The ear's rough curve: highs lifted by 4 dB, deep bass cut. Worked out for any sample rate. */
export function kWeighting(rate) {
  let K = Math.tan(Math.PI * 1681.974450955533 / rate), Q = 0.7071752369554196;
  const Vh = Math.pow(10, 3.999843853973347 / 20), Vb = Math.pow(Vh, 0.4996667741545416);
  let a0 = 1 + K / Q + K * K;
  const shelf = new Biquad((Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0);
  K = Math.tan(Math.PI * 38.13547087602444 / rate); Q = 0.5003270373238773; a0 = 1 + K / Q + K * K;
  return [shelf, new Biquad(1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0)];
}

const lufs = (energy) => energy > 0 ? -0.691 + 10 * Math.log10(energy) : -Infinity;

/** Block energies sorted into narrow bins, so an hour of music takes no more memory than a second. */
class Gate {
  constructor() { this.count = new Float64Array(BINS); this.sum = new Float64Array(BINS); }
  add(energy) {
    const l = lufs(energy); if (!(l >= FLOOR)) return;
    const i = Math.min(BINS - 1, Math.floor((l - LOW) / STEP)); this.count[i]++; this.sum[i] += energy;
  }
  /** Mean energy of all blocks from bin `from` up. */
  mean(from = 0) { let n = 0, s = 0; for (let i = Math.max(0, from); i < BINS; i++) { n += this.count[i]; s += this.sum[i]; } return n ? s / n : 0; }
  /** The first bin not more than `under` LU below the average. */
  floor(under) { return Math.ceil((lufs(this.mean()) - under - LOW) / STEP); }
  integrated() { const m = this.mean(); return m ? lufs(this.mean(this.floor(10))) : -Infinity; }
  range() {
    if (!this.mean()) return 0;
    const from = Math.max(0, this.floor(20)); let n = 0; for (let i = from; i < BINS; i++) n += this.count[i];
    if (n < 2) return 0;
    let lo = -1, hi = -1, k = 0;
    for (let i = from; i < BINS; i++) { k += this.count[i]; if (lo < 0 && k > 0.1 * (n - 1)) lo = i; if (hi < 0 && k > 0.95 * (n - 1)) { hi = i; break; } }
    return Math.max(0, (hi - lo) * STEP);
  }
  clear() { this.count.fill(0); this.sum.fill(0); }
}

const TAPS = 12, OVER = 4;
/** The peaks between the samples: four times the sample rate through a windowed sinc. */
function peakTable() {
  const N = TAPS * OVER, t = new Float64Array(N);
  for (let p = 0; p < OVER; p++) {
    let sum = 0;
    for (let k = 0; k < TAPS; k++) {
      const x = k - (TAPS / 2 - 1) - p / OVER, w = 0.5 + 0.5 * Math.cos(Math.PI * x / (TAPS / 2 + 0.5));
      t[p * TAPS + k] = (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * w; sum += t[p * TAPS + k];
    }
    for (let k = 0; k < TAPS; k++) t[p * TAPS + k] /= sum;
  }
  return t;
}
const PEAK = peakTable();

export class Loudness {
  /** @param {number} rate */
  constructor(rate) {
    this.rate = rate; this.hop = Math.round(rate / 10);
    [this.shelf, this.cut] = kWeighting(rate);
    this.parts = new Float64Array(30);       // energy of the last 30 tenths of a second
    this.short = new Gate(); this.whole = new Gate();
    this.line = new Float64Array(TAPS * 4);  // last samples of both sides, written twice so a read never wraps
    /** What the screens read. Loudness in LUFS, range in LU, peaks in dB; `match` 1 = both sides alike, 0 = wide, below 0 = cancels in mono. */
    this.now = { momentary: -Infinity, short: -Infinity, integrated: -Infinity, range: 0, peak: -Infinity, peakNow: -Infinity, topMomentary: -Infinity, topShort: -Infinity, match: 1, left: -Infinity, right: -Infinity, seconds: 0 };
    this.reset();
  }

  /** Start measuring a new song. */
  reset() {
    this.shelf.clear(); this.cut.clear(); this.parts.fill(0); this.short.clear(); this.whole.clear(); this.line.fill(0);
    this.at = 0; this.energy = 0; this.done = 0; this.w = 0; this.peak = 0; this.top = 0; this.ll = 0; this.rr = 0; this.lr = 0; this.pl = 0; this.pr = 0;
    Object.assign(this.now, { momentary: -Infinity, short: -Infinity, integrated: -Infinity, range: 0, peak: -Infinity, peakNow: -Infinity, topMomentary: -Infinity, topShort: -Infinity, match: 1, left: -Infinity, right: -Infinity, seconds: 0 });
  }

  /** @returns {boolean} true when `now` has new numbers (ten times a second) */
  feed(L, R, n = L.length) {
    let fresh = false;
    const line = this.line, off = TAPS * 2;
    for (let i = 0; i < n; i++) {
      const l = L[i], r = R[i];
      const a = this.cut.run(this.shelf.run(l, 0), 0), b = this.cut.run(this.shelf.run(r, 1), 1);
      this.energy += a * a + b * b; this.ll += l * l; this.rr += r * r; this.lr += l * r;
      const al = Math.abs(l), ar = Math.abs(r); if (al > this.pl) this.pl = al; if (ar > this.pr) this.pr = ar;
      const w = this.w; line[w] = line[w + TAPS] = l; line[off + w] = line[off + w + TAPS] = r; this.w = (w + 1) % TAPS;
      // Between-sample peaks only matter near the loudest sample so far, which saves most of the work.
      if (Math.max(al, ar) > this.peak * 0.35 || this.near > 0) {
        this.near = Math.max(al, ar) > this.peak * 0.35 ? TAPS : this.near - 1;
        const from = this.w;
        for (let p = 0; p < OVER; p++) {
          let x = 0, y = 0;
          for (let k = 0; k < TAPS; k++) { const c = PEAK[p * TAPS + k]; x += line[from + TAPS - 1 - k] * c; y += line[off + from + TAPS - 1 - k] * c; }
          x = Math.abs(x); y = Math.abs(y); if (x > this.pl) this.pl = x; if (y > this.pr) this.pr = y; if (y > x) x = y; if (x > this.peak) this.peak = x;
        }
      }
      if (++this.at === this.hop) { this.tenth(); fresh = true; }
    }
    return fresh;
  }

  tenth() {
    const now = this.now, parts = this.parts;
    parts[this.done % 30] = this.energy / this.hop; this.done++;
    const mean = (k) => { let s = 0; for (let i = 0; i < k; i++) s += parts[(this.done - 1 - i + 60) % 30]; return s / k; };
    if (this.peak > this.top) this.top = this.peak;
    now.peakNow = 20 * Math.log10(this.peak); now.peak = 20 * Math.log10(this.top);
    if (this.done >= 4) { const e = mean(4); this.whole.add(e); now.momentary = lufs(e); if (now.momentary > now.topMomentary) now.topMomentary = now.momentary; now.integrated = this.whole.integrated(); }
    if (this.done >= 30) { const e = mean(30); this.short.add(e); now.short = lufs(e); if (now.short > now.topShort) now.topShort = now.short; now.range = this.short.range(); }
    now.left = 20 * Math.log10(this.pl); now.right = 20 * Math.log10(this.pr);
    const both = Math.sqrt(this.ll * this.rr); now.match = both > 1e-9 ? this.lr / both : 1;
    now.seconds = this.done / 10;
    this.at = 0; this.energy = 0; this.peak = 0; this.near = 0; this.ll = this.rr = this.lr = 0; this.pl = this.pr = 0;
  }
}
