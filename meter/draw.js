// Draws the loudness meter on any canvas: the panel on the page and the big screen in the room use the same picture.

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

/** One plain sentence on how the song stands against the target. */
export function verdict(now, target) {
  if (!isFinite(now.integrated)) return { text: 'Play something to measure it', tone: 'soft' };
  if (now.peak > PEAK_LIMIT + 0.05) return { text: now.peak > 0 ? 'Peaks are too high: it will crackle' : 'Peaks are close to the limit', tone: now.peak > 0 ? 'over' : 'near' };
  const d = now.integrated - target.lufs, by = Math.abs(d).toFixed(1);
  if (Math.abs(d) <= 1) return { text: 'Just right for ' + target.name.toLowerCase().replace('tv', 'TV'), tone: 'good' };
  return d > 0 ? { text: by + ' too loud: it will be turned down', tone: d > 3 ? 'over' : 'near' } : { text: by + ' softer than the target', tone: 'near' };
}

const TOP = 0, BOTTOM = -42;
const part = (v) => Math.max(0, Math.min(1, (v - BOTTOM) / (TOP - BOTTOM)));
const colour = (v, target) => v > target + 3 ? C.over : v > target + 1 ? C.near : C.good;

/**
 * @param {CanvasRenderingContext2D} g
 * @param {number} W @param {number} H size in the canvas's own units
 */
export function drawMeter(g, W, H, now, history, target, playing = true) {
  const u = Math.min(W / 960, H / 540), wide = W / u, high = H / u;
  g.save(); g.scale(u, u); g.fillStyle = C.bg; g.fillRect(0, 0, wide, high); g.textBaseline = 'alphabetic';
  const text = (t, x, y, size, col = C.ink, align = 'left', weight = 600) => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = col; g.textAlign = align; g.fillText(t, x, y); };
  const box = (x, y, w, h, r, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const M = 32, split = high - 178, top = 34;

  // the number that counts
  text('Whole song', M, top + 20, 24, C.soft);
  const v = verdict(now, target), big = say(now.integrated);
  text(big, M - 4, top + 124, 112, C[v.tone === 'soft' ? 'ink' : v.tone]);
  g.font = `600 112px ${FONT}`; text('LUFS', M + g.measureText(big).width + 12, top + 124, 28, C.soft);
  text(v.text, M, top + 164, 24, C[v.tone === 'soft' ? 'soft' : 'ink'], 'left', 500);
  const facts = [['Highest peak', say(now.peak) + ' dB', now.peak > 0 ? C.over : now.peak > PEAK_LIMIT ? C.near : C.ink], ['Loud to quiet', now.seconds >= 6 ? now.range.toFixed(1) + ' LU' : '\u2013', C.ink], ['Time', Math.floor(now.seconds / 60) + ':' + String(Math.floor(now.seconds % 60)).padStart(2, '0'), C.ink]];
  facts.forEach(([a, b, c], i) => { const x = M + i * 158; text(a, x, top + 224, 19, C.soft, 'left', 500); text(b, x, top + 256, 28, c); });

  // bars
  const y0 = top + 4, barH = split - 58 - y0, right = wide - M;
  const bar = (x, w, val, label, sub, mark) => {
    box(x, y0, w, barH, 8, C.well); g.save(); g.beginPath(); g.roundRect(x, y0, w, barH, 8); g.clip();
    const h = part(val) * barH; g.fillStyle = colour(val, target.lufs); g.fillRect(x, y0 + barH - h, w, h);
    if (isFinite(mark)) { g.fillStyle = C.ink; g.fillRect(x, y0 + barH - part(mark) * barH - 2, w, 4); }
    g.restore();
    text(label, x + w / 2, y0 + barH + 26, 20, C.ink, 'center'); text(sub, x + w / 2, y0 + barH + 48, 18, C.soft, 'center', 500);
  };
  const bw = 78, gap = 26, x2 = right - 118 - gap - bw, x1 = x2 - gap - bw, scaleX = x1 - 12;
  for (const s of [0, -6, -12, -18, -24, -30, -36]) { const y = y0 + barH * (1 - part(s)); text(say(s, 0), scaleX, y + 6 + (s === 0 ? 8 : 0), 16, C.soft, 'right', 500); }
  bar(x1, bw, now.momentary, 'Now', say(now.momentary), now.topMomentary); bar(x2, bw, now.short, '3 seconds', say(now.short), now.topShort);
  const ty = y0 + barH * (1 - part(target.lufs));
  g.strokeStyle = C.ink; g.lineWidth = 3; g.setLineDash([7, 5]); g.beginPath(); g.moveTo(x1 - 4, ty); g.lineTo(x2 + bw + 4, ty); g.stroke(); g.setLineDash([]);
  // left and right
  const px = right - 118, side = (x, val, n) => { box(x, y0, 50, barH, 8, C.well); g.save(); g.beginPath(); g.roundRect(x, y0, 50, barH, 8); g.clip(); const h = part(val) * barH; g.fillStyle = val > PEAK_LIMIT ? C.over : val > -6 ? C.near : C.good; g.fillRect(x, y0 + barH - h, 50, h); g.restore(); text(n, x + 25, y0 + barH + 26, 20, C.ink, 'center'); };
  side(px + 6, now.left, 'L'); side(px + 68, now.right, 'R');
  const w = isFinite(now.left) || isFinite(now.right) ? (now.match < -0.05 ? 'cancels!' : now.match > 0.97 ? 'mono' : 'stereo') : '\u2013';
  text(w, px + 62, y0 + barH + 48, 18, now.match < -0.05 ? C.over : C.soft, 'center', 500);

  // the last minute
  const gx = M, gy = split + 8, gw = wide - 2 * M, gh = high - gy - 40, lo = -36, hi = 0, Y = (q) => gy + gh * (1 - Math.max(0, Math.min(1, (q - lo) / (hi - lo))));
  box(gx, gy, gw, gh, 10, C.well); g.save(); g.beginPath(); g.roundRect(gx, gy, gw, gh, 10); g.clip();
  g.fillStyle = '#3fd0bd33'; g.fillRect(gx, Y(target.lufs + 1), gw, Y(target.lufs - 1) - Y(target.lufs + 1));
  const N = history.a.length; g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = C.ink; g.beginPath(); let pen = false;
  for (let i = 0; i < N; i++) { const q = history.at(i); if (q < -90) { pen = false; continue; } const x = gx + gw * i / (N - 1); if (pen) g.lineTo(x, Y(q)); else g.moveTo(x, Y(q)); pen = true; }
  g.stroke(); g.restore();
  text('The last minute', gx, high - 14, 18, C.soft, 'left', 500); text('Target: ' + target.name + ' ' + say(target.lufs, 0), gx + gw, high - 14, 18, C.good, 'right', 600);
  if (!playing) { text('Paused', gx + gw / 2, high - 14, 18, C.soft, 'center', 500); }
  g.restore();
}
