// The dice orchestra: a tune, a bass, chords and a beat, and the dice themselves, rattling in their cups and landing on the
// table. Which notes come is worked out by roomPlay.js; here they get their pitch (key and mood of this moment) and their sound.
// The voices are in dsp/roomParts.js, the drums in dsp/roomDrums.js.   All numbers are own choices [E].
import { GearBase, STEP } from '../dsp/gearBase.js';
import { Drive } from '../dsp/desk.js';
import { Noise, OnePole, Ringer, Svf, fall } from '../dsp/parts.js';
import { RoomDrums } from '../dsp/roomDrums.js';
import { Crowd, PLAYERS } from '../dsp/roomParts.js';
import { FACES, ROOM_GEAR } from './roomGear.js';
import { cupOf, dicePitch } from './roomPlay.js';
export const KNOBS = ROOM_GEAR.dice.knobs, PRESETS = ROOM_GEAR.dice.sounds;

const CUP = ['tune', 'bass', 'chords'], SOUND = CUP.map((c) => FACES[c].sound.map((name) => PLAYERS[name])), MOST = [5, 1, 8], LEVEL = ['tune.level', 'bass.level', 'chords.level', 'beat.level'], SHAKE = [1, 2, 3, 4].map((n) => 'shake' + n);
/** The cups: tin, wood, leather, plastic. [Hz of the cup, seconds it rings, how much of it, Hz of the dice in it] */
const STUFF = [[610, 0.02, 0.8, 1850], [255, 0.028, 1.2, 1350], [370, 0.009, 0.9, 1050], [880, 0.012, 0.7, 1600]], SEAT = [-0.45, -0.15, 0.15, 0.45];

/** One knock of a die: the die, what it hits, and a breath of noise. */
class Knock {
  constructor(sr, i) { this.sr = sr; this.die = new Ringer(sr); this.body = new Ringer(sr); this.noise = new Noise(4001 + 71 * i); this.band = new Svf(sr, 1800, 0.8); this.on = false; this.t = 0; }
  hit(force, dieHz, hz, ring, much, pan) { this.die.set(dieHz * (1 + 0.12 * this.noise.next()), 0.0032); this.body.set(hz * (1 + 0.06 * this.noise.next()), ring); this.band.set(dieHz * 1.2, 0.8); this.force = force; this.much = much; this.pan = pan; this.air = force; this.fall = fall(0.0022, this.sr); this.t = 0; this.on = true; }
  check() { if (this.t > 500 && this.die.level() + this.body.level() < 1e-5) this.end(); }
  end() { this.on = false; this.die.clear(); this.body.clear(); }
  run(L, R, n, g) {
    const l = g * Math.min(1, 1 - this.pan), r = g * Math.min(1, 1 + this.pan);
    for (let i = 0; i < n; i++) { const k = this.t++ < 12 ? this.force / 12 : 0; this.air *= this.fall; this.band.run(this.noise.next() * this.air); const v = this.die.next(k) * 0.8 + this.body.next(k) * this.much + this.band.band * 0.6; L[i] += v * l; R[i] += v * r; }
  }
}

export class DiceOrchestra extends GearBase {
  constructor(id, sr) {
    super(id, sr, ROOM_GEAR.dice); this.crowd = new Crowd(sr, 18); this.drums = new RoomDrums(sr); this.knocks = Array.from({ length: 8 }, (_, i) => new Knock(sr, i)); this.luck = new Noise(90125); this.rattle = new Float64Array(4); this.hop = new Float64Array(4); this.rolls = Array.from({ length: 6 }, () => ({ cup: 0, force: 0, gap: 0, wait: 0 }));
    this.levels = new Float64Array(3); this.opens = new Float64Array(3); this.drive = [new Drive(sr), new Drive(sr)]; for (const d of this.drive) { d.set(2.5, 0.06, 1); d.clear(); } this.dc = [new OnePole(sr, 22), new OnePole(sr, 22)]; this.tail = 0; this.snap(); this.settle();
  }
  hands(id, v) { if (id.startsWith('shake') && v > 0.02) this.wake(); }
  noteOn(pitch, vel, pan, rel, slide) {
    if (!Number.isFinite(pitch)) return; const note = Math.round(pitch), v = Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8, { now, params } = this; if (note < 0 || note > 99) return; this.wake();
    if (note >= 96) { const far = Math.max(0, Math.min(1, slide || 0)); this.land(note - 96, v * (1 - 0.35 * far)); if (far > 0.05) { let r = this.rolls[0]; for (const o of this.rolls) if (o.force < r.force) r = o; r.cup = note - 96; r.force = v * 0.5; r.gap = 0.035 + 0.05 * far; r.wait = r.gap; } return; }
    const cup = cupOf(note); if (cup === 3) { if (note < 10) this.drums.strike(params['beat.sound'], note, v, now.touch, 0.25 * now.tune); return; }
    const p = dicePitch(params, note); if (p === null) return; const place = cup === 0 ? 0.14 : cup === 2 ? ((note % 3) - 1) * 0.42 : 0;
    this.crowd.start(cup, MOST[cup], note, SOUND[cup][params[`${CUP[cup]}.sound`]], p, { hard: 1 - now.touch * (1 - v), bright: now.bright, pan: place, gain: 1 }, this.levels[cup]);
  }
  noteOff(pitch) { const note = Math.round(pitch); if (note >= 16 && note < 96) this.crowd.stop(cupOf(note), note); }
  knock(...a) { let k = this.knocks[0]; for (const o of this.knocks) { if (!o.on) { k = o; break; } if (o.t > k.t) k = o; } k.hit(...a); }
  /** A die on the wooden table. */
  land(cup, force) { this.knock(0.55 * force, 1500 + 120 * cup, 178 + 14 * cup, 0.03, 1.5, SEAT[cup]); }
  busy() { return this.tail > 1.5e-5 || this.crowd.on || this.drums.on || this.knocks.some((k) => k.on) || this.rolls.some((r) => r.force > 0) || SHAKE.some((s) => this.live[s] > 0.02); }
  silence() { if (!this.crowd) return; this.crowd.clear(); this.drums.clear(); for (const k of this.knocks) k.end(); for (const r of this.rolls) r.force = 0; for (const f of [...this.drive, ...this.dc]) f.clear(); this.rattle.fill(0); this.hop.fill(0); this.tail = 0; }
  settle() {
    if (!this.crowd) return; const T = STEP / this.sr, { now, live } = this; this.tail *= 0.5; for (const k of this.knocks) if (k.on) k.check(); for (let i = 0; i < 3; i++) this.levels[i] = (now[LEVEL[i]] / 0.8) ** 2; for (const v of this.crowd.all) v.bright = now.bright; this.crowd.control(this.levels, this.opens); this.drums.control((now[LEVEL[3]] / 0.8) ** 2, now.bright); this.clatter = 2.2 * now.clatter * now.clatter;
    for (let c = 0; c < 4; c++) { const s = live[SHAKE[c]], S = STUFF[c]; this.rattle[c] += (s - this.rattle[c]) * T / 0.04; const v = this.rattle[c]; if (s <= 0.02) { this.hop[c] = 0; continue; } this.hop[c] -= T * (7 + 19 * v); if (this.hop[c] <= 0) { this.hop[c] += 0.55 + 0.9 * Math.abs(this.luck.next()); const f = (0.17 + 0.6 * v) * (0.35 + 0.65 * Math.abs(this.luck.next())); this.knock(f, S[3], S[0], S[1], S[2], SEAT[c]); } }
    for (const r of this.rolls) if (r.force > 0) { r.wait -= T; if (r.wait <= 0) { this.land(r.cup, r.force * (0.7 + 0.3 * this.luck.next())); r.force *= 0.62; r.gap *= 0.86; r.wait += r.gap * (1 + 0.25 * this.luck.next()); if (r.force < 0.04) r.force = 0; } }
  }
  run(L, R, n) {
    this.crowd.run(L, R, n); this.drums.run(L, R, n); for (const k of this.knocks) if (k.on) k.run(L, R, n, this.clatter);
    const [p, q] = this.drive, [u, w] = this.dc; let t = this.tail; for (let i = 0; i < n; i++) { const a = L[i] = p.next(u.high(L[i])), b = R[i] = q.next(w.high(R[i])); t = Math.max(t, Math.abs(a), Math.abs(b)); } this.tail = t;
  }
}
