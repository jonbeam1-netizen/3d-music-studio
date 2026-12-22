// Two floors in one house (HANDOFF 37): everybody hears the floor they stand on, and the other one as their own setting says.
// Only the ears of this player change: machines, clock, friends and every recording go on as if there were no floors.
//   What stands where: BASEMENT in places.js.   Where I stand: 0 = studio, 1 = basement, in between on the stairs.
import { Band } from './parts.js';

/** What comes over from the other floor: [as it is, through the ceiling]. */
export const OTHER = Object.freeze({ off: [0, 0], quiet: [0, 0.17], full: [1, 0] });
/** The ceiling: two filters, Hz and q. What lies above stays on the other floor. */
export const CEILING = Object.freeze([[240, 0.541], [240, 1.307]]);
/** near: how much I am on that floor, 0 to 1. @returns {[number, number]} how loud it is as it is, and how loud through the ceiling */
export function share(near, [plain, dull]) { const n = near >= 1 ? 1 : near <= 0 ? 0 : Math.sin(near * Math.PI / 2); return [plain + (1 - plain) * n, dull * (1 - n)]; }

const BLOCK = 128, PARTS = ['want', 'now', 'room', 'hall', 'echo', 'cut', 'limiter', 'ear'], PLAIN = ['bpm', 'beats', 'light', 'awake', 'still', 'ride', 'gRide', 'back', 'backTo', 'least', 'peakL', 'peakR', 'moving', 'mix', 'tape', 'glued', 'after', 'force'];
/** Copies all numbers of one part into its double, so the second one goes on in the middle of a sound. */
function follow(from, to) {
  for (const k of Object.keys(from)) {
    const a = from[k], b = to[k]; if (typeof a === 'number' || typeof a === 'boolean') to[k] = a;
    else if (ArrayBuffer.isView(a)) { if (b && b.length === a.length) b.set(a); } else if (a && b && typeof a === 'object' && !Array.isArray(a)) follow(a, b);
  }
}

/** The ears of one player at a desk. While everything that sounds is heard in full, he hears the desk itself, and this costs nothing.
 *  Else a second end of the line (rooms, echo, tape, limiter) gets only what he hears: so nobody is turned down by music he does not hear. */
export class Ears {
  constructor(desk, make) {
    this.desk = desk; this.make = make; this.twin = null; this.sr = desk.sr; this.at = this.goal = 0; this.other = [0, 0]; this.want = OTHER.off;
    this.gain = [[1, 0], [0, 0]]; this.was = [[1, 0], [0, 0]]; this.on = false; this.rest = 0; this.over = 0; this.lent = []; this.any = false;
    this.dull = CEILING.map(([hz, q]) => { const b = new Band(this.sr); b.set('top', hz, 0, q); return b; }); this.dL = new Float64Array(BLOCK); this.dR = new Float64Array(BLOCK); this.ring = 0; this.fed = false;
  }
  /** Makes the second end ahead of time, so the first walk downstairs never waits for it. */
  ready() { this.twin ||= this.make(); }
  /** The desk whose peaks and limiter this player's level meter shows. */
  get heard() { return this.on ? this.twin : this.desk; }

  /** One step of the way: a whole floor, or a whole setting, takes 0.8 seconds at least. */
  step(n) {
    const s = n / (0.8 * this.sr), to = (a, b) => (Math.abs(b - a) <= s ? b : a + (b > a ? s : -s)); this.at = to(this.at, this.goal); this.other[0] = to(this.other[0], this.want[0]); this.other[1] = to(this.other[1], this.want[1]);
    for (let f = 0; f < 2; f++) { const g = this.gain[f], w = this.was[f], h = share(f ? this.at : 1 - this.at, this.other); w[0] = g[0]; w[1] = g[1]; g[0] = h[0]; g[1] = h[1]; }
  }
  less(f) { return this.gain[f][0] < 1 || this.was[f][0] < 1; }
  /** Before the channels of a block. @returns {boolean} whether the second end listens now */
  begin(n, playing) {
    this.step(n); const { desk } = this, up = this.less(0), down = this.less(1); let need = up && desk.ret.awake;
    if (!need && (up || down)) for (let i = 0; i < desk.strips.length; i++) { const s = desk.strips[i]; if ((s.awake || playing[i]) && (s.floor ? down : up)) { need = true; break; } }
    if (need) { this.rest = 3 * this.sr; if (!this.on) this.wake(); } else if (this.on) this.rest -= n; // three seconds: until the rooms have died away
    if (this.on) { this.twin.empty(); this.twin.glide(); this.any = false; } return this.on;
  }
  wake() {
    this.ready(); const { desk, twin } = this; this.on = true; this.over = 0; for (const k of PLAIN) if (k in desk) twin[k] = desk[k]; for (const k of PARTS) follow(desk[k], twin[k]); twin.had.set(desk.had);
    const a = desk.air?.x?.memory, c = twin.air?.x?.memory; if (a && c && a.buffer.byteLength === c.buffer.byteLength) new Uint8Array(c.buffer).set(new Uint8Array(a.buffer)); // the same engine twice: its memory is all it knows
    for (const b of this.dull) b.clear(); this.ring = 0; desk.strips.forEach((s, i) => this.slot(i, s).sent.set(s.sent)); this.slot(-1, desk.ret).sent.set(desk.ret.sent);
  }
  slot(i, s) { let l = this.lent[i + 1]; if (!l || l.of !== s) l = this.lent[i + 1] = { of: s, now: s.now, sent: new Float64Array(3) }; return l; }
  /** One finished channel (i = -1: the effects board), as the desk itself has just taken it: from, to = how much of it is let through. */
  join(i, s, x, y, n, from, to) {
    const t = this.twin, g1 = this.gain[s.floor], g0 = this.was[s.floor]; this.any = true; if (t.quick) { t.dryL.set(x); t.dryR.set(y); }
    t.join(this.slot(i, s), x, y, n, from * g0[0], to * g1[0], -1);
    if (g1[1] > 0 || g0[1] > 0) { const { dL, dR } = this; if (!this.fed) { dL.fill(0); dR.fill(0); this.fed = true; } let g = g0[1] * from; const up = (g1[1] * to - g) / n; for (let k = 0; k < n; k++) { g += up; dL[k] += x[k] * g; dR[k] += y[k] * g; } }
  }
  /** After the channels: writes what this player hears. mL, mR: the whole mix, which he hears while everything is heard in full. */
  end(outL, outR, mL, mR, n, auto) {
    if (!this.on) { outL.set(mL); outR.set(mR); return; } const t = this.twin, { dL, dR } = this;
    if (this.fed || this.ring > 0) { if (this.fed) this.ring = 0.2 * this.sr; else { dL.fill(0); dR.fill(0); this.ring -= n; } this.fed = false; for (const b of this.dull) b.run(dL, dR, n); const { L, R } = t; for (let k = 0; k < n; k++) { L[k] += dL[k]; R[k] += dR[k]; } this.any = true; }
    t.end(outL, outR, n, this.any, auto, null); if (t.problems) { this.desk.problems += t.problems; t.problems = 0; }
    // Nothing is held back any more: over to the whole mix in a tenth of a second, then the second end sleeps. Held back again meanwhile: back at once.
    const goal = this.rest > 0 ? 0 : 1; if (goal === 0 && this.over === 0) return; const s = 1 / ((goal ? 0.1 : 0.005) * this.sr); let m = this.over;
    for (let k = 0; k < n; k++) { m = goal ? Math.min(1, m + s) : Math.max(0, m - s); outL[k] += (mL[k] - outL[k]) * m; outR[k] += (mR[k] - outR[k]) * m; } this.over = m; if (m === 1) { this.on = false; this.over = 0; }
  }
}
