// How each of the ten kits (gear/drumKits.js) goes through the desk: kick side, snare side, metal side.
// The space around a kit belongs to its character: none, a small room, a chopped room, a hall. All [E].
const tight = (thr = -14, gain = 3) => ({ thr, ratio: 3, attack: 14, release: 90, gain, mix: 0.6 });
export const KIT_LOOKS = Object.freeze({
  singing: { channels: [
    { gain: -3, cut: 30, eq: [['low', 65, -5], ['bell', 130, 4, 0.7], ['bell', 700, 4, 0.6]], squeeze: tight() },
    { gain: -1, cut: 150, eq: [['bell', 3600, -3, 0.6]], squeeze: tight(), room: -14, hall: -17 },
    { gain: 0, cut: 900, hall: -26 }], hall: { time: 1.5 }, master: { drive: 3 } },
  robot: { channels: [
    { gain: 0, cut: 38, squeeze: tight() }, { gain: 0, cut: 160 }, { gain: -3, cut: 900 }], master: { drive: 2 } },
  dusty: { channels: [
    { gain: 2, cut: 42, crunch: { rate: 18000, bits: 9, top: 2600 }, drive: [6, 0.4, 0.8], eq: [['low', 60, -3], ['bell', 110, 4, 0.8]], squeeze: tight(-16, 4), room: -24 },
    { gain: 9, cut: 120, crunch: { rate: 18000, bits: 9, top: 5600 }, drive: [5, 0.3, 0.8], eq: [['bell', 420, 3, 0.7], ['bell', 3400, -6, 0.5]], squeeze: tight(-16, 4), room: -11 },
    { gain: 9, cut: 500, crunch: { rate: 18000, bits: 8, top: 5800 }, room: -16 }], room: { time: 0.35, dark: 3500, high: 5000 }, master: { drive: 5, eq: [['top', 8500, 0, 0.6]], glue: { thr: -19, ratio: 3, gain: 3 } } },
  organbox: { channels: [
    { gain: 1, cut: 45, room: -20 }, { gain: 0, cut: 130, room: -14 }, { gain: -4, cut: 900, room: -18 }], room: { size: 0.3, time: 0.25, dark: 3500 }, master: { drive: 4, eq: [['bell', 350, 2, 0.6], ['top', 8000, 0, 0.6]] } },
  club: { channels: [
    { gain: -1, cut: 32, eq: [['bell', 105, 2, 0.8]], squeeze: tight() },
    { gain: 0, cut: 220, eq: [['bell', 3800, -3, 0.6]], squeeze: tight(-16), room: -11, hall: -16 },
    { gain: -7, cut: 1500, room: -18, duck: { by: 0, db: 6, ms: 110 } }], hall: { time: 1.2 }, master: { drive: 3 } },
  machine: { channels: [
    { gain: -1, cut: 32, eq: [['bell', 140, 2, 0.7], ['bell', 900, 2, 0.6]], squeeze: tight() },
    { gain: -1, cut: 200, squeeze: tight(), room: -14, hall: -9 },
    { gain: -9, cut: 1500, hall: -20, duck: { by: 0, db: 7, ms: 80 } }], hall: { time: 2.6, dark: 2800, size: 1.4 }, master: { drive: 6 } },
  computer: { channels: [
    { gain: 0, cut: 45, crunch: { rate: 27000, bits: 8, top: 9000 }, squeeze: tight(), room: -14 },
    { gain: -4, cut: 110, crunch: { rate: 27000, bits: 8, top: 7000 }, eq: [['bell', 3800, -3, 0.6]], squeeze: tight(-16, 4), room: -9 },
    { gain: -3, cut: 900, crunch: { rate: 24000, bits: 7, top: 8500 }, room: -20 }], room: { size: 0.8, time: 0.7, dark: 4500 }, master: { drive: 3 } },
  island: { channels: [
    { gain: 0, cut: 40, squeeze: tight() }, { gain: -4, cut: 130, squeeze: tight(-16), room: -13, echo: -20 }, { gain: -5, cut: 1200, room: -18 }], echo: { time: 0.459, right: 0.667, again: 0.35 }, master: { drive: 3 } },
  breaks: { channels: [
    { gain: 0, level: 5, cut: 62, drive: [10, 0.25, 0.95], eq: [['low', 70, -3], ['bell', 2800, 9, 0.6]], squeeze: { ...tight(-18, 4), attack: 1, mix: 0.7 }, room: -13 },
    { gain: 0, level: 6, cut: 130, drive: [13, 0.2, 1], eq: [['bell', 230, 3, 0.8], ['high', 6000, -3]], squeeze: { ...tight(-20, 5), attack: 0.6, mix: 0.7 }, room: -9 },
    { gain: 1, cut: 1200, eq: [['high', 8000, 7]], squeeze: tight(-20, 4), room: -14 }], room: { size: 0.6, time: 0.5, dark: 5500 }, master: { drive: 9, glue: { thr: -20, ratio: 3, gain: 3, attack: 12, release: 90 } } },
  scrapyard: { channels: [
    { gain: -3, cut: 28, eq: [['low', 60, -3]], squeeze: tight(), hall: -12 }, { gain: -4, cut: 90, squeeze: tight(), room: -12, hall: -7 }, { gain: 1, cut: 300, eq: [['bell', 3600, -3, 0.6]], hall: -10 }], hall: { size: 1.7, time: 3.6, dark: 2200, high: 4500, low: 120, wait: 35 }, master: { drive: 6 } },
});
