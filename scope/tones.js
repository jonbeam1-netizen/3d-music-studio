// The test signals inside the scopes: plain tones, chords, stereo tricks, and pictures drawn with sound.
// Pure numbers, so the page (to draw it) and the sound thread (to hear it) use the same code.
import { RING, MASK, Source } from './feed.js';

const TAU = Math.PI * 2, N = 2048;

/** Lines of points -> one closed loop of N points that a beam runs through. Jumps between lines take almost no time. */
function loop(lines, jump = 7) {
  const seg = []; let total = 0;
  lines.forEach((l, i) => { for (let k = 1; k < l.length; k++) { const d = Math.hypot(l[k][0] - l[k - 1][0], l[k][1] - l[k - 1][1]); seg.push([l[k - 1], l[k], d]); total += d; } const to = lines[(i + 1) % lines.length][0], end = l.at(-1); if (Math.hypot(to[0] - end[0], to[1] - end[1]) > 1e-3) seg.push([end, to, 0]); });
  const free = N - jump * seg.filter((s) => !s[2]).length, x = new Float32Array(N), y = new Float32Array(N); let at = 0, i = 0;
  for (const [a, b, d] of seg) { const len = d ? d / total * free : jump; for (; i < N && i < at + len; i++) { let t = (i - at) / len; if (!d) t = t * t * (3 - 2 * t); x[i] = a[0] + (b[0] - a[0]) * t; y[i] = a[1] + (b[1] - a[1]) * t; } at += len; }
  for (; i < N; i++) { x[i] = x[0]; y[i] = y[0]; }
  return { x, y };
}
const ring = (cx, cy, r, n = 28, ry = r, from = 0, to = TAU) => Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * ry]; });
const star = () => { const p = []; for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + i / 10 * TAU, r = i % 2 ? 0.36 : 0.86; p.push([Math.cos(a) * r, Math.sin(a) * r - 0.03]); } return loop([p]); };
const robot = () => loop([ // our wired-up robot, front view: round visor, two tall eyes, ear cups, antenna, smile
  ring(0, -0.05, 0.60, 48, 0.52, Math.PI / 2, Math.PI / 2 + TAU), [[0, 0.47], [0.06, 0.62], [-0.05, 0.68], [0.05, 0.75]], ring(0.05, 0.82, 0.06, 14),
  ring(0.66, -0.05, 0.10, 18, 0.19), ring(0.24, 0.05, 0.075, 16, 0.15), ring(0, -0.20, 0.24, 14, 0.13, -0.25, -Math.PI + 0.25), ring(-0.24, 0.05, 0.075, 16, 0.15), ring(-0.66, -0.05, 0.10, 18, 0.19)]);
const flower = () => { const p = []; for (let i = 0; i <= 240; i++) { const a = i / 240 * TAU, r = 0.52 + 0.30 * Math.cos(5 * a); p.push([Math.cos(a) * r, Math.sin(a) * r]); } return loop([p]); };

// ---- pictures in space: one closed line through many points, turned and moved while it is drawn. All our own shapes. ----
const M = 1024;
/** Lines of points [x, y, z] -> one closed line of M points, evenly spaced, so every part is equally bright. */
function trail(lines, jump = 1) {
  const seg = []; let total = 0; lines.forEach((l, i) => { for (let k = 1; k < l.length; k++) { const d = Math.hypot(l[k][0] - l[k - 1][0], l[k][1] - l[k - 1][1], l[k][2] - l[k - 1][2]); if (d > 1e-9) { seg.push([l[k - 1], l[k], d]); total += d; } } const to = lines[(i + 1) % lines.length][0], end = l.at(-1); if (Math.hypot(to[0] - end[0], to[1] - end[1], to[2] - end[2]) > 1e-3) seg.push([end, to, 0]); });
  const free = M - jump * seg.filter((s) => !s[2]).length, p = new Float32Array(3 * M + 3); let q = 0, at = 0, end = 0;
  for (let i = 0; i < M; i++) { while (q < seg.length - 1 && i >= at + (end = seg[q][2] ? seg[q][2] / total * free : jump)) { at += end; q++; } const [a, b, d] = seg[q], t = Math.min(1, (i - at) / (d ? d / total * free : jump)); for (let c = 0; c < 3; c++) p[i * 3 + c] = a[c] + (b[c] - a[c]) * t; }
  for (let c = 0; c < 3; c++) p[3 * M + c] = p[c]; return p;
}
const curve = (f, n = 1600) => trail([Array.from({ length: n + 1 }, (_, i) => f(i / n * TAU, i / n))]), sin = Math.sin, cos = Math.cos, tri = (u) => 1 - 4 * Math.abs(u - Math.floor(u) - 0.5);
const wave = (t, a, b, s) => a + (b - a) * (0.5 - 0.5 * cos(t * s)), calm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const rope = (q) => trail([0, 0.55].map((s) => Array.from({ length: 1201 }, (_, i) => { const a = i / 1200 * TAU, r = 0.60 + 0.25 * cos(q * a + s); return [r * cos(2 * a), r * sin(2 * a), 0.36 * sin(q * a + s)]; })));
const petals = (k, r0, deep, lift, off) => Array.from({ length: 801 }, (_, i) => { const a = Math.PI / k + off + i / 800 * TAU, r = r0 + deep * cos(k * (a - off)); return [r * cos(a), r * sin(a), lift * cos(k * (a - off))]; }), blossom = (k, r0, deep) => trail([petals(k, r0, deep, 0.16, 0), petals(k, r0 * 0.42, deep * 0.42, 0.2, Math.PI / k)]);
const band = (a, w) => { const r = 0.62 + w * cos(a / 2); return [r * cos(a), w * sin(a / 2), r * sin(a)]; };
const solidStar = () => { const F = [], B = []; for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + i / 10 * TAU, r = i % 2 ? 0.38 : 0.92; F.push([cos(a) * r, sin(a) * r, 0.17]); B.push([cos(a) * r, sin(a) * r, -0.17]); } const z = []; for (let i = 0; i < 10; i++) { const [p, q] = i % 2 ? [F, B] : [B, F]; z.push(p[i], q[i]); if (i < 9) z.push(q[i + 1]); } return trail([[...F, ...B, ...z, F[0]]]); };
/** A butterfly with its wings lifted by f: big wing, small wing and feeler on both sides, and a slim body. */
const wings = (f) => { const leaf = (side, turn, long, wide, y0) => Array.from({ length: 241 }, (_, i) => { const a = i / 240 * TAU, s = (1 - cos(a)) / 2, u = long * s, v = wide * sin(a) * Math.pow(s, 0.8), x = u * cos(turn) - v * sin(turn) + 0.03; return [side * x * cos(f), y0 + u * sin(turn) + v * cos(turn), x * sin(f)]; });
  const feeler = (side) => { const l = Array.from({ length: 41 }, (_, i) => { const u = i / 40; return [side * (0.02 + 0.24 * u * u + 0.05 * sin(u * 3)), 0.24 + 0.42 * u - 0.06 * u * u * u, 0.12 * u]; }); return [...l, ...l.slice(0, -1).reverse()]; };
  return trail([leaf(1, 0.72, 1.06, 0.42, 0.06), feeler(1), feeler(-1), leaf(-1, 0.72, 1.06, 0.42, 0.06), leaf(-1, -0.78, 0.74, 0.34, -0.02), Array.from({ length: 61 }, (_, i) => { const a = Math.PI / 2 + i / 60 * TAU; return [0.045 * cos(a), -0.08 + 0.34 * sin(a), 0]; }), leaf(1, -0.78, 0.74, 0.34, -0.02)]); };
const heart = (z, s) => (a) => [0.92 * s * cos(a), s * (0.82 * sin(a) + 0.72 * Math.sqrt(Math.abs(cos(a)) + 0.004) - 0.34), z];
/** paths: the shapes it goes through. go(t, o): how it stands after t seconds: turn (around the upright axis), nod, roll, size, and at (place in the list of paths). far: smaller = deeper picture.
 *  note: where it sounds and looks good (counted like the OWN TONE knob, 0 = its lowest C; all in one friendly scale). */
export const SPACE = {
  knot: { note: 9, far: 5, paths: () => [rope(3), rope(5)], go(t, o) { o.turn = t * 0.7; o.nod = 0.5 * sin(t * 0.43); o.roll = t * 0.11; o.at = calm(wave(t, -0.6, 1.6, 0.35)); } },
  spinstar: { note: 14, far: 3.4, paths: () => [solidStar()], go(t, o) { o.turn = t * 1.1; o.nod = 0.28 * sin(t * 0.6); } },
  bloom: { note: 12, far: 4, paths: () => [blossom(4, 0.62, 0.36), blossom(5, 0.60, 0.38), blossom(6, 0.62, 0.34), blossom(8, 0.66, 0.30)], go(t, o) { const u = t * 0.24 % 4; o.at = Math.floor(u) + calm((u % 1 - 0.5) / 0.5); o.roll = t * 0.3; o.nod = 0.55 * sin(t * 0.5); o.turn = 0.55 * cos(t * 0.5); } },
  globe: { note: 16, far: 4, paths: () => [curve((a, u) => { const v = tri(u + 0.5) * Math.PI / 2, w = a * 7; return [0.86 * cos(v) * cos(w), 0.86 * sin(v), 0.86 * cos(v) * sin(w)]; })], go(t, o) { o.turn = t * 0.6; o.nod = 0.42 + 0.12 * sin(t * 0.4); } },
  donut: { note: 4, far: 3.6, paths: () => [curve((a) => { const r = 0.62 + 0.29 * cos(16 * a); return [r * cos(a), 0.29 * sin(16 * a), r * sin(a)]; }, 3000)], go(t, o) { o.turn = t * 0.45; o.nod = 0.75 + 0.55 * sin(t * 0.37); o.roll = 0.3 * sin(t * 0.29); } },
  heart: { note: 14, far: 4, paths: () => [trail([Array.from({ length: 401 }, (_, i) => heart(0.10, 1)((i / 400 - 0.25) * TAU)), Array.from({ length: 401 }, (_, i) => heart(-0.10, 0.80)((i / 400 - 0.25) * TAU))])], go(t, o) { const b = t * 1.15 % 1, hit = (x) => (x < 0 ? 0 : x * 14 * Math.exp(1 - x * 14)); o.size = 0.86 + 0.13 * hit(b) + 0.08 * hit(b - 0.24); o.turn = 0.55 * sin(t * 0.8); o.nod = 0.1 * sin(t * 0.5); } },
  butterfly: { note: 12, far: 4, paths: () => [wings(-0.15), wings(1.12)], go(t, o) { const b = 0.5 - 0.5 * cos(t * 3.6); o.at = 0.999 * b; o.turn = 0.4 * sin(t * 0.55); o.nod = -0.45 + 0.15 * sin(t * 0.8); o.roll = 0.25 * sin(t * 0.45); o.size = 1.02 + 0.03 * sin(t * 3.6); } },
  whirlpool: { note: 9, far: 3.4, paths: () => { const p = [], at = (r, a) => [0.98 * r * cos(a), 0.62 * r * r - 0.42, 0.98 * r * sin(a)]; for (let i = 0; i <= 500; i++) p.push(at(i / 500, i / 500 * TAU * 5)); for (let i = 1; i < 40; i++) p.push(at(1, i / 40 * Math.PI)); for (let i = 500; i >= 0; i--) p.push(at(i / 500, Math.PI + i / 500 * TAU * 5)); return [trail([p])]; }, go(t, o) { o.turn = t * 1.5; o.nod = -0.72 + 0.22 * sin(t * 0.33); } },
  ribbon: { note: 7, far: 3.4, paths: () => [trail([0.34, 0.17].map((w) => Array.from({ length: 1201 }, (_, i) => band(i / 1200 * 2 * TAU, w))).concat([Array.from({ length: 601 }, (_, i) => band(i / 600 * TAU, 0))]))], go(t, o) { o.turn = t * 0.55; o.nod = 0.62 + 0.35 * sin(t * 0.41); o.roll = 0.25 * sin(t * 0.3); } },
};
/** Where each of them sounds best. */
export const noteFor = (i) => SPACE[PICTURES[i]]?.note ?? [12, 9, 12, 14][i];
/** All pictures of the DRAWING knob, in its order. The first four were there first: saved settings hold the number. */
export const PICTURES = ['star', 'robot', 'box', 'flower', ...Object.keys(SPACE)];
export const PICTURE_NAMES = ['STAR', 'ROBOT', 'BOX', 'FLOWER', 'KNOT', 'SPINNING STAR', 'BLOOM', 'GLOBE', 'DONUT', 'HEART', 'BUTTERFLY', 'WHIRLPOOL', 'RIBBON'];
const isPicture = new Set(PICTURES), ways = {}, waysOf = (k) => (ways[k] ??= SPACE[k].paths());
/** Runs along one picture: its own time, how it stands, and the point the light is at now. */
class Walk {
  constructor(kind) { this.kind = kind; this.t = 0; this.n = 0; this.o = { turn: 0, nod: 0, roll: 0, size: 1, at: 0 }; this.x = this.y = 0; this.m = new Float64Array(6); const s = SPACE[kind]; this.list = waysOf(kind); this.far = s.far; this.A = this.B = this.list[0]; this.f = 0; }
  stand(dt) { const { o, m, list } = this; this.t += dt; o.size = 1; SPACE[this.kind].go(this.t, o); const i = Math.floor(o.at) % list.length; this.f = o.at - Math.floor(o.at); this.A = list[i]; this.B = list[(i + 1) % list.length]; m[0] = cos(o.turn); m[1] = sin(o.turn); m[2] = cos(o.nod); m[3] = sin(o.nod); m[4] = cos(o.roll); m[5] = sin(o.roll); }
  go(a, rate) {
    if ((this.n++ & 63) === 0) this.stand(64 / rate); const { A, B, f, m, far } = this, q = a * M, j = (q | 0) * 3, g = q - (q | 0); let x = A[j] + (A[j + 3] - A[j]) * g, y = A[j + 1] + (A[j + 4] - A[j + 1]) * g, z = A[j + 2] + (A[j + 5] - A[j + 2]) * g;
    if (f > 0) { x += (B[j] + (B[j + 3] - B[j]) * g - x) * f; y += (B[j + 1] + (B[j + 4] - B[j + 1]) * g - y) * f; z += (B[j + 2] + (B[j + 5] - B[j + 2]) * g - z) * f; }
    const X = x * m[0] + z * m[1], Z = z * m[0] - x * m[1], Y = y * m[2] - Z * m[3], w = this.o.size * far / (far + y * m[3] + Z * m[2]); this.x = (X * m[4] - Y * m[5]) * w; this.y = (X * m[5] + Y * m[4]) * w;
  }
}
const made = {}, table = (k) => (made[k] ??= { star, robot, flower }[k]());

const BOX = [0, 1, 2, 3, 0, 4, 5, 1, 5, 6, 2, 6, 7, 3, 7, 4, 0]; // a way along all twelve edges
const WALK = [0, 4, 7, 12, 9, 5, 2, 7, 0, 3, 7, 10, 8, 5, 3, 7];
const step = (t, d) => { if (t < d) { t /= d; return t + t - t * t - 1; } if (t > 1 - d) { t = (t - 1) / d; return t * t + t + t + 1; } return 0; }; // rounds a sudden step so nothing folds back

/** The flat pictures and the box, one point at a time like the others. */
class Flat { constructor(kind) { this.kind = kind; this.x = this.y = 0; if (kind === 'box') { this.t = new Tone(48000); this.t.kind = 'box'; this.t.level = 1; this.t.alone = true; this.a = new Float32Array(1); this.b = new Float32Array(1); } else this.T = table(kind); }
  go(a, rate) { if (this.t) { this.t.rate = rate; this.t.freq = 0; this.t.p[0] = a; this.t.render(this.a, this.b, 0, 1); this.x = this.a[0]; this.y = this.b[0]; return; } const { T } = this, q = a * N, j = q | 0, f = q - j, m = (j + 1) % N; this.x = T.x[j] + (T.x[m] - T.x[j]) * f; this.y = T.y[j] + (T.y[m] - T.y[j]) * f; } }

export class Tone {
  constructor(rate) { this.rate = rate; this.kind = 'sine'; this.freq = 220; this.shift = 0; this.level = 0.6; this.p = new Float64Array(4); this.slow = 0; this.c = new Float32Array(16); this.n = 0; this.was = ''; this.old = ''; this.melt = 1; this.walks = {}; this.alone = false; }
  /** Writes n samples from index `at` of L and R (rings when mask is given). */
  render(L, R, at, n, mask = -1) {
    const { rate, p, level } = this; let kind = this.kind; if (kind !== this.was) { this.old = this.was; this.was = kind; this.melt = isPicture.has(kind) && isPicture.has(this.old) ? 0 : 1; } // one picture melts into the next
    if (isPicture.has(kind) && !this.alone) { this.pictures(L, R, at, n, mask); return; }
    const d = Math.min(0.24, this.freq / rate), sh = this.shift;
    for (let i = 0; i < n; i++) {
      const k = (at + i) & mask; let l = 0, r = 0; p[0] += d; if (p[0] >= 1) p[0] -= 1; const a = p[0];
      if (kind === 'box') {
        if ((this.n++ & 63) === 0) { this.slow += 64 / rate; const u = this.slow * 0.9, v = 0.5 + 0.35 * Math.sin(this.slow * 0.53), cu = Math.cos(u), su = Math.sin(u), cv = Math.cos(v), sv = Math.sin(v); for (let q = 0; q < 8; q++) { const x = (q & 3) === 0 || (q & 3) === 3 ? -1 : 1, y = (q & 3) < 2 ? -1 : 1, z = q < 4 ? -1 : 1, X = x * cu + z * su, Z = z * cu - x * su, Y = y * cv - Z * sv, W = 0.50 * 4 / (4 + y * sv + Z * cv); this.c[q * 2] = X * W; this.c[q * 2 + 1] = Y * W; } }
        const q = a * 16, j = q | 0, f = q - j, A = BOX[j] * 2, B = BOX[j + 1] * 2; l = this.c[A] + (this.c[B] - this.c[A]) * f; r = this.c[A + 1] + (this.c[B + 1] - this.c[A + 1]) * f;
      } else {
        const s = Math.sin(a * TAU);
        if (kind === 'triangle') l = r = a < 0.25 ? a * 4 : a < 0.75 ? 2 - a * 4 : a * 4 - 4;
        else if (kind === 'saw') l = r = -(2 * a - 1 - step(a, d));
        else if (kind === 'square') { const h = (a + 0.5) % 1; l = r = (a < 0.5 ? 1 : -1) + step(a, d) - step(h, d); }
        else if (kind === 'chord') { p[1] = (p[1] + d * 1.25) % 1; p[2] = (p[2] + d * 1.5) % 1; l = r = (s + Math.sin(p[1] * TAU) + Math.sin(p[2] * TAU)) / 3 * 1.2; }
        else if (kind === 'fifth') { p[1] = (p[1] + d * 1.5) % 1; l = s; r = Math.sin(p[1] * TAU); }
        else if (kind === 'sides') { p[1] = (p[1] + d * 1.0023) % 1; p[2] = (p[2] + d * 2.003) % 1; p[3] = (p[3] + 0.09 / rate) % 1; const w = (0.5 - 0.5 * Math.cos(p[3] * TAU)) * Math.PI; l = (s + 0.35 * Math.sin(p[2] * TAU)) * 0.8; r = (Math.sin(a * TAU + w) + 0.35 * Math.sin(p[2] * TAU + w)) * 0.8; } // the same, then beside, then against each other
        else if (kind === 'walk') { p[3] += 1 / (rate * 0.42); if (p[3] >= WALK.length) p[3] -= WALK.length; const q = p[3] | 0, f = p[3] - q, e = Math.min(1, f * 40) * Math.exp(-f * 1.6) * Math.min(1, (1 - f) * 30), m = Math.pow(2, WALK[q] / 12); p[1] = (p[1] + d * m) % 1; p[2] = (p[2] + d * m * 1.004) % 1; l = (Math.sin(p[1] * TAU) + 0.3 * Math.sin(p[1] * 2 * TAU)) * e; r = (Math.sin(p[2] * TAU) + 0.3 * Math.sin(p[2] * 2 * TAU)) * e; }
        else { l = s; r = sh ? Math.sin((a + sh) * TAU) : s; }
      }
      L[k] = l * level; R[k] = r * level;
    }
  }
  /** Pictures, two at once while they melt. */
  pictures(L, R, at, n, mask) {
    const { rate, p, level } = this, d = Math.min(0.24, this.freq / rate), A = this.spot(this.kind), B = this.melt < 1 ? this.spot(this.old) : null, up = 1 / (0.8 * rate);
    for (let i = 0; i < n; i++) {
      const k = (at + i) & mask; p[0] += d; if (p[0] >= 1) p[0] -= 1; A.go(p[0], rate); let x = A.x, y = A.y;
      if (B && this.melt < 1) { B.go(p[0], rate); const f = calm(this.melt); x = B.x + (x - B.x) * f; y = B.y + (y - B.y) * f; this.melt += up; } L[k] = x * level; R[k] = y * level;
    }
  }
  spot(kind) { return (this.walks[kind] ??= SPACE[kind] ? new Walk(kind) : new Flat(kind)); }
}

/** A tone with its own short memory, always written up to the common sample count. */
export class ToneSource extends Source {
  constructor(feed) { super(); this.feed = feed; this.tone = new Tone(feed.rate); this.at = 0; }
  set(kind, freq, level = 0.6, shift = 0) { const t = this.tone; t.kind = kind; t.freq = freq; t.level = level; t.shift = shift; return this; }
  fill() { const to = this.feed.written; if (to - this.at > RING) this.at = to - RING; this.tone.rate = this.feed.rate; if (to > this.at) this.tone.render(this.L, this.R, this.at, to - this.at, MASK); this.at = to; return this; }
}
