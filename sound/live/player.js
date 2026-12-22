// Everything the sound thread does, without knowing it is one: takes messages, keeps the gear, plays the notes on
// their very sample, and runs the desk. sound/worklet.js wraps it; tests run it directly, faster than real time.
import { giveEngines } from '../engines/engine.js';
import { KIND_NAMES, KINDS, deskOf, engineReady, makeGear } from '../kinds.js';
import { KIT_IDS } from '../kits.js';
import { BLOCK, LiveDesk, WAYS } from './desk.js';
import { looksOf } from './looks.js';
import { LEVELS, PLACES, levelsFor, outputAt, floorOf } from './places.js';
import { OTHER } from './floors.js';

const KITS = KIT_IDS.map((k) => 'kit:' + k), ALL = [...KIND_NAMES, ...KITS]; // names of all there is to make: a drum machine with a kit is a piece of its own
import { Tape } from './recorder.js';

/** Which position of the instrument's volume knob counts as "normal": built-in sounds stand between 0.45 and 1 to be equally
 *  loud, the auto level does that better. Turning the knob away from there is meant, and is left alone. */
const plainVolume = (v) => (v === undefined ? 0.8 : Math.max(0.42, Math.min(1, v)));
/** (A browser gives a page room for about 125 engines in all, so spares are few: one of a kind ahead, two at most.)
 * Gear made ahead of time, so putting a new piece on a spot never makes the sound wait. */
const REHEARSED = new Set(); // what this sound thread has run often enough for the browser to have its fast code ready; once is enough for all
class Store {
  constructor(sr, say) { this.sr = sr; this.say = say; this.free = new Map(ALL.map((k) => [k, []])); this.told = new Set(); this.warmed = new Set(); this.wait = 0; this.made = 0; this.tell = (kind, why) => { if (!this.told.has(kind)) { this.told.add(kind); this.say({ type: 'missing', kind, why }); } }; }
  make(kind) {
    this.made++; if (kind.startsWith('kit:')) { const g = makeGear(kind, kind, this.sr); if (!this.warmed.has(kind)) { this.warmed.add(kind); const a = new Float32Array(BLOCK); for (const p of [36, 38, 42]) g.noteOn(p, 0.01, 0, 0, 0, 0); g.render(a, a, BLOCK, 0); g.allOff(); } return g; }
    let g = makeGear(kind, kind, this.sr, this.tell);
    if (!g.stand && !this.warmed.has(kind)) { this.warmed.add(kind); try { this.warm(g, kind); g = makeGear(kind, kind, this.sr, this.tell); } catch (e) { this.tell(kind, String(e && e.message || e)); const K = KINDS[kind].Stand; g = new K(kind, this.sr); g.kind = kind; g.stand = true; } }
    return g;
  }
  /** Some silent notes on the very first of a kind, so the browser has the engine's fast code ready before a real one. That machine is thrown away afterwards. */
  warm(g, kind) {
    const a = new Float32Array(BLOCK), b = new Float32Array(BLOCK), p = KINDS[kind].warm, often = REHEARSED.has(kind) ? 1 : 40; REHEARSED.add(kind);
    for (let k = 0; k < often; k++) { if (k % 5 === 0) g.noteOn(p[k / 5 % p.length], 0.5, 0, 0, 0, 0); g.render(a, b, BLOCK, 0); if (k % 5 === 4) g.noteOff(p[(k - 4) / 5 % p.length]); } g.render(a, b, BLOCK, 0); g.allOff();
  }
  /** The same for the desk: a second one plays noise to itself for a moment, then it is gone. */
  warmDesk() {
    if (REHEARSED.has('desk')) return; REHEARSED.add('desk'); const d = new LiveDesk(this.sr, 2), l = new Float32Array(BLOCK), r = new Float32Array(BLOCK), on = [1, 1], own = [0, 0]; let x = 1;
    for (const s of d.strips) { for (const [k, v] of Object.entries({ drive: 0.4, squeeze: 0.5, width: 0.5, room: 0.3, space: 0.3, echo: 0.3 })) s.set(k, v); s.look(0, [['bell', 1000, 1, 0.8]], false); }
    for (let k = 0; k < 250; k++) { for (const s of d.strips) for (let i = 0; i < BLOCK; i++) { x = x * 16807 % 2147483647; s.L[i] = s.R[i] = (x / 2147483647 - 0.5) * 0.2; } if (k === 120) d.quality(true); d.run(l, r, BLOCK, on, own, null); }
  }
  take(kind) { return this.free.get(kind).pop() || this.make(kind); }
  /** Used gear goes back, knobs as new. */
  give(g) {
    g.allOff(); const list = this.free.get(g.desk); if (list.length > 1 || (g.stand && engineReady(g.kind))) return;
    for (const k of g.knobs || []) g.setParam(k.id, k.default); g.load(null, true); list.push(g);
  }
  /** Now and then, one at a time, and only while nothing sounds (making one takes longer than a block lasts): keeps one spare of every kind. Kits hold big rooms and are quick to make: one each, ever. */
  tend(n) { if ((this.wait -= n) > 0) return; this.wait = 0.06 * this.sr; for (const k of ALL) if (this.free.get(k).length === 0 && !(k.startsWith('kit:') && this.warmed.has(k))) { this.free.get(k).push(this.make(k)); return; } }
  stock() { for (const k of KIND_NAMES) { const l = this.free.get(k), at = l.findIndex((g) => g.stand && engineReady(k)); if (at >= 0) l.splice(at, 1); if (!l.length) l.push(this.make(k)); } this.warmDesk(); for (const k of KITS) if (!this.free.get(k).length && !this.warmed.has(k)) this.free.get(k).push(this.make(k)); }
}

export class Player {
  /** say(message, list): to the page. spots: how many get a channel at once; more are added when they come */
  constructor(sampleRate, say = () => {}, spots = 6) {
    const SPOTS = this.size = spots; this.sr = sampleRate; this.say = say; this.desk = new LiveDesk(sampleRate, spots); this.store = new Store(sampleRate, say); this.tape = new Tape(say);
    /** One for each channel of the desk: which spot it is, what stands there, and what waits to be put there. */
    this.spots = Array.from({ length: SPOTS }, () => ({ id: null, gear: null, next: null, held: [], mix: null, base: 0.8 }));
    this.ways = Array.from({ length: SPOTS }, (_, i) => i + 1); // the output of each channel
    this.playing = new Uint8Array(SPOTS); this.own = new Float64Array(SPOTS);
    /** Notes waiting for their moment: { frame, id, on, pitch, vel, slide, semis }, soonest first. Knobs may wait too: { frame, id, param, value }. */
    this.queue = []; this.light = false; this.levels = null; this.count = 0; this.watched = false; this.tending = false;
  }
  spot(id) { for (const s of this.spots) if (s.id === id) return s; return null; }
  /** A spot keeps its channel, also while it is empty. */
  channel(id) {
    let s = this.spot(id); if (s) return s;
    const beside = PLACES.includes(id); if (!beside) s = this.spots.find((v) => v.id === null) || this.spots.find((v) => !v.gear && !v.next && !PLACES.includes(v.id)); // what stands beside the tables gets a channel behind theirs, so they keep their ways to the board
    if (!s) { s = { id, gear: null, next: null, held: [], mix: null, base: 0.8 }; this.spots.push(s); this.desk.add(); this.ways.push(this.out(id)); const p = new Uint8Array(this.spots.length); p.set(this.playing); this.playing = p; const o = new Float64Array(this.spots.length); o.set(this.own); this.own = o; }
    s.id = id; this.desk.strips[this.spots.indexOf(s)].floor = floorOf(id); return s;
  }

  /** Which output carries this alone ('spot...' excepted): the list is in places.js; -1 = none. For what stands beside the tables. */
  out(name) { return outputAt(name, this.size); }

  take(m) {
    switch (m.type) {
      case 'engines': giveEngines(m.bytes); this.desk.wake(); this.store.told.clear(); this.store.stock(); this.tending = true; this.renew(); break;
      case 'put': if (KINDS[m.kind]) this.change(this.channel(m.id), { kind: m.kind, params: { ...m.params }, mix: m.mix || null, eq: m.eq || null, base: m.base }); break;
      case 'remove': { const s = this.spot(m.id); if (s) this.change(s, { kind: null }); break; }
      case 'base': { const s = this.spot(m.id); if (s) s.base = plainVolume(m.value); break; }
      case 'param': { const s = this.spot(m.id); if (!s) break; if (m.param === 'kit') this.kit(s, m); else if (m.time) this.wait({ frame: Math.round(m.time * this.sr), id: m.id, param: m.param, value: m.value }); else if (s.next && s.next.params) s.next.params[m.param] = m.value; else if (s.gear) s.gear.setParam(m.param, m.value); break; }
      case 'note': this.wait({ frame: m.time ? Math.round(m.time * this.sr) : 0, id: m.id, on: m.on, pitch: m.pitch, vel: m.vel, slide: m.slide || 0, semis: m.semis || 0 }); break;
      case 'unqueue': this.queue = this.queue.filter((e) => e.id !== m.id); break;
      case 'quiet': this.queue.length = 0; for (const s of this.spots) { s.held.length = 0; if (s.gear && !s.next) this.change(s, { hush: true }); } this.desk.hush(); break;
      case 'mix': if (m.id === 'board') { for (const k in m.values) this.desk.ret.set(k, m.values[k]); break; } { const s = this.channel(m.id), i = this.spots.indexOf(s); s.mix = { ...s.mix, ...m.values }; if (m.eq) s.eq = m.eq; for (const k in m.values) this.knob(i, k, m.values[k]); if (m.eq && s.gear) this.change(s, { eq: m.eq }); break; }
      case 'whole': for (const k in m.values) this.desk.set(k, m.values[k]); break;
      case 'tempo': for (const s of this.spots) if (s.gear?.fit) s.gear.tempo(m.bpm); this.desk.tempo(m.bpm, m.start === undefined ? undefined : (this.tape.frame / this.sr - m.start) * m.bpm / 60); break;
      case 'quality': this.light = !!m.light; this.desk.quality(m.light); for (const s of this.spots) s.gear?.setLight?.(this.light); break;
      case 'plug': this.plug(m); break;
      case 'board': if (this.desk.board) this.desk.board.load({ params: m.values }, !!m.snap); break;
      case 'record': case 'lend': case 'cut': this.tape.take(m); break;
      case 'floor': { const e = this.desk.ears; e.ready(); if (Number.isFinite(m.how)) e.goal = Math.max(0, Math.min(1, m.how)); if (OTHER[m.other]) e.want = OTHER[m.other]; if (m.now) { e.at = e.goal; e.other = [...e.want]; } break; } // where the player stands, and what he wants to hear of the other floor
      case 'watch': this.watched = m.on; break;
      case 'levels': this.levels = m.data; break;
    }
  }
  /** The pedal board: a class the page has put on globalThis.studioBoard (boardPlug.js). */
  plug(m) { const B = globalThis[m.name || 'studioBoard']; if (typeof B !== 'function') { this.say({ type: 'missing', kind: 'board', why: 'no Board was given' }); return; } const b = new B('board', this.sr, BLOCK); if (m.values) b.load({ params: m.values }, true); b.clock(this.desk.bpm, this.desk.beats); this.desk.board = b; this.spots.forEach((s, i) => { if (s.mix && s.mix.pedals !== undefined) this.knob(i, 'pedals', s.mix.pedals); }); }
  knob(i, id, v) {
    if (id !== 'pedals') { this.desk.strips[i].set(id, v); return; }
    const b = this.desk.board; if (b && i < WAYS) { b.setParam(`way${i + 1}.amount`, v); b.setParam(`way${i + 1}.on`, v > 0.005 ? 1 : 0); }
  }
  wait(ev) { const q = this.queue; let i = q.length; while (i > 0 && q[i - 1].frame > ev.frame) i--; q.splice(i, 0, ev); }

  /** Another kit in a drum machine: a new piece with the same knobs. */
  kit(s, m) {
    const kind = s.next?.kind || s.gear?.kind; if (!kind) return; const had = s.next?.params || s.gear.params, params = { ...had, kit: m.value };
    if (deskOf(kind, params) !== deskOf(kind, had)) this.change(s, { kind, params, mix: m.mix || null, eq: m.eq || null, keep: true });
  }

  // ---- changing what stands on a spot: a fade of 5 ms if it still sounds, then the new piece ----
  change(s, next) {
    const i = this.spots.indexOf(s), strip = this.desk.strips[i];
    if (s.next && s.next.kind !== undefined && next.kind === undefined) return; // a new piece is coming anyway
    s.next = next; if (strip.awake || (s.gear && s.gear.activeCount() > 0)) strip.fadeTo = 0; else this.settle(s, i, strip);
  }
  settle(s, i, strip) {
    const m = s.next; s.next = null;
    if (m.hush) { s.gear.allOff(); strip.clear(); }
    else if (m.kind === undefined) { if (s.gear) { const l = looksOf(s.gear.desk); strip.look(l.trim, m.eq, true, l.level); } }
    else {
      if (s.gear) { this.store.give(s.gear); s.gear = null; }
      if (m.kind) {
        const desk = deskOf(m.kind, m.params), g = this.store.take(desk); if (g.fit) { g.fit(m.kind); g.tempo(this.desk.bpm); } g.id = s.id; g.setLight?.(this.light); g.load({ params: m.params }, true); g.params.kit = m.params.kit || 0; s.gear = g; s.eq = m.eq; if (m.base !== undefined || !m.keep) s.base = plainVolume(m.base ?? m.params.volume); const l = looksOf(desk);
        const mix = { ...l.looks[0].mix, ...m.mix }; s.mix = { ...s.mix, ...mix }; for (const k in mix) this.knob(i, k, mix[k]);
        strip.look(l.trim, m.eq || l.looks[0].eq, false, l.level);
      } else strip.clear();
    }
    strip.fade = strip.fadeTo = 1;
    for (const e of s.held) this.play(s, e); s.held.length = 0;
  }
  /** Engines that came late take over from their stand-ins, with the same knobs. */
  renew() { for (const s of this.spots) if (s.gear && s.gear.stand && engineReady(s.gear.kind)) this.change(s, { kind: s.gear.kind, params: { ...s.gear.params }, mix: { ...s.mix }, eq: s.eq, base: s.base }); }

  play(s, e) {
    if (e.param) { s.gear?.setParam(e.param, e.value); return; }
    if (s.gear) { if (e.on) s.gear.noteOn(e.pitch, e.vel, 0, 0, e.slide, e.semis || 0); else s.gear.noteOff(e.pitch); }
  }
  /** One block (at most 128 samples) that starts at sample `frame`. outputs: [mix, spot 1, spot 2, ...], each [left, right]; only the first is needed. @returns {boolean} false = silence */
  process(outputs, n, frame) {
    const { queue, spots, desk, tape, playing, own } = this, strips = desk.strips; let at = 0; tape.frame = frame;
    for (let i = 0; i < spots.length; i++) if (spots[i].next && (strips[i].fade <= 0.0001 || !(strips[i].awake || spots[i].gear?.activeCount() > 0))) this.settle(spots[i], i, strips[i]);
    for (let i = 0; i < spots.length; i++) { playing[i] = 0; const s = spots[i]; if (s.gear) { const v = s.gear.params.volume; own[i] = s.gear.steady ? -99 : v === undefined ? 0 : v > 0.01 ? 40 * Math.log10(v / s.base) : -99; } if (strips[i].awake || (s.gear && s.gear.activeCount() > 0)) { strips[i].L.fill(0); strips[i].R.fill(0); strips[i].clean = true; } else strips[i].clean = false; }
    while (at < n) {
      while (queue.length && queue[0].frame <= frame + at) { const e = queue.shift(), s = this.spot(e.id); if (s) { if (s.next && !s.next.eq) s.held.push(e); else this.play(s, e); } }
      const till = queue.length ? queue[0].frame - frame : n, m = Math.max(1, Math.min(n, till) - at);
      for (let i = 0; i < spots.length; i++) {
        const g = spots[i].gear; if (!g || g.activeCount() === 0) continue;
        const c = strips[i]; if (!c.clean) { c.L.fill(0); c.R.fill(0); c.clean = true; } g.render(c.L, c.R, m, at); playing[i] = 1;
      }
      at += m;
    }
    if (tape.on) for (let i = 0; i < spots.length; i++) { const c = strips[i]; if (!c.clean) { c.L.fill(0); c.R.fill(0); } if (spots[i].id) tape.spot(spots[i].id, true, c.L, c.R, n); }
    const out = outputs[0], heard = desk.run(out[0], out[1], n, playing, own, tape.on ? tape : null, outputs[this.out('heard')] || null);
    for (let i = 0; i < spots.length; i++) {
      const o = outputs[this.ways[i]], c = strips[i], on = playing[i] || c.awake;
      if (o && o.length > 1) { if (on) { o[0].set(c.outL); o[1].set(c.outR); } else { o[0].fill(0); o[1].fill(0); } }
      if (tape.on && spots[i].id) { if (!on) { c.outL.fill(0); c.outR.fill(0); } tape.spot(spots[i].id, false, c.outL, c.outR, n); }
    }
    const back = outputs[this.out('board')], ret = desk.ret; if (back && back.length > 1) { if (ret.awake) { back[0].set(ret.outL); back[1].set(ret.outR); } else { back[0].fill(0); back[1].fill(0); } }
    if (tape.on) tape.next(n);
    if (this.watched) this.tell(n);
    if (this.tending && !heard) this.store.tend(n);
    return heard;
  }
  /** For level lights: [of what this player hears: peak left, peak right, turned down by the limiter 0..1, turned down to make room in dB, then peak and auto level in dB for each spot, then for LEVELS of places.js]. */
  tell(n) {
    this.top ||= new Float32Array(levelsFor(this.size)); const t = this.top, desk = this.desk, d = desk.ears.heard; t[0] = Math.max(t[0], d.peakL); t[1] = Math.max(t[1], d.peakR); t[2] = Math.max(t[2], 1 - d.least); t[3] = d.ride;
    for (let i = 0; i < this.size; i++) { t[4 + 2 * i] = Math.max(t[4 + 2 * i], desk.strips[i].peak); t[5 + 2 * i] = desk.strips[i].fix; }
    for (let i = this.size; i <= this.spots.length; i++) { const last = i === this.spots.length, at = LEVELS.indexOf(last ? 'board' : this.spots[i].id), s = last ? desk.ret : desk.strips[i], k = 4 + 2 * (this.size + at); if (at >= 0) { t[k] = Math.max(t[k], s.peak); t[k + 1] = s.fix; } }
    if ((this.count += n) < 0.03 * this.sr || !this.levels) return;
    this.count = 0; const b = this.levels; this.levels = null; b.set(b.length < t.length ? t.subarray(0, b.length) : t); /* a list from somebody who knows fewer places */ t.fill(0); this.say({ type: 'levels', data: b }, [b.buffer]);
  }
}
