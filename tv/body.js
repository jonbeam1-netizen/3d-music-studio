// The old TV itself: a DUSKBOX, walnut and cream, on a wooden crate; under it the CRUMB, a game box with two controllers on
// curly cables. All of it made up here. Axes: floor y = 0, middle of the crate in x and z, the screen looks to +z.
import * as T from '../lib/three.module.min.js';
import { Batch, blob, cyl, extrude, plank, rbox, rod } from '../core/geo.js';
import { clamp, smooth } from '../core/util.js';

export const GLASS = { x: -0.078, y: 0.615, z: 0.2075, w: 0.448, h: 0.336 }, KNOB = { x: 0.243, y: 0.735, z: 0.222, r: 0.031 }, WIDE = 1.0, DEEP = 0.56;
const CREAM = '#f1e2c0', WOOD = '#a8683c', DARK = '#33241f', TEAL = '#2f8a82', LAMP = '#f0ab3c';
const round = (w, h, r, x = 0, y = 0, S = T.Shape) => { const s = new S(), a = x - w / 2, b = y - h / 2; s.moveTo(a + r, b); s.lineTo(a + w - r, b); s.quadraticCurveTo(a + w, b, a + w, b + r); s.lineTo(a + w, b + h - r); s.quadraticCurveTo(a + w, b + h, a + w - r, b + h); s.lineTo(a + r, b + h); s.quadraticCurveTo(a, b + h, a, b + h - r); s.lineTo(a, b + r); s.quadraticCurveTo(a, b, a + r, b); return s; };

/** Words and pictures on TV, knobs, game box and cartridges: one small sheet. */
function sheet() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), F = '"Trebuchet MS", "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = (t, x, y, size, color, style = 700) => { g.font = `${style} ${size}px ${F}`; g.fillStyle = color; g.fillText(t, x, y); };
  w('Duskbox', 100, 32, 44, '#5b3a22', 'italic 700'); w('SOUND', 280, 18, 24, CREAM); w('TUNING', 430, 18, 24, CREAM); w('CRUMB', 290, 60, 34, CREAM, 800);
  for (const [x, color, a, b] of [[0, '#241a33', 'LOOSE', 'SPARK'], [128, '#7b3b45', 'TIN', 'CAN'], [256, '#3c5b3a', 'MOSS', 'BOSS'], [384, '#35508a', 'WOW', 'FLUTTER']]) { g.fillStyle = color; g.fillRect(x + 4, 100, 120, 152); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 4, 100, 120, 14); w(a, x + 64, 148, b.length > 6 ? 26 : 32, x ? CREAM : '#3fc9b4', 800); w(b, x + 64, 184, b.length > 6 ? 24 : 32, x ? CREAM : '#ffc861', 800); g.strokeStyle = LAMP; g.lineWidth = 5; g.beginPath(); g.moveTo(x + 18, 226); g.quadraticCurveTo(x + 64, 246, x + 108, 218); g.stroke(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** A cable that hangs straight at both ends and curls in between. */
class Curl extends T.Curve {
  constructor(points, turns, r = 0.0115) { super(); this.path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)), false, 'centripetal'); this.turns = turns; this.r = r; this.path.getLengths(60); }
  getPoint(t, out = new T.Vector3()) { const k = smooth(0.16, 0.24, t) * (1 - smooth(0.80, 0.88, t)), a = clamp((t - 0.16) / 0.72, 0, 1) * this.turns * Math.PI * 2; this.path.getPointAt(t, out); if (!k) return out; const d = this.path.getTangentAt(t), s = new T.Vector3(-d.z, 0, d.x).normalize(), u = new T.Vector3().crossVectors(d, s); if (u.y < 0) u.negate(); return out.addScaledVector(s, Math.cos(a) * this.r * k).addScaledVector(u, (Math.sin(a) + 0.9) * this.r * k); }
  getPointAt(t, out) { return this.getPoint(t, out); }
}
const curl = (points, turns = 24) => new T.TubeGeometry(new Curl(points, turns), 300, 0.0026, 4);

/** hands: for both seats where the controller lies while it is held [x, y, z] */
export function build(materials, held) {
  const group = new T.Group(), B = new Batch(), { x: gx, y: gy, z: gz, w: gw, h: gh } = GLASS;
  // ---- the crate ----
  const slat = (w, h, d, p, i) => B.add('wood', rbox(w, h, d, 0.004), { p, c: ['#b98a5a', '#a97a4c', '#c29564'][i % 3], uv: [1, 1, i * 0.37, i * 0.21] });
  [-0.168, -0.0, 0.168].forEach((z, i) => { slat(0.94, 0.020, 0.156, [0, 0.340, z], i); slat(0.90, 0.016, 0.156, [0, 0.028, z], i + 1); }); for (const s of [-1, 1]) { [0.085, 0.185, 0.285].forEach((y, i) => slat(0.018, 0.082, 0.48, [s * 0.458, y, 0], i + (s > 0))); for (const z of [-0.225, 0.225]) slat(0.034, 0.314, 0.034, [s * 0.432, 0.172, z], 2); } [0.085, 0.185, 0.285].forEach((y, i) => slat(0.90, 0.082, 0.014, [0, y, -0.243], i));
  for (const s of [-1, 1]) for (const y of [0.085, 0.185, 0.285]) for (const z of [-0.225, 0.225]) B.add('metal', cyl(0.004, 0.004, 0.003, 8), { p: [s * 0.468, y, z], r: [0, 0, Math.PI / 2], c: '#b8b0a4' });
  // ---- the TV: walnut around, cream in front, the tube's box behind ----
  B.add('lacquer', extrude(round(0.660, 0.480, 0.052), 0.285, 0.008, 6), { p: [0, gy, 0.055], c: WOOD, uv: [1, 1, 0.2, 0.1] }); B.add('matte', rbox(0.52, 0.375, 0.10, 0.03, 2), { p: [0, gy - 0.005, -0.135], c: '#2b2220' }); B.add('matte', rbox(0.24, 0.20, 0.06, 0.03, 2), { p: [0, gy, -0.200], c: '#241c1a' });
  for (let i = 0; i < 6; i++) B.add('matte', plank(0.36, 0.006, 0.004), { p: [0, gy + 0.12 - i * 0.018, -0.186], c: '#120d0c' }); for (const x of [-0.25, 0.25]) for (const z of [-0.05, 0.14]) B.add('matte', cyl(0.018, 0.014, 0.022, 12), { p: [x, 0.361, z], c: '#1d1614' });
  const front = round(0.632, 0.452, 0.040); front.holes.push(round(gw + 0.006, gh + 0.006, 0.050, gx, 0, T.Path)); B.add('satin', extrude(front, 0.016, 0.005, 8), { p: [0, gy, 0.204], c: CREAM }); // around the glass
  const lip = round(gw + 0.022, gh + 0.022, 0.056, 0, 0); lip.holes.push(round(gw - 0.016, gh - 0.016, 0.040, 0, 0, T.Path)); B.add('gloss', extrude(lip, 0.010, 0.004, 8), { p: [gx, gy, 0.209], c: '#2a1f1d' });
  B.add('satin', extrude(round(0.128, 0.392, 0.018), 0.006, 0.002, 5), { p: [KNOB.x - 0.001, gy, 0.218], c: DARK }); // the panel of the knobs
  for (let i = 0; i < 8; i++) B.add('matte', rbox(0.092, 0.0075, 0.006, 0.003), { p: [KNOB.x, gy - 0.052 - i * 0.0135, 0.224], c: '#d9bf8e' }); // the grille in front of the small speaker
  B.add('satin', cyl(0.026, 0.029, 0.016, 28), { p: [KNOB.x, 0.655, 0.230], r: [Math.PI / 2, 0, 0], c: CREAM }); B.add('satin', cyl(0.019, 0.021, 0.022, 28), { p: [KNOB.x, 0.655, 0.232], r: [Math.PI / 2, 0, 0], c: '#a8743c' }); B.add('matte', plank(0.0034, 0.016, 0.002), { p: [KNOB.x + 0.005, 0.662, 0.2435], r: [0, 0, -0.6], c: '#fff3d8' });
  B.add('metal', cyl(0.0075, 0.0075, 0.006, 12), { p: [KNOB.x + 0.040, gy - 0.178, 0.223], r: [Math.PI / 2, 0, 0], c: '#c9a56a' }); B.add('glow', new T.SphereGeometry(0.0055, 10, 8), { p: [KNOB.x + 0.040, gy - 0.178, 0.226], c: '#ff7a3a', tint: () => 2.6 });
  // ---- the antenna, helped with a bit of foil ----
  B.add('satin', blob(0.115, 0.050, 0.075, 0.7, 18, 10), { p: [0.03, 0.872, 0.02], c: DARK }); const tips = [[-0.235, 1.285, -0.03], [0.265, 1.215, 0.06]]; for (const [i, t] of tips.entries()) { const a = [0.03 + (i ? 0.02 : -0.02), 0.885, 0.02], m = a.map((v, k) => v + (t[k] - v) * 0.55); B.add('metal', rod(a, m, 0.0032, 8), { c: '#d8d2c6' }); B.add('metal', rod(m, t, 0.0021, 6), { c: '#e6e1d8' }); B.add('gloss', new T.SphereGeometry(0.0085, 12, 8), { p: t, c: i ? LAMP : '#c94f45' }); }
  const foil = new T.IcosahedronGeometry(0.027, 1), fp = foil.attributes.position; for (let i = 0; i < fp.count; i++) { const k = 1 + 0.30 * Math.sin(fp.getX(i) * 390 + fp.getY(i) * 270 + fp.getZ(i) * 510); fp.setXYZ(i, fp.getX(i) * k, fp.getY(i) * k * 0.7, fp.getZ(i) * k); } foil.computeVertexNormals(); B.add('metal', foil, { p: [0.225, 1.160, 0.053], c: '#cfd2d6' });
  // ---- the game box in the crate, with one cartridge in it and three beside it ----
  B.within([-0.15, 0.036, 0.055], [0, 0.10, 0], 1, () => {
    B.add('satin', rbox(0.270, 0.058, 0.200, 0.016, 2), { p: [0, 0.036, 0], c: TEAL }); B.add('satin', rbox(0.250, 0.014, 0.180, 0.006), { p: [0, 0.069, 0], c: CREAM }); B.add('matte', rbox(0.110, 0.004, 0.030, 0.002), { p: [0.03, 0.0765, -0.02], c: '#171110' }); B.add('gloss', rbox(0.096, 0.100, 0.018, 0.004), { p: [0.03, 0.118, -0.02], r: [-0.05, 0, 0], c: '#2a2036' });
    for (const x of [-0.03, 0.055]) { B.add('matte', cyl(0.016, 0.016, 0.006, 14), { p: [x, 0.034, 0.100], r: [Math.PI / 2, 0, 0], c: '#171110' }); B.add('satin', cyl(0.0095, 0.0115, 0.034, 12), { p: [x, 0.034, 0.116], r: [Math.PI / 2, 0, 0], c: '#2a2320' }); } B.add('gloss', rbox(0.030, 0.010, 0.018, 0.004), { p: [-0.092, 0.079, 0.045], c: '#d8583f' }); B.add('glow', new T.SphereGeometry(0.004, 8, 6), { p: [-0.092, 0.040, 0.101], c: '#6fe0c0', tint: () => 2.2 });
  });
  const tapes = [[0.150, 0.02], [0.176, -0.015], [0.206, -0.10]]; tapes.forEach(([x, lean], i) => B.add('gloss', rbox(0.020, 0.112, 0.100, 0.004), { p: [x + 0.06, 0.093, 0.10], r: [0, 0, lean], c: ['#7b3b45', '#3c5b3a', '#35508a'][i] })); B.add('matte', rod([-0.12, 0.09, -0.06], [-0.1, 0.3, -0.21], 0.004, 6), { c: '#171110' });
  const solid = B.build(materials, group, { lod: false });
  // ---- words ----
  const words = new Batch(), quad = (w, h, u, v, uw, vh) => { const g = new T.PlaneGeometry(w, h), a = g.attributes.uv; for (let i = 0; i < 4; i++) a.setXY(i, (u + a.getX(i) * uw) / 512, 1 - (v + (1 - a.getY(i)) * vh) / 256); return g; };
  words.add('words', quad(0.088, 0.026, 0, 2, 200, 60), { p: [gx - 0.155, gy - 0.1965, 0.2185] }); words.add('words', quad(0.040, 0.0125, 225, 2, 110, 34), { p: [KNOB.x, 0.6925, 0.2228] }); words.add('words', quad(0.044, 0.0125, 370, 2, 120, 34), { p: [KNOB.x, 0.6155, 0.2228] });
  words.within([-0.15, 0.036, 0.055], [0, 0.10, 0], 1, () => { words.add('words', quad(0.060, 0.016, 220, 42, 140, 37), { p: [-0.09, 0.057, 0.1012] }); words.add('words', quad(0.084, 0.062, 4, 100, 120, 90), { p: [0.03, 0.133, -0.0112], r: [-0.05, 0, 0] }); }); tapes.forEach(([x, lean], i) => words.add('words', quad(0.0155, 0.090, 132 + i * 128, 100, 112, 152), { p: [x + 0.06, 0.093, 0.1506], r: [0, 0, lean] }));
  words.build({ words: new T.MeshStandardMaterial({ vertexColors: true, map: sheet(), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }) }, group, { lod: false, cast: false });
  // ---- the knob that turns ----
  const K = new Batch(); K.add('satin', cyl(KNOB.r * 0.9, KNOB.r, 0.016, 30), { r: [Math.PI / 2, 0, 0], p: [0, 0, 0.004], c: CREAM }); K.add('satin', cyl(0.021, 0.023, 0.022, 28), { r: [Math.PI / 2, 0, 0], p: [0, 0, 0.007], c: '#a8743c' }); K.add('matte', plank(0.0038, 0.018, 0.002), { p: [0, 0.011, 0.0185], c: '#fff3d8' }); const knob = new T.Group(); knob.position.set(KNOB.x, KNOB.y, KNOB.z + 0.004); K.build(materials, knob, { lod: false, cast: false }); group.add(knob);
  // ---- the controllers: one dial and one button, on the floor or in somebody's hands ----
  const pads = [0, 1].map((i) => {
    const P = new Batch(), s = i ? 1 : -1, c = i ? LAMP : TEAL, pad = new T.Group(); P.add('satin', rbox(0.150, 0.026, 0.074, 0.012, 2), { c: CREAM }); P.add('satin', rbox(0.118, 0.006, 0.054, 0.003), { p: [0, 0.0135, 0], c }); P.add('gloss', cyl(0.019, 0.021, 0.014, 24), { p: [0.034, 0.022, 0], c: DARK }); P.add('matte', plank(0.003, 0.002, 0.014), { p: [0.034, 0.0295, -0.008], c: CREAM }); P.add('gloss', cyl(0.011, 0.012, 0.009, 18), { p: [-0.034, 0.020, 0], c: '#d8583f' }); P.build(materials, pad, { lod: false }); group.add(pad);
    const plug = [-0.15 + (i ? 0.055 : -0.03) + 0.013, 0.070, 0.178], out = [plug[0] + s * 0.02, 0.05, 0.255], q = held[i], lie = { p: [s * 0.36, 0.017, 0.80], r: s * -0.5 }, make = (points) => { const b = new Batch(); b.add('matte', curl(points), { c: i ? '#c98a2e' : '#2b6f69' }); const g = new T.Group(); b.build(materials, g, { lod: false, cast: false }); group.add(g); return g; };
    const rest = make([plug, out, [s * 0.16, 0.006, 0.40], [s * 0.42, 0.006, 0.47], [s * 0.62, 0.006, 0.62], [s * 0.52, 0.008, 0.76], [lie.p[0] + s * 0.02, 0.016, lie.p[2] - 0.036]]), play = make([plug, out, [s * 0.14, 0.006, 0.42], [s * 0.40, 0.006, 0.60], [s * 0.44, 0.006, 0.95], [q[0] - s * 0.02, 0.05, q[2] - 0.30], [q[0], q[1] - 0.12, q[2] - 0.14], [q[0], q[1] + 0.002, q[2] - 0.037]]);
    return { /** in somebody's hands, or on the floor */ hold(on) { rest.visible = !on; play.visible = on; if (on) { pad.position.set(...q); pad.rotation.set(0.42, 0, 0); } else { pad.position.set(...lie.p); pad.rotation.set(0, lie.r, 0); } }, pad };
  }); for (const p of pads) p.hold(false);
  return { group, solid, knob, pads };
}
