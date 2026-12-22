// Draws the level meter on any canvas: the panel on the page and the big screen in the room use the same picture.
// dB first and big (peaks.js), the loudness of the whole song in LUFS small below it.
import { NEAR, OVER, SILENT } from './peaks.js';

export const TARGETS = [
  { id: 'stream', name: 'Streaming', lufs: -14 }, { id: 'club', name: 'Loud club', lufs: -9 },
  { id: 'talk', name: 'Podcast', lufs: -16 }, { id: 'tv', name: 'TV', lufs: -23 },
];
export const PEAK_LIMIT = -1;
const C = { bg: '#1b100e', well: '#2b1a16', line: '#4a2f27', ink: '#fdeedd', soft: '#cda68e', good: '#3fd0bd', near: '#ffc15a', over: '#ff7359' };
const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

/** Remembers the last minute for the graph. */
export class History {
  constructor(size = 600) { this.a = new Float32Array(size).fill(-99); this.n = 0; }
  add(v) { this.a[this.n++ % this.a.length] = isFinite(v) ? v : -99; }
  clear() { this.a.fill(-99); this.n = 0; }
  /** i = 0 is the oldest */
  at(i) { return this.a[(this.n + i) % this.a.length]; }
}

export const say = (v, digits = 1) => isFinite(v) ? (v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(digits) : '\u2013';


/** A level in dB; over the ceiling it says plus. */
export const level = (v) => (v > 0.05 ? '+' : '') + say(v);

/** One plain sentence on the level right now, dB first. */
export function advice({ peaks, now }) {
  if (peaks.over) return { text: peaks.held ? 'Too loud: SAFETY squashes it' : 'Too loud: it went over 0 dB', tone: 'over' };
  if (!isFinite(peaks.live)) return { text: isFinite(now.integrated) ? 'Quiet now' : 'Play something to measure it', tone: 'soft' };
  if (peaks.live > OVER + 0.05) return { text: 'Right under the ceiling', tone: 'near' };
  return peaks.live > -20 ? { text: 'Good level', tone: 'good' } : { text: 'Soft: there is room to go louder', tone: 'good' };
}
/** How the whole song stands against the target, in LUFS. */
export function verdict(now, target) {
  if (!isFinite(now.integrated)) return { text: 'nothing measured yet', tone: 'soft' };
  const d = now.integrated - target.lufs, by = Math.abs(d).toFixed(1);
  if (Math.abs(d) <= 1) return { text: 'just right for ' + target.name.toLowerCase().replace('tv', 'TV'), tone: 'good' };
  return d > 0 ? { text: by + ' over the target: gets turned down', tone: d > 3 ? 'over' : 'near' } : { text: by + ' under the target', tone: 'near' };
}
export const zone = (v) => (v > OVER + 0.05 ? 'over' : v > NEAR + 0.05 ? 'near' : isFinite(v) ? 'good' : 'soft');

const TOP = 0, BOTTOM = -42;
const part = (v) => Math.max(0, Math.min(1, (v - BOTTOM) / (TOP - BOTTOM)));
const colour = (v, target) => v > target + 3 ? C.over : v > target + 1 ? C.near : C.good;
const calm = (v) => (v > SILENT ? v : -Infinity);

/** One level bar, green, yellow and red where they belong, with its highest light. upright = grows upwards, else to the right. */
export function levelBar(g, x, y, w, h, value, top, { upright = false, r = 8, well = C.well } = {}) {
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); g.fillStyle = well; g.fillRect(x, y, w, h);
  const long = upright ? h : w, lay = (from, to, col) => { g.fillStyle = col; if (upright) g.fillRect(x, y + h - to * h, w, (to - from) * h); else g.fillRect(x + from * w, y, (to - from) * w, h); };
  let at = 0; for (const [end, col] of [[NEAR, C.good], [OVER, C.near], [TOP, C.over]]) { const to = Math.min(part(end), part(value)); if (to > at) lay(at, to, col); at = Math.max(at, part(end)); }
  if (isFinite(top)) { const t = part(top), thick = Math.max(3, long * 0.008) / long; lay(Math.max(0, t - thick), Math.max(thick, t), C.ink); }
  g.restore();
}
/** The light that stays on until somebody clicks it. */
export function lamp(g, x, y, w, h, on, font = FONT) {
  g.fillStyle = on ? '#ff4a2e' : '#33201b'; g.beginPath(); g.roundRect(x, y, w, h, h * 0.28); g.fill();
  g.font = `700 ${h * 0.56}px ${font}`; g.fillStyle = on ? '#fff6ea' : '#7d5a4c'; g.textAlign = 'center'; g.fillText('TOO LOUD', x + w / 2, y + h * 0.70);
}

/** Where the red light is in the picture of drawMeter, in the canvas's own units: x, y, w, h. */
export const LAMP = [752, 22, 176, 40];
export const lampAt = (W, H) => { const u = Math.min(W / 960, H / 540); return [W - (960 - LAMP[0]) * u, LAMP[1] * u, LAMP[2] * u, LAMP[3] * u]; };

/**
 * @param {CanvasRenderingContext2D} g
 * @param {number} W @param {number} H size in the canvas's own units
 * @param {{ now, peaks, history, target }} meter
 */
export function drawMeter(g, W, H, { now, peaks, history, target }) {
  const u = Math.min(W / 960, H / 540), wide = W / u, high = H / u;
  g.save(); g.scale(u, u); g.fillStyle = C.bg; g.fillRect(0, 0, wide, high); g.textBaseline = 'alphabetic';
  const text = (t, x, y, size, col = C.ink, align = 'left', weight = 600) => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = col; g.textAlign = align; g.fillText(t, x, y); };
  const box = (x, y, w, h, r, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const M = 32, right = wide - M, bx = 420, bw = right - bx;

  // the number that counts: how high the sound is now, in dB. It ends at the same place always, so nothing jumps
  text('Level now', M, 52, 24, C.soft); const a = advice({ peaks, now });
  text(level(peaks.live), 286, 156, 108, C[zone(peaks.live) === 'soft' ? 'ink' : zone(peaks.live)], 'right'); text('dB', 298, 156, 36, C.soft);
  text(a.text, M, 204, 25, C[a.tone === 'over' ? 'over' : a.tone === 'soft' ? 'soft' : 'ink'], 'left', 600);
  lamp(g, right - LAMP[2], LAMP[1], LAMP[2], LAMP[3], peaks.over > 0);
  const top0 = peaks.over ? (peaks.held ? `SAFETY takes off ${say(peaks.over, 0)} dB` : `${level(peaks.over)} dB: over the ceiling`) : peaks.caught >= 1 ? `SAFETY catches peaks: ${say(peaks.caught, 0)} dB` : '0 dB is the ceiling';
  text(top0, bx, 50, 20, peaks.over ? C.over : peaks.caught >= 1 ? C.near : C.soft, 'left', 500);
  for (const [k, n, v, t] of [[0, 'L', peaks.left, peaks.topLeft], [1, 'R', peaks.right, peaks.topRight]]) { const y = 76 + k * 50; text(n, bx - 12, y + 30, 24, C.ink, 'right'); levelBar(g, bx, y, bw, 42, v, t); }
  for (const s of [0, -3, -6, -12, -18, -24, -30, -36]) { const x = bx + bw * part(s); box(x - 1, 170, 2, 6, 0, C.line); text(say(s, 0), s ? x : right, 194, 17, C.soft, s ? 'center' : 'right', 500); }
  const w = isFinite(peaks.live) ? (!isFinite(peaks.topRight) ? 'only left' : !isFinite(peaks.topLeft) ? 'only right' : now.match < -0.05 ? 'left and right cancel each other!' : now.match > 0.97 ? 'mono: both sides alike' : 'stereo') : '';
  text(w, right, 218, 17, now.match < -0.05 ? C.over : C.soft, 'right', 500);

  // small: the loudness of the whole song
  box(M, 230, right - M, 2, 0, C.line); const v = verdict(now, target);
  text('Whole song', M, 262, 20, C.soft); text(say(now.integrated) + ' LUFS', M, 302, 36, C[v.tone === 'soft' ? 'ink' : v.tone]); text(v.text, M, 330, 19, C.ink, 'left', 500);
  const top = calm(now.peak), facts = [['Highest peak', level(top) + ' dB', top > 0 ? C.over : top > PEAK_LIMIT ? C.near : C.ink], ['Loud to quiet', now.seconds >= 6 ? now.range.toFixed(1) + ' LU' : '\u2013', C.ink], ['Time', Math.floor(now.seconds / 60) + ':' + String(Math.floor(now.seconds % 60)).padStart(2, '0'), C.ink]];
  facts.forEach(([p, q, c], i) => { const x = M + i * 128; text(p, x, 360, 16, C.soft, 'left', 500); text(q, x, 384, 21, c); });
  const lx = bx + 92, lw = right - 66 - lx;
  for (const [k, n, val, mark] of [[0, 'Now', now.momentary, now.topMomentary], [1, '3 seconds', now.short, now.topShort]]) {
    const y = 252 + k * 38, q = calm(val); text(n, lx - 12, y + 20, 19, C.soft, 'right', 500); box(lx, y, lw, 27, 6, C.well);
    g.save(); g.beginPath(); g.roundRect(lx, y, lw, 27, 6); g.clip(); g.fillStyle = colour(q, target.lufs); g.fillRect(lx, y, part(q) * lw, 27); if (calm(mark) > SILENT) { g.fillStyle = C.ink; g.fillRect(lx + part(mark) * lw - 2, y, 3, 27); } g.restore();
    text(say(q), right, y + 20, 21, C.ink, 'right');
  }
  const tx = lx + part(target.lufs) * lw; g.strokeStyle = C.ink; g.lineWidth = 2; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(tx, 246); g.lineTo(tx, 326); g.stroke(); g.setLineDash([]);
  text('Target: ' + target.name + ' ' + say(target.lufs, 0) + ' LUFS', Math.min(tx + 110, right), 350, 18, C.good, 'right', 600);

  // the last minute
  const gx = M, gy = 402, gw = wide - 2 * M, gh = high - gy - 34, lo = -36, hi = 0, Y = (q) => gy + gh * (1 - Math.max(0, Math.min(1, (q - lo) / (hi - lo))));
  box(gx, gy, gw, gh, 10, C.well); g.save(); g.beginPath(); g.roundRect(gx, gy, gw, gh, 10); g.clip();
  g.fillStyle = '#3fd0bd33'; g.fillRect(gx, Y(target.lufs + 1), gw, Y(target.lufs - 1) - Y(target.lufs + 1));
  const N = history.a.length; g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = C.ink; g.beginPath(); let pen = false;
  for (let i = 0; i < N; i++) { const q = history.at(i); if (q < SILENT) { pen = false; continue; } const x = gx + gw * i / (N - 1); if (pen) g.lineTo(x, Y(q)); else g.moveTo(x, Y(q)); pen = true; }
  g.stroke(); g.restore();
  text('Loudness in the last minute', gx, high - 12, 17, C.soft, 'left', 500); text('All sound together, before your own volume', gx + gw, high - 12, 17, C.soft, 'right', 500);
  g.restore();
}
