// What is printed on the wall: coloured enamel plates, words, and a small drawing of what each module does.
import { canvas, toTex } from '../core/textures.js';
import { rng } from '../core/util.js';
import { BOARDS, CONTROLS, ICONS, METERS, PLATES, STATION, STRIP, TEXTS, W, stationX } from './plan.js';

const FONT = '"Trebuchet MS","Segoe UI",Verdana,sans-serif', CREAM = '#f4e8cd', INK = '#2c201b';
/** The enamel of every kind of module: one mood for every family, a shade of its own for every kind. */
export const ENAMEL = {
  tone: '#b24f2d', chord: '#bf6431', swarm: '#b97a1f', wind: '#93503d', strings: '#a43c3c', kick: '#8d3a48', snap: '#a04a36', hats: '#a8682e', tock: '#82502f',
  filter: '#1d7a72', mouth: '#2b8763', fold: '#32705a', cross: '#1c6d80', amp: '#27747c', rise: '#694fa5', slow: '#5447a2', chance: '#86489a', catch: '#6c5cad', inkey: '#7a4394', slide: '#53549f', join: '#5f4c8e', listener: '#77509f',
  clock: '#7d7a26', split: '#6d7a30', turns: '#87702a', cloud: '#2d61ad', echo: '#2b5597', room: '#3b4e92', mixer: '#40342f', small: '#483a32', gear: '#4b3c30', speaker: '#352a29', sends: '#44383a', keys: '#4a3328', steps: '#5b5c22', rhythm: '#5b5c22',
};
/** Socket colours: what kind of thing runs through */
export const SOCKET = { s: '#ff8a35', c: '#4fcfe8', n: '#4fcfe8', b: '#ffe04a' };

// ---- the drawings. x and y run from -1 to 1 in a box; k = how wide the box is for its height ----
const wave = (f, n = 60, a = -1, b = 1) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [a + (b - a) * t, f(t)]; });
const D = {
  tone: (d) => { d.line(wave((t) => (t < 0.33 ? -Math.sin(t * 19) * 0.7 : t < 0.66 ? 0.75 - ((t * 6) % 1) * 1.5 : (t * 6) % 1 < 0.5 ? -0.75 : 0.75), 180)); },
  chord: (d) => { for (const [x, y] of [[-0.12, 0.55], [0.0, 0.18], [-0.12, -0.19], [0.0, -0.56]]) d.dot(x, y, 0.21, true); d.line([[0.13, 0.55], [0.13, -0.95]]); d.line([[-0.75, 0.55], [-0.4, 0.55]]); d.line([[-0.55, 0.38], [-0.4, 0.55], [-0.55, 0.72]]); },
  swarm: (d) => { const p = [[-0.75, -0.3], [-0.45, 0.45], [-0.15, -0.55], [0.1, 0.2], [0.4, -0.3], [0.62, 0.5], [0.85, -0.5]]; for (const [x, y] of p) { d.dot(x, y, 0.13, true); d.ring(x - 0.04, y - 0.2, 0.09, 0.14); d.ring(x + 0.04, y - 0.2, 0.09, 0.14); } },
  wind: (d) => { d.line([...wave((t) => -0.35 - Math.sin(t * 5) * 0.15, 20, -0.95, 0.3), [0.5, -0.6], [0.4, -0.85], [0.2, -0.7]]); d.line([...wave((t) => 0.05 + Math.sin(t * 5) * 0.12, 20, -0.75, 0.65), [0.85, -0.2], [0.72, -0.45], [0.55, -0.3]]); for (const [x, y] of [[-0.6, 0.5], [-0.25, 0.7], [0.1, 0.5], [0.45, 0.7], [0.8, 0.45]]) d.line([[x + 0.04, y - 0.12], [x - 0.04, y + 0.16]]); },
  strings: (d) => { for (let i = 0; i < 6; i++) { const y = -0.8 + i * 0.3, a = [0.3, 0.22, 0.12, 0.05, 0, 0][i]; d.line(wave((t) => y + Math.sin(t * Math.PI) * Math.sin(t * 34) * a, 80, -0.95, 0.12), 0.8); } d.line([[-0.95, -0.95], [-0.95, 0.85]], 2); d.line([[0.12, -0.95], [0.12, 0.85]], 2); d.line(wave((t) => 0.15 + Math.sin(t * Math.PI) * 0.6, 30, 0.35, 0.95), 1.5); d.line([[0.35, 0.15], [0.95, 0.15]], 1.5); d.line([[0.9, -0.75], [0.7, -0.1]], 1.6); d.dot(0.9, -0.75, 0.1, true); for (const r of [0.2, 0.4]) d.arc(0.65, 0.05, 0.25 + r, 3.6, 4.4); },
  filter: (d) => { d.line([[-0.95, -0.35], [-0.1, -0.35], [0.12, -0.75], [0.3, -0.35], [0.62, 0.75], [0.95, 0.75]], 1.4); d.shade([[-0.95, 0.8], [-0.95, -0.35], [-0.1, -0.35], [0.12, -0.75], [0.3, -0.35], [0.62, 0.75], [0.95, 0.75], [0.95, 0.8]]); },
  mouth: (d) => { d.line([[-0.62, 0], [-0.3, -0.48], [-0.08, -0.36], [0, -0.3], [0.08, -0.36], [0.3, -0.48], [0.62, 0], [0.3, 0.6], [0, 0.72], [-0.3, 0.6], [-0.62, 0]], 1.3); d.shade([[-0.4, 0], [-0.15, -0.14], [0.15, -0.14], [0.4, 0], [0.15, 0.36], [-0.15, 0.36]]); for (const x of [0.8, 0.95]) d.arc(0.55, 0, (x - 0.55) * 1.5, -0.6, 0.6); },
  fold: (d) => { d.line(wave((t) => { let v = -Math.sin(t * 6.283) * 1.5; if (v > 0.7) v = 1.4 - v; if (v < -0.7) v = -1.4 - v; return v; }, 120), 1.4); d.dash([[-1, -0.7], [1, -0.7]]); d.dash([[-1, 0.7], [1, 0.7]]); },
  cross: (d) => { d.line([[-0.95, -0.6], [-0.45, -0.6], [0.0, 0], [0.55, 0]], 1.4); d.line([[-0.95, 0.6], [-0.45, 0.6], [0.0, 0]], 1.4); d.dot(0, 0, 0.17, true); d.line(wave((t) => Math.sin(t * 20) * 0.35 * Math.sin(t * 3.14), 60, 0.2, 0.95)); d.word('A', -0.8, -0.3, 0.42); d.word('B', -0.8, 0.32, 0.42); },
  rise: (d) => { d.line([[-0.95, 0.75], [-0.6, -0.75], [-0.25, -0.05], [0.3, -0.05], [0.9, 0.75]], 1.5); d.shade([[-0.95, 0.75], [-0.6, -0.75], [-0.25, -0.05], [0.3, -0.05], [0.9, 0.75]]); },
  slow: (d) => { d.line(wave((t) => -Math.sin(t * 6.283 * 1.25) * 0.55, 60, -0.95, 0.55), 1.4); d.dot(0.55, -0.55, 0.14, true); d.arc(0.55, -0.0, 0.55, -0.9, 1.0); d.line([[0.98, 0.18], [0.92, 0.45], [0.72, 0.34]]); },
  chance: (d) => { for (const [x, y, n] of [[-0.62, 0.02, 5], [-0.18, -0.12, 3]]) { d.box(x, y, 0.36, 1.05); const q = 0.09, s = 0.3; for (const [a, b] of n === 5 ? [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]] : [[-1, -1], [0, 0], [1, 1]]) d.dot(x + a * q, y + b * s, 0.09, true); } [[0.2, 0.4], [0.35, -0.1], [0.5, 0.15], [0.65, -0.45], [0.8, 0.1], [0.95, -0.3]].forEach(([x, y]) => d.dot(x, y, 0.12, true)); d.dash([[0.2, 0.4], [0.35, -0.1], [0.5, 0.15], [0.65, -0.45], [0.8, 0.1], [0.95, -0.3]]); },
  catch: (d) => { d.dash(wave((t) => -Math.sin(t * 6.283) * 0.7, 40)); d.line([[-0.95, -0.35], [-0.5, -0.35], [-0.5, -0.68], [0, -0.68], [0, 0.05], [0.35, 0.05], [0.35, 0.65], [0.95, 0.65]], 1.5); },
  inkey: (d) => { for (let i = 0; i < 4; i++) d.line([[-0.95, 0.75 - i * 0.5], [0.95, 0.75 - i * 0.5]], 0.5); d.dash(wave((t) => 0.6 - Math.sin(t * 3.14) * 1.25, 40)); [[-0.75, 0.25], [-0.3, -0.25], [0.15, -0.75], [0.55, -0.25], [0.85, 0.25]].forEach(([x, y]) => d.dot(x, y, 0.15, true)); },
  slide: (d) => { d.dash([[-0.95, 0.6], [-0.3, 0.6], [-0.3, -0.6], [0.35, -0.6], [0.35, 0.6], [0.95, 0.6]]); d.line([[-0.95, 0.6], [-0.3, 0.6], ...wave((t) => 0.6 - 1.15 * (1 - Math.exp(-t * 4)), 20, -0.3, 0.35), ...wave((t) => -0.53 + 1.15 * (1 - Math.exp(-t * 4)), 20, 0.35, 0.95)], 1.5); },
  join: (d) => { for (const y of [-0.65, 0, 0.65]) d.line([[-0.95, y], [-0.5, y], [0, 0]]); d.ring(0.12, 0, 0.2, 0.42, 1.4); d.word('+', 0.12, 0.02, 0.6); d.line([[0.33, 0], [0.95, 0]], 1.4); d.line([[0.78, -0.2], [0.95, 0], [0.78, 0.2]], 1.4); },
  listener: (d) => { d.line([[-0.45, 0.35], [-0.72, -0.15], [-0.62, -0.7], [-0.2, -0.75], [0.0, -0.3], [-0.2, 0.15], [-0.22, 0.6], [-0.45, 0.72], [-0.58, 0.5]], 1.4); d.line([[-0.5, -0.1], [-0.45, -0.45], [-0.22, -0.4]]); for (const r of [0.3, 0.5, 0.7]) d.arc(0.12, 0, r, -0.6, 0.6, 1.1); },
  clock: (d) => { d.line([[-0.8, 0.85], [-0.66, -0.85], [-0.5, -0.85], [-0.36, 0.85], [-0.8, 0.85]], 1.4); d.line([[-0.58, 0.5], [-0.42, -0.65]], 1.3); d.dot(-0.46, -0.35, 0.12, true); for (let i = 0; i < 16; i++) { const x = -0.18 + i * 0.075, h = i % 4 === 0 ? 0.75 : i % 2 === 0 ? 0.45 : 0.25; d.line([[x, 0.6], [x, 0.6 - h * 1.5]], i % 4 === 0 ? 1.8 : 1); } },
  split: (d) => { d.line([[-0.95, 0], [-0.3, 0], [0.3, -0.6], [0.95, -0.6]], 1.3); d.line([[-0.3, 0], [0.3, 0.6], [0.95, 0.6]], 1.3); d.dot(-0.7, 0, 0.13, true); d.dot(0.5, -0.6, 0.13, true); d.dot(0.8, 0.6, 0.13, true); },
  turns: (d) => { d.ring(0, 0, 0.42, 0.85, 1.2); 'ABCD'.split('').forEach((c, i) => { const g = i * Math.PI / 2 - Math.PI / 4; d.word(c, Math.cos(g) * 0.25, Math.sin(g) * 0.48, 0.42); }); d.line([[0.42, -0.3], [0.44, 0.02], [0.3, -0.1]], 1.2); },
  kick: (d) => { d.ring(-0.1, 0, 0.44, 0.86, 1.5); d.ring(-0.1, 0, 0.34, 0.68, 0.7); d.dot(-0.1, 0.05, 0.2, true); d.line([[0.85, 0.8], [0.12, 0.15]], 1.6); for (const x of [-0.42, 0.22]) d.line([[x, 0.72], [x + Math.sign(x) * 0.12, 0.98]], 1.4); },
  snap: (d) => { d.ring(0, -0.3, 0.6, 0.35, 1.4); d.line([[-0.6, -0.3], [-0.6, 0.45]], 1.4); d.line([[0.6, -0.3], [0.6, 0.45]], 1.4); d.line(wave((t) => 0.45 + Math.sin(t * 3.14) * 0.36, 20, -0.6, 0.6), 1.4); d.line(wave((t) => 0.3 + Math.sin(t * 3.14) * 0.34 + ((t * 14) % 1 < 0.5 ? 0.06 : -0.06), 60, -0.55, 0.55), 0.7); d.line([[0.95, -0.95], [0.1, -0.35]], 1.5); },
  hats: (d) => { d.line([[-0.62, -0.2], [-0.12, -0.42], [0, -0.55], [0.12, -0.42], [0.62, -0.2]], 1.5); d.line([[-0.62, 0.08], [-0.12, 0.26], [0, 0.34], [0.12, 0.26], [0.62, 0.08]], 1.5); d.line([[0, -0.95], [0, -0.55]], 1.1); d.line([[0, 0.34], [0, 0.95]], 1.1); for (const s of [-1, 1]) for (const y of [-0.3, 0, 0.25]) d.line([[s * 0.72, y * 0.6 - 0.04], [s * 0.92, y - 0.04]], 0.9); },
  tock: (d) => { for (let i = 0; i < 5; i++) { const x = -0.7 + i * 0.3, h = 0.82 - i * 0.12; d.box(x, 0.1, 0.11, h * 1.5); } d.line([[0.95, -0.9], [0.62, -0.3]], 1.4); d.dot(0.6, -0.26, 0.15, true); },
  cloud: (d) => { const r = rng(5); d.line([[-0.5, 0.45], [-0.78, 0.3], [-0.74, -0.15], [-0.5, -0.25], [-0.38, -0.7], [-0.05, -0.8], [0.18, -0.5], [0.42, -0.5], [0.52, -0.1], [0.72, 0.08], [0.6, 0.45], [-0.5, 0.45]], 1.3, true); for (let i = 0; i < 46; i++) { const x = r.range(-0.95, 0.95), y = r.range(-0.6, 0.95); d.dot(x, y, r.range(0.02, 0.07), true); } },
  echo: (d) => { [1, 0.72, 0.5, 0.33, 0.2].forEach((h, i) => { const x = -0.8 + i * 0.4; d.fade(1 - i * 0.16, () => { d.line([[x, 0.75], [x, 0.75 - h * 1.5]], 2.6); d.dot(x, 0.75 - h * 1.5, 0.13, true); }); }); },
  room: (d) => { d.line([[-0.95, -0.9], [-0.4, -0.4], [0.4, -0.4], [0.95, -0.9]], 1); d.line([[-0.95, 0.9], [-0.4, 0.4], [0.4, 0.4], [0.95, 0.9]], 1); d.line([[-0.4, -0.4], [-0.4, 0.4]], 1); d.line([[0.4, -0.4], [0.4, 0.4]], 1); d.dot(0, 0.05, 0.14, true); for (const r of [0.4, 0.75]) { d.arc(0, 0.05, r, -0.7, 0.7); d.arc(0, 0.05, r, 2.44, 3.84); } },
  mixer: (d) => { for (let i = 0; i < 6; i++) { const x = -0.81 + i * 0.324; d.line([[x, 0.9], [0, -0.35]], 1); } d.line([[0, -0.35], [0, -0.9]], 2.6); },
  small: (d) => { for (let i = 0; i < 4; i++) d.line([[-0.75 + i * 0.5, -0.9], [i < 2 ? -0.25 : 0.25, 0.85]], 1.3); },
  gear: (d) => { for (let i = 0; i < 6; i++) { const x = -0.7 + (i % 3) * 0.7, y = i < 3 ? -0.5 : 0.5; d.box(x, y, 0.28, 0.72); if (i % 3 === 0) { d.dot(x - 0.07, y - 0.12, 0.1, true); d.dot(x + 0.07, y - 0.12, 0.1, true); d.dot(x, y + 0.16, 0.1, true); } else if (i % 3 === 1) for (let k = 0; k < 5; k++) d.line([[x - 0.1 + k * 0.05, y - 0.08], [x - 0.1 + k * 0.05, y + 0.27]], 0.8); else d.line(wave((t) => y - Math.sin(t * 12.5) * 0.18, 30, x - 0.11, x + 0.11), 0.9); d.word(String(i + 1), x + 0.105, y - 0.24, 0.17); } },
  sends: (d) => { d.box(-0.45, 0, 0.7, 1.0); d.dot(-0.45, 0.25, 0.17, true); d.ring(-0.6, -0.25, 0.07, 0.14); d.ring(-0.3, -0.25, 0.07, 0.14); d.ring(0.5, 0, 0.36, 0.72, 1.4); d.line(Array.from({ length: 60 }, (_, i) => [0.5 + Math.sin(i / 59 * 12.566) * 0.23, Math.sin(i / 59 * 18.85 + 1) * 0.42]), 0.9); },
  keys: (d) => { d.word('DRAG CABLES FROM HERE', 0, -0.72, 0.155); d.word('NOTE goes to NOTE', 0, -0.22, 0.17); d.word('BEAT goes to HIT or BEAT', 0, 0.22, 0.17); },
  rhythm: (d) => { ['KICK', 'SNARE', 'SHUT HATS', 'OPEN HATS'].forEach((t, i) => { d.word(t, 0.18, -0.93 + i * 0.62, 0.115, 'right'); }); },
};
function drawer(x, cx, cy, w, h, ink) { // w, h in pixels
  const S = Math.min(h, w * 0.6), X = (v) => cx + v * w / 2, Y = (v) => cy + v * h / 2, t = Math.max(2, S * 0.030);
  const path = (p, close) => { x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](X(a), Y(b))); if (close) x.closePath(); };
  const d = {
    line(p, k = 1) { x.strokeStyle = ink; x.lineWidth = t * k; x.lineJoin = x.lineCap = 'round'; path(p); x.stroke(); }, dash(p) { x.save(); x.globalAlpha *= 0.55; x.setLineDash([t * 2, t * 2.4]); this.line(p, 0.7); x.restore(); },
    shade(p) { x.save(); x.globalAlpha *= 0.22; x.fillStyle = ink; path(p, true); x.fill(); x.restore(); }, dot(a, b, r) { x.fillStyle = ink; x.beginPath(); x.arc(X(a), Y(b), r * S * 0.5, 0, 7); x.fill(); },
    ring(a, b, rx, ry, k = 1) { x.strokeStyle = ink; x.lineWidth = t * k; x.beginPath(); x.ellipse(X(a), Y(b), Math.min(rx * w / 2, ry * h / 2 * 1.0), ry * h / 2, 0, 0, 7); x.stroke(); }, arc(a, b, r, g0, g1, k = 1) { x.strokeStyle = ink; x.lineWidth = t * k; x.lineCap = 'round'; x.beginPath(); x.arc(X(a), Y(b), r * S * 0.62, g0, g1); x.stroke(); },
    box(a, b, bw, bh) { x.strokeStyle = ink; x.lineWidth = t * 1.2; x.beginPath(); x.roundRect(X(a) - bw * w / 4, Y(b) - bh * h / 4, bw * w / 2, bh * h / 2, S * 0.06); x.stroke(); }, word(s, a, b, k, align = 'center') { x.fillStyle = ink; x.textAlign = align; x.textBaseline = 'middle'; x.font = `700 ${k * S * 0.9}px ${FONT}`; x.fillText(s, X(a), Y(b)); }, fade(v, f) { x.save(); x.globalAlpha *= v; f(); x.restore(); },
  }; return d;
}

const mix = (hex, to, k) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), a = p(hex), b = p(to); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
/** One board, cut in `parts` pieces side by side: [{ tex, x, w }] */
export function printBoard(name, parts, K) {
  const B = BOARDS[name], out = [], w = B.w / parts;
  for (let part = 0; part < parts; part++) {
    const x0 = -B.w / 2 + part * w, c = canvas(Math.round(w * K), Math.round(B.d * K), (x) => {
      const X = (v) => (v - x0) * K, Z = (v) => (v + B.d / 2) * K, near = (a, r) => a + r > x0 && a - r < x0 + w; x.fillStyle = '#1b1513'; x.fillRect(0, 0, w * K, B.d * K);
      const field = (a, b, fw, fd, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(X(a - fw / 2), Z(b - fd / 2), fw * K, fd * K, r * K); x.fill(); };
      for (const p of PLATES) {
        if (p.board !== name || !near(p.x, p.w / 2)) continue; const col = ENAMEL[p.m.type], g = x.createLinearGradient(0, Z(p.z - p.d / 2), 0, Z(p.z + p.d / 2)); g.addColorStop(0, mix(col, '#ffdca0', 0.13)); g.addColorStop(0.25, col); g.addColorStop(1, mix(col, '#100806', 0.20)); field(p.x, p.z, p.w, p.d, 0.012, g);
        x.strokeStyle = 'rgba(255,238,205,.30)'; x.lineWidth = 0.0014 * K; x.beginPath(); x.roundRect(X(p.x - p.w / 2 + 0.004), Z(p.z - p.d / 2 + 0.004), (p.w - 0.008) * K, (p.d - 0.008) * K, 0.009 * K); x.stroke();
        if (p.outs) field(p.outs.x ?? p.x, p.outs.z + p.outs.d / 2, p.outs.w ?? p.w - 0.018, p.outs.d, 0.008, '#efe1c2'); // what comes out stands on cream
        for (const a of [-1, 1]) for (const b of [-1, 1]) { const sx = X(p.x + a * (p.w / 2 - 0.0105)), sz = Z(p.z + b * (p.d / 2 - 0.0105)); if (p.outs && b > 0 && !p.desk) continue; x.fillStyle = '#d8c8a4'; x.beginPath(); x.arc(sx, sz, 0.0042 * K, 0, 7); x.fill(); x.strokeStyle = '#5b4a38'; x.lineWidth = 0.0011 * K; x.beginPath(); x.moveTo(sx - 0.0026 * K, sz - 0.002 * K); x.lineTo(sx + 0.0026 * K, sz + 0.002 * K); x.stroke(); }
      }
      for (const i of ICONS) if (i.m.row === 3 ? name === 'desk' : name === 'rack') if (near(i.x, i.w)) { x.save(); x.globalAlpha = 0.92; D[i.m.type]?.(drawer(x, X(i.x), Z(i.z), i.w * K, i.d * K, CREAM)); x.restore(); }
      if (name === 'rack') for (const m of METERS) if (near(m.x, m.w)) { // the pale scale behind every needle
        field(m.x, m.z, m.w, m.d, 0.008, '#17110f'); field(m.x, m.z - 0.002, m.w - 0.012, m.d - 0.016, 0.005, '#f6e3b4'); const cx = X(m.x), cz = Z(m.z + m.d * 0.40), R = m.d * 0.66 * K; x.lineCap = 'butt'; for (const [a, b, col] of [[-0.85, 0.42, '#3a2c22'], [0.42, 0.85, '#c8321f']]) { x.strokeStyle = col; x.lineWidth = m.d * 0.022 * K; x.beginPath(); x.arc(cx, cz, R, a - Math.PI / 2, b - Math.PI / 2); x.stroke(); }
        for (let k = 0; k <= 10; k++) { const g = -0.85 + k * 0.17 - Math.PI / 2; x.strokeStyle = k > 7 ? '#c8321f' : '#3a2c22'; x.lineWidth = 0.0016 * K; x.beginPath(); x.moveTo(cx + Math.cos(g) * R, cz + Math.sin(g) * R); x.lineTo(cx + Math.cos(g) * R * 1.10, cz + Math.sin(g) * R * 1.10); x.stroke(); } x.fillStyle = '#3a2c22'; x.textAlign = 'center'; x.font = `700 ${m.d * 0.13 * K}px ${FONT}`; x.fillText(m.src === 0 ? 'LEFT' : m.src === 1 ? 'RIGHT' : 'LOUD', cx, cz - R * 0.42);
      }
      for (const c of CONTROLS) if (c.board === name && near(c.x, 0.05)) {
        if (c.kind === 'knob') { x.strokeStyle = 'rgba(247,234,205,.85)'; x.lineCap = 'round'; const n = c.k.steps ? Math.min(16, c.k.steps.length - 1) : 10; for (let k = 0; k <= n; k++) { const g = (k / n * 270 - 225) * Math.PI / 180, big = c.k.steps || k % 5 === 0; x.lineWidth = (big ? 0.0019 : 0.0011) * K; const r = c.r + 0.0022, r1 = r + (big ? 0.0042 : 0.0028); x.beginPath(); x.moveTo(X(c.x) + Math.cos(g) * r * K, Z(c.z) + Math.sin(g) * r * K); x.lineTo(X(c.x) + Math.cos(g) * r1 * K, Z(c.z) + Math.sin(g) * r1 * K); x.stroke(); } }
        if (c.kind === 'in') { x.fillStyle = 'rgba(0,0,0,.32)'; x.beginPath(); x.arc(X(c.x), Z(c.z), 0.0225 * K, 0, 7); x.fill(); }
        if (c.kind === 'bar') { field(c.x, c.z, c.w - 0.002, c.d, 0.005, c.i % 4 === 0 ? '#2b2716' : '#1e1b11'); x.fillStyle = 'rgba(240,226,190,.20)'; x.fillRect(X(c.x - 0.018), Z(c.z) - 1, 0.036 * K, 2); }
        if (c.kind === 'cell') field(c.x, c.z, c.w + 0.002, c.d + 0.002, 0.006, '#16130e');
      }
      for (const t of TEXTS) {
        if (t.board !== name || !near(t.x, (t.max || 0.3) / 2)) continue; let h = t.h; const w9 = t.title ? 800 : 700; const font = () => { x.font = `${w9} ${h / 0.7 * K}px ${FONT}`; x.letterSpacing = (t.title ? h * 0.10 : h * 0.03) * K + 'px'; }; font(); const wide = x.measureText(t.t).width / K; if (wide > t.max) { h *= t.max / wide; font(); }
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = t.dark ? INK : t.soft ? 'rgba(247,234,205,.86)' : CREAM; x.fillText(t.t, X(t.x), Z(t.z) + h * 0.06 * K);
      }
      if (name === 'strip') for (let s = 0; s < 4; s++) if (near(stationX(s), STATION / 2)) { field(stationX(s), 0, STATION - 0.016, B.d - 0.010, 0.010, '#3a2a22'); }
      const r = rng(part + 3); for (let i = 0; i < w * B.d * 9000; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,240,215,.030)' : 'rgba(0,0,0,.055)'; x.fillRect(r() * w * K, r() * B.d * K, 3, 3); }
    });
    out.push({ tex: toTex(c, { repeat: false }), x: x0 + w / 2, w });
  }
  return out;
}
export { STRIP, CREAM, INK };
