// What the pedals look like. Our own shapes and drawings: every pedal has its own outline, colour, big
// plain word, one line that says what it does, and a small drawing or something that really moves.
// All pedals are one mesh (every pedal is a bone of it, so it can be moved to another place), and
// everything printed on them is one picture.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, lathe, rbox, tube } from '../core/geo.js';
import { CREAM, printed } from '../gear/parts.js';
import { PEDALS } from '../sound/pedals/board.js';

export const PW = 0.202, PD = 0.226, H = 0.040; // size of a pedal; its flat top is H high
const INK = '#140d0a', TAU = Math.PI * 2;

/** name, one line, body colour, colour of the print, colour of the knob caps, outline, lamp */
export const LOOKS = {
  squeeze: { name: 'SQUEEZE', what: 'loud and soft evened out', body: '#2f7f78', ink: CREAM, cap: '#bfe6dc', shape: 'waist' },
  wah: { name: 'WAH', what: 'a mouth that opens and shuts', body: '#33343c', ink: CREAM, cap: '#d9d3c4', shape: 'round' },
  octave: { name: 'OCTAVE', what: 'a deeper and a higher twin', body: '#64499c', ink: '#efe2ff', cap: '#d8c4f6', shape: 'sharp' },
  fuzz: { name: 'FUZZ', what: 'woolly wall of buzz', body: '#9a4a26', ink: '#ffe2c0', cap: '#f0b98a', shape: 'barrel' },
  warm: { name: 'WARM', what: 'a soft growl', body: '#c4862c', ink: INK, cap: '#fff0cc', shape: 'round' },
  heavy: { name: 'HARD', what: 'sharp and roaring', body: '#741b29', ink: '#ffd9d2', cap: '#e79a94', shape: 'cut' },
  ring: { name: 'RING', what: 'robots and broken bells', body: '#46525c', ink: '#c9f3df', cap: '#a5dcc4', shape: 'eight' },
  crusher: { name: 'CRUSH', what: 'a cheap old toy', body: '#8a9f3c', ink: INK, cap: '#e6f0b4', shape: 'stairs' },
  phaser: { name: 'PHASER', what: 'a slow swirl', body: '#bb5680', ink: '#fff0f4', cap: '#f6c6d8', shape: 'barrel' },
  flanger: { name: 'FLANGER', what: 'a jet flies over', body: '#33559c', ink: '#e4ecff', cap: '#b9ccf6', shape: 'cut' },
  chorus: { name: 'CHORUS', what: 'one becomes many', body: '#4b9cc2', ink: '#10262f', cap: '#e2f5fc', shape: 'waist' },
  tremolo: { name: 'TREMOLO', what: 'loud, soft, loud, soft', body: '#dccfaa', ink: INK, cap: '#8f4a34', shape: 'sharp' },
  amp: { name: 'AMP', what: 'tubes and a speaker', body: '#432f23', ink: '#f0cf90', cap: '#e9cf98', shape: 'sharp' },
  rotary: { name: 'ROTARY', what: 'a speaker that turns', body: '#8a5731', ink: '#ffe9c4', cap: '#f0d2a0', shape: 'eight' },
  bucket: { name: 'BUCKETS', what: 'echo that sinks in the dark', body: '#2a6242', ink: '#dff5e2', cap: '#a9dcb6', shape: 'round' },
  tape: { name: 'TAPE', what: 'echo on a worn tape', body: '#b3ab9b', ink: INK, cap: '#5c5448', shape: 'round' },
  spring: { name: 'SPRING', what: 'splashy little room', body: '#cf6d52', ink: '#fff1e2', cap: '#ffd3bf', shape: 'stairs' },
  hall: { name: 'HALL', what: 'a huge room with a choir', body: '#25325e', ink: '#dbe4ff', cap: '#a9b8ea', shape: 'arch' },
};

/** Where the knobs of a pedal are, from its middle: [knob id, x, z]. The wah's rocker is no knob. */
export function dials(P) {
  const ids = P.knobs.map((k) => k.id).filter((id) => !(P.id === 'wah' && id === 'foot')), n = ids.length;
  if (P.id === 'wah') return ids.map((id, i) => [id, -0.069 + i * 0.046, -0.080]);
  if (n === 4) return ids.map((id, i) => [id, i % 2 ? -0.014 : -0.068, i < 2 ? -0.081 : -0.026]);
  return ids.map((id, i) => [id, [-0.066, -0.004, 0.062][i % 3], i < 3 ? -0.081 : -0.026]);
}
/** The free place where the drawing or the moving thing sits. */
const spot = (P) => (P.knobs.length === 4 ? [0.056, -0.055, 1] : P.knobs.length === 5 ? [0.063, -0.021, 0.62] : null);
export const SWITCH = { x: 0, z: 0.084 }, LAMP = { x: -0.052, z: 0.084 }, NAME = { z: 0.030, d: 0.026 };
export const ROCKER = { x: 0.041, z: 0.014, w: 0.096, d: 0.100 };

// ---- outlines ----
function outline(kind) {
  const w = PW / 2, d = PD / 2, s = new T.Shape(), poly = (pts) => { pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
  if (kind === 'round' || kind === 'sharp') { const r = kind === 'round' ? 0.024 : 0.007; s.moveTo(-w + r, -d); s.lineTo(w - r, -d); s.quadraticCurveTo(w, -d, w, -d + r); s.lineTo(w, d - r); s.quadraticCurveTo(w, d, w - r, d); s.lineTo(-w + r, d); s.quadraticCurveTo(-w, d, -w, d - r); s.lineTo(-w, -d + r); s.quadraticCurveTo(-w, -d, -w + r, -d); return s; }
  if (kind === 'cut') { const c = 0.022; return poly([[-w + c, -d], [w - c, -d], [w, -d + c], [w, d - c], [w - c, d], [-w + c, d], [-w, d - c], [-w, -d + c]]); }
  if (kind === 'eight') { const c = 0.040, e = 0.014; return poly([[-w + e, -d], [w - e, -d], [w, -d + e], [w, d - c], [w - c * 0.7, d], [-w + c * 0.7, d], [-w, d - c], [-w, -d + e]]); }
  if (kind === 'stairs') { const c = 0.012; return poly([[-w + 2 * c, -d], [w - 2 * c, -d], [w - 2 * c, -d + c], [w - c, -d + c], [w - c, -d + 2 * c], [w, -d + 2 * c], [w, d - 2 * c], [w - c, d - 2 * c], [w - c, d - c], [w - 2 * c, d - c], [w - 2 * c, d], [-w + 2 * c, d], [-w + 2 * c, d - c], [-w + c, d - c], [-w + c, d - 2 * c], [-w, d - 2 * c], [-w, -d + 2 * c], [-w + c, -d + 2 * c], [-w + c, -d + c], [-w + 2 * c, -d + c]]); }
  const r = 0.012;
  if (kind === 'waist') { s.moveTo(-w + r, -d); s.lineTo(w - r, -d); s.quadraticCurveTo(w, -d, w, -d + r); s.quadraticCurveTo(w - 0.016, 0, w, d - r); s.quadraticCurveTo(w, d, w - r, d); s.lineTo(-w + r, d); s.quadraticCurveTo(-w, d, -w, d - r); s.quadraticCurveTo(-w + 0.016, 0, -w, -d + r); s.quadraticCurveTo(-w, -d, -w + r, -d); return s; }
  if (kind === 'barrel') { const b = 0.010; s.moveTo(-w + b + r, -d); s.lineTo(w - b - r, -d); s.quadraticCurveTo(w - b, -d, w - b + 0.002, -d + r); s.quadraticCurveTo(w + b * 0.7, 0, w - b + 0.002, d - r); s.quadraticCurveTo(w - b, d, w - b - r, d); s.lineTo(-w + b + r, d); s.quadraticCurveTo(-w + b, d, -w + b - 0.002, d - r); s.quadraticCurveTo(-w - b * 0.7, 0, -w + b - 0.002, -d + r); s.quadraticCurveTo(-w + b, -d, -w + b + r, -d); return s; }
  s.moveTo(-w, -d); s.lineTo(w, -d); s.lineTo(w, d - 0.030); s.quadraticCurveTo(w, d - 0.004, w - 0.05, d - 0.003); s.quadraticCurveTo(0, d + 0.004, -w + 0.05, d - 0.003); s.quadraticCurveTo(-w, d - 0.004, -w, d - 0.030); s.closePath(); return s; // arch: round at the back
}
const bodies = new Map();
function body(kind) { if (!bodies.has(kind)) { const g = new T.ExtrudeGeometry(outline(kind), { depth: H - 0.007, bevelEnabled: true, bevelSize: 0.0035, bevelOffset: -0.0035, bevelThickness: 0.0035, bevelSegments: 2, curveSegments: 8 }); g.translate(0, 0, 0.0035); g.rotateX(-Math.PI / 2); bodies.set(kind, g); } return bodies.get(kind); }

// ---- the solid parts ----
/** Bones: one per pedal, then the things that move by themselves. */
export const MOVERS = ['rocker', 'reel1', 'reel2', 'horn', 'hoop', 'swirl'];
export function solids(materials, parent) {
  const B = new Batch({ skin: true }), n = PEDALS.length, bone = (name) => n + MOVERS.indexOf(name), rest = {};
  PEDALS.forEach((P, i) => {
    const L = LOOKS[P.id], add = (m, g, o) => B.add(m, g, { ...o, bone: i }), s = spot(P);
    add(P.id === 'crusher' || P.id === 'amp' || P.id === 'fuzz' ? 'matte' : P.id === 'heavy' || P.id === 'flanger' ? 'shiny' : 'enamel', body(L.shape), { c: L.body, tint: (x, y, z) => (y < H * 0.5 ? 0.82 : 1) });
    for (const x of [-1, 1]) for (const z of [-1, 1]) add('metal', cyl(0.0036, 0.0036, 0.0016, 6), { p: [x * (PW / 2 - 0.0105), H + 0.0004, z * (PD / 2 - (L.shape === 'eight' && z > 0 || L.shape === 'stairs' ? 0.027 : 0.0105))], c: '#c9c2b4' });
    for (const x of [-1, 1]) { add('metal', cyl(0.0075, 0.0075, 0.012, 12), { p: [x * (PW / 2 + 0.001), 0.019, -0.045], r: [0, 0, Math.PI / 2], c: '#bdb6a8' }); }
    add('metal', lathe([[0.0265, 0], [0.0265, 0.002], [0.0235, 0.0052], [0.0215, 0.0052]], 24), { p: [SWITCH.x, H, SWITCH.z], c: '#cfc8b8' }); // ring around the foot switch
    add('metal', lathe([[0.0105, 0], [0.0105, 0.0030], [0.0082, 0.0042]], 16), { p: [LAMP.x, H, LAMP.z], c: '#d8d0be' });
    if (P.id === 'wah') { // the rocking part and what holds it
      for (const x of [-1, 1]) add('metal', rbox(0.006, 0.020, 0.030, 0.002), { p: [ROCKER.x + x * (ROCKER.w / 2 + 0.004), H + 0.009, ROCKER.z], c: '#b9b2a2' });
      const r = bone('rocker'), R = (m, g, o) => B.add(m, g, { ...o, bone: r }); rest.rocker = [i, ROCKER.x, H + 0.014, ROCKER.z];
      R('satin', rbox(ROCKER.w, 0.011, ROCKER.d, 0.004, 2), { c: '#15161a' }); R('metal', rbox(ROCKER.w + 0.003, 0.004, ROCKER.d + 0.003, 0.0015), { p: [0, -0.004, 0], c: '#c7bfae' });
      for (let k = 0; k < 9; k++) R('matte', rbox(ROCKER.w - 0.018, 0.0032, 0.0055, 0.0012), { p: [0, 0.0065, -0.040 + k * 0.0100], c: k === 0 || k === 8 ? '#e0a94a' : '#3b3d46' });
    }
    if (P.id === 'tape') { add('gloss', rbox(0.062, 0.003, 0.038, 0.0014), { p: [s[0], H + 0.0008, s[1]], c: '#221d1a' }); for (const k of [1, 2]) { const x = s[0] + (k === 1 ? -0.0145 : 0.0145), b = bone('reel' + k); rest['reel' + k] = [i, x, H + 0.004, s[1] - 0.002]; B.add('matte', cyl(k === 1 ? 0.0128 : 0.0100, k === 1 ? 0.0128 : 0.0100, 0.0024, 24), { c: '#7a4a30', bone: b }); B.add('satin', cyl(0.0058, 0.0058, 0.0042, 18), { c: '#f1e4c8', bone: b }); for (let q = 0; q < 3; q++) B.add('satin', new T.BoxGeometry(0.0020, 0.0012, 0.0100), { p: [0, 0.0022, 0], r: [0, q * TAU / 3 + 0.3, 0], c: '#2a2320', bone: b }); } add('metal', rbox(0.008, 0.005, 0.006, 0.001), { p: [s[0], H + 0.004, s[1] + 0.0145], c: '#cfc8b8' }); }
    if (P.id === 'rotary') { const b = bone('horn'); rest.horn = [i, s[0], H + 0.006, s[1]]; add('matte', cyl(0.0335, 0.0335, 0.002, 32), { p: [s[0], H + 0.0006, s[1]], c: '#1d1512' }); add('metal', new T.TorusGeometry(0.0335, 0.0022, 8, 40), { p: [s[0], H + 0.0012, s[1]], r: [Math.PI / 2, 0, 0], c: '#d2a660' });
      B.add('satin', cyl(0.0055, 0.0055, 0.008, 16), { c: '#e9dcc0', bone: b }); for (const q of [0, 1]) B.add('satin', cyl(q ? 0.0070 : 0.0108, 0.0030, 0.026, 18), { p: [q ? -0.015 : 0.015, 0.001, 0], r: [0, 0, q ? Math.PI / 2 : -Math.PI / 2], s: [0.62, 1, 1], c: q ? '#c9a468' : '#f0d9a8', bone: b }); }
    if (P.id === 'ring') { const b = bone('hoop'); rest.hoop = [i, s[0], H + 0.022, s[1]]; add('metal', cyl(0.004, 0.009, 0.006, 16), { p: [s[0], H + 0.002, s[1]], c: '#9fb0ae' }); B.add('metal', new T.TorusGeometry(0.0195, 0.0036, 12, 36), { c: '#a9e4cb', bone: b }); B.add('gloss', new T.SphereGeometry(0.0065, 16, 12), { c: '#eafff4', bone: b }); }
    if (P.id === 'phaser') { const b = bone('swirl'); rest.swirl = [i, s[0], H + 0.0026, s[1]]; add('metal', new T.TorusGeometry(0.0325, 0.0020, 8, 40), { p: [s[0], H + 0.001, s[1]], r: [Math.PI / 2, 0, 0], c: '#f0d5df' }); B.add('gloss', cyl(0.0315, 0.0315, 0.0024, 40), { c: '#7d2c50', bone: b }); for (let a = 0; a < 3; a++) { const pts = []; for (let k = 0; k <= 14; k++) { const q = k / 14, w = a * TAU / 3 + q * 3.3; pts.push([Math.cos(w) * (0.003 + q * 0.0265), 0.0016, Math.sin(w) * (0.003 + q * 0.0265)]); } B.add('satin', tube(pts, 0.0019, 28, 6), { s: [1, 0.6, 1], c: ['#ffd9e8', '#ff9fc4', '#fff4f8'][a], bone: b }); } }
    if (P.id === 'spring') for (const [k, z] of [-0.013, 0.013].entries()) { const pts = []; for (let q = 0; q <= 120; q++) { const w = q / 120 * TAU * (k ? 9 : 11); pts.push([s[0] - 0.026 + q / 120 * 0.052, H + 0.008 + Math.sin(w) * 0.0064, s[1] + z + Math.cos(w) * 0.0064]); } add('metal', tube(pts, 0.0011, 190, 5), { c: k ? '#ffe7d4' : '#e6ded2' }); for (const x of [-1, 1]) add('metal', rbox(0.003, 0.015, 0.016, 0.001), { p: [s[0] + x * 0.028, H + 0.007, s[1] + z], c: '#8f8a80' }); }
    if (P.id === 'tremolo') add('metal', lathe([[0.0225, 0], [0.0225, 0.003], [0.0185, 0.0065], [0.0172, 0.003]], 28), { p: [s[0], H, s[1]], c: '#b98d4c' });
    if (P.id === 'amp') { for (let k = 0; k < 5; k++) add('metal', cyl(0.0024, 0.0024, 0.004, 8), { p: [0.070, H + 0.001, 0.070 + k * 0.007], c: '#d2a660' }); }
  });
  // The lamp hangs right above: a glossier paint would throw it straight into the player's eyes, in every place on the board.
  const paint = (roughness) => ({ into: 'solid', rm: [roughness, 0] }), out = B.build({ ...materials, enamel: paint(0.70), shiny: paint(0.52) }, parent); return { meshes: Object.values(out), rest };
}
/** The bulb of the tremolo that beats with the sound: place from the middle of the pedal. */
export const BULB = { x: 0.056, z: -0.055, y: H + 0.004 };

// ---- the print: one picture with all faces ----
const DRAW = { // each inside a square of -1..1 around its place; l = a line through points
  squeeze: (d) => { for (const s of [-1, 1]) { d.l([[-0.9, 0.86 * s], [0.9, 0.86 * s]], 0.13); d.l([[0, 0.80 * s], [0, 0.42 * s]], 0.09); d.l([[-0.16, 0.58 * s], [0, 0.40 * s], [0.16, 0.58 * s]], 0.09); } d.l(d.wave(-0.9, 0.9, (q) => Math.sin(q * TAU * 3) * 0.17), 0.08); },
  octave: (d) => { for (const [x, y, s] of [[-0.35, 0.42, 1.15], [0.42, -0.36, 0.72]]) { d.o(x - 0.12 * s, y + 0.18 * s, 0.17 * s, true); d.l([[x + 0.03 * s, y + 0.18 * s], [x + 0.03 * s, y - 0.55 * s], [x + 0.30 * s, y - 0.38 * s]], 0.08 * s); } d.l([[-0.72, -0.05], [-0.72, -0.75]], 0.07); d.l([[-0.88, -0.55], [-0.72, -0.78], [-0.56, -0.55]], 0.07); d.l([[0.78, 0.15], [0.78, 0.82]], 0.07); d.l([[0.62, 0.62], [0.78, 0.85], [0.94, 0.62]], 0.07); },
  fuzz: (d) => { const p = []; for (let i = 0; i <= 44; i++) { const a = i / 44 * TAU, r = i % 2 ? 0.92 : 0.60; p.push([Math.cos(a) * r, Math.sin(a) * r * 0.86]); } d.l(p, 0.07); d.o(-0.22, -0.12, 0.10, true); d.o(0.22, -0.12, 0.10, true); d.l([[-0.28, 0.20], [-0.14, 0.30], [0, 0.20], [0.14, 0.30], [0.28, 0.20]], 0.07); },
  warm: (d) => { d.o(0, 0, 0.36, true); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; d.l([[Math.cos(a) * 0.52, Math.sin(a) * 0.52], [Math.cos(a) * (i % 2 ? 0.72 : 0.90), Math.sin(a) * (i % 2 ? 0.72 : 0.90)]], 0.10); } },
  heavy: (d) => d.f([[0.20, -1], [-0.55, 0.12], [-0.08, 0.12], [-0.24, 1], [0.58, -0.22], [0.10, -0.22], [0.42, -1]]),
  crusher: (d) => { const s = [0, 0.5, 0.85, 0.5, 0, -0.5, -0.85, -0.5, 0], p = []; s.forEach((v, i) => { const x = -0.95 + i * 0.21; p.push([x, -v * 0.85], [x + 0.21, -v * 0.85]); }); d.l(p, 0.11); },
  flanger: (d) => { d.f([[-0.95, 0.10], [0.45, -0.34], [0.86, -0.38], [0.92, -0.26], [0.60, -0.10], [-0.42, 0.24]]); d.f([[0.18, -0.16], [-0.30, -0.86], [-0.48, -0.80], [-0.24, -0.06]]); d.f([[0.10, 0.02], [0.16, 0.72], [-0.04, 0.72], [-0.32, 0.14]]); for (const y of [0.52, 0.74, 0.94]) d.l([[-0.95, y - 0.05], [-0.38 - (y - 0.5) * 0.3, y - 0.18]], 0.05); },
  chorus: (d) => [0, 1, 2].forEach((k) => d.l(d.wave(-0.95, 0.95, (q) => -0.42 + k * 0.42 + Math.sin(q * TAU * 1.5 + k * 0.9) * 0.26), 0.10 - k * 0.015)),
  bucket: (d) => [0, 1, 2].forEach((k) => { const x = -0.62 + k * 0.60, y = -0.50 + k * 0.46, s = 0.30 - k * 0.035; d.f([[x - s, y - s], [x + s, y - s], [x + s * 0.7, y + s], [x - s * 0.7, y + s]], 1 - k * 0.28); d.l([[x - s, y - s], [x - s * 0.6, y - s * 1.9], [x + s * 0.6, y - s * 1.9], [x + s, y - s]], 0.05, 1 - k * 0.28); }),
  hall: (d) => [1, 0.70, 0.42, 0.18].forEach((s, k) => { const p = [[-0.88 * s, 0.86]]; for (let i = 0; i <= 14; i++) { const a = Math.PI - i / 14 * Math.PI; p.push([Math.cos(a) * 0.88 * s, 0.86 - 0.86 * s - Math.sin(a) * 0.88 * s]); } p.push([0.88 * s, 0.86]); d.l(p, 0.08 - k * 0.012, 1 - k * 0.16); }),
};
export function facePrint() {
  const K = 2600, tex = printed(PW * 6, PD * 3, (p) => {
    p.x.clearRect(0, 0, 8192, 8192);
    PEDALS.forEach((P, i) => {
      const L = LOOKS[P.id], cx = (i % 6 - 2.5) * PW, cz = (Math.floor(i / 6) - 1) * PD, c = L.ink, X = (x) => cx + x, Z = (z) => cz + z, dark = c === INK || c[1] < '4';
      for (const [id, x, z] of dials(P)) {
        const k = P.knobs.find((q) => q.id === id), r = 0.0150;
        if (k.steps) { const n = k.steps.length - 1; for (let j = 0; j <= n; j++) { const [a, b] = p.around(X(x), Z(z), r + 0.0052, j, n); p.x.fillStyle = c; p.x.beginPath(); p.x.arc(p.X(a), p.Z(b), p.S(0.0013), 0, 7); p.x.fill(); } }
        else p.ticks(X(x), Z(z), r + 0.0030, 10, c, { big: 5, len: 0.0020, more: 0.0014, t: 0.0008 });
        p.text(k.label, X(x), Z(z + 0.0262), k.label.length > 7 ? 0.0074 : 0.0084, c, { sp: 0.25 });
      }
      // the big word on its own field, and what it does
      p.x.globalAlpha = 1; const w = P.id === 'wah' ? 0.072 : PW - 0.030, nx = P.id === 'wah' ? -0.057 : 0;
      if (P.id !== 'wah') { p.field(X(0), Z(NAME.z), w, 0.0215, 0.005, c); const w2 = dark ? '#fbf3e0' : '#1a0f0c'; for (const o of [-0.0004, 0.0004]) p.text(L.name, X(o), Z(NAME.z), 0.0155, w2, { w: 900, sp: 1.6 }); p.text(L.what, X(0), Z(0.0502), 0.0082, c, { w: 700, sp: 0.4 }); }
      else { p.text('WAH', X(nx), Z(-0.014), 0.0175, c, { w: 900, sp: 0.6 }); ['a mouth', 'that opens', 'and shuts'].forEach((t, k) => p.text(t, X(nx), Z(0.008 + k * 0.0125), 0.0076, c, { w: 700, sp: 0.2 })); }
      const s = spot(P), f = DRAW[P.id]; if (!s || !f) return;
      const u = 0.0300 * s[2], at = ([a, b]) => [p.X(X(s[0]) + a * u), p.Z(Z(s[1]) + b * u)];
      f({ l(q, t, a = 1) { p.x.globalAlpha = a; p.x.strokeStyle = c; p.x.lineWidth = p.S(t * u); p.x.lineJoin = p.x.lineCap = 'round'; p.x.beginPath(); q.forEach((v, j) => (j ? p.x.lineTo(...at(v)) : p.x.moveTo(...at(v)))); p.x.stroke(); p.x.globalAlpha = 1; },
        f(q, a = 1) { p.x.globalAlpha = a; p.x.fillStyle = c; p.x.beginPath(); q.forEach((v, j) => (j ? p.x.lineTo(...at(v)) : p.x.moveTo(...at(v)))); p.x.closePath(); p.x.fill(); p.x.globalAlpha = 1; },
        o(a, b, r) { p.x.fillStyle = c; p.x.beginPath(); p.x.arc(...at([a, b]), p.S(r * u), 0, 7); p.x.fill(); }, wave: (a, b, g) => Array.from({ length: 41 }, (_, j) => [a + (b - a) * j / 40, g(j / 40)]) });
    });
    const amp = PEDALS.findIndex((P) => P.id === 'amp'); { const cx = (amp % 6 - 2.5) * PW, cz = (Math.floor(amp / 6) - 1) * PD; p.x.strokeStyle = 'rgba(240,207,144,.55)'; p.x.lineWidth = p.S(0.0011); for (let k = 0; k < 7; k++) { p.x.beginPath(); p.x.moveTo(p.X(cx + 0.030), p.Z(cz + 0.066 + k * 0.0056)); p.x.lineTo(p.X(cx + 0.062), p.Z(cz + 0.066 + k * 0.0056)); p.x.stroke(); } }
  }, K); return tex;
}
export function faces(parent) {
  const B = new Batch({ skin: true }), g = new T.PlaneGeometry(PW, PD).rotateX(-Math.PI / 2);
  PEDALS.forEach((_, i) => B.add('face', g, { p: [0, H + 0.0004, 0], uv: [1 / 6, 1 / 3, (i % 6) / 6, (2 - Math.floor(i / 6)) / 3], bone: i }));
  const m = new T.MeshStandardMaterial({ map: facePrint(), transparent: true, roughness: 1, envMapIntensity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return Object.values(B.build({ face: m }, parent, { cast: false }));
}
