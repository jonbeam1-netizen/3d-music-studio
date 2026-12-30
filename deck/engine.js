// The DJ deck in the sound thread: up to four songs at once, held by hand or running in time, through one mixer. It is a machine
// like the others (sound/kinds.js): load, setParam, render. Knobs are those of controls.js. Everything a hand does comes by
// tell(message), at once or at a time of the sound clock; what the page must know goes back through the same line.
//   songs    { L, R: Int16Array, frames, rate, bpm, first (second of beat 0), gain, lead, round: seconds | 0 }
//            lead: samples in the lists before second 0; round: the song goes round after so long, and the lists go on over the seam (deck/beatfinder.js pack)
import { BEATS, CHANNELS, KNOBS, RANGE, TURN, fit, starts } from './controls.js';
import { Stretch, needle } from './reader.js';
import { Calm, Effect, Limit, Sweep, Tone } from './mixer.js';

const BLOCK = 128, SEAM = 0.005, NEAR = 0.25, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (v, n = 1) => v - n * Math.round(v / n), db = (v) => 10 ** (v / 20);
const PULL = 45, HAND = 0.004, STILL = 0.03, FLICK = 3; // how hard the plate follows the hand (1/s), seconds until it has the hand's speed, until a hand without news stands still; this fast let go = it spins on

class Channel {
  constructor(sr, n) { this.sr = sr; this.n = n; this.id = `c${n}.`; this.stretch = new Stretch(sr); this.tone = new Tone(sr); this.sweep = new Sweep(sr); this.L = new Float64Array(BLOCK); this.R = new Float64Array(BLOCK); this.put(null); this.level = 0; this.filter = 0; this.hiss = new Float64Array(4); }
  put(song) {
    const old = this.song && this.open > 0.01 ? { pos: this.pos, vel: this.vel, g: 1, song: this.song } : null, open = old ? this.open : 0; this.song = song; this.lead = song?.lead || 0; this.zero = song ? this.lead + song.first * song.rate : 0; this.ring = song?.round ? { a: this.lead, b: this.lead + Math.round(song.round * song.rate), woven: true } : null; this.was = null; this.after = 0; this.pos = this.zero; this.vel = 0; this.playing = false; this.touched = false; this.hand = null; this.spin = 0; this.shadow = null; this.loop = null; this.cue = this.pos; this.held = false; this.cues = song?.cues ? song.cues.slice(0, 8) : []; this.nudge = 0; this.long = 4; this.ghost = old; this.way = 0; this.steady = false; this.with = null; this.far = false; this.peak = 0; this.open = open; this.loopIn = null; this.roll = false;
  }
  get beat() { return this.song.rate * 60 / this.song.bpm; }
  beatAt(pos) { return (pos - this.zero) / this.beat; }
  placeOf(beat) { return beat * this.beat + this.zero; }
  second(pos) { return (pos - this.lead) / this.song.rate; }
  sample(second) { return second * this.song.rate + this.lead; }
  /** Somewhere else at once: the old place fades out while the new one fades in. */
  jump(to) { if (Math.abs(this.vel) > 0.001 || this.open > 0.01) this.ghost = { pos: this.pos, vel: this.vel, g: 1 }; this.pos = to; this.fresh = true; }
}

export class DeckEngine {
  constructor(id, sr) {
    this.id = id; this.sr = sr; this.params = starts(); this.now = { ...this.params }; this.ch = Array.from({ length: CHANNELS }, (_, i) => new Channel(sr, i + 1)); this.fx = [new Effect(sr), new Effect(sr)]; this.limit = new Limit(sr); this.calm = new Calm(sr); this.knobs = KNOBS; this.port = null; this.frame = 0; this.queue = []; this.light = false; this.lead = 0; this.studio = null; this.tail = 0; this.said = -1; this.change = true; this.steady = true; // steady: the desk behind it leaves its loudness alone
    this.gains = new Float64Array(CHANNELS); this.L = new Float64Array(BLOCK); this.R = new Float64Array(BLOCK); this.fixL = new Float64Array(BLOCK); this.fixR = new Float64Array(BLOCK); this.active = false; this.lastBeat = 0; this.lastStep = 0.65;
  }
  // ---- as every machine ----
  load(state, atOnce) { if (!state) { this.port = null; this.queue = []; this.studio = null; this.lead = 0; for (const c of this.ch) { c.put(null); c.ghost = null; c.open = 0; } return; } const params = state?.params; for (const k in params || {}) this.setParam(k, params[k]); if (atOnce) this.now = { ...this.params }; }
  setParam(id, v) {
    if (id === 'line') { this.port = v; v.onmessage = (e) => this.tell(e.data); this.change = true; return; } if (id === 'do') { this.tell(v); return; }
    const x = fit(id, v); if (x === null) return; const was = this.params[id]; this.params[id] = x; const c = id[0] === 'c' && id[2] === '.' ? this.ch[id[1] - 1] : null; if (c && id.endsWith('.tempo') && this.params[c.id + 'sync'] && c.with?.ch) { this.lean(c.with.ch, x - was); } this.change = true;
  }
  /** Turning the tempo of a side that follows moves the one that leads, so both stay together. */
  lean(lead, dv) { const k = lead.id + 'tempo'; this.params[k] = clamp(this.params[k] + dv, -1, 1); }
  /** Not played with notes. The sound thread plays some on the first of every kind so that its code is ready (live/player.js); here that is a silent song on two sides. */
  noteOn() { if (this.port || this.ch.some((c) => c.song)) return; const n = 48000, L = new Int16Array(n), song = { L, R: L, frames: n, rate: this.sr, bpm: 120, first: 0, gain: 1, lead: 0, round: 0, key: '' }; for (const c of this.ch.slice(0, 2)) { c.put({ ...song }); this.params[c.id + 'sync'] = 0; this.params[c.id + 'tempo'] = 0.5; this.start(c); } this.params['fx1.on'] = this.params['fx2.on'] = 1; }
  noteOff() {} setLight(on) { this.light = !!on; }
  /** "Stop everything". */
  allOff() { for (const c of this.ch) { c.playing = false; c.touched = false; c.shadow = null; c.vel = 0; c.open = 0; c.ghost = null; c.steady = false; } for (const f of this.fx) if (f.kind >= 0) f.clear(); this.params['fx1.on'] = this.params['fx2.on'] = 0; this.tail = 0; this.active = false; this.change = true; this.report(); }
  activeCount() { return this.change || this.queue.length || this.active || this.tail > 0 ? 1 : 0; }
  get time() { return this.frame / this.sr; }

  // ---- what the hands do ----
  /** m: { do: 'song' | 'press' | 'touch' | 'turn' | 'nudge' | 'seek' | 'studio' | 'set' | 'state', ch, at? (second of the sound clock), ... } or a list of them, which happen in the same moment */
  tell(m) { if (globalThis.currentFrame !== undefined) this.frame = globalThis.currentFrame; if (Array.isArray(m)) { for (const x of m) this.tell(x); return; } if (!m || typeof m !== 'object') return; if (m.at > this.time + 0.001) { this.queue.push(m); this.queue.sort((a, b) => a.at - b.at); return; } this.act(m); this.change = true; }
  act(m) {
    if (m.do === 'set') { this.setParam(m.id, m.value); return; } if (m.do === 'studio') { this.studio = m.on ? m : null; return; }
    const c = this.ch[m.ch - 1]; if (!c) return; if (m.do === 'song') { c.put(m.song); if (this.lead === c.n) this.lead = 0; return; } if (!c.song) return;
    if (m.do === 'press') this.press(c, m.what, m.down !== false); else if (m.do === 'touch') this.touch(c, !!m.on); else if (m.do === 'turn') this.turn(c, m.angle, m.t); else if (m.do === 'nudge') c.nudge = clamp(m.value || 0, -1, 1); else if (m.do === 'seek' && Number.isFinite(m.second)) this.go(c, c.sample(m.second)); else if (m.do === 'cues') c.cues = m.cues.slice(0, 8).map((v) => v ?? undefined); else if (m.do === 'grid') this.grid(c, m.bpm, m.first); else if (m.do === 'mirror') this.mirror(c, m);
  }
  snap(c, pos) { return this.params[c.id + 'snap'] ? c.placeOf(Math.round(c.beatAt(pos))) : pos; }
  /** To another place in the song. With SNAP the beat goes on as if nothing had happened. */
  go(c, to) { const s = this.params[c.id + 'snap'] && c.playing; c.jump(s ? to + wrap(c.beatAt(c.pos) - c.beatAt(to)) * c.beat : to); if (c.shadow !== null) c.shadow = c.pos; c.loop = c.loop && c.pos >= c.loop.a && c.pos < c.loop.b ? c.loop : null; }
  start(c) {
    if (c.playing) return; const f = this.leader(c); if (f && this.params[c.id + 'sync'] && !f.far) { const d = wrap(f.beat * f.fold - c.beatAt(c.pos), 4); c.jump(c.pos + d * c.beat); } // it falls in where the bar is
    if (c.pos >= c.song.frames - 1) c.jump(c.zero); const at = c.beatAt(c.pos); if (Math.abs(at - Math.round(at)) < 0.01 && !c.ghost) c.open = 1; /* on the beat: its full start, at once */ c.playing = true; c.vel = this.speed(c); c.steady = true; c.fresh = true; if (!this.ch[this.lead - 1]?.playing) this.lead = c.n;
  }
  stop(c) { c.playing = false; c.held = false; c.steady = false; c.shadow = null; if (this.lead === c.n) this.lead = this.ch.find((x) => x.playing)?.n || 0; }
  press(c, what, down) {
    if (what === 'cue') {
      if (!down) { if (c.held) { c.held = false; this.stop(c); c.vel = 0; c.jump(c.cue); } return; }
      if (c.playing) { this.stop(c); c.jump(c.cue); c.vel = 0; } else if (Math.abs(c.pos - c.cue) < 0.02 * c.song.rate) { this.start(c); c.held = true; } else { c.cue = this.snap(c, c.pos); c.pos = c.cue; } return;
    }
    if (!down) return; const n = /^(pad|wipe)([1-8])$/.exec(what);
    if (what === 'play') { if (c.held) c.held = false; else if (c.playing) this.stop(c); else this.start(c); }
    else if (n) { const i = n[2] - 1; if (n[1] === 'wipe') { c.cues[i] = undefined; } else if (Number.isFinite(c.cues[i])) { this.go(c, c.sample(c.cues[i])); this.start(c); } else c.cues[i] = Math.max(0, c.second(this.snap(c, c.pos))); }
    else if (what === 'loopIn') { c.loopIn = this.snap(c, c.pos); } else if (what === 'loopOut') { const b = this.snap(c, c.pos), a = c.loopIn ?? c.placeOf(Math.floor(c.beatAt(c.pos) / 4) * 4); if (b > a + 64) c.loop = { a, b }; }
    else if (what === 'loop') { if (c.loop) c.loop = null; else { const grid = Math.min(1, c.long), a = this.params[c.id + 'snap'] ? c.placeOf(Math.floor(c.beatAt(c.pos) / grid + 0.02) * grid) : c.pos; c.loop = { a, b: a + c.long * c.beat }; } }
    else if (what === 'half' || what === 'double') { const l = clamp(what === 'half' ? c.long / 2 : c.long * 2, BEATS[0], BEATS.at(-1)); c.long = l; if (c.loop) { c.loop.b = c.loop.a + l * c.beat; if (c.pos >= c.loop.b) c.jump(c.loop.a + (c.pos - c.loop.a) % (l * c.beat)); } }
    else if (what === 'back' || what === 'on') { const d = (what === 'on' ? 4 : -4) * c.beat; c.loop = null; c.jump(c.pos + d); if (c.shadow !== null) c.shadow += d; }
    else if (what === 'top') { c.loop = null; this.go(c, c.zero); }
  }
  touch(c, on) {
    if (on === c.touched) return; if (on) { c.touched = true; c.spin = 0; c.hand = { angle: null, from: c.pos, to: c.pos, v: 0, at: this.time, t: 0 }; if (c.playing && this.params[c.id + 'slip'] && c.shadow === null) c.shadow = c.pos; c.steady = false; return; }
    c.touched = false; const fast = Math.abs(c.vel) * this.sr / c.song.rate > FLICK; c.spin = fast ? 0.45 : 0; if (!fast && c.playing && c.shadow !== null) this.land(c);
  }
  /** Back to where the song would have been. */
  land(c) { c.jump(c.shadow); c.shadow = null; c.vel = this.speed(c); c.steady = true; }
  /** angle: how far the plate has been turned in all, in radians; t: when, in milliseconds of the page */
  turn(c, angle, t) { const h = c.hand; if (!c.touched || !h || !Number.isFinite(angle)) return; if (h.angle === null) { h.angle = angle; h.t = t; h.at = this.time; h.from = c.pos; h.to = c.pos; return; } const to = h.from + (angle - h.angle) / (2 * Math.PI) * TURN * c.song.rate, dt = clamp((t - h.t) / 1000, 0.002, 0.1), v = (to - h.to) / dt / this.sr; h.v += (v - h.v) * Math.min(1, dt / 0.011); h.to = to; h.t = t; h.at = this.time; }

  /** The beat of a song was found wrong and has been put right by hand. */
  grid(c, bpm, first) { if (!(bpm > 30 && bpm < 400) || !Number.isFinite(first)) return; c.song.bpm = bpm; c.song.first = first; c.zero = c.lead + first * c.song.rate; }
  /** Stand where the same side stands at a friend's: second at the time `time` of the sound clock. */
  mirror(c, m) {
    if (c.touched) return; c.cues = (m.cues || []).map((v) => v ?? undefined); if (Number.isFinite(m.cue)) c.cue = c.sample(m.cue); if (m.long) c.long = m.long; c.loop = m.loop ? { a: c.sample(m.loop[0]), b: c.sample(m.loop[1]) } : null; const l = c.loop || c.ring; let to = c.sample(m.second); if (m.playing) to += (this.time - m.time) * (m.speed || 1) * c.song.rate; if (l && to >= l.b && l.b > l.a) to = l.a + (to - l.a) % (l.b - l.a);
    if (m.playing !== c.playing) { if (m.playing) { c.jump(to); c.playing = true; c.vel = this.speed(c); c.steady = true; if (!this.ch[this.lead - 1]?.playing) this.lead = c.n; } else { this.stop(c); if (c.vel < 0.01) c.pos = to; } } else { let off = to - (c.shadow ?? c.pos); if (l) off = wrap(off, l.b - l.a); if (Math.abs(off) > (m.playing ? 0.03 : 0.001) * c.song.rate) { if (c.shadow !== null) c.shadow = to; else c.jump(to); } } if (m.lead) this.lead = m.lead;
  }

  // ---- in time ----
  /** Whom this side follows: { bpm, beat, fold, far, ch } or null. The studio comes first while something plays there. */
  leader(c) {
    const all = []; if (this.studio) { const s = this.studio; all.push({ bpm: s.bpm, beat: s.beat + (this.time - s.time) * s.bpm / 60, ch: null }); } const l = this.ch[this.lead - 1]; if (l && l !== c && l.playing && l.song) all.push({ bpm: l.song.bpm * this.speed(l) * this.sr / l.song.rate, beat: l.beatAt(l.was ?? l.shadow ?? l.pos), ch: l });
    let far = null; for (const f of all) { const own = c.song.bpm, best = [1, 2, 0.5].map((k) => [k, Math.abs(Math.log2(f.bpm * k / own))]).sort((a, b) => a[1] - b[1])[0]; f.fold = best[0]; f.far = best[1] > Math.log2(1 + NEAR); if (!f.far) return f; far ||= f; } return far;
  }
  /** Samples of the song for each sample of sound, when it simply plays. */
  speed(c, deep = 0) { const own = (1 + this.params[c.id + 'tempo'] * RANGE) * c.song.rate / this.sr; if (!this.params[c.id + 'sync'] || deep > 2 || (!this.studio && this.lead === c.n)) return own; const f = this.studio || this.lead !== c.n ? this.leader(c) : null; return f && !f.far ? f.bpm * f.fold / c.song.bpm * c.song.rate / this.sr : own; }

  // ---- the sound ----
  render(L, R, n, at = 0) {
    if (globalThis.currentFrame !== undefined) this.frame = globalThis.currentFrame + at;     while (this.queue.length && this.queue[0].at <= this.time + n / this.sr) this.act(this.queue.shift()); this.active = false; const { now, params: want, sr } = this, soft = 1 - Math.exp(-n / (0.012 * sr)); for (const k in now) if (now[k] !== want[k]) now[k] = Math.abs(want[k] - now[k]) < 1e-5 ? want[k] : now[k] + (want[k] - now[k]) * soft;
    for (const c of this.ch) c.was = c.song ? c.shadow ?? c.pos : null; const mixL = this.L, mixR = this.R; mixL.fill(0, 0, n); mixR.fill(0, 0, n); const lead = this.ch[this.lead - 1]?.playing ? this.ch[this.lead - 1] : this.ch.find((c) => c.playing) || null; let step = this.lastStep, beat = this.lastBeat; if (lead) { step = 60 / (lead.song.bpm * this.speed(lead) * sr / lead.song.rate); beat = lead.beatAt(lead.shadow ?? lead.pos); } else beat += n / sr / step; this.lastStep = step; this.lastBeat = beat;
    const fx = this.fx, kinds = [0, 1].map((i) => { const p = `fx${i + 1}.`, len = [0.25, 0.5, 1, 2, 4][want[p + 'beats']]; return { to: want[p + 'to'], kind: want[p + 'kind'], on: want[p + 'on'], amount: want[p + 'amount'], step: len * step, beat: beat / len }; });
    for (const c of this.ch) {
      const x = c.L, y = c.R; x.fill(0, 0, n); y.fill(0, 0, n); let some = c.song && this.play(c, x, y, n); if (some) c.after = 0.1; else if (c.after > 0) { c.after -= n / sr; some = true; } const aimed = kinds.map((k, i) => k.to === c.n && (k.on || fx[i].tail > 0)); if (!some && !aimed[0] && !aimed[1]) { c.peak = 0; this.gains[c.n - 1] = this.fade(c); continue; }
      const p = c.id, g = this.fade(c) * (c.song ? c.song.gain * db(now[p + 'gain'] * 12) : 0), g0 = this.gains[c.n - 1]; this.gains[c.n - 1] = g;
      if (some) { this.active = true; c.tone.run(x, y, n, Tone.gain(now[p + 'low']), Tone.gain(now[p + 'mid']), Tone.gain(now[p + 'high'])); c.sweep.run(x, y, n, Math.abs(now[p + 'filter']) < 0.02 ? 0 : now[p + 'filter']); }
      let top = 0; const d = (g - g0) / n; for (let i = 0, q = g0; i < n; i++) { q += d; x[i] *= q; y[i] *= q; const v = Math.abs(x[i]); if (v > top) top = v; } c.peak = top;
      for (let i = 0; i < 2; i++) if (kinds[i].to === c.n && this.wet(i, x, y, n, kinds[i])) this.tail = 0.2; for (let i = 0; i < n; i++) { mixL[i] += x[i]; mixR[i] += y[i]; }
    }
    for (let i = 0; i < 2; i++) if (kinds[i].to === 0 && (this.active || fx[i].tail > 0) && this.wet(i, mixL, mixR, n, kinds[i])) this.tail = 0.2;
    if (!this.active && this.tail > 0) this.tail -= n / sr; const m = (now.master / 0.8) ** 2; for (let i = 0; i < n; i++) { mixL[i] *= m; mixR[i] *= m; } this.calm.run(mixL, mixR, n); this.limit.run(mixL, mixR, n); for (let i = 0; i < n; i++) { L[at + i] += mixL[i]; R[at + i] += mixR[i]; }
    if (this.active) this.tail = Math.max(this.tail, 0.05); this.frame += n; for (const c of this.ch) c.was = null; this.tellPage(n);
  }
  wet(i, x, y, n, k) { return this.fx[i].run(x, y, n, k.kind, k.on, k.amount, k.step, k.beat, this.light); }
  /** Channel fader and crossfader together. */
  fade(c) { const { now } = this, side = this.params[c.id + 'side'], x = side === 0 ? now.cross : 1 - now.cross, smooth = Math.cos(x * Math.PI / 2), hard = clamp((1 - x) / 0.06, 0, 1), k = now.curve; return (now[c.id + 'fader'] / 0.8) ** 2 * (side === 1 ? 1 : (smooth + (hard - smooth) * k) * (1 + 0.1 * (1 - k))); }

  /** One side, as it comes off the plate. @returns {boolean} false = nothing */
  play(c, L, R, n) {
    let i = 0, some = false; while (i < n) { const m = this.part(c, n - i); some = this.bit(c, L, R, i, m) || some; i += m; } return some;
  }
  /** How far can it go before a loop ends? */
  part(c, n) {
    const o = c.ring; if (o && c.pos >= o.b) { const d = o.a - o.b; c.pos += d; c.stretch.a += d; c.stretch.b += d; if (c.ghost && !c.ghost.song) c.ghost.pos += d; if (c.shadow !== null) c.shadow += d; if (c.was !== null) c.was += d; if (c.hand) { c.hand.from += d; c.hand.to += d; } } // the same music lies there: nothing to be heard
    const l = c.around = c.loop || o; if (!l || c.vel <= 0) return n; let end = l.b; if (c.loop && !c.touched) { end = l.b - SEAM * this.sr * c.vel; if (c.pos >= end && c.pos < l.b + c.vel * 2) c.jump(c.pos - (l.b - l.a)); else if (c.pos >= end) end = o ? o.b : Infinity; } // the change lies before the end, so the first beat of the loop has its full start
    return end === Infinity ? n : clamp(Math.ceil((end - c.pos) / c.vel), 1, n);
  }
  bit(c, L, R, i, n) {
    const { sr, params } = this, { song } = c, dt = n / sr, unit = song.rate / sr, goal = c.playing ? this.speed(c) : 0; let to = goal, v0 = c.vel;
    if (c.touched && c.hand) { const h = c.hand, age = this.time - h.at; if (h.angle === null) to = age > 0.02 ? 0 : v0 * 0.8; else { if (age > STILL) h.v *= Math.exp(-dt / 0.008); const at = h.to + h.v * sr * Math.min(age, 0.02); to = h.v + (at - c.pos) * PULL / sr; } to = clamp(to, -14 * unit, 14 * unit); c.vel += (to - c.vel) * (1 - Math.exp(-dt / HAND)); c.steady = false; }
    else if (c.spin > 0) { c.spin -= dt; c.vel *= Math.exp(-dt / 0.3); c.steady = false; if (c.spin <= 0 && c.playing && c.shadow !== null) { this.land(c); v0 = c.vel; } }
    else if (!c.playing) { const slow = 0.01 + 1.1 * params.brake; c.vel = v0 > 0 ? Math.max(0, v0 - unit * dt / slow) : Math.min(0, v0 + unit * dt / slow); }
    else if (!c.steady) { c.vel += (goal - c.vel) * (1 - Math.exp(-dt / 0.035)); if (Math.abs(c.vel - goal) < 0.01 * unit) c.steady = true; }
    else {
      const f = this.leader(c), follows = params[c.id + 'sync'] && f && !f.far && (this.studio && !f.ch || this.lead !== c.n); c.with = follows ? f : null; c.far = !!(params[c.id + 'sync'] && f?.far); to = goal * (1 + 0.06 * c.nudge);
      if (follows && !c.nudge) { const e = wrap(f.beat * f.fold - c.beatAt(c.shadow ?? c.pos)); if (Math.abs(e) > 0.07) { if (c.shadow === null && !c.loop) c.jump(c.pos + e * c.beat); } else to *= 1 + clamp(e * 0.25, -0.012, 0.012); }
      c.vel += (to - c.vel) * (1 - Math.exp(-dt / 0.02)); if (Math.abs(to - c.vel) < 1e-7) c.vel = to;
    }
    if (c.shadow !== null) { c.shadow += goal * n; const l = c.around; if (l && c.shadow >= l.b) c.shadow -= l.b - l.a; }
    const moving = Math.abs(c.vel) / unit, loud = c.playing || c.touched || moving > 0.001 ? clamp(moving / 0.06, 0, 1) : 0, g0 = c.open, g1 = c.open = g0 + clamp(loud - g0, -n / (0.003 * sr), n / (0.003 * sr)); // a plate that stands makes no sound
    if (g0 <= 0 && g1 <= 0 && !c.ghost) { c.pos += (v0 + c.vel) / 2 * n; c.way = 0; return c.playing; }
    // which way of reading: pieces (the notes stay) or the needle
    const pitch = unit * 2 ** (params[c.id + 'key'] / 12), keep = c.steady && c.playing && (params[c.id + 'keep'] ? Math.abs(c.vel - pitch) > 1e-5 : params[c.id + 'key'] !== 0), dw = n / (SEAM * sr), w0 = c.fresh ? (keep ? 1 : 0) : c.way; if (keep && (c.fresh || c.way === 0)) c.stretch.begin(c.pos); c.fresh = false; const w1 = c.way = clamp(keep ? 1 : 0, w0 - dw, w0 + dw);
    let u0 = 1, u1 = 1; if (c.ghost) { const h = c.ghost; u0 = 1 - h.g; const g = Math.max(0, h.g - dw); u1 = 1 - g; const s = (q) => Math.sin(q * Math.PI / 2); needle(h.song || song, h.pos, h.vel, h.vel, L, R, i, n, g0 * s(h.g), g1 * s(g), this.light); h.pos += h.vel * n; h.g = g; u0 = s(u0); u1 = s(u1); if (g <= 0) c.ghost = null; }
    const from = c.pos; if (w0 < 1 || w1 < 1) needle(song, from, v0, c.vel, L, R, i, n, g0 * u0 * (1 - w0), g1 * u1 * (1 - w1), this.light); if (w0 > 0 || w1 > 0) c.stretch.run(song, from, c.vel, params[c.id + 'keep'] ? pitch : c.vel * 2 ** (params[c.id + 'key'] / 12), L, R, i, n, g0 * u0 * w0, g1 * u1 * w1, this.light);
    c.pos += v0 * n + (c.vel - v0) * (n + 1) / 2; if (c.ring && c.pos < c.ring.a - c.lead / 2) { const d = c.ring.b - c.ring.a; c.pos += d; if (c.hand) { c.hand.from += d; c.hand.to += d; } if (c.ghost && !c.ghost.song) c.ghost.pos += d; } else if (c.pos < -song.rate * 8) { c.pos = -song.rate * 8; if (c.touched) { c.hand.from = c.pos; c.hand.to = c.pos; c.hand.angle = null; } } if (c.pos > song.frames && c.vel > 0 && !c.around) { c.pos = song.frames; if (!c.touched && c.shadow === null) { this.stop(c); c.vel = 0; this.change = true; } } return true;
  }

  // ---- back to the page ----
  tellPage(n) { this.said += n; if (this.change || (this.said >= this.sr / 60 && this.active)) this.report(); }
  /** Everything about one side that friends need to stand at the same place, too. */
  state(c) { const s = c.song; return { n: c.n, on: !!s, key: s?.key || '', second: s ? c.second(c.pos) : 0, speed: s ? c.vel * this.sr / s.rate : 0, playing: c.playing, touched: c.touched, bpm: s ? s.bpm * (s ? this.speed(c) : 0) * this.sr / s.rate : 0, beat: s ? c.beatAt(c.pos) : 0, loop: c.loop && s ? [c.second(c.loop.a), c.second(c.loop.b)] : null, long: c.long, cue: s ? c.second(c.cue) : 0, cues: Array.from({ length: 8 }, (_, i) => c.cues[i] ?? null), peak: c.peak, far: c.far, with: c.with ? (c.with.ch ? c.with.ch.n : 'studio') : null, tempo: this.params[c.id + 'tempo'] }; }
  report() { this.said = 0; this.change = false; this.port?.postMessage({ time: this.time, lead: this.lead, least: this.limit.least, fx: [this.params['fx1.on'], this.params['fx2.on']], ch: this.ch.map((c) => this.state(c)) }); }
}
