// The punchy dance drum machine, second try (HANDOFF item 16). The first version is untouched.
// Hats, ride and crash are plates of metal worked out by maths at the start (dsp/strikes.js, plate()):
// our own, in the spirit of the old machine but not a copy of its recordings.
// Buses for the desk: 0 kick and toms, 1 snare, clap, rim, 2 metal.
import { Clap, PlateMetal, PunchKick, Snare, StrikeBox, Tick, Tom, plate } from '../dsp/strikes.js';

/** The plates, all [E]. `coarse` = stored with few steps and held samples, for a crunchy edge. */
const SHEETS = {
  closed: { seconds: 0.5, low: 3200, high: 17000, tones: 80, tilt: 0.95, peak: 8200, hiss: 1.1, long: 0.5, seed: 77001 },
  open: { seconds: 1.4, low: 2700, high: 17000, tones: 96, tilt: 1.05, peak: 7600, hiss: 0.9, long: 1.2, seed: 424207 },
  ride: { seconds: 2.4, low: 640, high: 15000, tones: 58, tilt: 1.6, peak: 5600, hiss: 0.4, long: 2.2, seed: 171103 },
  crash: { seconds: 2, low: 460, high: 17000, tones: 130, tilt: 1.8, peak: 6200, hiss: 1.3, long: 1.7, seed: 902105 },
};
const made = new Map();
/** Worked out once and shared by all machines of this kind. */
export function sheet(sr, name, coarse) {
  const key = sr + name + coarse;
  if (!made.has(key)) made.set(key, plate(sr, { ...SHEETS[name], ...(coarse ? { bits: 6, hold: 2 } : {}) }));
  return made.get(key);
}

export const KITS = Object.freeze({
  // Tight, clean and dry in itself.
  tight: {
    coarse: false,
    kick: { hz: 50, snap: 6, drop: 1.5, hold: 40, ring: 0.105, click: 0.9, drive: 3.4, lop: 0.3, tone: 9000 },
    snare: { hz: 192, hz2: 338, bend: 0.55, bendMs: 10, ring: 0.055, body: 0.9, wires: 1.2, front: 0.012, tail: 0.075, air: 0.5, low: 1000, drive: 1.7 },
    clap: { hz: 1250, tail: 0.075, tailLevel: 0.35, wide: 0.6, air: 0.5 },
    closedHat: { ring: 0.032, low: 6200 }, openHat: { ring: 0.15, low: 5600 }, ride: { ring: 0.55, low: 2300, level: 0.55 },
  },
  // Slammed: everything bends, hats with a crunchy edge.
  slam: {
    coarse: true,
    kick: { hz: 47, snap: 8, snapMs: 6, drop: 2.4, dropMs: 32, hold: 65, ring: 0.12, click: 1.5, clickHz: 3600, drive: 9, lop: 0.45, tone: 9000 },
    snare: { hz: 214, hz2: 362, bend: 0.8, ring: 0.05, body: 1, wires: 1.9, front: 0.02, tail: 0.09, tailLevel: 0.55, air: 0.6, low: 950, drive: 3.6 },
    clap: { hz: 1500, gap: 9, tail: 0.08, tailLevel: 0.5, drive: 3.2, air: 0.9, wide: 0.7 },
    closedHat: { ring: 0.045, low: 5200, drive: 2.6 }, openHat: { ring: 0.2, low: 4800, drive: 2.6 }, ride: { ring: 0.4, low: 2000, level: 0.55, drive: 2 },
  },
  // A long deep kick and soft metal, made for a big dark space.
  deep: {
    coarse: false,
    kick: { hz: 45, snap: 4.5, snapMs: 4, drop: 1.5, dropMs: 45, hold: 90, ring: 0.17, click: 0.7, clickHz: 2200, drive: 5.5, lop: 0.55, tone: 5000 },
    snare: { hz: 170, hz2: 300, bend: 0.4, ring: 0.08, wires: 0.95, tail: 0.13, air: 0.3, low: 800, drive: 1.8, wide: 0.55 },
    clap: { hz: 1000, gap: 11.5, tail: 0.17, tailLevel: 0.45, wide: 0.95, air: 0.3 },
    closedHat: { ring: 0.05, low: 4800, speed: 0.9 }, openHat: { ring: 0.28, low: 4300, speed: 0.88 }, ride: { ring: 0.9, low: 1500, level: 0.6, speed: 0.92 },
  },
});

export class PunchyDrums2 extends StrikeBox {
  /** @param {string} id @param {number} sr @param {keyof typeof KITS} kit */
  constructor(id, sr, kit = 'tight') {
    const k = KITS[kit] || KITS.tight, s = (i) => 0x27182818 + i * 104729, m = (name) => sheet(sr, name, k.coarse);
    super(id, sr, [
      { id: 'kick', note: 36, bus: 0, drum: new PunchKick(sr, s(1), k.kick) },
      { id: 'snare', note: 38, bus: 1, drum: new Snare(sr, s(2), k.snare) },
      { id: 'clap', note: 39, bus: 1, drum: new Clap(sr, s(3), k.clap) },
      { id: 'rim', note: 37, bus: 1, pan: 0.25, drum: new Tick(sr, s(4), { hz: 505, hz2: 1010, ring: 0.009, drive: 3, ...k.rim }) },
      { id: 'lowTom', note: 45, bus: 0, pan: 0.3, drum: new Tom(sr, s(5), { hz: 84, ring: 0.17, bend: 0.75, bendMs: 45, second: 0.3, breath: 0.6, ...k.toms }) },
      { id: 'midTom', note: 47, bus: 0, drum: new Tom(sr, s(6), { hz: 124, ring: 0.15, bend: 0.75, bendMs: 45, second: 0.3, breath: 0.6, ...k.toms }) },
      { id: 'highTom', note: 50, bus: 0, pan: -0.3, drum: new Tom(sr, s(7), { hz: 170, ring: 0.13, bend: 0.75, bendMs: 45, second: 0.3, breath: 0.6, ...k.toms }) },
      { id: 'openHat', note: 46, bus: 2, pan: 0.1, drum: new PlateMetal(sr, s(8), m('open'), k.openHat) },
      { id: 'closedHat', note: 42, bus: 2, pan: 0.1, cuts: 'openHat', drum: new PlateMetal(sr, s(9), m('closed'), k.closedHat) },
      { id: 'ride', note: 51, bus: 2, pan: -0.25, drum: new PlateMetal(sr, s(10), m('ride'), k.ride) },
      { id: 'crash', note: 49, bus: 2, drum: new PlateMetal(sr, s(11), m('crash'), { ring: 0.7, low: 900, level: 0.75, front: 0.15, ...k.crash }) },
    ], null);
  }
}
