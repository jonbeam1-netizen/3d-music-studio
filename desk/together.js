// One beat for everybody in a room. Every PC has a clock of its own that is never quite right, and a line that takes
// its time. Three things make them one:
//   RoomTime   the host's clock is the room's. The others ask "what time is it?" and count half of the way there and back.
//   Ear        when is a sound really heard? Loudspeakers are late, each by its own amount, so the ear counts, not the page.
//   Together   the host says "at this moment the beat is here"; the others lean there by at most one hundredth of the
//              tempo, which nobody hears. Only somebody who has just come in, or is far out, moves at once.
// "Play only for me" (desk/alone.js): my own song then runs by itself, and only my machines keep the room's beat. If it is
// the host who does that, the room's beat goes on in a second clock without sound (aside), and he leans on it like a friend.
// No screen in here and no sound. The friends' line is desk/net.js, the beat desk/clock.js.
import { DeskClock } from './clock.js';
const mid = (l) => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1]; }, SAY = [0, 45, 110, 220, 400]; // ms: something new is said this often, the line may lose it
const LEAN = 0.01, /* right after the tempo was turned: 0.05, there nobody can hear it */ SOFT = 2.2, STILL = 0.0006, FAR = 0.1, EXACT = 0.004, WAIT = 1000; // the most we lean; seconds to get there; close enough; too far to lean; just came in: from here on; ms to wait for the host's word

export class Ear {
  constructor(context) { this.context = context; this.list = []; this.off = 0; this.at = null; /** how often the sound has stumbled */ this.slips = 0; }
  get good() { return this.list.length >= 20; }
  /** Call it often. */
  listen() {
    const c = this.context(); if (!c || c.state !== 'running') { this.list.length = 0; return; } if (c !== this.at) { this.at = c; this.list.length = 0; }
    const s = c.getOutputTimestamp?.(), k = s?.performanceTime > 0 && s.contextTime > 0 ? s.contextTime * 1000 - s.performanceTime : (c.currentTime - (c.outputLatency || c.baseLatency || 0)) * 1000 - performance.now();
    this.list.push(k); if (this.list.length > 180) this.list.shift(); if (this.list.length > 40) { const late = this.list.slice(-24); if (Math.abs(mid(late) - this.off) > 5 && late.every((x) => Math.sign(x - this.off) === Math.sign(late[0] - this.off))) { this.list = late; this.slips++; } } // a hole in the sound, other headphones, the computer slept: what was before counts no more
    this.off = mid(this.list);
  }
  /** Which moment of the sound clock is heard at this time of the page, and back. */
  sound(ms) { return (ms + this.off) / 1000; }
  page(seconds) { return seconds * 1000 - this.off; }
}

export class RoomTime {
  constructor() { this.off = 0; this.list = []; this.trip = 60; }
  get good() { return this.list.length >= 4; }
  forget() { this.list.length = 0; }
  /** asked, now: my page's clock when I asked and when the answer came; theirs: the room's time in the answer */
  hear(asked, theirs, now) {
    const trip = now - asked; if (!(trip >= 0 && trip < 3000) || !Number.isFinite(theirs)) return; this.list.push({ trip, there: theirs - asked, back: theirs - now, at: now }); while (now - this.list[0].at > 40000 || this.list.length > 110) this.list.shift();
    let there = Infinity, back = -Infinity; for (const x of this.list) { const old = (now - x.at) / 15000; there = Math.min(there, x.there + old); back = Math.max(back, x.back - old); } // the quickest way there and the quickest way back, each for itself: what is over is delay. An old answer counts a little less, the clocks drift
    this.off = (there + back) / 2; this.trip = mid(this.list.map((x) => x.trip));
  }
}

export class Together {
  /**
   * @param {object} o
   * @param {object} o.crew     line.crew of the StudioLine
   * @param {object} o.clock    the studio's DeskClock
   * @param {() => BaseAudioContext} [o.context]
   */
  constructor({ crew, clock, context, ear = new Ear(context) }) {
    Object.assign(this, { crew, clock, ear }); this.time = new RoomTime(); /** what was said last about the beat */ this.word = null; this.rev = 0; this.turns = clock.turns; this.turnedAt = -1e9; this.fresh = 0; this.mail = []; this.nextAsk = 0; this.asks = 0; this.nextWord = 0; this.nextLean = 0; this.wild = 0; this.ran = false;
    /** who else has something running: id -> true */ this.busy = new Map(); /** the newest word of each friend about that */ this.said = new Map(); this.trips = new Map(); this.held = null; this.role = 'none'; this.host = null; /** the room's count of steps, also while no machine runs here: { n, ms } */ this.steps = null; /** ms beside the host at the last look */ this.beside = null; this.moves = 0; this.slips = ''; /** the clock of my machines; this.clock is another one while the host plays only for himself */ this.real = clock; /** then: the part of me that listens to the room */ this.mate = null; this.boss = null; this.sole = false;
    clock.room = this; crew.onBeat = (link, m) => this.receive(link, m);
  }
  dispose() { if (this.mate) this.join_(); if (this.clock.room === this) { this.clock.room = null; this.clock.lean(0); } this.crew.onBeat = null; }
  get on() { return this.role !== 'none'; }
  /** This PC plays its own song at the desk, not the room's. */
  get mine() { return !!this.real.link?.alone?.on; }
  get solo() { return !this.mate && this.mine; }
  /** The host's word as my machines take it: whoever plays for himself hears a song of the room only as a beat. */
  get beat() { const w = this.word; return this.solo && w?.y === 'song' ? { ...w, y: 'free', s: w.c ?? w.s } : w; }
  out(to, m) { if (to === ME) { this.mate?.receive('host', m); return; } this.crew.send(to, m); if (to === null) this.mate?.receive('host', m); }
  /** Where the room's song is now, in steps; null when none is known. */
  place() { const now = this.now(), s = this.clock.song; if (this.role === 'host') return s && !s.waiting && !s.free ? this.clock.at_(this.ear.sound(now)) : null; const w = this.word; if (w?.y !== 'song' || !this.time.good) return null; const [a, b] = this.real.link.room(), p = this.step(w, now); return b > a && p >= b ? a + ((p - a) % (b - a)) : p; }
  /** The room's count of steps now, null without a beat. */
  count() { const now = this.now(); if (this.role === 'host') return (this.clock.song || this.clock.running) && this.steps ? this.steps.n + (now - this.steps.ms) * this.clock.bpm / 15000 : null; const w = this.word; return w?.y && Number.isFinite(w.c) ? w.c + (this.room(now) - w.t) * w.v / 15000 : null; }
  now() { return this.crew.now(); }
  /** The time everybody in the room shares, in milliseconds. */
  room(ms = this.now()) { return ms + this.time.off; }
  /** How much later the host lets a song start, so that everybody knows in time. */
  get hold() { return Math.min(0.32, Math.max(0.13, Math.max(0, ...this.trips.values()) / 2000 + 0.07)); }

  /** About 40 times a second; the clock calls it. */
  tick() {
    if (this.boss === null) this.split(); else { this.boss?.clock.pump(0.1); if (!this.boss) return; } // the one without sound first
    const now = this.now(), c = this.clock, { role } = this.crew; this.ear.listen(); if (this.sole !== this.solo) { this.sole = this.solo; this.fresh = now + 2500; if (!this.mate) c.lean(0); if (!this.sole) this.since = now - WAIT; }
    if (role !== this.role) { const was = this.role; this.role = role; this.mail = []; this.busy.clear(); this.said.clear(); this.trips.clear(); this.asks = 0; this.nextAsk = 0; this.held = null; this.time.forget(); if (role === 'none') { this.word = null; c.lean(0); return; } if (role === 'host') { c.lean(0); if (was === 'none') this.time.off = 0; c.loosen(); this.rev++; this.say(now); } else if (was === 'none') { this.word = null; this.rev = 0; this.fresh = now + 6000; } }
    if (role === 'none') return; this.steps = this.counted(now) || this.steps; for (const id of [...this.busy.keys()]) if (!this.crew.players.has(id) && !(this.mate && id === this.crew.id)) { this.busy.delete(id); this.trips.delete(id); this.said.delete(id); }
    const host = [...this.crew.players.values()].find((p) => p.host)?.id; if (role === 'guest' && host && host !== this.host) { if (this.host) { this.time.forget(); this.asks = 0; } this.host = host; } // the new host's clock goes on where the old one was
    if (this.ran !== c.running) { this.ran = c.running; this.nextAsk = 0; if (role === 'host') this.say(now); }
    this.mail = this.mail.filter((x) => { if (x.at > now) return true; this.post(x.free); return false; });
    if (role === 'host') { if (!c.running && c.song?.free && !this.keeps) c.song = null; if (this.mate && !c.song && this.keeps) c.ride(0, c.time() + 0.03, 0); if (this.slips !== this.ear.slips) { this.slips = this.ear.slips; this.say(now); } if (this.turns !== c.turns && !c.song?.waiting) { this.turns = c.turns; this.by = this.crew.id; this.rev = Math.max(this.rev, this.word?.r || 0) + 1; this.say(now); } else if (now >= this.nextWord) this.post(); return; }
    if (now >= this.nextAsk) { this.nextAsk = now + (this.asks++ < 36 ? 60 : 500); this.out('host', { k: 'when', f: this.crew.id, a: now, u: c.running ? 1 : 0, t: Math.round(this.time.trip) }); }
    const slips = this.ear.slips + ':' + (this.word?.h || 0); if (slips !== this.slips) { this.slips = slips; this.hurry = now + 5000; } // a hole in the sound, here or at the host: back in time soon, but without a jump
    if (this.turns !== c.turns) { this.turns = c.turns; this.turnedAt = now; } if (this.held) this.release(now); if (now >= this.nextLean) { this.nextLean = now + 100; this.follow(now); }
  }

  // ---- what is said ----
  say(now, free) { this.mail = SAY.filter(Boolean).map((d) => ({ at: now + d, free })); this.post(free); }
  /** Where the beat is, as it is heard here. free: I start one, although I am not the host. */
  post(free) {
    const now = this.now(), c = this.clock, s = c.song, heard = this.ear.sound(now); this.nextWord = now + 500; if (!this.crew.room) return; let m = { y: 0 };
    if (s && !s.waiting) m = { y: s.free ? 'free' : 'song', s: c.at_(heard, heard < s.time), c: (this.steps = this.counted(now) || this.steps)?.n ?? null, v: c.bpm };
    else if (s?.waiting) return; const by = free ? this.crew.id : this.by || this.crew.id;
    m = { k: 'beat', f: this.crew.id, r: this.rev, by, t: this.room(now), h: this.ear.slips, ...m }; if (this.role === 'host') m.u = [...(c.running ? [this.crew.id] : []), ...[...this.busy].filter(([, on]) => on).map(([id]) => id)]; this.out(null, m);
  }
  receive(link, m) {
    const host = this.role === 'host', now = this.now();
    if (m.k === 'when') { if (!host || !Number.isFinite(m.a)) return; this.out(link, { k: 'then', f: this.crew.id, a: m.a, t: this.room(now) }); if (Number.isFinite(m.t)) this.trips.set(m.f, Math.min(600, m.t)); const said = this.said.get(m.f); if (said && (m.a <= said.a || (!m.u && now < said.sure))) return; this.said.set(m.f, { a: m.a, sure: 0 }); /* older than what we know */ if (!!this.busy.get(m.f) !== !!m.u) { this.busy.set(m.f, !!m.u); this.nextWord = 0; } return; }
    if (m.k === 'then') { if (!host) this.time.hear(m.a, m.t, now); return; }
    if (!Number.isSafeInteger(m.r) || m.r < 0 || m.r > 1e9 || typeof m.by !== 'string' || !Number.isFinite(m.t) || (m.y && !(Number.isFinite(m.s) && Math.abs(m.s) < 1e9 && m.v >= 20 && m.v <= 400)) || (host && m.y !== 'free')) return;
    if (Array.isArray(m.u)) this.others = m.u; const by = this.by || '', w = this.word;
    if (host) { if (m.r < this.rev || (m.r === this.rev && m.by <= by) || Math.abs(m.t - this.room(now)) > 3000) return; if (this.clock.song && !this.clock.song.free) { this.rev = m.r + 1; this.by = this.crew.id; if (!this.clock.song.waiting) this.say(now); return; } // the song has begun meanwhile, and it counts
    this.rev = m.r; this.by = m.by; this.word = m; this.busy.set(m.f, true); this.said.set(m.f, { a: this.said.get(m.f)?.a ?? -Infinity, sure: now + 1000 }); this.clock.ride(this.step(m, now), this.ear.sound(now)); this.turns = this.clock.turns; this.say(now); return; } // a friend starts the first beat: the host takes it over exactly and says it from now on
    if (w && (m.r < w.r || (m.r === w.r && (m.by < w.by || (m.by === w.by && m.t <= w.t))))) { if (m.r === w.r && m.by === w.by) return; this.refused ||= now; if (now - this.refused < 1200) return; } this.refused = 0; // the host is right in the end
    if (!w || w.r !== m.r || w.by !== m.by) this.since = now; this.word = m; if (this.held) this.release(now); if (this.clock.song?.waiting && this.clock.song.free) this.follow(now);
  }
  /** Where the beat of a message is now. */
  step(m, now) { return m.s + (this.room(now) - m.t) * m.v / 15000; }

  // ---- the first machine starts ----
  /** The host keeps a beat that only runs at a friend's. */
  get keeps() { return this.role === 'host' && [...this.busy.values()].some(Boolean); }
  /** Nothing ran here. remote: a friend started it, and his beat is on its way. */
  enter(remote) {
    const c = this.clock, now = this.now(), w = this.beat, others = this.word?.y === 'song' || (this.others || []).some((id) => id !== this.crew.id), alive = this.role !== 'host' && w?.y === 'free' && (others || remote);
    if (alive && !(remote && this.over === w.r + w.by && !others)) { this.adopt(w); c.ride(this.step(w, now), this.ear.sound(now)); this.turns = c.turns; return; }
    if (remote) { c.waitFree(now + WAIT * 0.6); return; } // it comes any moment
    this.rev = Math.max(this.rev, w?.r || 0) + 1; this.by = this.crew.id; c.ride(0, c.time() + 0.03, 0); this.turns = c.turns; if (this.role === 'guest') { this.word = { r: this.rev, by: this.by, y: 'free', s: 0, t: this.room(this.ear.page(c.song.time)), v: c.bpm }; this.since = now; this.adopt(this.word); } this.say(now, true);
  }
  /** The last machine has stopped here. */
  silent() { if (this.word) this.over = this.word.r + this.word.by; }
  adopt(w) { this.rev = w.r; this.by = w.by; this.ours = w.r + w.by; }

  // ---- a song starts ----
  /** The sound thread holds the start back until we say when (desk/door.js). */
  hear(start) { if (this.role !== 'guest' || this.solo) return false; this.held = { ...start, till: this.now() + WAIT }; this.release(this.now()); return true; }
  release(now) {
    const w = this.word, h = this.held; if (now > h.till) { this.held = null; return; } if (w?.y !== 'song' || w.r + w.by === this.ours || !this.time.good) return; // not said yet; after a while the sound thread starts by itself
    this.held = null; this.adopt(w); this.fresh = now + 1500; const at = this.ear.sound(now) + (h.step - this.step(w, now)) * 15 / w.v; this.clock.link.go?.(at, h.step);
  }

  // ---- the same bar number for all ----
  /** The room's count at what is heard now, or null while nothing plays. */
  counted(now) {
    const c = this.clock, s = c.song, heard = this.ear.sound(now), old = this.steps; if (!s || s.waiting) return null; if (c.running && c.next !== null) return { n: c.countAt(heard), ms: now };
    const place = c.at_(heard, heard < s.time); if (s.free) return { n: place, ms: now }; if (this.role === 'guest') { const n = this.told(now); return n === null ? null : { n, ms: now }; }
    if (!old) return { n: place - s.phase, ms: now }; const gone = (now - old.ms) * c.bpm / 15000, m = (x) => ((x % 16) + 16) % 16; return { n: gone < 8 ? old.n + m(place - s.phase - old.n + 1) - 1 : old.n + gone + m(place - s.phase - old.n - gone + 8) - 8, ms: now }; // goes only up, like the clock's own
  }
  /** What the host's last word says about the count now; null if it is about something else, or a crooked loop went round since. */
  told(now) { const w = this.word, s = this.clock.song; if (!w || !Number.isFinite(w.c) || !s || (w.y === 'free') !== !!s.free || w.r + w.by !== this.ours) return null; const on = (this.room(now) - w.t) * w.v / 15000, L = s.b - s.a; return L > 0 && L % 16 && w.s + on >= s.b ? null : w.c + on; }
  /** The clock has just planned anew and nothing is played yet: the right bar number from the first step on. first: no machine ran here before */
  align(first) {
    const c = this.clock, s = c.song; if (!this.on || this.solo || !s || s.waiting || s.free || !c.running || c.next === null) return; const now = this.now(), n = this.role === 'guest' ? this.told(now) : first ? this.counts(now) : null; if (n === null) return;
    const d = n - c.countAt(this.ear.sound(now)), off = Math.round(d / 16) * 16; if (off && Math.abs(d - off) < 3) c.shift(off); // in between: one of us is just going round a crooked loop, ask again in a moment
  }
  counts(now) { const c = this.clock, next = c.next; c.next = null; const x = this.counted(now); c.next = next; return x ? x.n : null; }

  // ---- leaning ----
  follow(now) {
    const c = this.clock, s = c.song, w = this.beat; if (!w || !this.time.good || !this.ear.good || this.held) return; this.beside = null;
    if (!s || (s.waiting && !s.free)) return; if (!w.y) { return; }
    if (s.waiting) { if (w.y !== 'free' || this.over === w.r + w.by) return; this.adopt(w); c.ride(this.step(w, now), this.ear.sound(now)); this.turns = c.turns; this.moves++; return; }
    if ((w.y === 'free') !== !!s.free) return; if (w.r + w.by !== this.ours) { if (w.y === 'song' && now - this.turnedAt > 1500 && now - this.since < WAIT) return; this.adopt(w); this.fresh = Math.max(this.fresh, now + 1500); } // the host is somewhere else in the song: our own word of it is on its way
    if (c.bpm !== this.bpm) { if (this.bpm) this.bent = now; this.bpm = c.bpm; } if (w.v !== c.bpm) return; const bent = now - (this.bent ?? -1e9) < 2500, soon = now < (this.hurry || 0), lean = bent ? 0.05 : soon ? 0.03 : LEAN; const rate = c.bpm / 15, heard = this.ear.sound(now), goal = this.step(w, now); let d = goal - c.at_(heard); const L = s.b - s.a; if (L > 0) { d = ((d % L) + L) % L; if (d > L / 2) d -= L; }
    const e = d / rate; this.beside = e * 1000;
    if (Math.abs(e) > (now < this.fresh ? EXACT : FAR)) { if (++this.wild >= 2) { this.wild = 0; this.fresh = 0; this.moves++; c.lean(0); c.move(d); } return; } this.wild = 0;
    c.lean(Math.abs(e) < STILL ? 0 : Math.max(-lean, Math.min(lean, e / (bent || soon ? 0.4 : SOFT))));
    this.align(false);
  }
  // ---- the host plays only for himself ----
  split() {
    const l = this.real.link?.alone; if (l) l.beat = this;
    const need = this.crew.role === 'host' && this.mine; if (need && !this.mate) this.part(); else if (this.mate && !need) { const now = this.now(), a = this.mate, near = !!this.clock.song === !!this.real.song && (!this.clock.song || (a.beside !== null && Math.abs(a.beside) < 6)); this.back ||= now; if (near) this.near = (this.near || 0) + 1; if (this.crew.role !== 'host' || this.near > 3 || now - this.back > 4000) this.join_(); } else this.back = this.near = 0;
  }
  /** The room's beat goes on in a clock of its own, exactly where it was. */
  part() {
    const real = this.real, now = this.now(), alone = real.link.alone, w = this.word, quiet = new DeskClock(real.bpm), song = real.song; quiet.source = real.source; quiet.attach(silent(real.link, quiet, () => (this.role === 'host' ? this.hold : 0))); quiet.awake = true; quiet.room = this;
    const known = this.role === 'host' ? null : w, on = known ? this.step(known, now) : 0, heard = this.ear.sound(now); let n = null;
    if (known?.y) { const free = known.y === 'free'; quiet.song = { ...(free ? { free: true, a: 0, b: 0, phase: 0 } : { ...edges(real.link), phase: 0 }), time: heard, step: on, rate: quiet.bpm / 15, floor: -Infinity }; n = Number.isFinite(known.c) ? known.c + on - known.s : on; } // I have just become the host: from the last word of the one before
    else if (song && !song.waiting && (song.free || alone.session.playing)) quiet.song = { ...song, rate: quiet.bpm / 15 }; else if (alone.session.playing) quiet.begin(quiet.time());
    if (n !== null) this.steps = { n, ms: now }; else this.steps = this.counted(now) || this.steps;
    const m = this.mate = new Together({ crew: { id: this.crew.id, role: 'guest', room: 'here', players: new Map([['host', { id: 'host', host: true }]]), now: this.crew.now ? () => this.crew.now() : undefined, send: (to, x) => this.receive(ME, x) }, clock: real, ear: Object.create(this.ear, { listen: { value() {} } }) });
    m.boss = this; m.role = 'guest'; m.host = 'host'; m.turns = real.turns; m.ran = real.running; m.sole = true; for (let i = 0; i < 4; i++) m.time.hear(now, this.room(now), now); real.lean(0); this.clock = quiet; this.turns = quiet.turns; this.ran = quiet.running; if (real.running) this.busy.set(this.crew.id, true);
    if (this.role === 'host') { this.post(); if (m.word) m.adopt(m.word); }
  }
  /** One beat again: my machines and my desk are the room's. */
  join_() {
    const c = this.real, m = this.mate, q = this.clock, off = !(Math.abs(m.beside ?? 99) < 12); this.mate = null; m.boss = undefined; this.clock = c; c.room = this; c.lean(0); q.attach(null); this.busy.delete(this.crew.id); this.ran = c.running; if (!off || !c.song) this.turns = c.turns; else this.turns = -1; /* not in time after all: the others come to me */ this.back = this.near = 0;
  }
}
const ME = '(me)', edges = (link) => { const [a, b] = link.room(); return { a, b }; };
/** A desk without sound: what the room plays, for the clock that counts it. */
function silent(link, clock, hold) {
  const { alone } = link, playing = () => alone.session.playing;
  return { running: () => true, bpm: () => link.bpm(), session: () => alone.session, loop: () => link.room(), ask: () => (clock.song?.waiting && playing() ? { playing: true, step: alone.session.fromStep, time: clock.time() } : null), setBpm() {},
    listen(fn, starts) {
      const a = link.listen2((what) => fn(what)), b = alone.listen((op) => { const was = clock.following; fn('session', op); if (op?.op === 'play' || (op?.op === 'seek' && playing() && alone.session.mode === 'song')) starts({ time: clock.time() + (was ? 0 : hold()), step: alone.session.fromStep }); });
      return () => { a(); b(); };
    } };
}
