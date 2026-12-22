// Where everything on the table of the singing bowls is, in metres. Seen from the south seat: x to the right, z towards the player.
import { BREATH, K } from './sets.js';

export const R = 0.62, TOP = 0.742, STAND = 0.98, RING = 0.236, BOWL = [0.134, 0.128, 0.121, 0.114], CUSHION = TOP + 0.022;
/** Middle of a bowl: 1 in front of the south seat, then east, north, west. */
export const CENTER = [[0, RING], [RING, 0], [0, -RING], [-RING, 0]];
export const PLATE = { y: TOP + 0.0095, z0: 0.386, r: 0.606, side: 0.030, w: 0.80, d: 0.222, z: 0.492 };
const A = 0.417, B = 0.479, C = 0.538, r = 0.0142;
const knob = (id, x, z, print, color) => ({ id, param: id, kind: 'knob', x, z, r, print, color, k: id === 'breath' ? BREATH : K[id] });
export const SHOW = { sound: { x: -0.232, z: A, w: 0.182, d: 0.036 }, set: { x: -0.277, z: B - 0.004, w: 0.116, d: 0.030 }, stick: { x: -0.170, z: C - 0.004, w: 0.072, d: 0.030 } };
export const CONTROLS = [
  { id: 'before', kind: 'button', shape: 'arrow', label: '\u25c0', x: -0.344, z: A, w: 0.034, d: 0.036, name: 'SOUND BEFORE', tip: 'Another sound for the whole table: bowls, stick, water and all knobs' },
  { id: 'sound', kind: 'show', ...SHOW.sound, name: 'SOUND', tip: 'What the table is set to. Click for the next one' },
  { id: 'next', kind: 'button', shape: 'arrow', label: '\u25b6', x: -0.120, z: A, w: 0.034, d: 0.036, name: 'NEXT SOUND', tip: 'Another sound for the whole table: bowls, stick, water and all knobs' },
  ...[0, 1, 2, 3].map((i) => ({ id: 'keep' + (i + 1), bowl: i, kind: 'button', shape: 'keep', label: 'HUM ' + (i + 1), x: -0.043 + 0.079 * i, z: A, w: 0.070, d: 0.036, name: `BOWL ${i + 1} HUMS BY ITSELF`, tip: 'A little light goes round the rim for you, as fast as you last did. Press again to stop' })),
  { id: 'quiet', kind: 'button', shape: 'quiet', label: 'QUIET', x: 0.303, z: A, w: 0.088, d: 0.036, name: 'QUIET', tip: 'A hand on all four bowls, and nobody hums by themselves' },
  { id: 'set', kind: 'show', param: 'set', ...SHOW.set, name: 'BOWLS', tip: K.set.tip },
  ...['ring', 'waves', 'bright', 'deep', 'friends'].map((id, i) => knob(id, -0.186 + 0.052 * i, B, ['RING', 'WAVES', 'BRIGHT', 'DEEP', 'OTHERS'][i], '#ffe9c4')),
  ...[0, 1, 2, 3].map((i) => knob('water' + (i + 1), 0.092 + 0.050 * i, B, '', null)), knob('breath', 0.306, B, 'BREATH', '#ffe9c4'),
  { id: 'stick', kind: 'show', param: 'stick', ...SHOW.stick, name: 'STICK', tip: K.stick.tip },
  ...['swell', 'sing', 'scrape', 'rattle'].map((id, i) => knob(id, -0.104 + 0.047 * i, C, ['SWELL', 'SECOND', 'HISS', 'RATTLE'][i], '#ffd2b0')),
  ...['touch', 'tune', 'volume'].map((id, i) => knob(id, 0.090 + 0.048 * i, C, ['TOUCH', 'TUNE', 'VOLUME'][i], '#d9dff2')),
];
export const CTRL = Object.fromEntries(CONTROLS.map((c) => [c.id, c]));
