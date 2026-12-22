// Gear 14: the wave drawing board. Our own design: a cream one-piece computer with plum keys, and a
// thick green screen you draw on: one round of a wave as a line, or its overtones as bars. Four
// drawings lie in the corners of the square on the right, and the light between them is what you hear.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, lathe, rbox, rod, tube } from '../core/geo.js';
import { glowTex } from '../core/textures.js';
import { clamp } from '../core/util.js';
import { BARS, DRAWINGS, NEW_GEAR, POINTS, barsFromWave, waveFromBars } from '../sound/gear/newGear.js';
import { pointAt } from '../sound/gear/wavedraw.js';
import { Many, Piano, Screen, Values, face, noteName, once, printed, same } from './parts.js';
import { Kit, assemble, cap } from './kit.js';
import { Front, sheetOf, slope, wedge } from './front.js';
import { Extras, Keyboard } from './keyboard.js';

export const info = { id: 'wavedraw', name: 'wave drawing board', short: 'Wave drawing board: draw a sound and play it' };
const G = NEW_GEAR.wavedraw, SOUNDS = G.sounds, READY = Object.entries(DRAWINGS), DRAW = ['drawA', 'drawB', 'drawC', 'drawD'], ABCD = ['A', 'B', 'C', 'D'];
export const second = { params: SOUNDS[2].params };

const W = 1.090, PW = 1.060, PD = 0.166, LEAN = 0.36, LOW = { y: 0.066, z: 0.176 }, AT = slope(LOW, LEAN, PD), BACK = -0.215, FLAT = 0.060;
const CREAM = '#e9dcbc', DARK = '#d3c096', PLUM = '#5b3050', INK = '#f8ecd2', MINT = '#7fd3a4', CORAL = '#ee8a6c', GOLD = '#f0bd58', LILAC = '#b79be0', SKY = '#7fbfdc';
const KEYS = { from: 36, count: 49, x: -0.5210, z: 0.1860, y: 0.0620, unit: 0.0262, length: 0.1000 }, KEND = KEYS.x + 29 * KEYS.unit;
const TUBE = { w: 0.760, d: 0.352, lean: 1.04, y: 0.2770, z: -0.0620 }, SC = { w: 0.684, d: 0.266, z: -0.0220 }, ED = { x: -0.1050, z: 0.0000, w: 0.4400, d: 0.1800 }, SQ = { x: 0.2370, z: 0.0000, w: 0.1760, d: 0.1800 }, CHIN = 0.1450; // on the screen: where one draws, and the square

const F = new Front(G.knobs, { ink: INK, words: 0.0108, r: 0.0146 }), R1 = -0.0330, R2 = 0.0320, RC = -0.0225, H0 = -0.0700;
F.head('LIGHT MOVES', -0.5210, -0.3870, H0, MINT).head('THE WAVE', -0.3750, -0.1270, H0, CORAL).head('FILTER', -0.1150, 0.0050, H0, GOLD).head('SHAPE', 0.0170, 0.1370, H0, LILAC).head('PLAYING', 0.1490, 0.2690, H0, SKY).head('SOUNDS', 0.2810, 0.5210, H0, '#f0a9c6');
F.choice('move', -0.4540, RC, 0.1280, { text: '', short: { 'BACK AND FORTH': 'TO AND FRO', 'ONCE PER NOTE': 'EACH NOTE' } }).knob('moveSize', -0.4850, R2, { color: MINT, text: 'FAR' }).knob('moveSpeed', -0.4230, R2, { color: MINT, text: 'FAST' });
F.choice('octave', -0.3110, RC, 0.1160).choice('twins', -0.1910, RC, 0.1160); [['squash'], ['old', 'OLD PC'], ['apart'], ['sub', 'DEEP']].forEach(([id, text], i) => F.knob(id, -0.3440 + i * 0.0620, R2, { color: CORAL, ...(text ? { text } : {}) }));
[['cutoff', 0, 0], ['resonance', 1, 0], ['amount', 0, 1], ['track', 1, 1, 'BY KEY']].forEach(([id, i, j, text]) => F.knob(id, -0.0850 + i * 0.0600, j ? R2 : R1, { color: GOLD, ...(text ? { text } : {}) }));
['attack', 'decay', 'sustain', 'release'].forEach((id, i) => F.knob(id, 0.0470 + (i % 2) * 0.0600, i > 1 ? R2 : R1, { size: 0.0100, color: LILAC })); ['touch', 'glide', 'tune', 'volume'].forEach((id, i) => F.knob(id, 0.1790 + (i % 2) * 0.0600, i > 1 ? R2 : R1, { color: SKY }));

const print = () => printed(PW, PD, (p) => { p.x.fillStyle = '#41203a'; p.x.fillRect(0, 0, 4096, 4096); p.grain(7000, 'rgba(255,230,240,.03)', 'rgba(0,0,0,.07)'); F.print(p); p.text('KEYS 1 TO 8', 0.3385, 0.0060, 0.0098, INK, { sp: 0.1 }); for (const x of [-0.3810, -0.1210, 0.0110, 0.1430, 0.2750]) p.line(x, -0.0580, x, 0.0740, 'rgba(248,236,210,.28)', 0.0011); });

function shell(materials) {
  const B = new Batch(), g = new T.Group(), f = LOW.z; B.add('satin', wedge(W, LOW, AT.top, BACK), { c: CREAM });
  const z0 = f + 0.004, z1 = 0.3020, bed = (a, b, h, c) => B.add('satin', rbox(b - a, h, z1 - z0, 0.006, 2), { p: [(a + b) / 2, h / 2 + 0.010, (z0 + z1) / 2], c });
  bed(-W / 2 + 0.002, KEYS.x - 0.003, FLAT - 0.008, CREAM); bed(KEND + 0.003, W / 2 - 0.002, FLAT - 0.010, CREAM); bed(KEYS.x - 0.006, KEND + 0.006, 0.022, CREAM); B.add('matte', new T.BoxGeometry(KEND - KEYS.x, 0.004, 0.010), { p: [(KEYS.x + KEND) / 2, KEYS.y + 0.001, KEYS.z - 0.004], c: PLUM });
  B.add('satin', rbox(W - 0.012, 0.010, 0.016, 0.004, 2), { p: [0, 0.021, 0.3000], c: PLUM });
  for (const q of [-1, 1]) for (const z of [0.25, -0.16]) B.add('matte', cyl(0.020, 0.017, 0.014, 18), { p: [q * 0.48, 0.007, z], c: '#1d1418' });
  const t = AT.top.y + 0.004;
  // left of the screen: a box for diskettes with one half in; right: a tin with pencils, for the wave
  B.add('satin', rbox(0.112, 0.074, 0.120, 0.008, 3), { p: [-0.4650, t + 0.037, -0.105], c: DARK }); B.add('matte', rbox(0.094, 0.0070, 0.004, 0.002, 1), { p: [-0.4650, t + 0.050, -0.0440], c: '#1d1418' }); B.add('matte', rbox(0.080, 0.0026, 0.060, 0.001, 1), { p: [-0.4650, t + 0.050, -0.0300], c: PLUM }); B.add('matte', rbox(0.050, 0.0030, 0.026, 0.001, 1), { p: [-0.4650, t + 0.0502, -0.0170], c: '#f3e7cc' }); B.add('gloss', rbox(0.012, 0.0070, 0.004, 0.002, 1), { p: [-0.4300, t + 0.028, -0.0440], c: CORAL });
  B.add('metal', lathe([[0.0225, 0], [0.0250, 0.002], [0.0250, 0.062], [0.0262, 0.064], [0.0240, 0.064], [0.0235, 0.006], [0, 0.006]], 26), { p: [0.4700, t, -0.095], c: '#9fb8a8' });
  [['#e8b23c', 0.006, 0.004, 0.02, 0.16], ['#6f9fd0', -0.008, 0.006, -0.05, -0.10], [CORAL, 0.002, -0.009, 0.10, -0.03]].forEach(([c, a, b, u, v]) => { const from = [0.4700 + a, t + 0.008, -0.095 + b], to = [0.4700 + a + u * 0.18, t + 0.118, -0.095 + b + v * 0.18], mid = (k) => from.map((q, i) => q + (to[i] - q) * k); B.add('wood', rod(from, mid(0.90), 0.0040, 6), { c }); B.add('matte', rod(mid(0.90), mid(0.965), 0.0028, 6), { c: '#e9cfa0' }); B.add('matte', rod(mid(0.965), to, 0.0012, 6), { c: '#2a2224' }); });
  B.build(materials, g);
  // the screen: a thick frame, the belly of the tube behind it, a foot
  const S = new Batch(), h = new T.Group(); h.position.set(0, TUBE.y, TUBE.z); h.rotation.x = TUBE.lean; g.add(h); S.add('satin', rbox(TUBE.w, 0.062, TUBE.d, 0.020, 4), { p: [0, -0.0290, 0], c: CREAM }); S.add('satin', rbox(TUBE.w - 0.110, 0.080, TUBE.d - 0.080, 0.026, 3), { p: [0, -0.0800, -0.010], c: DARK });
  S.add('matte', rbox(SC.w + 0.022, 0.0040, SC.d + 0.022, 0.0100, 2), { p: [0, 0.0016, SC.z], c: '#2b2027' }); S.add('matte', rbox(TUBE.w - 0.050, 0.0030, 0.0400, 0.0060, 1), { p: [0, 0.0016, CHIN - 0.0010], c: '#cdb989' });
  for (let i = 0; i < 9; i++) S.add('matte', rbox(TUBE.w - 0.220, 0.0030, 0.0050, 0.0014, 1), { p: [0, -0.1205, -0.09 + i * 0.020], c: '#6d5c48' }); S.build(materials, h);
  const Z = new Batch(); Z.add('satin', rbox(0.300, 0.050, 0.110, 0.010, 3), { p: [0, t + 0.022, -0.130], c: DARK }); Z.add('matte', tube([[0.3000, 0.180, -0.150], [0.3900, 0.150, -0.170], [0.4300, t + 0.006, -0.155], [0.5000, t + 0.004, -0.170]], 0.0040, 30, 8), { c: '#2b2027' }); Z.build(materials, g); return g;
}

/** Lines of light on the screen: `n` of them with POINTS + 1 points each, all in one mesh. */
class Traces {
  constructor(parent, n, y) {
    const N = POINTS + 1; this.N = N; this.p = new Float32Array(n * N * 2 * 3); this.c = new Float32Array(n * N * 2 * 3); const index = [];
    for (let t = 0; t < n; t++) for (let i = 0; i < N * 2; i++) this.p[(t * N * 2 + i) * 3 + 1] = y; for (let t = 0; t < n; t++) for (let i = 0; i < N - 1; i++) { const a = (t * N + i) * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = this.g = new T.BufferGeometry(); g.setIndex(index); g.setAttribute('position', new T.BufferAttribute(this.p, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', new T.BufferAttribute(this.c, 3).setUsage(T.DynamicDrawUsage));
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; parent.add(m);
  }
  /** wave: list or f(i); box: { x, z, w, d }; thick in metres; light: brightness */
  set(t, wave, box, thick, light) {
    const { N, p, c } = this, X = (i) => box.x + (i / POINTS - 0.5) * box.w, Z = (i) => box.z - wave[(i + POINTS) % POINTS] * box.d * 0.5;
    for (let i = 0; i < N; i++) {
      const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), dx = X(b) - X(a), dz = Z(b) - Z(a), l = Math.hypot(dx, dz) || 1, nx = -dz / l * thick / 2, nz = dx / l * thick / 2, x = X(i), z = Z(i), at = (t * N + i) * 6;
      p[at] = x - nx; p[at + 2] = z - nz; p[at + 3] = x + nx; p[at + 5] = z + nz; for (let k = 0; k < 2; k++) { c[at + k * 3] = 0.16 * light; c[at + k * 3 + 1] = 0.95 * light; c[at + k * 3 + 2] = 0.34 * light; }
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true;
  }
}

export function build({ materials }) {
  const group = once('wavedraw', () => shell(materials)).clone(), panel = new T.Group(), flat = new T.Group(), board = new T.Group(); group.name = info.name; panel.position.set(0, AT.y, AT.z); panel.rotation.x = LEAN; board.position.set(0, TUBE.y, TUBE.z); board.rotation.x = TUBE.lean; board.translateY(0.0040); group.add(panel, flat, board); panel.add(face(once('drawPrint', print), PW, PD, 0.88));
  const values = new Values(G.knobs), kit = new Kit('draw', { panel, group, values }), piano = new Piano(flat, { ...KEYS, glow: '#8dffb4', white: '#f3e8cd', black: PLUM }); let port = null, clock = 0, since = 9;
  const extras = new Extras({ kit, values, groups: [...DRAW.map((d) => [d]), ['x', 'y', 'move', 'moveSize', 'moveSpeed'], ['octave'], ['squash', 'old'], ['twins', 'apart', 'sub', 'glide'], ['cutoff', 'resonance', 'amount', 'track'], ['attack', 'decay', 'sustain', 'release'], ['touch', 'volume']] });
  const stand = { x: -0.56, z: 0.68, heading: 2.86 }, rail = { y: 0.062, z: 0.340 }, kb = new Keyboard({ piano, values, presets: SOUNDS, limit: 8, stand, rail, on: (p, v) => { extras.on(p, v); since = 0; }, off: (p) => extras.off(p) }); extras.kb = kb;

  // ---- drawing ----
  let now = 0, bars = false, heights = null, last = null, wait = 0, unsent = null; const old = []; // now: which of the four is on the big screen; heights: its bars; old: the drawings before
  const wave = () => unsent || values.v[DRAW[now]], known = (w) => READY.findIndex(([, d]) => same(d, w)), nameOf = (w) => { const i = known(w); return i < 0 ? 'YOUR OWN' : READY[i][0].toUpperCase(); };
  const remember = () => { old.push([now, wave()]); if (old.length > 24) old.shift(); };
  function send() { if (!unsent) return; const w = unsent; unsent = null; values.set(DRAW[now], w); }
  const put = (w) => { unsent = null; heights = null; values.set(DRAW[now], [...w]); }, choose = (i) => { send(); now = i; heights = null; };
  const change = (label, f) => { remember(); put(f(wave()).map((v) => Math.round(clamp(v, -1, 1) * 1e3) / 1e3)); kit.say(label, 'DRAWING ' + ABCD[now]); };
  const pad = { id: 'paper', kind: 'piano', label: 'THE PAPER', tip: 'Draw one round of the wave here with the mouse. With BARS on: pull the overtones up and down', on: board, x: ED.x, z: ED.z, w: ED.w + 0.006, d: ED.d + 0.006, low: -0.002, h: 0.003 }, square = { id: 'square', kind: 'piano', label: 'BETWEEN THE FOUR', tip: 'Drag the light: the nearer a drawing, the more you hear of it', on: board, x: SQ.x, z: SQ.z, w: SQ.w, d: SQ.d, low: -0.002, h: 0.003 };
  function stroke() { // from where the mouse was to where it is now, without holes
    if (pad.hx === undefined) return; const u = clamp(pad.hx / ED.w + 0.5, 0, 0.9999), v = clamp(-pad.hz / ED.d * 2, -1, 1), from = last || [u, v]; if (last && Math.abs(last[0] - u) < 1e-5 && Math.abs(last[1] - v) < 1e-5) return; last = [u, v];
    if (bars) { heights ||= barsFromWave(wave()); const a = Math.floor(from[0] * BARS), b = Math.floor(u * BARS), n = Math.abs(b - a); for (let i = 0; i <= n; i++) { const k = n ? i / n : 1; heights[a + Math.sign(b - a) * i] = clamp((from[1] + (v - from[1]) * k + 1) / 2 * 1.04 - 0.02, 0, 1); } unsent = waveFromBars(heights); }
    else { const w = [...wave()], a = Math.round(from[0] * POINTS), b = Math.round(u * POINTS), n = Math.abs(b - a); for (let i = 0; i <= n; i++) { const k = n ? i / n : 1; w[(a + Math.sign(b - a) * i) % POINTS] = Math.round((from[1] + (v - from[1]) * k) * 1e3) / 1e3; } unsent = w; }
  }
  const slide = () => { if (square.hx === undefined) return; values.set('x', clamp(square.hx / SQ.w + 0.5, 0, 1)); values.set('y', clamp(square.hz / SQ.d + 0.5, 0, 1)); };
  const smooth = (w) => { let q = w; for (let k = 0; k < 3; k++) q = q.map((v, i) => (q[(i + POINTS - 2) % POINTS] + q[(i + POINTS - 1) % POINTS] * 2 + v * 3 + q[(i + 1) % POINTS] * 2 + q[(i + 2) % POINTS]) / 9); return q; };
  function made() { // a new drawing out of nowhere: a few overtones, or a few corners
    const r = Math.random; if (r() < 0.5) return waveFromBars(Array.from({ length: BARS }, (_, h) => (r() < 0.75 / (1 + h * 0.12) ? r() / (1 + h * (0.1 + r() * 0.35)) : 0))); const n = 3 + Math.floor(r() * 7), c = Array.from({ length: n }, () => r() * 2 - 1), hard = r() < 0.4; return Array.from({ length: POINTS }, (_, i) => { const p = i / POINTS * n, k = Math.floor(p), t = hard ? 0 : p - k; return c[k] * (1 - t) + c[(k + 1) % n] * t; });
  }

  // ---- controls ----
  F.kinds(kit, { skirt: '#cbb98f', ridge: '#a8946a', mark: '#2a1526' }); const sheet = (w, h, size, cols = 4) => sheetOf(w, h, size, cols), CAP = { y: 0.0056, roughness: 0.72 }, T2 = { y: 0.0076, sink: 0.0034, roughness: 0.7, on: board };
  kit.kind('small', { geo: cap(0.0820, 0.0110, 0.0300, 0.0045), words: sheet(0.0780, 0.0200, 54), ...CAP }).kind('letter', { geo: cap(0.0390, 0.0110, 0.0300, 0.0045), words: sheet(0.0340, 0.0235, 62), ...CAP })
    .kind('pick', { geo: cap(0.0330, 0.0110, 0.0290, 0.0045), words: sheet(0.0300, 0.0230, 72), ...T2 }).kind('tool', { geo: cap(0.0580, 0.0110, 0.0290, 0.0045), words: sheet(0.0550, 0.0200, 50), ...T2 }).kind('ready', { geo: cap(0.1180, 0.0110, 0.0290, 0.0045), words: sheet(0.1130, 0.0200, 52), ...T2 })
    .kind('hold', { geo: cap(0.1080, 0.0120, 0.0400, 0.0055), y: 0.0062, sink: 0.0036, roughness: 0.7, words: sheet(0.1000, 0.0250, 64, 2), on: flat }).kind('oct', { geo: cap(0.0520, 0.0120, 0.0400, 0.0055), y: 0.0062, sink: 0.0036, roughness: 0.7, words: sheet(0.0460, 0.0250, 66, 2), on: flat });
  F.controls(kit, { choice: '#f8f0dc' });
  const Cz = { z: CHIN, d: 0.0320, h: 0.0150 }, X0 = -0.3260, on = (b) => (b ? '#8ff0b4' : '#efe4c8');
  ABCD.forEach((t, i) => kit.add('pick', { id: 'draw' + t, label: 'DRAWING ' + t, tip: 'Puts this drawing on the big screen (arrows left and right)', text: t, x: X0 + i * 0.0350, ...Cz, w: 0.0350, act: () => { choose(i); kit.say('DRAWING ' + t, nameOf(wave())); }, tint: () => on(now === i), lit: () => (now === i ? 0.6 : 0) }));
  [['line', 'LINE', 'Draw the wave itself, as a line (key B changes)'], ['bars', 'BARS', 'Pull 32 bars up and down: each is one overtone, low ones left (key B changes)']].forEach(([id, t, tip], i) => kit.add('tool', { id, label: t, tip, text: t, x: -0.1640 + i * 0.0600, ...Cz, w: 0.0600, act: () => { send(); bars = !!i; heights = null; last = null; kit.say(t, i ? 'OVERTONES, LOW ONES LEFT' : 'ONE ROUND OF THE WAVE'); port?.changed(); }, tint: () => on(bars === !!i), lit: () => (bars === !!i ? 0.6 : 0) }));
  const step = (by) => { const i = known(wave()), n = READY.length; remember(); put(READY[i < 0 ? (by > 0 ? 0 : n - 1) : (i + by + n) % n][1]); kit.say('DRAWING ' + ABCD[now], nameOf(wave())); };
  kit.add('ready', { id: 'ready', label: 'READY DRAWINGS', tip: 'Takes a ready-made drawing to start from: the one before or the next one (arrows up and down)', texts: [...READY.map(([t]) => t.toUpperCase()), 'YOUR OWN'].map((t) => `\u25C2 ${t} \u25B8`), says: () => `\u25C2 ${nameOf(wave())} \u25B8`, x: -0.0110, ...Cz, w: 0.1200, color: '#f8f0dc', act: (c) => step(c.hx < 0 ? -1 : 1) });
  [['smooth', 'SMOOTH', 'Rubs the corners off this drawing (key V)', () => change('SMOOTH', smooth)], ['twice', 'TWICE', 'Puts two rounds where one was: an octave higher and brighter', () => change('TWICE', (w) => w.map((_, i) => w[(i * 2) % POINTS]))], ['newone', 'NEW ONE', 'Draws something by itself (key C)', () => change('A NEW ONE', made)], ['undo', 'UNDO', 'Takes the last change to a drawing back, many steps (key N)', () => { send(); const u = old.pop(); if (!u) { kit.say('UNDO', 'NOTHING LEFT'); return; } now = u[0]; put(u[1]); kit.say('UNDO', 'DRAWING ' + ABCD[now]); }]]
    .forEach(([id, t, tip, act], i) => kit.add('tool', { id, label: t, tip, text: t, x: 0.0850 + i * 0.0600 + (i > 2 ? 0.008 : 0), ...Cz, w: 0.0600, color: i === 2 ? '#f3b39d' : '#efe4c8', act }));
  const E = extras.controls(), S1 = { z: -0.0290, d: 0.0320 }, S2 = { z: 0.0220, d: 0.0320 }; kit.add('letter', { ...E.before, x: 0.3180, ...S1, w: 0.0410, color: '#eebad0' }); kit.add('letter', { ...E.next, x: 0.3590, ...S1, w: 0.0410, color: '#eebad0' }); kit.add('small', { ...E.surprise, x: 0.4400, ...S1, w: 0.0840, color: '#f3a58d' }); kit.add('small', { ...E.back, x: 0.4400, ...S2, w: 0.0840, color: '#f8f0dc' });
  const Hz = { z: 0.2420, d: 0.0440, base: FLAT - 0.0006 }; kit.add('hold', { ...E.hold, x: 0.3200, ...Hz, w: 0.1100, tint: () => (extras.hold ? '#8ff0b4' : '#f8f0dc') });
  ['-', '+'].forEach((t, i) => kit.add('oct', { id: i ? 'up' : 'down', label: i ? 'KEYS HIGHER' : 'KEYS LOWER', tip: 'Moves the letters to higher or lower keys (Z and X)', text: i ? '\u25B6' : '\u25C0', x: 0.4210 + i * 0.0590, ...Hz, w: 0.0540, color: LILAC, act: () => { piano.show(clamp(piano.base + (i ? 12 : -12), 36, 60)); kit.say('THE LETTERS', noteName(piano.base) + ' TO ' + noteName(piano.base + 17)); } }));
  kit.done(); kit.more([pad, square, ...piano.controls]);

  // ---- the screen ----
  const glass = new Screen(board, SC.w, SC.d, { px: 1900, color: '#7dffa6', back: '#05170d', bright: 1.15 }); glass.mesh.position.set(0, 0.0004, SC.z); const lines = new Traces(board, 6, 0.0011);
  const U = (x) => (x / SC.w + 0.5), V = (z) => ((z - SC.z) / SC.d + 0.5), box = (x, W2, H, b) => [U(b.x - b.w / 2) * W2, V(b.z - b.d / 2) * H, b.w / SC.w * W2, b.d / SC.d * H];
  function back(x, W2, H, s) {
    const say = (t, a, b, h, al, c, w) => { let z = h * H; x.fillStyle = c; x.textAlign = al; x.textBaseline = 'middle'; do { x.font = `700 ${z}px Consolas, "Courier New", monospace`; z *= 0.95; } while (x.measureText(t).width > W2 * w && z > 8); x.fillText(t, a, b * H); }, [a, b, w, h] = box(x, W2, H, ED), [a2, b2, w2, h2] = box(x, W2, H, SQ), dim = 'rgba(110,255,160,.20)', mid = 'rgba(110,255,160,.42)';
    x.lineWidth = 1.5; x.strokeStyle = dim; x.beginPath(); for (let i = 1; i < 8; i++) { x.moveTo(a + w * i / 8, b); x.lineTo(a + w * i / 8, b + h); } for (let i = 1; i < 4; i++) { x.moveTo(a, b + h * i / 4); x.lineTo(a + w, b + h * i / 4); } for (let i = 1; i < 4; i++) { x.moveTo(a2 + w2 * i / 4, b2); x.lineTo(a2 + w2 * i / 4, b2 + h2); x.moveTo(a2, b2 + h2 * i / 4); x.lineTo(a2 + w2, b2 + h2 * i / 4); } x.stroke();
    x.strokeStyle = mid; x.lineWidth = 2.5; x.strokeRect(a, b, w, h); x.strokeRect(a2, b2, w2, h2); if (!s.bars) { x.beginPath(); x.moveTo(a, b + h / 2); x.lineTo(a + w, b + h / 2); x.stroke(); }
    ABCD.forEach((t, i) => { const e = 0.052 * H; say(t, a2 + (i % 2 ? w2 - e : e), (b2 + (i > 1 ? h2 - e : e)) / H, 0.080, 'center', s.now === i ? '#c8ffd9' : '#4fb878', 0.1); });
    const bright = '#c8ffd9', low = '#5fd48c', L = a, R = a2 + w2, top = 0.062; if (s.tell) { say(s.tell.label, L, top, 0.075, 'left', low, 0.34); say(s.tell.text, L + W2 * 0.36, top, 0.085, 'left', bright, 0.30); } else { say('DRAWING ' + ABCD[s.now], L, top, 0.085, 'left', bright, 0.2); say(s.what, L + W2 * 0.215, top, 0.075, 'left', low, 0.22); }
    say(s.name, R, top, 0.075, 'right', bright, 0.28); say(s.bars ? 'LOW OVERTONES' : 'DRAW HERE', L, 0.950, 0.068, 'left', bright, 0.3); say(s.bars ? 'HIGH' : 'THE DIM LINE IS WHAT YOU HEAR', a + w, 0.950, 0.062, 'right', low, 0.42); say('DRAG THE LIGHT', a2 + w2 / 2, 0.950, 0.062, 'center', low, 0.25);
  }
  const light = new Many(board, once('drawDot', () => new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), 10, { material: new T.MeshBasicMaterial({ map: glowTex(1.7), transparent: true, depthWrite: false, blending: T.AdditiveBlending }), cast: false }), tail = Array.from({ length: 10 }, () => [0.5, 0.5]);
  const poles = new Many(board, once('drawBar', () => new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), BARS, { material: new T.MeshBasicMaterial({ color: new T.Color(0.22, 1.15, 0.45) }), cast: false }), seen = { bars: null, key: '', mix: '' }, mix = new Float32Array(POINTS), CORNER = DRAW.map((_, i) => ({ x: SQ.x + (i % 2 ? 1 : -1) * SQ.w * 0.27, z: SQ.z + (i > 1 ? 1 : -1) * SQ.d * 0.24, w: SQ.w * 0.34, d: SQ.d * 0.20 })), shownWave = [null, null, null, null];
  function look(dt) {
    const v = values.v, live = extras.down.size + extras.ringing.size > 0; since += dt; if (live) clock += dt; const mine = wave(), k = v.move ? since : 0, [px, py] = pointAt(v, clock, k), W4 = [(1 - px) * (1 - py), px * (1 - py), (1 - px) * py, px * py];
    DRAW.forEach((d, i) => { const w = i === now ? mine : v[d], b = Math.round((0.35 + 1.5 * W4[i]) * 12) / 12; if (shownWave[i]?.w !== w || shownWave[i].b !== b) { shownWave[i] = { w, b }; lines.set(i, w, CORNER[i], 0.0016, b); } });
    const key = [px.toFixed(3), py.toFixed(3), now, bars, v.squash.toFixed(3), live].join(); if (key !== seen.mix || seen.w !== mine) { // what is heard: the four mixed, with SQUASH
      seen.mix = key; seen.w = mine; const f = DRAW.map((d, i) => (i === now ? mine : v[d])), bend = 0.5 - 0.42 * v.squash; for (let i = 0; i < POINTS; i++) { const q = i / POINTS, s = (q < bend ? q * 0.5 / bend : 0.5 + (q - bend) * 0.5 / (1 - bend)) * POINTS, a = Math.floor(s) % POINTS; mix[i] = f[0][a] * W4[0] + f[1][a] * W4[1] + f[2][a] * W4[2] + f[3][a] * W4[3]; }
      lines.set(4, mix, bars ? { ...ED, d: 0 } : ED, bars ? 0 : live ? 0.0026 : 0.0016, live ? 0.75 : 0.34); lines.set(5, mine, bars ? { ...ED, d: 0 } : ED, bars ? 0 : 0.0034, 1.7);
    }
    if (bars) heights ||= barsFromWave(mine); const h = bars ? heights.map((q) => q.toFixed(3)).join() : ''; if (h !== seen.bars) { seen.bars = h; for (let i = 0; i < BARS; i++) { const q = bars ? Math.max(0.012, heights[i]) : 1e-5, d = ED.d * 0.96 * q; poles.put(i, ED.x + ((i + 0.5) / BARS - 0.5) * ED.w, 0.0010, ED.z + ED.d * 0.49 - d / 2, 0, bars ? ED.w / BARS * 0.72 : 1e-5, 1, d); } }
    for (let i = tail.length - 1; i > 0; i--) for (const j of [0, 1]) tail[i][j] += (tail[i - 1][j] - tail[i][j]) * Math.min(1, dt * 34); tail[0] = [px, py]; for (let i = 0; i < tail.length; i++) { const s = i ? 0.018 * (1 - i / 11) : 0.036, q = (live ? 1 : 0.6) * (i ? 0.8 * (1 - i / 11) : 2.6); light.put(i, SQ.x + (tail[i][0] - 0.5) * SQ.w, 0.0015 + i * 5e-5, SQ.z + (tail[i][1] - 0.5) * SQ.d, 0, s, 1, s); light.rgb(i, 0.75 * q, 0.62 * q, 0.22 * q); }
    const t = kit.telling, r = kb.current(), s = { now, bars, tell: t && { label: t.label, text: t.text }, what: nameOf(mine), name: r >= 0 ? SOUNDS[r].name.toUpperCase() : 'YOUR OWN SOUND' }; glass.paint(JSON.stringify(s), (x, a, b) => back(x, a, b, s));
  }
  /** The robot only follows with its eyes, so that no arm covers what you draw. */
  const eye = new T.Vector3(), follow = (c) => { eye.set(c.x + (c.hx || 0), 0, c.z + (c.hz || 0)).applyMatrix4(board.matrix); kb.hands.eyes = [eye.x, eye.y, eye.z]; kb.hands.quiet = 0; };

  const gear = assemble(kit, {
    info, sound: 'wavedraw', group, kb, piano, stand, rail, tall: 0.44, camera: { eye: [0.300, 1.120, 1.270], look: [-0.006, 0.190, 0.030], fov: 30.5 },
    hint: 'Draw on the green screen. A to \' and W to P: play. Z X: octave. 1-8: sounds. Arrows: drawings. B: bars. V: smooth. C: new. N: undo. Space: hold. Esc: walk away',
    plug(p) { port = values.port = kb.port = extras.port = p; }, data: () => { send(); return { params: values.all(), pattern: { ...extras.data(), now, bars } }; },
    load(d) { unsent = null; gear.stop(); values.load(d?.params ?? SOUNDS[0].params); for (const w of DRAW) if (values.v[w].length !== POINTS) values.v[w] = values.k.get(w).default; extras.load(d?.pattern); const n = d?.pattern?.now; now = Number.isInteger(n) && n >= 0 && n < 4 ? n : 0; bars = d?.pattern?.bars === true; heights = null; old.length = 0; piano.show(48); kit.left = 0; },
    press(c) { if (c === pad) { remember(); last = null; stroke(); return true; } if (c === square) { slide(); return true; } }, release(c) { if (c === pad) { send(); last = null; } }, turn(c) { if (c === pad || c === square) return true; },
    letGo() { send(); last = null; pad.held = square.held = false; extras.letGo(); },
    key(code, down) {
      const n = /^Digit([1-8])$/.exec(code); if (n) { if (down) { send(); heights = null; extras.choose(n[1] - 1); kit.say('SOUND ' + n[1], SOUNDS[n[1] - 1].name.toUpperCase()); } return true; }
      if (/^Arrow/.test(code)) { if (down) code === 'ArrowUp' || code === 'ArrowDown' ? step(code === 'ArrowUp' ? -1 : 1) : (choose((now + (code === 'ArrowLeft' ? 3 : 1)) % 4), kit.say('DRAWING ' + ABCD[now], nameOf(wave()))); return true; }
      const id = { KeyZ: 'down', KeyX: 'up', Space: 'hold', KeyB: bars ? 'line' : 'bars', KeyV: 'smooth', KeyC: 'newone', KeyN: 'undo' }[code]; if (!id) return false; if (down) gear.press(id); else for (const q of code === 'KeyB' ? ['line', 'bars'] : [id]) gear.release(q); return true;
    },
    update(dt) { if (pad.held) { stroke(); follow(pad); wait -= dt; if (wait <= 0 && unsent) { const w = unsent; values.set(DRAW[now], w); unsent = null; wait = 0.08; } } if (square.held) { slide(); follow(square); } if (seen.last !== values.v[DRAW[now]] && !unsent) { if (!pad.held) heights = null; seen.last = values.v[DRAW[now]]; } look(dt); },
  });
  gear.load(null); gear.update(0.5); return gear;
}
