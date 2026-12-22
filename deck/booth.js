// The DJ booth beside the big desk: a walnut counter with a lit slatted front, and on it our own two-plate deck, the TWO MOONS.
// Only shapes, colours and where everything is. What the parts do: deck/station.js. The screen: deck/screen.js.
// Axes of the booth: the floor is y = 0, the player stands at +z, friends in front of it at -z.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, lathe, plank, rbox, rod, tube } from '../core/geo.js';
import { canvas, toTex } from '../core/textures.js';
import { TAU } from '../core/util.js';
import { Many, face, printed } from '../gear/parts.js';
import { WOOD, crate } from '../world/props.js';

export const SPOT = { x: 11.30, z: 9.35, rot: Math.PI / 2 }, STAND = { x: 0, z: 0.68, heading: Math.PI }; // the front looks west into the room
export const BOARD = 0.860, TOP = 0.934, PZ = 0.036, PW = 1.260, PD = 0.530; // counter; panel: height, middle, size
export const PLATE = { x: 0.385, z: -0.108, r: 0.150, disc: 0.1435, label: 0.050, y: 0.0165 }; // from the middle of the panel
export const GLASS = { w: 1.180, h: 0.300, lean: -0.58, y: 1.080, z: -0.326 }; // the screen, its middle in the axes of the booth
export const GREEN = '#1d463b', DEEP = '#15332c', CREAM = '#f4e8cc', BRASS = '#c9a052', SIDE = ['#ffb14e', '#5cc4f4'], SOFT = ['255,177,78', '92,196,244']; // song 1 is amber, song 2 is blue, everywhere
/** The colours of the eight marks, on the pads and in the waves: a sunset on the left, the sea on the right. */
export const MARKS = [['#ffd36b', '#ffb14e', '#ff9148', '#ff744f', '#f9617a', '#e45c9e', '#c46ac0', '#a07fd6'], ['#8ff0c0', '#62e0c6', '#4ccfd8', '#4fb6ea', '#6a9df5', '#8a8cf5', '#a9a0f8', '#c9baf6']];
export const FADER = { x: 0.130, z: 0.070, travel: 0.092 }, TEMPO = { x: 0.580, z: -0.140, travel: 0.150 }, CROSS = { z: 0.206, travel: 0.176 }, LAMPS = { x: 0.092, n: 8, z: 0.070, step: 0.0125 };
export const at = { knobs: [['high', -0.228], ['mid', -0.170], ['low', -0.112]], filter: -0.044, song: [0.203, -0.236], scratch: [0.203, [-0.160, -0.125, -0.090]], slip: [0.203, -0.032], sync: [0.580, 0.012], cue: [0.565, 0.082], play: [0.565, 0.172], row: 0.0660, pads: { z: [0.134, 0.194], step: 0.0600, w: 0.0550, d: 0.0540 }, start: 0.046 };

const sheen = () => toTex(canvas(512, 512, (x) => { // light on the grooves: it stays where it is while the record turns
  const g = x.createConicGradient(0.35, 256, 256), a = [[0, 0], [0.06, 0.30], [0.10, 0.42], [0.14, 0.26], [0.22, 0], [0.50, 0], [0.56, 0.20], [0.60, 0.30], [0.64, 0.18], [0.72, 0], [1, 0]]; for (const [p, k] of a) g.addColorStop(p, `rgba(255,226,186,${k})`); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
}), { repeat: false });
const vinyl = () => toTex(canvas(1024, 1024, (x) => {
  x.fillStyle = '#0c0b0d'; x.fillRect(0, 0, 1024, 1024); const R = (r) => r / PLATE.disc * 512, ring = (r, w, c) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.arc(512, 512, R(r), 0, TAU); x.stroke(); };
  for (let i = 0, r = 0.0565; r < 0.1395; i++, r += 0.00062) { const n = 0.5 + 0.5 * Math.sin(i * 0.9) * Math.sin(i * 0.37 + 1); ring(r, 1.2, `rgba(${120 + 60 * n},${112 + 50 * n},${118 + 40 * n},${0.10 + 0.16 * n})`); }
  for (const r of [0.0755, 0.0962, 0.1180]) ring(r, 5, '#060607'); ring(0.1415, 4, 'rgba(255,240,220,.16)'); // the gaps between the songs
}), { repeat: false });
/** The label of a record: one of the two moons, and the name of what lies there. */
export function drawLabel(x, S, side, name, by) {
  const c = S / 2, col = SIDE[side], dark = side ? '#0e3a3c' : '#5b2413', big = side ? '#d9f4ea' : '#ffe2a8'; x.fillStyle = col; x.fillRect(0, 0, S, S); x.fillStyle = dark; x.beginPath(); x.arc(c, c, S * 0.455, 0, TAU); x.arc(c, c, S * 0.440, 0, TAU, true); x.fill();
  x.save(); x.beginPath(); x.arc(c, c, S * 0.40, Math.PI, TAU); x.closePath(); x.clip(); x.fillStyle = dark; x.fillRect(0, 0, S, S); x.fillStyle = big; x.beginPath(); x.arc(c, c * 0.62, S * 0.115, 0, TAU); x.fill(); x.fillStyle = dark; x.beginPath(); x.arc(c + (side ? -1 : 1) * S * 0.052, c * 0.585, S * 0.100, 0, TAU); x.fill();
  for (let i = 0; i < 16; i++) { const a = Math.sin(i * 12.99) * 43758.5, b = Math.sin(i * 78.23) * 24634.6; x.fillStyle = big; x.beginPath(); x.arc(c + ((a - Math.floor(a)) - 0.5) * S * 0.72, c * (0.24 + 0.68 * (b - Math.floor(b))), S * 0.004 + S * 0.004 * (i % 3), 0, TAU); x.fill(); } x.restore();
  x.fillStyle = dark; x.textAlign = 'center'; x.textBaseline = 'middle'; const say = (t, y, h, w, wide) => { do { x.font = `${w} ${h}px "Trebuchet MS","Segoe UI",sans-serif`; h *= 0.95; } while (x.measureText(t).width > wide); x.fillText(t, c, y); }; say(name, S * 0.625, S * 0.088, 800, S * 0.70); say(by, S * 0.735, S * 0.058, 600, S * 0.54); say(side ? 'SIDE 2' : 'SIDE 1', S * 0.830, S * 0.050, 700, S * 0.3);
}

const print = () => printed(PW, PD, (p) => {
  const x = p.x; x.fillStyle = GREEN; x.fillRect(0, 0, 9999, 9999); p.grain(16000, 'rgba(230,255,240,.03)', 'rgba(0,0,0,.10)'); p.frame(0, 0, PW - 0.010, PD - 0.010, 0.010, 'rgba(201,160,82,.8)', 0.0014);
  p.field(0, 0.0005, 0.338, PD - 0.020, 0.008, DEEP); const say = (t, a, b, h = 0.0098, c = CREAM) => p.text(t, a, b, h, c, { sp: 0.15 });
  for (const s of [0, 1]) {
    const q = s ? 1 : -1, col = SIDE[s], X = (v) => q * v; x.strokeStyle = `rgba(${SOFT[s]},.85)`; x.lineWidth = p.S(0.0016); x.beginPath(); x.arc(p.X(X(PLATE.x)), p.Z(PLATE.z), p.S(PLATE.r + 0.0062), 0, TAU); x.stroke();
    for (const [id, z] of at.knobs) { p.ticks(X(0.130), z, 0.0178, 10, CREAM, { big: 5, len: 0.0022 }); say({ high: 'HIGH', mid: 'MIDDLE', low: 'BASS' }[id], X(0.130), z + 0.0258, 0.0094); }
    p.field(X(0.130), at.filter, 0.0570, 0.0520, 0.006, `rgba(${SOFT[s]},.20)`); p.ticks(X(0.130), at.filter - 0.0040, 0.0200, 10, CREAM, { big: 5, len: 0.0022 }); say('FILTER', X(0.130), at.filter + 0.0310, 0.0100, col);
    const slot = (sx, z, l) => { p.field(sx, z, 0.0064, l + 0.016, 0.0032, 'rgba(0,0,0,.8)'); for (let i = 0; i <= 10; i++) for (const k of [-1, 1]) p.line(sx + k * 0.0165, z + l * (0.5 - i / 10), sx + k * (i % 5 ? 0.0195 : 0.0225), z + l * (0.5 - i / 10), 'rgba(244,232,204,.8)', 0.0009); };
    slot(X(FADER.x), FADER.z, FADER.travel); say('VOLUME', X(FADER.x), FADER.z + FADER.travel / 2 + 0.0210, 0.0104); slot(X(TEMPO.x), TEMPO.z, TEMPO.travel); say('FASTER', X(TEMPO.x), TEMPO.z - TEMPO.travel / 2 - 0.0200, 0.0084); say('TEMPO', X(TEMPO.x), TEMPO.z + TEMPO.travel / 2 + 0.0230, 0.0098);
    say('SCRATCH', X(at.scratch[0]), at.scratch[1][0] - 0.0290, 0.0092, col); say('JUMP TO A PART', X(PLATE.x), 0.0915, 0.0094, col);
    say(s ? 'SONG 2' : 'SONG 1', X(0.1385), CROSS.z, 0.0100, col);
  }
  p.field(0, -0.1865, 0.1720, 0.1340, 0.006, 'rgba(255,255,255,.06)'); say('EFFECT', 0, -0.2445, 0.0092); for (const k of [-1, 1]) p.ticks(k * 0.036, -0.1735, 0.0178, k < 0 ? 10 : 4, CREAM, { big: k < 0 ? 5 : 1, len: 0.0022 }); say('HOW MUCH', -0.038, -0.1465, 0.0086); say('LENGTH', 0.038, -0.1465, 0.0086);
  p.ticks(0, -0.066, 0.0178, 10, CREAM, { big: 5, len: 0.0022 }); say('LOUDNESS', 0, -0.0375, 0.0092);
  p.field(0, CROSS.z, CROSS.travel + 0.020, 0.0070, 0.0035, 'rgba(0,0,0,.8)'); for (let i = 0; i <= 8; i++) for (const k of [-1, 1]) p.line((i / 8 - 0.5) * CROSS.travel, CROSS.z + k * 0.0225, (i / 8 - 0.5) * CROSS.travel, CROSS.z + k * (i % 4 ? 0.0255 : 0.0285), 'rgba(244,232,204,.8)', 0.0010);
  say('\u25C0  FROM SONG TO SONG  \u25B6', 0, CROSS.z + 0.0400, 0.0104);
});

function body(materials, ground) {
  const B = new Batch(), g = new T.Group(), W = WOOD.walnut, D = WOOD.dark, H = BOARD, w = 1.70, z0 = -0.350, z1 = 0.300;
  // the counter: a thick board on two sturdy sides, a plinth, a closed front with upright slats and warm light behind them
  B.add('lacquer', rbox(w, 0.040, 0.716, 0.012, 3), { p: [0, H - 0.020, -0.018], c: W }); B.add('metal', rbox(w - 0.03, 0.005, 0.004, 0.0015), { p: [0, H - 0.020, -0.3765], c: BRASS });
  for (const s of [-1, 1]) { B.add('wood', rbox(0.040, H - 0.040, z1 - z0, 0.008, 2), { p: [s * (w / 2 - 0.045), (H - 0.040) / 2, (z0 + z1) / 2], c: W }); for (const z of [z0 + 0.05, z1 - 0.05]) B.add('metal', cyl(0.024, 0.020, 0.012, 18), { p: [s * (w / 2 - 0.045), 0.004, z], c: BRASS }); }
  const iw = w - 0.130, fz = z0 + 0.030; B.add('matte', plank(iw, H - 0.130, 0.012), { p: [0, 0.085 + (H - 0.130) / 2, fz + 0.012], c: '#2a170d' }); B.add('wood', rbox(iw, 0.080, 0.030, 0.005), { p: [0, 0.045, fz], c: D }); B.add('wood', rbox(iw, 0.050, 0.030, 0.005), { p: [0, H - 0.066, fz], c: D });
  B.add('glow', plank(iw - 0.02, 0.010, 0.010), { p: [0, H - 0.098, fz + 0.000], c: '#ff9a48', tint: () => 3.4 }); B.add('glow', new T.PlaneGeometry(iw - 0.02, H - 0.180, 1, 10).rotateY(Math.PI), { p: [0, 0.085 + (H - 0.180) / 2, fz + 0.0050], c: '#ff8a3a', tint: (x, y) => 0.10 + 1.5 * Math.exp(-Math.max(0, (H - 0.18) / 2 - y) * 4.6) });
  const n = 31, moon = 0.190; for (let i = 0; i < n; i++) { const x = (i / (n - 1) - 0.5) * (iw - 0.030), l = H - 0.175; B.add('wood', rbox(0.026, l, 0.018, 0.004), { p: [x, 0.085 + l / 2, fz - 0.010], c: i % 3 ? W : '#96683f' }); }
  // the sign of the deck: two moons, one amber and one teal, on a dark round board in front of the slats
  B.within([0, 0.455, fz - 0.024], [0, Math.PI, 0], 1, () => {
    const o = new T.Shape(); o.absellipse(0, 0, 0.330, moon, 0, TAU); const e = new T.ExtrudeGeometry(o, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 40 }); B.add('satin', e, { p: [0, 0, -0.006], c: '#1a2f2a' });
    const crescent = (r, d, q) => { const s = new T.Shape(), a = Math.acos(d / 2 / r); s.absarc(0, 0, r, a, TAU - a, false); s.absarc(d, 0, r, Math.PI + a, Math.PI - a, true); return new T.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false, curveSegments: 36 }).rotateZ(q); };
    B.add('glow', crescent(0.105, 0.070, 0.35), { p: [-0.135, 0.012, 0.010], c: SIDE[0], tint: () => 1.5 }); B.add('glow', crescent(0.105, 0.070, Math.PI - 0.35), { p: [0.135, 0.012, 0.010], c: SIDE[1], tint: () => 1.25 });
    const ring = new T.TorusGeometry(1, 0.0042 / 0.25, 8, 72); ring.scale(0.332, moon + 0.002, 0.25); B.add('metal', ring, { p: [0, 0, 0.012], c: BRASS });
  });
  // the player's side: a shelf with the crates the records came in, and a strip of light under the board
  B.add('wood', rbox(iw + 0.012, 0.026, z1 - fz - 0.02, 0.005), { p: [0, 0.300, (fz + z1) / 2 + 0.01], c: W }); B.add('wood', rbox(0.030, H - 0.350, z1 - fz - 0.06, 0.005), { p: [0, 0.300 + (H - 0.340) / 2, (fz + z1) / 2 - 0.01], c: W }); B.add('glow', plank(iw - 0.1, 0.006, 0.012), { p: [0, H - 0.045, z1 - 0.030], c: '#ffa458', tint: () => 3.2 });
  B.within([-0.400, 0.313, 0.080], [0, 0, 0], 1, () => crate(B, 351)); B.within([0.400, 0.313, 0.080], [0, 0, 0], 1, () => crate(B, 352));
  // ---- the deck ----
  const cw = PW + 0.022, y0 = H + 0.010, ch = TOP - 0.004 - y0; B.add('satin', rbox(cw, ch, PD + 0.020, 0.008, 2), { p: [0, y0 + ch / 2, PZ], c: DEEP }); for (const s of [-1, 1]) { B.add('lacquer', rbox(0.026, ch + 0.018, PD + 0.046, 0.010, 3), { p: [s * (cw / 2 + 0.013), y0 + ch / 2 + 0.004, PZ], c: W }); for (const z of [-0.2, 0.2]) B.add('matte', cyl(0.022, 0.022, 0.012, 16), { p: [s * 0.54, H + 0.005, PZ + z], c: '#141212' }); }
  B.add('lacquer', rbox(cw + 0.002, ch + 0.012, 0.024, 0.009, 3), { p: [0, y0 + ch / 2 + 0.001, PZ + PD / 2 + 0.020], c: W });
  // the screen in its own walnut frame on two brass posts
  const G = GLASS; B.within([0, G.y, G.z], [G.lean, 0, 0], 1, () => {
    B.add('lacquer', rbox(G.w + 0.050, G.h + 0.050, 0.030, 0.013, 3), { p: [0, 0, -0.019], c: W }); B.add('matte', plank(G.w + 0.012, G.h + 0.012, 0.004), { p: [0, 0, -0.0035], c: '#0b0908' }); B.add('metal', rbox(G.w - 0.2, 0.004, 0.003, 0.001), { p: [0, -0.085, -0.0350], c: BRASS });
    B.add('glow', plank(G.w - 0.10, 0.008, 0.006), { p: [0, -G.h / 2 - 0.006, -0.0370], c: '#ff9a48', tint: () => 2.6 }); // light under it, onto the counter
  }); for (const s of [-1, 1]) { B.add('metal', cyl(0.030, 0.034, 0.010, 24), { p: [s * 0.40, H + 0.005, -0.338], c: BRASS }); B.add('metal', rod([s * 0.40, H, -0.338], [s * 0.40, G.y - 0.03, G.z - 0.022], 0.010, 12), { c: BRASS }); }
  // left on the board: a small lamp that lights the deck; right: the headphones
  B.within([-0.752, H, -0.150], [0, 0, 0], 1, () => { B.add('metal', lathe([[0, 0], [0.052, 0], [0.052, 0.008], [0.016, 0.016], [0.008, 0.030], [0, 0.030]], 28), { c: BRASS }); B.add('metal', tube([[0, 0.02, 0], [0, 0.24, 0], [0.015, 0.34, 0.010], [0.075, 0.385, 0.035], [0.120, 0.365, 0.055]], 0.0052, 28, 8), { c: BRASS });
    B.within([0.128, 0.342, 0.058], [0.30, 0, 0.35], 1, () => { B.add('shade', new T.CylinderGeometry(0.020, 0.054, 0.060, 28, 4, true), { p: [0, 0.006, 0], c: '#ff7a30', uv: [2, 0.6, 0, 0], tint: (x, y) => 0.9 + 1.9 * Math.exp(-(((y + 0.012) / 0.020) ** 2)) }); B.add('metal', lathe([[0.021, 0.034], [0.020, 0.040], [0.008, 0.046], [0, 0.046]], 24), { c: BRASS }); B.add('bulb', new T.SphereGeometry(0.015, 12, 10), { p: [0, -0.004, 0], c: '#ffd9a0', tint: () => 8 }); }); });
  B.within([0.752, H, -0.060], [0, 0, 0], 1, () => { B.add('wood', lathe([[0, 0], [0.056, 0], [0.056, 0.012], [0.050, 0.018], [0, 0.018]], 28), { c: W }); B.add('wood', cyl(0.010, 0.012, 0.23, 14), { p: [0, 0.128, 0], c: W }); B.add('wood', rbox(0.030, 0.022, 0.070, 0.010, 2), { p: [0, 0.248, 0], c: W });
    const arc = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; arc.push([Math.cos(a) * 0.072, 0.180 + Math.sin(a) * 0.092, 0]); } B.add('satin', tube(arc, 0.0085, 30, 8), { c: '#2a2224' }); B.add('fabric', tube(arc.slice(2, 9).map(([a, b, c]) => [a * 0.96, b - 0.004, c]), 0.0110, 24, 8), { c: '#7a4a2e' });
    for (const s of [-1, 1]) B.within([s * 0.071, 0.150, 0], [0, 0, s * 0.10], 1, () => { B.add('satin', lathe([[0, 0.022], [0.026, 0.022], [0.037, 0.012], [0.039, 0], [0, 0]], 24), { r: [0, 0, -s * Math.PI / 2], c: '#2a2224' }); B.add('metal', cyl(0.020, 0.020, 0.003, 22), { p: [s * 0.0225, 0, 0], r: [0, 0, Math.PI / 2], c: BRASS }); B.add('fabric', new T.TorusGeometry(0.028, 0.0110, 8, 24), { p: [-s * 0.006, 0, 0], r: [0, Math.PI / 2, 0], c: '#5a3824' }); }); });
  B.build(materials, g); return g;
}
/** Turning part of a side: rim with its dots, record, label. */
function plate(panel, s, shared) {
  const base = new T.Group(), spin = new T.Group(), P = PLATE; base.position.set((s ? 1 : -1) * P.x, 0, P.z); base.add(spin); panel.add(base);
  const disc = new T.Mesh(shared.disc, shared.vinyl); disc.position.y = P.y; disc.receiveShadow = true; spin.add(disc, new T.Mesh(shared.rim, shared.metal));
  const c = canvas(512, 512), tex = toTex(c, { repeat: false }), label = new T.Mesh(shared.label, new T.MeshStandardMaterial({ map: tex, roughness: 0.75 })); label.position.y = P.y + 0.0006; spin.add(label); const shine = new T.Mesh(shared.disc, shared.shine); shine.position.y = P.y + 0.0004; base.add(shine);
  let was = null; return { base, spin, say(name, by) { const k = name + '|' + by; if (k === was) return; was = k; drawLabel(c.getContext('2d'), 512, s, name, by); tex.needsUpdate = true; } };
}
const rimGeo = () => { // the plate itself: a low brass-edged dish; its dots and the white mark show how it turns
  const B = new Batch(), r = PLATE.r; B.add('a', lathe([[r - 0.010, 0.0010], [r, 0.0014], [r + 0.0010, 0.0040], [r, 0.0130], [r - 0.0020, 0.0150], [PLATE.disc - 0.004, 0.0152]], 72), { c: '#d8b468' }); for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; B.add('a', new T.BoxGeometry(0.0036, 0.0060, 0.0030), { p: [Math.sin(a) * (r + 0.0002), 0.0078, Math.cos(a) * (r + 0.0002)], r: [0, a, 0], c: '#3a2a14' }); }
  B.add('a', cyl(0.0033, 0.0036, 0.0150, 14), { p: [0, PLATE.y + 0.0075, 0], c: '#f0d8a0' }); B.add('a', new T.SphereGeometry(0.0033, 12, 8), { p: [0, PLATE.y + 0.0150, 0], c: '#f0d8a0' }); B.add('a', new T.BoxGeometry(0.0070, 0.0009, 0.0520), { p: [0, PLATE.y + 0.0007, -0.0850], c: '#fff6e2' });
  const g = new T.Group(); B.build({ a: new T.MeshStandardMaterial() }, g); return g.children[0].geometry;
};

export class Booth {
  constructor(materials) {
    const group = this.group = body(materials), panel = this.panel = new T.Group(); group.name = 'DJ deck'; panel.position.set(0, TOP, PZ); group.add(panel); panel.add(face(print(), PW, PD, 0.62));
    const shared = { disc: new T.CircleGeometry(PLATE.disc, 72).rotateX(-Math.PI / 2), label: new T.CircleGeometry(PLATE.label, 48).rotateX(-Math.PI / 2), rim: rimGeo(), vinyl: new T.MeshStandardMaterial({ map: vinyl(), roughness: 0.34 }), metal: new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.34 }), shine: new T.MeshBasicMaterial({ map: sheen(), transparent: true, opacity: 0.30, depthWrite: false, blending: T.AdditiveBlending }) };
    // its name, on the back of the screen where friends see it
    const name = new T.Mesh(new T.PlaneGeometry(0.62, 0.15), new T.MeshStandardMaterial({ map: toTex(canvas(1240, 300, (x) => { x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#f0cf8a'; x.font = '800 118px "Trebuchet MS","Segoe UI",sans-serif'; x.letterSpacing = '26px'; x.fillText('TWO MOONS', 633, 150); }), { repeat: false }), transparent: true, roughness: 0.35, metalness: 0.4, emissive: '#c9a052', emissiveIntensity: 0.12, depthWrite: false })); const back = new T.Group(); back.position.set(0, GLASS.y, GLASS.z); back.rotation.x = GLASS.lean; name.rotation.y = Math.PI; name.position.set(0, 0.020, -0.0346); back.add(name); group.add(back);
    this.plates = [plate(panel, 0, shared), plate(panel, 1, shared)]; const L = LAMPS; this.lamps = new Many(panel, new T.BoxGeometry(1, 1, 1), L.n * 2, { material: new T.MeshBasicMaterial(), cast: false }); this.lit = new Float32Array(L.n * 2).fill(-1);
    for (let i = 0; i < L.n * 2; i++) this.lamps.put(i, (i < L.n ? -1 : 1) * L.x, 0.001, L.z + ((L.n - 1) / 2 - i % L.n) * L.step, 0, 0.0100, 0.0030, 0.0085);
  }
  /** level 0..1 of a side on its little lamps */
  level(s, v) { const n = LAMPS.n, C = s ? [0.30, 1.0, 0.86] : [1.0, 0.56, 0.16]; for (let i = 0; i < n; i++) { const k = Math.max(0, Math.min(1, v * n - i)), j = s * n + i; if (Math.abs(k - this.lit[j]) < 0.02) continue; this.lit[j] = k; const hot = i === n - 1; this.lamps.rgb(j, ...(hot ? [0.10 + 2.6 * k, 0.03 + 0.5 * k, 0.02 + 0.2 * k] : C.map((c) => c * (0.06 + 1.7 * k)))); } }
}
