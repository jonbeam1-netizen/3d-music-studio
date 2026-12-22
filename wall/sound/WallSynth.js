// The giant cable synth for the sound thread, in the shape of all other gear: constructor(id, sampleRate),
// render(outL, outR, n, at) adds its sound, setParam, load, allOff, noteOn, noteOff, activeCount.
// The work is done in wall.wasm (wall.cpp). Its module must be there first: giveEngines({ wall: bytes }).
//
// setParam takes plain numbers only, so it can travel the same way as any knob:
//   'filter1.cut'      a knob (the names are in ../modules.js)
//   '>filter1.in'      the cable into this socket: the number of the socket it comes from (OUT[id].n), -1 = pulled out
//   'studio.bpm', 'studio.run' (0 or 1), 'studio.at' (where the studio's beat is at this moment, in sixteenths)
//   'own.at'           where the wall's own beat is right now, when it does not follow a running studio
// Notes: 0 to 127 is the left keyboard, 128 and up the right one.
import { startEngine } from '../../sound/engines/engine.js';
import { BY, IN, KNOB, KNOBS, MODULES, SCALES, fitKnob } from '../modules.js';

const KEY = new Set(['key.root', 'key.scale', 'key.on']);
export class WallSynth {
  constructor(id, sampleRate) {
    this.id = id; this.sr = sampleRate; this.params = {}; for (const k of KNOBS) this.params[k.id] = k.default;
    const e = startEngine('wall', sampleRate), x = this.x = e.x;
    for (const m of MODULES) x.add(m.T.code, m.T.ins.length, m.T.outs.length, m.T.knobs.length);
    this.studio = { bpm: 100, run: 0, at: -1 }; this.problems = 0; this.views();
    for (const k of KNOBS) this.give(k, k.default, 1); this.key();
  }
  /** The engine's memory may move when it grows; these windows into it are then made anew. */
  views() {
    const x = this.x, m = x.memory.buffer; if (this.mem === m) return; this.mem = m; const F = (p, n) => new Float32Array(m, p, n); this.L = F(x.left(), 128); this.R = F(x.right(), 128);
    /** The six gear spots go in here (see hear), and after render() there are four more sounds: pedals left and right, scope x and y. */
    this.gear = Array.from({ length: 6 }, (_, i) => F(x.gear(i), 128)); this.more = Array.from({ length: 4 }, (_, i) => F(x.more(i), 128)); this.peaksAt = F(x.peaks(), MODULES.length * 8); this.infoAt = F(x.tell(), 16);
  }
  key() { const p = this.params; this.x.key(p['key.root'], SCALES[p['key.scale']].notes.reduce((a, n) => a | 1 << n, 0), p['key.on']); }
  give(k, v, now) { if (k.m) this.x.knob(k.m.i, k.i, v, now || k.steps ? 1 : 0); }
  setParam(id, value) {
    if (!Number.isFinite(value)) return; if (id[0] === '>') { const s = IN[id.slice(1)]; if (s) this.x.wire(s.m.i, s.i, Math.round(value)); return; }
    if (id === 'own.at') { this.x.place(value); return; } if (id.startsWith('studio.')) { const s = this.studio; s[id.slice(7)] = value; this.x.beat(s.bpm, s.run, id === 'studio.at' ? value : -1); return; }
    const k = KNOB[id]; if (!k) return; const v = fitKnob(k, value); if (v === this.params[id]) return; this.params[id] = v; if (KEY.has(id)) this.key(); else this.give(k, v, 0);
  }
  /** { params }: knobs and cables by the same names; cables that are not named are pulled out. */
  load(data, snap) { const p = data?.params || {}; for (const id in IN) if (p['>' + id] === undefined) this.setParam('>' + id, -1); for (const id in p) this.setParam(id, p[id]); if (snap) for (const k of KNOBS) this.give(k, this.params[k.id], 1); }
  noteOn(pitch, vel = 0.8) { if (Number.isFinite(pitch)) this.x.press(pitch >= 128 ? 1 : 0, Math.round(pitch) & 127, Math.max(0, Math.min(1, vel || 0))); }
  noteOff(pitch) { if (Number.isFinite(pitch)) this.x.lift(pitch >= 128 ? 1 : 0, Math.round(pitch) & 127); }
  allOff() { this.x.quiet(); }
  /** Opens the loudspeaker again after a stop, for patches that sound without a beat or a key. */
  wake() { this.x.wake(); }
  activeCount() { return this.x.sounding(); }
  /** What gear spot 0 to 5 plays, before render() of the same moment. At most 128 samples. */
  hear(spot, L, R, n, at = 0) { this.views(); const g = this.gear[spot]; for (let i = 0; i < n; i++) g[i] = (L[at + i] + R[at + i]) * 0.5; this.x.hear(spot, n); }
  render(outL, outR, n, at) {
    const x = this.x; let done = 0; while (done < n) { const m = Math.min(128, n - done), o = at + done; x.render(m); this.views(); const { L, R } = this; for (let i = 0; i < m; i++) { const a = L[i], b = R[i]; if (a > -4 && a < 4 && b > -4 && b < 4) { outL[o + i] += a; outR[o + i] += b; } else this.problems++; } done += m; }
    return x.sounding();
  }
  /** For lamps, cables and needles, about 30 times a second: 16 numbers of tell() in wall.cpp, then 8 per module. */
  look(into) { this.x.peaks(); this.x.tell(); this.views(); into.set(this.infoAt, 0); into.set(this.peaksAt, 16); return into; }
}
export const LOOK = 16 + MODULES.length * 8;
export const BYNUMBER = (n) => { const m = MODULES[n >> 3]; return m && m.T.outs[n & 7] ? `${m.id}.${m.T.outs[n & 7].id}` : null; };
export { BY };
