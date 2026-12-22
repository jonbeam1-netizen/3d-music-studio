// Ten drum kits that share nothing but the box they sit in (HANDOFF item 18: "all those drums sounded the
// same"). Eight are built here from different stuff with dsp/forge.js; two play Jon's own kept Wavehouse
// drums (gear/keptRecipes2.js). The first drum machines are untouched. All numbers are own choices [E].
// Rules for every kit: bells, wood and rims stay low, soft and short; hats start soft; nothing rings on
// one narrow pitch above 2 kHz (checked by tools/sound_round2.py).
// Buses for the desk: 0 kick and low drums, 1 snare, clap, hand drums, wood, 2 hats, shakers, cymbals.
import { Forge } from '../dsp/forge.js';
import { StrikeBox } from '../dsp/strikes.js';
import { KeptDrums } from './keptDrums.js';

const HIGH = 2, BAND = 1, LOW = 0, BAR = 0, PIPE = 1, PLATE = 2, BLOCK = 3, SKIN = 4;

/** [id, note, bus, pan, settings, silences which drum] */
export const KITS = Object.freeze({
  // Bass drum that sings for a second and carries the tune; needle-thin soft ticks on top.
  singing: { title: 'Long singing bass', drums: [
    ['kick', 36, 0, 0, { tone: 1, hz: 49, snap: 3.2, snapMs: 5, drop: 0.3, dropMs: 24, hold: 160, ring: 0.6, click: 0.5, clickHz: 1800, drive: 5, lop: 0.6, bright: 3200 }],
    ['snare', 38, 1, 0, { tone: 0.55, hz: 232, snap: 0.9, snapMs: 9, ring: 0.045, noise: 1.2, cut: 1400, top: 7500, stay: 8, fade: 0.075, drive: 2.4, wide: 0.5 }],
    ['clap', 39, 1, 0, { noise: 1.3, pass: BAND, cut: 1450, q: 0.8, top: 8000, hands: 3, gap: 9, fade: 0.07, drive: 1.6, wide: 0.9 }],
    ['snap', 37, 1, 0.3, { noise: 1.4, pass: BAND, cut: 1900, q: 1.4, top: 6000, hands: 1, gap: 8, fade: 0.014, wide: 0.5 }],
    ['closedHat', 42, 2, 0.12, { noise: 0.9, cut: 8600, top: 15000, rise: 1, fade: 0.011, wide: 0.25 }, 'openHat'],
    ['openHat', 46, 2, 0.12, { noise: 0.8, cut: 7600, top: 14000, rise: 3, stay: 35, fade: 0.07, wide: 0.5 }],
    ['lowTom', 45, 0, 0.25, { tone: 1, hz: 98, snap: 1, drop: 0.4, ring: 0.2, drive: 2, bright: 2500 }], ['midTom', 47, 0, 0, { tone: 1, hz: 147, snap: 1, drop: 0.4, ring: 0.16, drive: 2, bright: 2500 }], ['highTom', 50, 0, -0.25, { tone: 1, hz: 196, snap: 1, drop: 0.4, ring: 0.13, drive: 2, bright: 2500 }],
    ['crash', 49, 2, 0, { noise: 0.8, cut: 4500, top: 12000, rise: 4, stay: 30, fade: 0.55, wide: 1 }],
  ] },
  // Everything stops at once: short thump, dry snap, old buzzing squares for hats, falling zaps.
  robot: { title: 'Short dry robot', drums: [
    ['kick', 36, 0, 0, { tone: 1, hz: 104, shape: 0.3, snap: 2.6, snapMs: 5, drop: 0.9, dropMs: 9, ring: 0.022, click: 1.4, clickHz: 1900, clickMs: 2.5, drive: 1.8, lop: 0.2, bright: 7000, gate: 75 }],
    ['snare', 38, 1, 0, { tone: 0.95, hz: 262, snap: 0.6, snapMs: 4, ring: 0.022, tone2: 0.6, hz2: 418, ring2: 0.018, noise: 0.75, cut: 2600, top: 9000, fade: 0.02, drive: 1.8, wide: 0.1 }],
    ['clap', 39, 1, 0, { noise: 1.4, pass: BAND, cut: 1150, q: 1.6, top: 5000, hands: 2, gap: 12, fade: 0.018, wide: 0.3 }],
    ['zap', 45, 1, -0.3, { tone: 1, hz: 130, shape: 0.4, snap: 9, snapMs: 26, ring: 0.07, bright: 4200 }], ['zapHigh', 47, 1, 0.3, { tone: 1, hz: 215, shape: 0.4, snap: 7, snapMs: 20, ring: 0.05, bright: 4200 }],
    ['cowbell', 56, 1, 0.2, { tone: 0.6, hz: 538, shape: 0.6, tone2: 0.45, hz2: 802, ring: 0.035, ring2: 0.05, bright: 1500, wide: 0.1 }],
    ['closedHat', 42, 2, 0.1, { buzz: 0.7, buzzHz: 127, buzzCut: 4600, buzzRing: 0.03, noise: 0.7, cut: 4600, top: 8000, stay: 8, fade: 0.012, gate: 40, bright: 6200, wide: 0.2 }, 'openHat'],
    ['openHat', 46, 2, 0.1, { buzz: 0.6, buzzHz: 127, buzzCut: 4800, buzzRing: 0.09, noise: 0.8, cut: 5000, top: 9000, fade: 0.09, bright: 8500, gate: 130, wide: 0.3 }],
    ['rim', 37, 1, 0, { pipe: 1, pipeHz: 520, thing: BLOCK, pipeRing: 0.009, bright: 2600 }],
    ['crash', 49, 2, 0, { buzz: 0.6, buzzHz: 141, buzzCut: 4500, buzzRing: 0.25, noise: 0.8, cut: 4200, fade: 0.25, bright: 9500, wide: 0.6 }],
  ] },
  dusty: { title: 'Dusty old record', kept: 'dusty' },
  // Little wooden box on an organ: a soft bump, a brush, ticks and wood.
  organbox: { title: 'Soft organ box', drums: [
    ['kick', 36, 0, 0, { tone: 1, hz: 98, snap: 0.2, snapMs: 10, ring: 0.085, drive: 0.8, lop: 0, bright: 420 }],
    ['snare', 38, 1, 0, { tone: 0.12, hz: 330, ring: 0.02, noise: 0.9, pass: BAND, cut: 2100, q: 0.5, top: 4500, rise: 9, fade: 0.045, wide: 0.35 }],
    ['wood', 37, 1, 0.3, { pipe: 1, pipeHz: 760, thing: BLOCK, dull: 1.8, pipeRing: 0.02, mallet: 1, bright: 1300, wide: 0.1 }],
    ['woodLow', 75, 1, -0.3, { pipe: 1, pipeHz: 545, thing: BLOCK, dull: 1.4, pipeRing: 0.026, mallet: 0.8, bright: 1600, wide: 0.1 }],
    ['lowConga', 45, 1, 0.35, { tone: 1, hz: 172, snap: 0.25, snapMs: 9, ring: 0.085, bright: 1200 }], ['highConga', 47, 1, 0.15, { tone: 1, hz: 262, snap: 0.25, snapMs: 8, ring: 0.06, bright: 1500 }],
    ['scraper', 50, 1, -0.35, { noise: 0.8, pass: BAND, cut: 1700, q: 2, top: 5000, hands: 8, gap: 13, fade: 0.012, wide: 0.3 }],
    ['closedHat', 42, 2, 0.1, { noise: 0.8, pass: BAND, cut: 6000, q: 1, top: 8500, rise: 1, fade: 0.003, wide: 0.1 }, 'openHat'],
    ['shaker', 70, 2, -0.25, { noise: 0.8, pass: BAND, cut: 4300, q: 0.9, top: 7000, rise: 24, fade: 0.012, wide: 0.3 }],
    ['openHat', 46, 2, 0.1, { noise: 0.7, pass: BAND, cut: 4800, q: 0.7, top: 7500, rise: 5, fade: 0.13, wide: 0.4 }],
  ] },
  // Club: a round punch four times a bar, a big clap, and air between the kicks.
  club: { title: 'House club', drums: [
    ['kick', 36, 0, 0, { tone: 1, hz: 53, snap: 6.5, snapMs: 6, drop: 1.8, dropMs: 30, hold: 75, ring: 0.06, click: 1.5, clickHz: 3000, drive: 4, lop: 0.3, bright: 9500 }],
    ['clap', 39, 1, 0, { noise: 1.4, pass: BAND, cut: 1700, q: 1, top: 9000, hands: 4, gap: 11, stay: 0, fade: 0.14, drive: 1.5, wide: 1 }],
    ['snare', 38, 1, 0, { tone: 0.7, hz: 196, snap: 0.8, snapMs: 8, ring: 0.06, noise: 0.9, cut: 1600, top: 9500, fade: 0.08, drive: 1.8, wide: 0.5 }],
    ['closedHat', 42, 2, 0.15, { noise: 0.8, cut: 8200, top: 15000, rise: 3, stay: 12, fade: 0.03, wide: 0.5 }, 'openHat'],
    ['openHat', 46, 2, 0.1, { noise: 0.9, cut: 5800, top: 12500, buzz: 0.22, buzzHz: 340, buzzCut: 7000, buzzRing: 0.13, rise: 3, stay: 70, fade: 0.085, wide: 0.7 }],
    ['shaker', 70, 2, -0.3, { noise: 0.7, cut: 6200, top: 12000, rise: 26, fade: 0.02, wide: 0.4 }],
    ['conga', 45, 1, 0.35, { tone: 1, hz: 208, snap: 0.3, ring: 0.09, noise: 0.12, pass: BAND, cut: 1500, fade: 0.01, bright: 2600 }], ['congaHigh', 47, 1, -0.3, { tone: 1, hz: 311, snap: 0.3, ring: 0.06, noise: 0.15, pass: BAND, cut: 1800, fade: 0.01, bright: 2800 }],
    ['rim', 37, 1, 0.2, { pipe: 1, pipeHz: 480, thing: BLOCK, pipeRing: 0.014, bright: 2800 }],
    ['crash', 49, 2, 0, { noise: 0.8, cut: 3600, top: 12000, rise: 3, stay: 40, fade: 0.5, wide: 1 }],
  ] },
  // Warehouse: the kick is overdriven until it is nearly square and its own rumble fills the gaps.
  machine: { title: 'Hard machine hall', drums: [
    ['kick', 36, 0, 0, { tone: 1, hz: 46, shape: 0.25, snap: 8, snapMs: 6, drop: 2.6, dropMs: 34, hold: 85, ring: 0.05, click: 0.9, clickHz: 1700, clickMs: 4, drive: 16, lop: 0.4, bright: 4200 }],
    ['rumble', 35, 0, 0, { tone: 0.6, hz: 46, noise: 1.2, pass: LOW, cut: 130, q: 1.1, rise: 22, stay: 25, fade: 0.05, ring: 0.05, hold: 25, drive: 4, bright: 240, wide: 0 }],
    ['snare', 38, 1, 0, { tone: 0.6, hz: 340, ring: 0.03, fm: 3.5, ratio: 1.47, fmMs: 25, noise: 1.2, pass: BAND, cut: 1700, q: 0.7, top: 6500, stay: 45, fade: 0.01, gate: 62, drive: 7, wide: 0.4 }],
    ['clap', 39, 1, 0, { noise: 1.5, pass: BAND, cut: 900, q: 0.8, top: 5000, hands: 3, gap: 13, fade: 0.05, drive: 6, wide: 0.8 }],
    ['stab', 45, 1, 0.25, { tone: 0.9, hz: 116, fm: 5, ratio: 2.41, fmMs: 60, ring: 0.09, drive: 3, bright: 1500 }],
    ['closedHat', 42, 2, 0.1, { noise: 1, pass: BAND, cut: 9000, q: 0.5, top: 13000, buzz: 0.3, buzzHz: 143, buzzCut: 7000, buzzRing: 0.03, rise: 6, stay: 80, fade: 0.004, gate: 86, drive: 4, bright: 12000, wide: 0.2 }, 'openHat'],
    ['openHat', 46, 2, 0, { noise: 1, cut: 6600, top: 11000, buzz: 0.25, buzzHz: 410, buzzCut: 7500, buzzRing: 0.1, rise: 6, stay: 60, fade: 0.02, gate: 105, drive: 3, wide: 0.5 }],
    ['ride', 51, 2, -0.2, { noise: 0.8, pass: BAND, cut: 7400, q: 0.5, top: 10500, rise: 5, fade: 0.11, drive: 2.5, wide: 0.8 }],
    ['crash', 49, 2, 0, { noise: 1, cut: 3000, top: 9500, rise: 5, stay: 80, fade: 0.6, drive: 3, wide: 1 }],
  ] },
  // An early drum computer: chunky, coarse, and a snare that is a wall of sound chopped off.
  computer: { title: 'Big eighties computer', drums: [
    ['kick', 36, 0, 0, { tone: 1, hz: 79, shape: 0.2, snap: 1.3, snapMs: 10, drop: 0.45, dropMs: 50, hold: 40, ring: 0.09, noise: 1.1, pass: BAND, cut: 1300, q: 0.45, stay: 25, fade: 0.03, gate: 230, click: 1.9, clickHz: 1300, clickMs: 7, drive: 2.6, lop: 0.2, bright: 5500 }],
    ['snare', 38, 1, 0, { tone: 1.3, hz: 152, snap: 0.5, snapMs: 14, ring: 0.14, hold: 70, noise: 1.3, pass: BAND, cut: 1000, q: 0.45, top: 5200, stay: 230, fade: 0.05, gate: 245, drive: 2.6, wide: 1 }],
    ['clap', 39, 1, 0, { noise: 1.5, pass: BAND, cut: 1000, q: 1, top: 6000, hands: 5, gap: 14, stay: 0, fade: 0.09, gate: 170, wide: 0.9 }],
    ['closedHat', 42, 2, 0.2, { noise: 0.9, pass: BAND, cut: 6600, q: 0.7, top: 9000, rise: 1.5, stay: 22, fade: 0.03, wide: 0.1 }, 'openHat'],
    ['openHat', 46, 2, 0.2, { noise: 0.9, pass: BAND, cut: 6000, q: 0.6, top: 9000, rise: 3, stay: 180, fade: 0.05, gate: 230, wide: 0.2 }],
    ['lowTom', 45, 0, 0.45, { tone: 1, hz: 92, snap: 0.6, snapMs: 20, drop: 0.6, dropMs: 110, hold: 60, ring: 0.16, click: 1, clickHz: 1300, drive: 2.2, gate: 330, bright: 4000 }], ['midTom', 47, 0, 0, { tone: 1, hz: 128, snap: 0.6, snapMs: 20, drop: 0.6, dropMs: 100, hold: 60, ring: 0.14, click: 1, clickHz: 1400, drive: 2.2, gate: 300, bright: 4000 }], ['highTom', 50, 0, -0.45, { tone: 1, hz: 176, snap: 0.6, snapMs: 20, drop: 0.6, dropMs: 90, hold: 50, ring: 0.12, click: 1, clickHz: 1500, drive: 2.2, gate: 270, bright: 4000 }],
    ['cowbell', 56, 1, -0.25, { tone: 0.7, hz: 562, shape: 0.5, tone2: 0.5, hz2: 845, ring: 0.05, ring2: 0.06, bright: 1500 }],
    ['crash', 49, 2, 0, { noise: 0.9, pass: BAND, cut: 5200, q: 0.4, top: 8500, rise: 2, stay: 90, fade: 0.5, wide: 0.8 }],
  ] },
  // Island party: a knocking kick, a high ringing skin instead of a snare, hand drums and a shaker, no hats.
  island: { title: 'Bouncy island party', drums: [
    ['kick', 36, 0, 0, { tone: 1, hz: 73, snap: 2, snapMs: 8, drop: 0.3, dropMs: 18, hold: 0, ring: 0.055, tone2: 1.3, hz2: 318, ring2: 0.028, click: 0.5, clickHz: 800, drive: 1.7, lop: 0.4, bright: 2200 }],
    ['snare', 38, 1, 0, { pipe: 1.1, pipeHz: 392, thing: SKIN, pipeRing: 0.1, dull: 0.8, mallet: 0.5, noise: 0.45, cut: 2200, top: 7000, fade: 0.022, drive: 2.2, bright: 5500, wide: 0.5 }],
    ['snareHigh', 40, 1, -0.2, { pipe: 1, pipeHz: 523, thing: SKIN, pipeRing: 0.075, dull: 1.3, mallet: 0.7, noise: 0.35, cut: 2200, top: 7000, fade: 0.016, drive: 1.6, bright: 3800, wide: 0.4 }],
    ['wood', 37, 1, 0.3, { pipe: 1, pipeHz: 690, thing: BLOCK, pipeRing: 0.022, dull: 1.2, bright: 2200 }],
    ['lowConga', 45, 1, 0.4, { pipe: 1, pipeHz: 186, thing: SKIN, pipeRing: 0.16, dull: 1.2, mallet: 1.5, bright: 2200, wide: 0.4 }], ['highConga', 47, 1, -0.4, { pipe: 1, pipeHz: 278, thing: SKIN, pipeRing: 0.12, dull: 1.1, mallet: 1.2, bright: 2600, wide: 0.4 }],
    ['bell', 56, 1, 0.2, { tone: 0.6, hz: 440, shape: 0.3, tone2: 0.35, hz2: 655, ring: 0.06, ring2: 0.07, bright: 1400 }],
    ['closedHat', 42, 2, -0.15, { noise: 0.9, pass: BAND, cut: 5000, q: 0.6, top: 8500, rise: 42, fade: 0.022, wide: 0.6 }],
    ['shaker', 70, 2, 0.3, { noise: 0.9, pass: BAND, cut: 6500, q: 0.6, top: 10500, rise: 14, fade: 0.03, wide: 0.6 }],
    ['openHat', 46, 2, 0.1, { noise: 0.8, pass: BAND, cut: 5000, q: 0.5, top: 9000, hands: 6, gap: 19, fade: 0.05, wide: 0.7 }],
  ] },
  breaks: { title: 'Fast chopped drummer', kept: 'breaks' },
  // Scrapyard: a slammed iron door, hollow pipes and steam in a huge hall.
  scrapyard: { title: 'Heavy scrapyard', drums: [
    ['kick', 36, 0, 0, { tone: 1, hz: 38, snap: 9, snapMs: 9, drop: 3, dropMs: 70, hold: 110, ring: 0.12, pipe: 0.9, pipeHz: 93, thing: PLATE, pipeRing: 0.35, dull: 0.7, mallet: 2, click: 1.2, clickHz: 800, clickMs: 9, drive: 8, lop: 0.4, bright: 2100, wide: 0.4 }],
    ['snare', 38, 1, 0, { pipe: 1.5, pipeHz: 171, thing: PIPE, pipeRing: 0.34, dull: 0.4, mallet: 0.6, noise: 1.1, pass: BAND, cut: 1100, q: 0.5, top: 6000, stay: 25, fade: 0.13, drive: 4, bright: 3800, wide: 0.7 }],
    ['pipeLow', 45, 1, -0.4, { pipe: 1.2, pipeHz: 134, thing: PIPE, pipeRing: 0.8, dull: 1, mallet: 1.4, drive: 1.6, bright: 1700, wide: 0.6 }], ['pipeMid', 47, 1, 0.4, { pipe: 1.1, pipeHz: 233, thing: PIPE, pipeRing: 0.6, dull: 1, mallet: 1.1, drive: 1.6, bright: 1800, wide: 0.6 }], ['pipeHigh', 50, 1, 0.1, { pipe: 1, pipeHz: 349, thing: BAR, pipeRing: 0.5, dull: 1.4, mallet: 1, drive: 1.4, bright: 1800, wide: 0.6 }],
    ['chain', 42, 2, 0.2, { noise: 1, pass: BAND, cut: 2100, q: 0.7, top: 5500, hands: 4, gap: 15, fade: 0.03, buzz: 0.12, buzzHz: 190, buzzCut: 1800, buzzRing: 0.05, bright: 5500, wide: 0.7 }],
    ['steam', 46, 2, -0.1, { noise: 0.9, pass: BAND, cut: 3200, cutTo: 7500, cutMs: 160, q: 0.5, top: 10000, rise: 70, stay: 90, fade: 0.12, wide: 1 }],
    ['scrape', 70, 2, -0.3, { noise: 1, pass: BAND, cut: 420, cutTo: 1700, cutMs: 220, q: 2, rise: 90, stay: 120, fade: 0.07, drive: 3, bright: 4000, wide: 0.7 }],
    ['crash', 49, 2, 0, { noise: 1, pass: BAND, cut: 2600, cutTo: 900, cutMs: 500, q: 0.4, top: 7000, rise: 3, fade: 0.7, pipe: 0.5, pipeHz: 118, thing: PLATE, pipeRing: 0.9, dull: 0.8, drive: 2, bright: 6000, wide: 1 }],
  ] },
});

/** Makes a kit. @param {string} id @param {number} sr @param {keyof typeof KITS} name */
export function makeKit(id, sr, name) {
  const kit = KITS[name] || KITS.club; if (kit.kept) return new KeptDrums(id, sr, kit.kept);
  return new StrikeBox(id, sr, kit.drums.map(([d, note, bus, pan, set, cuts], i) => ({ id: d, note, bus, pan, cuts, drum: new Forge(sr, 0x2f6e2b1 + i * 104729 + note * 7919, set) })), null);
}
