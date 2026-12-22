// The outside every new piece of gear has in common: settings (numbers, switches, drawn lists), the values the hands
// send, and even blocks of 32 samples whatever the sound thread asks for. A real one fills in:
//   settle()        every 32 samples: turn this.now (gliding settings) and this.live into what run() needs
//   run(L, R, n)    ADD n samples (at most 32, never past the next settle) into the two lists
//   busy()          still sounding?
//   hands(id, v)    a live value came (already kept in this.live)
//   silence()       forget everything that sounds
import { NEW_GEAR } from '../gear/newGear.js';
import { fall } from './parts.js';

export const STEP = 32;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
/** A list as it should be: the right length, every number in range; null when it is no list at all. */
export function tidy(k, v) {
  if (!v || typeof v !== 'object' || !(v.length > 0)) return null;
  const n = k.id === 'own' ? Math.min(k.count, v.length) : k.count, out = new Array(n);
  for (let i = 0; i < n; i++) { const x = +v[Math.min(v.length - 1, Math.floor(i * (n === k.count && v.length !== n ? v.length / n : 1)))]; out[i] = Number.isFinite(x) ? clamp(x, k.min, k.max) : 0; }
  return out;
}

export class GearBase {
  constructor(id, sr, kind) {
    const g = typeof kind === 'string' ? NEW_GEAR[kind] : kind; this.id = id; this.sr = sr; this.knobs = g.knobs; this.byId = new Map(g.knobs.map((k) => [k.id, k])); this.params = {}; this.now = {}; this.live = {}; this.lives = new Map(g.live.map((k) => [k.id, k]));
    for (const k of g.knobs) this.params[k.id] = this.now[k.id] = k.default; this.rest();
    this.gliding = g.knobs.filter((k) => !k.steps && !k.list && !/^pad\d/.test(k.id)).map((k) => k.id); this.stepped = g.knobs.filter((k) => k.steps && !/^pad\d/.test(k.id)).map((k) => k.id);
    this.glide = Math.min(1, STEP * (1 - fall(0.012, sr))); this.tick = 0; this.active = false; this.problems = 0; this.loud = 0; this.loudStep = 0; this.L = new Float64Array(STEP); this.R = new Float64Array(STEP);
  }
  rest() { for (const k of this.lives.values()) this.live[k.id] = k.default; }
  hands() {} drawn() {} silence() {}
  snap() { const { now, params } = this; for (const k of this.gliding) now[k] = params[k]; for (const k of this.stepped) now[k] = params[k]; this.loud = now.volume * now.volume; this.loudStep = 0; this.tick = 0; }
  load(track, snap) { if (track && track.params) for (const k of Object.keys(track.params)) this.setParam(k, track.params[k]); if (snap) this.snap(); }
  setParam(id, value) {
    const k = this.byId.get(id);
    if (!k) { const l = this.lives.get(id); if (!l) return; if (l.list || value === null) this.live[id] = value; else if (Number.isFinite(value)) this.live[id] = clamp(value, l.min, l.max); else return; this.hands(id, this.live[id]); return; }
    if (k.list) { const v = tidy(k, value); if (v) { this.params[id] = this.now[id] = v; this.drawn(id, v); } return; }
    if (!Number.isFinite(value)) return; const v = clamp(value, k.min, k.max); this.params[id] = k.steps ? Math.round(v) : v; this.turned(id, this.params[id]);
  }
  turned() {}
  /** Settings changed in the silence are already there when it starts to sound. */
  wake() { if (!this.active) { this.snap(); this.active = true; this.settle(); this.tick = 0; } }
  allOff() { this.rest(); this.active = false; this.silence(); }
  activeCount() { return this.active ? 1 : 0; }
  render(outL, outR, n, at) {
    if (!this.active) return 0; const { L, R, now, params } = this;
    for (let i = 0; i < n;) {
      if (this.tick === 0) {
        if (!this.busy()) { this.active = false; this.silence(); break; }
        const a = this.gliding, b = this.stepped, g = this.glide; for (let j = 0; j < a.length; j++) { const k = a[j]; now[k] += (params[k] - now[k]) * g; } for (let j = 0; j < b.length; j++) { const k = b[j]; now[k] = params[k]; }
        this.loudStep = (now.volume * now.volume - this.loud) / STEP; this.settle();
      }
      const m = Math.min(n - i, STEP - this.tick); for (let k = 0; k < m; k++) { L[k] = 0; R[k] = 0; }
      this.run(L, R, m);
      for (let k = 0; k < m; k++) { this.loud += this.loudStep; let x = L[k] * this.loud, y = R[k] * this.loud; if (!(x > -8 && x < 8 && y > -8 && y < 8)) { x = 0; y = 0; this.problems++; this.silence(); } outL[at + i + k] += x; outR[at + i + k] += y; }
      this.tick = (this.tick + m) & (STEP - 1); i += m;
    }
    return this.activeCount();
  }
}
