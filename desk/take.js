// From the studio into the song, as sound: whole bars of what is heard, cut into clips that play on without a seam. For
// everything that cannot be written as notes: the giant cable synth, the effects board, five machines at once.
// A song holds clips of at most 10 seconds, so a long take becomes several, side by side on one track.
import { BAR } from '../gear/steps.js';
import { barTime } from '../sound/live/bars.js';
import { together } from './capsule.js';
import { songEnd, freeLane } from './record.js';

const SECONDS = 9.9, SEAM = 0.0005, NAME = 'Recorded sound', FIRST_PAD = 36; // a kit pad fades in and out this long (tuning.json, edgeMs): clips lie on top of each other for just as long
const LINES = { level: 1, pan: 0, tune: 0, decay: 1, drive: 0, group: 0, cuts: 0, selfCut: 0, velPitch: 0, velDecay: 0, velTone: 0, tone: 0.5 }, KIT = { 'kit.volume': 1, 'kit.tune': 0, 'kit.decay': 1, 'kit.drive': 0 };

/** Any sound node, written down from one time to another. sources: [[node, output number], ...], heard together. */
export class NodeTape {
  static ready = new WeakMap();
  static prepare(context) { let p = NodeTape.ready.get(context); if (!p) { p = context.audioWorklet.addModule(new URL('./tapeThread.js', import.meta.url)); NodeTape.ready.set(context, p); p.catch(() => NodeTape.ready.delete(context)); } return p; }
  constructor(context, sources, from, to = Infinity) {
    this.rate = context.sampleRate; this.sources = sources; this.lists = []; this.frames = 0; this.done = new Promise((ok) => { this.ok = ok; });
    const n = this.node = new AudioWorkletNode(context, 'studio-tape', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit', processorOptions: { from: Math.round(from * this.rate), to: Number.isFinite(to) ? Math.round(to * this.rate) : 1e15 } });
    n.port.onmessage = ({ data: m }) => { if (m.n) { this.lists.push([m.data.slice(0, m.n), m.data.slice(m.data.length / 2, m.data.length / 2 + m.n)]); this.frames += m.n; } if (m.last) this.finish(); }; for (const [node, output] of sources) node.connect(n, output || 0, 0);
  }
  stop(time) { this.node.port.postMessage({ to: Math.round(time * this.rate) }); return this.done; }
  finish() { for (const [node, output] of this.sources) try { node.disconnect(this.node, output || 0, 0); } catch { /* gone */ } this.node.port.close(); const join = (k) => { const x = new Float32Array(this.frames); let at = 0; for (const l of this.lists) { x.set(l[k], at); at += l[k].length; } return x; }; this.ok({ left: join(0), right: join(1), rate: this.rate }); this.lists = []; }
}
/** Seconds of a bar -> how many bars go into one clip. */
export const barsInClip = (second) => Math.max(1, Math.floor(SECONDS / second));
/** How many whole bars this song still has room for, and why no more. */
export function room(game, second, rate) {
  const song = game.song(), lim = game.defs().limits, each = barsInClip(second), list = Object.values(song.sounds || {}), bytes = Math.ceil(each * second * Math.min(rate, 48000) + 64) * 4, count = lim.maxSounds - list.length, size = Math.floor((lim.maxSoundsTotalBytes - list.reduce((a, s) => a + s.bytes, 0)) / bytes);
  const kits = song.trackOrder.map((t) => song.tracks[t]).filter((t) => t.kind === 'drums' && t.name === NAME), pads = game.defs().drums.pads.length, free = kits.reduce((a, t) => a + pads - Object.keys(t.padSounds || {}).length, 0) + (lim.maxTracks - song.trackOrder.length) * pads;
  return { bars: Math.max(0, Math.min(count, size, free, Math.floor(1024 / BAR / each))) * each, why: count <= Math.min(size, free) || size <= free ? 'The song is full: it holds about three minutes of recorded sound.' : 'The song is full: it holds 16 instruments.' };
}

export class SoundTake {
  /**
   * @param {object} o
   * @param {() => object|null} o.desk     what the desk hands over in onReady, or null
   * @param {object} o.clock               the studio's DeskClock
   * @param {() => BaseAudioContext} o.context
   * @param {() => void} [o.onChange]
   */
  constructor(o) { Object.assign(this, { onChange: null }, o); this.phase = 'idle'; /** 'idle', 'count' (waiting for the bar), 'rec', 'end' (to the end of this bar), 'busy' */ this.take = null; this.bar = 0; this.count = 0; this.timer = null; }
  get game() { return this.desk()?.game || null; }
  set(phase) { this.phase = phase; this.onChange?.(); }
  /**
   * @param {{sources: () => Array, bars?: number, name?: string, countIn?: boolean}} o  sources: the sound nodes, see NodeTape; gain: this many dB louder; bars: 0 = until stop()
   * @returns {Promise<{ok: boolean, why?: string}>}
   */
  async start({ sources, bars = 0, name = 'Take', countIn = true, gain = 0 }) {
    const g = this.game, c = this.context(); if (this.phase !== 'idle') return { ok: false, why: 'It is recording already.' }; if (!g || !c) return { ok: false, why: 'The desk is still loading. Try again in a moment.' }; if (g.engine().status !== 'running') return { ok: false, need: 'song', why: 'No song is open yet.' };
    const second = BAR * 15 / g.song().bpm, space = room(g, second, c.sampleRate); if (!space.bars || (bars && bars > space.bars)) return { ok: false, why: space.bars ? `There is room for ${space.bars} more bars only.` : space.why };
    const t = this.take = { name, louder: 10 ** (gain / 20), want: bars || space.bars, own: !!bars, why: space.why, second, bpm: g.song().bpm, step: null, from: null, ours: false }; this.bar = this.count = 0; this.set('count');
    try { await NodeTape.prepare(c); } catch { this.take = null; this.set('idle'); return { ok: false, why: 'A file for recording did not load. Try again.' }; } if (this.take !== t) return { ok: false, why: 'Stopped.' };
    t.sources = sources(); const ses = g.sessionStore.session;
    if (!ses.playing && !this.clock.running) { t.ours = true; const at = Object.keys(g.song().placements).length ? Math.floor((ses.fromStep || 0) / BAR) * BAR : 0; t.first = at; if (countIn) this.desk().engine.countIn(4); g.sessionStore.request({ op: 'play', mode: 'song', fromStep: at }); }
    clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 25); this.tick(); return { ok: true };
  }
  tick() {
    const t = this.take, c = this.context(); if (!t || this.phase === 'busy') return; const now = c.currentTime, s = this.clock.song, ses = this.game?.sessionStore.session; if (!ses) { this.cancel(); return; }
    if (t.from === null) { // where does the first bar begin?
      if (ses.playing) { if (!s || s.waiting) return; const p = this.clock.at_(now), base = s.phase || 0, next = t.first ?? (Math.floor((p - base + 0.6 * s.rate / 10) / BAR) + 1) * BAR + base; t.from = now + (next - p) / s.rate; if (t.from < now + 0.02) { t.first = undefined; t.from = null; return; } t.step = ses.mode === 'song' ? next : null; if (s.b > s.a && t.step >= s.b) t.step = null; }
      else if (t.ours) { this.cancel(); return; } else { t.from = barTime(this.clock, 0); if (t.from !== null && t.from < now + 0.03) t.from += t.second; if (t.from === null) t.from = now + 0.1; }
      t.to = t.from + t.want * t.second; t.tape = new NodeTape(c, t.sources, t.from, t.to + SEAM * 2); t.tape.done.then((x) => this.finish(t, x));
    }
    const was = [this.phase, this.bar, this.count].join(), at = now - t.from; if (at >= 0 && this.phase === 'count') this.phase = 'rec'; this.bar = at < 0 ? 0 : Math.min(t.want, Math.floor(at / t.second) + 1); this.count = at < 0 ? Math.min(4, Math.ceil(-at / t.second * 4)) : 0; t.at = at;
    if (this.game.song().bpm !== t.bpm && !t.turned) { t.turned = true; const whole = Math.floor(at / t.second); if (whole < 1) { t.none = 'The tempo was turned while it recorded. Nothing was changed.'; this.end(0.001); } else { t.said = 'It ends where the tempo was turned.'; this.end(whole * t.second); } }
    if (was !== [this.phase, this.bar, this.count].join()) this.onChange?.();
  }
  end(seconds) { const t = this.take; t.to = t.from + seconds; t.tape.stop(t.to + SEAM * 2); }
  /** Goes on to the end of this bar, so the clip is as long as whole bars. */
  stop() { const t = this.take; if (!t || this.phase === 'end' || this.phase === 'busy') return; if (t.from === null || t.at < 0.02) { this.cancel(); return; } this.tick(); if (!t.turned) this.end(Math.max(1, Math.ceil((t.at - 0.12) / t.second)) * t.second); this.set('end'); }
  cancel() { const t = this.take; if (!t) return; clearInterval(this.timer); t.off = true; this.take = null; t.tape?.stop(0); if (t.ours) this.game?.sessionStore.request({ op: 'stop' }); this.set('idle'); }
  async finish(t, x) {
    if (t.off || this.take !== t) return; clearInterval(this.timer); this.set('busy'); if (t.ours) this.game.sessionStore.request({ op: 'stop' });
    let r; try { r = t.none ? { ok: false, why: t.none } : await this.write(t, x); } catch (e) { console.error(e); r = { ok: false, why: 'That did not work. Nothing was changed.' }; }
    this.last = r; this.take = null; this.set('idle'); this.onDone?.(r);
  }
  async write(t, { left, right, rate }) {
    const g = this.game, bars = Math.max(1, Math.round((t.to - t.from) / t.second)), each = barsInClip(t.second), lap = Math.round(SEAM * rate), gesture = 'sound-' + Math.random().toString(36).slice(2), ids = []; let peak = 0; for (let i = 0; i < left.length; i++) { const a = Math.abs(left[i]), b = Math.abs(right[i]); if (a > peak) peak = a; if (b > peak) peak = b; }
    if (peak < 0.0005) return { ok: false, why: 'It was silent, so nothing was changed.' }; const gain = Math.min(t.louder || 1, 0.99 / peak), start = Math.round(t.from * rate), at = (k) => Math.round((t.from + k * each * t.second) * rate) - start, clips = Math.ceil(bars / each), had = new Set(Object.keys(g.song().sounds || {}));
    const { store } = g, was = store.request, own = Object.hasOwn(store, 'request'), tag = `${t.name} `, mine = (e, o) => was.call(store, e, e?.op === 'soundAdd' && e.sound?.name?.startsWith(tag) ? { ...o, gesture } : o); let why = '';
    store.request = mine; try {
      for (let k = 0; k < clips; k++) { const a = at(k), b = Math.min(left.length, Math.round((t.from + Math.min(bars, (k + 1) * each) * t.second) * rate) - start + lap), cut = (x) => Float32Array.from(x.subarray(a, b), (v) => v * gain), r = await g.sounds.load([cut(left), cut(right)], rate, `${tag}${k + 1}`); if (r.refusal || !r.id) { why = r.refusal || 'The song is full.'; break; } ids.push(r.id); }
    } finally { if (store.request === mine) { if (own) store.request = was; else delete store.request; } }
    const back = (why) => { for (const id of new Set(ids)) if (!had.has(id)) g.store.request({ op: 'soundRemove', id }, { gesture }); return { ok: false, why }; }; if (why) return back(why);
    return together(g, gesture, () => {
      const ask = (e) => !!g.store.request(e), song = () => g.song(), pads = g.defs().drums.pads, steps = bars * BAR, pid = store.newId(), notes = [], begin = t.step ?? songEnd(song());
      if (!ask({ op: 'patternAdd', pattern: { id: pid, name: t.name, lengthSteps: steps, fixedSteps: steps } })) return back('The song is full: it holds 256 clips.');
      for (let k = 0; k < clips; k++) {
        const free = (id) => pads.findIndex((p) => !song().tracks[id].padSounds?.[p.id]), same = song().trackOrder.filter((id) => song().tracks[id].kind === 'drums' && song().tracks[id].name === NAME).map((id) => [id, pads.findIndex((p) => song().tracks[id].padSounds?.[p.id]?.id === ids[k])]).find((q) => q[1] >= 0);
        let id = same?.[0] || song().trackOrder.find((q) => song().tracks[q].kind === 'drums' && song().tracks[q].name === NAME && free(q) >= 0), pad = same?.[1];
        if (!id) { const old = new Set(song().trackOrder); g.act('trackAdd', { kind: 'drums' }); id = song().trackOrder.find((q) => !old.has(q)); if (!id) { g.store.request({ op: 'patternRemove', patternId: pid }); return back('The song is full: it holds 16 instruments.'); } for (const [key, value] of [['name', NAME], ['volume', Math.SQRT2], ['swing', 0]]) ask({ op: 'trackSet', trackId: id, key, value }); for (const p in KIT) ask({ op: 'paramSet', trackId: id, param: p, value: KIT[p] }); }
        if (pad === undefined) { pad = free(id); const p = pads[pad].id; g.sounds.pad(id, p, ids[k]); for (const q in LINES) ask({ op: 'paramSet', trackId: id, param: `${p}.${q}`, value: LINES[q] }); }
        notes.push({ op: 'noteAdd', patternId: pid, trackId: id, note: { id: store.newId(), start: k * each * BAR * 24, length: 24, pitch: FIRST_PAD + pad, vel: 1 } });
      }
      const ok = ask({ op: 'batch', edits: [...notes, { op: 'placeAdd', placement: { id: store.newId(), patternId: pid, lane: freeLane(song(), begin, steps), startStep: begin, lengthSteps: steps } }] }); if (!ok) return { ok: false, why: 'The song changed at the same moment. Press UNDO at the desk and try again.' };
      return { ok: true, bars, clips, patternId: pid, start: begin, softer: gain < (t.louder || 1), full: !t.own && bars >= t.want, said: t.said || '', gain, limit: t.why };
    });
  }
  static say(r) { return r.ok ? `${r.bars} ${r.bars === 1 ? 'bar' : 'bars'} of sound.${r.full ? ' ' + r.limit : ''}${r.said ? ' ' + r.said : ''}` : r.why; }
}
