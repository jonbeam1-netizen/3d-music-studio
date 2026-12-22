// Nine small drum kits for the dice orchestra and the band under the floor of lights, each made of other stuff, all played by
// the same ten drums of dsp/forge.js. Rules as for the big kits: bells, wood and rims low, soft and short, nothing rings on one
// narrow pitch above 2 kHz. All numbers are own choices [E]; `level` was set by measuring.
import { Forge } from './forge.js';
import { OnePole } from './parts.js';

const HIGH = 2, BAND = 1, LOW = 0, BAR = 0, PIPE = 1, PLATE = 2, BLOCK = 3, SKIN = 4;
/** In this order everywhere: kick, snare, clap, tick, long tick, low drum, high drum, shaker, ding, odd one. */
const PAN = [0, 0.05, -0.12, 0.28, 0.28, 0.38, -0.36, -0.45, 0.45, -0.25];
export const KITS = [
  { name: 'TINY BOX', drums: [
    { tone: 1, hz: 92, snap: 0.9, snapMs: 9, ring: 0.075, click: 0.5, clickHz: 900, drive: 1.6, lop: 0.3, bright: 1400 },
    { tone: 0.3, hz: 300, ring: 0.022, noise: 1, pass: BAND, cut: 2300, q: 0.6, top: 5500, rise: 1, fade: 0.05, wide: 0.2 },
    { noise: 1.3, pass: BAND, cut: 1500, q: 1.3, top: 5000, hands: 2, gap: 10, fade: 0.025, wide: 0.3 },
    { noise: 0.8, pass: BAND, cut: 6200, q: 1, top: 9000, rise: 0.6, fade: 0.007, wide: 0.1 },
    { noise: 0.8, pass: BAND, cut: 5600, q: 0.8, top: 8500, rise: 1.5, stay: 10, fade: 0.06, wide: 0.2 },
    { tone: 1, hz: 165, snap: 0.3, snapMs: 8, ring: 0.07, bright: 1300 }, { tone: 1, hz: 248, snap: 0.3, snapMs: 7, ring: 0.05, bright: 1500 },
    { noise: 0.8, pass: BAND, cut: 4500, q: 0.9, top: 7000, rise: 20, fade: 0.012, wide: 0.3 },
    { tone: 0.6, hz: 587, tone2: 0.4, hz2: 880, ring: 0.07, ring2: 0.05, bright: 1500, wide: 0.1 },
    { tone: 1, hz: 196, shape: 0.4, snap: 5, snapMs: 22, ring: 0.05, bright: 3000 }] },
  { name: 'HAND DRUMS', drums: [
    { pipe: 1.3, pipeHz: 78, thing: SKIN, pipeRing: 0.3, dull: 1, mallet: 3, tone: 0.5, hz: 76, ring: 0.18, noise: 0.25, pass: LOW, cut: 700, fade: 0.012, drive: 1.6, lop: 0.3, bright: 2200 },
    { pipe: 1.2, pipeHz: 342, thing: SKIN, pipeRing: 0.055, dull: 0.45, mallet: 0.4, noise: 0.8, pass: BAND, cut: 2000, q: 0.7, top: 6000, fade: 0.014, drive: 2, bright: 6000, wide: 0.4 },
    { noise: 1.4, pass: BAND, cut: 1250, q: 1, top: 6500, hands: 2, gap: 8, fade: 0.028, wide: 0.9 },
    { pipe: 1, pipeHz: 620, thing: SKIN, pipeRing: 0.018, dull: 0.9, mallet: 0.4, bright: 3000, wide: 0.2 },
    { noise: 0.9, pass: BAND, cut: 3800, q: 0.7, top: 7500, hands: 5, gap: 17, fade: 0.03, wide: 0.6 },
    { pipe: 1.1, pipeHz: 138, thing: SKIN, pipeRing: 0.22, dull: 1, mallet: 1.6, noise: 0.2, pass: BAND, cut: 900, fade: 0.01, bright: 2400, wide: 0.4 }, { pipe: 1.1, pipeHz: 218, thing: SKIN, pipeRing: 0.15, dull: 0.9, mallet: 1.1, noise: 0.25, pass: BAND, cut: 1300, fade: 0.01, bright: 3000, wide: 0.4 },
    { noise: 0.8, pass: BAND, cut: 5200, q: 0.6, top: 9000, rise: 16, fade: 0.026, wide: 0.6 },
    { pipe: 1, pipeHz: 466, thing: BLOCK, pipeRing: 0.06, dull: 1.2, mallet: 0.8, bright: 1900, wide: 0.2 },
    { tone: 1, hz: 118, snap: 1.5, snapMs: 38, drop: 0.5, dropMs: 120, ring: 0.17, noise: 0.15, pass: BAND, cut: 1400, fade: 0.01, drive: 1.5, bright: 2200 }] },
  { name: 'TIN KITCHEN', drums: [
    { pipe: 1.2, pipeHz: 104, thing: PLATE, pipeRing: 0.2, dull: 0.8, mallet: 2, tone: 0.9, hz: 66, snap: 1.5, ring: 0.09, drive: 2, lop: 0.3, bright: 2600, wide: 0.4 },
    { pipe: 1.4, pipeHz: 296, thing: PLATE, pipeRing: 0.13, dull: 0.4, mallet: 0.4, noise: 0.6, pass: BAND, cut: 2400, q: 0.6, top: 6000, fade: 0.03, drive: 2.4, bright: 4500, wide: 0.7 },
    { pipe: 1.2, pipeHz: 940, thing: BLOCK, pipeRing: 0.012, dull: 0.6, mallet: 0.3, noise: 0.5, pass: BAND, cut: 1900, hands: 2, gap: 15, fade: 0.008, bright: 3600, wide: 0.4 },
    { pipe: 0.9, pipeHz: 1180, thing: PIPE, pipeRing: 0.016, dull: 1.1, mallet: 0.4, noise: 0.3, pass: BAND, cut: 4200, fade: 0.004, bright: 5200, wide: 0.3 },
    { pipe: 0.9, pipeHz: 520, thing: PLATE, pipeRing: 0.16, dull: 0.9, mallet: 0.6, noise: 0.35, pass: BAND, cut: 3400, fade: 0.05, bright: 3600, wide: 0.8 },
    { pipe: 1.1, pipeHz: 122, thing: PIPE, pipeRing: 0.2, dull: 0.9, mallet: 1.6, drive: 1.6, bright: 1900, wide: 0.5 }, { pipe: 1.1, pipeHz: 262, thing: PIPE, pipeRing: 0.13, dull: 0.7, mallet: 1, bright: 2600, wide: 0.5 },
    { noise: 0.9, pass: BAND, cut: 3300, q: 0.8, top: 6500, hands: 4, gap: 9, fade: 0.022, wide: 0.5 },
    { pipe: 0.8, pipeHz: 698, thing: BAR, pipeRing: 0.2, dull: 1.6, mallet: 0.8, bright: 1900, wide: 0.3 },
    { tone: 1, hz: 260, snap: 2.6, snapMs: 14, ring: 0.026, noise: 0.3, pass: BAND, cut: 900, fade: 0.008, bright: 2600 }] },
  { name: 'BIG ROOM', drums: [
    { tone: 1, hz: 48, snap: 7, snapMs: 6, drop: 1.8, dropMs: 34, hold: 110, ring: 0.1, click: 1.2, clickHz: 2600, noise: 0.35, pass: LOW, cut: 420, stay: 40, fade: 0.09, drive: 5, lop: 0.4, bright: 8000, wide: 0.8 },
    { tone: 1, hz: 178, snap: 0.7, snapMs: 10, ring: 0.1, noise: 1.3, pass: BAND, cut: 1500, q: 0.4, top: 8500, stay: 170, fade: 0.05, gate: 235, drive: 2.4, wide: 1 },
    { noise: 1.4, pass: BAND, cut: 1500, q: 0.8, top: 8500, hands: 4, gap: 12, fade: 0.19, drive: 1.5, wide: 1.1 },
    { noise: 0.8, cut: 7800, top: 14000, rise: 1.5, fade: 0.02, wide: 0.4 }, { noise: 0.8, cut: 6200, top: 12500, rise: 3, stay: 60, fade: 0.12, wide: 0.8 },
    { tone: 1, hz: 84, snap: 0.9, snapMs: 16, drop: 0.5, dropMs: 90, hold: 60, ring: 0.24, noise: 0.35, pass: BAND, cut: 800, q: 0.5, fade: 0.14, drive: 2.2, bright: 4500, wide: 0.9 }, { tone: 1, hz: 128, snap: 0.9, snapMs: 14, drop: 0.5, dropMs: 80, hold: 50, ring: 0.2, noise: 0.35, pass: BAND, cut: 1100, q: 0.5, fade: 0.12, drive: 2.2, bright: 4500, wide: 0.9 },
    { noise: 0.8, cut: 6000, top: 11500, rise: 24, fade: 0.03, wide: 0.7 },
    { tone: 0.6, hz: 545, shape: 0.5, tone2: 0.5, hz2: 815, ring: 0.08, ring2: 0.1, noise: 0.15, pass: BAND, cut: 1500, fade: 0.12, bright: 1900, wide: 0.7 },
    { noise: 1, pass: BAND, cut: 900, cutTo: 4200, cutMs: 190, q: 0.7, top: 8000, rise: 230, fade: 0.012, wide: 1.1 }] },
  { name: 'PAPER AND WOOD', drums: [
    { tone: 1, hz: 82, snap: 1.1, snapMs: 12, ring: 0.055, noise: 0.9, pass: BAND, cut: 380, q: 0.6, top: 1800, fade: 0.02, drive: 1.5, lop: 0.3, bright: 1900 },
    { noise: 1.1, pass: BAND, cut: 2300, q: 0.45, top: 6500, rise: 11, stay: 14, fade: 0.06, tone: 0.25, hz: 205, ring: 0.03, wide: 0.6 },
    { noise: 1.3, pass: BAND, cut: 720, q: 0.7, top: 3200, fade: 0.026, tone: 0.5, hz: 172, ring: 0.02, wide: 0.5 },
    { pipe: 1, pipeHz: 930, thing: BLOCK, pipeRing: 0.01, dull: 1, mallet: 0.4, noise: 0.25, pass: BAND, cut: 3000, fade: 0.004, bright: 3800, wide: 0.2 },
    { noise: 0.8, pass: BAND, cut: 3600, cutTo: 5600, cutMs: 60, q: 0.6, top: 8000, rise: 45, fade: 0.035, wide: 0.6 },
    { pipe: 1.1, pipeHz: 176, thing: BLOCK, pipeRing: 0.085, dull: 0.9, mallet: 1.5, bright: 2200, wide: 0.3 }, { pipe: 1.1, pipeHz: 322, thing: BLOCK, pipeRing: 0.06, dull: 0.9, mallet: 1, bright: 2400, wide: 0.3 },
    { noise: 0.8, pass: BAND, cut: 2900, q: 0.7, top: 6500, rise: 18, stay: 6, fade: 0.02, wide: 0.5 },
    { pipe: 1, pipeHz: 523, thing: BAR, pipeRing: 0.12, dull: 1.4, mallet: 1, bright: 2000, wide: 0.2 },
    { noise: 1.2, pass: BAND, cut: 2100, q: 0.6, top: 6000, hands: 7, gap: 11, fade: 0.02, wide: 0.9 }] },
  { name: 'SPACE STATION', drums: [
    { tone: 1, hz: 51, fm: 3.4, ratio: 1.42, fmMs: 45, snap: 5, snapMs: 9, drop: 1.2, dropMs: 60, ring: 0.17, drive: 2.6, lop: 0.3, bright: 3500 },
    { buzz: 0.5, buzzHz: 118, buzzCut: 1500, buzzRing: 0.05, noise: 1.2, pass: BAND, cut: 5200, cutTo: 900, cutMs: 45, q: 1.1, top: 8000, fade: 0.09, drive: 2, wide: 0.8 },
    { noise: 1.4, pass: BAND, cut: 1900, q: 2, top: 5500, hands: 5, gap: 19, fade: 0.03, gate: 130, drive: 2, wide: 1 },
    { buzz: 0.8, buzzHz: 236, buzzCut: 4200, buzzRing: 0.012, bright: 7500, wide: 0.5 },
    { noise: 0.9, pass: BAND, cut: 2600, cutTo: 7200, cutMs: 70, q: 1.2, top: 10000, rise: 4, stay: 40, fade: 0.06, wide: 0.9 },
    { tone: 1, hz: 88, shape: 0.3, snap: 4.5, snapMs: 70, ring: 0.16, drive: 1.6, bright: 2600 }, { tone: 1, hz: 176, shape: 0.3, snap: 3.6, snapMs: 55, ring: 0.12, drive: 1.6, bright: 3000 },
    { noise: 0.8, pass: BAND, cut: 4800, q: 1.8, top: 8000, rise: 9, stay: 8, fade: 0.012, gate: 40, wide: 0.9 },
    { tone: 0.8, hz: 415, fm: 1.6, ratio: 2.41, fmMs: 70, ring: 0.17, bright: 2400, wide: 0.3 },
    { noise: 0.9, pass: BAND, cut: 500, cutTo: 2600, cutMs: 120, q: 3, top: 5000, rise: 30, stay: 110, fade: 0.04, wide: 1 }] },
  { name: 'HEARTBEAT', drums: [
    { tone: 1, hz: 56, snap: 1.4, snapMs: 14, drop: 0.3, dropMs: 40, hold: 30, ring: 0.11, noise: 0.35, pass: LOW, cut: 500, fade: 0.018, drive: 2.6, lop: 0.5, bright: 1100 },
    { noise: 1.1, pass: BAND, cut: 1700, q: 1, top: 4500, rise: 3, fade: 0.05, wide: 0.6 }, { noise: 1.3, pass: BAND, cut: 1800, q: 1.4, top: 5000, hands: 1, gap: 9, fade: 0.02, wide: 0.5 },
    { noise: 0.7, pass: BAND, cut: 6800, q: 0.7, top: 9500, rise: 4, fade: 0.01, wide: 0.4 }, { noise: 0.7, pass: BAND, cut: 6000, q: 0.6, top: 9000, rise: 12, fade: 0.09, wide: 0.7 },
    { tone: 1, hz: 110, snap: 0.5, snapMs: 14, ring: 0.16, noise: 0.1, pass: BAND, cut: 700, fade: 0.02, bright: 1400 }, { tone: 1, hz: 165, snap: 0.5, snapMs: 12, ring: 0.12, bright: 1600 },
    { noise: 0.7, pass: BAND, cut: 5200, q: 0.6, top: 8500, rise: 30, fade: 0.028, wide: 0.6 },
    { pipe: 1, pipeHz: 392, thing: BLOCK, pipeRing: 0.05, dull: 1.5, mallet: 1.4, bright: 1500 }, { pipe: 1, pipeHz: 392, thing: BLOCK, pipeRing: 0.05, dull: 1.5, mallet: 1.4, bright: 1500 }] },
  { name: 'DISCO', drums: [
    { tone: 1, hz: 57, snap: 5, snapMs: 6, drop: 1.1, dropMs: 24, hold: 50, ring: 0.05, click: 1.1, clickHz: 2300, drive: 3, lop: 0.3, bright: 7000 },
    { tone: 0.8, hz: 210, snap: 0.6, ring: 0.045, noise: 1, cut: 1900, top: 9000, fade: 0.06, drive: 1.8, wide: 0.5 }, { noise: 1.4, pass: BAND, cut: 1550, q: 1, top: 8500, hands: 3, gap: 10, fade: 0.09, drive: 1.4, wide: 1 },
    { noise: 0.8, cut: 8000, top: 14500, rise: 1.2, fade: 0.016, wide: 0.3 }, { noise: 0.9, cut: 6400, top: 13000, buzz: 0.15, buzzHz: 330, buzzCut: 7000, buzzRing: 0.08, rise: 2.5, stay: 45, fade: 0.06, wide: 0.6 },
    { tone: 1, hz: 150, shape: 0.2, snap: 2.4, snapMs: 45, drop: 0.4, dropMs: 90, ring: 0.13, bright: 2800 }, { tone: 1, hz: 225, shape: 0.2, snap: 2.4, snapMs: 40, ring: 0.1, bright: 3000 },
    { noise: 0.7, cut: 6000, top: 11500, rise: 16, fade: 0.018, wide: 0.5 },
    { tone: 0.6, hz: 520, shape: 0.5, tone2: 0.45, hz2: 778, ring: 0.045, ring2: 0.055, bright: 1700 }, { tone: 0.6, hz: 520, shape: 0.5, tone2: 0.45, hz2: 778, ring: 0.045, ring2: 0.055, bright: 1700 }] },
  { name: 'MARCH', drums: [
    { pipe: 1.3, pipeHz: 58, thing: SKIN, pipeRing: 0.34, dull: 0.9, mallet: 4, tone: 0.6, hz: 57, ring: 0.16, noise: 0.5, pass: BAND, cut: 420, q: 0.6, fade: 0.03, drive: 2.4, lop: 0.35, bright: 2600, wide: 0.5 },
    { pipe: 0.6, pipeHz: 232, thing: SKIN, pipeRing: 0.05, dull: 0.7, mallet: 0.4, noise: 1.2, cut: 2100, top: 9500, stay: 5, fade: 0.075, drive: 2, wide: 0.6 }, { pipe: 1.2, pipeHz: 760, thing: BLOCK, pipeRing: 0.012, dull: 0.7, mallet: 0.3, bright: 3600, wide: 0.3 },
    { noise: 0.9, pass: BAND, cut: 6500, q: 0.6, top: 11000, buzz: 0.2, buzzHz: 260, buzzCut: 5200, buzzRing: 0.03, rise: 2, fade: 0.025, wide: 0.6 }, { noise: 1, cut: 3400, top: 11000, buzz: 0.35, buzzHz: 288, buzzCut: 4200, buzzRing: 0.22, rise: 3, stay: 20, fade: 0.28, wide: 1.1 },
    { pipe: 1.2, pipeHz: 108, thing: SKIN, pipeRing: 0.24, dull: 0.8, mallet: 1.6, noise: 0.3, pass: BAND, cut: 1100, fade: 0.02, drive: 1.8, bright: 3200, wide: 0.5 }, { pipe: 1.2, pipeHz: 162, thing: SKIN, pipeRing: 0.18, dull: 0.8, mallet: 1.3, noise: 0.3, pass: BAND, cut: 1400, fade: 0.02, drive: 1.8, bright: 3400, wide: 0.5 },
    { noise: 0.9, pass: BAND, cut: 4300, q: 0.8, top: 8500, hands: 3, gap: 14, fade: 0.028, wide: 0.7 },
    { pipe: 1.1, pipeHz: 540, thing: BLOCK, pipeRing: 0.02, dull: 0.8, mallet: 0.4, noise: 0.3, pass: BAND, cut: 2200, fade: 0.008, bright: 3200 }, { pipe: 1.1, pipeHz: 540, thing: BLOCK, pipeRing: 0.02, dull: 0.8, mallet: 0.4, noise: 0.3, pass: BAND, cut: 2200, fade: 0.008, bright: 3200 }] },
];
/** How loud each drum is against the others when all are struck alike, dB, kick first. Same order for all kits. */
export const BALANCE = [0, -1, -3, -11, -10, -4, -5, -13, -9, -7];
/** Measured corrections, dB: LEVELS[kit][drum]. */
export const LEVELS = [
  [-2.8, 0.8, 4.8, 10.4, 0.1, -0.6, 0.3, 6.9, 1.2, -1.7],
  [-12.5, -8.5, 0.9, -1.5, 0.4, -9.1, -7.8, 2.2, -4.3, -6.4],
  [-11.3, -12.3, -1.2, -0.3, -9.5, -9.0, -7.3, 3.6, -6.2, 1.7],
  [-6.1, -13.7, -9.7, 7.7, -3.2, -7.5, -7.7, 4.8, -0.4, -6.3],
  [-2.1, -4.8, 4.6, 1.3, -0.4, -4.7, -4.0, 3.3, -5.4, -1.9],
  [-6.2, -6.7, -3.1, 15.3, -5.5, -5.2, -4.6, 4.1, -3.3, -0.2],
  [-4.9, 1.4, 4.4, 7.7, -1.3, -2.8, -2.4, 2.4, -2.5, -2.5],
  [-4.5, -4.1, -5.3, 8.8, -2.4, -2.9, -2.2, 8.9, 1.7, 1.0],
  [-11.6, -7.4, -0.6, 0.7, -9.1, -10.2, -9.8, 0.7, -1.2, -1.4]];

export class RoomDrums {
  constructor(sr) {
    this.drums = PAN.map((p, i) => new Forge(sr, 0x51c3a7 + i * 104729, {})); this.top = [new OnePole(sr, 18000), new OnePole(sr, 18000)]; this.g = 0; this.goal = 0; this.vary = this.drums[0].noise;
    this.sets = KITS.map((kit, k) => kit.drums.map((d, i) => { const p = { ...this.drums[0].p }; for (const [id, v] of this.drums[0].list) p[id] = d[id] ?? v; p.level *= Math.pow(10, (BALANCE[i] + ((LEVELS[k] || [])[i] || 0)) / 20); return p; }));
  }
  strike(kit, drum, vel, touch, turn = 0) { const d = this.drums[drum], hard = 1 - touch * (1 - vel); if (!d) return; d.p = this.sets[kit][drum]; if (drum === 3) this.drums[4].cut(); d.strike(hard * hard * (1 + 0.03 * this.vary.next()), turn); }
  control(gain, bright) { this.goal = gain; const c = Math.min(18000, 1800 * Math.pow(2, bright * 6.4)); this.top[0].set(c); this.top[1].set(c); }
  get on() { for (const d of this.drums) if (d.on) return true; return false; }
  clear() { for (const d of this.drums) { d.end(); d.last = 0; d.old = 0; for (const b of d.bars) b.clear(); } for (const t of this.top) t.clear(); this.g = this.goal; }
  run(L, R, n) {
    if (!this.on) { this.g = this.goal; return; } const [p, q] = this.top; let { g } = this;
    for (let i = 0; i < n; i++) { let l = 0, r = 0; for (let k = 0; k < 10; k++) { const d = this.drums[k]; if (!d.on) continue; d.next(); const a = PAN[k] * 0.8; l += (d.m + d.s) * (a > 0 ? 1 - a : 1); r += (d.m - d.s) * (a < 0 ? 1 + a : 1); } g += (this.goal - g) * 0.004; L[i] += p.low(l) * g; R[i] += q.low(r) * g; } this.g = g;
  }
}
