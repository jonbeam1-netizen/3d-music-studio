// The talking box: a throat (a buzzing wave and air), a mouth (dsp/mouth.js) that moves from shape to shape, and a hiss
// for S and friends. A syllable is a consonant and a vowel; nothing here is a recording or a list taken from anywhere.
//   [P] vowel shapes: see dsp/mouth.js, UH from the same published averages. That M and N hum through the nose, that B D G
//       and P T K shut the mouth and pop, and where each of them pulls the second resonance is general knowledge.
//   [E] every number for the consonants, all times and strengths
import { STEP } from '../dsp/gearBase.js';
import { Drive } from '../dsp/desk.js';
import { hz } from '../dsp/mono.js';
import { Mouth, shapeAt } from '../dsp/mouth.js';
import { Noise, OnePole, Svf } from '../dsp/parts.js';
import { PolyGear, Tone } from '../dsp/polyGear.js';
import { waveOf } from '../dsp/tables.js';
import { CONSONANTS, NEW_GEAR, WORDS } from './newGear.js';
export const KNOBS = NEW_GEAR.talkbox.knobs, PRESETS = NEW_GEAR.talkbox.sounds;

const SIZE = 2048, TAU = 2 * Math.PI, MOST = 6, CHOIR = [1, 3, 6];
const SOFT = waveOf((h) => 1 / h ** 1.05, { turn: (h) => 0.03 * h }), BUZZ = waveOf((h) => 1 / h ** 0.55, { turn: (h) => 0.015 * h * h % 1 });
/** f: where the mouth starts; gap: shut before it; hold: how long it lasts; go: seconds on the way to the vowel; v: how much throat sounds meanwhile;
 *  dull: Hz above which nothing gets out; hiss: [Hz, q, strength]; pop: [Hz, strength]; air: breath after the pop, seconds */
const C = {
  '': { f: null, hold: 0, go: 0.02, v: 1 },
  M: { f: [260, 1000, 2200], hold: 0.075, go: 0.045, v: 0.75, dull: 620 }, N: { f: [260, 1650, 2550], hold: 0.07, go: 0.05, v: 0.72, dull: 900 },
  L: { f: [350, 1100, 2750], hold: 0.06, go: 0.055, v: 0.7, dull: 2600 }, R: { f: [380, 1150, 1580], hold: 0.055, go: 0.085, v: 0.75, dull: 3000 }, W: { f: [290, 620, 2150], hold: 0.04, go: 0.1, v: 0.75, dull: 2400 }, Y: { f: [275, 2250, 3000], hold: 0.04, go: 0.1, v: 0.75 },
  B: { f: [240, 780, 2150], gap: 0.055, hold: 0.004, go: 0.045, v: 1, pop: [550, 0.5] }, D: { f: [240, 1750, 2650], gap: 0.05, hold: 0.006, go: 0.05, v: 1, pop: [2700, 0.4] }, G: { f: [240, 2050, 2350], gap: 0.055, hold: 0.012, go: 0.06, v: 0.8, pop: [1700, 0.5] },
  P: { f: [300, 800, 2150], gap: 0.07, hold: 0.045, go: 0.04, v: 0, pop: [700, 0.9], air: 1 }, T: { f: [300, 1750, 2650], gap: 0.06, hold: 0.045, go: 0.04, v: 0, pop: [3300, 0.8], air: 1 }, K: { f: [300, 2000, 2400], gap: 0.065, hold: 0.05, go: 0.05, v: 0, pop: [1750, 1], air: 1 },
  S: { f: [320, 1700, 2600], hold: 0.1, go: 0.04, v: 0, hiss: [4900, 0.9, 0.42] }, SH: { f: [320, 1850, 2450], hold: 0.1, go: 0.055, v: 0, hiss: [2500, 1.0, 0.5] }, F: { f: [320, 900, 2200], hold: 0.085, go: 0.045, v: 0, hiss: [3400, 0.4, 0.2] },
  Z: { f: [270, 1700, 2600], hold: 0.075, go: 0.045, v: 0.45, dull: 700, hiss: [4700, 0.9, 0.24] }, V: { f: [270, 900, 2200], hold: 0.065, go: 0.045, v: 0.6, dull: 900, hiss: [3200, 0.4, 0.12] }, H: { f: null, hold: 0.06, go: 0.03, v: 0, air: 1.2 },
};
const LIST = CONSONANTS.map((c) => C[c]);
/** Vowels in the order of VOWELS: where on the line OO OH AH EH EE, and where they end. UH stands on its own. */
const V = [[0.5], [0.75], [1], [0.25], [0], null, [0.74, 0.97], [0.5, 0.06]], UH = [640, 1190, 2390, 3350, 4300];
const LOUD = [1.25, 1.05, 0.9, 1.05, 1.3];
/** Seconds of one syllable in a whole word. */
export const syllableSeconds = (p) => 0.44 * Math.pow(0.3, p.speed);
/** The word that is set, as syllable numbers. */
export const wordOf = (p) => { const i = Math.round(p.word); return i < WORDS.length ? WORDS[i].list : p.own; };
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

class Talker extends Tone {
  constructor(i, sr) {
    super(); this.i = i; this.sr = sr; this.p = new Float64Array(MOST); this.dt = new Float64Array(MOST); this.pl = new Float64Array(MOST); this.pr = new Float64Array(MOST); this.off = new Float64Array(MOST); this.ta = []; this.tb = []; this.mouths = [new Mouth(sr), new Mouth(sr)]; this.noise = [new Noise(31 + i * 17), new Noise(83 + i * 19)]; this.dice = new Noise(1300 + i);
    this.dull = [new Svf(sr, 8000, 0.6), new Svf(sr, 8000, 0.6)]; this.hissF = [new Svf(sr, 4000, 0.8), new Svf(sr, 4000, 0.8)]; this.popF = [new Svf(sr, 1500, 1), new Svf(sr, 1500, 1)]; this.f = new Float64Array(5); this.g = new Float64Array(5); this.now = new Float64Array(5); this.tmp = new Float64Array(5); this.count = 1; this.cut = 8000; this.wob = 0;
    for (const k of ['v', 'vs', 'air', 'airs', 'hiss', 'hs', 'amp', 'as']) this[k] = 0; this.pop = 0; this.say = [0]; this.k = 0; this.t = 0;
  }
  clear() { for (const m of this.mouths) m.clear(); for (const q of [this.dull, this.hissF, this.popF]) for (const f of q) f.clear(); this.v = this.vs = this.air = this.airs = this.hiss = this.hs = this.amp = this.as = 0; this.env = 0; this.pop = 0; }
  begin(pitch, vel, from) { this.clear(); this.goal = pitch; this.from = from; this.vel = vel; this.fresh = true; this.ending = false; this.free = false; for (let k = 0; k < MOST; k++) { this.p[k] = (k * 0.37 + 0.2 * Math.abs(this.dice.next())) % 1; this.off[k] = this.dice.next(); } }
  /** list: the syllables this note says, one after another. */
  talk(list) { this.say = list; this.k = 0; this.t = 0; this.first = true; this.popped = false; }
  end() { if (this.k < this.say.length - 1) this.ending = true; else this.free = true; }
  control(n, gear) {
    const { sr, f, g } = this, T = STEP / sr, q = 1.75 * Math.pow(0.33, n.speed), hand = gear.mouthHand; this.t += T;
    let c = LIST[Math.floor(this.say[this.k] / 10)] || LIST[0]; const last = this.k >= this.say.length - 1; if (!last && this.t > syllableSeconds(n)) { this.k++; this.t = 0; this.first = false; this.popped = false; c = LIST[Math.floor(this.say[this.k] / 10)] || LIST[0]; } else if (last && this.ending && this.t > 0.8 * syllableSeconds(n)) { this.free = true; this.ending = false; }
    // Where in the syllable: shut, popping or humming, on the way, or in the vowel. The first one of a note does not wait.
    const gap = this.first ? 0 : (c.gap || 0) * q, hold = c.hold * q * (this.first ? 0.7 : 1), t = this.t - gap, open = smooth((t - hold) / (c.go * q)), size = Math.pow(2, (0.45 - n.size) * 1.15), vow = this.say[this.k] % 10, line = V[vow];
    if (gear.says === 0) shapeAt(n.vowel, size, f); else if (!line) for (let k = 0; k < 5; k++) f[k] = UH[k] * size; else shapeAt(line.length > 1 ? line[0] + (line[1] - line[0]) * smooth((t - hold - 0.07 * q) / (0.24 * q)) : line[0], size, f);
    if (c.f && open < 1 && hand === null) for (let k = 0; k < 3; k++) f[k] = Math.exp(Math.log(c.f[k] * size) * (1 - open) + Math.log(f[k]) * open); if (hand !== null) shapeAt(hand, size, f);
    // A machine has only so many mouth shapes a second; a person never stops moving.
    gear.frame >= 1 || this.fresh ? g.set(f) : 0; const lag = this.fresh ? 1 : 1 - Math.exp(-T / (0.016 - 0.011 * n.robot)); for (let k = 0; k < 5; k++) this.now[k] += (g[k] - this.now[k]) * lag;
    if (this.fresh) { this.pitch = n.slide > 0.01 ? this.from : this.goal; this.glided = false; } const slow = 0.01 + 0.4 * n.slide * n.slide; this.pitch += (this.goal - this.pitch) * (n.slide < 0.01 ? (this.glided ? 1 - Math.exp(-T / 0.03) : 1) : 1 - Math.exp(-T / slow));
    this.age2 = this.fresh ? 0 : this.age2 + T; const person = 1 - n.robot, step = n.robot > 0.6 ? Math.round(this.pitch) : this.pitch, note = this.pitch + (step - this.pitch) * Math.max(0, (n.robot - 0.6) / 0.4) + n.tune, late = Math.min(1, Math.max(0, this.age2 - 0.12) / 0.4); this.wob += (3.2 + 4 * n.wobbleSpeed) * T; if (this.wob >= 1) this.wob -= 1;
    const many = this.count = CHOIR[n.choir], w = 0.7 * n.wobble * n.wobble + 0.12 * n.wobble; let base = 0;
    for (let k = 0; k < many; k++) {
      const own = this.off[k], cents = many > 1 ? 24 * n.apart * ((2 * k / (many - 1) - 1) + 0.3 * own) : 0, wander = person * (0.05 * Math.sin(this.age2 * (2.1 + 0.4 * k) + own * 9) + 0.02 * this.dice.next()) - 0.5 * person * Math.exp(-this.age2 / 0.04); const m = note + cents / 100 + wander + w * late * Math.sin(TAU * (this.wob + 0.13 * k * person)), dt = Math.min(0.3, hz(m) / sr); if (this.fresh) this.dt[k] = dt; this.dt[k] += (dt - this.dt[k]) * 0.5; base += dt * sr / many; this.ta[k] = SOFT.level(dt, 0.4); this.tb[k] = BUZZ.level(dt, 0.4);
      const pan = many === 1 ? 0 : (((k * 2 + 1) % many) / (many - 1 || 1) * 2 - 1) * Math.min(1, 1.3 * n.apart) * 0.85; this.pl[k] = (1 - pan) / Math.sqrt(many); this.pr[k] = (1 + pan) / Math.sqrt(many);
    }
    const m = this.now; if (m[0] < base * 1.04) m[0] = Math.min(1700, base * 1.04); if (m[1] < m[0] * 1.2) m[1] = m[0] * 1.2; if (m[2] < m[1] * 1.12) m[2] = m[1] * 1.12; if (m[3] < m[2] * 1.12) m[3] = m[2] * 1.12;
    const wide = 1.9 - 0.85 * n.robot, two = 0.035 * n.apart * (many > 1 ? 1 : 0.25); for (let s = 0; s < 2; s++) { for (let k = 0; k < 5; k++) this.tmp[k] = m[k] * (1 + (s ? two : -two)); this.mouths[s].set(this.tmp, wide); }
    // How much throat, air and hiss right now.
    const whisper = smooth((n.breath - 0.55) / 0.4), clear = 0.35 + 1.3 * n.clear, shut = t < 0, inC = t < hold && hand === null; let v = shut ? (c.v > 0.5 ? 0.12 : 0) : inC ? c.v : c.v + (1 - c.v) * Math.min(1, (t - hold) / (0.012 * q)); let air = 0.35 * n.breath * n.breath * (1 + 2.2 * whisper) + 0.03 * n.breath; if (shut) air = 0; else if (c.air && inC) air += 0.3 * c.air * clear * (1 - 0.4 * t / (hold + 0.001)); if (hand !== null) v = 1;
    v *= 1 - whisper; const h = c.hiss && !shut && inC ? c.hiss[2] * clear * Math.min(1, t / 0.02) * Math.min(1, (hold - t) / 0.015 + 0.2) : 0; if (h > 0) for (let s = 0; s < 2; s++) this.hissF[s].set(Math.min(7000, c.hiss[0] * Math.sqrt(size) * (s ? 1.04 : 1)), c.hiss[1]);
    if (c.pop && !shut && !this.popped && hand === null) { this.popped = true; this.pop = c.pop[1] * clear * 1.6; for (const p of this.popF) p.set(Math.min(5000, c.pop[0] * Math.sqrt(size)), 0.9); }
    const place = gear.says === 0 ? n.vowel : line ? line[0] : 0.5, e = LOUD[Math.round(place * 4)]; this.vs = (v * e - this.v) / STEP; this.airs = (air - this.air) / STEP; this.hs = (h - this.hiss) / STEP;
    const cut = c.dull && inC && hand === null ? c.dull * size : (5200 + 4500 * n.buzz) * (1 - 0.35 * n.touch * (1 - this.vel)); this.cut += (cut - this.cut) * (this.fresh ? 1 : 0.16); this.dull[0].set(this.cut, 0.6); this.dull[1].set(this.cut, 0.6); this.buzz = n.buzz;
    const up = 0.004 + 0.9 * n.attack * n.attack, down = 0.02 + 0.12 * n.release + 2.4 * n.release ** 3; this.env += this.free ? -this.env * (1 - Math.exp(-3 * T / down)) : (1 - this.env) * (1 - Math.exp(-2.5 * T / up)); const loud = this.env * Math.pow(1 - n.touch * (1 - this.vel), 1.7); this.as = (loud - this.amp) / STEP; this.fresh = false; if (this.free && this.env < 5e-5) this.on = false;
  }
  run(L, R, n) {
    const { p, dt, ta, tb, pl, pr, count, buzz } = this, [ma, mb] = this.mouths, [na, nb] = this.noise, [da, db] = this.dull, [ha, hb] = this.hissF, [qa, qb] = this.popF, cold = 1 - buzz; let { v, air, hiss, amp, pop } = this;
    for (let i = 0; i < n; i++) {
      let l = 0, r = 0; for (let k = 0; k < count; k++) { let x = p[k] + dt[k]; if (x >= 1) x -= 1; p[k] = x; const z = x * SIZE, j = z | 0, u = z - j, a = ta[k], b = tb[k], w = (a[j] + (a[j + 1] - a[j]) * u) * cold + (b[j] + (b[j + 1] - b[j]) * u) * buzz; l += w * pl[k]; r += w * pr[k]; }
      v += this.vs; air += this.airs; hiss += this.hs; amp += this.as; const x = na.next(), y = nb.next(); l = ma.run(l * v + x * air, 0) * 0.55; r = mb.run(r * v + y * air, 0) * 0.55; da.run(l); db.run(r); l = da.low; r = db.low;
      if (hiss > 1e-5) { ha.run(x * hiss); hb.run(y * hiss); l += ha.band; r += hb.band; } if (pop > 1e-4) { pop *= 0.9975; qa.run(x * pop); qb.run(y * pop); l += qa.band * 0.6; r += qb.band * 0.6; } L[i] += l * amp; R[i] += r * amp;
    }
    this.v = v; this.air = air; this.hiss = hiss; this.amp = amp; this.pop = pop;
  }
}

export class TalkBox extends PolyGear {
  constructor(id, sr) {
    super(id, sr, 'talkbox', { limit: 6, spare: 2, make: (i) => new Talker(i, sr) }); this.at = 0; this.clock = 0; this.lastAt = -1; this.lastSyl = 0; this.mouthHand = null; this.says = 1; this.frame = 0; this.x = [new Float64Array(1024), new Float64Array(1024)]; this.i = 0; this.held = [0, 0]; this.hp = 0; this.drive = [new Drive(sr), new Drive(sr)]; for (const d of this.drive) { d.set(4, 0.12, 1); d.clear(); }
    this.dc = [new OnePole(sr, 40), new OnePole(sr, 40)]; this.lips = [new OnePole(sr, 1500), new OnePole(sr, 1500)]; this.after = [new Svf(sr, 7000, 0.6), new Svf(sr, 7000, 0.6)]; this.metal = 0; this.chip = 0; this.high = 64; this.snap(); this.settle();
  }
  turned(id) { if (id === 'word') this.at = 0; }
  drawn() { this.at = 0; }
  hands(id, v) { if (id === 'again' && v >= 0.5) { this.at = 0; this.lastAt = -1; this.live.again = 0; } }
  noteOn(pitch, vel, pan, rel, slide, semis) {
    if (!Number.isFinite(pitch)) return; const word = wordOf(this.params), says = this.params.says;
    // Sliding: the newest held note goes there and keeps on singing the same sound.
    if (slide > 0) { let v = null; for (const o of this.voices) if (o.on && o.held && o.fade === 0 && (!v || o.age > v.age)) v = o; if (v) { v.goal = pitch + (semis || 0); v.key = Math.round(pitch); v.glided = true; this.before = v.goal; return; } }
    // Notes of one chord say the same syllable.
    this.wake(); let list; if (says === 0) list = [0]; else if (says === 2) list = word; else { if (!(this.lastAt >= 0 && this.clock - this.lastAt < 0.035)) { this.lastSyl = word[this.at % word.length]; this.at = (this.at + 1) % word.length; this.lastAt = this.clock; } list = [this.lastSyl]; } this.next = list; super.noteOn(pitch, vel, pan, rel, slide, semis);
  }
  choose(key) { const v = super.choose(key); v.talk(this.next); return v; }
  shared(n) {
    this.clock += STEP / this.sr; this.mouthHand = this.live ? this.live.mouthHand ?? null : null; this.says = n.says; const a = Math.max(0, (n.robot - 0.35) / 0.65); if (this.frame >= 1) this.frame = 0; this.frame += a < 0.01 ? 1 : STEP / this.sr / (0.004 + 0.036 * a);
    this.metal = 0.4 * a; this.chip = n.chip < 0.01 ? 0 : 1; if (this.chip) { this.rate = 14000 * Math.pow(0.36, n.chip) / this.sr; this.high = Math.pow(2, 7.5 - 3.6 * n.chip); this.mixC = Math.min(1, 3 * n.chip); for (const f of this.after) f.set(6500 - 2800 * n.chip, 0.6); }
  }
  clearAll() { if (!this.x) return; for (const x of this.x) x.fill(0); for (const f of [...this.drive, ...this.dc, ...this.lips, ...this.after]) f.clear(); this.held = [0, 0]; this.at = 0; this.lastAt = -1; }
  post(L, R, n) {
    const { x, sr } = this, d = Math.round(0.0031 * sr), e = Math.round(0.0037 * sr); for (let i = 0; i < n; i++) {
      this.i = (this.i + 1) & 1023; let l = L[i] * 0.44, r = R[i] * 0.44; l = this.drive[0].next(l + 2.8 * this.lips[0].high(l)); r = this.drive[1].next(r + 2.8 * this.lips[1].high(r)); // lips let the high part out more easily
      // A robot's head is a tin: it rings along, shortly.
      const a = x[0][(this.i - d) & 1023], b = x[1][(this.i - e) & 1023]; x[0][this.i] = l + a * 0.5 * this.metal * 1.6; x[1][this.i] = r + b * 0.5 * this.metal * 1.6; l = l * (1 - 0.25 * this.metal) + a * this.metal; r = r * (1 - 0.25 * this.metal) + b * this.metal;
      if (this.chip) { this.hp += this.rate; if (this.hp >= 1) { this.hp -= 1; this.held[0] = Math.round(l * this.high) / this.high; this.held[1] = Math.round(r * this.high) / this.high; } l += (this.held[0] - l) * this.mixC; r += (this.held[1] - r) * this.mixC; this.after[0].run(l); this.after[1].run(r); l = this.after[0].low; r = this.after[1].low; }
      L[i] = this.dc[0].high(l); R[i] = this.dc[1].high(r);
    }
  }
}
