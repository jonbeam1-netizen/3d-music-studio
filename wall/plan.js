// Where every knob, socket, button and key of the giant cable synth sits. Only numbers; the panels, the metal, the
// mouse and the checks all read this. Three flat boards, each with x to the right and z towards the player's feet,
// measured in metres from its middle:  rack (upright, three rows of modules), strip (the long row of big buttons),
// desk (four slanted desks). See BOARDS for how they stand.
import { GLOBAL, MODULES } from './modules.js';

export const U = 0.155, W = 32 * U, RH = 0.50, STATION = 8 * U;
export const BOARDS = {
  rack: { y: 1.75, z: 0, lean: Math.PI / 2, w: W, d: RH * 3 }, strip: { y: 0.944, z: 0.046, lean: Math.PI / 2 - 0.12, w: W, d: 0.106 }, desk: { y: 0.812, z: 0.302, lean: 0.27, w: W, d: 0.47 },
};
/** Middle of station 0 to 3 */
export const stationX = (s) => (s - 1.5) * STATION;
export const CONTROLS = [], CTRL = {}, PLATES = [], TEXTS = [], METERS = [], ICONS = [];
const put = (c) => { CONTROLS.push(c); CTRL[c.id] = c; return c; };
const text = (board, t, x, z, h, o = {}) => TEXTS.push({ board, t, x, z, h, ...o });
const SMALL = 0.0148, SR = 0.0165;

function knob(m, k, x, z, r, room) {
  const id = `${m.id}.${k.id}`, board = m.row === 3 ? 'desk' : 'rack'; if (k.look === 'button') { put({ id, kind: 'button', board, x, z, w: 0.044, d: 0.030, m, k, label: k.label, tip: k.tip }); text(board, k.label, x, z + 0.036, SMALL, { max: room, m }); return; }
  put({ id, kind: 'knob', board, x, z, r, w: r * 2.3, d: r * 2.3, m, k, label: k.label, tip: k.tip }); text(board, k.label, x, z + r + 0.0165, SMALL, { max: room, m });
}
function socket(m, s, dir, x, z, room) { const board = m.row === 3 ? 'desk' : 'rack', id = `${m.id}.${s.id}`; put({ id: (dir === 'in' ? '>' : '<') + id, socket: id, kind: dir, board, x, z, w: 0.05, d: 0.05, r: SR, m, s, label: s.label, tip: s.tip }); text(board, s.label, x, z - 0.0310, 0.0136, { max: room, m, dark: dir === 'out' }); }

const ROWS = { turns: { ins: [['beat'], ['a', 'b', 'c', 'd']] }, split: { outs: [['two', 'three', 'four'], ['heads', 'tails']] } }, PITCH = 0.079;
for (const m of MODULES) {
  if (m.row === 3) continue; const { T } = m, w = T.wide * U, cx = (m.col + T.wide / 2) * U - W / 2, top = (m.row - 1.5) * RH, X = (x) => cx + x, V = (v) => top + v, wide = T.wide === 4, ins = ROWS[m.type]?.ins || (T.ins.length ? [T.ins.map((s) => s.id)] : []), outs = ROWS[m.type]?.outs || (T.outs.length ? [T.outs.map((s) => s.id)] : []);
  const plate = { m, board: 'rack', x: cx, z: top + RH / 2, w: w - 0.008, d: RH - 0.010, outs: null }; PLATES.push(plate);
  text('rack', m.title, X(0), V(0.036), wide ? 0.032 : 0.029, { max: w - 0.05, m, title: true }); text('rack', T.what, X(0), V(0.0655), 0.0135, { max: w - 0.03, m, soft: true });
  const rows = [...ins.map((r) => ['in', r]), ...outs.map((r) => ['out', r])], low = 0.456, first = low - PITCH * (rows.length - 1), roof = first - 0.050;
  rows.forEach(([dir, r], i) => { const z = V(first + i * PITCH), step = m.type === 'mixer' && dir === 'in' ? 0.098 : Math.min(wide ? 0.13 : 0.098, (w - 0.03) / r.length); r.forEach((id, j) => socket(m, T[dir === 'in' ? 'ins' : 'outs'].find((s) => s.id === id), dir, X((j - (r.length - 1) / 2) * step), z, step - 0.006)); });
  if (outs.length) plate.outs = { z: V(first + ins.length * PITCH - 0.0425), d: PITCH * outs.length + 0.002 };
  const K = T.knobs, n = K.length; let icon = [0.080, roof]; // what is left for the drawing, from top to bottom
  if (m.type === 'mixer') { for (let i = 0; i < 6; i++) { knob(m, K[i], X((i - 2.5) * 0.098), V(0.172), 0.021, 0.094); knob(m, K[i + 6], X((i - 2.5) * 0.098), V(0.262), 0.017, 0.094); } icon = [0.080, 0.146]; }
  else if (m.type === 'speaker') { knob(m, K[0], X(0.235), V(0.255), 0.033, 0.12); METERS.push({ m, src: 0, x: X(-0.170), z: V(0.205), w: 0.225, d: 0.165 }, { m, src: 1, x: X(0.066), z: V(0.205), w: 0.225, d: 0.165 }); icon = null; }
  else if (m.type === 'amp') { K.forEach((k, i) => knob(m, k, X((i - 0.5) * 0.136), V(0.258), 0.024, 0.13)); METERS.push({ m, src: m.id + '.l', x: X(0), z: V(0.152), w: 0.20, d: 0.118 }); icon = null; }
  else if (m.type === 'gear' || m.type === 'sends') { knob(m, K[0], X(wide ? 0.225 : 0), V(wide ? 0.215 : 0.29), 0.030, 0.12); icon = wide ? [0.080, 0.350, -0.060, 0.42] : [0.080, 0.245]; }
  else if (m.type === 'turns' || m.type === 'split') { const z = roof - 0.052; knob(m, K[0], X(0), V(z), 0.022, 0.2); icon = [0.080, z - 0.030]; }
  else if (n > 4 && wide && n <= 6) { K.forEach((k, i) => knob(m, k, X((i - (n - 1) / 2) * (n === 5 ? 0.112 : 0.096)), V(0.270), 0.022, n === 5 ? 0.108 : 0.092)); icon = [0.080, 0.238]; }
  else if (n > 3) { const c = n / 2; K.forEach((k, i) => knob(m, k, X((i % c - (c - 1) / 2) * (wide ? 0.142 : 0.140)), V(i < c ? 0.200 : 0.276), 0.0205, 0.134)); icon = [0.080, 0.173]; }
  else { K.forEach((k, i) => knob(m, k, X((i - (n - 1) / 2) * (n === 3 ? 0.094 : 0.136)), V(0.262), n === 3 ? 0.0215 : 0.026, n === 3 ? 0.090 : 0.13)); icon = [0.080, 0.230]; }
  if (icon) ICONS.push({ m, x: X(icon[2] ?? 0), z: V((icon[0] + icon[1]) / 2), w: icon[3] ?? w - (wide ? 0.12 : 0.06), d: icon[1] - icon[0] - 0.006 });
}

// ---- the four desks ----
export const PIANO = { from: 48, count: 37, unit: 0.0362, length: 0.262, z: -0.082 }, COLS = 16, COL = 0.0492, GRID = -0.186;
for (const m of MODULES.filter((q) => q.row === 3)) {
  const cx = (m.col + 4) * U - W / 2, X = (x) => cx + x, { T } = m; PLATES.push({ m, board: 'desk', x: cx, z: 0, w: STATION - 0.016, d: 0.456, outs: null, desk: true });
  text('desk', m.title, X(-0.405), -0.184, 0.034, { max: 0.36, m, title: true }); text('desk', T.what, X(-0.405), -0.150, 0.0145, { max: 0.36, m, soft: true });
  const S = (dir, id, x, z, room = 0.115) => socket(m, T[dir + 's'].find((s) => s.id === id), dir, X(x), z, room), K = (id, x, z, r = 0.025, room = 0.12) => knob(m, T.knobs.find((k) => k.id === id), X(x), z, r, room);
  if (m.type === 'keys') { K('oct', -0.505, -0.080); K('slide', -0.375, -0.080); K('hold', -0.265, -0.080, 0, 0.1); ICONS.push({ m, x: X(-0.405), z: 0.105, w: 0.30, d: 0.15 }); S('in', 'step', -0.080, -0.150, 0.13); S('out', 'note', 0.205, -0.150); S('out', 'beat', 0.325, -0.150); S('out', 'push', 0.445, -0.150); PLATES.at(-1).outs = { z: -0.1925, d: 0.076, x: X(0.325), w: 0.38 }; }
  if (m.type === 'steps') {
    K('len', -0.505, -0.075, 0.024); K('every', -0.330, -0.075, 0.024); K('gate', -0.505, 0.052, 0.024); K('move', -0.330, 0.052, 0.024); ['beat', 'again', 'shift'].forEach((id, i) => S('in', id, -0.135 + i * 0.118, -0.150)); ['note', 'beat', 'loud'].forEach((id, i) => S('out', id, 0.285 + i * 0.118, -0.150)); PLATES.at(-1).outs = { z: -0.1925, d: 0.076, x: X(0.403), w: 0.38 };
    for (let i = 0; i < COLS; i++) { const x = X(GRID + COL * (i + 0.5)); put({ id: `steps.n${i}`, kind: 'bar', board: 'desk', x, z: 0.018, w: 0.044, d: 0.186, m, k: T.knobs[i], i, label: `STEP ${i + 1}`, tip: T.knobs[i].tip }); put({ id: `steps.b${i}`, kind: 'cell', board: 'desk', x, z: 0.153, w: 0.043, d: 0.052, m, k: T.knobs[16 + i], i, label: `STEP ${i + 1}`, tip: T.knobs[16 + i].tip }); }
  }
  if (m.type === 'rhythm') {
    ICONS.push({ m, x: X(-0.440), z: 0.030, w: 0.26, d: 0.26 }); PLATES.at(-1).outs = { z: -0.140, d: 0.342, x: X(-0.238), w: 0.082 };
    for (let r = 0; r < 4; r++) { const z = -0.092 + r * 0.080; socket(m, T.outs[r], 'out', X(-0.238), z + 0.006, 0.078); for (let i = 0; i < COLS; i++) put({ id: `rhythm.${'abcd'[r]}${i}`, kind: 'cell', board: 'desk', x: X(GRID + COL * (i + 0.5)), z, w: 0.043, d: 0.066, m, k: T.knobs[r * 16 + i], i, row: r, label: `ROW ${r + 1}, STEP ${i + 1}`, tip: T.knobs[0].tip }); }
  }
}

// ---- the strip with the big buttons, the same at every station, so everybody has it at hand ----
export const STRIP = [ // id, label, middle, width, tip
  ['run', 'RUN', -0.560, 0.096, 'Starts and stops the whole wall (Space)'], ['prev', '\u25C0', -0.482, 0.042, 'The patch before this one'], ['next', '\u25B6', -0.158, 0.042, 'The next patch'], ['surprise', 'SURPRISE', -0.064, 0.128, 'Makes a brand new patch that always works (R)'], ['undo', 'UNDO', 0.050, 0.082, 'Takes back your own last step (Z)'],
  ['why', 'SHOW ME', 0.150, 0.100, 'Why is there no sound? A light shows where to look (V)'], ['clear', 'ALL OUT', 0.252, 0.088, 'Takes all cables out. UNDO brings them back'], ['keep', 'KEEP', 0.340, 0.070, 'Keeps this patch for you, on this computer'],
];
for (let s = 0; s < 4; s++) {
  const X = (x) => stationX(s) + x; for (const [id, label, x, w, tip] of STRIP) put({ id: `${id}@${s}`, cmd: id, kind: 'cmd', board: 'strip', x: X(x), z: 0, w, d: 0.052, s, label, tip });
  const G = Object.fromEntries(GLOBAL.map((g) => [g.id, g])); put({ id: `key.root@${s}`, param: 'key.root', kind: 'pick', board: 'strip', x: X(0.409), z: 0, w: 0.046, d: 0.052, s, k: G['key.root'], label: 'KEY', tip: G['key.root'].tip + '. Click for the next one, or drag' });
  put({ id: `key.scale@${s}`, param: 'key.scale', kind: 'pick', board: 'strip', x: X(0.491), z: 0, w: 0.104, d: 0.052, s, k: G['key.scale'], label: 'MOOD', tip: G['key.scale'].tip + '. Click for the next one, or drag' }); put({ id: `key.on@${s}`, param: 'key.on', kind: 'cmd', cmd: 'inkey', board: 'strip', x: X(0.582), z: 0, w: 0.062, d: 0.052, s, k: G['key.on'], label: 'IN KEY', tip: G['key.on'].tip });
}
export const NAMEPLATE = { x: -0.320, w: 0.270 }; // the little screen with the name of the patch, between the arrows
/** A place on a board, h above it, in the space of the whole wall: [x, y, z] */
export function at(board, x, z, h = 0) { const b = BOARDS[board], c = Math.cos(b.lean), s = Math.sin(b.lean); return [x, b.y - z * s + h * c, b.z + z * c + h * s]; }
/** The direction that points out of a board */
export const outOf = (board) => { const b = BOARDS[board]; return [0, Math.cos(b.lean), Math.sin(b.lean)]; };
