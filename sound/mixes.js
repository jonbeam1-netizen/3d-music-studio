// How each version stands on the desk (dsp/desk.js), and how its knobs are set. Plain data, all [E]: starting
// points from usual studio habits (HANDOFF item 16, reference/SOUND-ENGINES.md), to be tuned by Jon's ears.
// Drum channels are 0 kick and toms, 1 snare and clap, 2 metal.

export const DRUM_LOOKS = {
  boomyA: { channels: [
    { gain: -5, cut: 30, drive: [7, 0.3, 0.6], eq: [['low', 66, -4.5], ['bell', 115, 2.5, 0.8], ['bell', 750, 3, 0.6], ['bell', 3000, 4, 0.8]], squeeze: { thr: -14, ratio: 3, attack: 14, release: 110, gain: 3, mix: 0.6 }, room: -26 },
    { gain: -3, cut: 110, drive: [4, 0.1, 0.7], eq: [['bell', 1400, 3, 0.6]], squeeze: { thr: -14, ratio: 3, attack: 8, release: 90, gain: 4, mix: 0.6 }, width: 0.16, level: 1, room: -10, hall: -22 },
    { gain: -13, cut: 400, eq: [['bell', 6000, 2, 0.7]], width: 0.35, room: -15, hall: -28 }], master: { eq: [['bell', 3000, 3, 0.7]] } },
  boomyB: { channels: [
    { gain: -4, cut: 32, drive: [11, 0.35, 0.85], eq: [['low', 68, -4.5], ['bell', 125, 2, 0.8], ['bell', 900, 3, 0.6], ['bell', 3200, 5, 0.8]], squeeze: { thr: -17, ratio: 5, attack: 9, release: 70, gain: 5, mix: 0.75 }, room: -22 },
    { gain: -4, cut: 130, drive: [10, 0.25, 0.9], eq: [['bell', 1500, 3, 0.6]], squeeze: { thr: -18, ratio: 6, attack: 4, release: 60, gain: 6, mix: 0.7 }, width: 0.25, level: -1, room: -8 },
    { gain: -12, cut: 500, drive: [9, 0.15, 0.8], eq: [['bell', 5000, 2, 0.7]], width: 0.35, level: -1, room: -13 }], room: { size: 0.36, time: 0.3, dark: 8000 }, master: { eq: [['bell', 3000, 3, 0.7]], drive: 5, glue: { ratio: 3, attack: 15, release: 110, gain: 3 } } },
  boomyC: { channels: [
    { gain: -5, cut: 27, drive: [8, 0.4, 0.75], eq: [['low', 62, -4], ['bell', 105, 2.5, 0.8], ['bell', 600, 3, 0.6], ['bell', 1900, 4, 0.7]], squeeze: { thr: -15, ratio: 3, attack: 18, release: 160, gain: 3, mix: 0.6 }, room: -18, hall: -26 },
    { gain: -4, cut: 120, drive: [5, 0.2, 0.7], eq: [['bell', 1300, 2.5, 0.6]], squeeze: { thr: -15, ratio: 3, attack: 10, release: 140, gain: 4, mix: 0.6 }, width: 0.4, room: -8, hall: -9, echo: -18 },
    { gain: -14, cut: 350, drive: [6, 0.1, 0.6], width: 0.6, room: -12, hall: -17, echo: -15 }], hall: { time: 2.4 }, echo: { time: 0.5, right: 0.75, again: 0.35, hall: 0.4 }, master: { eq: [['bell', 3000, 3, 0.7]], drive: 3 } },
  boomyD: { channels: [
    { gain: 1, cut: 30, drive: [11, 0.4, 0.75], eq: [['low', 66, -6.5], ['bell', 115, 2.5, 0.8], ['bell', 700, 3, 0.6], ['bell', 2800, 5, 0.8]], squeeze: { thr: -15, ratio: 3, attack: 14, release: 110, gain: 3, mix: 0.6 }, room: -26 },
    { gain: 6, cut: 110, drive: [4, 0.1, 0.6], eq: [['bell', 1300, 2, 0.6], ['bell', 6000, -4, 0.7]], squeeze: { thr: -14, ratio: 3, attack: 7, release: 90, gain: 4, mix: 0.6 }, width: 0.35, level: 0, room: -10, hall: -18 },
    { gain: 10, cut: 400, width: 0.4, room: -15, hall: -26 }], master: { eq: [['bell', 3000, 3, 0.7]], drive: 3 } },
  punchyA: { channels: [
    { gain: -5, cut: 32, drive: [6, 0.2, 0.6], eq: [['low', 60, -2], ['bell', 110, 2, 0.8], ['bell', 330, -2, 0.9], ['bell', 1200, 3, 0.6], ['bell', 3600, 4, 0.8]], squeeze: { thr: -14, ratio: 3, attack: 14, release: 80, gain: 3, mix: 0.6 }, room: -26 },
    { gain: -3, cut: 140, drive: [4, 0.1, 0.7], eq: [['bell', 1500, 3, 0.6]], squeeze: { thr: -14, ratio: 3, attack: 6, release: 80, gain: 4, mix: 0.6 }, width: 0.18, level: 1, room: -10, hall: -24 },
    { gain: -11, cut: 450, width: 0.2, room: -16 }], room: { size: 0.34, time: 0.32 }, master: { eq: [['bell', 3000, 3, 0.7]] } },
  punchyB: { channels: [
    { gain: -4, cut: 34, drive: [11, 0.3, 0.85], eq: [['low', 66, -4], ['bell', 120, 2, 0.8], ['bell', 900, 3, 0.6], ['bell', 3500, 4, 0.7]], squeeze: { thr: -17, ratio: 5, attack: 8, release: 60, gain: 5, mix: 0.7 }, room: -20 },
    { gain: -4, cut: 150, drive: [10, 0.25, 0.9], eq: [['bell', 1600, 3, 0.6]], squeeze: { thr: -18, ratio: 6, attack: 3, release: 55, gain: 6, mix: 0.7 }, width: 0.25, level: -1, room: -8 },
    { gain: -7, cut: 400, drive: [10, 0.15, 0.85], squeeze: { thr: -22, ratio: 4, attack: 4, release: 70, gain: 3, mix: 0.6 }, width: 0.3, level: -4, room: -13, duck: { by: 0, db: 5, ms: 90 } }], room: { size: 0.4, time: 0.36, dark: 8000 }, master: { eq: [['bell', 3000, 3, 0.7]], drive: 5, glue: { ratio: 3, attack: 12, release: 100, gain: 3 } } },
  punchyC: { channels: [
    { gain: -5, cut: 28, drive: [8, 0.4, 0.75], eq: [['low', 55, -2], ['bell', 100, 2, 0.8], ['bell', 800, 3, 0.6], ['bell', 2300, 4, 0.7]], squeeze: { thr: -15, ratio: 3, attack: 14, release: 100, gain: 3, mix: 0.6 }, room: -16, hall: -20 },
    { gain: -4, cut: 130, drive: [4, 0.15, 0.6], eq: [['bell', 1300, 2.5, 0.6]], squeeze: { thr: -15, ratio: 3, attack: 8, release: 120, gain: 4, mix: 0.6 }, width: 0.4, level: 1, room: -8, hall: -8, echo: -15 },
    { gain: -13, cut: 350, width: 0.4, room: -12, hall: -17, echo: -18, duck: { by: 0, db: 3, ms: 110 } }], hall: { time: 2.6, size: 1.4, dark: 4200 }, echo: { time: 0.357, right: 1, again: 0.35, hall: 0.5 }, master: { eq: [['bell', 3000, 3, 0.7]], drive: 3 } },
};

export const SYNTH_LOOKS = {
  acidA: { knobs: { cutoff: 0.32, resonance: 0.8, amount: 0.58, decay: 0.42, accent: 0.75, wave: 0, push: 0.45, bite: 0.45, volume: 0.9 },
    channels: [{ gain: 6, cut: 50, drive: [6, 0.2, 0.6], eq: [['low', 150, -5], ['bell', 1600, 2, 0.6], ['high', 4500, 6]], squeeze: { thr: -14, ratio: 3, attack: 12, release: 90, gain: 3, mix: 0.6 }, width: 0.35, room: -12, hall: -24 }], master: {} },
  acidB: { knobs: { cutoff: 0.4, resonance: 0.86, amount: 0.62, decay: 0.38, accent: 0.85, wave: 1, push: 0.75, bite: 0.7, volume: 0.9 },
    channels: [{ gain: 6, cut: 190, pre: [['bell', 1500, 10, 0.5]], drive: [26, 0.35, 0.95], eq: [['low', 160, 4], ['bell', 2400, 3, 0.7], ['high', 4000, 4], ['top', 9000, 0, 0.7]], squeeze: { thr: -14, ratio: 4, attack: 8, release: 80, gain: 3, mix: 0.7 }, width: 0.35, room: -11 }], master: { drive: 4 } },
  acidC: { knobs: { cutoff: 0.34, resonance: 0.9, amount: 0.62, decay: 0.6, accent: 0.8, wave: 0, push: 0.5, bite: 0.45, volume: 0.9 },
    channels: [{ gain: 6, cut: 90, drive: [9, 0.25, 0.7], eq: [['low', 160, -5], ['bell', 1600, 2, 0.6], ['high', 4500, 6]], squeeze: { thr: -14, ratio: 3, attack: 10, release: 90, gain: 3, mix: 0.6 }, width: 0.35, room: -15, hall: -15, echo: -6 }], echo: { time: 0.346, right: 1, again: 0.48, low: 500, high: 5000, hall: 0.35 }, hall: { time: 2.6 }, master: { drive: 3 } },
  bassA: { knobs: { range1: 2, range2: 2, range3: 1, wave1: 2, wave2: 2, wave3: 3, level1: 0.8, level2: 0.75, level3: 0.5, tune2: 0.05, tune3: -0.04, cutoff: 0.56, resonance: 0.3, amount: 0.74, decay: 0.44, sustain: 0.32, loudDecay: 0.6, loudSustain: 0.75, drive: 0.55, drift: 0.25, apart: 0.5, touch: 0.7, warm: 0.5, body: 0.5, volume: 0.85 },
    channels: [{ gain: 0, cut: 35, drive: [10, 0.3, 0.65], eq: [['low', 60, -2], ['bell', 240, -2, 0.9], ['bell', 1500, 3, 0.6], ['bell', 2600, 3, 0.7], ['high', 3500, 9]], squeeze: { thr: -14, ratio: 4, attack: 15, release: 100, gain: 3, mix: 0.7 }, width: 0.22, room: -15 }], master: { drive: 3 } },
  bassB: { knobs: { range1: 2, range2: 3, range3: 1, wave1: 2, wave2: 4, wave3: 2, level1: 0.9, level2: 0.6, level3: 0.55, tune2: 0.08, tune3: -0.07, cutoff: 0.6, resonance: 0.46, amount: 0.72, decay: 0.38, sustain: 0.28, loudDecay: 0.6, loudSustain: 0.75, drive: 0.75, drift: 0.3, apart: 0.8, touch: 0.8, warm: 0.6, body: 0.5, volume: 0.8 }, double: [0.65, 5],
    channels: [{ gain: 0, cut: 35, drive: [14, 0.35, 0.75], eq: [['low', 65, -2], ['bell', 320, -2, 0.8], ['bell', 2000, 2, 0.6], ['bell', 2600, 3, 0.7], ['high', 3500, 7]], squeeze: { thr: -15, ratio: 4, attack: 12, release: 90, gain: 3, mix: 0.7 }, keep: 1, room: -14, hall: -26 }], master: { drive: 4 } },
  leadA: { knobs: { range1: 3, range2: 3, range3: 2, wave1: 2, wave2: 2, wave3: 3, level1: 0.8, level2: 0.7, level3: 0.35, tune2: 0.07, tune3: -0.06, glide: 0.4, cutoff: 0.63, resonance: 0.3, amount: 0.42, attack: 0.15, decay: 0.55, sustain: 0.6, track: 2, loudAttack: 0.2, loudDecay: 0.6, loudSustain: 0.85, release: 1, drive: 0.45, drift: 0.3, apart: 0.6, touch: 0.5, warm: 0.4, body: 0.5, wheelPitch: 1, volume: 0.75 },
    channels: [{ gain: 3, cut: 110, drive: [5, 0.2, 0.6], eq: [['bell', 350, -1.5, 0.8], ['bell', 2600, 2, 0.8], ['high', 5500, 5]], squeeze: { thr: -14, ratio: 3, attack: 12, release: 120, gain: 3, mix: 0.7 }, width: 0.3, room: -14, hall: -14, echo: -12 }], echo: { time: 0.489, right: 0.667, again: 0.36, hall: 0.4 }, master: {} },
  leadB: { knobs: { range1: 3, range2: 4, range3: 3, wave1: 2, wave2: 4, wave3: 2, level1: 0.9, level2: 0.45, level3: 0.8, tune2: 0.05, tune3: 0.11, glide: 0.33, cutoff: 0.68, resonance: 0.4, amount: 0.48, attack: 0.05, decay: 0.5, sustain: 0.65, track: 2, loudAttack: 0.12, loudDecay: 0.6, loudSustain: 0.9, release: 1, drive: 0.75, drift: 0.35, apart: 1, touch: 0.6, warm: 0.6, body: 0.5, wheelPitch: 1, volume: 0.7 }, double: [0.6, 7],
    channels: [{ gain: 3, cut: 130, drive: [9, 0.25, 0.7], eq: [['bell', 220, 2, 0.8], ['high', 6000, 4]], squeeze: { thr: -14, ratio: 3, attack: 10, release: 120, gain: 3, mix: 0.7 }, keep: 1, room: -13, hall: -10, echo: -10 }], echo: { time: 0.326, right: 1.5, again: 0.42, hall: 0.5 }, hall: { time: 2.6 }, master: { drive: 3 } },
  padA: { knobs: { range: 1, saw: 1, pulse: 1, width: 0.5, rate: 0.12, sub: 0.3, lowCut: 1, cutoff: 0.74, resonance: 0.12, amount: 0.12, track: 0.5, attack: 0.36, decay: 0.55, sustain: 0.8, release: 0.5, chorus: 1, touch: 0.3, uneven: 0.6, filterWobble: 0.04, volume: 0.75 },
    channels: [{ gain: 1, cut: 85, eq: [['bell', 280, -2.5, 0.8], ['high', 5000, 5]], squeeze: { thr: -16, ratio: 2, attack: 25, release: 200, gain: 2, mix: 0.7 }, keep: 1, room: -18, hall: -13 }], master: {} },
  padB: { knobs: { range: 1, saw: 1, pulse: 1, width: 0.75, rate: 0.3, sub: 0.15, lowCut: 2, cutoff: 0.8, resonance: 0.08, amount: 0.1, track: 0.5, attack: 0.42, decay: 0.5, sustain: 0.9, release: 0.55, chorus: 2, touch: 0.25, uneven: 1, noise: 0.08, volume: 0.75 }, double: [0.45, 7],
    channels: [{ gain: 0, cut: 100, drive: [3, 0.1, 0.5], eq: [['bell', 350, -2.5, 0.8], ['high', 6000, 5]], squeeze: { thr: -16, ratio: 2, attack: 25, release: 200, gain: 2, mix: 0.7 }, keep: 0.9, room: -18, hall: -6 }], hall: { time: 3.2, size: 1.45, dark: 5200 }, master: {} },
  pluckA: { knobs: { range: 1, saw: 1, pulse: 0, sub: 0.25, lowCut: 1, cutoff: 0.54, resonance: 0.22, amount: 0.42, track: 0.5, attack: 0, decay: 0.36, sustain: 0.08, release: 0.3, chorus: 1, touch: 0.6, uneven: 0.6, volume: 0.85 },
    channels: [{ gain: 3, cut: 75, drive: [6, 0.15, 0.6], eq: [['bell', 300, -2, 0.8], ['high', 5000, 5]], squeeze: { thr: -16, ratio: 4, attack: 8, release: 110, gain: 4, mix: 0.7 }, keep: 0.9, room: -13, hall: -20, echo: -20 }], echo: { time: 0.375, right: 1, again: 0.3 }, master: { drive: 4 } },
  pluckB: { knobs: { range: 1, saw: 1, pulse: 1, width: 0.6, widthBy: 1, sub: 0.35, lowCut: 1, cutoff: 0.48, resonance: 0.42, amount: 0.46, track: 0.6, attack: 0, decay: 0.42, sustain: 0.05, release: 0.42, chorus: 2, touch: 0.7, uneven: 0.9, volume: 0.85 }, double: [0.4, 6],
    channels: [{ gain: 3, cut: 85, drive: [7, 0.15, 0.6], eq: [['bell', 320, -2, 0.8], ['high', 6000, 3]], squeeze: { thr: -16, ratio: 4, attack: 7, release: 100, gain: 4, mix: 0.7 }, keep: 0.8, room: -13, hall: -13, echo: -10 }], echo: { time: 0.375, right: 0.667, again: 0.42, hall: 0.5 }, master: { drive: 4 } },
};

/** Everything together. Channels: 0 kick, 1 snare, 2 metal, 3 to 5 the same of the second drum machine, 6 bass, 7 acid, 8 chords, 9 pad or keys, 10 lead. */
const duck = (d, ms) => ({ by: 0, db: d, ms });
export const SONG_LOOKS = {
  fast: { channels: [
    { ...DRUM_LOOKS.punchyA.channels[0], level: 0 }, { ...DRUM_LOOKS.punchyA.channels[1], level: 0 }, { ...DRUM_LOOKS.punchyA.channels[2], level: -1 },
    { level: -8 }, { cut: 200, level: -7, width: 0.2, room: -10, hall: -18, echo: -16 }, { cut: 500, level: -12, width: 0.4, room: -14 },
    { ...SYNTH_LOOKS.bassA.channels[0], level: 0, duck: duck(6, 90) },
    { ...SYNTH_LOOKS.acidA.channels[0], cut: 170, level: -6, pan: 0.15, echo: -11, duck: duck(3, 90) },
    { ...SYNTH_LOOKS.pluckA.channels[0], cut: 160, level: -3, duck: duck(3, 110) },
    { ...SYNTH_LOOKS.padA.channels[0], cut: 220, level: -8, duck: duck(6, 160) },
    { ...SYNTH_LOOKS.leadA.channels[0], cut: 200, level: -8, echo: -12, hall: -14 }],
    echo: { time: 0.381, right: 1, again: 0.36, hall: 0.4 }, hall: { time: 2 }, master: { drive: 3, glue: { thr: -17, ratio: 2, attack: 25, release: 140, gain: 2 }, eq: [['high', 9000, 1.5]] } },
  slow: { channels: [
    { ...DRUM_LOOKS.boomyA.channels[0], level: 0 }, { ...DRUM_LOOKS.boomyA.channels[1], level: 0 }, { ...DRUM_LOOKS.boomyA.channels[2], level: -1 },
    { level: -9 }, { cut: 200, level: -6, width: 0.3, room: -10, echo: -14 }, { cut: 500, level: -13, width: 0.3, room: -14 },
    { ...SYNTH_LOOKS.bassB.channels[0], level: 1, duck: duck(7, 140) },
    { ...SYNTH_LOOKS.acidC.channels[0], cut: 200, level: -7, pan: -0.2, duck: duck(3, 120) },
    { ...SYNTH_LOOKS.pluckB.channels[0], cut: 260, level: -4, echo: -9 },
    { ...SYNTH_LOOKS.padB.channels[0], cut: 200, level: -5, duck: duck(4, 200) },
    { ...SYNTH_LOOKS.leadB.channels[0], cut: 220, level: -8 }],
    echo: { time: 0.489, right: 0.667, again: 0.38, hall: 0.5 }, hall: { time: 2.8 }, master: { drive: 3, glue: { thr: -17, ratio: 2, attack: 30, release: 180, gain: 2 }, eq: [['high', 9000, 1.5]] } },
};
