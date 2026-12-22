// What the tiles do by themselves. paint(out, ...) fills r, g, b for all 48 tiles from the beat alone, so every friend
// sees the same picture. Nothing flashes hard: a tile never goes fully on and off more than twice a second.
import * as T from '../lib/three.module.min.js';
import { TAU, clamp, frac, smooth } from '../core/util.js';
import { ACROSS as A, DEEP as D, TILES } from './place.js';

export const SHOWS = Object.freeze(['ONLY STEPS', 'CHECKERS', 'RINGS', 'NORTHERN LIGHTS', 'RAIN', 'SNAKE', 'PICTURES', 'CHANGING']);
export const COLOURS = Object.freeze(['LIKE THE MOOD', 'LAMP LIGHT', 'DEEP SEA', 'SHERBET', 'FOREST', 'CARNIVAL']);
const pal = (...l) => l.map((h) => { const c = new T.Color(h); const top = Math.max(c.r, c.g, c.b); return [c.r, c.g, c.b].map((v) => top * Math.pow(v / top, 1.35)); });
// one palette for each mood of sound/gear/roomGear.js, then the others by name
const MOOD = [pal('#ffb02e', '#ff5d8f', '#36d6c3', '#8f7bff'), pal('#ff7a3d', '#b04dff', '#ffd34d', '#2fb6ff'), pal('#3f7bff', '#7c5cff', '#2fd0d8', '#c46bff'), pal('#5a4bff', '#ff4fa0', '#24b7ff', '#ffb35c'), pal('#ff9ad5', '#8fb4ff', '#9dffd8', '#ffe08a'), pal('#7a2bff', '#18c98f', '#e0409a', '#3548ff'), pal('#ffa23a', '#e8536b', '#26bfa6', '#ffd98a')];
const OTHER = [null, pal('#ffb347', '#ff8a3c', '#ffd58a', '#e8663a'), pal('#0fb6c9', '#2b62ff', '#27e0a8', '#7a6bff'), pal('#ff8fb8', '#ffc56b', '#8fe3c0', '#b9a2ff'), pal('#58c95a', '#c6d94e', '#1fa982', '#ffbe5c'), pal('#ff3f6e', '#ffc21f', '#1fc8ff', '#7ae04a')];
export const paletteOf = (colours, mood) => OTHER[colours] || MOOD[mood] || MOOD[0];

const soft = (v) => v * v * (3 - 2 * v), hash = (a, b = 0) => frac(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
// little pictures, 8 wide and 6 high, top row first; the numbers are colours of the palette
const PICTURES = [
  ['.00..00.', '00000000', '00000000', '.000000.', '..0000..', '...00...'], ['...22222', '...2...2', '...2...2', '...2...2', '.222.222', '.222.222'], ['.111111.', '11.11.11', '11111111', '1.1111.1', '11....11', '.111111.'],
  ['...3....', '..333...', '33333333', '..3333..', '.33..33.', '33....33'], ['.2....2.', '..2222..', '.2.22.2.', '22222222', '2.2222.2', '..2..2..'], ['...00...', '..0000..', '.001100.', '..0110..', '...22...', '...22...'],
].map((rows) => rows.slice().reverse().join(''));
const snakeAt = (n) => { // a way over all tiles that never jumps: to and fro, and back again
  const m = 2 * TILES - 2, i = ((n % m) + m) % m, k = i < TILES ? i : m - i, y = Math.floor(k / A), x = k % A; return y * A + (y % 2 ? A - 1 - x : x);
};
/** out: Float32Array of 48 x 3; beat: beats (4 to a bar), going on slowly by itself when nothing plays; playing: 0..1; energy 0..1 */
export function paint(out, show, beat, playing, energy, P) {
  if (show === 7) show = 1 + Math.floor(beat / 16) % 6; const bar = beat / 4, kick = Math.pow(1 - frac(beat), 2) * playing, live = 0.42 + 0.58 * playing;
  for (let t = 0; t < TILES; t++) {
    const x = t % A, y = Math.floor(t / A), cx = x - 3.5, cy = y - 2.5; let k = 0, a = 0, b = 1, m = 0;
    if (show === 0) { k = 0.045 + 0.03 * Math.sin(beat * 0.8 + x * 0.7 + y * 1.1); a = (x + y) % 4; }
    else if (show === 1) { const n = Math.floor(beat / 2) , go = soft(clamp(frac(beat / 2) * 5, 0, 1)), on = (x + y) % 2, v = (n % 2 === on ? go : 1 - go); k = 0.05 + 0.62 * v * (0.75 + 0.25 * kick); a = (Math.floor(n / 2) + on * 2) % 4; b = (a + 1) % 4; m = 0.5 + 0.5 * Math.sin((x - y) * 0.8 + bar * TAU / 4); }
    else if (show === 2) { const r = Math.hypot(cx, cy * 0.92), w = frac(r / 4.6 - beat / 4); k = 0.04 + 0.85 * Math.pow(w, 3.2); const n = Math.floor(beat / 4 - r / 4.6); a = ((n % 4) + 4) % 4; b = (a + 1) % 4; m = r / 4.6; }
    else if (show === 3) { const u = Math.sin(x * 0.55 + beat * 0.31 + 1.3 * Math.sin(y * 0.6 - beat * 0.17)), v = Math.sin(y * 0.9 - beat * 0.23 + Math.sin(x * 0.45 + beat * 0.11) * 1.7); k = 0.06 + 0.55 * Math.pow(0.5 + 0.25 * (u + v), 1.8) * (0.85 + 0.35 * kick); a = 1; b = 2; m = 0.5 + 0.5 * v; if (u > 0.55) { a = 3; m *= 0.8; } }
    else if (show === 4) { const n = Math.floor(beat * 2 + hash(x, 3) * 7), down = frac(beat * 2 + hash(x, 3) * 7); void down; const len = 9, p = ((beat * 2.2 + hash(x, 1) * len) % len), d = p - (5 - y); k = 0.03 + (d >= 0 && d < 3.2 ? 0.75 * Math.pow(1 - d / 3.2, 1.6) : 0); a = Math.floor(hash(x, Math.floor((beat * 2.2 + hash(x, 1) * len) / len)) * 4); b = 1; m = 0; void n; }
    else if (show === 5) { const head = beat * 2; k = 0.03; for (let i = 0; i < 11; i++) { const n = Math.floor(head) - i; if (snakeAt(n) === t) { const v = i === 0 ? smooth(0, 0.35, frac(head)) : 1 - (i - 1 + frac(head)) / 10; if (v * 0.95 > k) { k = 0.95 * v; a = Math.floor(n / 24) & 3; b = (a + 1) % 4; m = i / 10; } } } }
    else { const n = Math.floor(beat / 4), f = frac(beat / 4), v = smooth(0, 0.12, f) * (1 - smooth(0.86, 1, f)), c = PICTURES[((n % PICTURES.length) + PICTURES.length) % PICTURES.length][t]; if (c !== '.') { a = +c; k = 0.1 + 0.75 * v * (0.8 + 0.3 * kick); b = (a + 1) % 4; m = y / 9; } else { a = 3; k = 0.05 + 0.03 * Math.sin(x + y + beat); } }
    k *= live * (0.85 + 0.35 * energy); const p = P[a], q = P[b]; for (let c = 0; c < 3; c++) out[t * 3 + c] = k * (p[c] + (q[c] - p[c]) * m);
  }
}
