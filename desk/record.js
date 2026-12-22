// From the machines into the song, as notes. Two ways: the machine's own pattern as a clip, and what is played by hand (or
// by the machine) while recording. One track for each machine on each spot, one UNDO for a whole take. No screen in here
// (desk/recordPanel.js) and no sound of its own. What the game must call: desk/WIRING.md
import { Clock, BAR } from '../gear/steps.js';
import { gearById } from '../gear/list.js';
import { makeGear } from '../sound/kinds.js';
import { swingDelaySteps, unswingPosition } from './wavehouse/song/song.js';
import { LANES, isGearSound, keyFor, openCapsule, putGear, snapshot, together } from './capsule.js';

const TICKS = 24, LONGEST = 1024, NOTES = 2000, EARLY = 2, POINTS = 480; // steps in a pattern; notes in a take; steps before the start that still count; points of one knob
const mod = (a, b) => ((a % b) + b) % b, bars = (steps) => Math.max(1, Math.ceil(steps / BAR - 1e-6)), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// ---- notes out of "key down, key up" ----
/** Keys going down and up, at song steps -> notes { start, length, pitch, vel, slide, semis } in steps. */
export class Keys {
  constructor() { this.open = new Map(); this.notes = []; }
  down(step, pitch, vel, slide = 0, semis = 0) { this.up(step, pitch); const n = { start: step, length: null, pitch, vel, slide, semis }; this.open.set(pitch, n); this.notes.push(n); }
  up(step, pitch) { const n = this.open.get(pitch); if (!n) return; this.open.delete(pitch); if (step < n.start) { this.open.set(pitch, n); return; } n.length = step - n.start; }
  /** Notes that were taken back before they sounded. */
  drop(step) { this.notes = this.notes.filter((n) => n.start <= step || (this.open.get(n.pitch) === n && this.open.delete(n.pitch), false)); for (const n of this.notes) if (n.length !== null && n.start + n.length > step) n.length = step - n.start; }
  close(step) { for (const p of [...this.open.keys()]) this.up(Math.max(step, this.open.get(p).start), p); }
}
// ---- the machine's own pattern ----
/** A clock in made-up time, for a copy of the machine that nobody sees or hears. */
class QuietClock extends Clock { constructor(bpm) { super(bpm); this.t = 0; this.machine = null; } time() { return this.t; } setBpm() { /* the studio's tempo stays */ } start(m) { this.machine = m; this.machines.clear(); this.machines.set(m, 0); } pump() { /* driven by hand */ } }
const copies = new Map();
/** What a machine would play by itself: { steps, notes } (steps with fractions: its swing and double hits), or null when it has no pattern.
 *  @param {string} id as in gear/list.js  @param {object} data gear.data()  @param {object} materials the room's, never shown */
export function ownPattern(id, data, materials, bpm = 120) {
  let c = copies.get(id); if (!c) { const clock = new QuietClock(bpm); copies.set(id, (c = { clock, gear: gearById(id).build({ materials, clock }) })); } const { clock, gear } = c, len = 15 / bpm, keys = new Keys();
  clock.bpm = bpm; clock.t = 0; clock.machine = null; clock.machines.clear(); clock.reset(); let steady = true; const at = (t) => (t === undefined ? clock.t : t) / len, off = [];
  const port = { noteOn: (p, v, t, slide, semis) => { const s = at(t); off.push([s, 1, p, v, slide || 0, semis || 0]); }, noteOff: (p, t) => off.push([at(t), 0, p]), param() {}, unqueue() {}, changed() {}, ready: () => true, now: () => clock.t, where: () => undefined, tape: () => null };
  gear.plug(port);
  try {
    gear.load(structuredClone(data)); const chord = id === 'homekeys' && data.pattern?.chord; if (chord) { const key = { 0: 'KeyZ', 2: 'KeyX', 4: 'KeyC', 5: 'KeyV', 7: 'KeyB', 9: 'KeyN', 11: 'KeyM' }[mod(chord.root, 12)]; if (key) { gear.start(); if (chord.kind.startsWith('minor')) gear.key('Comma', true); if (/7|seventh/.test(chord.kind)) gear.key('Period', true); gear.key(key, true); } }
    off.length = 0; gear.start(); const m = clock.machine; if (!m) return null; const total = 256;
    for (let n = 0; n < total && steady; n++) { clock.t = n * len; m.play(n % BAR, n * len, len, n); if (clock.machine !== m || !clock.machines.has(m)) steady = false; }
  } finally { gear.stop(); gear.letGo(); gear.plug(null); }
  off.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  // A slide starts the next note while the last one is held, at the same moment: there the new note comes first.
  for (let i = 1; i < off.length; i++) if (off[i][1] && off[i][4] && !off[i - 1][1] && Math.abs(off[i][0] - off[i - 1][0]) < 1e-6 && off[i - 1][2] !== off[i][2]) { [off[i - 1], off[i]] = [off[i], off[i - 1]]; off[i][0] = off[i - 1][0] + 1 / TICKS; }
  for (const [s, on, p, v, slide, semis] of off) if (on) keys.down(s, p, v, slide, semis); else keys.up(s, p);
  const notes = keys.notes; if (!notes.length) return null; for (const n of notes) if (n.length === null) n.length = 1;
  const line = (n) => [Math.round((n.start - Math.floor(n.start + 1e-6)) * 48), n.pitch, Math.round(n.vel * 1000), Math.round(n.length * 48), n.slide, n.semis].join(), rows = Array.from({ length: 256 }, () => []); for (const n of notes) { const r = Math.floor(n.start + 1e-6); if (r >= 0 && r < 256) rows[r].push(line(n)); } const text = rows.map((r) => r.sort().join('|'));
  const goes = (p) => { for (let i = p; i < 240; i++) if (text[i] !== text[i - p]) return false; return true; }; // the very last notes may be cut off
  let steps = [16, 32, 48, 64, 80, 96, 112, 128].find(goes) || Array.from({ length: 125 }, (_, i) => i + 4).find(goes); if (!steps) { const last = Math.max(...notes.map((n) => n.start)); steps = steady ? 128 : Math.min(256, bars(last + 0.01) * BAR); }
  return { steps, notes: notes.filter((n) => n.start < steps - 1e-6).map((n) => ({ ...n, length: Math.min(n.length, steps) })) };
}

// ---- into the song ----
/** The first bar after everything that is in the song. */
export const songEnd = (song) => Object.values(song.placements).reduce((m, p) => Math.max(m, bars(p.startStep + p.lengthSteps) * BAR), 0);
export function freeLane(song, start, steps) { const busy = new Set(); for (const p of Object.values(song.placements)) if (p.startStep < start + steps && p.startStep + p.lengthSteps > start) busy.add(p.lane); let l = 0; while (busy.has(l)) l++; return Math.min(31, l); }
/** The machine written in a track's sound, or null. */
export async function gearOf(game, trackId) { const song = game.song(), id = song.tracks[trackId]?.sound?.id; if (!isGearSound(song, id)) return null; try { const p = await game.sounds.shelf.pcm(id, song.sounds[id]); return p && openCapsule(Float32Array.from(p.data, (x) => x / 32767)); } catch { return null; } }
/** Fewer points for the same line. points: [[tick, value]] */
export function thin(points, tolerance = 0.004) {
  if (points.length < 3) return points; const keep = new Set([0, points.length - 1]), todo = [[0, points.length - 1]];
  while (todo.length) { const [a, b] = todo.pop(), [t0, v0] = points[a], [t1, v1] = points[b]; let worst = tolerance, at = -1; for (let i = a + 1; i < b; i++) { const [t, v] = points[i], d = Math.abs(v - (t1 === t0 ? v0 : v0 + (v1 - v0) * (t - t0) / (t1 - t0))); if (d > worst) { worst = d; at = i; } } if (at > 0) { keep.add(at); todo.push([a, at], [at, b]); } }
  return points.filter((_, i) => keep.has(i));
}

export class Recorder {
  /**
   * @param {object} o
   * @param {() => object|null} o.desk     what the desk hands over in onReady (inside), or null
   * @param {object} o.clock               the studio's DeskClock
   * @param {object} o.sound               GearSound
   * @param {(spot: string) => object} o.gear  the machine on a spot
   * @param {object} o.materials           room.materials, for the silent copies
   * @param {() => void} [o.onChange]      something to show has changed
   */
  constructor(o) { Object.assign(this, { onChange: null }, o); this.levels = new Map(); this.phase = 'idle'; /** 'idle', 'count' (waiting for the first bar), 'rec', 'busy' */ this.take = null; this.count = 0; this.timer = null; this.lists = new Map(); this.listen(this.sound); }
  get game() { return this.desk()?.game || null; }
  /** Everything the spots send to the sound passes here too, so no machine has to know about recording. */
  listen(sound) {
    const after = (name, fn) => { const was = sound[name]; if (typeof was === 'function') sound[name] = function (...a) { const r = was.apply(this, a); fn(...a); return r; }; };
    after('noteOn', (id, p, v = 0.8, t = 0, slide = 0, semis = 0) => this.note(id, true, p, v, t || undefined, slide, semis)); after('noteOff', (id, p, t = 0) => this.note(id, false, p, 0, t || undefined)); after('unqueue', (id) => this.unqueue(id));
    after('param', (id, k, v, t = 0) => { if (v !== null && typeof v === 'object') { let l = this.lists.get(id); if (!l) this.lists.set(id, (l = new Map())); if (v.length > 2000) l.set(k, v); else l.delete(k); } else this.knob(id, k, v, t || undefined); }); after('put', (id) => this.lists.delete(id));
  }
  /** Follow what the automatic level does to the spots, so a machine is as loud in the song as in the room. The panel says when. */
  watch(on) { if (!!this.unwatch === on || !this.sound.levelAt) return; if (!on) { this.unwatch(); this.unwatch = null; return; } this.unwatch = this.sound.watchLevels((v) => { for (const id of this.sound.mixer.ids) { const i = this.sound.levelAt(id); if (i >= 0) this.levels.set(id, v[i + 1]); } }); }
  even(spot) { return this.levels.get(spot) || 0; }
  /** How a spot sounds now, with the recordings on it. */
  look(spot) { const lists = this.lists.get(spot); return snapshot(this.gear(spot), this.sound.mixer, spot, this.even(spot), lists?.size ? { lists, rate: this.sound.context.sampleRate } : null); }
  set(phase) { this.phase = phase; this.onChange?.(); }

  /** The clip that is open at the desk. */
  get open() { return this.game?.ui().patternId || ''; }
  show(id) { const g = this.game, n = g.song().patternOrder.indexOf(id); if (n >= 0) g.act('patternSelect', { n }); }

  // ---- what the machines do (the game tells us everything a spot sends to the sound) ----
  note(spot, on, pitch, vel, time, slide = 0, semis = 0) { const t = this.take; if (!t || t.spot !== spot || this.phase === 'busy') return; t.events.push([on ? 1 : 0, time ?? this.heard(), time !== undefined, pitch, vel, slide, semis]); if (on) this.onChange?.(); }
  knob(spot, id, value, time) { const t = this.take; if (!t || t.spot !== spot || this.phase === 'busy' || !Number.isFinite(value)) return; t.events.push([2, time ?? this.heard(), time !== undefined, id, value]); }
  unqueue(spot) { const t = this.take; if (t?.spot === spot) t.events.push([3, this.sound.now, true]); }
  /** The moment the player was hearing when a key went down: his ears are a little behind the sound clock. */
  heard() { const c = this.sound.context; if (!c) return 0; const s = c.getOutputTimestamp?.(); let t = s?.contextTime > 0 ? s.contextTime + (performance.now() - s.performanceTime) / 1000 : c.currentTime - (c.outputLatency || c.baseLatency || 0); return Math.min(c.currentTime, Math.max(c.currentTime - 0.3, t)); }

  // ---- by hand ----
  /** @param {string} spot @param {{into?: 'new'|'open', countIn?: boolean, tidy?: boolean}} [o] @returns {{ok: boolean, why?: string}} */
  start(spot, { into = 'new', countIn = true, tidy = true } = {}) {
    const g = this.game; if (this.phase !== 'idle') return { ok: false, why: 'It is recording already.' }; if (!g) return { ok: false, why: 'The desk is still loading. Try again in a moment.' }; if (!g.engine || g.engine().status !== 'running') return { ok: false, need: 'song', why: 'No song is open yet.' };
    const gear = this.gear(spot), song = g.song(), ses = g.sessionStore.session, open = this.open, chosen = into === 'open' ? song.patterns[open] : null; if (into === 'open' && !chosen) return { ok: false, why: 'No clip is open at the desk.' };
    const t = this.take = { spot, into, tidy, gear, name: gear.info.name, id: gear.info.id, sound: this.look(spot), before: { ...gear.data().params }, pattern: chosen?.id || '', events: [], anchor: null, first: null, ours: false, notes: 0 };
    if (chosen) { if (!(ses.playing && ses.mode === 'pattern' && ses.patternId === chosen.id)) { t.ours = !ses.playing; if (ses.playing) g.sessionStore.request({ op: 'stop' }); g.sessionStore.request({ op: 'pick', patternId: chosen.id, atStep: 0 }); this.play('pattern', 0, countIn); t.first = 0; } }
    else if (!ses.playing) { t.ours = true; t.first = Math.floor((ses.fromStep || 0) / BAR) * BAR; if (!Object.keys(song.placements).length) t.first = 0; this.play('song', t.first, countIn); }
    clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 30); this.set('count'); return { ok: true };
  }
  play(mode, fromStep, countIn) { const d = this.desk(); if (countIn) d.engine.countIn(4); d.game.sessionStore.request({ op: 'play', mode, fromStep }); }
  tick() {
    const t = this.take; if (!t || this.phase === 'busy') return; const s = this.clock.song, now = this.clock.time(), ses = this.game?.sessionStore.session;
    if (!ses?.playing || this.gear(t.spot) !== t.gear) { if (t.anchor) this.stop(); else if (ses?.playing) this.cancel(); return; } // somebody pressed stop
    if (!s || s.waiting || now === null) return; let p = this.clock.at_(now); const L = s.b - s.a;
    if (t.anchor) { const guess = t.anchor.step + (now - t.anchor.time) * t.anchor.rate; if (L > 0) p += L * Math.round((guess - p) / L); } // the song goes round, the take does not
    t.anchor = { time: now, step: p, rate: s.rate }; if (t.first === null) t.first = (Math.floor(p / BAR) + 1) * BAR; for (const e of t.events) if (e.length < 8 && e.step === undefined) e.step = this.step(e[1]);
    const rel = p - t.first; t.at = rel; const was = [this.phase, this.count, t.bar]; t.bar = Math.max(1, Math.floor(rel / BAR) + 1); this.count = rel < 0 ? Math.min(4, Math.ceil(-rel / 4)) : 0; if (rel >= 0 && this.phase === 'count') this.phase = 'rec';
    if (was[0] !== this.phase || was[1] !== this.count || was[2] !== t.bar) this.onChange?.(); if (t.into === 'new' && rel >= LONGEST) this.stop();
  }
  step(time) { const a = this.take.anchor; return a.step + (time - a.time) * a.rate; }
  get length() { return this.take?.at || 0; }
  /** Throw the take away. */
  cancel() { const t = this.take; if (!t) return; clearInterval(this.timer); this.take = null; if (t.ours) this.game?.sessionStore.request({ op: 'stop' }); this.set('idle'); }
  /** @returns {Promise<{ok: boolean, why?: string, notes?: number, knobs?: number, bars?: number, patternId?: string}>} */
  async stop() {
    const t = this.take; if (!t || this.phase === 'busy') return { ok: false, why: 'Nothing is being recorded.' }; this.tick(); clearInterval(this.timer); if (!t.anchor) { this.cancel(); return { ok: false, why: 'It had not started yet.' }; }
    this.set('busy'); const end = this.step(this.heard()); if (t.ours) this.game.sessionStore.request({ op: 'stop' });
    try { return (this.last = await this.write(t, end)); } catch (e) { console.error(e); return (this.last = { ok: false, why: 'That did not work. Nothing was changed.' }); } finally { this.take = null; this.set('idle'); }
  }

  // ---- one take into the song, as one step for UNDO ----
  async write(t, end) {
    const g = this.game, keys = new Keys(), moves = new Map(), list = t.events.map((e) => ({ e, step: e.step ?? this.step(e[1]) })); list.sort((a, b) => a.step - b.step || a.e[0] - b.e[0]);
    for (const { e, step } of list) { const rel = step - t.first; if (e[0] === 1) keys.down(rel, e[3], e[4], e[5], e[6]); else if (e[0] === 0) keys.up(rel, e[3]); else if (e[0] === 3) keys.drop(rel); else { if (!moves.has(e[3])) moves.set(e[3], []); moves.get(e[3]).push([rel, e[4]]); } }
    end -= t.first; keys.close(end); let notes = keys.notes.filter((n) => n.start >= -EARLY && n.start < end); for (const n of notes) { if (n.start < 0) { n.length = Math.max(0.25, (n.length || 0) + n.start); n.start = 0; } }
    for (const [id, m] of moves) if (m.every(([, v]) => Math.abs(v - (t.before[id] ?? v)) < 1e-6)) moves.delete(id); // turned to where it was already
    if (!notes.length && ![...moves.values()].some((m) => m.some(([s]) => s >= 0))) return { ok: false, why: 'Nothing was played, so nothing was changed.' };
    const pattern = t.pattern && g.song().patterns[t.pattern]; if (t.pattern && !pattern) return { ok: false, why: 'The clip is gone. A friend may have deleted it.' };
    if (t.tidy) for (const n of notes) { const s = Math.round(n.start); n.length = Math.max(0.25, n.length + (n.start - s) * 0.5); n.start = s; }
    const lastMove = Math.max(0, ...[...moves.values()].flat().map(([s]) => s)), steps = pattern ? pattern.lengthSteps : Math.min(LONGEST, bars(Math.max(...notes.map((n) => n.start), 0, notes.length ? 0 : lastMove) + 0.05) * BAR); notes = notes.filter((n) => pattern || n.start < steps);
    let cut = 0; if (notes.length > NOTES) { cut = notes.length - NOTES; notes.length = NOTES; }
    return this.put(t, { notes, steps, pattern: pattern?.id || '', at: g.sessionStore.session.mode === 'song' ? t.first : null, moves, cut });
  }
  /** at: the step in the song, or null = after everything. */
  async put(t, { notes, steps, pattern = '', at = null, moves = new Map(), cut = 0 }) {
    const g = this.game, gesture = 'gear-' + Math.random().toString(36).slice(2), song = () => g.song(), number = t.spot.replace(/\D+/g, ''), name = `${t.name[0].toUpperCase()}${t.name.slice(1)} (spot ${number})`;
    const label = name, trackId = song().trackOrder.find((id) => { const s = song().tracks[id].sound?.id; return isGearSound(song(), s) && song().sounds[s].name === 'Gear: ' + label; }) || '', old = trackId ? await gearOf(g, trackId) : null, sound = { ...t.sound, params: { ...t.sound.params }, lanes: { ...old?.lanes }, keys: { ...old?.keys } }; const taken = new Set(notes.map((n) => Math.round(n.pitch))); for (const p of Object.values(song().patterns)) for (const n of Object.values(p.parts?.[trackId]?.notes || {})) if (!(n.pitch in sound.keys)) taken.add(n.pitch);
    notes = notes.map((n) => ({ ...n, pitch: keyFor(sound.keys, Math.round(n.pitch), Math.max(-24, Math.min(24, Math.round(n.semis || 0))), taken) })).filter((n) => n.pitch !== null && n.pitch >= 0);
    // Knobs that moved: each gets a control of Wavehouse's sampler that this machine does not need (capsule.js).
    const knobs = makeGear(t.sound.gear, 'x', 48000)?.knobs || [], lines = []; let left = 0;
    for (const [id, list] of moves) {
      const k = [...(knobs.values?.() || knobs)].find((q) => q.id === id); if (!k || k.list || id === 'kit' || !(k.max > k.min)) continue; let lane = Object.keys(sound.lanes).find((l) => sound.lanes[l][0] === id) || LANES.find((l) => !sound.lanes[l]); if (!lane) { left++; continue; }
      const norm = (v) => Math.min(1, Math.max(0, (v - k.min) / (k.max - k.min))), first = Number.isFinite(t.before[id]) ? t.before[id] : k.default; sound.lanes[lane] = [id, k.min, k.max, norm(first)]; sound.params[id] = first; let run = list.filter(([s]) => s >= 0), start = first; for (const [s, v] of list) if (s < 0) start = v;
      if (pattern && run.length) { const pass = Math.floor(run.at(-1)[0] / steps); for (const [s, v] of run) if (s < pass * steps) start = v; run = run.filter(([s]) => s >= pass * steps).map(([s, v]) => [s - pass * steps, v]); } // several times round: the last time it was turned counts
      const pts = [[0, norm(start)]]; for (const [s, v] of run) { const q = Math.min(steps * TICKS, Math.round(s * TICKS)), y = norm(v), l = pts.at(-1); if (k.steps && q > l[0] + 1) pts.push([q - 1, l[1]]); else if (q > l[0] + 6) pts.push([q - 3, l[1]]); if (q === pts.at(-1)[0]) pts.at(-1)[1] = y; else pts.push([q, y]); } if (!run.length) continue;
      pts.push([Math.max(steps * TICKS, pts.at(-1)[0] + 1), pts.at(-1)[1]]); let line = pts; for (let tol = k.steps ? 0 : 0.003; line.length > POINTS || tol === 0.003; tol = tol * 1.7 || 0.003) { line = thin(pts, tol); if (tol > 0.5) break; } lines.push({ lane, name: `${(k.label || id)[0]}${(k.label || id).slice(1).toLowerCase()} of ${t.name}`, line });
    }
    const r = await putGear(g, { name: label, sound, trackId, gesture }); if (!r.ok) return r;
    return together(g, gesture, () => {
      const ask = (e) => !!g.store.request(e), newId = () => g.store.newId(), edits = []; let pid = pattern, start = at;
      if (r.made) { ask({ op: 'trackSet', trackId: r.trackId, key: 'swing', value: 0 }); }
      if (!pid) { pid = newId(); edits.push({ op: 'patternAdd', pattern: { id: pid, name: t.name[0].toUpperCase() + t.name.slice(1), lengthSteps: steps, fixedSteps: steps } }); }
      const swing = swingDelaySteps(song(), r.trackId, g.defs()), there = new Set(Object.values(song().patterns[pid]?.parts?.[r.trackId]?.notes || {}).map((n) => n.start + ':' + n.pitch)); let n = 0;
      for (const q of notes) { const s = mod(Math.round(unswingPosition(q.start, swing) * TICKS), steps * TICKS), key = s + ':' + q.pitch; if (there.has(key)) continue; there.add(key); n++; edits.push({ op: 'noteAdd', patternId: pid, trackId: r.trackId, note: { id: newId(), start: s, length: Math.max(1, Math.round(Math.min(q.length, steps) * TICKS)), pitch: q.pitch, vel: Math.min(1, Math.max(0.01, q.vel)), slide: q.slide || 0 } }); }
      const blocks = pattern ? Object.values(song().placements).filter((p) => p.patternId === pid) : [], lane0 = () => freeLane(song(), start, steps);
      if (!pattern || (lines.length && !blocks.length)) { start ??= songEnd(song()); edits.push({ op: 'placeAdd', placement: { id: newId(), patternId: pid, lane: lane0(), startStep: start, lengthSteps: steps } }); }
      if (edits.length && !ask({ op: 'batch', edits })) { g.act('undo'); return { ok: false, why: 'The song is full, or a friend changed it at the same moment. Try again.' }; }
      for (const l of lines) { const id = newId(), points = {}; for (const [tick, value] of l.line) { const q = newId(); points[q] = { id: q, tick, value, tension: 0 }; } ask({ op: 'autoAdd', auto: { id, name: l.name, lengthSteps: steps, target: { kind: 'param', id: r.trackId, sub: '', param: l.lane }, points } }); for (const b of blocks.length ? blocks : [{ startStep: start, lengthSteps: steps, offsetSteps: 0 }]) ask({ op: 'placeAdd', placement: { id: newId(), patternId: id, lane: freeLane(song(), b.startStep, b.lengthSteps), startStep: b.startStep, lengthSteps: b.lengthSteps, offsetSteps: b.offsetSteps || 0 } }); }
      this.show(pid); return { ok: true, notes: n, knobs: lines.length, bars: bars(steps), patternId: pid, trackId: r.trackId, start, cut, left };
    });
  }
  /** The machine's own pattern as a clip at the end of the song. */
  async putPattern(spot) {
    const g = this.game; if (this.phase !== 'idle') return { ok: false, why: 'Stop the recording first.' }; if (!g || g.engine().status !== 'running') return { ok: false, need: g ? 'song' : '', why: g ? 'No song is open yet.' : 'The desk is still loading. Try again in a moment.' };
    this.set('busy'); try {
      const gear = this.gear(spot), p = ownPattern(gear.info.id, gear.data(), this.materials, g.song().bpm); if (!p) return (this.last = { ok: false, why: `The ${gear.info.name} has no pattern of its own. Press "Record what I play" and play it.` });
      return (this.last = await this.put({ spot, name: gear.info.name, id: gear.info.id, sound: this.look(spot), before: gear.data().params }, p));
    } catch (e) { console.error(e); return (this.last = { ok: false, why: 'That did not work. Nothing was changed.' }); } finally { this.set('idle'); }
  }
  /** In plain words what happened, for the panel. */
  static say(r) { if (!r.ok) return r.why; return `${plural(r.notes, 'note')}${r.knobs ? ` and ${plural(r.knobs, 'moving knob')}` : ''}, ${plural(r.bars, 'bar')} long.${r.cut ? ' The end was cut off: 2000 notes is the most.' : ''}${r.left ? ` ${plural(r.left, 'knob')} more did not fit.` : ''}`; }
}
