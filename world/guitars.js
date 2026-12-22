// The guitars of the studio: three electrics of our own drawing and a wooden acoustic, built the way
// real ones are: true scale length and fret spacing, a neck that narrows to the nut and ends before the
// front pickup, a head that grows out of it, strings from bridge over the nut to six tuners.
// Millimetres in here, metres outside. Origin: middle of the body; neck up; front towards +z; seen from
// the front the thick strings are on the left. guitar() alone, guitarWall() with its hanger,
// guitarStand() with a stand cut to that body.
import * as T from '../lib/three.module.min.js';
import { cyl, rod, tube, rbox, plank } from '../core/geo.js';

const M = 0.001, STEEL = '#d3d6d8', DARK = '#17181a', IRON = '#2c2b2d', CREAM = '#e8d9b8', BONE = '#efe6d0', ROSE = '#5d3a29', EBONY = '#33241f', MAPLE = '#deb67c';
const mix = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- outlines
const curves = new Map();
// A closed soft line through the given corners, anticlockwise. Points sit close in tight bends and wide
// apart where it runs straight (never further than `far`); every point carries its direction to the outside.
function soft(key, pts, far = 16, near = 0.34) {
  if (curves.has(key)) return curves.get(key);
  const c = new T.CatmullRomCurve3(pts.map(([x, y]) => new T.Vector3(x, y, 0)), true, 'centripetal'), n = 480; c.arcLengthDivisions = 600;
  let all = c.getSpacedPoints(n).slice(0, n).map((p) => [p.x, p.y]); if (area(all) < 0) all = all.reverse();
  const N = outward(all), keep = new Set([0]);
  const cut = (i, j) => { const a = all[i], b = all[j % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; let m = (i + j) >> 1, w = 0; for (let k = i + 1; k < j; k++) { const e = Math.abs((all[k][0] - a[0]) * dy - (all[k][1] - a[1]) * dx) / l; if (e > w) { w = e; m = k; } } if (j - i < 2 || (w < near && l < far)) return; if (w < near) m = (i + j) >> 1; keep.add(m); cut(i, m); cut(m, j); };
  cut(0, n >> 1); keep.add(n >> 1); cut(n >> 1, n);
  const out = [...keep].sort((p, q) => p - q).map((i) => Object.assign(all[i], { n: N[i] }));
  curves.set(key, out); return out;
}
const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
function outward(p) { // unit normal to the outside at every point
  const n = p.length;
  return p.map((q, i) => { if (q.n) return q.n; const a = p[(i + n - 1) % n], b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
}
const inset = (p, d) => { const n = outward(p); return p.map((a, i) => Object.assign([a[0] - n[i][0] * d, a[1] - n[i][1] * d], { n: n[i] })); };
const lowest = (p, x) => { let y = 1e9; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) y = Math.min(y, mix(a[1], b[1], (x - a[0]) / (b[0] - a[0]))); } return y; };
const edgeAt = (p, x, y) => { let k = 0, d = 1e9; p.forEach((a, i) => { const e = Math.hypot(a[0] - x, a[1] - y); if (e < d) { d = e; k = i; } }); return { p: p[k], n: outward(p)[k] }; };

// ---------------------------------------------------------------- surfaces
function geo(P, I, uv, C) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P.map((v) => v * M), 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv || new Array(P.length / 3 * 2).fill(0), 2));
  if (C) g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  g.setIndex(I); g.computeVertexNormals(); return g;
}
const caps = (ring) => T.ShapeUtils.triangulateShape(ring.map(([x, y]) => new T.Vector2(x, y)), []);

// A board with soft edges: rings[k](i, point, normal) -> [inset, z]; the first ring is the front rim, the last the back rim.
function board(out, rings, { edge, open, turn = 1 } = {}) {
  const n = out.length, N = outward(out), P = [], uv = [], I = [], C = edge ? [] : null; let run = 0; const len = out.map((p, i) => (i ? (run += Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1])) : 0));
  const put = (k) => out.map((p, i) => { const [d, z] = rings[k](i, p); P.push(p[0] - N[i][0] * d, p[1] - N[i][1] * d, z); return [p[0] - N[i][0] * d, p[1] - N[i][1] * d]; });
  const flat = [];
  rings.forEach((_, k) => { flat.push(put(k)); out.forEach((p, i) => { const f = flat[k][i]; uv.push(f[1] * M * turn, f[0] * M); if (C) { const t = edge(k, i, f); C.push(...t); } }); });
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n, c = a + n, d = b + n; I.push(a, c, b, b, c, d); }
  if (open) return geo(P, I, uv, C);
  for (const [a, b, c] of caps(flat[0])) I.push(a, b, c);
  const s = (rings.length - 1) * n; for (const [a, b, c] of caps(flat[rings.length - 1])) I.push(s + a, s + c, s + b);
  const g = geo(P, I, uv, C), m = g.attributes.normal; for (let i = 0; i < n; i++) { m.setXYZ(i, 0, 0, 1); m.setXYZ(s + i, 0, 0, -1); } return g; // the flat faces stay flat right up to their rim
}
const sheet = (out, z, h, b = 0.8) => board(out, [() => [b, z + h], () => [0, z + h - b], () => [0, z]]); // thin plate lying on z

// A long part made of slices: rows of equal length, open strip.
function loft(rows, close = false) {
  const n = rows[0].length, P = [], uv = [], I = [];
  for (const r of rows) for (const p of r) { P.push(...p); uv.push(p[1] * M, (p[0] + p[2]) * M); }
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; I.push(a, b, c, b, d, c); }
  if (close) for (const j of [0, rows.length - 1]) for (let i = 1; i + 1 < n; i++) j ? I.push(j * n, j * n + i, j * n + i + 1) : I.push(0, i + 1, i);
  return geo(P, I, uv);
}
const disc = (r0, r1, h, n) => { const g = cyl(r0 * M, r1 * M, h * M, n), k = [...g.index.array].slice(0, n * 9); g.setIndex(k); return g.rotateX(Math.PI / 2); }; // no bottom: it always sits on something
const cached = new Map(), once = (k, f) => { if (!cached.has(k)) cached.set(k, f()); return cached.get(k); };

// ---------------------------------------------------------------- the four designs
const DESIGNS = {
  slab: { // long upper horn, leaning waist, tail cut on the slant
    scale: 648, frets: 22, bridge: -85, depth: 44, head: 'crest', color: '#4f8f8a',
    body: [[29, 110], [44, 99], [60, 104], [74, 124], [87, 152], [103, 176], [122, 186], [138, 176], [143, 150], [136, 112], [125, 72], [122, 34], [136, -16], [153, -58], [164, -102], [160, -148], [134, -184], [88, -207], [30, -219], [-34, -219], [-92, -203], [-134, -170], [-155, -122], [-155, -70], [-141, -22], [-124, 22], [-117, 66], [-122, 112], [-132, 158], [-136, 202], [-124, 231], [-104, 232], [-88, 208], [-77, 176], [-62, 151], [-45, 140], [-29, 140]],
  },
  hollow: { // rounded shoulder, one sharp horn, a slot like a leaf
    scale: 628, frets: 22, bridge: -72, depth: 46, head: 'tulip', color: '#cf5f35',
    body: [[28, 118], [44, 112], [64, 124], [86, 150], [112, 172], [134, 172], [144, 152], [141, 118], [130, 80], [122, 44], [125, 8], [140, -34], [157, -78], [162, -124], [148, -168], [112, -200], [60, -216], [0, -220], [-60, -216], [-114, -199], [-150, -166], [-164, -122], [-158, -76], [-141, -34], [-126, 6], [-121, 44], [-128, 86], [-138, 124], [-134, 160], [-112, 186], [-78, 196], [-46, 186], [-28, 170]],
  },
  cub: { // small and simple, two short horns, one pickup
    scale: 628, frets: 21, bridge: -88, depth: 40, head: 'paddle', color: '#e0b04a',
    body: [[28, 112], [44, 108], [62, 120], [82, 144], [104, 158], [126, 152], [136, 128], [130, 92], [119, 56], [115, 20], [123, -20], [139, -62], [149, -106], [143, -150], [116, -184], [70, -203], [14, -209], [-44, -205], [-98, -188], [-134, -156], [-148, -112], [-142, -66], [-127, -22], [-116, 20], [-115, 60], [-125, 100], [-134, 142], [-128, 176], [-106, 188], [-82, 172], [-62, 148], [-44, 134], [-28, 132]],
  },
  round: { // the wooden one
    scale: 650, frets: 20, bridge: -45, depth: 100, head: 'crown', color: '#d89a55',
    body: [[0, 244], [48, 241], [94, 226], [127, 194], [138, 152], [130, 108], [120, 70], [124, 32], [147, -10], [177, -56], [193, -108], [186, -162], [156, -206], [106, -235], [50, -246], [0, -248], [-50, -246], [-106, -235], [-156, -206], [-186, -162], [-193, -108], [-177, -56], [-147, -10], [-124, 32], [-120, 70], [-130, 108], [-138, 152], [-127, 194], [-94, 226], [-48, 241]],
  },
};
// Heads: outline from the nut upwards (y = 0 at the nut), posts for the strings from thick to thin.
const HEADS = {
  crest: { back: 0.19, pts: [[-21.5, -4], [-22.5, 8], [-31, 26], [-38, 46], [-41, 90], [-44, 140], [-41, 170], [-26, 181], [-8, 176], [10, 164], [30, 152], [39, 140], [38, 100], [37, 46], [30, 26], [22.5, 8], [21.5, -4]], posts: [[-25, 48], [-24.5, 86], [-24, 124], [24, 124], [24.5, 86], [25, 48]] },
  tulip: { back: 0.2, pts: [[-21.5, -4], [-22.5, 8], [-30, 26], [-36, 48], [-37, 90], [-41, 134], [-42, 156], [-30, 164], [-14, 172], [0, 182], [14, 172], [30, 164], [42, 156], [41, 134], [37, 90], [36, 48], [30, 26], [22.5, 8], [21.5, -4]], posts: [[-23.5, 48], [-23, 84], [-22.5, 120], [22.5, 120], [23, 84], [23.5, 48]] },
  paddle: { back: 0, drop: 5, pts: [[-21.5, -4], [-23, 8], [-33, 24], [-37, 42], [-32, 80], [-26, 118], [-19, 156], [-11, 178], [6, 184], [26, 178], [36, 162], [35, 130], [32, 90], [30, 50], [27, 26], [23, 10], [21.5, -4]], posts: [[-20.3, 42], [-13.2, 67], [-6.1, 92], [1, 117], [8.1, 142], [15.2, 165]], line: true },
  crown: { back: 0.23, pts: [[-22, -4], [-23, 8], [-31, 24], [-35, 44], [-35, 90], [-37, 140], [-39, 172], [-33, 181], [-17, 177], [0, 183], [17, 177], [33, 181], [39, 172], [37, 140], [35, 90], [35, 44], [31, 24], [23, 8], [22, -4]], posts: [[-22.5, 52], [-22, 92], [-21.5, 132], [21.5, 132], [22, 92], [22.5, 52]] },
};
const GAUGE = [0.68, 0.55, 0.45, 0.36, 0.3, 0.26]; // radius, a little thicker than life so they do not flicker

// ---------------------------------------------------------------- neck, head and strings: the same for all
function neck(B, D, round, wood) {
  const S = D.scale, nut = D.bridge + S, top = D.depth / 2, zb = top + (round ? 1 : 3), zt = zb + 6; // underside and top of the fretboard
  const fret = (n) => nut - S * (1 - 2 ** (-n / 12)), end = fret(D.frets) - (round ? 6 : 8), half = (y) => mix(21.5, 28, (nut - y) / (nut - fret(22)));
  const arch = (x) => -x * x / 560, across = (w, z) => [-1, -0.8, -0.4, 0, 0.4, 0.8, 1].map((k) => [k * w, 0, z + arch(k * w)]);
  // fretboard
  const row = (y) => [[-half(y), y, zb], ...across(half(y), zt).map((p) => [p[0], y, p[2]]), [half(y), y, zb]];
  B.add('wood', loft([row(end), row(nut)], true), { c: ROSE, uv: [1, 3, 0, 0] });
  // neck behind it: soft D shape, deeper at the heel, running on into the head
  const joint = round ? 244 : 128, H = HEADS[D.head];
  const slice = (y, w, d, p = 0.62) => Array.from({ length: 11 }, (_, i) => { const a = Math.PI * i / 10, c = Math.cos(a), s = Math.sin(a); return [w * Math.sign(c) * Math.abs(c) ** p, y, zb - d * s ** 0.8]; });
  const rows = round
    ? [[joint - 2, 27, 86, 0.8], [joint + 6, 26.8, 80, 0.8], [joint + 16, 26.6, 60, 0.75], [joint + 28, 26.4, 36], [joint + 44, 26.2, 20], [joint + 80, half(joint + 80), 17], [nut - 60, half(nut - 60), 15], [nut - 12, 21.6, 14.5]]
    : [[joint - 14, 28, 24, 0.4], [joint + 30, half(joint + 30), 20, 0.5], [joint + 60, half(joint + 60), 17], [joint + 100, half(joint + 100), 16.5], [nut - 60, half(nut - 60), 14.5], [nut - 12, 21.6, 14]];
  rows.push([nut + 4, 21.4, H.back ? 15 : 14], [nut + 20, 20, H.back ? 16.5 : 14, 0.6], [nut + 36, 13, H.back ? 17 : 14, 0.7]);
  B.add('lacquer', loft(rows.map((r) => slice(...r)).map((r) => r.reverse()).map((r) => r)), { c: wood, uv: [1, 1.5, 0.3, 0.2] });
  // frets, dots, nut
  for (let n = 1; n <= D.frets; n++) {
    const y = fret(n), w = half(y) - 0.3, rail = [[-1.2, 0], [-0.7, 1.1], [0.7, 1.1], [1.2, 0]];
    B.add('metal', once(`fret ${D.scale} ${n}`, () => loft(rail.map(([dy, dz]) => [-1, -0.4, 0.4, 1].map((k) => [k * w, dy, arch(k * w) + dz])))), { p: [0, y * M, zt * M], c: '#dcd8cc' });
  }
  const dot = once('dot', () => disc(3, 3, 0.5, 12));
  for (const n of [3, 5, 7, 9, 12, 15, 17, 19, 21]) if (n <= D.frets) for (const x of n === 12 ? [-10, 10] : [0]) B.add('satin', dot, { p: [x * M, (fret(n) + fret(n - 1)) / 2 * M, (zt + arch(x) + 0.15) * M], c: BONE });
  B.add('satin', rbox(43 * M, 5 * M, 8.6 * M, 0.8 * M), { p: [0, (nut + 2.5) * M, (zb + 4.3) * M], c: BONE });
  // head
  const out = soft('head ' + D.head, H.pts), drop = H.drop || 0.5, thick = 14;
  const q = new T.Matrix4().compose(new T.Vector3(0, nut, zb - drop), new T.Quaternion().setFromEuler(new T.Euler(-H.back, 0, 0)), new T.Vector3(1, 1, 1));
  const at = (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(q);
  B.within([0, nut * M, (zb - drop) * M], [-H.back, 0, 0], 1, () => {
    B.add('lacquer', once('headwood ' + D.head, () => board(out, [() => [1.2, 0], () => [0, -1.2], () => [0, 1.5 - thick], () => [1.5, -thick]])), { c: wood, uv: [1, 1.5, 0.3, 0.2] });
    if (D.face) B.add(round ? 'lacquer' : 'gloss', sheet(inset(out.filter((p) => p[1] > 7), 1.4), -0.2, 1, 0.4), { c: D.face, uv: [1, 2, 0, 0] });
    else if (H.drop) B.add('lacquer', loft([[-1, 1].map((k) => [21.4 * k, 5, drop]), [-1, 1].map((k) => [22 * k, 14, 1.4]), [-1, 1].map((k) => [23 * k, 24, -0.4])].reverse().map((r) => r.reverse())), { c: wood, uv: [1, 1.5, 0.3, 0.2] });
    const post = once('post', () => disc(2.9, 3.1, 9, 9)), collar = once('collar', () => disc(4.6, 5.2, 1.8, 12)), box = once('tuner', () => plank(13 * M, 16 * M, 9 * M)), shaft = once('shaft', () => cyl(1.6 * M, 1.6 * M, 1, 6).rotateZ(Math.PI / 2));
    const button = once('button', () => { const g = new T.SphereGeometry(1, 8, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, Math.sign(p.getX(i)) * Math.abs(p.getX(i)) ** 0.7 * 7.5 * M, Math.sign(p.getY(i)) * Math.abs(p.getY(i)) ** 0.7 * 9.5 * M, p.getZ(i) * 3.6 * M); g.computeVertexNormals(); return g; });
    H.posts.forEach(([x, y], i) => {
      const s = H.line || i < 3 ? -1 : 1; let e = 0; for (let k = 0; k < out.length; k++) { const a = out[k], b = out[(k + 1) % out.length]; if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) { const v = mix(a[0], b[0], (y - a[1]) / (b[1] - a[1])); if (v * s > e * s || !e) e = v; } }
      const b = e + s * 13;
      B.add('metal', collar, { p: [x * M, y * M, 1.4 * M], c: STEEL }); B.add('metal', post, { p: [x * M, y * M, 5 * M], c: STEEL });
      B.add('metal', box, { p: [x * M, y * M, (-thick - 4.4) * M], c: STEEL });
      B.add('metal', shaft, { p: [(x + b) / 2 * M, y * M, (-thick - 4.6) * M], s: [Math.abs(b - x) * M, 1, 1], c: STEEL });
      B.add(D.buttons ? 'satin' : 'metal', button, { p: [b * M, y * M, (-thick - 4.6) * M], c: D.buttons || STEEL });
    });
  });
  // six strings: bridge, nut, post
  const wide = round ? 27.5 : 26, zs = (round ? top + 11.5 : zt + 3.6), slot = (i) => -17.75 + i * 7.1, sad = (i) => -wide + i * wide * 0.4, off = (i) => (round ? -3.2 + i * 0.8 : [-4, -2.6, -1.2, -2.4, -1.2, 0][i]);
  const zn = zt + 1.9, strings = [];
  for (let i = 0; i < 6; i++) {
    const [px, py] = H.posts[i], in_ = H.line || i < 3 ? 1 : -1, r = GAUGE[i], c = i < 3 ? (round ? '#d9a066' : '#cfcac0') : '#f0eee8', y0 = D.bridge + off(i);
    const a = [sad(i), y0, zs + arch(sad(i)) * 0.6], b = [slot(i), nut + 1, zn + arch(slot(i))], b2 = [slot(i), nut + 5, zn + arch(slot(i)) - 0.5], p = at(px + in_ * 2.9, py, 4.6), m = (v) => (v.isVector3 ? [v.x * M, v.y * M, v.z * M] : v.map((k) => k * M));
    B.add('metal', rod(m(a), m(b), r * M, 5), { c }); B.add('metal', rod(m(b2), m(p), r * M, 5), { c });
    strings.push({ x: a[0], y: a[1], z: a[2], r, c, at: (y) => mix(a[0], b[0], (y - a[1]) / (b[1] - a[1])) });
  }
  return { nut, zb, zt, end, strings, top, fret };
}

// ---------------------------------------------------------------- the electric bodies
function electric(B, kind, D, c) {
  const out = soft('body ' + kind, D.body, kind === 'slab' || kind === 'cub' ? 11 : 16), h = D.depth / 2, hollow = kind === 'hollow', r = 7;
  // the arm rests on the upper left of the lower half: there the edge is planed off
  const arm = out.map(([x, y]) => (x < 0 && kind !== 'hollow' ? Math.max(0, 1 - ((y + 88) / 104) ** 2) ** 2 : 0));
  const dish = out.map(([, y]) => (hollow ? 1 - 0.75 * T.MathUtils.smoothstep(y, 50, 110) : 0));
  const rings = [(i) => [r + 3 + arm[i] * 40 + dish[i] * 26, h], (i) => [r * 0.85 + arm[i] * 22 + dish[i] * 9, h - 0.3 - arm[i] * 1.9 - dish[i] * 1.8], (i) => [r * 0.35 + arm[i] * 9, h - 2.2 - arm[i] * 6.2 - dish[i] * 2.4], (i) => [0, h - r - arm[i] * 9], () => [0, r - h], () => [r * 0.3, 2 - h], () => [r, -h]];
  const burst = [[1, 1, 1], [0.8, 0.72, 0.68], [0.32, 0.17, 0.13], [0.22, 0.11, 0.09], [0.22, 0.11, 0.09], [0.3, 0.16, 0.12], [0.55, 0.42, 0.36]];
  // paint rubbed down to the wood here and there along the front edge
  const paint = new T.Color(c), bare = new T.Color('#c99a62'), rub = ['r', 'g', 'b'].map((k) => bare[k] / Math.max(0.02, paint[k])), worn = (k, i) => { let w = 0; if (k > 0 && k < 4) for (const [x, y, q] of D.rub || []) w = Math.max(w, 1 - Math.hypot(out[i][0] - x, out[i][1] - y) / q); w = Math.min(1, w * 1.6) * ([0, 0.5, 1, 0.45][k] || 0); return rub.map((v) => mix(1, v, w)); };
  B.add(hollow ? 'lacquer' : 'gloss', once(`body ${kind} ${hollow || c}`, () => board(out, rings, { edge: hollow ? (k) => burst[k] : worn })), { c, uv: [1, 1.2, 0.1, 0.35] });
  const n = neck(B, D, false, D.wood || MAPLE), at = (y) => n.strings.map((s) => s.at(y)), z = h * M;
  const screw = once('screw', () => disc(2, 2.3, 0.9, 8)), pole = once('pole', () => disc(2.4, 2.4, 1, 9));
  const put = (x, y, zz) => B.add('metal', screw, { p: [x * M, y * M, (h + zz) * M], c: STEEL });

  // the plate under the strings: its outer edge keeps the same distance to the body all the way
  let guard = 0;
  if (D.guard) {
    const g = once('guard ' + kind, () => { const near = inset(out, 9), k0 = near.reduce((k, p, i) => (Math.hypot(p[0] - D.guard.from[0], p[1] - D.guard.from[1]) < Math.hypot(near[k][0] - D.guard.from[0], near[k][1] - D.guard.from[1]) ? i : k), 0), k1 = near.reduce((k, p, i) => (Math.hypot(p[0] - D.guard.to[0], p[1] - D.guard.to[1]) < Math.hypot(near[k][0] - D.guard.to[0], near[k][1] - D.guard.to[1]) ? i : k), 0);
      const run = []; for (let i = k0; ; i = (i + near.length - 1) % near.length) { run.push(near[i]); if (i === k1) break; }
      const back = new T.CatmullRomCurve3([run[run.length - 1], ...D.guard.back].map(([x, y]) => new T.Vector3(x, y, 0)), false, 'centripetal').getSpacedPoints(34).slice(1).map((p) => [p.x, p.y]);
      return [...run.map((p) => [p[0], p[1]]), ...back, ...(D.guard.notch || [])]; });
    const line = area(g) < 0 ? [...g].reverse() : g;
    B.add('satin', board(line, [() => [1.2, h + 1.2], () => [0, h + 1.2], () => [0, h - 0.2]], { open: true }), { c: '#3a2f2a' }); B.add('satin', sheet(inset(line, 0.9), h + 1, 1.3, 0.5), { c: D.guard.c }); guard = 2.3;
    for (const [x, y] of D.guard.screws) { const e = edgeAt(line, x, y); put(e.p[0] - e.n[0] * 5, e.p[1] - e.n[1] * 5, guard + 0.3); }
  }
  // pickups, their poles right under the strings
  for (const p of D.pickups) {
    const w = p.w || 86, t = p.t || 0;
    B.within([0, p.y * M, z], [0, 0, t], 1, () => {
      if (p.ring) B.add('satin', once('ring', () => rbox(90 * M, 45 * M, 6 * M, 2 * M)), { p: [0, 0, (guard + 1.6) * M], c: DARK });
      B.add(p.metal ? 'metal' : 'satin', once(`pickup ${w} ${p.h}`, () => rbox(w * M, p.h * M, 14 * M, 2.6 * M, 2)), { p: [0, 0, 1.6 * M], c: p.c || DARK });
    });
    for (const x of at(p.y)) B.add(p.pole ? 'satin' : 'metal', pole, { p: [x * M, (p.y + x * Math.tan(t) + (p.ring ? 8 : 0)) * M, z + 8.7 * M], c: p.pole || (p.metal ? '#8f8a80' : '#b9b7b0') });
  }
  // bridge: one little saddle for every string
  const zs = n.strings[0].z - 1.2, saddle = (s, lo, len) => { const k = s.z - s.r - lo; B.add('satin', once(`saddle ${len} ${k.toFixed(1)}`, () => plank(8.8 * M, len * M, k * M)), { p: [s.x * M, (s.y - len / 2 + 3) * M, (lo + k / 2) * M], c: '#a6a9ab' }); };
  if (hollow) {
    const y = D.bridge - 2;
    B.add('metal', rbox(80 * M, 13 * M, 7 * M, 2.5 * M), { p: [0, y * M, (zs - 6.5) * M], c: STEEL }); for (const s of [-1, 1]) B.add('metal', cyl(5.5 * M, 5.5 * M, 12 * M, 12), { p: [s * 37 * M, y * M, z + 4 * M], r: [Math.PI / 2, 0, 0], c: STEEL });
    for (const s of n.strings) saddle(s, zs - 4, 6);
    const ty = y - 40; B.add('metal', tube([[-44 * M, ty * M, z + 7 * M], [-22 * M, (ty + 1.5) * M, z + 8.5 * M], [22 * M, (ty + 1.5) * M, z + 8.5 * M], [44 * M, ty * M, z + 7 * M]], 6 * M, 8, 8), { c: STEEL }); for (const s of [-1, 1]) B.add('metal', cyl(7.5 * M, 7.5 * M, 14 * M, 14), { p: [s * 42 * M, ty * M, z + 5 * M], r: [Math.PI / 2, 0, 0], c: STEEL });
    for (const s of n.strings) B.add('metal', rod([s.x * M, s.y * M, s.z * M], [s.x * 0.98 * M, (ty + 4) * M, z + 10 * M], s.r * M, 5), { c: s.c });
  } else {
    const y = D.bridge - 12;
    B.add('metal', once('plate', () => { const g = rbox(80 * M, 46 * M, 3 * M, 1.2 * M); return g; }), { p: [0, y * M, z + (guard ? 1.5 : 1.2) * M], c: STEEL }); B.add('metal', rbox(80 * M, 3 * M, 9 * M, 1 * M), { p: [0, (y - 21.5) * M, z + 5 * M], c: STEEL });
    for (const s of n.strings) { saddle(s, h + 2.6, 19); B.add('metal', rod([s.x * M, s.y * M, s.z * M], [s.x * M, (s.y - 11) * M, (s.z - 5) * M], s.r * M, 5), { c: s.c }); B.add('metal', cyl(1 * M, 1 * M, 16 * M, 5, true), { p: [s.x * M, (y - 15) * M, z + 6 * M], c: '#8f9296' }); }
    for (const x of [-32, 0, 32]) put(x, y + 18.5, 3);
  }
  // knobs with a pointer line, switch, jack in the rim, strap buttons
  const knob = once('knob', () => new T.LatheGeometry([[9.5, 0], [9.5, 3], [7.6, 5], [7, 14], [6, 15.4], [0.2, 15.6], [0, 15.6]].map(([x, y]) => new T.Vector2(x * M, y * M)), 18).rotateX(Math.PI / 2));
  D.knobs.forEach(([x, y], i) => { B.add('satin', knob, { p: [x * M, y * M, z + guard * M], c: D.knobC || DARK }); const a = 0.9 - i * 0.8; B.add('satin', plank(1.2 * M, 6 * M, 0.6 * M), { p: [(x + Math.sin(a) * 3.6) * M, (y + Math.cos(a) * 3.6) * M, z + (guard + 15.7) * M], r: [0, 0, -a], c: D.knobC ? DARK : BONE }); });
  if (D.sw) { const [x, y, a] = D.sw; B.within([x * M, y * M, z + guard * M], [0, 0, a], 1, () => { B.add('metal', cyl(8 * M, 8.4 * M, 2 * M, 16), { p: [0, 0, 0.8 * M], r: [Math.PI / 2, 0, 0], c: STEEL }); B.add('metal', cyl(5 * M, 5 * M, 4 * M, 6), { p: [0, 0, 3 * M], r: [Math.PI / 2, 0, 0], c: STEEL }); B.add('metal', rod([0, 0, 4 * M], [0, 5 * M, 15 * M], 1.5 * M, 6), { c: STEEL }); B.add('satin', new T.SphereGeometry(3.8 * M, 10, 8), { p: [0, 6 * M, 17.5 * M], c: D.knobC || CREAM }); }); }
  const rim = (x, y, z0, fn) => { const e = edgeAt(out, x, y); B.within([e.p[0] * M, e.p[1] * M, z0 * M], [0, 0, Math.atan2(e.n[1], e.n[0]) - Math.PI / 2], 1, fn); };
  rim(...D.jack, 0, () => { B.add('metal', rbox(34 * M, 2.4 * M, 24 * M, 1 * M), { p: [0, 0.6 * M, 0], c: STEEL }); B.add('metal', cyl(6 * M, 6 * M, 3 * M, 6), { p: [0, 2.6 * M, 0], c: STEEL }); B.add('matte', cyl(3.4 * M, 3.4 * M, 3.3 * M, 10), { p: [0, 2.8 * M, 0], c: '#0b0b0c' }); });
  for (const b of D.strap) rim(...b, -2, () => { B.add('metal', once('strap', () => new T.LatheGeometry([[6.5, 0], [6.5, 1.5], [3.4, 4], [3.4, 7], [7, 10.5], [6.4, 12], [0.2, 12.4], [0, 12.4]].map(([x, y]) => new T.Vector2(x * M, y * M)), 14)), { c: STEEL }); });
  if (hollow) { // the leaf slot, dark with a thin pale edge
    const arc = (k) => Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [-72 - 30 * Math.sin(Math.PI * t) * 0.45 - k * Math.sin(Math.PI * t) ** 1.25 - 16 * t, 46 - 124 * t]; }), leaf = [...arc(13), ...arc(0).slice(1, -1).reverse()]; // two bows between the same two points
    B.add('satin', sheet(inset(leaf, -1.6), h - 0.4, 0.7, 0.3), { c: CREAM }); B.add('matte', sheet(leaf, h - 0.3, 0.8, 0.1), { c: '#120b08' });
  }
  // back: neck plate with four screws and the lid over the wires
  B.add('metal', rbox(50 * M, 62 * M, 2 * M, 0.8 * M), { p: [0, 108 * M, -z - 0.6 * M], c: STEEL }); for (const x of [-19, 19]) for (const y of [84, 132]) B.add('metal', screw, { p: [x * M, y * M, -z - 1.8 * M], c: '#8f9296' });
  B.add('satin', rbox(64 * M, 92 * M, 1.6 * M, 0.6 * M), { p: [-74 * -1 * M, -98 * M, -z - 0.4 * M], r: [0, 0, 0.3], c: DARK });
}

Object.assign(DESIGNS.slab, {
  rub: [[118, -196, 16], [92, -207, 9], [-108, -196, 13], [-126, 229, 13], [-134, 190, 8], [151, -70, 10], [138, 172, 9]],
  guard: { c: CREAM, from: [40, 92], to: [140, -150], back: [[104, -146], [82, -118], [66, -80], [54, -53], [30, -48], [-28, -48], [-52, -38], [-64, -8], [-66, 34], [-58, 70], [-44, 84], [-29.5, 86]], notch: [[29.5, 86]], screws: [[62, 100], [118, 180], [140, 100], [126, 20], [150, -60], [150, -130], [82, -118], [-60, -20], [-56, 74]] },
  pickups: [{ y: 58, h: 30, w: 84, pole: '#a8a49a' }, { y: -26, h: 30, w: 84, t: 0.07, pole: '#a8a49a' }], knobs: [[92, -58], [112, -92], [128, -128]], sw: [118, 142, -0.6], jack: [150, -160], strap: [[-134, 240], [10, -220]], buttons: null,
});
Object.assign(DESIGNS.hollow, { pickups: [{ y: 52, h: 38, w: 70, ring: true, metal: true, c: '#c5c2b8' }, { y: -30, h: 38, w: 70, ring: true, metal: true, c: '#c5c2b8' }], knobs: [[96, -72], [122, -108], [74, -112], [100, -148]], knobC: '#d9a44e', sw: [-92, 146, 0.5], jack: [140, -176], strap: [[-60, 194], [0, -220]], wood: '#8a5638', face: '#241a18', buttons: BONE });
Object.assign(DESIGNS.cub, {
  rub: [[96, -194, 14], [-120, -170, 12], [-128, 174, 11], [134, 134, 9]],
  guard: { c: '#2b2624', from: [36, 104], to: [128, -120], back: [[92, -124], [70, -104], [56, -72], [50, -50], [20, -46], [-30, -46], [-52, -34], [-60, 0], [-62, 42], [-54, 74], [-42, 86], [-29.5, 88]], notch: [[29.5, 88]], screws: [[50, 108], [110, 150], [118, 60], [112, 0], [136, -80], [90, -122], [-58, -20], [-52, 78]] },
  pickups: [{ y: 2, h: 34, w: 88, c: CREAM }], knobs: [[86, -58], [108, -94]], knobC: CREAM, jack: [138, -160], strap: [[-110, 187], [4, -209]],
});

// ---------------------------------------------------------------- the wooden one
function acoustic(B, D, c) {
  const out = soft('body round', D.body), n = out.length, h = D.depth / 2, hole = [0, 105], R = 50, side = '#8a4f30';
  const strip = (a, za, b, zb2) => { const P = [], I = [], uv = []; let run = 0; for (let i = 0; i <= n; i++) { const k = i % n; if (i) run += Math.hypot(out[k][0] - out[i - 1][0], out[k][1] - out[i - 1][1]); P.push(a[k][0], a[k][1], za, b[k][0], b[k][1], zb2); uv.push(run * M, za * M, run * M, zb2 * M); if (i) { const q = i * 2; I.push(q - 2, q - 1, q, q, q - 1, q + 1); } } const g = geo(P, I, uv); const N = g.attributes.normal; for (const e of [0, 1]) { const v = new T.Vector3(N.getX(e) + N.getX(n * 2 + e), N.getY(e) + N.getY(n * 2 + e), N.getZ(e) + N.getZ(n * 2 + e)).normalize(); N.setXYZ(e, v.x, v.y, v.z); N.setXYZ(n * 2 + e, v.x, v.y, v.z); } return g; };
  const i1 = inset(out, 1), i4 = inset(out, 3.6), i5 = inset(out, 4.8);
  B.add('lacquer', once('ac side', () => strip(out, h - 5, out, 5 - h)), { c: side, uv: [1, 1.5, 0, 0] });
  B.add('satin', once('ac bind', () => strip(out, h - 1, out, h - 5)), { c: CREAM }); B.add('satin', once('ac bind1', () => strip(i1, h, out, h - 1)), { c: CREAM }); B.add('satin', once('ac bind2', () => strip(i4, h, i1, h)), { c: CREAM }); B.add('satin', once('ac purf', () => strip(i5, h, i4, h)), { c: '#2a1a14' });
  B.add('satin', once('ac bind3', () => strip(out, 5 - h, out, 1 - h)), { c: CREAM }); B.add('satin', once('ac bind4', () => strip(out, 1 - h, i1, -h)), { c: CREAM }); B.add('satin', once('ac bind5', () => strip(i1, -h, i5, -h)), { c: CREAM });
  // top and back from two mirrored halves each, grain along the strings
  const halfTop = (s, holeR, z, front) => {
    const edge = i5.filter((p) => p[0] * s > 0.5).sort((a, b) => 0); const start = edge.findIndex((p, i) => { const q = edge[(i + edge.length - 1) % edge.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 40; }); let e = start > 0 ? [...edge.slice(start), ...edge.slice(0, start)] : edge; // from one end of the seam to the other
    if (e[0][1] > e[e.length - 1][1]) e = e.reverse();
    const yb = Math.min(...i5.map((p) => p[1])), yt = Math.max(...i5.map((p) => p[1])), pts = [[0, yb], ...e, [0, yt]];
    if (holeR) for (let k = 0; k <= 16; k++) { const a = Math.PI / 2 - Math.PI * k / 16; pts.push([s * Math.cos(a) * holeR + (k % 16 ? 0 : 0), hole[1] + Math.sin(a) * holeR]); }
    const P = [], uv = [], I = []; for (const [x, y] of pts) { P.push(x, y, z); uv.push(y * M, Math.abs(x) * M); }
    for (const [a, b, c2] of caps(pts)) { const f = (pts[b][0] - pts[a][0]) * (pts[c2][1] - pts[a][1]) - (pts[c2][0] - pts[a][0]) * (pts[b][1] - pts[a][1]); f > 0 === front ? I.push(a, b, c2) : I.push(a, c2, b); }
    return geo(P, I, uv);
  };
  for (const s of [-1, 1]) { B.add('lacquer', once('ac top ' + s, () => halfTop(s, R, h, true)), { c, uv: [0.8, 3.4, 0.2, 0.12] }); B.add('lacquer', once('ac back ' + s, () => halfTop(s, 0, -h, false)), { c: side, uv: [1, 1.6, 0, 0.3] }); }
  B.add('satin', rbox(5 * M, 470 * M, 1 * M, 0.3 * M), { p: [0, -2 * M, (-h - 0.1) * M], c: CREAM });
  // the hole: thickness of the top, the dark inside, a paper label at the bottom of it
  B.add('lacquer', once('ac lip', () => { const g = cyl(R * M, R * M, 3 * M, 32, true).rotateX(Math.PI / 2); g.index.array.reverse(); g.attributes.normal.array.forEach((v, i, a) => { a[i] = -v; }); return g; }), { p: [0, hole[1] * M, (h - 1.5) * M], c: '#b98a55' });
  B.add('matte', once('ac inside', () => { const g = cyl(104 * M, 104 * M, 92 * M, 20).rotateX(Math.PI / 2), keep = g.index.array.length; g.index.array.reverse(); g.attributes.normal.array.forEach((v, i, a) => { a[i] = -v; }); const p = g.attributes.position, I = []; for (let i = 0; i < keep; i += 3) { const a = g.index.getX(i), b = g.index.getX(i + 1), d = g.index.getX(i + 2); if (!(p.getZ(a) > 0.04 && p.getZ(b) > 0.04 && p.getZ(d) > 0.04)) I.push(a, b, d); } g.setIndex(I); return g; }), { p: [0, hole[1] * M, 0], c: '#4a2c1c' });
  B.add('matte', rbox(74 * M, 46 * M, 1 * M, 0.3 * M), { p: [-14 * M, 88 * M, (-h + 4.9) * M], c: '#d9c79c' });
  const ringed = (r0, r1, col, z) => B.add('satin', once(`ring ${r0}`, () => new T.RingGeometry(r0 * M, r1 * M, 40, 1)), { p: [0, hole[1] * M, (h + z) * M], c: col });
  ringed(R + 4, R + 13, '#2a1a14', 0.25); ringed(R + 5.2, R + 11.8, '#b8703c', 0.45); ringed(R + 7.6, R + 9.4, CREAM, 0.65);
  // scratch plate: follows the hole on one side and the waist on the other
  const plate = soft('ac plate', [[56, 72], [66, 94], [66, 116], [60, 134], [74, 138], [96, 122], [106, 92], [100, 58], [82, 30], [58, 18], [40, 26], [40, 48]]);
  B.add('gloss', sheet(plate, h - 0.1, 1.1, 0.4), { c: '#3a1c12' });
  const k = neck(B, D, true, D.wood || '#a8683f');
  // bridge below the hole: slanted bone, six pins
  const y = D.bridge, br = soft('ac bridge', [[-78, y + 6], [-50, y + 9], [-26, y + 11], [26, y + 11], [50, y + 9], [78, y + 6], [79, y - 8], [60, y - 13], [34, y - 20], [0, y - 23], [-34, y - 20], [-60, y - 13], [-79, y - 8]]);
  B.add('wood', board(br, [() => [4, h + 8], () => [1.4, h + 6.4], () => [0, h + 2.5], () => [0, h - 0.3]]), { c: EBONY, uv: [1, 1, 0, 0] });
  B.add('satin', rbox(72 * M, 3 * M, 5 * M, 1 * M), { p: [0, (y - 1.4) * M, (h + 8.6) * M], r: [0, 0, 0.028], c: BONE });
  for (const s of k.strings) { const py = y - 14; B.add('satin', once('pin', () => new T.SphereGeometry(3 * M, 10, 6).scale(1, 1, 0.8)), { p: [s.x * M, py * M, (h + 8.6) * M], c: BONE }); B.add('metal', rod([s.x * M, s.y * M, s.z * M], [s.x * M, (py + 2) * M, (h + 8.2) * M], s.r * M, 5), { c: s.c }); }
  const e = edgeAt(out, 0, -248); B.add('satin', once('endpin', () => new T.LatheGeometry([[6, 0], [6, 2], [3.4, 5], [3.4, 8], [6.4, 11], [5.6, 13], [0.2, 13.4], [0, 13.4]].map(([x, yy]) => new T.Vector2(x * M, yy * M)), 14).rotateX(Math.PI)), { p: [0, e.p[1] * M, 0], c: EBONY });
}
Object.assign(DESIGNS.round, { face: '#3a241b', buttons: null });

export function guitar(B, kind = 'slab', c) {
  const D = DESIGNS[kind] || DESIGNS.slab; if (kind === 'round') acoustic(B, D, c || D.color); else electric(B, DESIGNS[kind] ? kind : 'slab', D, c || D.color);
}

// ---------------------------------------------------------------- hung on a wall, or on a stand
const info = (kind) => { const D = DESIGNS[kind] || DESIGNS.slab, H = HEADS[D.head]; return { D, H, nut: D.bridge + D.scale, zb: D.depth / 2 + (kind === 'round' ? 1 : 3), out: soft('body ' + kind, D.body, kind === 'slab' || kind === 'cub' ? 11 : 16) }; };

// Origin on the wall behind the middle of the body, +z into the room. The neck lies in a padded fork, the
// head's shoulders rest on its arms, the foot of the body leans on the wall.
export function guitarWall(B, kind, c) {
  const { D, H, nut, zb, out } = info(kind), foot = Math.min(...out.map((p) => p[1])), lean = kind === 'round' ? 0.012 : 0.062, h = D.depth / 2 + 1.2;
  const P = (x, y, z) => { const dy = y - foot, dz = z + h; return [x * M, (foot + dy * Math.cos(lean) - dz * Math.sin(lean)) * M, (dy * Math.sin(lean) + dz * Math.cos(lean) + 0.6) * M]; }, o = P(0, 0, 0);
  B.within(o, [lean, 0, 0], 1, () => guitar(B, kind, c));
  const y = nut + 9, yoke = P(0, y, zb - 9), zf = yoke[2], back = zf - 30 * M, d = H.drop ? 5 : 0.5; // fork under the head's shoulders
  B.add('wood', rbox(74 * M, 128 * M, 20 * M, 5 * M, 2), { p: [0, yoke[1] + 4 * M, 10 * M], c: '#7a5138' }); for (const s of [-1, 1]) B.add('metal', cyl(4 * M, 4.4 * M, 2.4 * M, 10), { p: [0, yoke[1] + (4 + s * 48) * M, 20.6 * M], r: [Math.PI / 2, 0, 0], c: '#c9974e' });
  B.add('metal', rod([0, yoke[1], 18 * M], [0, yoke[1], back], 5.5 * M, 10), { c: IRON }); B.add('metal', cyl(12 * M, 12 * M, 5 * M, 16), { p: [0, yoke[1], 21 * M], r: [Math.PI / 2, 0, 0], c: IRON });
  const x = 28.5; B.add('matte', tube([[-x * M, yoke[1], zf + 22 * M], [-x * M, yoke[1], zf + 4 * M], [-20 * M, yoke[1], back + 3 * M], [0, yoke[1], back], [20 * M, yoke[1], back + 3 * M], [x * M, yoke[1], zf + 4 * M], [x * M, yoke[1], zf + 22 * M]], 5.5 * M, 28, 8), { c: '#1b1919' }); for (const s of [-1, 1]) B.add('matte', new T.SphereGeometry(6.5 * M, 10, 8), { p: [s * x * M, yoke[1], zf + 22 * M], c: '#1b1919' });
}

// Origin on the floor under the stand. Two padded hooks carry the lower edge of this very body, a padded
// fork behind the neck takes the lean.
export function guitarStand(B, kind, c) {
  if (!kind) return;
  const { D, nut, zb, out } = info(kind), lean = 0.16, hx = kind === 'round' ? 96 : 78, h = D.depth / 2, low = lowest(out, hx), low2 = lowest(out, -hx), pad = 9, tilt = Math.atan2(low - low2, hx * 2), lift = 190; // height of the hooks
  const base = Math.min(low, low2), o = [0, (lift + pad - base * Math.cos(lean)) * M, (base * Math.sin(lean) + 60) * M], P = (x, y, z) => [x * M, o[1] + (y * Math.cos(lean) + z * Math.sin(lean)) * M, o[2] + (z * Math.cos(lean) - y * Math.sin(lean)) * M];
  B.within(o, [-lean, 0, 0], 1, () => guitar(B, kind, c));
  const neckW = 27, ny = D.bridge + D.scale * 0.62, fork = P(0, ny, zb - 27), far = -h - 16; // the mast runs behind the body, along its back
  const on = P(0, 0, far), slope = -Math.tan(lean), mast = (y) => on[2] + (y - on[1]) * slope, top = P(0, ny, far), foot = [0, 0.15, mast(0.15)];
  // three legs from a hub, a mast, a clamp
  for (const a of [-0.8, 0.8, Math.PI]) { const q = [Math.sin(a) * 0.235, 0.012, foot[2] + Math.cos(a) * 0.235]; B.add('metal', rod([0, 0.165, foot[2]], q, 7 * M, 10), { c: IRON }); B.add('matte', rod([mix(0, q[0], 0.92), mix(0.165, q[1], 0.92), mix(foot[2], q[2], 0.92)], q, 10 * M, 10), { c: '#141313' }); }
  B.add('metal', rod([0, 0.11, mast(0.11)], top, 7.5 * M, 10), { c: IRON }); B.add('metal', cyl(15 * M, 15 * M, 34 * M, 16), { p: [0, 0.165, foot[2]], c: IRON });
  B.add('metal', rod(P(0, ny - 6, far), P(0, ny - 6, zb - 28), 6 * M, 10), { c: IRON }); B.add('metal', cyl(12 * M, 12 * M, 26 * M, 14), { p: P(0, ny - 6, far), r: [-lean, 0, 0], c: IRON });
  // hooks: down in front of the mast, forward under the body, up in front of it
  const yb = lift * M;
  for (const [s, l] of [[-1, low2], [1, low]]) {
    const seat = P(s * hx, l, 0), ys = seat[1] - pad * M, zb1 = P(s * hx, l, -h)[2] - 12 * M, zf1 = P(s * hx, l, h)[2] + 14 * M, under = (z) => ys + (z - seat[2]) * Math.tan(lean); // the pads lean with the body
    B.add('metal', tube([[s * 6 * M, yb + 0.02, mast(yb + 0.02)], [s * hx * 0.55 * M, yb + 0.012, mast(yb) + 4 * M], [s * hx * M, under(zb1) + 0.002, zb1 - 8 * M], [s * hx * M, under(zb1 + 0.01), zb1 + 10 * M]], 6 * M, 14, 8), { c: IRON });
    B.add('matte', tube([[s * hx * M, under(zb1), zb1], [s * hx * M, ys, seat[2]], [s * hx * M, under(zf1 - 0.012), zf1 - 12 * M], [s * hx * M, under(zf1) + 8 * M, zf1 + 2 * M], [s * hx * M, under(zf1) + 40 * M, zf1 - 4 * M]], pad * M, 16, 8), { c: '#1b1919' }); B.add('matte', new T.SphereGeometry(pad * M, 10, 8), { p: [s * hx * M, under(zf1) + 40 * M, zf1 - 4 * M], c: '#1b1919' }); B.add('matte', new T.SphereGeometry(pad * M, 10, 8), { p: [s * hx * M, under(zb1), zb1], c: '#1b1919' });
  }
  B.add('metal', cyl(14 * M, 14 * M, 30 * M, 14), { p: [0, yb + 0.02, mast(yb + 0.02)], c: IRON });
  // fork behind the neck
  const f = (x, z) => P(x, ny, zb - 27 + z); B.add('matte', tube([f(-neckW - 8, 24), f(-neckW - 7, 10), f(-neckW * 0.6, 0), f(0, -1), f(neckW * 0.6, 0), f(neckW + 7, 10), f(neckW + 8, 24)], 7 * M, 24, 8), { c: '#1b1919' }); for (const s of [-1, 1]) B.add('matte', new T.SphereGeometry(8 * M, 10, 8), { p: f(s * (neckW + 8), 24), c: '#1b1919' });
}
