// The home keyboard with its own band (gear list no. 22). The keys: eight notes, each two waves of 16
// steps with their own straight-line loudness, crossing over from one to the other. The band: bass,
// four chord notes and an arpeggio made of on/off steps, and seven small electronic drums. What the
// band plays comes from homeBand.js; it arrives here as ordinary notes with a part added to the pitch.
//   [P] published about this chip family   [E] chosen here, tune by ear   (sound/SOURCES.md)
import { OnePole, Ringer, Svf, fall } from '../dsp/parts.js';
import { Halve } from '../dsp/waves.js';
import { ChipNoise, StepWave, bits, centred } from '../dsp/steps.js';
import { defaultsOf, hz, presetsOf } from '../dsp/mono.js';
import { EVERY, OFF_ON, PolySynth, Voice, knob, pick } from '../dsp/poly.js';
import { PART, partOf } from '../dsp/grid.js';
import { CHORD_MODES, DRUMS, RHYTHMS } from './homeBand.js';
export { DRUMS, RHYTHMS };

// [P] 16 steps, each up or down by 0, 1, 2, 4 or 8 from the one before. The shapes are our own.
export const SHAPES = Object.freeze({
  round: [0, 4, 6, 8, 8, 8, 6, 4, 0, -4, -6, -8, -8, -8, -6, -4], square: [0, 8, 8, 8, 8, 8, 8, 8, 0, -8, -8, -8, -8, -8, -8, -8],
  saw: [0, 8, 7, 6, 5, 4, 3, 2, 1, -1, -2, -3, -4, -5, -6, -8], thin: [0, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  needle: [0, 8, 0, -8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], twice: [0, 8, 8, 8, 0, -8, -8, -8, 0, 8, 8, 8, 0, -8, -8, -8],
  hollow: [0, 8, 8, 4, 0, 4, 8, 8, 0, -8, -8, -4, 0, -4, -8, -8], reed: [0, 8, 8, 8, 4, 0, 0, 0, 0, 0, 0, -4, -8, -8, -8, 0],
  string: [0, 8, 6, 4, 5, 3, 1, 2, 0, -2, -1, -3, -5, -4, -6, -8], buzz: [8, 0, 8, 0, 0, 0, 0, 0, -8, 0, 0, 0, 0, 0, 0, 0],
  thrice: [0, 8, 4, -4, -8, -4, 4, 8, 0, -8, -4, 4, 8, 4, -4, -8], four: [0, 8, 0, -8, 0, 8, 0, -8, 0, 8, 0, -8, 0, 8, 0, -8],
  none: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
});
/** Four cycles in a row. [P] every other one may be upside down and back to front (deep and buzzy). */
function row(shape, turn) {
  const w = SHAPES[shape], back = w.map((_, i) => -w[15 - i]);
  return centred([...w, ...(turn ? back : w), ...w, ...(turn ? back : w)].map((v) => v / 8));
}

// [P] The chip's fixed times in seconds: way up, middle part, way down, slow end.
const T1 = [0, 0.017, 0.029, 0.059, 0.082, 0.164, 0.43, 1.72], T2 = [0, 0.0075, 0.053, 0.107, 0.215, 0.43, 0.86, 1.72];
const T3 = [0.0075, 0.02, 0.086, 0.43, 0.86, 1.72, 6.9, Infinity], T4 = [[0.5, 1.1], [0.25, 0.65], [0.5, 2.2], [0.25, 1.3]];

/**
 * [E] Our own settings for the 20 sounds [P, names from the picture]. a, b = the two waves; t = which of
 * the times above; end = the slow end, -1 none; bFalls = the second wave is gone after the middle part;
 * aRises = the first wave only comes in the middle part; lp = filter in Hz; ring = struck again and again.
 */
const tone = (name, a, b, t, more = {}) => ({ name, a, b, t, end: -1, bFalls: false, aRises: false, turn: false, lp: 7000, ring: false, gain: 1, ...more });
const TONE_LIST = [
  tone('ORGAN', 'hollow', 'twice', [0, 1, 7], { lp: 5200, gain: 0.6 }),
  tone('FLUTE', 'round', 'needle', [3, 3, 7], { bFalls: true, lp: 2300, gain: 1 }),
  tone('TRUMPET', 'saw', 'thin', [2, 3, 7], { aRises: true, lp: 3600, gain: 0.95 }),
  tone('OBOE', 'buzz', 'reed', [2, 2, 7], { lp: 4800, gain: 0.85 }),
  tone('VIOLIN', 'string', 'saw', [5, 4, 7], { lp: 4400, gain: 0.71 }),
  tone('PIPE ORGAN', 'round', 'four', [3, 1, 7], { lp: 3800, gain: 0.69 }),
  tone('CLARINET', 'square', 'thrice', [3, 2, 7], { bFalls: true, lp: 2200, gain: 0.79 }),
  tone('HORN', 'round', 'saw', [4, 4, 7], { lp: 1300, gain: 0.62 }),
  tone('ACCORDION', 'reed', 'twice', [3, 1, 7], { lp: 5200, gain: 0.56 }),
  tone('CELLO', 'string', 'round', [5, 4, 7], { turn: true, lp: 1900, gain: 0.68 }),
  tone('PIANO', 'reed', 'needle', [0, 3, 4], { end: 2, bFalls: true, lp: 3000, gain: 1.32 }),
  tone('HARPSICHORD', 'buzz', 'thin', [0, 1, 4], { end: 0, lp: 9000, gain: 1.34 }),
  tone('CELESTA', 'round', 'four', [0, 3, 4], { bFalls: true, lp: 6000, gain: 1.04 }),
  tone('MANDOLIN', 'thin', 'string', [0, 1, 2], { end: 1, lp: 5200, ring: true, gain: 1.23 }),
  tone('FUNNY', 'needle', 'saw', [0, 3, 4], { end: 2, turn: true, bFalls: true, lp: 5600, gain: 1.82 }),
  tone('ELEC. PIANO', 'round', 'thrice', [0, 4, 5], { end: 2, bFalls: true, lp: 3400, gain: 0.94 }),
  tone('VIBRAPHONE', 'round', 'four', [0, 2, 5], { end: 2, bFalls: true, lp: 2600, gain: 1.06 }),
  tone('HARP', 'round', 'thin', [0, 2, 4], { end: 0, lp: 3000, gain: 0.99 }),
  tone('ELEC. GUITAR', 'thin', 'reed', [0, 2, 5], { end: 2, turn: true, lp: 3800, gain: 0.91 }),
  tone('COSMIC', 'reed', 'needle', [2, 6, 7], { turn: true, bFalls: true, lp: 6400, gain: 1.01 }),
];
export const TONES = Object.freeze(TONE_LIST.map((t) => t.name));
for (const t of TONE_LIST) { t.rowA = row(t.a, t.turn); t.rowB = row(t.b, t.turn); }

const FOUR = Object.freeze(['I', 'II', 'III', 'IV']);
export const KNOBS = Object.freeze([
  pick('tone', 'SOUND', TONES, 0),
  pick('change1', 'MODULATION I', OFF_ON, 0), pick('change2', 'MODULATION II', OFF_ON, 0),
  pick('vibrato', 'VIBRATO', ['OFF', 'VIBRATO', 'DELAYED VIBRATO'], 0), pick('sustain', 'SUSTAIN', ['OFF', 'SUSTAIN', 'REVERB'], 0),
  pick('rhythm', 'RHYTHM', RHYTHMS, 0), pick('chordMode', 'CHORD', CHORD_MODES, 2),
  pick('manualBass', 'MANUAL BASS', OFF_ON, 0), pick('arpeggio', 'ARPEGGIO', OFF_ON, 1),
  pick('bassKind', 'BASS VARIATION', FOUR, 0), pick('chordKind', 'CHORD VARIATION', FOUR, 0), pick('arpKind', 'ARPEGGIO VARIATION', FOUR, 0),
  knob('band', 'BACKING VOLUME', 0.75), knob('drums', 'RHYTHM VOLUME', 0.75),
  knob('tune', 'TUNE', 0, -1, 1, { unit: 'semitones' }), knob('volume', 'VOLUME', 0.8),
]);
export const defaultParams = () => defaultsOf(KNOBS);
const at = (name) => TONES.indexOf(name);
export const PRESETS = presetsOf(KNOBS, [
  { name: 'Living Room Organ', params: { tone: at('ORGAN'), vibrato: 1, rhythm: 1 } },
  { name: 'Aunt At The Piano', params: { tone: at('PIANO'), sustain: 1, rhythm: 10, bassKind: 1 } },
  { name: 'Ice Cream Van', params: { tone: at('CELESTA'), sustain: 2, rhythm: 8, chordKind: 1 } },
  { name: 'Camping Accordion', params: { tone: at('ACCORDION'), vibrato: 1, rhythm: 9 } },
  { name: 'Sunday Flute', params: { tone: at('FLUTE'), vibrato: 2, sustain: 2, rhythm: 6, bassKind: 1 } },
  { name: 'Silly Bass Man', params: { tone: at('FUNNY'), rhythm: 2, bassKind: 3, arpKind: 1 } },
  { name: 'Space Carpet', params: { tone: at('COSMIC'), change1: 1, vibrato: 2, sustain: 2, rhythm: 11, arpKind: 3 } },
]);

class KeyVoice extends Voice {
  constructor(sr, shared) { super(); this.sr = sr; this.s = shared; this.w1 = new StepWave(); this.w2 = new StepWave(); this.clear(); }
  clear() { this.w1.clear(); this.w2.clear(); this.stage = 0; this.a = 0; this.b = 0; this.ga = 0; this.gb = 0; this.sa = 0; this.sb = 0; this.dt = 0; }
  begin(pitch, vel) {
    this.clear(); this.pitch = pitch; this.vel = 0.75 + 0.25 * vel; // [E] the original had no touch
    this.stage = 1; this.w1.set(this.s.tone.rowA, true); this.w2.set(this.s.tone.rowB, true);
  }
  end() { this.stage = 5; }
  control() {
    const s = this.s, t = s.tone, T = EVERY / this.sr, least = 0.0015; // [E] nothing starts in less than 1.5 ms
    this.dt = Math.min(0.06, hz(this.pitch + s.semis) / (this.sr * 2));
    this.w1.set(t.rowA, false); this.w2.set(t.rowB, false);
    if (this.stage === 4 && t.end < 0) this.stage = 3; // the sound was changed meanwhile
    // [P] Straight lines. 1 up, 2 middle (they may cross over), 3 down, 4 the slow end, 5 let go.
    if (this.stage === 1) {
      const d = T / Math.max(least, T1[s.t1]);
      this.b = Math.min(1, this.b + d); if (!s.aRises) this.a = Math.min(1, this.a + d);
      if (this.b >= 1) this.stage = 2;
      this.mid = 0;
    } else if (this.stage === 2) {
      const d = T / Math.max(least, T2[s.t2]);
      if (s.aRises) this.a = Math.min(1, this.a + d);
      if (s.bFalls) this.b = Math.max(0, this.b - d);
      this.mid += d;
      if (this.mid >= 1) { this.stage = 3; if (s.aRises) this.a = 1; }
    } else if (this.stage === 3) {
      const d = T / T3[t.t[2]];
      this.a = Math.max(0, this.a - d); this.b = s.bFalls ? 0 : Math.max(0, this.b - d);
      if (t.end >= 0 && Math.max(this.a, this.b) <= T4[t.end][0]) this.stage = 4;
      // [P] The ringing sound is struck again 12.7 times a second, all notes together.
      if (t.ring && s.strike) this.stage = 1;
    }
    if (this.stage === 4) {
      const e = T4[t.end], top = Math.max(this.a, this.b), d = T * e[0] / e[1];
      const slow = top < 0.125 ? (s.reverb ? 0.125 / 1.7 * T : d * 0.8) : d; // [P] 1.7 s from an eighth on with reverb
      this.a = Math.max(0, this.a - slow); this.b = Math.max(0, this.b - slow);
      if (t.ring && s.strike) this.stage = 1;
    } else if (this.stage === 5) {
      const top = Math.max(this.a, this.b), slow = s.reverb && top <= 0.125 ? 0.125 / 1.7 : 1 / ((s.long ? 0.9 : 0.027) * this.rel); // [P]
      this.a = Math.max(0, this.a - slow * T); this.b = Math.max(0, this.b - slow * T);
    }
    if (this.stage > 2 && this.a === 0 && this.b === 0) { if (this.ga === 0 && this.gb === 0 && !(t.ring && this.stage < 5)) this.on = false; }
    const g = this.vel * t.gain * 0.23;
    this.sa = (this.a * g - this.ga) / 32; this.sb = (this.b * g - this.gb) / 32; this.left = 32;
  }
  run(buf, n) {
    const w1 = this.w1, w2 = this.w2, dt = this.dt;
    for (let i = 0; i < n; i++) {
      if (this.left > 0) { this.ga += this.sa; this.gb += this.sb; if (--this.left === 0) { this.ga = this.a === 0 ? 0 : this.ga; this.gb = this.b === 0 ? 0 : this.gb; } }
      buf[i] += w1.next(dt) * this.ga + w2.next(dt) * this.gb;
    }
  }
}

/** A band player: on/off steps with one capacitor for the loudness. */
class Player {
  constructor(sr) { this.sr2 = sr * 2; this.wave = new StepWave(); this.up = 1 - fall(0.004, this.sr2); this.stop(); } // [E] 4 ms up
  stop() { this.v = 0; this.held = 0; this.key = -1; this.pitch = 60; this.vel = 1; this.age = 0; this.dt = 0; this.wave.clear(); }
  start(key, pitch, vel, hold) { this.key = key; this.pitch = pitch; this.vel = 0.5 + 0.5 * vel; this.held = hold; }
  next(down) {
    if (this.held > 0) { this.v += (this.vel - this.v) * this.up; this.held--; } else this.v *= down;
    return this.wave.next(this.dt) * this.v;
  }
}
const FOREVER = 1e12;
const BASS_WAVES = ['1111111100000000', '1111000000000000', '1111110011000000', '1100110000000000'].map(bits); // [E]
const CHORD_WAVES = ['1111111100000000', '1110000000000000', '1111001111000000', '1010000000000000'].map(bits); // [E]
const ARP_WAVE = bits('1111000000000000'); // [E]

class Band {
  constructor(sr) {
    this.sr = sr; this.bass = new Player(sr); this.chord = Array.from({ length: 4 }, () => new Player(sr)); this.arp = new Player(sr); // [P] 1 + 4 + 1
    this.all = [this.bass, ...this.chord, this.arp]; this.count = 0;
    this.fallBass = fall(0.082, sr * 2); this.fallArp = fall(0.1, sr * 2); // [P] 82k and 100k with 1 uF
    this.fallChord = fall(0.045, sr * 2); // [E]
    this.lpBass = new OnePole(sr * 2, 800); this.lpChord = new OnePole(sr * 2, 2400); this.lpArp = new OnePole(sr * 2, 882); // [P] arp: 22k with 8.2 nF, rest [E]
    this.n1 = new ChipNoise(sr, 19300, 0x5a5a); this.n2 = new ChipNoise(sr, 7100, 0x1337); // [P] two shift registers mixed, [E] speeds
    this.kick = new Ringer(sr); this.snare = new Ringer(sr); this.high = new Ringer(sr); this.low = new Ringer(sr); this.claves = new Ringer(sr);
    this.kick.set(64, 0.055); this.snare.set(205, 0.028); this.high.set(300, 0.05); this.low.set(205, 0.07); this.claves.set(2350, 0.012); // [E]
    this.hpHat = new Svf(sr, 7600, 1); this.hpSnare = new Svf(sr, 1900, 0.8);
    this.eSnare = 0; this.eHat = 0; this.eCym = 0; this.dSnare = fall(0.055, sr); this.dHat = fall(0.022, sr); this.dCym = fall(0.16, sr);
    this.ringers = [this.kick, this.snare, this.high, this.low, this.claves]; this.drumsOn = false;
  }
  noteOn(pitch, vel) {
    const part = partOf(pitch), p = pitch - part * 128;
    if (part === 4) { this.drum(Math.round(p), 0.35 + 0.65 * vel); return; }
    if (part === 1) this.bass.start(pitch, p, vel, FOREVER);
    else if (part === 3) this.arp.start(pitch, p, vel, Math.round(this.sr * 0.03)); // a short push, then it falls by itself
    else {
      let o = this.chord.find((c) => c.key === pitch) || this.chord[0];
      if (o.key !== pitch) for (const c of this.chord) if ((c.held > 0 ? 9 : 0) + c.v < (o.held > 0 ? 9 : 0) + o.v || (c.held > 0 && o.held > 0 && c.age < o.age)) o = c;
      o.start(pitch, p, vel, FOREVER); o.age = ++this.count;
    }
  }
  noteOff(pitch) { for (const o of this.all) if (o.key === pitch && o !== this.arp) o.held = 0; }
  drum(n, hit) {
    const k = hit;
    if (n === 36) this.kick.next(k * 0.9); else if (n === 38) { this.snare.next(k * 0.5); this.eSnare = k; } else if (n === 42) { this.eHat = k; this.eCym *= 0.3; } else if (n === 49) this.eCym = k;
    else if (n === 62) this.high.next(k * 0.6); else if (n === 64) this.low.next(k * 0.65); else if (n === 75) this.claves.next(k * 0.45); else return;
    this.drumsOn = true;
  }
  stop() { for (const o of this.all) o.stop(); for (const r of this.ringers) r.clear(); this.eSnare = 0; this.eHat = 0; this.eCym = 0; this.drumsOn = false; for (const f of [this.lpBass, this.lpChord, this.lpArp, this.hpHat, this.hpSnare]) f.clear(); }
  sounding() {
    let n = 0;
    for (let i = 0; i < this.all.length; i++) if (this.all[i].held > 0 || this.all[i].v > 2e-5) n++;
    if (this.drumsOn) {
      let e = this.eSnare + this.eHat + this.eCym;
      for (let i = 0; i < 5; i++) e += this.ringers[i].level();
      if (e > 2e-5) n++; else this.drumsOn = false;
    }
    return n;
  }
  control(now, semis) {
    this.bass.wave.set(BASS_WAVES[now.bassKind], false); this.arp.wave.set(ARP_WAVE, false);
    for (let i = 0; i < this.all.length; i++) { const o = this.all[i]; if (i > 0 && i < 5) o.wave.set(CHORD_WAVES[now.chordKind], false); o.dt = Math.min(0.06, hz(o.pitch + semis) / (this.sr * 2)); }
  }
  /** One sample at double speed. */
  tones() {
    let c = 0;
    for (let i = 0; i < 4; i++) { const o = this.chord[i]; if (o.v > 2e-5 || o.held > 0) c += o.next(this.fallChord); }
    const b = this.bass.v > 2e-5 || this.bass.held > 0 ? this.bass.next(this.fallBass) : 0, a = this.arp.v > 2e-5 || this.arp.held > 0 ? this.arp.next(this.fallArp) : 0;
    return this.lpBass.low(b) * 0.34 + this.lpChord.low(c) * 0.085 + this.lpArp.low(a) * 0.3;
  }
  drumSample() {
    if (!this.drumsOn) return 0;
    const hiss = (this.n1.next() + this.n2.next()) * 0.5;
    this.eSnare *= this.dSnare; this.eHat *= this.dHat; this.eCym *= this.dCym;
    this.hpHat.run(hiss * (this.eHat * 0.5 + this.eCym * 0.42)); this.hpSnare.run(hiss * this.eSnare);
    return this.kick.next(0) + this.snare.next(0) + this.high.next(0) + this.low.next(0) + this.claves.next(0) + this.hpHat.high + this.hpSnare.high * 0.5;
  }
}

export class HomeKeys extends PolySynth {
  constructor(id, sampleRate) {
    const sr = sampleRate, shared = { tone: TONE_LIST[0], semis: 0, t1: 0, t2: 0, aRises: false, bFalls: false, strike: false, reverb: false, long: false };
    super(id, sr, KNOBS, { limit: 8, spare: 3, over: 2, mono: true, shared, make: () => new KeyVoice(sr, shared) }); // [P] eight notes
    this.players = new Band(sr); this.halve = new Halve(); this.lp = new OnePole(sr * 2, 7000); this.dc = new OnePole(sr, 20);
    this.beat = 0; this.since = 0; this.bandLevel = 0; this.drumLevel = 0; this.cutoff = 7000; this.rest = 0;
    this.snap();
  }
  noteOn(pitch, vel, pan, rel, slide, semis) {
    if (partOf(pitch) === 0) {
      if (!this.voices.some((v) => v.on && v.held)) this.since = 0;
      super.noteOn(pitch, vel, pan, rel, slide, semis);
    } else if (Number.isFinite(pitch)) {
      this.wake();
      this.players.noteOn(pitch, Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8);
      this.players.control(this.now, this.now.tune);
    }
  }
  noteOff(pitch) { if (partOf(pitch) === 0) super.noteOff(pitch); else this.players.noteOff(pitch); }
  sounding() { return super.sounding() + this.players.sounding(); }
  snap() { super.snap(); this.bandLevel = this.now.band ** 2; this.drumLevel = this.now.drums ** 2; this.cutoff = this.s.tone.lp; this.lp.set(this.cutoff); }
  settle() {
    const n = this.now, s = this.s, T = EVERY / this.sr, t = s.tone = TONE_LIST[n.tone];
    // [P] one clock for all: struck again 12.7 times a second, wobble half as fast.
    this.beat += 12.7 * T; s.strike = this.beat >= 1; if (s.strike) { this.beat -= 1; this.turn = !this.turn; }
    this.since += T;
    const wide = n.vibrato === 0 ? 0 : n.vibrato === 1 ? 0.09 : 0.2 * Math.max(0, Math.min(1, (this.since - 0.45) / 0.25)); // [E]
    s.semis = n.tune + wide * Math.sin(Math.PI * (this.beat + (this.turn ? 1 : 0)));
    // [P] The first switch changes the crossing over, the second mostly the start. [E] how.
    s.bFalls = n.change1 ? !t.bFalls : t.bFalls; s.aRises = t.aRises; s.t2 = Math.min(7, t.t[1] + (n.change1 ? 2 : 0));
    s.t1 = Math.min(7, t.t[0] + (n.change2 ? 3 : 0));
    s.reverb = n.sustain === 2; s.long = n.sustain === 1;
    this.players.control(n, n.tune);
    this.bandLevel += (n.band * n.band - this.bandLevel) * 0.05; this.drumLevel += (n.drums * n.drums - this.drumLevel) * 0.05;
    this.cutoff += (t.lp - this.cutoff) * 0.05; this.lp.set(this.cutoff);
  }
  finish(n) {
    const x = this.mixL, p = this.players;
    for (let i = 0; i < n; i++) {
      const a = this.lp.low(x[2 * i]) + p.tones() * this.bandLevel * 0.8, b = this.lp.low(x[2 * i + 1]) + p.tones() * this.bandLevel * 0.8;
      const v = this.dc.high(this.halve.next(a, b) + p.drumSample() * this.drumLevel * 0.48);
      this.rest = Math.max(Math.abs(v), this.rest * 0.995);
      this.outL[i] = v; this.outR[i] = v;
    }
  }
  tail() { return this.rest > 1e-5; }
  clear() { this.halve.clear(); this.lp.clear(); this.dc.clear(); this.players.stop(); this.rest = 0; }
}
