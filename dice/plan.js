// Where everything on the table of the dice orchestra is, in metres. Seen from the south seat: x to the right, z towards the player.
import { CUPS, K, KINDS } from './sets.js';

export const R = 0.65, TOP = 0.735, FELT = TOP - 0.004, STAND = 1.0;
/** The ring the dice roll in: inside it felt, on it the lights of the bar. */
export const RING = { wall: 0.270, out: 0.312, h: 0.022, rows: [0.2785, 0.2875, 0.2965, 0.3055] };
/** Edge of a die and of the big one; what stands in the middle. */
export const EDGE = 0.054, BIG_EDGE = 0.080, HUB = 0.044;
/** Where the three dice of the south cup lie; the cup stands at the corner to the right of them. The others are the same, turned to their seat. */
export const DEN = [-0.078, 0, 0.078].map((x) => [x, 0.352]), CORNER = 0.325, CUP = { r: 0.049, h: 0.092 };
export const PLATE = { y: TOP + 0.0095, z0: 0.405, r: 0.637, side: 0.030, w: 0.92, d: 0.238, z: 0.5235 };
const A = 0.4245, B = 0.518, C = 0.5715, r = 0.0142;
export const ROWS = [0.4490, 0.4665, 0.4840], COL = [-0.177, -0.059, 0.059, 0.177];
const knob = (id, x, z, print, color) => ({ id, kind: 'knob', x, z, r, print, color, k: K[id] }), show = (id, x, z, w, d, name) => ({ id, kind: 'show', x, z, w, d, name, tip: K[id]?.tip });
export const CONTROLS = [
  { id: 'run', kind: 'button', shape: 'big', label: 'PLAY', x: -0.300, z: 0.4335, w: 0.112, d: 0.042, name: 'PLAY', tip: 'Starts and stops the music of the dice. Key: Space' },
  { id: 'all', kind: 'button', shape: 'big', label: 'THROW ALL', x: -0.300, z: 0.4800, w: 0.112, d: 0.034, name: 'THROW ALL', tip: 'All dice that are not held, from all four cups. Key: Enter' },
  ...CUPS.flatMap((c, i) => [
    { id: 'on' + (i + 1), cup: i, kind: 'button', shape: 'cup', label: c.name, x: COL[i], z: A, w: 0.106, d: 0.027, name: c.name + ' CUP', tip: 'Turns the cup upside down: it is silent until you turn it back' },
    ...KINDS.map((k, j) => ({ ...show(`${c.id}.${k}`, COL[i], ROWS[j], 0.104, 0.0155, `${c.name}: ${k.toUpperCase()}`), die: i * 3 + j })),
    { ...knob(`${c.id}.level`, COL[i], B, 'LOUD', null), cup: i },
  ]),
  { ...show('chords', 0.300, 0.4300, 0.114, 0.0220, 'BIG DIE'), die: 12 }, show('lasts', 0.300, 0.4730, 0.114, 0.0200, 'ONE THROW IS'),
  show('key', -0.313, B - 0.002, 0.032, 0.0200, 'KEY'), show('mood', -0.265, B - 0.002, 0.054, 0.0200, 'MOOD'),
  ...['touch', 'tune', 'volume'].map((id, i) => knob(id, 0.251 + 0.036 * i, B, ['TOUCH', 'TUNE', 'VOL'][i], '#d9dff2')),
  { id: 'before', kind: 'button', shape: 'arrow', label: '\u25c0', x: -0.207, z: C, w: 0.030, d: 0.032, name: 'SOUND BEFORE', tip: 'Other dice, key and mood: a ready tune' },
  show('sound', -0.120, C, 0.132, 0.028, 'SOUND'), { id: 'next', kind: 'button', shape: 'arrow', label: '\u25b6', x: -0.033, z: C, w: 0.030, d: 0.032, name: 'NEXT SOUND', tip: 'Other dice, key and mood: a ready tune' },
  ...['swing', 'change', 'bright', 'clatter'].map((id, i) => knob(id, 0.018 + 0.049 * i, C - 0.003, ['SWING', 'VARY', 'BRIGHT', 'CLATTER'][i], '#ffe2b8')),
];
export const CTRL = Object.fromEntries(CONTROLS.map((c) => [c.id, c]));
CTRL.sound.tip = 'What the table is set to. Click for the next one';
/** Middle of cup i, and of its die k, on the table. */
const spin = (x, z, i) => { const a = i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a); return [x * c + z * s, z * c - x * s]; };
export const CUP_AT = [0, 1, 2, 3].map((i) => spin(CORNER, CORNER, i)), DIE_AT = [0, 1, 2, 3].flatMap((i) => DEN.map(([x, z]) => spin(x, z, i)));
