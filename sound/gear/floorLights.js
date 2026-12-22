// The floor of lights: 48 tiles that sound as long as somebody stands on them, the thump of the feet, little high lights around
// the notes, and a band underneath that wakes when robots dance. Which pitch a tile has and what the band plays is worked out by
// roomPlay.js; the voices are in dsp/roomParts.js, the drums in dsp/roomDrums.js.   All numbers are own choices [E].
import { GearBase, STEP } from '../dsp/gearBase.js';
import { Drive } from '../dsp/desk.js';
import { hz } from '../dsp/mono.js';
import { Noise, OnePole, Svf, fall } from '../dsp/parts.js';
import { RoomDrums } from '../dsp/roomDrums.js';
import { Crowd, PLAYERS } from '../dsp/roomParts.js';
import { FLOOR, MOODS, ROOM_GEAR } from './roomGear.js';
import { floorPitch } from './roomPlay.js';
export const KNOBS = ROOM_GEAR.floor.knobs, PRESETS = ROOM_GEAR.floor.sounds;

const TAU = 2 * Math.PI, TILE = ['GLOW KEYS', 'LIGHT BELLS', 'FLOOR HARP', 'FLOOR CHOIR', 'PIPES', 'BUBBLES', 'WARM BRASS', 'WOOD BARS'].map((n) => PLAYERS[n]);
/** OWN SOUND: robot 1 keeps the chosen sound, the others stand this far down the list. */
const OTHERS = [0, 0, 7, 5, 3], KIT_OF = [0, 1, 2, 3, 4, 5, 7];
/** The band of every groove: its drums, bass, chords, which drum is the knock, and how much the kick pushes the rest down. */
const BANDS = [[7, 'ROUND', 'SOFT KEYS', 8, 0], [6, 'DEEP', 'STRINGS', 8, 0], [7, 'ROUND', 'SOFT KEYS', 8, 0.5], [4, 'STRING', 'SOFT KEYS', 6, 0], [1, 'RUBBER', 'HARP', 8, 0], [3, 'GROWL', 'STRINGS', 8, 0.45], [0, 'ROUND', 'ORGAN', 8, 0], [8, 'TUBA', 'BRASS', 8, 0]].map(([kit, b, c, knock, duck]) => ({ kit, bass: PLAYERS[b], chords: PLAYERS[c], knock, duck }));

/** A little light: a soft high tone that is gone at once. */
class Spark {
  constructor(sr) { this.sr = sr; this.on = false; this.p = 0; this.e = 0; this.a = 0; }
  light(pitch, force, pan, long) { const f = hz(pitch); this.dt = f / this.sr; this.p = 0; this.e = force; this.a = 0; this.k = fall(long * Math.pow(600 / f, 0.5), this.sr); this.l = Math.min(1, 1 - pan); this.r = Math.min(1, 1 + pan); this.on = true; }
  check() { if (this.e < 1e-5) this.on = false; }
  run(L, R, n) { for (let i = 0; i < n; i++) { this.p += this.dt; if (this.p >= 1) this.p -= 1; this.e *= this.k; this.a += (1 - this.a) * 0.006; const q = TAU * this.p, v = (Math.sin(q) + 0.06 * Math.sin(2 * q)) * this.e * this.a; L[i] += v * this.l; R[i] += v * this.r; } }
}
/** A foot on glass: a short low bump and the slap of the sole. */
class Foot {
  constructor(sr, i) { this.sr = sr; this.on = false; this.seed = 6007 + 31 * i; this.noise = new Noise(this.seed); this.band = new Svf(sr, 700, 0.8); this.e = 0; this.h = 0; }
  step(force, pan) { this.noise.s = this.seed; this.p = 0; this.e = force; this.h = force; this.a = 0; this.f = 1; this.ke = fall(0.035, this.sr); this.kh = fall(0.009, this.sr); this.kf = fall(0.012, this.sr); this.band.set(620 + 700 * force, 0.8); this.l = Math.min(1, 1 - pan); this.r = Math.min(1, 1 + pan); this.on = true; }
  check() { if (this.e < 1e-5) { this.on = false; this.band.clear(); } }
  run(L, R, n) { for (let i = 0; i < n; i++) { this.e *= this.ke; this.h *= this.kh; this.f *= this.kf; this.a += (1 - this.a) * 0.03; this.p += (74 + 90 * this.f) / this.sr; if (this.p >= 1) this.p -= 1; this.band.run(this.noise.next()); const v = (Math.sin(TAU * this.p) * this.e * 0.9 + this.band.band * this.h * 0.8) * this.a; L[i] += v * this.l; R[i] += v * this.r; } }
}
const free = (pool) => { let v = pool[0]; for (const o of pool) { if (!o.on) return o; if (o.e < v.e) v = o; } return v; };

export class FloorLights extends GearBase {
  constructor(id, sr) {
    super(id, sr, ROOM_GEAR.floor); this.crowd = new Crowd(sr, 20); this.drums = new RoomDrums(sr); this.sparks = Array.from({ length: 10 }, () => new Spark(sr)); this.feet = Array.from({ length: 4 }, (_, i) => new Foot(sr, i)); this.luck = new Noise(40961); this.levels = new Float64Array(3).fill(1); this.opens = new Float64Array(3);
    this.drive = [new Drive(sr), new Drive(sr)]; for (const d of this.drive) { d.set(2.5, 0.06, 1); d.clear(); } this.dc = [new OnePole(sr, 22), new OnePole(sr, 22)]; this.tail = 0; this.wild = 0; this.duck = 0; this.snap(); this.settle();
  }
  noteOn(pitch, vel, pan, rel, slide) {
    if (!Number.isFinite(pitch)) return; const note = Math.round(pitch), v = Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.7, { now, params } = this; if (note < FLOOR.first || note > 111) return; this.wake(); const B = BANDS[params.groove];
    if (note >= FLOOR.drums) { const d = note - FLOOR.drums; this.drums.strike(B.kit, d === 7 ? B.knock : KIT_OF[d], v, 0.6); if (d === 0) this.duck = B.duck * v; return; }
    if (note >= FLOOR.chords) { this.crowd.start(2, 6, note, B.chords, floorPitch(params, note), { hard: 0.5 + 0.5 * v, bright: 0.5, pan: ((note % 3) - 1) * 0.45, gain: 1 }, this.levels[2], this.opens[2]); return; }
    if (note >= FLOOR.bass) { this.crowd.start(1, 1, note, B.bass, floorPitch(params, note), { hard: 0.5 + 0.5 * v, bright: 0.5, gain: 1 }, this.levels[1], this.opens[1]); return; }
    const robot = Math.max(0, Math.min(4, Math.round(slide || 0))), x = (note - FLOOR.first) % FLOOR.across, side = (x - 3.5) / 7, hard = 1 - now.touch * (1 - v), p = floorPitch(params, note, robot);
    const o = this.crowd.start(0, 12, note, TILE[(params.voice + (params.robots === 2 ? OTHERS[robot] : 0)) % 8], p, { hard, bright: now.bright, pan: side, gain: 1.5, up: 0.6 * now.attack * now.attack, away: 0.35 * Math.pow(20, now.release), stay: now.stay }, this.levels[0], this.opens[0]); o.side0 = side; o.glint = 0.15 + 0.1 * this.luck.next();
    if (now.feet > 0.01) free(this.feet).step(3.3 * now.feet * now.feet * hard * hard, side);
  }
  noteOff(pitch) { const note = Math.round(pitch); if (note >= FLOOR.first && note < FLOOR.drums) this.crowd.stop(note >= FLOOR.chords ? 2 : note >= FLOOR.bass ? 1 : 0, note); }
  busy() { return this.tail > 1.5e-5 || this.crowd.on || this.drums.on || this.sparks.some((s) => s.on) || this.feet.some((s) => s.on); }
  silence() { if (!this.crowd) return; this.crowd.clear(); this.drums.clear(); for (const s of [...this.sparks, ...this.feet]) s.on = false; for (const f of [...this.drive, ...this.dc]) f.clear(); this.tail = 0; this.duck = 0; }
  /** One of the notes that fit, about an octave above a tile, never piercing. */
  spark(v) {
    const { params, now } = this, safe = MOODS[params.mood].safe, home = 48 + (params.key > 6 ? params.key - 12 : params.key) + params.tune, low = v.pitch + 9; let left = Math.floor((this.luck.next() * 0.5 + 0.5) * 6), p = home; for (let i = 0; i < 50; i++) { p = home + 12 * Math.floor(i / 5) + safe[i % 5]; if (p >= low && left-- <= 0) break; } while (p > 86) p -= 12;
    free(this.sparks).light(p, (0.07 + 0.07 * now.bright) * (0.6 + 0.4 * this.luck.next()) * now.sparkle ** 0.7 * v.tired * v.hard, Math.max(-0.8, Math.min(0.8, v.side0 + 0.6 * this.luck.next())), 0.13);
  }
  settle() {
    if (!this.crowd) return; const T = STEP / this.sr, { now, live } = this; this.tail *= 0.5; for (const s of this.sparks) if (s.on) s.check(); for (const s of this.feet) if (s.on) s.check(); this.wild += (live.energy - this.wild) * T / 0.4; this.duck *= Math.exp(-T / 0.11);
    this.levels[0] = 1 - 0.4 * this.duck; this.levels[1] = (now.bass / 0.7) ** 2 * (1 - 0.6 * this.duck); this.levels[2] = (now.chords / 0.55) ** 2 * (1 - this.duck); this.opens[0] = 1.1 * this.wild; this.opens[1] = 0.7 * this.wild; this.opens[2] = 1.2 * this.wild - 0.3;
    for (const v of this.crowd.all) if (v.on && v.group === 0) { v.bright = Math.min(1, now.bright + 0.12 * this.wild); if (v.held) v.stay = now.stay; } this.crowd.control(this.levels, this.opens); this.drums.control(0.8 * (now.drums / 0.7) ** 2, 0.42 + 0.2 * this.wild);
    if (now.sparkle > 0.01) for (const v of this.crowd.all) if (v.on && v.held && v.group === 0 && v.fade === 0) { v.glint -= T; if (v.glint <= 0) { v.glint = (0.12 + 0.2 * (this.luck.next() + 1)) * (1.7 - now.sparkle - 0.3 * this.wild); this.spark(v); } }
  }
  run(L, R, n) {
    this.crowd.run(L, R, n); this.drums.run(L, R, n); for (const s of this.sparks) if (s.on) s.run(L, R, n); for (const s of this.feet) if (s.on) s.run(L, R, n);
    const [p, q] = this.drive, [u, w] = this.dc; let t = this.tail; for (let i = 0; i < n; i++) { const a = L[i] = p.next(u.high(L[i])), b = R[i] = q.next(w.high(R[i])); t = Math.max(t, Math.abs(a), Math.abs(b)); } this.tail = t;
  }
}
