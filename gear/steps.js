// One tempo and one beat for the whole studio. Every machine with steps joins this clock, so two
// machines can never drift apart. Notes are planned a little ahead on the sound clock, so a slow
// picture never makes the beat stumble; the lights follow the moment each step is really heard.
export const BPM = { min: 60, max: 180, start: 92, home: (92 - 60) / (180 - 60) }, BAR = 16;

export class Clock {
  constructor(bpm = BPM.start) {
    this.bpm = bpm; this.machines = new Map(); // machine -> the step it joins at
    this.source = null; this.free = 0; this.wasLive = false; this.onTempo = null; this.reset();
  }
  /** source: { live(), now() }: the sound clock. now() is null while the sound is still waking up.
      Without a live source (picture tests) a clock of our own runs along with the picture. */
  time() { return this.source?.live() ? this.source.now() : this.free; }
  reset() { this.next = null; this.count = 0; this.soon = []; this.at = null; }
  get running() { return this.machines.size > 0; }

  setBpm(bpm) { bpm = Math.round(Math.max(BPM.min, Math.min(BPM.max, bpm))); if (Number.isFinite(bpm) && bpm !== this.bpm) { this.bpm = bpm; this.onTempo?.(); } }

  /** machine: { play(step, time, seconds, count) }: step 0..15 of the studio's bar, when it sounds, how long a step
      lasts, and the steps since this machine joined (for a bar of another length, count % 12 is a waltz). Starts at once if nothing runs, else at the next bar.
      grid: join at the next multiple of this many steps instead (an arpeggio does not wait a whole bar). */
  start(machine, grid = BAR) {
    if (this.machines.has(machine)) return;
    if (!this.running) { this.reset(); this.machines.set(machine, 0); this.pump(0.1); return; }
    const p = this.position(), from = p === null ? 0 : (Math.floor(p / grid) + 1) * grid;
    this.machines.set(machine, from);
    for (const s of [...this.soon]) if (s.n >= from) machine.play(s.n % BAR, s.time, s.len, s.n - from); // that bar was already planned for the others
  }
  stop(machine) { this.machines.delete(machine); if (!this.running) this.reset(); }

  /** Plan every step that falls before now + ahead. */
  pump(ahead) {
    if (!this.running) return;
    const now = this.time(); if (now === null) return;
    const len = 15 / this.bpm;
    if (this.next === null) this.next = now + 0.03;
    // After a long pause (computer asleep) carry on in time instead of rushing to catch up.
    while (this.next < now - 0.25) { this.next += len; this.count++; }
    while (this.next < now + ahead) {
      this.soon.push({ n: this.count, time: this.next, len });
      for (const [m, from] of this.machines) if (this.count >= from) m.play(this.count % BAR, this.next, len, this.count - from);
      this.count++; this.next += len;
    }
  }
  /** Once per picture. */
  update(dt) {
    this.free += dt;
    const live = !!this.source?.live();
    if (live !== this.wasLive) { this.wasLive = live; const t = this.time(); if (this.next !== null) { this.soon = []; this.next = t === null ? null : t + 0.03; } }
    if (!live) this.pump(0.1);
  }
  /** Steps since the beat began, as heard now; null when nothing has sounded yet. */
  position() {
    const now = this.time(); if (now === null) return null;
    while (this.soon.length && this.soon[0].time <= now) this.at = this.soon.shift();
    return this.at ? this.at.n + Math.min(0.999, (now - this.at.time) / this.at.len) : null;
  }
  /** The same for one machine: null while it waits for its bar. */
  place(machine) { const from = this.machines.get(machine), p = this.position(); return from === undefined || p === null || p < from ? null : p; }
  /** Beats for heads that nod; null when all is quiet. */
  get beat() { const p = this.running ? this.position() : null; return p === null ? null : p / 4; }
}
/** Swing: how much later a step comes, in seconds. amount 0..1; full = two thirds, one third. */
export const swung = (step, seconds, amount) => (step % 2 ? seconds * amount * 0.34 : 0);
