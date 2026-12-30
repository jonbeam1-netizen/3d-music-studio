// The DJ deck for the page: one object that the 3D deck, its panel and the friends' line talk to. No looks in here.
//   const decks = new Decks({ sound, clock, desk: () => bigDesk.desk });   await decks.ready();   decks.party();
// How to use it for a 3D deck: deck/WIRING.md. Knobs and their words: deck/controls.js. The sound: deck/engine.js.
import { BEATS, CHANNELS, EFFECTS, KNOBS, PLATES, TURN, fit, starts } from './controls.js';
import { Library } from './library.js';
import { READY, decode, deskSong, readySong } from './songs.js';
import { COLUMNS, SMALL } from './beatfinder.js';

export const ONLY_YOU = 'Only you hear this file. Songs made here are heard by everybody.';
export const PRESSES = Object.freeze(['play', 'cue', 'loop', 'half', 'double', 'back', 'on', 'top', 'loopIn', 'loopOut', ...Array.from({ length: 8 }, (_, i) => `pad${i + 1}`), ...Array.from({ length: 8 }, (_, i) => `wipe${i + 1}`)]);
const LATE = 0.12, TWO = 2 * Math.PI, side = () => ({ song: null, loading: '', wrong: '', heard: null, waves: null, angle: 0, seen: 0, hand: null });

export class Decks {
  /** sound: GearSound; clock: the studio's clock or null; desk(): the big desk (desk/desk.js) or null; library: for tests */
  constructor({ sound, clock = null, desk = null, library = null }) {
    this.sound = sound; this.clock = clock; this.desk = desk || (() => null); this.library = library || new Library(); this.params = starts(); this.sides = Array.from({ length: CHANNELS }, side); this.last = null; this.line = null; this.waiting = []; this.starting = null; this.hears = new Set(); this.jobs = new Map(); this.count = 0; this.round = new Array(CHANNELS).fill(0);
    /** Set this to send what the hands do to friends: out(message). The same messages go into take(). */ this.out = null; this.told = 0;
  }
  // ---- begin ----
  /** Puts the deck into the studio's sound. Call after a click or a key, as browsers want it. */
  ready() {
    return (this.starting ||= (async () => {
      await this.sound.start(); this.sound.put('deck', 'deck', { ...this.params }); const c = new MessageChannel(); this.line = c.port1; this.line.onmessage = (e) => { this.last = e.data; this.last.came = this.now; }; this.sound.send({ type: 'param', id: 'deck', param: 'line', value: c.port2 }, [c.port2]);
      this.worker = new Worker(new URL('./workshop.js', import.meta.url), { type: 'module' }); this.worker.onmessage = ({ data }) => { const j = this.jobs.get(data.id); this.jobs.delete(data.id); if (j) data.why ? j.no(new Error(data.why)) : j.ok(data); }; this.worker.onerror = () => { for (const j of this.jobs.values()) j.no(new Error('The deck could not work this song out.')); this.jobs.clear(); };
      for (const m of this.waiting) this.line.postMessage(m); this.waiting = []; this.follow(); this.beat = setInterval(() => this.follow(), 100); await this.library.open(); this.tell('list');
    })().catch((e) => { this.starting = null; throw e; }));
  }
  /** One key for somebody who has never seen a deck: both ready songs lie on the plates and play, in time with each other. */
  async party() { await this.ready(); if (!this.view(1).playing && !this.view(2).playing) this.set('cross', 0); await Promise.all(READY.slice(0, PLATES).map((s, i) => (this.sides[i].song ? null : this.load(i + 1, s.id)))); const m = [1, 2].filter((ch) => this.sides[ch - 1].song && !this.view(ch).playing).map((ch) => ({ do: 'press', ch, what: 'play', down: true })); if (m.length) { this.send(m); this.share(m); } } // the crossfader stands on the left: sliding it brings in the other song
  get now() { return this.sound.now; }
  send(m, list) { if (this.line) this.line.postMessage(m, list || []); else this.waiting.push(m); }
  share(m) { this.out?.(m); }
  /** A turning hand says something a hundred times a second; friends get it in 20 letters a second. */
  hand(ch, more) { const s = this.sides[ch - 1]; if (!this.out) return; if (more) (s.post ||= []).push(more); if (!s.mail) s.mail = setTimeout(() => this.post(ch), 50); }
  post(ch) { const s = this.sides[ch - 1]; clearTimeout(s.mail); s.mail = 0; const l = s.post || []; s.post = []; if (l.length) this.share({ do: 'turns', ch, l }); }
  /** fn(what): 'list', 'song', 'knob', 'note' */
  listen(fn) { this.hears.add(fn); return () => this.hears.delete(fn); }
  tell(what, more) { for (const f of this.hears) f(what, more); }

  // ---- knobs, buttons, plates ----
  get(id) { return this.params[id]; }
  set(id, v, own = true) { const x = fit(id, v); if (x === null || this.params[id] === x) return; const m = { do: 'set', id, value: x }, was = this.params[id]; this.lean(id, was, x); this.params[id] = x; this.send(m); if (own) this.share(m); this.tell('knob', id); }
  /** The engine moves the leading side when somebody turns the tempo of one that follows; here the same, so the knobs show it. */
  lean(id, was, x) { const n = /^c(\d)\.tempo$/.exec(id); if (!n || !this.params[`c${n[1]}.sync`]) return; const w = this.last?.ch[n[1] - 1]?.with; if (typeof w === 'number') { const k = `c${w}.tempo`; this.params[k] = Math.max(-1, Math.min(1, this.params[k] + x - was)); this.tell('knob', k); } }
  press(ch, what, down = true, own = true) { if (!this.sides[ch - 1] || !PRESSES.includes(what)) return; if (down && !this.sides[ch - 1].song) { if (this.sides[ch - 1].loading) return; this.tell('note', 'There is no song on this side yet.'); return; } const m = { do: 'press', ch, what, down: !!down }; this.send(m); if (own) this.share(m); }
  /** A hand on the plate, or off it. */
  touch(ch, on, own = true) { const s = this.sides[ch - 1]; if (!s?.song || !!s.hand === !!on) return; s.hand = on ? { sum: 0, base: s.angle } : null; const m = { do: 'touch', ch, on: !!on }; this.send(on ? [m, { do: 'turn', ch, angle: 0, t: performance.now() }] : m); if (own) { this.post(ch); this.share({ ...m, t: performance.now() }); } }
  /** The plate is turned by so many radians (clockwise = forwards). With a hand on it: scratching. Without: a little push that brings the beats together. */
  turn(ch, by, own = true, t = performance.now()) { const s = this.sides[ch - 1]; if (!s?.song || !Number.isFinite(by)) return; if (s.hand) { s.hand.sum += by; this.send({ do: 'turn', ch, angle: s.hand.sum, t }); if (own) this.hand(ch, [+s.hand.sum.toFixed(3), Math.round(t)]); } else this.nudge(ch, Math.max(-1, Math.min(1, by * 4)), own); }
  nudge(ch, v, own = true) { const m = { do: 'nudge', ch, value: v }; this.send(m); if (own) this.share(m); clearTimeout(this.round[ch - 1]); if (v) this.round[ch - 1] = setTimeout(() => this.nudge(ch, 0, own), 120); }
  /** A scratch in time by one key: how = 0 slow, 1 quick, 2 long. */
  scratch(ch, how = 0) {
    const s = this.sides[ch - 1], v = this.view(ch); if (!s.song || s.hand) return; const beat = 60 / (v.bpm || 92), [strokes, size, gap] = [[2, 0.3, beat / 2], [4, 0.17, beat / 4], [1, 0.6, beat]][how] || [2, 0.3, beat / 2], t0 = this.now + 0.02, l = [{ do: 'touch', ch, on: true, at: t0 }], n = Math.round(strokes * gap / 0.008);
    for (let i = 0; i <= n; i++) l.push({ do: 'turn', ch, angle: TWO * size * (0.5 - 0.5 * Math.cos(TWO * i * 0.008 / gap)), t: i * 8, at: t0 + 0.0001 + i * 0.008 }); l.push({ do: 'touch', ch, on: false, at: t0 + 0.002 + n * 0.008 }); this.send(l); this.share({ do: 'scratch', ch, how });
  }
  seek(ch, second, own = true) { if (!this.sides[ch - 1]?.song || !Number.isFinite(second)) return; const m = { do: 'seek', ch, second }; this.send(m); if (own) this.share(m); }

  // ---- songs ----
  /** [{ id, name, by, bpm, key, seconds, from: 'ready' | 'desk' | 'own', everybody }] */
  list() { return [...READY.map((s) => ({ ...s, seconds: s.bars * 240 / s.bpm, from: 'ready', everybody: true })), ...(this.desk() ? [{ id: 'desk', name: 'The song on the big desk', by: 'Made here', from: 'desk', everybody: true }] : []), ...this.library.list().map((f) => ({ id: f.id, name: f.name, by: 'Your file', bpm: f.fixed?.bpm || f.found?.bpm, key: f.found?.key, seconds: f.found?.seconds, from: 'own', everybody: false }))]; }
  /** Files from a drop or a file button. @returns the new entries; whatever is not music is named in `wrong` */
  async addFiles(files) { await this.library.open(); const all = []; all.wrong = []; for (const f of files) { if (!/^audio\/|^video\/mp4/.test(f.type) && !/\.(mp3|wav|ogg|oga|flac|m4a|aac|opus|webm)$/i.test(f.name)) { all.wrong.push(f.name); continue; } if (f.size > 4e8) { all.wrong.push(f.name); continue; } all.push(await this.library.add(f)); } this.tell('list'); return all; }
  async forget(id) { await this.library.forget(id); this.tell('list'); }
  /** Lays a song on a side. Resolves when it can be played; the side goes on playing its old one until then. */
  async load(ch, id, own = true) {
    const s = this.sides[ch - 1]; if (!s) return false; await this.ready(); const n = (s.turn = (s.turn || 0) + 1), entry = this.list().find((x) => x.id === id); s.loading = entry?.name || 'Song'; s.wrong = ''; this.tell('song', ch); if (own) this.share({ do: 'load', ch, id: entry?.everybody ? id : 'own' });
    try {
      if (!entry) throw new Error('This song is not here any more.'); const f = this.library.get(id); let d;
      if (entry.from === 'ready') d = await readySong(entry); else if (entry.from === 'desk') { d = await deskSong(await this.desk().prepare()); } else { d = await decode(await f.bytes.arrayBuffer()); if (f.fixed || f.found?.sure > 0.12) d.known = { ...(f.fixed || { bpm: f.found.bpm, first: f.found.first }), key: f.found?.key }; }
      if (s.turn !== n) return false; const r = await this.work(d); if (s.turn !== n) return false; const { found, L, R } = r, { waves, ...rest } = found; if (f && !f.found) { f.found = rest; this.library.put(f); }
      const loose = found.loose && !d.known; s.song = { id, name: entry.name, by: entry.by, from: entry.from, everybody: entry.everybody, bpm: found.bpm, first: found.first, key: found.key, seconds: d.known?.round || found.seconds, round: d.known?.round || 0, loose }; s.waves = waves; s.loading = ''; s.angle = 0; const lead = d.known?.round ? (L.length - Math.round(d.known.round * d.rate)) / 2 : 0;
      this.send({ do: 'song', ch, song: { L, R, frames: L.length, rate: d.rate, bpm: found.bpm, first: found.first, gain: found.gain, lead, round: d.known?.round || 0, key: id, cues: found.marks } }, [L.buffer, R.buffer]); if (loose) this.set(`c${ch}.sync`, 0, own); this.tell('song', ch); this.tell('list'); if (!entry.everybody && this.out) this.tell('note', ONLY_YOU); return true;
    } catch (e) { if (s.turn === n) { s.loading = ''; s.wrong = e.message; this.tell('song', ch); this.tell('note', e.message); } return false; }
  }
  work(d) { const id = ++this.count; return new Promise((ok, no) => { this.jobs.set(id, { ok, no }); this.worker.postMessage({ id, L: d.L, R: d.R, rate: d.rate, known: d.known }, [d.L.buffer, d.R.buffer]); }); }
  /** Puts the beat right by hand: bpm (or 'half', 'double'), and `here` = the one is where the needle stands. */
  fixBeat(ch, { bpm, here } = {}) { const s = this.sides[ch - 1]; if (!s?.song) return; const o = s.song, b = bpm === 'half' ? o.bpm / 2 : bpm === 'double' ? o.bpm * 2 : bpm || o.bpm, first = here ? this.view(ch).second % (240 / b) : o.first; if (!(b > 30 && b < 400)) return; o.bpm = b; o.first = first; o.loose = false; this.send({ do: 'grid', ch, bpm: b, first }); const f = this.library.get(o.id); if (f) { f.fixed = { bpm: b, first }; this.library.put(f); } this.tell('song', ch); }

  // ---- what can be seen ----
  /** For every picture. angle: of the plate in radians; second: where the needle is; peak: 0..1 for a level light */
  view(ch) {
    const s = this.sides[ch - 1], r = this.last?.ch[ch - 1], o = s.song, late = this.last ? Math.max(-0.1, Math.min(0.12, this.now - this.last.time - (this.sound.context?.outputLatency || 0))) : 0, /* what is heard now left the sound thread a moment ago */ there = !!(r?.on && o && r.key === o.id), speed = there ? r.speed : 0; let second = there ? r.second + speed * late : 0; if (o?.round) second = ((second % o.round) + o.round) % o.round;
    if (this.now !== s.seen) { const dt = Math.min(1, Math.max(0, this.now - s.seen)); s.angle += speed * dt / TURN * TWO; s.seen = this.now; } const beat = there ? r.beat + (second - r.second) * o.bpm / 60 : 0;
    return { song: o, loading: s.loading, wrong: s.wrong, second, seconds: o?.seconds || 0, speed, angle: s.angle, playing: there && r.playing, touched: !!s.hand || (there && r.touched), bpm: there ? r.bpm : 0, key: o?.key || '', beat, loop: there ? r.loop : null, long: r?.long || 4, longName: name(r?.long || 4), cue: there ? r.cue : 0, cues: there ? r.cues : new Array(8).fill(null), peak: there && this.now - this.last.time < 0.3 ? r.peak : 0, lead: there && this.last.lead === ch, with: there ? r.with : null, far: there && r.far };
  }
  /** { rows: [deep, middle, bright], small: [the same for the whole song], columns: for a second } or null */
  waves(ch) { const w = this.sides[ch - 1]?.waves; return w ? { ...w, columns: COLUMNS, whole: SMALL } : null; }
  /** One short line for the screen, in plain words. */
  words(ch) { const v = this.view(ch); if (v.loading) return `Getting ${v.loading} ready ...`; if (v.wrong) return v.wrong; if (!v.song) return 'Choose a song'; if (v.song.loose) return 'No steady beat found: IN TIME is off'; if (v.far) return 'Too fast or too slow to follow: plays at its own tempo'; if (v.with === 'studio') return 'In time with the studio'; if (v.with) return `In time with side ${v.with}`; return v.playing ? 'Playing' : 'Ready: press PLAY'; }

  // ---- the studio's beat ----
  follow() { const c = this.clock; if (!c) return; if (!c.running || c.next === null || !Number.isFinite(c.next)) { if (this.told) { this.told = 0; this.send({ do: 'studio', on: false }); } return; } this.told = 1; this.send({ do: 'studio', on: true, bpm: c.bpm, beat: c.count / 4, time: c.next }); }

  // ---- friends ----
  /** What a friend's hand did. Everything is looked at again here: nothing of it is trusted. */
  take(m) {
    if (Array.isArray(m)) { for (const x of m.slice(0, 8)) this.take(x); return; } if (!m || typeof m !== 'object') return; if (m.do === 'set') { this.set(String(m.id), m.value, false); return; } const s = this.sides[m.ch - 1]; if (!s) return; const { out } = this;
    if (m.do === 'load') { if (m.id === 'own') { s.turn = (s.turn || 0) + 1; this.press(m.ch, 'cue', true, false); s.song = null; s.waves = null; s.loading = ''; s.wrong = 'A friend plays a file of his own. Only he hears it.'; this.tell('song', m.ch); } else if (READY.some((x) => x.id === m.id) || m.id === 'desk') this.load(m.ch, m.id, false); }
    else if (m.do === 'press') { if (s.song) this.press(m.ch, m.what, m.down, false); } else if (m.do === 'touch' || m.do === 'turns') this.far(m, s); else if (m.do === 'nudge') this.nudge(m.ch, Math.max(-1, Math.min(1, +m.value || 0)), false); else if (m.do === 'seek') this.seek(m.ch, m.second, false); else if (m.do === 'scratch') { this.out = null; this.scratch(m.ch, m.how); this.out = out; }
  }
  /** A friend's hand on the plate, a moment late but evenly. */
  far(m, s) {
    if (!s.song || s.hand) return; const { ch } = m, at = (t) => { const f = s.far; return Math.max(this.now, Math.min(this.now + 0.5, f.at + ((+t || 0) - f.t) / 1000)); };
    if (m.do === 'touch' && m.on) { s.far = { t: +m.t || 0, at: this.now + LATE }; this.send([{ do: 'touch', ch, on: true, at: s.far.at }, { do: 'turn', ch, angle: 0, t: s.far.t, at: s.far.at + 0.0001 }]); } else if (!s.far) return; else if (m.do === 'touch') { this.send({ do: 'touch', ch, on: false, at: at(m.t) + 0.001 }); s.far = null; } else if (Array.isArray(m.l)) this.send(m.l.slice(0, 60).filter((x) => Array.isArray(x) && Number.isFinite(x[0]) && Math.abs(x[0]) < 1e4 && Number.isFinite(x[1])).map(([angle, t]) => ({ do: 'turn', ch, angle, t, at: at(t) })));
  }
  /** Everything, for somebody who comes later, and every two seconds so that all stay together. now: the room's clock in ms */
  whole(now) { const at = this.now; return { now, set: { ...this.params }, lead: this.last?.lead || 0, ch: this.sides.map((s, i) => { const v = this.view(i + 1), r = this.last?.ch[i]; return { id: s.song ? (s.song.everybody ? s.song.id : 'own') : '', second: v.second + v.speed * (this.sound.context?.outputLatency || 0), speed: r?.with ? (r.bpm / (s.song?.bpm || 1)) : v.speed, playing: v.playing, hand: v.touched, loop: v.loop, long: v.long, cue: v.cue, cues: v.cues }; }), at }; }
  /** now: the room's clock on this PC, the same moment as in whole() */
  async mirror(w, now) {
    if (!w || typeof w !== 'object' || !Array.isArray(w.ch)) return; for (const k of KNOBS) if (w.set && k.id in w.set) this.set(k.id, w.set[k.id], false); const time = this.now - Math.max(0, Math.min(10000, now - w.now)) / 1000;
    w.ch.slice(0, CHANNELS).forEach(async (c, i) => {
      const ch = i + 1, s = this.sides[i]; if (!c || typeof c.id !== 'string') return; if (c.id === 'own' || !c.id) { if (c.id && s.wrong === '' && !s.song) this.take({ do: 'load', ch, id: 'own' }); return; } if (s.song?.id !== c.id) { if (s.loading || !(READY.some((x) => x.id === c.id) || c.id === 'desk')) return; if (!await this.load(ch, c.id, false)) return; }
      if (c.hand || s.hand || s.far) return; const num = (v) => (Number.isFinite(v) ? v : null), loop = Array.isArray(c.loop) && c.loop[1] > c.loop[0] + 0.01 ? [+c.loop[0], +c.loop[1]] : null; if (num(c.second) === null) return; this.send({ do: 'mirror', ch, second: c.second, speed: num(c.speed) || 1, playing: !!c.playing, loop, long: BEATS.includes(c.long) ? c.long : 4, cue: num(c.cue) ?? 0, cues: Array.from({ length: 8 }, (_, k) => num(c.cues?.[k])), lead: w.lead === ch ? ch : 0, time });
    });
  }
  /** Stops both sides (the studio's "stop everything" does the same through sound.quiet()). */
  stop() { for (let ch = 1; ch <= CHANNELS; ch++) if (this.view(ch).playing) this.press(ch, 'play'); }
  dispose() { clearInterval(this.beat); this.worker?.terminate(); this.line?.close(); if (this.starting) this.sound.remove('deck'); }
}
const name = (l) => ({ 0.25: '1/4', 0.5: '1/2' })[l] || String(l);
export { BEATS, CHANNELS, EFFECTS, KNOBS, PLATES, TURN, fit };
