// The effects board: a worn wooden pedalboard on a low stand. Eighteen pedals in three rows, wired from left
// to right and row after row, and at the back a bridge with one strip per gear spot: which gear stands
// there, a lit switch that sends it here, how much, and whether the plain sound stays.
// It has the same shape as a piece of gear (see gear/gear.js), so the game can use it as a seventh, fixed spot.
// board/WIRING.md says how to put it into the game.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, lathe, rbox, tube } from '../core/geo.js';
import { TAU, clamp, damp } from '../core/util.js';
import { boardKnob } from './knob.js';
import { CREAM, Many, Screen, Values, drag, face, knobTurn, printed, words } from '../gear/parts.js';
import { IDS, KNOBS, PEDALS, WAYS } from '../sound/pedals/board.js';
import { BEATS } from '../sound/pedals/base.js';
import { BOARDS } from '../sound/pedals/boards.js';
import { BULB, H, LAMP, LOOKS, MOVERS, NAME, PD, PW, ROCKER, SWITCH, dials, faces, solids } from './pedals.js';

export const info = { id: 'effectsboard', name: 'effects board', short: 'Effects board' };

const COL = 0.224, ROW = 0.262, LEAN = 0.30, DW = 1.400, DD = 0.812, FRONT = 0.150; // the deck: its width, depth, how far it leans, height of its front edge
const BW = 1.400, BD = 0.236, TILT = 1.02; // the bridge at the back
const DECK = { y: FRONT + Math.sin(LEAN) * DD / 2, z: 0.05 }, WAL = '#8a5a3a';
const EDGE = { y: DECK.y + Math.sin(LEAN) * DD / 2, z: DECK.z - Math.cos(LEAN) * DD / 2 }; // back edge of the deck
const BRIDGE = { y: EDGE.y + 0.030 + Math.sin(TILT) * BD / 2, z: EDGE.z - 0.004 - Math.cos(TILT) * BD / 2 };
const slotX = (s) => (s % 6 - 2.5) * COL, slotZ = (s) => (Math.floor(s / 6) - 1) * ROW;
/** One colour per gear spot, the same everywhere on the board. */
export const WAY = ['#e0a04a', '#58b3a2', '#d97a94', '#7f9fe0', '#a7bd58', '#b48be0'];
const KEYS = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN'];
const STRIP = { z: 0.062, on: -0.070, knob: -0.004, mode: 0.066 }, TOP = -0.086, NAMES = -0.028;

function shell(materials) {
  const B = new Batch(), g = new T.Group(), D = Math.cos(LEAN), S = Math.sin(LEAN);
  B.within([0, DECK.y, DECK.z], [LEAN, 0, 0], 1, () => {
    for (let r = 0; r < 3; r++) for (const s of [-1, 1]) B.add('wood', rbox(DW, 0.020, 0.112, 0.005, 2), { p: [0, -0.010, (r - 1) * ROW + s * 0.0585], c: ['#a9754b', '#9c6b45', '#b27f54'][(r * 2 + (s > 0 ? 1 : 0)) % 3], uv: [1, 1, r * 0.7 + s, r * 0.3], tint: (x, y, z) => (y > 0.004 && Math.abs(z) > 0.050 ? 1.18 : 0.94 + 0.10 * Math.sin(x * 23 + r)) }); // slats, worn lighter at their edges
    B.add('matte', rbox(DW - 0.02, 0.008, DD - 0.02, 0.002), { p: [0, -0.026, 0], c: '#1a1512' });
    for (const s of [-1, 1]) B.add('lacquer', rbox(0.030, 0.058, DD + 0.030, 0.008, 2), { p: [s * (DW / 2 + 0.015), -0.012, 0], c: WAL, uv: [1, 1, s, 0.2] });
    B.add('lacquer', rbox(DW + 0.06, 0.040, 0.028, 0.008, 2), { p: [0, -0.018, DD / 2 + 0.014], c: WAL });
    // cables: short ones between neighbours, long ones from the end of a row to the start of the next
    const C = ['#e0a04a', '#58b3a2', '#d97a94', '#7f9fe0', '#c9c2b4'], J = -0.045, wire = (pts, c, r = 0.0042, n = 26) => B.add('satin', tube(pts, r, n, 7), { c });
    for (let s = 0; s < 18; s++) if (s % 6 < 5) { const x = slotX(s) + COL / 2, z = slotZ(s) + J, a = COL / 2 - PW / 2 - 0.004; wire([[x - a - 0.006, 0.019, z], [x, 0.027, z + 0.005], [x + a + 0.006, 0.019, z]], C[(s * 3) % 5], 0.0040, 14); }
    for (let r = 0; r < 2; r++) { const z = (r - 1) * ROW + J, m = (r - 0.5) * ROW, x = DW / 2; wire([[slotX(5) + PW / 2, 0.019, z], [x - 0.018, 0.018, z + 0.016], [x - 0.014, 0.008, m - 0.03], [x - 0.04, 0.006, m + 0.002], [0.3, 0.006, m - 0.004], [-0.25, 0.006, m + 0.004], [-x + 0.04, 0.006, m], [-x + 0.014, 0.008, m + 0.03], [-x + 0.018, 0.018, z + ROW - 0.016], [slotX(0) - PW / 2, 0.019, z + ROW]], C[r + 1], 0.0046, 90); }
    const e = DW / 2 - 0.013; wire([[-e, 0.014, -DD / 2 - 0.02], [-e - 0.002, 0.016, -DD / 2 + 0.03], [-e, 0.018, -ROW + J - 0.02], [slotX(0) - PW / 2, 0.019, -ROW + J]], CREAM, 0.0048, 30);
    wire([[slotX(17) + PW / 2, 0.019, ROW + J], [e, 0.018, ROW + J - 0.02], [e + 0.002, 0.012, ROW * 0.55], [e + 0.004, 0.030, 0.20 * ROW], [e + 0.002, 0.012, -ROW * 0.25], [e + 0.004, 0.030, -ROW * 0.9], [e, 0.014, -DD / 2 - 0.02]], CREAM, 0.0048, 60);
  });
  B.within([0, BRIDGE.y, BRIDGE.z], [TILT, 0, 0], 1, () => {
    B.add('satin', rbox(BW, 0.030, BD, 0.006, 2), { p: [0, -0.0155, 0], c: '#241d1b' });
    for (const s of [-1, 1]) B.add('lacquer', rbox(0.030, 0.052, BD + 0.030, 0.009, 2), { p: [s * (BW / 2 + 0.015), -0.012, 0], c: WAL, uv: [1, 1, s * 0.4, 0.7] });
    B.add('lacquer', rbox(BW, 0.020, 0.018, 0.006, 2), { p: [0, -0.006, -BD / 2 - 0.006], c: WAL });
    for (let i = 0; i < WAYS; i++) { B.add('metal', cyl(0.0085, 0.0085, 0.016, 14), { p: [slotX(i), -0.016, -BD / 2 - 0.018], r: [Math.PI / 2, 0, 0], c: '#cfc8b8' }); }
  });
  for (let i = 0; i < WAYS; i++) { // six cables that come from the gear, over the back down to the floor
    const x = slotX(i), y = BRIDGE.y + Math.sin(TILT) * BD / 2, z = BRIDGE.z - Math.cos(TILT) * BD / 2; B.add('satin', tube([[x, y + 0.012, z - 0.012], [x + 0.004, y + 0.022, z - 0.045], [x * 0.96, y - 0.10, z - 0.085], [x * 0.9, 0.06, z - 0.07], [x * 0.85, 0.008, z - 0.12], [x * 0.7 + 0.05, 0.006, z - 0.20 - 0.02 * (i % 3)]], 0.0055, 44, 7), { c: WAY[i] });
  }
  // the low stand: two wooden trestles
  for (const s of [-1, 1]) {
    const x = s * (DW / 2 - 0.16), zf = DECK.z + D * DD / 2 - 0.10, zb = EDGE.z + 0.06, yf = FRONT + S * 0.10 - 0.045, yb = EDGE.y - 0.055;
    B.add('wood', rbox(0.045, yf, 0.045, 0.006, 2), { p: [x, yf / 2, zf], c: '#7a4f33' }); B.add('wood', rbox(0.045, yb, 0.045, 0.006, 2), { p: [x, yb / 2, zb], c: '#7a4f33' }); B.add('wood', rbox(0.034, 0.034, zf - zb, 0.006, 2), { p: [x, 0.062, (zf + zb) / 2], c: '#6d452c' });
    B.add('wood', rbox(0.040, 0.036, DD - 0.10, 0.006, 2), { p: [x, DECK.y - 0.046, DECK.z], r: [LEAN, 0, 0], c: '#7a4f33' });
    B.add('wood', rbox(0.040, 0.026, 0.17, 0.006, 2), { p: [x, BRIDGE.y - 0.035 * Math.cos(TILT) - 0.010, BRIDGE.z - 0.037 * Math.sin(TILT)], r: [TILT, 0, 0], c: '#7a4f33' });
    for (const z of [zf, zb]) B.add('matte', cyl(0.030, 0.032, 0.010, 14), { p: [x, 0.005, z], c: '#171313' });
  }
  B.add('wood', rbox(DW - 0.32, 0.034, 0.026, 0.006, 2), { p: [0, 0.062, EDGE.z + 0.06], c: '#6d452c' });
  B.build(materials, g); return g;
}

const bridgePrint = () => printed(BW - 0.012, BD - 0.010, (p) => {
  p.x.fillStyle = '#2b2321'; p.x.fillRect(0, 0, 8192, 4096); p.grain(6000);
  for (let i = 0; i < WAYS; i++) {
    const x = slotX(i); p.field(x, STRIP.z - 0.009, COL - 0.010, 0.112, 0.008, 'rgba(255,240,220,.055)'); p.field(x, NAMES, COL - 0.010, 0.034, 0.006, WAY[i]); p.field(x - 0.094, NAMES, 0.022, 0.026, 0.004, '#1c1614'); p.text(String(i + 1), x - 0.094, NAMES, 0.0165, WAY[i], { w: 900 });
    p.ticks(x + STRIP.knob, STRIP.z - 0.012, 0.0215, 10, WAY[i], { big: 5 });
    p.text('SEND', x + STRIP.on, STRIP.z + 0.0275, 0.0098); p.text('AMOUNT', x + STRIP.knob, STRIP.z + 0.0275, 0.0092, CREAM, { sp: 0.3 }); p.text('YOU HEAR', x + STRIP.mode, STRIP.z + 0.0275, 0.0088, CREAM, { sp: 0 });
  }
  p.text('EFFECTS BOARD', -0.572, TOP - 0.006, 0.0150, CREAM, { w: 900 }); p.text('send gear here, then step on the pedals', -0.560, TOP + 0.0145, 0.0078, '#cbb899', { w: 600, sp: 0.2 });
  p.text('STARTING BOARDS', -0.318, TOP, 0.0098); p.text('ALL OFF', 0.500, TOP + 0.001, 0.0098); p.text('BOARD', 0.606, TOP - 0.007, 0.0098); p.text('LEVEL', 0.606, TOP + 0.007, 0.0098); p.ticks(0.660, TOP + 0.001, 0.0205, 10, CREAM, { big: 5 });
}, 2200);

export function build({ materials, clock }) {
  const group = shell(materials), panel = new T.Group(), bridge = new T.Group(); group.name = info.name;
  panel.position.set(0, DECK.y, DECK.z); panel.rotation.x = LEAN; bridge.position.set(0, BRIDGE.y, BRIDGE.z); bridge.rotation.x = TILT; group.add(panel, bridge);
  bridge.add(face(bridgePrint(), BW - 0.012, BD - 0.010));

  // ---- the pedals: one mesh, one bone each ----
  const { meshes, rest } = solids(materials, panel), prints = faces(panel), N = PEDALS.length;
  const bones = Array.from({ length: N + MOVERS.length }, () => new T.Bone()); for (let i = 0; i < N; i++) panel.add(bones[i]);
  MOVERS.forEach((m, k) => { const [i, x, y, z] = rest[m], b = bones[N + k]; b.position.set(x, y, z); bones[i].add(b); });
  const skeleton = new T.Skeleton(bones, bones.map(() => new T.Matrix4())); for (const m of [...meshes, ...prints]) m.bind(skeleton, new T.Matrix4());
  const mover = Object.fromEntries(MOVERS.map((m, k) => [m, bones[N + k]])); prints[0].renderOrder = 1;

  const values = new Values(KNOBS), controls = [], pedals = PEDALS.map((P, i) => ({ P, id: P.id, i, look: LOOKS[P.id], slot: i, x: slotX(i), z: slotZ(i), y: 0, held: false, parts: [], fresh: true, down: 0 }));
  const of = Object.fromEntries(pedals.map((p) => [p.id, p])), tip = Object.fromEntries(KNOBS.map((k) => [k.id, k.tip]));
  const own = (p, c) => { c.px = c.x; c.pz = c.z; p.parts.push(c); controls.push(c); return c; }; // a control that travels with its pedal

  // ---- knobs, switches and lamps of the pedals ----
  const count = pedals.reduce((a, p) => a + dials(p.P).length, 0), knobs = new Many(panel, boardKnob(0.0150, 0.017, 12), count);
  const sheet = words([...KEYS.map((k) => k.slice(3)), 'ON', 'OFF', 'BOTH', 'PEDALS', '\u25C0', '\u25B6', 'X'], { w: 128, h: 64, size: 46, cols: 5 });
  const round = lathe([[0.0195, 0], [0.0195, 0.0085], [0.0180, 0.0105], [0, 0.0105]], 28); round.normalizeNormals();
  const caps = new Many(panel, round, N, { glow: true, labels: { map: sheet.map, rect: [0, 0, 0.046, 0.023] } });
  const lamps = new Many(panel, new T.SphereGeometry(0.0078, 14, 10), N + 1, { glow: true, cast: false }); let n = 0;
  for (const p of pedals) {
    const name = p.look.name;
    for (const [id, x, z] of dials(p.P)) { const k = p.P.knobs.find((q) => q.id === id), c = own(p, { id: `${p.id}.${id}`, kind: 'knob', label: `${name}: ${k.label}`, tip: k.tip, param: `${p.id}.${id}`, x, z, w: 0.036, d: 0.036, h: H + 0.018, low: H - 0.004, m: knobs, i: n, shown: 0.5 }); c.home = [x, z]; knobs.color(n++, p.look.cap); }
    if (p.id === 'wah') own(p, { id: 'wah.foot', kind: 'slider', label: 'WAH: PEDAL', tip: tip['wah.foot'], param: 'wah.foot', x: ROCKER.x, z: ROCKER.z, w: ROCKER.w, d: ROCKER.d, h: H + 0.028, low: H, rocker: true, shown: 0.35 });
    own(p, { id: `${p.id}.on`, kind: 'button', label: `${name}: ON / OFF`, tip: `Step on it: ${p.look.what}`, param: `${p.id}.on`, x: SWITCH.x, z: SWITCH.z, w: 0.052, d: 0.050, h: H + 0.014, low: H - 0.004, foot: p });
    own(p, { id: `${p.id}.move`, kind: 'slider', label: `${name}: MOVE`, tip: 'Hold the name and drag: the pedal hops to another place. The sound goes from left to right, row after row', x: p.id === 'wah' ? -0.066 : 0, z: p.id === 'wah' ? 0.012 : NAME.z, w: p.id === 'wah' ? 0.060 : PW - 0.024, d: p.id === 'wah' ? 0.074 : NAME.d, h: H + 0.004, low: H - 0.006, moves: p });
    lamps.color(p.i, '#ffb45c');
  }
  lamps.color(N, '#ffc46a');

  // ---- the bridge: six ways in, starting boards, level ----
  const big = new Many(bridge, boardKnob(0.0185, 0.021, 14), WAYS + 1);
  const lit = new Many(bridge, rbox(0.056, 0.012, 0.026, 0.004, 2), 2 * WAYS + 3, { glow: true, labels: { map: sheet.map, rect: [0, 0, 0.046, 0.022] } });
  const tags = Array.from({ length: WAYS }, (_, i) => { const s = new Screen(bridge, COL - 0.044, 0.026, { px: 2000, color: '#ffe9c4', back: '#1c1412', bright: 1.35 }); s.mesh.position.set(slotX(i) + 0.014, 0.0011, NAMES); return s; });
  const title = new Screen(bridge, 0.360, 0.040, { px: 2000, bright: 1.6 }); title.mesh.position.set(0.030, 0.0011, TOP + 0.001);
  const button = (i, c) => { controls.push({ kind: 'button', on: bridge, w: 0.060, d: 0.031, h: 0.013, low: -0.002, m: lit, i, down: 0, ...c }); };
  for (let i = 0; i < WAYS; i++) {
    const w = `way${i + 1}`, x = slotX(i);
    button(2 * i, { id: w + '.on', label: `SPOT ${i + 1}: SEND`, tip: tip[w + '.on'], param: w + '.on', x: x + STRIP.on, z: STRIP.z - 0.008, way: i });
    controls.push({ id: w + '.amount', kind: 'knob', on: bridge, label: `SPOT ${i + 1}: AMOUNT`, tip: tip[w + '.amount'], param: w + '.amount', x: x + STRIP.knob, z: STRIP.z - 0.012, w: 0.042, d: 0.042, h: 0.022, m: big, i, shown: 0.5 }); big.color(i, WAY[i]);
    button(2 * i + 1, { id: w + '.mode', label: `SPOT ${i + 1}: YOU HEAR`, tip: 'PEDALS: only what comes out of the pedals. BOTH: the sound without pedals plays along with it', param: w + '.mode', x: x + STRIP.mode, z: STRIP.z - 0.008, mode: i });
  }
  controls.push({ id: 'level', kind: 'knob', on: bridge, label: 'BOARD LEVEL', tip: tip.level, param: 'level', x: 0.660, z: TOP + 0.001, w: 0.042, d: 0.042, h: 0.022, m: big, i: WAYS, shown: 0.5 }); big.color(WAYS, CREAM);
  button(12, { id: 'before', label: 'BOARD BEFORE', tip: 'The starting board before this one', x: -0.206, z: TOP + 0.001, sign: '\u25C0', hop: -1 }); button(13, { id: 'next', label: 'NEXT BOARD', tip: 'The next starting board: a whole row of pedals, already set', x: 0.266, z: TOP + 0.001, sign: '\u25B6', hop: 1 });
  button(14, { id: 'alloff', label: 'ALL OFF', tip: 'Switches every pedal off. Their knobs stay as they are', x: 0.430, z: TOP + 0.001, sign: 'X', off: true });
  for (const c of controls) if (c.m === lit) { lit.put(c.i, c.x, 0.006, c.z); if (c.sign) lit.color(c.i, '#e8dcc2').cell(c.i, sheet.cell(c.sign)); }

  const by = Object.fromEntries(controls.map((c) => [c.id, c])); let port = null, board = 0, changed = true, spots = Array(WAYS).fill(''), horn = 0, foot = 0.35, time = 0;
  const row = () => [...pedals].sort((a, b) => a.slot - b.slot);
  /** The places in the sound follow the places on the board. */
  function send() { for (const p of pedals) values.set(p.id + '.place', p.slot); changed = true; }
  /** The places on the board follow the values. */
  function line() { [...pedals].sort((a, b) => values.v[a.id + '.place'] - values.v[b.id + '.place'] || a.slot - b.slot).forEach((p, s) => { p.slot = s; }); changed = true; }
  function move(p, to) { const r = row(); r.splice(p.slot, 1); r.splice(clamp(to, 0, N - 1), 0, p); r.forEach((q, s) => { q.slot = s; }); send(); }
  function choose(i) { board = (i + BOARDS.length) % BOARDS.length; const P = BOARDS[board].params; for (const [id, v] of Object.entries(P)) values.set(id, v); line(); changed = true; }
  /** Is the setting still the starting board, or has somebody turned something? */
  const touched = () => { const P = BOARDS[board].params; for (const id in P) if (Math.abs(values.v[id] - P[id]) > 1e-6) return true; return false; };
  const flip = (id) => { values.set(id, values.v[id] ? 0 : 1); changed = true; };

  const gear = {
    sound: 'board', name: info.name, group, panel, controls, by, running: false, bones, pedals,
    plug(p) { port = values.port = p; }, data: () => ({ params: values.all(), pattern: { board } }),
    load(d) { gear.letGo(); values.load(d?.params ?? BOARDS[0].params); board = clamp(Math.round(d?.pattern?.board ?? 0) || 0, 0, BOARDS.length - 1); line(); for (const p of pedals) p.fresh = true; for (const c of controls) c.jump = true; },
    camera: { eye: [0, 1.62, 1.16], look: [0, 0.275, -0.115], fov: 37 },
    stand: { x: -1.04, z: 0.30, heading: 2.15 },
    hands: null, // it is played with the feet: see WIRING.md
    hint: 'Click a foot switch, or its key: Q to Y, A to H, Z to N. 1-6: send a gear spot. Arrows: starting boards. Drag knobs, and drag a name to move a pedal. Esc: walk away',
    /** The names of the gear on the six spots, for the little screens. */
    showSpots(list) { spots = Array.from({ length: WAYS }, (_, i) => list[i] || ''); changed = true; },
    choose, start() {}, stop() { gear.letGo(); },
    press(id) {
      const c = by[id]; if (!c) return; c.held = true;
      if (c.moves) { c.moves.held = true; c.dx = c.dy = 0; return; } if (c.kind !== 'button') return; c.down = 1;
      if (c.foot) c.foot.down = 1; if (c.param) flip(c.param); else if (c.hop) choose(board + c.hop); else if (c.off) { for (const p of pedals) values.set(p.id + '.on', 0); changed = true; }
    },
    release(id) { const c = by[id]; if (!c) return; c.held = false; if (c.moves) c.moves.held = false; },
    letGo() { for (const c of controls) { c.held = false; if (c.moves) c.moves.held = false; } },
    /** Double click on a knob or the rocker: back to its starting place. */
    toStart(id) { const c = by[id], k = c?.param && !c.moves && c.kind !== 'button' ? values.k.get(c.param) : null; if (!k) return false; c.raw = undefined; values.set(c.param, k.default); changed = true; return true; },
    turn(id, amount, dx = 0, dy = 0) {
      const c = by[id]; if (!c) return;
      if (c.moves) { // hops one place for every bit it is pulled
        const p = c.moves, S = 105; c.dx = (c.dx || 0) + dx; c.dy = (c.dy || 0) + dy;
        while (Math.abs(c.dx) > S) { const s = Math.sign(c.dx); c.dx -= s * S; if (s > 0 ? p.slot < N - 1 : p.slot > 0) move(p, p.slot + s); }
        while (Math.abs(c.dy) > S) { const s = Math.sign(c.dy); c.dy -= s * S; if (s > 0 ? p.slot < N - 6 : p.slot > 5) move(p, p.slot + 6 * s); }
        return;
      }
      if (c.rocker) amount = -dy / 150; if (c.param) { drag(c, values, amount); changed = true; }
    },
    key(code, down) {
      const s = KEYS.indexOf(code), d = /^Digit([1-6])$/.exec(code), id = s >= 0 ? row()[s].id + '.on' : d ? `way${d[1]}.on` : code === 'ArrowLeft' ? 'before' : code === 'ArrowRight' ? 'next' : null;
      if (!id) return false; if (down) gear.press(id); else gear.release(id); return id;
    },
    text(id) { const c = by[id]; return c?.param ? values.text(c.param) : ''; },
    update(dt) {
      time += dt; const at = clock?.running ? clock.position() : null, beat = at === null || at === undefined ? time * (clock?.bpm || 100) / 60 : at / 4, v = values.v;
      // pedals glide to their places; one that is held is lifted
      for (const p of pedals) {
        const tx = slotX(p.slot), tz = slotZ(p.slot), far = Math.hypot(tx - p.x, tz - p.z), ty = p.held ? 0.050 : Math.min(0.045, far * 0.45), was = p.x + p.z * 3 + p.y * 7;
        if (p.fresh) { p.x = tx; p.z = tz; p.y = 0; } else { p.x = damp(p.x, tx, 11, dt); p.z = damp(p.z, tz, 11, dt); p.y = damp(p.y, ty, 16, dt); if (far < 2e-4) { p.x = tx; p.z = tz; } if (p.y < 1e-4 && !ty) p.y = 0; }
        const on = v[p.id + '.on'], moved = p.fresh || was !== p.x + p.z * 3 + p.y * 7, d0 = p.down; p.down = damp(p.down, by[p.id + '.on'].held ? 1 : 0, 26, dt); if (p.down < 1e-3) p.down = 0;
        if (moved) { bones[p.i].position.set(p.x, p.y, p.z); for (const c of p.parts) { c.x = p.x + c.px; c.z = p.z + c.pz; } lamps.put(p.i, p.x + LAMP.x, H + 0.004 + p.y, p.z + LAMP.z); }
        if (moved || d0 !== p.down) caps.put(p.i, p.x + SWITCH.x, H + p.y + 0.0045 - 0.0045 * p.down, p.z + SWITCH.z);
        p.lit = damp(p.lit ?? 0, on, 20, dt); lamps.rgb(p.i, 0.10 + 0.80 * p.lit, 0.05 + 0.08 * p.lit, 0.04 - 0.035 * p.lit); lamps.glow(p.i, 1.9 * p.lit);
        caps.rgb(p.i, 0.28 + 0.50 * p.lit, 0.26 - 0.09 * p.lit, 0.24 - 0.228 * p.lit); caps.glow(p.i, 0.45 * p.lit); // grey = off, amber = on
        if (p.key !== p.slot) { p.key = p.slot; caps.cell(p.i, sheet.cell(KEYS[p.slot].slice(3)), '#1c1512'); }
        p.moved = moved; p.fresh = false;
      }
      for (const c of controls) {
        if (c.kind === 'knob') { const u = values.unit(c.param), p = c.home ? of[c.param.split('.')[0]] : null, next = c.jump ? u : damp(c.shown, u, 22, dt), s = Math.abs(next - u) < 5e-4 ? u : next; if (c.jump || s !== c.shown || p?.moved || !c.put) { c.shown = s; c.put = true; c.m.put(c.i, c.x, p ? H + p.y : 0, c.z, knobTurn(s)); } }
        else if (c.m === lit) { const was = c.down; c.down = damp(c.down, c.held ? 1 : 0, c.held ? 50 : 16, dt); if (Math.abs(was - c.down) > 1e-4) lit.put(c.i, c.x, 0.006 - 0.004 * c.down, c.z); }
        c.jump = false;
      }
      // the things that move by themselves show what the pedal does
      foot = damp(foot, v['wah.by'] === 1 ? v['wah.foot'] : v['wah.by'] === 2 && v['wah.on'] ? v['wah.foot'] * 0.6 + v['wah.sweep'] * (0.5 - 0.5 * Math.cos(TAU * beat / BEATS[v['wah.beat']])) : v['wah.foot'], 18, dt); mover.rocker.rotation.x = 0.13 - 0.26 * clamp(foot, 0, 1);
      if (v['tape.on']) { const s = dt * 5.2 / Math.sqrt(BEATS[v['tape.beat']]); mover.reel1.rotation.y -= s; mover.reel2.rotation.y -= s * 1.28; }
      horn = damp(horn, v['rotary.on'] ? [0, 0.72, 6.6][v['rotary.speed']] : 0, 1.1, dt); mover.horn.rotation.y += Math.min(horn, 3.2) * TAU * dt;
      if (v['ring.on']) mover.hoop.rotation.y += dt * (1.2 + 7 * v['ring.pitch']); mover.hoop.rotation.z = 0.35;
      if (v['phaser.on']) mover.swirl.rotation.y -= dt * (0.4 + 6 * v['phaser.speed'] ** 2);
      const T0 = of.tremolo, q = v['tremolo.on'] ? 1 - v['tremolo.depth'] * (0.5 - 0.5 * Math.cos(TAU * beat / BEATS[v['tremolo.beat']])) : 0.03; lamps.put(N, T0.x + BULB.x, BULB.y + 0.002 + T0.y, T0.z + BULB.z, 0, 2.0, 1.5, 2.0); lamps.rgb(N, 1, 0.62, 0.25); lamps.glow(N, 2.4 * q);
      if (changed) {
        changed = false; const on = pedals.filter((p) => v[p.id + '.on']).length;
        title.show([[BOARDS[board].name.toUpperCase() + (touched() ? ' *' : ''), 0.5, 0.34, 0.44], [on ? `${on} pedal${on > 1 ? 's' : ''} on` : 'all pedals off', 0.5, 0.76, 0.26, 'center', '#d99a58']]);
        for (let i = 0; i < WAYS; i++) { const a = v[`way${i + 1}.on`]; tags[i].show([[(spots[i] || 'Spot ' + (i + 1)), 0.5, 0.5, 0.62, 'center', a ? '#ffe9c4' : '#8f7f6c']]); lit.color(2 * i, a ? WAY[i] : '#8b8074').cell(2 * i, sheet.cell(a ? 'ON' : 'OFF'), a ? '#1c1512' : '#2a2320').glow(2 * i, a ? 0.75 : 0); const m = v[`way${i + 1}.mode`]; lit.color(2 * i + 1, a ? '#e8dcc2' : '#8b8074').cell(2 * i + 1, sheet.cell(m ? 'BOTH' : 'PEDALS'), '#2a2320').glow(2 * i + 1, a && m ? 0.25 : 0); }
      }
    },
  };
  gear.load(null); return gear;
}
