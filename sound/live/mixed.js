// A machine together with its channel of the live desk, as one instrument: for gear in a song and in its export, where
// the live desk itself is not there. Same outside as every machine in kinds.js. What it leaves out: the warm wires, tape,
// glue and limiter over everything, because the song has its own; and the pedal board.
import { deskOf, makeGear } from '../kinds.js';
import { ECHO_TIMES } from './controls.js';
import { lookOf, looksOf } from './looks.js';
import { Echo, Space, db } from './parts.js';
import { HALL, ROOM, SEND } from './desk.js';
import { Strip, stages } from './strip.js';

const BLOCK = 128, shared = new Map(); // the drive, one for all machines of the same rate
export class MixedGear {
  /**
   * @param {{look?: string, mix?: object, level?: number, even?: number, rooms?: boolean, bpm?: number, tell?: Function}} [o]
   *  look: which starting mix. mix: knobs of controls.js that differ from it, as mixer.all(spot) gives them.
   *  level: dB at the end; 0 = about -19 LUFS. even: dB the live auto level had found for it (watchLevels), so the song is as loud.
   *  rooms: false = without room, space and echo.
   */
  constructor(kind, id, sampleRate, { look, mix = {}, level = 0, even = 0, rooms = true, bpm = 92, tell } = {}) {
    if (!shared.get(sampleRate)) shared.set(sampleRate, stages(sampleRate));
    this.id = id; this.kind = kind; this.sr = sampleRate; this.gear = makeGear(kind, id, sampleRate, tell); if (!this.gear) throw new Error('No such gear: ' + kind); this.with = { mix, even, tell }; this.next = null; this.held = [];
    const l = lookOf(kind, look), s = this.strip = new Strip(sampleRate, BLOCK, shared.get(sampleRate) || null), all = { volume: 0.75, pan: 0, low: 0, mid: 0, high: 0, drive: 0, squeeze: 0, width: 0.1, room: 0, space: 0, echo: 0, ...l.mix, ...mix };
    for (const k in all) if (k !== 'solo') s.set(k, all[k]); s.look(looksOf(kind).trim + even, l.eq); this.out = db(level);
    const buf = () => new Float64Array(BLOCK); this.wL = new Float32Array(BLOCK); this.wR = new Float32Array(BLOCK); this.sL = buf(); this.sR = buf();
    this.rooms = rooms ? [new Space(sampleRate, ROOM), new Space(sampleRate, HALL), new Echo(sampleRate)] : []; this.again = 0.3; this.bpm = bpm; this.tempo(bpm);
  }
  get params() { return this.gear.params; }
  get knobs() { return this.gear.knobs; }
  /** beats = length of the echo, again = how much comes back. */
  tempo(bpm, beats = ECHO_TIMES[3], again = this.again) { this.bpm = bpm; if (this.gear.fit) this.gear.tempo(bpm); if (this.rooms[2]) this.rooms[2].set(60 / bpm * beats, again); }
  /** Turn a knob of the channel (controls.js). */
  setMix(id, v) { this.strip.set(id, v); }
  load(track, snap) { const p = track && track.params; if (p && 'kit' in p) { this.kit({ ...this.params, ...p }); if (this.next) return; } this.gear.load(track, snap); }
  setParam(id, v) { if (id === 'kit') this.kit({ ...(this.next || this.params), kit: v }); else if (this.next) this.next[id] = v; else this.gear.setParam(id, v); }
  /** Another kit in a drum machine (kits.js), with its own desk: at once in silence, else after a fade of 5 ms. */
  kit(params) { if (deskOf(this.kind, params) === this.gear.desk) return; this.next = params; if (this.activeCount() > 0) this.strip.fadeTo = 0; else this.settle(); }
  settle() {
    const p = this.next, desk = deskOf(this.kind, p), l = looksOf(desk), s = this.strip; this.next = null; this.gear = makeGear(desk, this.id, this.sr, this.with.tell); if (this.gear.fit) { this.gear.fit(this.kind); this.gear.tempo(this.bpm); }
    this.gear.load({ params: p }, true); this.gear.params.kit = p.kit || 0; const all = { drive: 0, squeeze: 0, width: 0.1, room: 0, space: 0, echo: 0, ...l.looks[0].mix, ...this.with.mix }; for (const k in all) if (k !== 'solo') s.set(k, all[k]);
    s.look(l.trim + this.with.even, l.looks[0].eq); s.fade = s.fadeTo = 1; for (const e of this.held) this.gear.noteOn(...e); this.held.length = 0;
  }
  noteOn(pitch, vel, pan, rel, slide, semis) { if (this.next) this.held.push([pitch, vel, pan, rel, slide, semis]); else this.gear.noteOn(pitch, vel, pan, rel, slide, semis); }
  noteOff(pitch) { this.gear.noteOff(pitch); }
  allOff() { this.gear.allOff(); this.strip.clear(); for (const r of this.rooms) r.clear(); }
  /** Notes that sound; at least 1 while the rooms still ring. */
  activeCount() { const n = this.gear.activeCount(); if (n || this.strip.awake) return Math.max(1, n); for (const r of this.rooms) if (r.awake) return 1; return 0; }
  render(outL, outR, n, at) {
    const { strip: s, wL, wR, sL, sR, out } = this;
    for (let done = 0; done < n; done += BLOCK) {
      const m = Math.min(BLOCK, n - done), o = at + done; if (this.next && (s.fade <= 0.0001 || !s.awake)) this.settle(); const on = this.gear.activeCount() > 0; s.L.fill(0); s.R.fill(0); if (on) this.gear.render(s.L, s.R, m, 0);
      const heard = s.run(m, on, false, false, 0, true); wL.fill(0); wR.fill(0);
      if (heard) for (let i = 0; i < m; i++) { wL[i] = s.outL[i]; wR[i] = s.outR[i]; }
      for (let q = 0; q < this.rooms.length; q++) { const g = s.now[8 + q] * SEND[q], fed = heard && g > 1e-4; for (let i = 0; i < m; i++) { sL[i] = fed ? s.outL[i] * g : 0; sR[i] = fed ? s.outR[i] * g : 0; } this.rooms[q].run(sL, sR, wL, wR, m, fed); }
      for (let i = 0; i < m; i++) { outL[o + i] += wL[i] * out; outR[o + i] += wR[i] * out; }
    }
    return this.activeCount();
  }
}
