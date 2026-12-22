// One clock for the machines and the song. DeskClock is the studio's own Clock (gear/steps.js) that follows the song as
// soon as there is one: Wavehouse leads, the machines join its bars, its tempo is the studio's tempo.
//   song stopped     the machines run on by themselves at the song's tempo
//   song starts      they move to its bar at once; a machine that is started later joins at the next bar
//   song stops       they run on in the same time
//   friends          in a room everybody's beat is one: this.room (desk/together.js) tells the place, we lean towards it
//   tempo, loop, jump in the song    what was planned too far ahead is taken back and planned anew
// It never reads the clock of the page, only that of the sound, so nothing can drift.
import { Clock, BAR, BPM } from '../gear/steps.js';

const NEAR = 0.003, LATE = 0.045, EVERY = 0.5, MISSED = 0.012, HOLD = 0.1; // seconds: small enough to slide; after a turn of the tempo a step may be this late; how often the song is asked; a step later than this is left out; how much later a song starts under running machines
const up = (n, grid = BAR) => Math.ceil(n / grid) * grid, mod = (a, b) => ((a % b) + b) % b;

export class DeskClock extends Clock {
  constructor(bpm) { super(bpm); this.link = null; /** where the song is: { time, step, rate, floor, a, b, phase }, or null while it stands still. free: no song, but the beat of the room; step is then our count */ this.song = null; this.era = 0; this.asks = []; /** how long an answer took lately */ this.trip = 0.01; this.awake = false; this.jumps = 0; this.worst = 0; /** the page froze lately: plan this much ahead until then */ this.reserve = 0; this.reserveTill = 0; this.pumped = null; /** the planned notes were taken back: drop them in the sound thread too */ this.onForget = null; /** Together, or null */ this.room = null; /** counts every start and jump */ this.turns = 0; this.w = 0; /** machines that join at a step a friend has told */ this.wanted = new Map(); this.grids = new Map(); this.joining = null; this.last = null; /** the latest planned steps, heard ones too */ this.trail = []; }

  /** Follow the song of this desk (linkOf(desk)), or null to be on our own again. */
  attach(link) { this.off?.(); this.off = null; this.link = link; this.awake = false; this.era++; this.song = null; this.asks = []; if (link) this.off = link.listen((what, op) => { if (this.awake) this.hear(what, op); }, (w) => this.starts(w)); }
  /** True while the song plays (or counts in). */
  get following() { return !!this.song && !this.song.free; }

  setBpm(bpm) {
    if (!this.link?.running()) { super.setBpm(bpm); return; }
    const v = Math.round(Math.max(BPM.min, Math.min(BPM.max, bpm))); if (Number.isFinite(v) && v !== Math.round(this.link.bpm())) this.link.setBpm(v); // the song tells us in hear()
  }

  // ---- what happens in the song ----
  hear(what, op) {
    const now = this.time(); if (now === null) return;
    if (this.link.bpm() !== this.bpm) { const s = this.song, p = s && !s.waiting ? this.at_(now) : 0; this.bpm = this.link.bpm(); if (s && !s.waiting) { this.era++; s.step = p; s.time = now; s.rate = this.pace; this.follow(now, false); this.askSoon(now); } this.onTempo?.(); }
    if (what === 'song') { if (this.following && !this.song.waiting) this.edges(now); return; }
    const kind = op ? op.op : 'all', session = this.link.session();
    if (!session.playing) { if (this.following) { this.era++; this.song = null; this.asks = []; for (const [m, from] of this.machines) if (from === Infinity) this.machines.set(m, up(this.count)); if (this.room?.on) this.loosen(); } return; } // the machines go on from where they are
    if (kind === 'play' || (kind === 'seek' && session.mode === 'song')) this.begin(now);
    else if (kind === 'all' || !this.following) { this.era++; this.turns++; if (!this.following) this.song = { waiting: true }; this.askSoon(now); }
    else if (!this.song.waiting) this.edges(now);
  }
  /** The song starts or jumps. No guessing: the machines are quiet until we know exactly where it is, which is before the
      first beat when the sound thread announces the start (desk/door.js), else a moment later. */
  begin(now) { this.era++; this.turns++; this.w = 0; this.link.warp?.(0); this.forget(now); this.song = { waiting: true }; this.next = null; this.link.counting?.(); this.askSoon(now); }
  /** The sound thread says when the song will start. */
  starts({ time, step, held }) {
    if (held && this.room?.hear({ time, step })) return; const now = this.time(); if (now === null || !this.song?.waiting || this.song.free) return; const [a, b] = this.link.loop(); if (b > a && step >= b) step = a;
    this.era++; this.song = { time, step, rate: this.bpm / 15, a, b, phase: this.phase(this.link.session()), floor: step }; this.follow(now, true); this.asks = [Math.max(now, time) + 0.02, Math.max(now, time) + 0.15]; if (this.room?.on) this.room.tick();
  }
  phase(session) { return session.mode === 'pattern' && session.patternId ? mod(session.patternAt, BAR) : 0; }
  /** The loop, the end of the song or the pattern's first bar moved. */
  edges(now) {
    const s = this.song, [a, b] = this.link.loop(), phase = this.phase(this.link.session()); if (a === s.a && b === s.b && phase === s.phase) return;
    const p = this.at_(now); this.era++; Object.assign(s, { time: now, step: p, a, b, phase }); const out = b > a && p >= b; if (out) { s.step = s.floor = a; this.turns++; }
    this.follow(now, out); this.askSoon(now);
  }
  askSoon(now) { this.asks = [now, now + 0.03, now + 0.06, now + 0.15]; }
  /** Notes planned for sooner than this may come too late. */
  get reach() { return Math.min(0.05, Math.max(0.01, this.trip * 0.6)); }
  ask() {
    const era = this.era, sent = this.time(); Promise.resolve().then(() => this.link?.ask()).then((w) => { // a moment later, so that a jump is on its way before the question
      const now = this.time(); if (now === null || !this.link) return; this.trip = Math.max(now - sent, this.trip * 0.8); if (era !== this.era || !w) return;
      if (!w.playing) return; // a stop on its way tells itself
      const session = this.link.session(), rate = this.pace, s = this.song; if (s?.free) return;
      if (!s || s.waiting) { const [a, b] = this.link.loop(); this.song = { time: w.time, step: w.step, rate, a, b, phase: this.phase(session), floor: w.step < session.fromStep ? session.fromStep : -Infinity }; this.follow(now, true); return; }
      let d = w.step - this.at_(w.time, true); const L = s.b - s.a; if (L > 0) { d = mod(d, L); if (d > L / 2) d -= L; }
      const off = Math.abs(d) / rate; this.worst = Math.max(this.worst, off); s.time = w.time; s.step = w.step;
      if (off <= NEAR) { if (this.next !== null && this.running) this.next = this.when(this.songStep, now, this.next); } else { this.jumps++; this.follow(now, Math.abs(d) >= 1); }
    });
  }

  // ---- where is the song, and when does a step sound ----
  /** The song's step at a time of the sound clock. */
  at_(time, raw) { const s = this.song, p = s.step + (time - s.time) * s.rate; return raw || !(s.b > s.a) || p < s.b ? p : s.a + mod(p - s.a, s.b - s.a); }
  /** When a step sounds; in a loop it comes round again and again: the time closest to `near`. */
  when(step, now, near = now) { const s = this.song, L = s.b - s.a; let d = step - this.at_(now); if (L > 0 && step >= s.a) d += L * Math.round(((near - now) * s.rate - d) / L); return now + d / s.rate; }

  /** Steps in a second, leaning included. */
  get pace() { return this.bpm / 15 * (1 + this.w); }

  // ---- in a room with friends (desk/together.js) ----
  /** A little quicker or slower, w = 0.01 is one hundredth. */
  lean(w) {
    const s = this.song, now = this.time(); if (w === this.w || !s || s.waiting || now === null) { if (!s) this.w = 0; return; } const p = this.at_(now, now < s.time), move = this.running && this.next !== null; this.w = w; s.step = p; s.time = now; s.rate = this.pace;
    if (move) this.next = this.when(this.songStep, now, this.next); if (!s.free) this.link.warp?.(w);
  }
  /** Out of time by d steps: there at once. Backwards means waiting, so nothing is heard twice. */
  move(d) {
    const s = this.song, now = this.time(); if (!s || s.waiting || now === null) return; this.position(); const heard = this.at, far = Math.abs(d) / s.rate; this.era++; s.step = this.at_(now) + d; s.time = now; if (s.b > s.a) { if (s.step >= s.b) s.step = s.a + mod(s.step - s.a, s.b - s.a); else if (d < 0 && s.step < s.a) s.step += s.b - s.a; }
    const wait = d < 0 && far < 1; s.floor = wait && heard && !(s.b > s.a) ? heard.step + 1 : -Infinity; if (!s.free) { this.link.move?.(wait ? 0 : d, wait ? far : 0); this.asks = [now + (wait ? far : 0) + 0.06, now + far + 0.2]; } this.follow(now, true);
  }
  /** No song, only machines: from now on their beat has a place that the room can tell. */
  loosen() { const now = this.time(), r = this.room; if (!this.song && !this.running && r?.keeps && r.steps && now !== null) { this.ride(r.steps.n + (r.now() - r.steps.ms) * this.bpm / 15000, r.ear.sound(r.now())); return; } if (this.song || !this.running || this.next === null || now === null) return; const len = 15 / this.bpm; this.w = 0; this.song = { free: true, time: now, step: this.count - (this.next - now) / len, rate: 1 / len, a: 0, b: 0, phase: 0, floor: -Infinity }; this.songStep = this.count; this.turns++; }
  /** The beat of the room: this step at this time. floor: not before this step. */
  ride(step, time, floor = -Infinity) {
    const now = this.time(); if (now === null) return; this.era++; this.turns++; this.w = 0; this.position(); const s = this.song, back = this.running && s?.free && !s.waiting && this.at ? this.at_(now) - (step + (now - time) * this.bpm / 15) : 0; if (back > 0 && back < 8) floor = Math.max(floor, (this.at.step ?? this.at.n) + 1);
    this.song = { free: true, time, step, rate: this.pace, a: 0, b: 0, phase: 0, floor }; this.follow(now, true);
  }
  /** A friend's beat is on its way; without it we begin by ourselves. */
  waitFree(till) { this.era++; this.song = { free: true, waiting: true, a: 0, b: 0, till }; }
  /** Our count at a time of the sound clock, with its fraction. */
  countAt(time) {
    const rate = this.song && !this.song.waiting ? this.song.rate : this.bpm / 15; let q = this.trail[0]; if (!q) return this.count - (this.next - time) * rate; // a crooked loop skips numbers, so from the step that sounds then
    for (const x of this.trail) if (x.time <= time) q = x; return q.n + (time - q.time) * rate;
  }
  /** The number of the bar that is heard now, 0, 1, 2 ...; the same for everybody in a room. null: no machine runs, or nothing has sounded yet. */
  get bar() { const p = this.running ? this.position() : null; return p === null ? null : Math.floor(p / BAR); }
  /** The number of the bar at a time of the sound clock; in play(step, time) it is the bar of just that step. null: no machine runs. */
  barAt(time) { if (!this.running || this.next === null) return null; const q = this.soon.find((x) => Math.abs(x.time - time) < x.len * 0.4); return Math.floor((q ? q.n : this.countAt(time) + 0.02) / BAR); }
  /** The same count of bars as the others. */
  shift(n) { this.count += n; for (const q of new Set([...this.soon, ...this.trail, ...(this.at ? [this.at] : [])])) q.n += n; for (const [m, from] of this.machines) if (from !== Infinity && from > up(this.count)) this.machines.set(m, up(this.count)); }
  /** Runs fn; a machine that starts in it joins at this step of the count, as at the friend's who started it. */
  join(from, fn) { this.joining = Number.isFinite(from) && !this.apart ? from : null; this.remote = true; try { return fn(); } finally { this.joining = null; this.remote = false; } }
  /** The step at which the machine that was started last joined, or null while that is not known. */
  get joined() { const f = this.machines.get(this.last); if (!Number.isFinite(f)) return null; if (!this.apart) return f; const n = this.room.count(); return n === null ? 0 : up(n + 0.02 * this.bpm / 15); }
  /** I play my own song while the room has its beat (desk/alone.js): my numbers are not the room's. */
  get apart() { return !!this.room?.solo && this.following; }

  forget(now) {
    if (!this.soon.some((s) => s.time > now)) return;
    this.soon = this.soon.filter((s) => s.time <= now); for (const m of this.machines.keys()) m.forget?.(); this.onForget?.();
  }
  /** Plan anew from here. jump: the song is somewhere else now; the first step is the next one that can be hit exactly. */
  follow(now, jump) {
    const s = this.song; if (!this.running || s.waiting) return; if (s.b > s.a && s.floor >= s.b) s.floor = -Infinity; // the song has become shorter than the place it was sent to
    const gone = (n) => s.b > s.a && n >= s.b, past = gone(this.songStep) || this.soon.some((q) => q.time > now && gone(q.step)); // planned beyond the end of a loop that has just become shorter
    if (!jump && !past && this.next !== null) { // the same place in the song, only a little sooner or later
      const t = this.when(this.songStep, now, this.next); if (Math.abs(t - this.next) <= NEAR || !this.soon.some((q) => q.time > now)) { if (t > now - 1e-6 || t > this.next - NEAR) { this.next = t; return; } }
    }
    this.position(); const heard = this.at, due = this.soon.find((q) => q.time > now); this.forget(now); // due: planned, but not heard yet
    let step = Math.ceil(Math.max(this.at_(now) + (jump ? this.reach * s.rate : 0), s.floor ?? -Infinity) - 1e-6);
    if (s.b > s.a && step >= s.b) step = s.a + mod(step - s.a, s.b - s.a);
    const same = (n) => heard && heard.n % BAR === mod(n - s.phase, BAR) && Math.abs(heard.time - this.when(n, now, heard.time)) < (jump ? 0.06 : heard.len * 0.6);
    if (!jump && due && !gone(due.step) && due.step !== step && this.when(due.step, now, now) > now - LATE) step = due.step; // just past by the new reckoning, and nobody played it
    if (same(step)) step = this.after(step); // that beat was heard already
    this.songStep = step; this.next = this.when(step, now, now + (jump ? 0 : 0.5 / s.rate)); this.line(heard ? heard.n + 1 : 0, true, !heard); this.room?.align(!heard);
  }
  after(step) { const s = this.song; step++; return s.b > s.a && step >= s.b ? s.a : step; }
  /** Our own count goes only up, and its place in the bar is always that of the song. fresh: planned anew, so machines that
      wait get the next bar; else a loop that skips a bar line lets them in where it goes round. */
  line(least, fresh, first) {
    const s = this.song, place = this.songStep - s.phase, n = s.free || (first && this.room?.on && place >= 0) ? place : least + mod(place - least, BAR); // in a room everybody counts the same
    for (const [m, from] of this.machines) if (from === Infinity) { const w = this.wanted.get(m), first = up(n, this.grids.get(m)); this.wanted.delete(m); this.machines.set(m, w === undefined ? first : Math.min(w, first)); } else if (s.free || (first && this.room?.on)) { /* its place is told */ } else if (from >= least && fresh) this.machines.set(m, up(n, this.grids.get(m))); else if (from >= least && from < n) this.machines.set(m, n);
    this.count = n; if (fresh) this.trail = [];
  }

  // ---- the studio's clock, as gear/steps.js has it ----
  start(machine, grid = BAR) {
    if (this.machines.has(machine)) return; this.last = machine; const now = this.time(); if (this.room?.on && now !== null && !this.running && !this.following) { if (!(this.song && this.room.keeps)) { this.song = null; this.room.enter(!!this.remote); } }
    if (!this.song) return super.start(machine, grid); this.grids.set(machine, grid); if (this.joining !== null) this.wanted.set(machine, this.joining); else this.wanted.delete(machine);
    if (!this.running) { this.reset(); this.machines.set(machine, Infinity); if (now !== null) { this.follow(now, !!this.song.free); this.askSoon(now); this.pump(0.1); } return; }
    const n = this.soon.find((q) => q.time > now)?.n ?? this.count, from = this.song.waiting ? Infinity : this.joining !== null ? Math.min(this.joining, up(n, grid)) : up(n, grid); this.machines.set(machine, from); if (from !== Infinity) this.wanted.delete(machine);
    for (const q of this.soon) if (q.n >= from && q.time > now) machine.play(q.n % BAR, q.time, q.len, q.n - from);
  }
  reset() { super.reset(); this.trail = []; }
  stop(machine) { this.wanted.delete(machine); this.grids.delete(machine); super.stop(machine); if (!this.running && this.song?.free && !this.room?.keeps) { this.song = null; this.w = 0; this.room?.silent(); } }
  pump(ahead) {
    const now = this.time(); if (ahead >= 0.1 && now !== null) this.room?.tick(); if (this.song?.free && this.song.waiting && now !== null && (!this.room?.on || this.room.now() > this.song.till)) this.ride(0, now + 0.03, 0);
    if (now !== null && ahead >= 0.1) { // a slow computer: after one freeze of the page the next one is bridged
      const gap = this.pumped === null ? 0 : now - this.pumped; this.pumped = now; if (gap > 0.09 && gap < 5) { this.reserve = Math.min(0.8, Math.max(gap * 1.3, this.reserve)); this.reserveTill = now + 15; } else if (now > this.reserveTill) this.reserve = 0;
      ahead = Math.max(ahead, this.reserve);
    }
    if (this.link && now !== null) {
      const on = this.link.running(); if (this.room?.on && !this.room.solo) this.link.hold?.(this.room.role === 'guest' ? 0.6 : this.room.hold, this.room.role === 'guest'); else this.link.hold?.(this.running ? HOLD : 0);
      if (on && !this.awake) { this.awake = true; this.hear('session', null); } else if (!on && this.awake) { this.awake = false; if (this.following) { this.era++; this.song = null; } }
      if (this.following && (this.running || this.song.waiting || this.room?.on)) { if (!this.asks.length) this.asks.push(now + EVERY); if (now >= this.asks[0]) { while (this.asks.length && this.asks[0] <= now) this.asks.shift(); this.ask(); } }
    }
    if (!this.song) return super.pump(ahead);
    if (!this.running || now === null || this.song.waiting || this.next === null) return;
    const len = 1 / this.song.rate;
    if (this.next < now - 0.25) this.follow(now, false); // the computer slept: carry on in time
    while (this.next <= now + ahead) {
      const n = this.count, time = this.next, q = { n, time, len, step: this.songStep }; this.soon.push(q); this.trail.push(q); if (this.trail.length > 40) this.trail.shift();
      if (time > now - MISSED) for (const [m, from] of this.machines) if (n >= from) m.play(n % BAR, time, len, n - from); // the page stood still: better one step missing than one stumbling in late
      this.songStep = this.after(this.songStep); this.next += len; this.line(n + 1);
    }
  }
  update(dt) { const was = this.wasLive; super.update(dt); if (this.song && was !== this.wasLive) { const now = this.time(); this.next = null; if (now !== null && this.wasLive) { this.follow(now, false); this.askSoon(now); } } }
}

// ---- the thin part: the real Wavehouse ----
/** Where is the song now? Asks its sound thread; silent and exact. @returns {Promise<{playing: boolean, step: number, time: number}|null>} time on the sound clock */
export function askWhere(desk) {
  const e = desk.engine, c = e?.context; if (!e?.node || !c) return Promise.resolve(null);
  const w = (e.__asked ||= new Map());
  if (!e.__answers) { const was = e.onNoteAt; e.__answers = true; e.onNoteAt = (a) => { const f = w.get(a.tag); if (f) { w.delete(a.tag); f(a); } else was.call(e, a); }; }
  const frame = Math.round(c.currentTime * c.sampleRate), tag = (e.__tag = (e.__tag || -1000) - 1); if (w.size > 40) w.clear();
  return new Promise((ok) => { w.set(tag, (a) => ok({ playing: a.playing, step: a.step, time: frame / c.sampleRate })); e.node.port.postMessage({ type: 'noteOn', trackId: '', pitch: 0, vel: 0, tag, heard: frame }); });
}
const STEP_TICKS = 24;
/** The stretch the song goes round in, as Wavehouse works it out (sequencer.js, songSpan). [0, 0] = none. */
export function loopOf(session, song) {
  if (session.mode !== 'song') return [0, 0]; if (session.loop?.on) return [session.loop.startStep, session.loop.endStep]; let last = 0;
  for (const p of Object.values(song.placements)) last = Math.max(last, p.startStep + p.lengthSteps + ((p.startFine || 0) + (p.lengthFine || 0)) / STEP_TICKS); return [0, up(last)];
}
/** What DeskClock needs from the desk (what onReady of desk.js hands over). */
export function linkOf(desk) {
  const g = desk.game; let armed = -1, door = null, held = '', told = null; const tell = (m) => { if (open()) door.port.postMessage(m); };
  const open = () => { const e = desk.engine; if (door || !desk.door || !e?.node) return door; try { door = new AudioWorkletNode(e.context, 'studio-door', { numberOfInputs: 0 }); door.port.onmessage = ({ data: m }) => { if (m.type === 'start') told?.(m); }; } catch { desk.door = false; } return door; };
  const catchCount = () => { const e = desk.engine; if (!e?.node) return false; if (!e.__count) { e.__count = true; const was = e.countIn; e.countIn = function (n) { if (n > 0) armed = performance.now(); return was.call(this, n); }; } return true; };
  return {
    running: catchCount, bpm: () => g.song().bpm, session: () => g.sessionStore.session, loop: () => loopOf(g.sessionStore.session, g.song()), alone: desk.alone,
    /** the loop of what the room plays, and changes of the song alone (for desk/together.js) */ room: () => loopOf((desk.alone || g.sessionStore).session, g.song()), listen2: (fn) => g.store.subscribe(() => fn('song')), ask: () => askWhere(desk),
    setBpm: (v) => g.store.request({ op: 'songSet', key: 'bpm', value: v }, { gesture: 'studio-tempo' }),
    counting: () => { const y = armed > performance.now() - 250; armed = -1; return y; },
    /** Songs start this many seconds later from now on, and say when (desk/door.js). */
    // wait: the start is announced as `held` and comes when go() says, or after this time
    hold(seconds, wait = false) { const word = Math.round(seconds * 50) + '' + wait; if (word !== held && open()) { held = word; tell({ type: 'hold', seconds, wait }); } },
    go(time, step) { tell({ type: 'go', time, step }); }, /** a little quicker or slower; by so many steps on, or so many seconds of waiting */ warp(w) { tell({ type: 'warp', w }); }, move(steps, wait) { tell({ type: 'move', steps, wait }); },
    listen(fn, starts) {
      told = starts;
      const a = g.store.subscribe(() => fn('song')), b = g.sessionStore.subscribe((op) => fn('session', op || null));
      return () => { a(); b(); told = null; if (door) { door.port.postMessage({ type: 'hold', seconds: 0 }); door.port.postMessage({ type: 'bye' }); door = null; held = ''; } };
    },
  };
}
