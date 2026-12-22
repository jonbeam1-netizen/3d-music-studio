// The live level in dB: what everybody looks at first. 0 dB is the ceiling: above it sound breaks up.
// Fed ten times a second with the peaks of all sound together (meter.js), before the player's own volume and mute.
// The red light comes on for three things that are really wrong, and stays until somebody clicks it or a new song starts:
//   all sound together goes over 0 dB; the live gear does with SAFETY off (then its edge breaks up);
//   SAFETY has to take off more than HARD dB. Behind that limiter the sound itself never goes over, so without this
//   nobody would hear of it. In ordinary play with four to six machines SAFETY takes 2 to 7 dB off short peaks, which
//   is its job: that is only said in words (`caught`), it is no alarm.

export const SILENT = -70, NEAR = -6, OVER = -1, HARD = 9; // dB: silence below, yellow from NEAR on, red from OVER on
const HOLD = 10, FALL = 2;                             // tenths of a second a highest value stands; dB a bar falls in a tenth
const TOP = Math.pow(10, -2 / 20) * 1.12, KNEE = 0.999 * 0.8, ROOM = 0.999 - KNEE; // the limiter of sound/live (Limiter in parts.js, TOP in desk.js)
const dB = (v) => 20 * Math.log10(v), calm = (v) => (v > SILENT ? v : -Infinity);

/** How high the live gear would have gone in dB without the end stage. peak = what came out (0..1), work = how much SAFETY took (0..1). */
export const before = (peak, work, safety = true) => {
  if (safety) return work > 0.002 ? dB(TOP / (1 - Math.min(work, 0.999))) : dB(peak);
  return dB(peak <= KNEE ? peak : KNEE + ROOM * Math.atanh(Math.min(0.99999, (peak - KNEE) / ROOM))); // off: only the soft edge under 0 dB is left
};

export class Peaks {
  constructor() { this.a = new Float64Array(HOLD); this.b = new Float64Array(HOLD); this.c = new Float64Array(3 * HOLD); this.reset(); }
  reset() { this.a.fill(-Infinity); this.b.fill(-Infinity); this.c.fill(0); this.work = 0; /** the most SAFETY took off in the last three seconds, dB */ this.caught = 0; this.n = 0; /** bars, falling calmly */ this.left = this.right = -Infinity; /** highest of the last second */ this.topLeft = this.topRight = this.live = -Infinity; this.clear(); }
  /** Red light off. */
  clear() { /** how far over 0 dB it went, 0 = never; held = SAFETY took all of that off */ this.over = 0; this.held = false; }
  take({ left, right }) {
    const i = this.n++ % HOLD, l = this.a[i] = calm(left), r = this.b[i] = calm(right);
    this.left = calm(Math.max(l, this.left - FALL)); this.right = calm(Math.max(r, this.right - FALL));
    this.topLeft = Math.max(...this.a); this.topRight = Math.max(...this.b); this.live = Math.max(this.topLeft, this.topRight);
    this.went(Math.max(l, r), false); this.c[(this.n - 1) % this.c.length] = this.work; this.work = 0; this.caught = Math.max(...this.c);
  }
  /** The live gear's own end stage, from sound.watchLevels. */
  guard(v, safety) { const p = Math.max(v[0], v[1]); if (p < 0.01) return; const q = before(p, v[2], safety); if (!safety) this.went(q, false); else { if (q > this.work) this.work = q; if (q > HARD) this.went(q, true); } }
  went(v, held) { if (v > 0.05 && v > this.over) { this.over = v; this.held = held; } } // 0.05: a tone at exactly 0 dB is not over
}
