// What is on the dice: 78 little pictures, drawn in code. NOTES show which way the tune goes, RHYTHM is the bar as a circle
// with a dot for every note (it begins at the top), SOUND is a small drawing of what it is played on.
import { canvas, toTex } from '../core/textures.js';
import { TAU } from '../core/util.js';
import { once } from '../gear/parts.js';

const line = (x, p, close) => { x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); if (close) x.closePath(); x.stroke(); }, dot = (x, a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); }, box = (x, a, b, w, h, r = 4) => { x.beginPath(); x.roundRect(a, b, w, h, r); }, arc = (x, a, b, r, f = 0, t = TAU) => { x.beginPath(); x.arc(a, b, r, f, t); x.stroke(); };
const curve = (x, ...p) => { x.beginPath(); x.moveTo(...p[0]); for (const q of p.slice(1)) q.length === 2 ? x.lineTo(...q) : q.length === 4 ? x.quadraticCurveTo(...q) : x.bezierCurveTo(...q); x.stroke(); };
// all in a square from -50 to 50
const way = (h, big = 7) => (x) => { const n = h.length, p = h.map((v, i) => [-36 + 72 * i / (n - 1), 26 - 52 * v]); x.lineWidth = 5; x.globalAlpha = 0.55; line(x, p); x.globalAlpha = 1; for (const q of p) dot(x, ...q, big); };
const ask = (x) => { x.font = '700 92px "Trebuchet MS","Segoe UI",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 0, 6); };
const ring = (big, small = []) => (x) => { x.lineWidth = 4; x.globalAlpha = 0.4; arc(x, 0, 0, 33); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; line(x, [[Math.sin(a) * 27, -Math.cos(a) * 27], [Math.sin(a) * 39, -Math.cos(a) * 39]]); } x.globalAlpha = 1; for (const [l, r] of [[big, 9.5], [small, 5.5]]) for (const s of l) { const a = s / 16 * TAU; dot(x, Math.sin(a) * 33, -Math.cos(a) * 33, r); } };
const stack = (ys, w = 56) => (x) => { for (const y of ys) { box(x, -w / 2, y - 5, w, 10, 5); x.fill(); } };
const NOTES = [
  [way([0, 0.25, 0.5, 0.75, 1]), way([1, 0.75, 0.5, 0.25, 0]), way([0.5, 1, 0.5, 0, 0.5]), way([0, 1, 0, 1, 0]), way([0.5, 0.5, 0.5, 0.5, 0.5]), ask],
  [(x) => { x.lineWidth = 7; line(x, [[-34, 0], [0, -32], [34, 0]]); line(x, [[-24, -4], [-24, 30], [24, 30], [24, -4]]); dot(x, 0, 14, 8); }, way([0, 1, 0, 1], 9), way([0, 0.33, 0.66, 1], 9), way([1, 0.66, 0.33, 0], 9), way([0.2, 0.75, 0.2, 0.75], 9), ask],
  [stack([-14, 0, 14]), stack([-32, 0, 32]), stack([-36, -22, -8]), stack([8, 22, 36]), (x) => { stack([-32, -14, 4], 50)(x); x.lineWidth = 6; curve(x, [-22, 22], [0, 40, 22, 22]); }, ask],
  [(x) => { dot(x, 0, 0, 24); x.lineWidth = 6; arc(x, 0, 0, 37); }, (x) => { x.lineWidth = 7; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; line(x, [[Math.sin(a) * 16, Math.cos(a) * 16], [Math.sin(a) * 38, Math.cos(a) * 38]]); } dot(x, 0, 0, 8); }, (x) => { x.lineWidth = 6; for (let i = 0; i < 7; i++) line(x, [[-36 + i * 12, i % 2 ? -10 : -26], [-36 + i * 12, i % 2 ? 10 : 26]]); }, (x) => { x.lineWidth = 8; line(x, [[-38, 14], [-24, -18], [-10, 16], [6, -26], [20, 16], [38, -12]]); }, (x) => { dot(x, -18, 14, 10); dot(x, 20, -14, 10); }, (x) => { for (let i = 0; i < 13; i++) dot(x, -30 + (i * 29 % 61), -30 + (i * i * 17 % 61), i % 3 ? 5 : 8); }],
];
const RHYTHM = [
  [ring([0, 8]), ring([0, 2, 4, 6, 8, 12]), ring([0, 3, 4, 7, 8, 12]), ring([2, 5, 7, 10]), ring([0, 1, 2, 3, 6, 8, 12]), ring([0, 3, 6], [10, 13])],
  [ring([0]), ring([0, 2, 4, 6, 8, 10, 12, 14]), ring([0, 4, 8, 12]), ring([2, 6, 10, 14]), ring([0, 3, 8, 11]), ring([0, 3, 6, 8, 11, 14])],
  [(x) => { ring([0])(x); x.lineWidth = 9; arc(x, 0, 0, 33, -1.2, 4.3); }, ring([0, 4, 8, 12]), ring([2, 6, 10, 14]), ring([0, 3, 10]), ring([0, 4, 8, 12], [2, 6, 10, 14]), ring([0, 6])],
  [ring([0, 6, 8], [4, 12]), ring([0, 10], [8]), ring([0, 4, 8, 12], [2, 6, 10, 14]), ring([0, 5.3, 8, 13.3], [4, 12]), ring([0, 3, 10], [4, 7, 9, 12, 15]), ring([0, 4, 8, 12], [2, 3, 6, 10, 11, 14, 15])],
];
const keys = (x, n) => { x.lineWidth = 5; box(x, -34, -8, 68, 34, 4); x.stroke(); for (let i = 1; i < n; i++) line(x, [[-34 + 68 * i / n, 8], [-34 + 68 * i / n, 26]]); for (let i = 1; i < n; i++) { x.fillRect(-34 + 68 * i / n - 5, -8, 10, 18); } };
const SOUND = [
  [(x) => { x.beginPath(); x.moveTo(-26, -24); x.quadraticCurveTo(0, -36, 26, -24); x.quadraticCurveTo(26, 12, 0, 36); x.quadraticCurveTo(-26, 12, -26, -24); x.fill(); }, // pick
    (x) => { x.lineWidth = 7; arc(x, -10, 8, 20); line(x, [[-10, -12], [36, -12], [36, 2], [10, 4]]); dot(x, -10, 8, 6); for (const a of [-26, -12, 2]) line(x, [[a, -24], [a - 5, -36]]); },
    (x) => { x.lineWidth = 7; curve(x, [-32, 20], [-20, 12, -20, -8], [-20, -30, 0, -32], [20, -30, 20, -8], [20, 12, 32, 20], [-32, 20]); dot(x, 0, 30, 8); },
    (x) => { x.save(); x.rotate(0.6); x.lineWidth = 6; line(x, [[-5, -40], [5, -40], [7, 22], [16, 38], [-16, 38], [-7, 22]], true); for (let i = 0; i < 4; i++) dot(x, 0, -14 + i * 11, 3.6); x.restore(); },
    (x) => { keys(x, 3); x.lineWidth = 6; line(x, [[-34, -8], [-28, -28], [28, -28], [34, -8]]); line(x, [[-26, 28], [-26, 38]]); line(x, [[26, 28], [26, 38]]); },
    (x) => { x.lineWidth = 6; box(x, -28, -16, 56, 44, 9); x.stroke(); dot(x, -12, 2, 6); dot(x, 12, 2, 6); line(x, [[-12, 17], [12, 17]]); line(x, [[0, -16], [0, -30]]); dot(x, 0, -34, 6); }],
  [(x) => { dot(x, 0, 0, 32); }, (x) => { x.beginPath(); x.moveTo(-38, -20); for (let i = 0; i < 4; i++) { x.lineTo(-28.5 + i * 19, 4); x.lineTo(-19 + i * 19, -20); } x.lineTo(38, 24); for (let i = 0; i < 4; i++) { x.lineTo(28.5 - i * 19, 6); x.lineTo(19 - i * 19, 24); } x.closePath(); x.fill(); },
    (x) => { x.lineWidth = 6; curve(x, [0, -14], [-22, -14, -18, 4], [-34, 36, 0, 38], [34, 36, 18, 4], [22, -14, 0, -14]); line(x, [[0, -42], [0, 24]]); line(x, [[-9, 24], [9, 24]]); },
    (x) => { x.lineWidth = 7; curve(x, [-38, -34], [-22, -14, -22, 8], [-22, 34, 4, 34], [28, 34, 28, 10], [28, -10, 10, -10], [-4, -10, -4, 6], [-4, 16, 8, 16]); line(x, [[-44, -30], [-10, -38]]); line(x, [[22, -8], [32, -24]]); },
    (x) => { x.lineWidth = 7; for (let i = 0; i < 4; i++) curve(x, [-14 - i * 8, -26 + i * 17], [0, -12 + i * 20, 14 + i * 8, -26 + i * 17]); },
    (x) => { x.lineWidth = 8; curve(x, [-34, 0], [-34, -30, 0, -14], [34, -34, 34, 0], [34, 32, 0, 14], [-34, 32, -34, 0]); x.lineWidth = 4; curve(x, [-20, 0], [0, -4, 20, 0]); }],
  [(x) => { keys(x, 4); x.lineWidth = 5; curve(x, [-30, -22], [0, -44, 30, -22]); }, (x) => { x.lineWidth = 5; for (const a of [-21, -7, 7, 21]) line(x, [[a, -34], [a, 34]]); x.lineWidth = 8; line(x, [[-38, 20], [38, -14]]); },
    (x) => { x.lineWidth = 5; for (const [a, b, s] of [[-23, 6, 0.85], [23, 6, 0.85], [0, -12, 1]]) { dot(x, a, b - 6, 11 * s); x.beginPath(); x.ellipse(a, b + 24 * s, 16 * s, 14 * s, 0, Math.PI, TAU); x.fill(); } }, (x) => { x.lineWidth = 8; curve(x, [-26, 36], [-26, -34], [-4, -40, 4, -24], [14, -10, 34, -20], [30, 14, -26, 36]); x.lineWidth = 3.5; for (const [a, t, b] of [[-14, -27, 28], [-3, -21, 22], [8, -10, 14], [19, -12, 6]]) line(x, [[a, t], [a, b]]); },
    (x) => { for (const [a, h] of [[-32, 36], [-19, 52], [-6, 66], [7, 52], [20, 36]]) { box(x, a, 32 - h, 11, h, 5); x.fill(); } x.lineWidth = 5; line(x, [[-38, 38], [38, 38]]); }, (x) => { x.lineWidth = 6; line(x, [[-40, -2], [16, -2]]); x.beginPath(); x.moveTo(14, -6); x.quadraticCurveTo(28, -8, 40, -26); x.lineTo(40, 22); x.quadraticCurveTo(28, 4, 14, 2); x.fill(); box(x, -18, -2, 28, 20, 9); x.stroke(); for (const a of [-12, -3, 6]) line(x, [[a, -4], [a, -18]]); }],
  [(x) => { x.lineWidth = 6; box(x, -30, -22, 60, 44, 5); x.stroke(); for (let i = 0; i < 4; i++) dot(x, -19.5 + i * 13, 9, 4.5); line(x, [[-19, -8], [6, -8]]); dot(x, 18, -8, 5); }, (x) => { x.lineWidth = 6; x.beginPath(); x.ellipse(0, -22, 26, 9, 0, 0, TAU); x.stroke(); curve(x, [-26, -20], [-22, 16, -10, 34], [10, 34], [22, 16, 26, -20]); x.lineWidth = 3.5; line(x, [[-22, 2], [-10, -12], [0, 6], [10, -12], [22, 2]]); },
    (x) => { x.lineWidth = 7; x.beginPath(); x.ellipse(-10, -6, 24, 24, 0, 0, TAU); x.stroke(); line(x, [[8, 11], [36, 36]]); dot(x, -10, -6, 7); }, (x) => { x.lineWidth = 6; box(x, -36, -34, 72, 68, 3); x.stroke(); box(x, -13, -11, 26, 24, 1); x.stroke(); x.lineWidth = 4; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) line(x, [[a * 36, b * 34], [a * 13, b > 0 ? 13 : -11]]); },
    (x) => { x.lineWidth = 6; line(x, [[-34, -34], [-6, -34], [4, -24], [4, 6], [-34, 6]], true); dot(x, 24, 22, 13); line(x, [[-26, 35], [24, 35]]); line(x, [[-26, 9], [24, 9]]); x.beginPath(); x.ellipse(-26, 22, 7, 13, 0, 0, TAU); x.stroke(); }, (x) => { dot(x, 0, 0, 19); x.lineWidth = 6; x.save(); x.rotate(-0.45); x.beginPath(); x.ellipse(0, 0, 40, 11, 0, -0.35, Math.PI + 0.35); x.stroke(); x.restore(); dot(x, 30, -30, 4); dot(x, -32, 26, 4); }],
];
const walk = (s) => (x) => { const p = s.map((v, i) => [-33 + 22 * i, 24 - 9.6 * v]); x.lineWidth = 5; x.globalAlpha = 0.55; line(x, p); x.globalAlpha = 1; p.forEach((q, i) => (s[i] ? dot(x, ...q, 8.5) : (box(x, q[0] - 9, q[1] - 9, 18, 18, 3), x.fill()))); };
const JOURNEY = [[0, 0, 3, 0], [0, 3, 4, 0], [0, 5, 3, 4], [3, 4, 5, 0], [0, 3, 0, 3], [5, 3, 2, 4]].map(walk);
/** One sheet: six faces across, thirteen dice down (cup by cup NOTES, RHYTHM, SOUND, then the big one). */
export const sheet = (c = 128) => once('dice faces' + c, () => toTex(canvas(c * 6, c * 13, (x) => {
  x.fillStyle = x.strokeStyle = '#fff'; x.lineJoin = x.lineCap = 'round';
  for (let i = 0; i < 13; i++) for (let f = 0; f < 6; f++) { const cup = Math.floor(i / 3), draw = i === 12 ? JOURNEY[f] : [NOTES, RHYTHM, SOUND][i % 3][cup][f]; x.save(); x.translate((f + 0.5) * c, (i + 0.5) * c); x.scale(c / 122, c / 122); draw(x); x.restore(); }
}), { repeat: false, srgb: false }));
