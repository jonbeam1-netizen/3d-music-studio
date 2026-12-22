// Hexagon drum pads: a soft wave whose pitch falls (or climbs, or falls again and again), hiss through a filter that
// moves with it, a second wave multiplied in for metal, hands for claps. Each hit counts: how hard and how near the edge.
// Nothing recorded, no ready-made kit: eighteen sounds, eight sets of eight. All numbers [E], own choices.
import { GearBase, STEP } from '../dsp/gearBase.js';
import { Drive } from '../dsp/desk.js';
import { Noise, OnePole, Svf, fall } from '../dsp/parts.js';
import { HEX_SETS, HEX_SOUNDS, NEW_GEAR } from './newGear.js';
export const KNOBS = NEW_GEAR.hexpads.knobs, PRESETS = NEW_GEAR.hexpads.sounds;

const TAU = 2 * Math.PI, QUIET = 1e-4;
/** hz, wave (0 round, 1 edged, 2 hollow), fall (octaves above at the start; below 0 = starts lower), fallMs, ring s, hold ms, again (falls per second),
 *  second (how much of a second wave multiplied in) and its ratio; hiss, hissHz, hissQ, follow (how much its filter goes with the fall), hissRing s, wait ms, hands, gap ms; stick, stickHz; drive, bright Hz, wide, thud (low cut) */
const PLAIN = { tone: 1, hz: 100, wave: 0.6, fall: 1, fallMs: 60, ring: 0.25, hold: 0, again: 0, second: 0, ratio: 1.5, hiss: 0, hissHz: 2000, hissQ: 0.8, follow: 0, hissRing: 0.08, wait: 0, hands: 0, gap: 11, stick: 0.4, stickHz: 1800, drive: 1.6, bright: 5000, wide: 0.4, thud: 25, level: 1, shiver: 0 };
const S = (more) => Object.freeze({ ...PLAIN, ...more });
export const RECIPES = Object.freeze({
  'DEEP TOM': S({ hz: 62, fall: 1.35, fallMs: 210, ring: 0.42, hiss: 0.5, hissHz: 900, follow: 0.8, hissRing: 0.09, stick: 0.6, stickHz: 1300, drive: 2, bright: 3400 }),
  'MIDDLE TOM': S({ hz: 96, fall: 1.3, fallMs: 170, ring: 0.34, hiss: 0.5, hissHz: 1200, follow: 0.8, hissRing: 0.075, stick: 0.6, stickHz: 1600, drive: 2, bright: 4000 }),
  'HIGH TOM': S({ hz: 150, fall: 1.2, fallMs: 130, ring: 0.26, hiss: 0.5, hissHz: 1500, follow: 0.8, hissRing: 0.06, stick: 0.6, stickHz: 2000, drive: 2, bright: 4500 }),
  'BIG KICK': S({ hz: 51, fall: 2.3, fallMs: 36, ring: 0.24, hold: 40, wave: 0.7, stick: 1.3, stickHz: 1700, drive: 4.6, bright: 4600, wide: 0 }),
  'TIGHT KICK': S({ hz: 64, fall: 2.1, fallMs: 17, ring: 0.1, hold: 25, wave: 0.2, stick: 1.3, stickHz: 2600, drive: 2.6, bright: 6500, wide: 0 }),
  SNARE: S({ hz: 178, fall: 0.7, fallMs: 45, ring: 0.1, hiss: 1.05, hissHz: 2300, hissQ: 0.55, follow: 0.35, hissRing: 0.13, stick: 0.8, drive: 2, bright: 8500, wide: 0.7, thud: 90 }),
  'NOISE SNARE': S({ tone: 0.5, hz: 250, fall: 1.4, fallMs: 90, ring: 0.09, hiss: 1.35, hissHz: 1500, hissQ: 0.9, follow: 1.3, hissRing: 0.24, stick: 0.3, drive: 2.4, bright: 7000, wide: 0.9, thud: 130 }),
  CLAPS: S({ tone: 0, hiss: 1.7, hissHz: 1250, hissQ: 1.1, hissRing: 0.11, hands: 4, gap: 11, stick: 0, drive: 1.8, bright: 7000, wide: 1, thud: 200 }),
  'ZAP DOWN': S({ hz: 120, wave: 0.9, fall: 4.1, fallMs: 85, ring: 0.16, hold: 60, stick: 0, drive: 1.6, bright: 3600, thud: 60, wide: 0.2 }),
  'ZAP UP': S({ hz: 950, wave: 0.5, fall: -3, fallMs: 70, ring: 0.06, hold: 150, stick: 0.2, drive: 1.4, bright: 2800, thud: 80 }),
  LASER: S({ hz: 170, wave: 0.8, fall: 3.2, fallMs: 55, ring: 0.17, hold: 260, again: 11.5, stick: 0, drive: 1.8, bright: 3000, thud: 80, wide: 0.3 }),
  'TIN PLATE': S({ hz: 212, wave: 0.7, fall: 0.12, fallMs: 30, ring: 0.3, second: 1, ratio: 2.71, hiss: 0.16, hissHz: 2600, hissRing: 0.03, stick: 0.5, drive: 1.6, bright: 2100, thud: 150, wide: 0.6 }),
  WOOD: S({ hz: 430, wave: 0.1, fall: 0.35, fallMs: 9, ring: 0.028, second: 0.35, ratio: 1.62, stick: 0.9, stickHz: 1300, drive: 1.5, bright: 2300, thud: 200, wide: 0.15 }),
  'SHUT HAT': S({ tone: 0, hiss: 1.1, hissHz: 7200, hissQ: 0.6, hissRing: 0.022, stick: 0.12, stickHz: 5000, drive: 1.2, bright: 13000, thud: 3000, wide: 0.4 }),
  'OPEN HISS': S({ tone: 0, hiss: 1, hissHz: 5600, hissQ: 0.6, follow: 0.5, fall: 0.6, fallMs: 200, hissRing: 0.2, wait: 6, stick: 0, drive: 1.2, bright: 11000, thud: 1800, wide: 0.9 }),
  BUBBLE: S({ hz: 520, wave: 0, fall: -1.5, fallMs: 26, ring: 0.045, hold: 160, again: 14, stick: 0, drive: 1.1, bright: 2400, thud: 120, wide: 0.5, shiver: 0.8 }),
  RUBBER: S({ hz: 118, wave: 0.8, fall: -0.75, fallMs: 95, ring: 0.2, second: 0.25, ratio: 0.5, stick: 1, stickHz: 900, drive: 3.2, bright: 2600, thud: 40, wide: 0.25 }),
  THUNDER: S({ tone: 0.6, hz: 38, wave: 0.2, fall: 0.8, fallMs: 300, ring: 0.7, hiss: 1.9, hissHz: 240, hissQ: 0.7, follow: 1.2, hissRing: 0.75, wait: 12, stick: 0.3, stickHz: 500, drive: 2.6, bright: 1600, wide: 1, shiver: 0.7 }),
});
/** For each set the eight pads: a sound and what is different about it. */
const SETS = Object.freeze({
  'FALLING TOMS': [['BIG KICK'], ['SNARE'], ['HIGH TOM', { hz: 196 }], ['HIGH TOM'], ['MIDDLE TOM', { hz: 112 }], ['MIDDLE TOM', { hz: 82 }], ['DEEP TOM'], ['CLAPS']],
  'SPACE FIGHT': [['BIG KICK', { hz: 42, fall: 3.6, fallMs: 60, ring: 0.4 }], ['NOISE SNARE', { hissHz: 900, follow: 2.4, fall: 1.8, fallMs: 120 }], ['ZAP DOWN'], ['LASER'], ['ZAP UP'], ['ZAP DOWN', { hz: 62, fall: 4.6, fallMs: 190, ring: 0.3, hold: 120 }], ['LASER', { hz: 90, again: 6.5, hold: 420, fallMs: 90 }], ['OPEN HISS', { follow: 2.2, fall: 1.6, fallMs: 320, hissHz: 2600, hissRing: 0.35, thud: 500 }]],
  'CLAP PARTY': [['TIGHT KICK', { hz: 55, ring: 0.16 }], ['CLAPS'], ['CLAPS', { hands: 2, gap: 24, hissHz: 1700, hissRing: 0.05 }], ['CLAPS', { hands: 7, gap: 17, hissHz: 950, hissRing: 0.2 }], ['SNARE', { hissHz: 1900, hz: 220 }], ['SHUT HAT'], ['OPEN HISS'], ['HIGH TOM', { hz: 236, ring: 0.14, fallMs: 60 }]],
  'RUBBER ROOM': [['RUBBER', { hz: 58, fall: 1.2, ring: 0.24, stickHz: 500 }], ['RUBBER', { hz: 240, ring: 0.1, fall: 0.8, fallMs: 40, hiss: 1.3, hissHz: 1900, hissRing: 0.09, bright: 6000 }], ['RUBBER', { hz: 156 }], ['RUBBER'], ['RUBBER', { hz: 78, ring: 0.3 }], ['BUBBLE'], ['BUBBLE', { hz: 300, again: 9, hold: 260 }], ['WOOD', { hz: 330, ring: 0.05 }]],
  'TIN ROBOTS': [['TIGHT KICK', { second: 0.4, ratio: 1.41, drive: 5 }], ['TIN PLATE', { hz: 330, ring: 0.14, hiss: 0.9, hissHz: 1700, hissRing: 0.09, bright: 4200 }], ['TIN PLATE'], ['TIN PLATE', { hz: 148, ratio: 3.17, ring: 0.45 }], ['TIN PLATE', { hz: 98, ratio: 1.87, ring: 0.6, bright: 1500 }], ['ZAP DOWN', { second: 0.7, ratio: 1.33, fallMs: 40, hold: 20 }], ['SHUT HAT', { hissHz: 4700, hissQ: 1.4, thud: 1500, bright: 7000 }], ['LASER', { again: 21, fall: 1.4, hold: 120, second: 0.6, ratio: 2.1, bright: 2200 }]],
  'NIGHT DRIVE': [['BIG KICK', { hz: 52, ring: 0.2, stickHz: 2200 }], ['SNARE', { hz: 162, hissRing: 0.22, hissHz: 1500, drive: 2.8, hold: 50 }], ['MIDDLE TOM', { hz: 118, ring: 0.42, fallMs: 230, fall: 1 }], ['DEEP TOM', { hz: 78, fallMs: 260, fall: 1 }], ['DEEP TOM', { hz: 52, ring: 0.6, fallMs: 320 }], ['SHUT HAT', { hissHz: 6200, hissRing: 0.03 }], ['OPEN HISS', { hissRing: 0.13 }], ['CLAPS', { hissRing: 0.24, hands: 3 }]],
  'DEEP CAVE': [['BIG KICK', { hz: 36, ring: 0.7, fall: 1.6, fallMs: 60, bright: 1500, stick: 0.4 }], ['THUNDER'], ['DEEP TOM', { hz: 44, ring: 0.9, fallMs: 420, bright: 1700 }], ['DEEP TOM', { hz: 66, ring: 0.75, fallMs: 380, bright: 1900 }], ['BUBBLE', { hz: 190, again: 4.5, hold: 480, fallMs: 60, bright: 1300 }], ['TIN PLATE', { hz: 73, ratio: 2.31, ring: 1.0, bright: 1000 }], ['WOOD', { hz: 210, ring: 0.09, bright: 1300 }], ['NOISE SNARE', { hissHz: 500, hissRing: 0.4, bright: 2200, hz: 110 }]],
  'WOOD SHOP': [['TIGHT KICK', { hz: 82, fall: 1, ring: 0.07, bright: 1500, stickHz: 900, level: 1.3 }], ['WOOD', { hz: 520, hiss: 0.9, hissHz: 2600, hissRing: 0.03, bright: 5000, level: 1.6 }], ['WOOD', { level: 1.7 }], ['WOOD', { hz: 340, level: 1.7 }], ['WOOD', { hz: 255, ring: 0.045, level: 1.7 }], ['WOOD', { hz: 172, ring: 0.07, level: 1.6 }], ['SHUT HAT', { hissHz: 3600, hissRing: 0.035, wait: 14, thud: 1500, bright: 7500, level: 1.4 }], ['CLAPS', { hands: 1, gap: 6, hissHz: 1900, hissQ: 2, hissRing: 0.018, wide: 0.4, level: 1.5 }]],
});
const SPOT = [0, 0, -0.75, -0.4, 0.4, 0.75, -0.55, 0.55];
/** What a pad plays: from its set, or its own choice. */
export function padRecipe(set, pad, own) { if (own > 0) return RECIPES[HEX_SOUNDS[own - 1]]; const [name, more] = SETS[HEX_SETS[set]][pad]; return more ? { ...RECIPES[name], ...more } : RECIPES[name]; }
/** The name on a pad, for the panel. */
export const padName = (set, pad, own = 0) => (own > 0 ? HEX_SOUNDS[own - 1] : SETS[HEX_SETS[set]][pad][0]);
// Worked out once, so a hit makes nothing new.
const TABLE = HEX_SETS.map((_, s) => SPOT.map((_, p) => padRecipe(s, p, 0)));

class Hit {
  constructor(sr, seed) {
    this.sr = sr; this.n1 = new Noise(seed); this.n2 = new Noise(seed ^ 0x3c6ef372); this.f1 = new Svf(sr, 2000, 0.8); this.f2 = new Svf(sr, 2000, 0.8); this.st = new Svf(sr, 2000, 1); this.lp = new Svf(sr, 5000, 0.707); this.ls = new Svf(sr, 5000, 0.707); this.hp = new Svf(sr, 30, 0.707); this.hs = new Svf(sr, 200, 0.707);
    this.on = false; this.t = 0; this.pad = 0; this.age = 0; this.last = 0; this.m = 0; this.s = 0;
  }
  start(r, pad, v, place, semis, falls, length, snap, level) {
    const sr = this.sr; this.r = r; this.pad = pad; this.on = true; this.t = 0; this.v = v; this.p = 0; this.q = 0.25; this.env = 1; this.amp = 0; this.te = 1; this.he = r.hands ? 0 : 0; this.se = r.stick * snap * (0.35 + 0.65 * v) * (1 + 0.6 * place); this.cycle = 0; this.go = 1; this.shake = 1;
    const luck = 1 + 0.006 * this.n1.next(); this.hz = r.hz * Math.pow(2, (semis + 5 * place) / 12) * luck; this.fallOct = r.fall * falls * (0.7 + 0.3 * v); this.kf = fall(r.fallMs / 1000 * (0.85 + 0.15 * v), sr / 4); this.kr = fall(Math.min(2.5, r.ring * length) * (0.78 + 0.22 * v) * (1 - 0.55 * place), sr); this.holdN = r.hold * length * sr / 1000;
    this.kh = fall(r.hissRing * Math.sqrt(length) * (0.75 + 0.25 * v) * (1 - 0.35 * place), sr); this.hiss = r.hiss * snap * (0.45 + 0.55 * v); this.waitN = Math.max(1, r.wait * sr / 1000); this.gapN = r.gap * sr / 1000; this.handsN = r.hands * this.gapN; this.kg = fall(r.gap * 0.0004, sr); this.ks = fall(0.0022, sr);
    this.tone = r.tone * (1 - 0.35 * place); this.sec = r.second + (r.tone > 0 && r.ring > 0.06 ? 0.3 * place : 0); this.level = level * r.level; this.round = Math.max(0, 1 - r.wave); this.hollow = Math.max(0, r.wave - 1); this.push = r.drive * (0.55 + 0.45 * v); this.back = 1 / Math.pow(Math.max(1, r.drive), 0.6);
    const open = r.bright * Math.pow(2, 1.3 * (v - 0.85) + 0.35 * place); this.lp.set(open, 0.707); this.ls.set(open, 0.707); this.hp.set(r.thud * (1 + 5 * place), 0.707); this.hs.set(Math.max(180, r.thud), 0.707); this.st.set(r.stickHz * (1 + 0.5 * place), 1);
    this.tune(); for (const f of [this.f1, this.f2, this.st, this.lp, this.ls, this.hp, this.hs]) f.clear();
  }
  tune() { const r = this.r, up = Math.pow(2, this.fallOct * this.env); this.dt = Math.min(0.24, this.hz * up / this.sr); if (this.hiss > 0) { const h = r.follow ? r.hissHz * Math.pow(up, r.follow) : r.hissHz; this.f1.set(Math.min(14000, h), r.hissQ); this.f2.set(Math.min(14000, h * 1.04), r.hissQ); } }
  /** Another hit takes this voice: it ends softly by the outside fade. */
  next() {
    const r = this.r, sr = this.sr, t = this.t++;
    if ((t & 3) === 0) {
      this.env *= this.kf; if (r.again > 0) { this.cycle += 4 * r.again * (1 + 0.25 * r.shiver * this.n2.next()) / sr; if (this.cycle >= 1 && t < this.holdN) { this.cycle -= 1; this.env = 1; this.go = 0; } } if (r.shiver && (t & 1023) === 0) this.shake = 1 - 0.75 * r.shiver * Math.abs(this.n2.next());
      if (r.again > 0 || this.env > 0.0005 || (t & 63) === 0) this.tune();
    }
    if (this.go < 1) this.go = Math.min(1, this.go + 1 / (0.002 * sr)); if (this.amp < 1) this.amp = Math.min(1, this.amp + 1 / (0.0008 * sr)); if (t > this.holdN) this.te *= this.kr;
    const a = this.n1.next(), b = this.n2.next(); let v = 0, side = 0;
    if (this.tone > 0 && this.te > QUIET) {
      this.p += this.dt; if (this.p >= 1) this.p -= 1; const s = Math.sin(TAU * this.p), tri = this.p < 0.25 ? 4 * this.p : this.p < 0.75 ? 2 - 4 * this.p : 4 * this.p - 4;
      let w = s * this.round + tri * (1 - this.round); if (this.sec > 0.01) { this.q += this.dt * r.ratio; if (this.q >= 1) this.q -= 1; const z = Math.sin(TAU * this.q); w = w * (1 - 0.6 * this.sec) + w * z * 1.3 * this.sec; side += w * z * 0.35 * this.sec * this.te; }
      v = w * this.te * this.tone * this.amp * (0.7 + 0.3 * this.go) * (r.shiver && r.again ? this.shake : 1);
    }
    if (this.hiss > 0) {
      let e; if (t < this.handsN) { e = t % this.gapN < 1 ? 1 : this.he * this.kg; } else if (t < this.waitN) e = (t / this.waitN) ** 1.4; else if (t < Math.max(this.handsN, this.waitN) + 1) e = 1; else e = this.he * this.kh;
      this.he = e; if (e > QUIET) { this.f1.run(a); this.f2.run(b); this.slow = (this.slow || 1) + (this.shake - (this.slow || 1)) * 0.001; const g = e * this.hiss * 1.5 * (r.shiver ? this.slow : 1); v += this.f1.band * g; side += this.f2.band * g * r.wide; }
    }
    if (this.se > 1e-4) { this.st.run(a); v += this.st.band * 2 * this.se + (t < sr * 0.0005 ? 0.7 * this.se * Math.sin(Math.PI * t / (sr * 0.0005)) : 0); this.se *= this.ks; }
    v = Math.tanh(v * this.push) * this.back * this.v2; side = Math.tanh(side * this.push) * this.back * this.v2; this.hp.run(v); this.lp.run(this.hp.high); this.hs.run(side); this.ls.run(this.hs.high); this.m = this.lp.low * this.level; this.s = this.ls.low * this.level;
    if (t > 900 && (t & 63) === 0 && (this.tone <= 0 || this.te < QUIET) && (this.hiss <= 0 || (this.he < QUIET && t > this.handsN)) && Math.abs(this.lp.low) < QUIET && Math.abs(this.ls.low) < QUIET) this.on = false;
  }
}

export class HexPads extends GearBase {
  constructor(id, sr) {
    super(id, sr, 'hexpads'); this.hits = Array.from({ length: 16 }, (_, i) => new Hit(sr, 0x1234567 + i * 7919)); this.order = 0; this.fade = new Float64Array(16).fill(1); this.fadeStep = 1 / (0.005 * sr); this.drive = [new Drive(sr), new Drive(sr)]; this.dc = [new OnePole(sr, 22), new OnePole(sr, 22)]; this.gl = new Float64Array(8); this.gr = new Float64Array(8);
    this.pads = Array.from({ length: 8 }, (_, i) => ['sound', 'tune', 'fall', 'length', 'snap', 'level'].map((k) => `pad${i + 1}.${k}`)); this.tail = 0; this.snap(); this.settle();
  }
  noteOn(pitch, vel, pan, rel, slide, semis) {
    const pad = Math.round(pitch) - 36; if (!(pad >= 0 && pad < 8)) return; const n = this.params, [snd, tun, fal, len, snp, lev] = this.pads[pad], v0 = Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8;
    this.wake(); const force = 1 - n.touch * (1 - v0), place = Math.max(0, Math.min(1, slide || 0)) * n.edge; let v = null, old = null;
    for (let i = 0; i < 16; i++) { const h = this.hits[i]; if (!h.on) v = v || h; else { if (h.pad === pad && this.fade[i] === 1 && h.age < this.order) { this.fade[i] = 0.999; } if (!old || h.age < old.age) old = h; } } v = v || old; // the one before on the same pad gives way within 5 ms
    const i = this.hits.indexOf(v), own = n[snd], r = own > 0 ? RECIPES[HEX_SOUNDS[own - 1]] : TABLE[n.set][pad]; this.fade[i] = 1; v.age = ++this.order; v.v2 = 0.1 + 0.9 * Math.pow(force, 1.5);
    v.start(r, pad, force, place, n.tune + n[tun] + (semis || 0), 4 * n.fall * n[fal], Math.min(8, Math.pow(5, 2 * (n.length + n[len]) - 2)), Math.pow(4 * n.snap * n[snp], 1.2), n[lev] * n[lev] * 1.5625);
  }
  noteOff() {}
  busy() { if (this.tail > 1e-5) return true; for (const h of this.hits) if (h.on) return true; return false; }
  silence() { for (const h of this.hits) h.on = false; for (const f of [...this.drive, ...this.dc]) f.clear(); this.tail = 0; }
  settle() { const n = this.now; for (let i = 0; i < 8; i++) { const p = SPOT[i] * n.wide; this.gl[i] = Math.min(1, 1 - p) * (1 + 0.25 * Math.abs(p)); this.gr[i] = Math.min(1, 1 + p) * (1 + 0.25 * Math.abs(p)); } for (const d of this.drive) d.set(20 * n.drive * n.drive + 4 * n.drive, 0.15 * n.drive, 1); this.tail *= 0.5; }
  run(L, R, n) {
    for (let j = 0; j < 16; j++) {
      const h = this.hits[j]; if (!h.on) continue; const l = this.gl[h.pad], r = this.gr[h.pad]; let f = this.fade[j];
      for (let i = 0; i < n && h.on; i++) { h.next(); if (f < 1) { f -= this.fadeStep; if (f <= 0) { h.on = false; f = 1; break; } } L[i] += (h.m + h.s) * l * f; R[i] += (h.m - h.s) * r * f; } this.fade[j] = f;
    }
    const [a, b] = this.drive, [c, d] = this.dc; for (let i = 0; i < n; i++) { L[i] = c.high(a.next(L[i] * 0.8)); R[i] = d.high(b.next(R[i] * 0.8)); this.tail = Math.max(this.tail, Math.abs(L[i]), Math.abs(R[i])); }
  }
}
