// The big surface pictures, painted dot by dot in code. Runs in helper threads (core/painter.js), so
// it knows nothing about three.js: every painter returns { map, normalMap, ... } of plain pictures
// { w, h, data, srgb, repeat: [x, y] or null }.
import { rng, clamp, lerp, smooth, frac, TAU } from './util.js';

function canvas(w, h, draw) {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(c.getContext('2d', { willReadFrequently: true }), w, h); return c;
}
const sheet = (w, h, data, srgb = true, repeat = [1, 1]) => ({ w, h, data, srgb, repeat });

// Noise that repeats without a seam. px, py = how many cells fit in the tile.
function lattice(seed) {
  const r = rng(seed), g = new Float32Array(65536);
  for (let i = 0; i < g.length; i++) g[i] = r();
  return g;
}
const L = lattice(77);
function noise(u, v, px, py, s = 0) {
  const x = u * px, y = v * py;
  const x0 = Math.floor(x), y0 = Math.floor(y);
  let fx = x - x0, fy = y - y0;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = ((x0 % px) + px) % px, b = (a + 1) % px, c = ((y0 % py) + py) % py, d = (c + 1) % py;
  const h = (i, j) => L[(i * 131 + j * 7919 + s * 4099) & 65535];
  return lerp(lerp(h(a, c), h(b, c), fx), lerp(h(a, d), h(b, d), fx), fy);
}
function fbm(u, v, px, py, oct = 4, s = 0) {
  let a = 0.5, t = 0, n = 0;
  for (let i = 0; i < oct; i++) { t += a * noise(u, v, px, py, s + i); n += a; a *= 0.5; px *= 2; py *= 2; }
  return t / n;
}

function normalFrom(hgt, w, h, k, repeat) {
  const d = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) { const up = ((j + h - 1) % h) * w, dn = ((j + 1) % h) * w, me = j * w;
    for (let i = 0; i < w; i++) {
      const nx = (hgt[me + (i ? i - 1 : w - 1)] - hgt[me + (i + 1 === w ? 0 : i + 1)]) * k, ny = (hgt[dn + i] - hgt[up + i]) * k, q = 127.5 / Math.sqrt(nx * nx + ny * ny + 1), o = (me + i) * 4;
      d[o] = nx * q + 128; d[o + 1] = ny * q + 128; d[o + 2] = q + 128; d[o + 3] = 255;
    } }
  return sheet(w, h, d, false, repeat);
}
function paint(w, h, fn, repeat) {
  const d = new Uint8Array(w * h * 4), o = [0, 0, 0];
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) { fn(i, j, o); d[k] = clamp(o[0], 0, 1) * 255 + 0.5; d[k + 1] = clamp(o[1], 0, 1) * 255 + 0.5; d[k + 2] = clamp(o[2], 0, 1) * 255 + 0.5; d[k + 3] = 255; }
  return sheet(w, h, d, true, repeat);
}

// ---- wood: one light grain picture, tinted per piece ----
let WG = null;
const WW = 1024, WH = 512;
function woodGrain() {
  if (WG) return WG;
  WG = new Float32Array(WW * WH);
  for (let j = 0; j < WH; j++) for (let i = 0; i < WW; i++) {
    const u = i / WW, v = j / WH;
    const warp = fbm(u, v, 2, 4, 2, 3);
    const ring = 0.5 + 0.5 * Math.sin((v * 17 + warp * 1.5) * TAU);
    const fibre = noise(u, v, 22, 230, 9) * 0.6 + noise(u, v, 60, 256, 11) * 0.4;
    const broad = fbm(u, v, 2, 8, 2, 15);
    WG[j * WW + i] = clamp(0.16 * ring + 0.44 * fibre + 0.46 * broad, 0, 1);
  }
  return WG;
}
const ramp = (g, o, k = 1) => {
  o[0] = lerp(0.62, 1.0, g) * k; o[1] = lerp(0.53, 0.98, g) * k; o[2] = lerp(0.45, 0.95, g) * k;
};
function wood() {
  const g = woodGrain();
  const re = [1 / 1.5, 1 / 0.75];
  return { map: paint(WW, WH, (i, j, o) => ramp(smooth(0.1, 0.85, g[j * WW + i]), o), re), normalMap: normalFrom(g, WW, WH, 1.4, re) };
}

// Floor boards: a 3.2 m square tile, boards 16 cm wide.
function floor(S = 2048) {
  const g = woodGrain(), z = 2048 / S, rows = 20, r = rng(5);
  const info = [];
  for (let k = 0; k < rows; k++) info.push({ off: r(), n: 2, tint: [0, 1, 2].map(() => ({ k: r.range(0.72, 1.08), red: r.range(-0.03, 0.04), ox: Math.floor(r() * WW), oy: Math.floor(r() * WH) })) });
  const hgt = new Float32Array(S * S), rough = new Uint8ClampedArray(S * S);
  const ph = S / rows, re = [1 / 3.2, 1 / 3.2];
  const c = paint(S, S, (i, j, o) => {
    const row = Math.floor(j / ph), ri = info[row], fy = j / ph - row;
    const x = frac(i / S + ri.off) * ri.n, b = Math.floor(x), fx = x - b, t = ri.tint[b];
    const gv = g[((Math.floor(j * z) + t.oy) % WH) * WW + ((Math.floor(i * z * 0.8) + t.ox) % WW)];
    const ex = Math.min(fx, 1 - fx) * S * z / ri.n, ey = Math.min(fy, 1 - fy) * ph * z;
    const gap = smooth(0.6, 2.6, Math.min(ex, ey));
    const wear = fbm(i / S, j / S, 4, 4, 4, 40);
    ramp(smooth(0.1, 0.9, gv), o, t.k * (0.86 + 0.24 * wear) * (0.25 + 0.75 * gap));
    o[0] *= 0.66 * (1 + t.red); o[1] *= 0.47; o[2] *= 0.315;
    hgt[j * S + i] = gap * 1.6 + gv * 0.22 + smooth(0, 9, Math.min(ex, ey)) * 0.5;
    rough[j * S + i] = 255 * clamp(0.50 + 0.30 * wear - 0.10 * gv + (1 - gap) * 0.3, 0, 1);
  });
  const H = S / 2, rc = new Uint8Array(H * H * 4);
  for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < H; i++, k += 4) { rc[k + 1] = rough[j * 2 * S + i * 2]; rc[k + 3] = 255; }
  c.repeat = re; return { map: c, normalMap: normalFrom(hgt, S, S, 1.1 / Math.sqrt(z), re), roughnessMap: sheet(H, H, rc, false, re) };
}

function weave(threads = 32, S = 256, k = 1.6) {
  const h = new Float32Array(S * S);
  const c = paint(S, S, (i, j, o) => {
    const u = i / S * threads, v = j / S * threads, a = Math.floor(u), b = Math.floor(v), fu = u - a, fv = v - b;
    const over = (a + b) & 1;
    const bump = over ? Math.sin(fu * Math.PI) * (0.6 + 0.4 * Math.sin(fv * Math.PI)) : Math.sin(fv * Math.PI) * (0.6 + 0.4 * Math.sin(fu * Math.PI));
    const n = noise(i / S, j / S, 64, 64, 5);
    h[j * S + i] = bump * 0.8 + n * 0.3;
    const g = 0.66 + 0.26 * bump + 0.14 * (n - 0.5) + 0.1 * (noise(i / S, j / S, 5, 5, 8) - 0.5);
    o[0] = o[1] = o[2] = g;
  });
  return { map: c, normalMap: normalFrom(h, S, S, k) };
}

function plaster() {
  const S = 512, h = new Float32Array(S * S);
  const c = paint(S, S, (i, j, o) => {
    const n = fbm(i / S, j / S, 6, 6, 5, 21), m = fbm(i / S, j / S, 40, 40, 2, 28);
    h[j * S + i] = n * 1.4 + m * 0.5;
    o[0] = o[1] = o[2] = 0.82 + 0.22 * (n - 0.5) + 0.08 * (m - 0.5);
  });
  const re = c.repeat = [1 / 1.6, 1 / 1.6]; return { map: c, normalMap: normalFrom(h, S, S, 1.6, re) };
}

function brick() {
  const S = 1024, rows = 16, cols = 5, h = new Float32Array(S * S), r = rng(12);
  const tone = Array.from({ length: rows * cols }, () => [r.range(0.62, 1.05), r.range(-0.06, 0.08), r.range(-0.05, 0.05)]);
  const c = paint(S, S, (i, j, o) => {
    const wob = (noise(i / S, j / S, 24, 24, 3) - 0.5) * 7;
    const y = (j + wob) / S * rows, row = ((Math.floor(y) % rows) + rows) % rows, fy = y - Math.floor(y);
    const x = (i + wob) / S * cols + (row & 1) * 0.5, col = ((Math.floor(x) % cols) + cols) % cols, fx = x - Math.floor(x);
    const e = Math.min(Math.min(fx, 1 - fx) * S / cols, Math.min(fy, 1 - fy) * S / rows);
    const m = smooth(2.5, 7, e), t = tone[row * cols + col];
    const n = fbm(i / S, j / S, 24, 24, 4, 7);
    h[j * S + i] = m * 2.6 + n * 1.6;
    const k = t[0] * (0.72 + 0.5 * n);
    o[0] = lerp(0.50, 0.66 * k + t[1], m); o[1] = lerp(0.45, 0.43 * k + t[2] * 0.5, m); o[2] = lerp(0.38, 0.345 * k + t[2] * 0.3, m);
  });
  const re = c.repeat = [1 / 1.25, 1 / 1.25]; return { map: c, normalMap: normalFrom(h, S, S, 1.5, re) };
}

function grille() { // speaker cloth with a woven diamond
  const S = 128;
  return { map: paint(S, S, (i, j, o) => {
    const a = frac((i + j) / 16), b = frac((i - j + 256) / 16);
    const g = (a < 0.5 ? 0.12 : 0) + (b < 0.5 ? 0.12 : 0) + 0.62 + ((i >> 1) + (j >> 1) & 1) * 0.12;
    o[0] = g; o[1] = g * 0.93; o[2] = g * 0.8;
  }) };
}

// ---- rugs: drawn small, one pixel per knot, then blown up with wool noise ----
function wool(small, scale, shag = 0.16) {
  const w = small.width * scale, h = small.height * scale;
  const src = small.getContext('2d').getImageData(0, 0, small.width, small.height).data;
  const hgt = new Float32Array(w * h);
  const c = paint(w, h, (i, j, o) => {
    const kx = Math.floor(i / scale), ky = Math.floor(j / scale), k = (ky * small.width + kx) * 4;
    const kn = L[(kx * 57 + ky * 1013) & 65535], n = noise(i / w, j / h, Math.floor(w / 3), Math.floor(h / 3), 2);
    const band = noise(0.3, j / h, 4, 90, 6); // abrash: slow colour drift between rows
    const worn = fbm(i / w, j / h, 5, 4, 3, 30);
    const g = (1 - shag) + shag * 1.4 * kn * n * 1.6 + 0.12 * (band - 0.5);
    const f = 0.13 * smooth(0.5, 0.8, worn);
    o[0] = lerp(src[k] / 255 * g, 0.55, f); o[1] = lerp(src[k + 1] / 255 * g, 0.47, f); o[2] = lerp(src[k + 2] / 255 * g, 0.38, f);
    hgt[j * w + i] = kn * 0.6 + n;
  });
  c.repeat = null; return { map: c, normalMap: normalFrom(hgt, w, h, 0.9, null) };
}
function flower(x, cx, cy, r, petals, c1, c2, c3) {
  x.fillStyle = c1;
  for (let i = 0; i < petals; i++) { const a = i / petals * TAU; x.beginPath(); x.arc(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62, r * 0.38, 0, TAU); x.fill(); }
  x.fillStyle = c2; x.beginPath(); x.arc(cx, cy, r * 0.55, 0, TAU); x.fill();
  x.fillStyle = c3; x.beginPath(); x.arc(cx, cy, r * 0.25, 0, TAU); x.fill();
}
function lobed(x, cx, cy, rx, ry, n, depth, col) {
  x.fillStyle = col; x.beginPath();
  for (let i = 0; i <= 160; i++) {
    const a = i / 160 * TAU, k = 1 - depth + depth * Math.abs(Math.cos(a * n / 2));
    x.lineTo(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k);
  }
  x.fill();
}
const diamond = (x, cx, cy, w, h, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(cx - w, cy); x.lineTo(cx, cy - h); x.lineTo(cx + w, cy); x.lineTo(cx, cy + h); x.fill(); };

function rugMedallion(p = { red: '#8d2b25', navy: '#1e2c44', cream: '#dcc7a0', gold: '#c08a3e', teal: '#3f6f6b', rose: '#b9614e' }) {
  const W = 480, H = 340;
  const c = canvas(W, H, (x) => {
    x.fillStyle = p.navy; x.fillRect(0, 0, W, H);
    const frame = (i, col) => { x.fillStyle = col; x.fillRect(i, i, W - 2 * i, H - 2 * i); };
    frame(5, p.cream); frame(7, p.red); frame(17, p.gold); frame(19, p.navy);
    const ring = (inset, step, fn) => {
      const nx = Math.round((W - 2 * inset) / step), ny = Math.round((H - 2 * inset) / step);
      for (let i = 0; i < nx; i++) { const u = inset + (i + 0.5) * (W - 2 * inset) / nx; fn(u, inset, i); fn(u, H - inset, i); }
      for (let i = 0; i < ny; i++) { const v = inset + (i + 0.5) * (H - 2 * inset) / ny; fn(inset, v, i + 1); fn(W - inset, v, i + 1); }
    };
    ring(12, 12, (a, b, i) => diamond(x, a, b, 4, 4, i % 2 ? p.cream : p.gold));
    ring(33, 26, (a, b, i) => (i % 2 ? flower(x, a, b, 10, 6, p.rose, p.cream, p.red) : (diamond(x, a, b, 9, 9, p.teal), diamond(x, a, b, 5, 5, p.gold), diamond(x, a, b, 2, 2, p.navy))));
    frame(47, p.gold); frame(49, p.navy); frame(51, p.cream); frame(60, p.navy); frame(62, p.red);
    ring(55.5, 9, (a, b, i) => { x.fillStyle = i % 2 ? p.red : p.teal; x.fillRect(a - 2, b - 2, 4, 4); });
    x.save(); x.beginPath(); x.rect(62, 62, W - 124, H - 124); x.clip();
    for (let j = 0; j < 14; j++) for (let i = 0; i < 20; i++) {
      const a = 66 + i * 19 + (j % 2) * 9.5, b = 66 + j * 17;
      (i + j) % 3 ? diamond(x, a, b, 3, 4, (i + j) % 2 ? p.gold : p.rose) : flower(x, a, b, 5, 5, p.rose, p.navy, p.cream);
    }
    for (const [a, b] of [[62, 62], [W - 62, 62], [62, H - 62], [W - 62, H - 62]]) {
      lobed(x, a, b, 92, 80, 16, 0.12, p.gold); lobed(x, a, b, 87, 75, 16, 0.12, p.navy); lobed(x, a, b, 60, 52, 12, 0.16, p.teal); lobed(x, a, b, 34, 30, 8, 0.2, p.cream); lobed(x, a, b, 22, 20, 8, 0.2, p.red);
    }
    const cx = W / 2, cy = H / 2;
    for (const s of [-1, 1]) { lobed(x, cx + s * 118, cy, 24, 18, 8, 0.25, p.gold); lobed(x, cx + s * 118, cy, 19, 14, 8, 0.25, p.navy); flower(x, cx + s * 118, cy, 8, 6, p.rose, p.cream, p.red); }
    lobed(x, cx, cy, 108, 88, 16, 0.14, p.gold); lobed(x, cx, cy, 102, 83, 16, 0.14, p.navy);
    for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * TAU; flower(x, cx + Math.cos(a) * 77, cy + Math.sin(a) * 62, 7, 5, p.rose, p.cream, p.gold); }
    lobed(x, cx, cy, 62, 50, 12, 0.18, p.cream); lobed(x, cx, cy, 57, 46, 12, 0.18, p.red);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; diamond(x, cx + Math.cos(a) * 41, cy + Math.sin(a) * 32, 4, 4, p.gold); }
    lobed(x, cx, cy, 28, 23, 8, 0.25, p.teal); flower(x, cx, cy, 14, 8, p.cream, p.gold, p.navy);
    x.restore();
  });
  return wool(c, 3);
}

function rugKilim(p = ['#c4703a', '#2f5f63', '#e2cfa4', '#7e2f2b', '#d59f45', '#34302e']) {
  const W = 220, H = 380;
  const c = canvas(W, H, (x) => {
    x.fillStyle = p[2]; x.fillRect(0, 0, W, H);
    let y = 0;
    const band = (h, bg) => { x.fillStyle = bg; x.fillRect(0, y, W, h); const y0 = y; y += h; return y0; };
    const stepD = (cx, cy, r, col, st = 4) => { x.fillStyle = col; for (let k = -r; k < r; k += st) { const w = r - Math.abs(k + st / 2); x.fillRect(Math.round(cx - w), Math.round(cy + k), Math.round(w * 2), st); } };
    const zig = (h, a, b) => { const y0 = band(h, a); const n = 11, s = W / n; x.fillStyle = b; for (let i = 0; i < n; i++) { x.beginPath(); x.moveTo(i * s, y0 + h); x.lineTo((i + 0.5) * s, y0); x.lineTo((i + 1) * s, y0 + h); x.fill(); } };
    const gem = (h, bg, c1, c2, c3) => { const y0 = band(h, bg), n = 4, s = W / n; for (let i = 0; i < n; i++) { const q = (i + 0.5) * s; stepD(q, y0 + h / 2, h * 0.46, c1); stepD(q, y0 + h / 2, h * 0.31, c2); stepD(q, y0 + h / 2, h * 0.14, c3); } for (let i = 0; i <= n; i++) { stepD(i * s, y0 + h / 2, h * 0.16, c2); } };
    const half = () => { band(8, p[5]); zig(14, p[2], p[3]); band(4, p[4]); gem(50, p[1], p[2], p[3], p[4]); band(4, p[4]); zig(14, p[3], p[2]); band(6, p[5]); zig(12, p[0], p[4]); };
    half(); gem(58, p[3], p[4], p[1], p[2]); band(5, p[5]); gem(40, p[2], p[0], p[5], p[2]); band(5, p[5]);
    gem(58, p[3], p[4], p[1], p[2]);
    // the bottom mirrors the top
    x.save(); x.translate(0, H); x.scale(1, -1); y = 0; half(); x.restore();
  });
  return wool(c, 3, 0.2);
}

function rugDiamond() { // thick cream wool with loose brown lines
  const W = 260, H = 200, r = rng(8);
  const c = canvas(W, H, (x) => {
    x.fillStyle = '#d9c7a6'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#4d3a2d'; x.lineWidth = 3; x.lineCap = 'round';
    const line = (x0, y0, x1, y1) => { x.beginPath(); for (let i = 0; i <= 24; i++) x.lineTo(lerp(x0, x1, i / 24) + r.range(-1, 1), lerp(y0, y1, i / 24) + r.range(-1, 1)); x.stroke(); };
    for (let k = -4; k < 9; k++) { line(k * 44, 0, k * 44 + 160, H); line(k * 44 + 160, 0, k * 44, H); }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 7; i++) if ((i * 7 + j * 5) % 4 === 0) diamond(x, 14 + i * 44 - (j % 2) * 22, 28 + j * 55, 5, 6, '#a4553a');
  });
  return wool(c, 4, 0.34);
}

const night = { red: '#1f4a55', navy: '#1a1f33', cream: '#d9c9a6', gold: '#c08a3e', teal: '#8d3b30', rose: '#c47a4a' }, dusk = ['#3f6b78', '#7a3b2e', '#dcc9a0', '#24384a', '#c9893c', '#2a2624'];
/** name -> painter; fine = false paints a smaller floor. The slowest come first. */
export const PAINTERS = {
  floor: (fine) => floor(fine ? 2048 : 1024), rug0: () => rugMedallion(), rug3: () => rugMedallion(night), brick, rug1: () => rugKilim(), rug4: () => rugKilim(dusk), rug2: () => rugDiamond(), wood, plaster, weave: () => weave(), grille,
};
