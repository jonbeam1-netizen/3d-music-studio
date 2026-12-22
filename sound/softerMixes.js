// Round 2 of the synths and songs, after Jon found some high sounds piercing (HANDOFF item 18): the same
// machines as in mixes.js with rounder settings. Filters open less and whistle less, notes start softer, the
// lead's second voice no longer sits an octave up, and the desk dips the sharp range (2.5 to 6 kHz) where
// round 1 lifted it. mixes.js is unchanged. All [E].
import { SONG_LOOKS, SYNTH_LOOKS } from './mixes.js';
import { KIT_LOOKS } from './kitMixes.js';

const from = (name, knobs, channel, rest = {}) => { const s = SYNTH_LOOKS[name]; return { ...s, knobs: { ...s.knobs, ...knobs }, channels: [{ ...s.channels[0], ...channel }], ...rest }; };
export const SOFTER_LOOKS = Object.freeze({
  pluckC: from('pluckA', { cutoff: 0.53, resonance: 0.08, amount: 0.41, attack: 0.02, decay: 0.42, sustain: 0.12, sub: 0.4 }, { eq: [['bell', 300, -1, 0.8], ['bell', 3300, -2, 0.6], ['top', 11000, 0, 0.6]] }),
  pluckD: from('pluckB', { cutoff: 0.5, resonance: 0.18, amount: 0.42, attack: 0.02, decay: 0.46 }, { eq: [['bell', 320, -1, 0.8], ['bell', 3300, -2, 0.6], ['top', 10000, 0, 0.6]] }),
  leadC: from('leadB', { range2: 3, range3: 2, level2: 0.55, level3: 0.6, tune2: 0.12, tune3: -0.09, cutoff: 0.68, resonance: 0.1, amount: 0.42, attack: 0.1, loudAttack: 0.18 }, { drive: [6, 0.3, 0.6], eq: [['bell', 240, 2, 0.8], ['bell', 3100, -2, 0.6], ['top', 10000, 0, 0.6]] }),
  leadD: from('leadA', { cutoff: 0.65, resonance: 0.08, amount: 0.4, tune2: 0.11, tune3: -0.09 }, { eq: [['bell', 350, -1, 0.8], ['bell', 2800, -2, 0.6], ['top', 9000, 0, 0.6]] }),
  padC: from('padA', { cutoff: 0.66, resonance: 0.05 }, { eq: [['bell', 280, -2.5, 0.8], ['top', 8500, 0, 0.6]] }),
  padD: from('padB', { cutoff: 0.7, resonance: 0.04 }, { eq: [['bell', 350, -2.5, 0.8], ['top', 9000, 0, 0.6]] }),
  acidD: from('acidA', { resonance: 0.62 }, { eq: [...(SYNTH_LOOKS.acidA.channels[0].eq || []), ['bell', 3000, -4, 0.6], ['top', 8000, 0, 0.6]] }),
  acidE: from('acidC', { resonance: 0.62 }, { eq: [...(SYNTH_LOOKS.acidC.channels[0].eq || []), ['bell', 3000, -4, 0.6], ['top', 8000, 0, 0.6]] }),
});
const S = SOFTER_LOOKS, one = (look, more) => ({ ...look.channels[0], ...more }), duck = (db, ms) => ({ by: 0, db, ms });
/** Channels: 0 kick, 1 snare side, 2 metal, 3 bass, 4 acid, 5 chords, 6 pad, 7 lead. */
export const SOFTER_SONGS = Object.freeze({
  fast: { ...SONG_LOOKS.fast, master: { ...SONG_LOOKS.fast.master, eq: [] }, channels: [
    { ...KIT_LOOKS.club.channels[0], level: 0 }, { ...KIT_LOOKS.club.channels[1], level: -1 }, { ...KIT_LOOKS.club.channels[2], level: -2 },
    one(SYNTH_LOOKS.bassA, { level: 0, duck: duck(6, 90) }), one(S.acidD, { cut: 170, level: -7, pan: 0.15, echo: -11, duck: duck(3, 90) }), one(S.pluckC, { cut: 160, level: -3, duck: duck(3, 110) }),
    one(S.padC, { cut: 220, level: -7, duck: duck(6, 160) }), one(S.leadD, { cut: 200, level: -10, echo: -12, hall: -14 })] },
  slow: { ...SONG_LOOKS.slow, master: { ...SONG_LOOKS.slow.master, eq: [] }, channels: [
    { ...KIT_LOOKS.dusty.channels[0], level: 1 }, { ...KIT_LOOKS.dusty.channels[1], level: 1 }, { ...KIT_LOOKS.dusty.channels[2], level: 0 },
    one(SYNTH_LOOKS.bassB, { level: 0, duck: duck(6, 140) }), one(S.acidE, { cut: 200, level: -8, pan: -0.2, duck: duck(3, 120) }), one(S.pluckD, { cut: 240, level: -4, echo: -9 }),
    one(S.padD, { cut: 200, level: -5, duck: duck(4, 200) }), one(S.leadC, { cut: 200, level: -10 })] },
});
