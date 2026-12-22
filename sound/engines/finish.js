// The finishing stage: drive, tape, glue and console sums by Airwindows (see CREDITS.md). Works in
// place on two buffers of any length. Each stage off costs nothing.
import { startEngine } from './engine.js';

const DRIVE = 0, TAPE = 1, GLUE = 2, BUSS = 3, CHANNEL = 10;
export class Finish {
  constructor(sampleRate) {
    const e = startEngine('finish', sampleRate); this.x = e.x; this.L = e.L; this.R = e.R;
    this.on = [false, false, false, false];
  }
  /** amount 0..1 (0.2 is clean, more is dirt), low cut 0..1, level 0..1, mix 0..1 */
  drive(amount, lowCut = 0, level = 1, mix = 1) { this.on[DRIVE] = mix > 0; this.put(DRIVE, amount, lowCut, level, mix); }
  /** push 0.5 = as it is; soften, bump and flutter 0..1; level 0.5 = as it is; mix 0..1 */
  tape(push = 0.5, soften = 0.3, bump = 0.3, flutter = 0.1, level = 0.5, mix = 1) { this.on[TAPE] = mix > 0; this.put(TAPE, push, soften, bump, flutter, level, mix); }
  /** amount 0..1; level 0.5 = as it is; mix 0..1 */
  glue(amount, level = 0.5, mix = 1) { this.on[GLUE] = mix > 0 && amount > 0; this.put(GLUE, amount, level, mix); }
  /** The console: channel(i) on each track first, then this on their sum. */
  console(level = 0.5) { this.on[BUSS] = true; this.x.set(BUSS, 0, level); }
  put(which, ...v) { v.forEach((value, i) => this.x.set(which, i, value)); }

  pass(which, l, r, n, at) {
    const { L, R, x } = this;
    for (let done = 0; done < n; done += 128) {
      const m = Math.min(128, n - done), o = at + done;
      for (let i = 0; i < m; i++) { L[i] = l[o + i]; R[i] = r[o + i]; }
      x.run(which, m);
      for (let i = 0; i < m; i++) { l[o + i] = L[i]; r[o + i] = R[i]; }
    }
  }
  /** One track on its way into the console, 0 to 7. */
  channel(i, l, r, n, at = 0, level = 0.5) { this.x.set(CHANNEL + i, 0, level); this.pass(CHANNEL + i, l, r, n, at); }
  /** The sum: console, then drive, tape and glue, as far as they are on. */
  run(l, r, n, at = 0) { if (this.on[BUSS]) this.pass(BUSS, l, r, n, at); for (let w = DRIVE; w <= GLUE; w++) if (this.on[w]) this.pass(w, l, r, n, at); }
}
