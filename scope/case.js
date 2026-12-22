// Parts of the cases: soft boxes, frames around the glass, screws, handles, feet, slots for air.
import * as T from '../lib/three.module.min.js';
import { cyl, lathe, rbox, tube } from '../core/geo.js';

/** The box behind the front. at = where the panel is; o: { W, D, depth, lift } ; the front plate stands a little proud. */
export function box(B, at, { W, D, depth, edge = 0.014, body, plate, mat = 'satin', metal = '#b9a78a', slots = true }) {
  B.within(at.p, [at.r, 0, 0], 1, () => { // built in the panel's own space: y points out of the front
    B.add(mat, rbox(W + edge * 2, depth, D + edge * 2, 0.013, 3), { p: [0, -depth / 2 - 0.004, 0], c: body });
    B.add('satin', rbox(W + 0.006, 0.012, D + 0.006, 0.003, 2), { p: [0, -0.0062, 0], c: plate });
    for (const s of [-1, 1]) { B.add('metal', rbox(W + edge * 2 - 0.004, 0.010, 0.006, 0.0025, 2), { p: [0, 0.000, s * (D / 2 + edge * 0.62)], c: metal }); B.add('metal', rbox(0.006, 0.010, D + edge * 2 - 0.004, 0.0025, 2), { p: [s * (W / 2 + edge * 0.62), 0.000, 0], c: metal }); }
    if (slots) for (const s of [-1, 1]) for (let i = 0; i < 9; i++) B.add('matte', rbox(0.003, 0.006, D * 0.42, 0.001), { p: [s * (W / 2 + edge), -depth * 0.36 - i * 0.012, 0], c: '#0d0b0c' });
    if (slots) for (let i = 0; i < 12; i++) B.add('matte', rbox(W * 0.44, 0.005, 0.003, 0.001), { p: [0, -depth * 0.34 - i * 0.011, -D / 2 - edge], c: '#0d0b0c' });
  });
}
export function screw(B, x, z, y = 0.001, r = 0.0042, c = '#cfc8b8', turn = 0.6) { B.add('metal', lathe([[0, r * 0.55], [r * 0.6, r * 0.5], [r, r * 0.12], [r, 0]].reverse(), 16), { p: [x, y, z], c }); B.add('matte', new T.BoxGeometry(r * 1.6, r * 0.12, r * 0.28), { p: [x, y + r * 0.56, z], r: [0, turn, 0], c: '#1b1716' }); }
/** Deep round hood around a round glass. */
export function hood(B, x, z, r, R, h, c = '#17161a') {
  B.within([x, 0, z], [0, 0, 0], 1, () => { B.add('satin', lathe([[r * 0.985, 0.001], [r, h * 0.55], [r + 0.004, h * 0.92], [r + 0.009, h], [R - 0.008, h * 0.92], [R - 0.002, h * 0.62], [R, 0]].reverse(), 72), { c }); for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, q = (r + R) / 2 + 0.003; screw(B, Math.cos(a) * q, Math.sin(a) * q, h * 0.93, 0.0046, '#d8d0be', a); } });
}
/** Frame around a square glass: sloping inner walls and a raised lip. */
export function frame(B, x, z, w, h, t, lift, c = '#1a1a1f', inner = '#0c0c10') {
  const s = new T.Shape(), H = new T.Path(), rr = (p, a, b, r) => { p.moveTo(-a + r, -b); p.lineTo(a - r, -b); p.quadraticCurveTo(a, -b, a, -b + r); p.lineTo(a, b - r); p.quadraticCurveTo(a, b, a - r, b); p.lineTo(-a + r, b); p.quadraticCurveTo(-a, b, -a, b - r); p.lineTo(-a, -b + r); p.quadraticCurveTo(-a, -b, -a + r, -b); };
  const ring = (a, b, r, a2, b2, r2, y, th, col, mat, bev) => { const S = new T.Shape(), Q = new T.Path(); rr(S, a, b, r); rr(Q, a2, b2, r2); S.holes.push(Q); const g = new T.ExtrudeGeometry(S, { depth: th, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, curveSegments: 8 }); g.rotateX(-Math.PI / 2); B.add(mat, g, { p: [x, y, z], c: col }); }; void s; void H;
  ring(w / 2 + 0.006, h / 2 + 0.006, 0.014, w / 2 - 0.001, h / 2 - 0.001, 0.011, 0.002, lift * 0.45, inner, 'satin', 0.002);
  ring(w / 2 + t, h / 2 + t, 0.016, w / 2 + 0.007, h / 2 + 0.007, 0.012, 0.002, lift, c, 'satin', 0.003);
}
/** A grip on top. y = height of the top, w = how wide. */
export function handle(B, y, z, w, c = '#2a2320', grip = '#7a4a30', h = 0.045) {
  B.add('metal', tube([[-w / 2, y - 0.004, z], [-w / 2, y + h * 0.7, z], [-w / 2 + 0.03, y + h, z], [w / 2 - 0.03, y + h, z], [w / 2, y + h * 0.7, z], [w / 2, y - 0.004, z]], 0.0058, 48, 10), { c }); B.add('satin', cyl(0.0115, 0.0115, w * 0.62, 18), { p: [0, y + h, z], r: [0, 0, Math.PI / 2], c: grip });
  for (const s of [-1, 1]) B.add('metal', cyl(0.012, 0.014, 0.008, 16), { p: [s * w / 2, y + 0.001, z], c });
}
export function feet(B, W, depth, h, c = '#141015') { for (const x of [-1, 1]) for (const z of [-1, 1]) B.add('matte', cyl(0.016, 0.013, h + 0.012, 16), { p: [x * (W / 2 - 0.03), h / 2, z * (depth / 2 - 0.04)], c }); }
/** A cable out of the back, down to y = to. */
export function tail(B, x, y, z, to, c = '#1d1a1b') { B.add('matte', tube([[x, y, z + 0.02], [x, y, z - 0.03], [x + 0.01, y - 0.05, z - 0.06], [x + 0.03, Math.max(to, y - 0.4), z - 0.07], [x + 0.05, to, z - 0.05]], 0.0055, 30, 6), { c }); B.add('metal', cyl(0.010, 0.010, 0.018, 14), { p: [x, y, z - 0.006], r: [Math.PI / 2, 0, 0], c: '#c9b07a' }); }

/** A lab trolley to stand a scope on: two trays, four posts, wheels. Top at height h. */
export function cart(B, w, d, h, { tray = '#3e6b66', post = '#c9b07a' } = {}) {
  for (const y of [h - 0.018, 0.24]) { B.add('satin', rbox(w, 0.022, d, 0.008, 2), { p: [0, y, 0], c: tray }); for (const s of [-1, 1]) { B.add('satin', rbox(w, 0.030, 0.012, 0.005, 2), { p: [0, y + 0.006, s * (d / 2)], c: tray }); B.add('satin', rbox(0.012, 0.030, d, 0.005, 2), { p: [s * (w / 2), y + 0.006, 0], c: tray }); } }
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const X = x * (w / 2 - 0.028), Z = z * (d / 2 - 0.028); B.add('metal', cyl(0.0125, 0.0125, h - 0.10, 14), { p: [X, 0.07 + (h - 0.10) / 2 - 0.004, Z], c: post }); B.add('matte', cyl(0.036, 0.036, 0.020, 20), { p: [X, 0.036, Z], r: [0, 0.4 * x * z, Math.PI / 2], c: '#17140f' }); B.add('metal', cyl(0.013, 0.013, 0.024, 12), { p: [X, 0.036, Z], r: [0, 0.4 * x * z, Math.PI / 2], c: post }); }
  B.add('metal', tube([[w / 2 + 0.002, h - 0.03, -d / 2 + 0.06], [w / 2 + 0.05, h - 0.01, -d / 2 + 0.06], [w / 2 + 0.05, h - 0.01, d / 2 - 0.06], [w / 2 + 0.002, h - 0.03, d / 2 - 0.06]], 0.008, 40, 10), { c: post });
}
