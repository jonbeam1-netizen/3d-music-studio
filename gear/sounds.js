// More starting sounds of our own, next to the ones that come with each sound (sound/gear/*.js).
/** Six tones in short: [times the note, level, four speeds, four levels, what is unusual]. */
const glass = (name, main, tones) => {
  const params = { ...main };
  tones.forEach(([ratio, level, speeds, levels, more = {}], i) => { const p = `op${i + 1}.`; params[p + 'ratio'] = ratio; params[p + 'level'] = level; speeds.forEach((v, j) => { params[p + 'rate' + (j + 1)] = v; }); levels.forEach((v, j) => { params[p + 'level' + (j + 1)] = v; }); for (const k in more) params[p + k] = more[k]; });
  return { name, params };
};
const SING = [99, 96, 94, 0], FADE = [99, 78, 0, 0], TICK = [99, 30, 0, 0];
export const MORE = {
  glassKeys: [
    glass('Open Window Flute', { algorithm: 4, feedback: 3, vibrato: 0.14, speed: 0.58, delay: 0.45, volume: 0.93 }, [[1, 97, [66, 50, 40, 62], SING, { touch: 2 }], [1, 46, [62, 40, 36, 60], [99, 80, 70, 0], { touch: 4 }], [2, 74, [70, 52, 40, 64], SING, { touch: 3 }], [1, 40, [72, 44, 40, 60], [99, 70, 60, 0], {}], [1, 60, [88, 66, 50, 70], [99, 40, 20, 0], { touch: 4 }], [5.65, 70, [90, 70, 50, 70], [99, 60, 40, 0], {}]]),
    glass('Biscuit Tin Island', { algorithm: 4, feedback: 2, volume: 0.85 }, [[1, 98, [97, 38, 30, 58], FADE, { touch: 2, quicker: 2 }], [1.41, 66, [98, 46, 34, 58], [99, 66, 0, 0], { touch: 5 }], [2, 88, [96, 40, 30, 58], FADE, { detune: 3, touch: 3 }], [3, 58, [98, 52, 36, 58], [99, 50, 0, 0], { touch: 5 }], [3, 72, [97, 48, 34, 58], FADE, { touch: 4 }], [4.24, 60, [99, 56, 40, 60], TICK, { touch: 5 }]]),
    glass('Kite String Harp', { algorithm: 2, feedback: 2, volume: 0.61 }, [[1, 98, [98, 36, 26, 52], FADE, { touch: 2, quicker: 3 }], [2, 62, [99, 46, 32, 56], [99, 62, 0, 0], { touch: 5, high: 30 }], [3, 52, [99, 60, 40, 60], TICK, { touch: 5 }], [1, 90, [97, 40, 28, 52], FADE, { detune: -3, touch: 3, quicker: 3 }], [4, 50, [99, 56, 36, 60], TICK, { touch: 6 }], [1, 50, [99, 60, 40, 60], TICK, {}]]),
    glass('Attic Strings', { algorithm: 1, feedback: 6, vibrato: 0.13, speed: 0.55, delay: 0.4, volume: 0.60 }, [[1, 95, [54, 44, 36, 48], SING, { detune: -4, touch: 1 }], [1, 72, [50, 40, 34, 48], [99, 92, 86, 0], { touch: 2, high: 28 }], [1, 95, [50, 44, 36, 48], SING, { detune: 4, touch: 1 }], [1, 70, [52, 40, 34, 48], [99, 92, 88, 0], { touch: 2, high: 28 }], [2, 56, [48, 40, 34, 48], [99, 90, 84, 0], {}], [1, 60, [54, 40, 34, 48], [99, 90, 84, 0], {}]]),
    glass('Wind Up Ballerina', { algorithm: 31, feedback: 0, octave: 3, volume: 0.95 }, [[1, 99, [98, 40, 30, 48], [99, 86, 0, 0], { touch: 2 }], [4, 88, [98, 54, 40, 52], [99, 60, 0, 0], { touch: 4 }], [8, 62, [99, 64, 46, 56], TICK, { touch: 5 }], [13, 48, [99, 72, 54, 60], TICK, { touch: 5 }], [2, 78, [98, 48, 34, 50], FADE, { detune: 4 }], [1, 92, [97, 44, 34, 48], FADE, { detune: -5 }]]),
    glass('Robot In Love', { algorithm: 4, feedback: 0, vibrato: 0.34, speed: 0.62, delay: 0.3, volume: 0.84 }, [[1, 98, [58, 50, 40, 58], SING, { touch: 1 }], [1, 24, [60, 40, 40, 58], SING, {}], [2, 60, [54, 50, 40, 58], SING, {}], [1, 20, [60, 40, 40, 58], SING, {}], [4, 34, [50, 50, 40, 58], SING, {}], [1, 20, [60, 40, 40, 58], SING, {}]]),
    glass('Temple Under The Sea', { algorithm: 6, feedback: 3, volume: 0.61, tremolo: 0.14, speed: 0.4 }, [[1, 96, [90, 26, 16, 28], [99, 84, 0, 0], { touch: 2 }], [1.41, 80, [84, 28, 18, 28], [99, 80, 0, 0], { touch: 3 }], [0.5, 94, [86, 24, 16, 28], [99, 84, 0, 0], { touch: 2 }], [2.4, 74, [70, 30, 20, 28], [99, 76, 0, 0], { touch: 4 }], [0.78, 70, [76, 28, 18, 28], [99, 76, 0, 0], {}], [3.46, 58, [80, 36, 26, 30], [99, 60, 0, 0], {}]]),
    glass('Knitting Needles', { algorithm: 1, feedback: 7, volume: 0.98 }, [[1, 98, [99, 52, 40, 78], [99, 72, 0, 0], { touch: 3, quicker: 2 }], [3, 80, [99, 56, 42, 76], [99, 66, 20, 0], { touch: 5, high: 20 }], [0.5, 92, [99, 54, 40, 78], [99, 74, 0, 0], { touch: 3 }], [4, 76, [99, 60, 42, 76], [99, 60, 10, 0], { touch: 5, high: 25 }], [1, 60, [99, 60, 44, 76], TICK, { touch: 4 }], [7, 58, [99, 70, 50, 76], TICK, { touch: 6 }]]),
  ],
  chordSynth: [
    { name: 'Lighthouse Pad', params: { saw: 1, pulse: 1, width: 0.45, sub: 0.2, cutoff: 0.36, resonance: 0.3, amount: 0.3, attack: 0.62, decay: 0.7, sustain: 0.6, release: 0.62, rate: 0.18, filterWobble: 0.10, chorus: 2, volume: 0.84 } },
    { name: 'Rubber Raindrops', params: { saw: 0, pulse: 1, width: 0.1, widthBy: 1, sub: 0.35, cutoff: 0.26, resonance: 0.58, amount: 0.50, attack: 0, decay: 0.30, sustain: 0, release: 0.30, track: 0.8, chorus: 1, volume: 0.99 } },
    { name: 'Garage Stab', params: { saw: 1, pulse: 1, width: 0.3, widthBy: 1, sub: 0.45, cutoff: 0.52, resonance: 0.22, amount: 0.45, attack: 0, decay: 0.42, sustain: 0.15, release: 0.20, chorus: 1, volume: 0.93 } },
    { name: 'Tin Roof Harpsichord', params: { saw: 1, pulse: 1, width: 0.85, widthBy: 1, sub: 0.1, lowCut: 2, cutoff: 0.80, resonance: 0.12, amount: 0.25, attack: 0, decay: 0.55, sustain: 0.05, release: 0.28, track: 0.7, chorus: 1, volume: 0.96 } },
    { name: 'Foggy Choir', params: { saw: 0, pulse: 1, width: 0.55, sub: 0.15, noise: 0.05, cutoff: 0.46, resonance: 0.52, amount: 0.06, attack: 0.46, decay: 0.6, sustain: 0.85, release: 0.50, rate: 0.42, delay: 0.3, pitchWobble: 0.05, chorus: 3, volume: 0.57 } },
    { name: 'Moon Landing', params: { saw: 1, pulse: 0, sub: 0.1, cutoff: 0.72, resonance: 0.40, amount: -0.25, attack: 0.35, decay: 0.75, sustain: 0.8, release: 0.68, rate: 0.55, filterWobble: 0.16, chorus: 2, volume: 0.69 } },
  ],
  fatSynth: [
    { name: 'Velvet Hammer', params: { range1: 2, range2: 2, range3: 1, wave1: 3, wave2: 2, wave3: 3, level1: 0.7, level2: 0.6, level3: 0.7, tune2: 0.07, cutoff: 0.20, resonance: 0.30, amount: 0.72, decay: 0.28, sustain: 0.05, loudDecay: 0.42, loudSustain: 0.45, drive: 0.45, volume: 0.90 } },
    { name: 'Glass Marble', params: { range1: 4, range2: 4, range3: 3, wave1: 0, wave2: 5, wave3: 0, level1: 0.8, level2: 0.25, level3: 0.5, tune2: 7, cutoff: 0.50, resonance: 0.55, amount: 0.45, decay: 0.22, sustain: 0, track: 3, loudDecay: 0.40, loudSustain: 0.05, release: 1, volume: 0.99 } },
    { name: 'Marching Trombone', params: { range1: 2, range2: 2, range3: 3, wave1: 2, wave2: 2, wave3: 2, level3: 0.25, tune2: 0.05, glide: 0.22, cutoff: 0.26, resonance: 0.12, amount: 0.50, attack: 0.28, decay: 0.55, sustain: 0.55, loudAttack: 0.18, loudSustain: 0.9, wheel: 0.06, volume: 0.81 } },
    { name: 'Five Up Lead', params: { range1: 3, range2: 3, range3: 2, wave1: 3, wave2: 3, wave3: 2, tune2: 7, tune3: 0.06, level2: 0.55, level3: 0.5, glide: 0.30, cutoff: 0.58, resonance: 0.25, amount: 0.30, decay: 0.55, sustain: 0.6, track: 2, drive: 0.5, loudSustain: 0.9, volume: 0.50 } },
    { name: 'Submarine Door', params: { range1: 1, range2: 1, range3: 1, wave1: 2, wave2: 3, wave3: 0, level1: 0.9, level2: 0.7, level3: 0.8, tune2: 0.10, cutoff: 0.22, resonance: 0.62, amount: 0.40, attack: 0.10, decay: 0.72, sustain: 0.1, loudSustain: 0.9, release: 1, drive: 0.6, volume: 0.68 } },
    { name: 'Wobbly Accordion', params: { range1: 3, range2: 3, range3: 3, wave1: 5, wave2: 5, wave3: 4, tune2: 0.12, tune3: -0.12, level3: 0.6, cutoff: 0.70, resonance: 0.1, amount: 0.05, wheel: 0.10, loudAttack: 0.2, loudSustain: 1, volume: 0.43 } },
  ],
  glowSynth: [
    { name: 'Coal Cellar', params: { range1: 0, range2: 0, wave1: 0.66, wave2: 0.66, tune2: 0.12, cutoff: 0.29, resonance: 0.45, amount: 0.55, decay: 0.45, sustain: 0.05, overload: 0.55, loudDecay: 0.5, loudSustain: 0.55, volume: 0.96 } },
    { name: 'Fifth Lantern', params: { range1: 1, range2: 1, wave1: 0.33, wave2: 0.33, tune2: 7, glide: 0.30, cutoff: 0.55, resonance: 0.2, amount: 0.3, decay: 0.6, sustain: 0.5, target: 0, source: 0, rate: 0.62, wobble: 0.05, overload: 0.3, volume: 0.69 } },
    { name: 'Morse Lamp', params: { range1: 1, range2: 0, wave1: 0.66, wave2: 0.5, cutoff: 0.30, resonance: 0.35, target: 2, source: 1, rate: 0.72, wobble: 0.55, amount: 0.1, loudSustain: 1, volume: 0.80 } },
    { name: 'Copper Harp', params: { range1: 1, range2: 1, wave1: 0.45, wave2: 0.2, tune2: 0.08, cutoff: 0.48, resonance: 0.3, amount: 0.50, decay: 0.55, sustain: 0.05, release: 0.45, loudDecay: 0.62, loudSustain: 0.05, loudRelease: 0.5, again: 1, volume: 0.99 } },
    { name: 'Startled Cat', params: { range1: 1, range2: 1, wave1: 0.33, wave2: 0.36, level1: 0.2, level2: 0.9, sync: 1, tune2: 5, source: 4, target: 1, wobble: 0.6, attack: 0.25, decay: 0.55, sustain: 0.4, cutoff: 0.70, resonance: 0.2, glide: 0.2, volume: 0.90 } },
    { name: 'Evening Tide', params: { range1: 0, range2: 1, wave1: 0.2, wave2: 0.4, tune2: 0.06, slope: 1, cutoff: 0.30, resonance: 0.35, amount: 0.05, target: 2, source: 0, rate: 0.18, wobble: 0.30, loudAttack: 0.5, loudRelease: 0.62, volume: 0.99 } },
  ],
  acidBox: [
    { name: 'Gravel Smile', params: { cutoff: 0.20, resonance: 0.95, amount: 0.75, decay: 0.55, accent: 0.8, wave: 0, volume: 0.83 } },
    { name: 'Wooden Spoon', params: { cutoff: 0.38, resonance: 0.30, amount: 0.65, decay: 0.12, accent: 0.6, wave: 1, volume: 0.73 } },
    { name: 'Neon Mosquito', params: { cutoff: 0.70, resonance: 0.92, amount: 0.35, decay: 0.30, accent: 0.7, wave: 1, volume: 0.70 } },
  ],
};
