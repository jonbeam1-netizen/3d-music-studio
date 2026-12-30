// What a song file does not say itself: how fast it is, where its beats lie, its key, how loud it is, and the waves for the
// screen. Own arithmetic, no page needed: it runs in deck/workshop.js beside the game, and directly in the checks.
import { Ear, lufs } from '../sound/live/parts.js';

export const COLUMNS = 150, SMALL = 1000; // columns of the wave for a second; columns of the whole song
export const LEVEL = -19; // LUFS: every song is brought here, the height of the machines on the tables
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** A plain fast Fourier transform, in place. */
export class Fft {
  constructor(n) { this.n = n; this.c = new Float64Array(n / 2); this.s = new Float64Array(n / 2); for (let i = 0; i < n / 2; i++) { this.c[i] = Math.cos(2 * Math.PI * i / n); this.s[i] = -Math.sin(2 * Math.PI * i / n); } this.o = new Uint32Array(n); const b = Math.log2(n); for (let i = 0; i < n; i++) { let r = 0; for (let k = 0; k < b; k++) r |= (i >> k & 1) << b - 1 - k; this.o[i] = r; } this.re = new Float64Array(n); this.im = new Float64Array(n); }
  run() { const { n, re, im, c, s } = this; for (let h = 1; h < n; h *= 2) { const st = n / h / 2; for (let i = 0; i < n; i += 2 * h) for (let j = 0, k = 0; j < h; j++, k += st) { const a = i + j, b = a + h, x = re[b] * c[k] - im[b] * s[k], y = re[b] * s[k] + im[b] * c[k]; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } } }
  /** Two real pieces at once: x and y -> power(k) of each in a, b. */
  two(x, xAt, y, yAt, win, a, b) { const { n, re, im, o } = this; for (let i = 0; i < n; i++) { const j = o[i]; re[i] = (x[xAt + j] || 0) * win[j]; im[i] = (y[yAt + j] || 0) * win[j]; } this.run(); for (let k = 0; k <= n / 2; k++) { const m = (n - k) % n, r1 = re[k] + re[m], i1 = im[k] - im[m], r2 = im[k] + im[m], i2 = re[m] - re[k]; a[k] = (r1 * r1 + i1 * i1) / 4; b[k] = (r2 * r2 + i2 * i2) / 4; } }
}
const hann = (n) => Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / n));

/** Quarter of the rate, one channel. */
function small(L, R) { const n = L.length >> 2, x = new Float32Array(n); for (let i = 0, k = 0; i < n; i++, k += 4) x[i] = (L[k] + L[k + 1] + L[k + 2] + L[k + 3] + R[k] + R[k + 1] + R[k + 2] + R[k + 3]) / 8; return x; }
/** How much begins in every moment: the whole of it, and the deep part alone. */
function onsets(x, rate) {
  const N = 512, hop = Math.max(1, Math.round(rate / 190)), fft = new Fft(N), win = hann(N), n = Math.floor((x.length - N) / hop), all = new Float32Array(Math.max(0, n)), deep = new Float32Array(Math.max(0, n)), hit = new Float32Array(Math.max(0, n)), a = new Float64Array(N / 2 + 1), b = new Float64Array(N / 2 + 1);
  const edge = [0]; for (let f = 1, e = 1; e < N / 2;) { f *= 1.25; const q = Math.max(edge.at(-1) + 1, Math.round(f)); e = q; edge.push(Math.min(q, N / 2)); } const B = edge.length - 1, was = new Float64Array(B), big = new Float64Array(B), low = Math.max(1, edge.findIndex((e) => e * rate / N > 150));
  const take = (p, i) => { let s = 0, d = 0, h = 0; for (let q = 0; q < B; q++) { let e = 0; for (let k = edge[q]; k < edge[q + 1]; k++) e += p[k]; const l = Math.log(1 + e * 40), up = l - was[q]; if (up > 0) { s += up; if (q <= low) d += up; } was[q] = l; const r = Math.sqrt(e); if (r > big[q]) h += r - big[q]; big[q] = r; } all[i] = i ? s : 0; deep[i] = i ? d : 0; hit[i] = i ? h : 0; };
  for (let i = 0; i < n; i += 2) { fft.two(x, i * hop, x, (i + 1) * hop, win, a, b); take(a, i); if (i + 1 < n) take(b, i + 1); }
  const flat = (e) => { const w = Math.round(rate / hop * 0.6), out = new Float32Array(e.length); let s = 0; for (let i = 0; i < e.length + w; i++) { if (i < e.length) s += e[i]; if (i >= 2 * w) s -= e[i - 2 * w]; if (i >= w) out[i - w] = Math.max(0, e[i - w] - s / Math.min(i + 1, 2 * w)); } return out; }; // what stands out of its surroundings
  return { all: flat(all), deep: flat(deep), hit: flat(hit), rate: rate / hop, late: (N * 0.5 + hop * 0.5) / rate };
}
/** How much the notes change at each of the four beats of a bar: chords mostly change on the one. */
function changes(x, r, first, beat) {
  const N = 4096, fft = new Fft(N), win = hann(N), a = new Float64Array(N / 2 + 1), b = new Float64Array(N / 2 + 1), sum = [0, 0, 0, 0], count = [0, 0, 0, 0]; let was = null; const lo = Math.ceil(60 * N / r), hi = Math.floor(1500 * N / r), to = Int8Array.from({ length: hi + 1 }, (_, k) => ((Math.round(69 + 12 * Math.log2(Math.max(1, k) * r / N / 440)) % 12) + 12) % 12), of = (p) => { const c = new Float64Array(12); let s = 1e-12; for (let k = lo; k <= hi; k++) if (p[k] >= p[k - 1] && p[k] >= p[k + 1]) c[to[k]] += Math.sqrt(p[k]); for (const v of c) s += v * v; s = Math.sqrt(s); return c.map((v) => v / s); };
  const take = (c, k) => { if (was) { let s = 0; for (let i = 0; i < 12; i++) s += c[i] * was[i]; sum[k & 3] += 1 - s; count[k & 3]++; } was = c; }, at = (k) => Math.round((first + (k + 0.5) * beat) * r - N / 2); for (let k = 0; at(k + 1) + N < x.length && k < 400; k += 2) { fft.two(x, Math.max(0, at(k)), x, Math.max(0, at(k + 1)), win, a, b); take(of(a), k); take(of(b), k + 1); } return sum.map((v, i) => v / Math.max(1, count[i]));
}
/** @returns {{bpm, first, sure}} first: the second of the first beat that is a "one"; sure 0..1 */
export function findBeat(L, R, rate) {
  const x = small(L, R), { all: e, deep, hit, rate: er, late } = onsets(x, rate / 4), n = e.length; if (n < er * 6) return { bpm: 120, first: 0, sure: 0 };
  let mean = 0; for (const v of e) mean += v; mean /= n; const z = Float32Array.from(e, (v) => v - mean), lo = Math.floor(er * 60 / 210), hi = Math.ceil(er * 60 / 50) * 4, ac = new Float64Array(hi + 2); let e0 = 1e-9; for (let i = 0; i < n; i++) e0 += z[i] * z[i];
  for (let l = lo; l <= Math.min(hi, n - 1); l++) { let s = 0; for (let i = 0; i + l < n; i++) s += z[i] * z[i + l]; ac[l] = s / (n - l) * n / e0; }
  const ats = (l) => { const j = Math.floor(l), f = l - j; return j + 1 <= hi ? ac[j] + (ac[j + 1] - ac[j]) * f : 0; }, near = (l) => Math.max(ats(l - 1), ats(l), ats(l + 1)); let top = -1, bpm = 120;
  for (let b = 66; b < 185; b *= 1.004) { const l = er * 60 / b, s = (near(l) + 0.8 * near(2 * l) + 0.5 * near(3 * l) + 0.9 * near(4 * l)) * Math.exp(-0.5 * (Math.log2(b / 118) / 0.62) ** 2); if (s > top) { top = s; bpm = b; } }
  // exactly: how well all beats of the whole song fall on one even row
  const fits = (b) => { let sum = 0; for (const [h, w] of [[1, 1], [2, 0.7], [4, 0.5]]) { const a = 2 * Math.PI * b / 60 * h / er, c = Math.cos(a), s = Math.sin(a); let u = 1, v = 0, p = 0, q = 0; for (let i = 0; i < n; i++) { p += z[i] * u; q += z[i] * v; const t = u * c - v * s; v = u * s + v * c; u = t; } sum += w * Math.hypot(p, q); } return sum; };
  const fine = (from, to, step) => { let t = -1, best = from; for (let b = from; b <= to; b += step) { const s = fits(b); if (s > t) { t = s; best = b; } } return [best, t]; }; const long = n / er, first = Math.max(0.02, 12 / long); let [b1] = fine(bpm * 0.975, bpm * 1.025, first), t1; [b1, t1] = fine(b1 - first, b1 + first, first / 12);
  for (const r of [Math.round(b1), Math.round(b1 * 2) / 2]) if (Math.abs(r - b1) < 3 / long + 0.02 && fits(r) > t1 * 0.985) { b1 = r; break; } bpm = b1;
  const bins = 96, per = er * 60 / bpm, fold = new Float64Array(bins); let sum = 0, low = 1e-9, whole = 1e-9; for (let i = 0; i < n; i++) { low += hit[i]; whole += e[i]; } const k0 = 2 * whole / low; /* what is really loud, kick and snare, counts most */ for (let i = 0; i < n; i++) { const p = i / per, v = e[i] + k0 * hit[i]; fold[Math.floor((p - Math.floor(p)) * bins)] += v; sum += v; } let bp = 0, bt = -1; for (let k = 0; k < bins; k++) { let s = 0; for (let d = -3; d <= 3; d++) s += fold[(k + d + bins) % bins] * (1 - Math.abs(d) / 4); if (s > bt) { bt = s; bp = k; } }
  let c = 0, cw = 1e-9; for (let d = -3; d <= 3; d++) { const v = fold[(bp + d + bins) % bins]; c += d * v; cw += v; } const phase = (bp + 0.5 + c / cw) / bins * per, four = [0, 0, 0, 0], loud = [0, 0, 0, 0]; let k = 0;
  for (let i = phase; i < n - 3; i += per, k++) { const j = Math.round(i); four[k & 3] += Math.max(deep[j - 1] || 0, deep[j], deep[j + 1], deep[j + 2]); loud[k & 3] += Math.max(e[j - 1] || 0, e[j], e[j + 1], e[j + 2]); } const turn = changes(x, rate / 4, (phase / er + late) , 60 / bpm), share = (l) => { const m = l.reduce((a, v) => a + v, 1e-9) / 4; return l.map((v) => v / m); }, a4 = share(four), l4 = share(loud), t4 = share(turn), one = [0, 1, 2, 3].reduce((a, q) => (a4[q] + 0.3 * l4[q] + 2 * t4[q] > a4[a] + 0.3 * l4[a] + 2 * t4[a] ? q : a), 0);
  const around = bt / 4 / (sum / bins); return { bpm, first: (phase + one * per) / er + late - 60 / bpm * 0, sure: Math.max(0, Math.min(1, (around - 1.15) / 1.6)) };
}
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]; // how much each note belongs to a key (Krumhansl and Kessler, 1982)
/** @returns {{name, sure}} such as 'A minor' */
export function findKey(L, R, rate) {
  const x = small(L, R), r = rate / 4, N = 8192, fft = new Fft(N), win = hann(N), a = new Float64Array(N / 2 + 1), b = new Float64Array(N / 2 + 1), c = new Float64Array(12), count = Math.floor((x.length - N) / N), step = Math.max(1, Math.floor(count / 200)) * N; if (count < 1) return { name: '', sure: 0 };
  const take = (p) => { let all = 1e-12; const h = new Float64Array(12); for (let k = Math.ceil(60 * N / r); k < 1600 * N / r; k++) { if (p[k] < p[k - 1] || p[k] < p[k + 1]) continue; const f = k * r / N, m = 69 + 12 * Math.log2(f / 440), near = Math.round(m), w = Math.sqrt(p[k]) * Math.max(0, 1 - Math.abs(m - near) * 2.2) / Math.sqrt(f / 100); h[(near % 12 + 12) % 12] += w; all += w; } if (all > 0.05) for (let i = 0; i < 12; i++) c[i] += h[i] / all; };
  for (let at = 0; at + step + N < x.length; at += 2 * step) { fft.two(x, at, x, at + step, win, a, b); take(a); take(b); }
  const like = (p, t) => { let ma = 0, mb = 0; for (let i = 0; i < 12; i++) { ma += c[i]; mb += p[i]; } ma /= 12; mb /= 12; let s = 0, u = 1e-12, v = 1e-12; for (let i = 0; i < 12; i++) { const f = c[(i + t) % 12] - ma, g = p[i] - mb; s += f * g; u += f * f; v += g * g; } return s / Math.sqrt(u * v); }, all = []; for (let t = 0; t < 12; t++) all.push([like(MAJOR, t), `${NAMES[t]} major`], [like(MINOR, t), `${NAMES[t]} minor`]); all.sort((p, q) => q[0] - p[0]); return { name: all[0][0] > 0.4 ? all[0][1] : '', sure: Math.max(0, Math.min(1, (all[0][0] - all[1][0]) * 6)) };
}
/** Loudness of the parts that count (as the loudness meters do it), and the highest peak. */
export function findLevel(L, R, rate) {
  const ear = new Ear(rate), n = 128, l = new Float32Array(n), r = new Float32Array(n), size = Math.round(0.4 * rate / n), list = []; let s = 0, k = 0, top = 0; for (let i = 0; i + n <= L.length; i += n) { for (let j = 0; j < n; j++) { l[j] = L[i + j]; r[j] = R[i + j]; const v = Math.max(Math.abs(l[j]), Math.abs(r[j])); if (v > top) top = v; } s += ear.hear(l, r, n); if (++k === size) { list.push(s / k); s = k = 0; } }
  const mean = (q) => q.reduce((a, v) => a + v, 0) / Math.max(1, q.length), loud = list.filter((v) => lufs(v) > -60); if (!loud.length) return { level: -60, peak: top, gain: 1 }; const m = mean(loud), level = lufs(mean(loud.filter((v) => v > m * 0.1))); return { level, peak: top, gain: Math.min(8, 10 ** ((LEVEL - level) / 20)) };
}
/** For the screen: three rows of bytes (deep, middle, bright), `COLUMNS` for a second, and `SMALL` for the whole song. */
export function findWaves(L, R, rate) {
  const n = Math.ceil(L.length / rate * COLUMNS), w = rate / COLUMNS, rows = [0, 1, 2].map(() => new Uint8Array(n)), tiny = [0, 1, 2].map(() => new Uint8Array(SMALL)), a = 1 - Math.exp(-2 * Math.PI * 200 / rate), b = 1 - Math.exp(-2 * Math.PI * 2600 / rate), f = new Float32Array(3 * n), up = [1, 1, 1]; let p = 0, p2 = 0, q = 0, q2 = 0;
  for (let c = 0, i = 0; c < n; c++) { const end = Math.min(L.length, Math.round((c + 1) * w)); let x = 0, y = 0, z = 0; for (; i < end; i++) { const v = (L[i] + R[i]) / 2; p += (v - p) * a; p2 += (p - p2) * a; q += (v - q) * b; q2 += (q - q2) * b; const d = Math.abs(p2), m = Math.abs(q2 - p2), h = Math.abs(v - q2); if (d > x) x = d; if (m > y) y = m; if (h > z) z = h; } f[c * 3] = x; f[c * 3 + 1] = y; f[c * 3 + 2] = z; }
  for (let k = 0; k < 3; k++) { const l = []; for (let c = k; c < f.length; c += 3 * 7) l.push(f[c]); l.sort((u, v) => u - v); up[k] = 235 / Math.max(0.01, l[Math.floor(l.length * 0.985)] || 0.01); for (let c = 0; c < n; c++) rows[k][c] = Math.min(255, f[c * 3 + k] * up[k]); for (let c = 0; c < SMALL; c++) { const u = Math.floor(c * n / SMALL), v = Math.max(u + 1, Math.floor((c + 1) * n / SMALL)); let s = 0; for (let j = u; j < v && j < n; j++) s += rows[k][j]; tiny[k][c] = s / (v - u); } }
  return { rows, small: tiny };
}
/** Marks at the beginnings of parts: the first bar, then where the most changes, on bars of eight. */
export function findMarks(waves, bpm, first, seconds) {
  const bar = 240 / bpm, all = Math.floor((seconds - first) / bar), size = all >= 48 ? 8 : 4, parts = Math.floor(all / size), of = (k) => waves.rows.map((r) => { const a = Math.floor((first + k * size * bar) * COLUMNS), b = Math.floor((first + (k + 1) * size * bar) * COLUMNS); let s = 0; for (let i = Math.max(0, a); i < b; i++) s += r[i] || 0; return s / Math.max(1, b - a); }), list = Array.from({ length: Math.max(0, parts) }, (_, k) => of(k));
  const far = list.map((v, k) => [k, k ? v.reduce((s, x, i) => s + Math.abs(x - list[k - 1][i]), 0) : Infinity]).sort((a, b) => b[1] - a[1]).slice(0, 8).map((x) => x[0]).sort((a, b) => a - b); return far.map((k) => Math.max(0, first + k * size * bar));
}
/** Everything at once. known: { bpm, first, key } for songs made here, where it is certain. */
export function analyse(L, R, rate, known = {}) {
  const beat = known.bpm ? { bpm: known.bpm, first: known.first || 0, sure: 1 } : findBeat(L, R, rate), waves = findWaves(L, R, rate), level = findLevel(L, R, rate); let { first } = beat; const bar = 240 / beat.bpm; if (!known.bpm) while (first >= bar) first -= bar; const key = known.key ? { name: known.key, sure: 1 } : findKey(L, R, rate);
  return { bpm: beat.bpm, first, sure: beat.sure, loose: beat.sure < 0.12, key: key.name, level: level.level, gain: level.gain, waves, marks: beat.sure < 0.12 ? [] : findMarks(waves, beat.bpm, first, L.length / rate), seconds: L.length / rate };
}
/** The way the sound thread keeps a song: whole numbers, half the room. */
/** round: length in samples of a song that goes round, else 0 */
export function pack(x, round = 0) { const lead = round ? LEAD : 0, n = round || x.length, y = new Int16Array(n + 2 * lead); for (let i = 0; i < y.length; i++) { const v = (round ? x[(i - lead + n) % n] || 0 : x[i]) * 32767; y[i] = v > 32767 ? 32767 : v < -32768 ? -32768 : Math.round(v); } return y; }
export const LEAD = 16384; // samples a song that goes round has before its start and after its end: the end of it and the start of it
