// The boomy drum machine, second try (HANDOFF item 16). Same circuits as boomyDrums.js in spirit, but the
// drums ring on between hits, hard hits bend the circuit, and every drum has a middle and a side.
// The first version is untouched. Buses for the desk: 0 kick and toms, 1 snare, clap and the like, 2 metal.
import { Bell, Clap, LongKick, Shaker, SixWaves, Snare, StrikeBox, Tick, Tom, WaveMetal } from '../dsp/strikes.js';

/** Three characters, all [E]. Settings per drum; what is not named keeps its start value (dsp/strikes.js). */
export const KITS = Object.freeze({
  // Deep and round, close to the bare circuit.
  round: {
    kick: { hz: 49, ring: 0.27, knock: 2.4, drop: 0.7, click: 0.7, drive: 4.2, lop: 0.55, tone: 5200, sigh: 4 },
    snare: { hz: 178, hz2: 334, wires: 1.25, tail: 0.12, air: 0.5, low: 900, drive: 1.5 },
    clap: { hz: 1080, tail: 0.13, tailLevel: 0.42, wide: 0.7 },
    closedHat: { ring: 0.036, low: 5200, air: 0.2, body: 0.25 }, openHat: { ring: 0.2, low: 4900, air: 0.2, body: 0.25, front: 0.2 }, cymbal: { ring: 0.6, low: 2600, body: 0.9, front: 0.25 },
  },
  // Short, hard, close to breaking.
  hard: {
    kick: { hz: 52, ring: 0.16, knock: 3.6, knockMs: 6, drop: 1.2, dropMs: 30, click: 1.3, drive: 9, lop: 0.6, tone: 7500, sigh: 3 },
    snare: { hz: 205, hz2: 372, ring: 0.055, wires: 1.6, front: 0.02, tail: 0.085, tailLevel: 0.55, air: 0.7, low: 1000, drive: 3.4 },
    clap: { hz: 1350, gap: 9, last: 0.02, tail: 0.07, tailLevel: 0.5, air: 0.7, drive: 3, wide: 0.6 },
    closedHat: { ring: 0.026, low: 5800, air: 0.4, body: 0.3, front: 0.25 }, openHat: { ring: 0.15, low: 5300, air: 0.4, body: 0.3, front: 0.1 }, cymbal: { ring: 0.45, low: 3000, body: 0.8 }, cowbell: { drive: 4, body: 0.7 },
  },
  // Longer and lower, soft edges, made for a big space.
  late: {
    kick: { hz: 43.7, ring: 0.42, knock: 2, drop: 0.9, dropMs: 38, click: 0.5, drive: 6, lop: 0.65, tone: 3600, sigh: 5 },
    snare: { hz: 164, hz2: 298, ring: 0.1, wires: 0.95, front: 0.02, tail: 0.17, tailLevel: 0.45, low: 800, air: 0.3, drive: 1.8, wide: 0.55 },
    clap: { hz: 930, gap: 12, tail: 0.2, tailLevel: 0.5, wide: 0.95, air: 0.3 },
    closedHat: { ring: 0.045, low: 4300, air: 0.1, body: 0.4 }, openHat: { ring: 0.3, low: 4000, air: 0.1, body: 0.4, front: 0.15 }, cymbal: { ring: 0.9, low: 2300, body: 1 },
  },
});

export class BoomyDrums2 extends StrikeBox {
  /** @param {string} id @param {number} sr @param {keyof typeof KITS} kit */
  constructor(id, sr, kit = 'round') {
    const k = KITS[kit] || KITS.round, bank = new SixWaves(sr), s = (i) => 0x31415926 + i * 104729;
    super(id, sr, [
      { id: 'kick', note: 36, bus: 0, drum: new LongKick(sr, s(1), k.kick) },
      { id: 'snare', note: 38, bus: 1, drum: new Snare(sr, s(2), k.snare) },
      { id: 'clap', note: 39, bus: 1, drum: new Clap(sr, s(3), k.clap) },
      { id: 'rim', note: 37, bus: 1, pan: 0.2, drum: new Tick(sr, s(4), k.rim) },
      { id: 'claves', note: 75, bus: 1, pan: -0.35, drum: new Tick(sr, s(5), { hz: 2480, hz2: 2480, mix2: 0, ring: 0.014, drive: 1.6, level: 0.7 }) },
      { id: 'lowTom', note: 45, bus: 0, pan: 0.3, drum: new Tom(sr, s(6), { hz: 88, ring: 0.2, ...k.toms }) },
      { id: 'midTom', note: 47, bus: 0, drum: new Tom(sr, s(7), { hz: 131, ring: 0.17, ...k.toms }) },
      { id: 'highTom', note: 50, bus: 0, pan: -0.3, drum: new Tom(sr, s(8), { hz: 183, ring: 0.14, ...k.toms }) },
      { id: 'lowConga', note: 64, bus: 1, pan: 0.35, drum: new Tom(sr, s(9), { hz: 185, ring: 0.09, bend: 0.12, second: 0.15, breath: 0.1 }) },
      { id: 'midConga', note: 63, bus: 1, pan: 0.15, drum: new Tom(sr, s(10), { hz: 250, ring: 0.075, bend: 0.12, second: 0.15, breath: 0.1 }) },
      { id: 'highConga', note: 62, bus: 1, pan: -0.2, drum: new Tom(sr, s(11), { hz: 400, ring: 0.055, bend: 0.1, second: 0.15, breath: 0.1 }) },
      { id: 'shaker', note: 70, bus: 2, pan: -0.25, drum: new Shaker(sr, s(12), k.shaker) },
      { id: 'cowbell', note: 56, bus: 1, pan: 0.25, drum: new Bell(sr, s(13), bank, k.cowbell) },
      { id: 'cymbal', note: 49, bus: 2, drum: new WaveMetal(sr, s(14), bank, { ring: 0.6, low: 2600, body: 0.9, level: 0.75, ...k.cymbal }) },
      { id: 'openHat', note: 46, bus: 2, pan: 0.12, drum: new WaveMetal(sr, s(15), bank, k.openHat) },
      { id: 'closedHat', note: 42, bus: 2, pan: 0.12, cuts: 'openHat', drum: new WaveMetal(sr, s(16), bank, k.closedHat) },
    ], bank);
  }
}
