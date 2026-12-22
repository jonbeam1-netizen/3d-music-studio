// The page's side of the gear sounds. Nothing sounds until start() is called from a click or key.
// What a page can do with the live desk (mixer, taps, recording, pedal board): sound/live/README.md
import { ENGINE_FILES, fetchEngines } from './engines/engine.js';
import { Mixer } from './live/mixer.js';
import { deskOf } from './kits.js';
import { Take } from './live/recorder.js';
import { levelAt, levelsFor, outputAt, outputsFor } from './live/places.js';
import { CEILING, OTHER, share } from './live/floors.js';

const PATIENCE = 4000; // ms to wait for engine files after the first click
/** Fetched as soon as the page has loaded this file, so the first click finds them ready. A file that fails is just left out. */
const engines = { bytes: {}, all: null };
const fetchAll = () => (engines.all ||= Promise.all(ENGINE_FILES.map((n) => fetchEngines([n]).then((b) => Object.assign(engines.bytes, b), () => { /* told when its gear is used */ }))));

export class GearSound {
  /** @param {{muted?: boolean, volume?: number, spots?: number, context?: BaseAudioContext, output?: AudioNode}} [options]
   *  spots: how many get an output of their own (others still sound). context, output: play in a sound context that is
   *  there already, into this node instead of the loudspeaker; also possible later, with open(context, output). */
  constructor({ muted = false, volume = 0.8, spots = 6, context = null, output = null } = {}) {
    this.given = { context, output }; this.size = spots;
    this.muted = muted; this.volume = volume;
    /** @type {AudioContext|null} */ this.context = null;
    this.waiting = []; this.starting = null; this.fresh = [];
    /** The live desk: volume, tone, drive, rooms and so on of each spot. */
    this.mixer = new Mixer((m) => this.send(m), (v) => this.setVolume(v)); this.mixer.whole.volume = volume;
    this.takes = new Map(); this.count = 0; this.missing = new Map(); this.kinds = new Set(); this.on = new Map(); this.told = new Set(); this.watchers = new Set(); this.loads = new Set(); this.load = 0; this.asked = 'full'; this.relief = null; this.heavy = 0; this.eased = false; this.spare = null; this.pedals = null;
    this.where = 0; this.other = 'off'; this.doors = [];
    fetchAll();
  }

  /** Safe to call many times. */
  start() {
    if (!this.starting) this.starting = this.open(this.given.context, this.given.output).catch((e) => { this.starting = null; throw e; });
    if (this.context && this.context.state === 'suspended') this.context.resume();
    return this.starting;
  }

  /** @param {BaseAudioContext} [context] shared with others, or a silent one for tests @param {AudioNode} [output] where the sound goes, else the loudspeaker */
  async open(context, output) {
    const c = context || new AudioContext({ latencyHint: 'interactive' });
    this.context = c;
    const late = fetchAll(), wait = new Promise((ok) => setTimeout(ok, PATIENCE, 'late'));
    const [, came] = await Promise.all([c.audioWorklet.addModule(new URL('./worklet.js', import.meta.url)), Promise.race([late, wait])]);
    const node = new AudioWorkletNode(c, 'gear', { numberOfInputs: 0, numberOfOutputs: outputsFor(this.size), outputChannelCount: Array(outputsFor(this.size)).fill(2), processorOptions: { spots: this.size } });
    node.port.onmessage = (e) => this.take(e.data);
    node.port.postMessage({ type: 'engines', bytes: { ...engines.bytes } });
    if (came === 'late') late.then(() => node.port.postMessage({ type: 'engines', bytes: { ...engines.bytes } }));
    this.out = c.createGain();
    this.out.gain.value = this.muted ? 0 : this.volume;
    /** What this player hears, machines and the song of the desk together, before volume and mute: loudness meter and scopes listen at this place. */
    this.sum = c.createGain(); node.connect(this.sum, outputAt('heard', this.size)); this.sum.connect(this.out).connect(output || c.destination);
    this.node = node; this.doors = [0, 1].map(() => this.door(c)); this.tellFloor(true); this.mixer.resend();
    for (const m of this.waiting) node.port.postMessage(m);
    this.waiting.length = 0;
  }

  send(m, list) { if (this.node) this.node.port.postMessage(m, list || []); else if (m.type !== 'note') this.waiting.push(m); }
  /** What the sound thread has to say. */
  take(m) {
    if (m.type === 'levels') { this.spare = m.data; if (this.watchers.size) { for (const f of this.watchers) f(m.data); this.lend(); } }
    else if (m.type === 'tape') { const t = this.takes.get(m.id); if (t) { t.got(m); if (m.last) this.takes.delete(m.id); } }
    else if (m.type === 'load') this.weigh(m.value);
    else if (m.type === 'missing') { this.missing.set(m.kind, m.why); this.warn(m.kind); }
  }
  warn(kind) { if (!this.missing.has(kind) || this.told.has(kind) || !(this.kinds.has(kind) || kind === 'board')) return; this.told.add(kind); console.warn(`Sound of ${kind}: ${this.missing.get(kind)}. ${kind === 'board' ? 'The game goes on without it' : 'Our older sound plays instead'}.`); }

  /** True once notes can be heard. */
  get ready() { return !!this.node && this.context.state === 'running'; }

  /** The sound clock in seconds; 0 before start(). */
  get now() { return this.context ? this.context.currentTime : 0; }

  put(id, kind, params) { this.kinds.add(kind); this.warn(kind); this.on.set(id, kind); const desk = this.mixer.put(id, deskOf(kind, params)); this.send({ type: 'put', id, kind, params, ...desk, base: this.mixer.base(id, params?.volume ?? 0.8) }); }
  remove(id) { this.send({ type: 'remove', id }); }
  /** @param {number} [time] on the sound clock; left out = at once */
  param(id, param, value, time = 0) {
    if (param === 'kit') { const kind = this.on.get(id); if (kind) this.send({ type: 'param', id, param, value, ...this.mixer.put(id, deskOf(kind, { kit: value })) }); return; } // another kit brings its own desk
    this.send({ type: 'param', id, param, value, time }); if (time) return;
    // several knobs in one go = another sound was picked; the volume that comes with it is that sound's normal one
    let b = this.batch; if (!b) { b = this.batch = new Map(); queueMicrotask(() => { this.batch = null; for (const [who, q] of b) if (q.volume !== undefined && q.volume > 0) this.mixer.turned(who, q.volume, q.n > 2); }); }
    const q = b.get(id) || { n: 0 }; b.set(id, q); q.n++; if (param === 'volume') q.volume = value;
  }
  /** @param {number} [time] on the sound clock; left out = at once
   *  @param {number} [slide] above 0 = glide here from the note before, without a new envelope (acid box)
   *  @param {number} [semis] semitones higher or lower than the key, for this one note: a drum keeps its place and changes its tune */
  noteOn(id, pitch, vel = 0.8, time = 0, slide = 0, semis = 0) { this.send({ type: 'note', id, on: true, pitch, vel, time, slide, semis }); }
  noteOff(id, pitch, time = 0) { this.send({ type: 'note', id, on: false, pitch, vel: 0, time }); }
  /** Forget planned notes of one piece (its pattern was stopped or changed). */
  unqueue(id) { this.send({ type: 'unqueue', id }); }
  quiet() { this.send({ type: 'quiet' }); }

  setMuted(muted) { this.muted = muted; this.gain(); }
  setVolume(volume) { this.volume = Math.max(0, Math.min(1, volume)); this.mixer.whole.volume = this.volume; this.gain(); }
  gain() { if (this.out) this.out.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.context.currentTime, 0.015); }

  // ---- two floors (live/floors.js): only what this player hears changes; machines, clock, friends and recordings do not ----
  /** Where this player stands: 0 = studio, 1 = basement, in between on the stairs. Call it as often as you like. */
  floor(how) { const h = how >= 1 ? 1 : how > 0 ? how : 0; if (h === this.where || (h > 0 && h < 1 && Math.abs(h - this.where) < 0.01)) return; this.where = h; this.tellFloor(); }
  /** What he hears of the floor he is not on: 'off', 'quiet' (through the ceiling) or 'full'. */
  otherFloor(how) { if (!OTHER[how] || how === this.other) return; this.other = how; this.tellFloor(); }
  tellFloor(now = false) {
    if (!this.node) return; this.send({ type: 'floor', how: this.where, other: this.other, now }); const t = this.context.currentTime;
    this.doors.forEach((d, f) => share(f ? this.where : 1 - this.where, OTHER[this.other]).forEach((v, i) => { const g = d.ways[i].gain; if (now) g.value = v; else g.setTargetAtTime(v, t, 0.2); }));
  }
  /** The way in for sounds a page makes by itself (the song of the desk, pool balls): connect them here and they follow the floors, the volume, mute and the level meter.
   *  They are not in any recording. floor: 'studio' or 'basement'. There once start() is done. @returns {GainNode|null} */
  from(floor) { return this.doors[floor === 'basement' ? 1 : 0]?.into || null; }
  door(c) { const into = c.createGain(), plain = c.createGain(), dull = c.createGain(); into.connect(plain).connect(this.sum); let x = into; for (const [hz, q] of CEILING) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = hz; b.Q.value = 20 * Math.log10(q); x = x.connect(b); } x.connect(dull).connect(this.sum); return { into, ways: [plain, dull] }; }

  // ---- the live desk ----
  /** The studio's tempo, for the echo and the pedals. `start` = when the beat began on the sound clock, if known. */
  setTempo(bpm, start) { this.send({ type: 'tempo', bpm, start }); }
  /** 'full' or 'light': the same sound with fewer finishing stages, for weak computers. */
  setQuality(q) { this.asked = q === 'light' || q === 0 ? 'light' : 'full'; this.send({ type: 'quality', light: this.light }); }
  /** Is LIGHT on now, asked for or by itself? */
  get light() { return this.asked === 'light' || this.eased; }

  /** Once a second: fn(load), how much of its time the sound thread uses, 0..1; near 1 it stutters. Also in `load`. @returns {() => void} the way to stop */
  watchLoad(fn) { if (!this.loads.size) this.send({ type: 'load', on: true }); this.loads.add(fn); return () => { if (this.loads.delete(fn) && !this.loads.size) this.send({ type: 'load', on: false }); }; }
  /** LIGHT by itself: when the thread uses more than `most` of its time for four seconds in a row, LIGHT goes on and stays, and say(text) is told once.
   *  Nothing of this happens before somebody calls it. null = off again, and back to what setQuality asked for. */
  autoLight(say, most = 0.65) {
    this.relief?.(); this.relief = null; this.heavy = 0; if (this.eased) { this.eased = false; this.send({ type: 'quality', light: this.light }); } if (!say) return;
    this.relief = this.watchLoad((v) => { this.heavy = v > most ? this.heavy + 1 : 0; if (this.heavy < 4 || this.light) return; this.eased = true; this.send({ type: 'quality', light: true }); say('The sound was a lot of work for this computer, so it runs in LIGHT now'); });
  }
  weigh(v) { this.load = v; for (const f of this.loads) f(v); }

  /** The output of the sound node that carries this alone: 'mix' = 0, a spot = 1 and up, then 'wall', 'scope' (X and Y of the giant synth), 'floor', 'bowls', 'dice', 'board' (live/places.js). For node.connect(x, output) and for the scopes. -1 = none. */
  outputOf(what) { if (what === 'mix' || what === 'all') return 0; const o = outputAt(what, this.size); if (o >= 0) return o; const i = this.mixer.ids.indexOf(what); return i >= 0 && i < this.size ? i + 1 : -1; }
  /** Look at the sound of the machines ('mix'), one spot, or machines and song together ('all'): read(left, right) fills your two lists (Float32Array, up to `size`) with the newest samples. Costs nothing before it is asked for or after close(). */
  tap(what = 'mix', size = 2048) {
    const from = what === 'all' ? this.sum : this.node, output = this.outputOf(what); if (!from || output < 0) return null;
    const c = this.context, split = c.createChannelSplitter(2), ears = [0, 1].map((k) => { const a = c.createAnalyser(); a.fftSize = size; a.smoothingTimeConstant = 0; split.connect(a, k); return a; });
    from.connect(split, output); let open = true;
    return { what, size, sampleRate: c.sampleRate, read(left, right) { ears[0].getFloatTimeDomainData(left); ears[1].getFloatTimeDomainData(right); }, close: () => { if (!open) return; open = false; from.disconnect(split, output, 0); split.disconnect(); } };
  }
  /** Level lights, about 30 times a second: fn(list) for as many listeners as you like; the list is used again, so copy what you keep.
   *  @returns {() => void} the way to stop this one. null = stop all. What is in the list: live/player.js, tell(); where a channel is: levelAt(id). */
  watchLevels(fn) {
    if (!fn) this.watchers.clear(); else { const first = !this.watchers.size; this.watchers.add(fn); if (first) { this.send({ type: 'watch', on: true }); this.spare ||= new Float32Array(levelsFor(this.size)); this.lend(); } return () => { if (this.watchers.delete(fn) && !this.watchers.size) this.send({ type: 'watch', on: false }); }; }
    this.send({ type: 'watch', on: false }); return () => {};
  }
  /** Place of a channel's peak (0..1) in that list, its auto level in dB right behind it; -1 = not in there. 'spot1' ..., 'wall' = giant synth, 'board' = effects board, 'floor', 'bowls', 'dice'. */
  levelAt(id) { const l = levelAt(id, this.size); if (l >= 0) return l; const i = this.mixer.ids.indexOf(id); return i >= 0 && i < this.size ? 4 + 2 * i : -1; }
  lend() { if (!this.spare || !this.node) return; const data = this.spare; this.spare = null; this.send({ type: 'levels', data }, [data.buffer]); }

  /**
   * Record into memory. what: 'mix' or a spot. raw: true = before the finish (the mix) or straight out of the gear (a spot).
   * from, to: times on the sound clock, exact to the sample (live/bars.js gives those of a bar). Without `to` it runs until stop(time).
   * @returns {Take} .stop(time), .seconds, and .done, a promise of { left, right, sampleRate, start, wav(bits) }
   */
  record({ what = 'mix', raw = false, from = 0, to = Infinity } = {}) {
    if (!this.node) throw new Error('The sound is not awake yet'); const rate = this.context.sampleRate, id = ++this.count, t = new Take(id, rate, (m, list) => this.send(m, list));
    this.takes.set(id, t); this.send({ type: 'record', id, what: what === 'all' ? 'mix' : what, raw, from: Math.round(from * rate), to: Math.round(to * rate) }); t.begin(); return t;
  }

  /** Plug in the pedal board. Spots reach it with their PEDALS knob; its own knobs go through setBoard. @param {object} [values] its knobs at the start */
  async plugBoard(values, url = new URL('./live/boardPlug.js', import.meta.url)) { await this.start(); await this.context.audioWorklet.addModule(url); this.send({ type: 'plug', values }); this.pedals = { ...values }; }
  setBoard(values, snap) { this.pedals = { ...this.pedals, ...values }; this.send({ type: 'board', values, snap }); }
}
