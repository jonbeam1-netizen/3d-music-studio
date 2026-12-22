// What the scopes see: the last third of a second of every signal, on one common count of samples.
// The tap (tap/tap.js) writes real sound into it. Without sound the count goes on by itself, so the
// built-in test tones always work. Nothing is allocated after the start.

export const RING = 16384, MASK = RING - 1;
/** Everything a scope can listen to: the mix, the six machines, the giant synth, what is plugged into its SCOPE X and SCOPE Y sockets, and what stands beside the tables. */
export const SOURCES = ['all', 'spot1', 'spot2', 'spot3', 'spot4', 'spot5', 'spot6', 'wall', 'scope', 'bowls', 'dice', 'floor', 'drumSet', 'deck'];

export class Source { constructor() { this.L = new Float32Array(RING); this.R = new Float32Array(RING); this.used = false; } }

const LAG = 1300; // the moving beam stays this many samples behind, so uneven delivery is never seen

export class Feed {
  constructor(rate = 48000) {
    this.rate = rate; this.written = RING; this.head = this.pos = RING - LAG; this.from = this.head; this.live = 0;
    /** @type {Map<string, Source>} */ this.map = new Map(SOURCES.map((id) => [id, new Source()]));
    this.want = 0; // which sources somebody looks at right now, one bit each; the tap reads it
  }
  /** A signal by name. Asking for it also tells the tap to deliver it. */
  get(id) { const i = SOURCES.indexOf(id); if (i >= 0) this.want |= 1 << i; return this.map.get(id) || this.map.get('all'); }

  /** The tap starts a batch of `n` new samples; returns where they go. `gap` samples were lost before it. */
  begin(n, gap = 0) {
    if (gap > 0) { const g = Math.min(gap, RING); for (const s of this.map.values()) for (let i = 0; i < g; i++) { const k = (this.written + i) & MASK; s.L[k] = s.R[k] = 0; } this.written += g; }
    const at = this.written; this.written += n; this.live = 0.4; return at;
  }
  /** Samples of one source: both sides lie in one list, starting at `l` and `r`. */
  put(id, at, data, l, r, n) { const s = this.map.get(id); for (let i = 0; i < n; i++) { const k = (at + i) & MASK; s.L[k] = data[l + i]; s.R[k] = data[r + i]; } }
  silence(id, at, n) { const s = this.map.get(id); for (let i = 0; i < n; i++) { const k = (at + i) & MASK; s.L[k] = s.R[k] = 0; } }

  /** Once per picture. Moves the smooth reading place [from, head) that moving beams draw. */
  update(dt) {
    this.live -= dt;
    if (this.live <= 0) { const n = Math.min(4096, Math.round(this.rate * dt)), at = this.written; this.written += n; for (const id of SOURCES) this.silence(id, at, n); }
    const goal = this.written - LAG, step = this.rate * dt, off = goal - (this.pos + step); let from = this.pos;
    if (Math.abs(off) > 6000) { this.pos = goal; from = goal - Math.min(step, 3200); }
    else this.pos = Math.max(from, Math.min(this.written - 6, this.pos + step + off * Math.min(0.5, dt * 2.5)));
    this.head = Math.floor(this.pos); this.from = Math.max(Math.floor(from), this.head - 3600); // whole samples, so two pictures join without a seam
    this.want = 0;
  }
}

/** The value between two samples (short windowed sinc), for finding the exact moment of a crossing. */
export function between(ring, t) {
  const i = Math.floor(t), f = t - i; if (f < 1e-6) return ring[i & MASK];
  const s = Math.sin(Math.PI * f) / Math.PI; let v = 0, w = 0;
  for (let k = -3; k <= 4; k++) { const x = f - k, c = Math.cos(x * Math.PI / 8), h = (k & 1 ? -s : s) / x * c * c; v += ring[(i + k) & MASK] * h; w += h; }
  return v / w;
}
