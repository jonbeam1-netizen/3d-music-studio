// Scope 4, "Note Compass": the round one with the orange scale. Every direction is a note, and the
// further out, the louder. Three more ways to look: a spiral of all octaves, the wave bent into a
// ring, and left against right.
import { Machine, LISTEN, LONG, hz, noteOf, scaleTex } from './machine.js';
import { Screen } from '../gear/parts.js';
import { box, feet, handle, hood, screw, tail } from './case.js';
import { Lock, across } from './sweep.js';
import { MASK, between } from './feed.js';
import { OCTAVES, PER, Pitches } from './pitch.js';
import { rbox } from '../core/geo.js';
import { TAU, clamp } from '../core/util.js';

export const info = { id: 'scopeNotes', name: 'note compass', short: 'Note compass' };
const W = 0.50, D = 0.32, LIFT = 0.022, TILT = 0.12, DEPTH = 0.30, VIEW = 5.5, GR = 0.1180, GX = -0.1060, GZ = -0.0170;
const INK = '#f3dcb8', DIM = '#b59a78', ORANGE = '#ff8f3a';
const long = LONG, SHAPES = ['chord', 'walk', 'sine', 'saw'], C = [0.0790, 0.1370, 0.1950];
const dials = [
  { id: 'source', x: 0.0880, z: -0.0580, s: 0, label: 'LISTEN TO', h: 0.0070, th: 0.0068, steps: LISTEN, long, def: 0, tip: 'What you look at: all, a gear spot, or a test tone' },
  { id: 'turn', x: 0.1860, z: -0.0580, s: 0, label: 'TURN', h: 0.0070, min: -6, max: 6, def: 0, tip: 'Turns the whole circle. Put your key at the top', show: (v) => noteOf(((Math.round(v) % 12) + 12) % 12).replace(/\d/, '') + ' at the top' },
  { id: 'gain', x: C[0], z: 0.0210, s: 1, label: 'SIZE', h: 0.0062, def: 0.5, tip: 'Makes soft sounds reach further out' }, { id: 'calm', x: C[1], z: 0.0210, s: 1, label: 'CALM', h: 0.0062, def: 0.25, tip: 'Quick shows every hit, slow shows the chord' }, { id: 'after', x: C[2], z: 0.0210, s: 1, label: 'AFTERGLOW', h: 0.0062, def: 0.45, tip: 'How long the light stays on the glass' },
  { id: 'bright', x: C[0], z: 0.0720, s: 1, label: 'BRIGHT', low: -0.0015, h: 0.0062, def: 0.5, tip: 'How strong the beam is' }, { id: 'sharp', x: C[1], z: 0.0720, s: 1, label: 'FOCUS', h: 0.0062, def: 0.5, old: ['focus', 0.8], tip: 'Left: soft and puffy. Right: thinner and finer, down to a hair. Double click: as it was' }, { id: 'light', x: C[2], z: 0.0720, s: 1, label: 'SCALE LIGHT', h: 0.0062, def: 0.55, tip: 'The orange lamp behind the letters' },
  { id: 'test', x: C[0], z: 0.1250, s: 1, label: 'TEST TONE', h: 0.0062, steps: ['CHORD', 'WALK', 'ONE', 'SAW'], words: ['CHORD', 'WALK', 'ONE', 'SAW'], long: ['a chord', 'notes walking up and down', 'one plain note', 'one buzzing note'], th: 0.0052, out: 1.5, def: 1, tip: 'For LISTEN TO on TEST' }, { id: 'tone', x: C[1], z: 0.1250, s: 1, label: 'TEST PITCH', h: 0.0062, steps: Array.from({ length: 73 }, (_, i) => noteOf(i + 24)), plain: true, def: 36, tip: 'Pitch of the test tone', show: (v) => noteOf(v + 24) },
];
const SAY = ['ROUND: WHICH NOTE.  FURTHER OUT: LOUDER', 'DEEP NOTES INSIDE, HIGH NOTES OUTSIDE', 'THE WAVE ITSELF, BENT INTO A RING', 'UP: BOTH SPEAKERS ALIKE.  FLAT: THEY CANCEL'];
const keys = [
  { id: 'freeze', x: C[2], z: 0.1140, w: 0.0520, d: 0.0150, text: 'FREEZE', kind: 'toggle', c: '#8fd8ff', tip: 'Stops the picture so you can look at it' }, { id: 'hear', x: C[2], z: 0.1330, w: 0.0520, d: 0.0150, text: 'HEAR TEST', kind: 'toggle', c: '#ff9d4a', tip: 'Plays the test tone out loud' },
];
const V = { ...Object.fromEntries(dials.map((d) => [d.id, d.def])), mode: 0, freeze: 0, hear: 0 };
const views = [
  { name: 'NOTES', tip: 'Which notes are playing right now', params: { ...V } }, { name: 'CHORD', tip: 'Slow and calm: the chord of the song', params: { ...V, calm: 0.85, after: 0.6 } }, { name: 'SPIRAL', tip: 'Every octave has its own round', params: { ...V, mode: 1, after: 0.4 } },
  { name: 'RING', tip: 'The wave bent into a ring', params: { ...V, mode: 2, after: 0.35 } }, { name: 'SIDES', tip: 'Left against right', params: { ...V, mode: 3, after: 0.45 } },
];

const print = (p) => {
  p.text('NOTE COMPASS', 0.1370, -0.1460, 0.0076, INK, { sp: 3.2 });
  p.field(0.1370, 0.0745, 0.196, 0.1540, 0.008, 'rgba(255,190,120,.045)'); p.field(0.1370, -0.0510, 0.196, 0.0860, 0.008, 'rgba(255,190,120,.075)'); void DIM;
};
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** turned: where the circle stands, so the letters stay upright while the circle turns. */
const scale = (turned = 0) => scaleTex([VIEW, VIEW], 1024, (s) => {
  const x = s.x; x.globalCompositeOperation = 'lighter'; x.strokeStyle = x.fillStyle = '#f00'; s.circle(0, 0, 4.55, 0.045); s.circle(0, 0, 3.0, 0.018, 0.6); s.circle(0, 0, 1.0, 0.018, 0.6); s.circle(0, 0, 5.38, 0.03, 0.7);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, c = Math.sin(a), d = Math.cos(a), dark = NAMES[i].length > 1; s.line(c, d, c * 4.55, d * 4.55, 0.016, dark ? 0.3 : 0.6); s.text(NAMES[i], c * 4.97, d * 4.97, dark ? 0.50 : 0.66, 1, turned); }
  for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, c = Math.sin(a), d = Math.cos(a); s.line(c * (i % 5 ? 4.42 : 4.3), d * (i % 5 ? 4.42 : 4.3), c * 4.55, d * 4.55, 0.022, 0.8); }
  x.strokeStyle = x.fillStyle = '#0f0'; s.circle(0, 0, 4.9, 0.045); s.circle(0, 0, 2.45, 0.018, 0.6); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; s.line(0, 0, Math.sin(a) * 4.9, Math.cos(a) * 4.9, i % 2 ? 0.014 : 0.022, i % 2 ? 0.45 : 0.8); } for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, r = i % 6 ? 4.75 : 4.6; s.line(Math.sin(a) * r, Math.cos(a) * r, Math.sin(a) * 4.9, Math.cos(a) * 4.9, 0.022, 0.8); }
});
function shell(B, at) {
  box(B, at, { W, D, depth: DEPTH, body: '#6b3a26', plate: '#241a18', metal: '#c08a4a', mat: 'lacquer', slots: true });
  B.within(at.p, [at.r, 0, 0], 1, () => { hood(B, GX, GZ, GR, GR + 0.0185, 0.0170, '#2a201d'); B.add('metal', rbox(0.0012, 0.003, D * 0.86, 0.0004), { p: [0.0290, 0.0006, 0.0], c: '#c08a4a' }); for (const x of [-1, 1]) for (const z of [-1, 1]) screw(B, x * (W / 2 - 0.009), z * (D / 2 - 0.009), 0.0006, 0.0034, '#d9b071', x + z); });
  const top = at.p[1] + D / 2 * Math.cos(TILT) + 0.013; handle(B, top + 0.010, at.p[2] - 0.13, 0.20, '#c08a4a', '#241a18', 0.034); feet(B, W, DEPTH, LIFT); tail(B, 0.14, 0.12, -DEPTH / 2 - 0.03, 0.004, '#3f6f6b');
}

/** The wave without its finest hiss, so the ring stays a clear line. */
const soft = (r, t) => (between(r, t - 2) + 2 * between(r, t - 1) + 3 * between(r, t) + 2 * between(r, t + 1) + between(r, t + 2)) / 9;

export class NoteScope extends Machine {
  constructor(ctx) {
    super({
      info, W, D, lift: LIFT, tilt: TILT, depth: DEPTH, dials, keys, views, print, shell, view: [VIEW, VIEW], source: 'source', space: 'freeze', near: 1.84,
      viewKeys: (i) => ({ x: 0.0570 + i * 0.0400, z: -0.1180, w: 0.0380, d: 0.0190 }), modes: ['mode'], backlit: '#e8d4b0',
      knobs: [{ r: 0.0150, h: 0.018, ridges: 20, skirt: '#a5814f', ridge: '#7d5f38', cap: '#f0d9ac' }, { r: 0.0105, h: 0.015, ridges: 16, skirt: '#a5814f', ridge: '#7d5f38', cap: '#f0d9ac' }],
      colours: { panel: '#2d2220', ink: INK, light: 'rgba(255,220,190,.025)', key: '#5b463c', on: ORANGE, inkOn: '#2a1208', inkKey: '#f6e3c4' },
      glass: { x: GX, z: GZ, w: GR * 2.03, h: GR * 2.03, y: 0.0030, bulge: 0.0090, round: true, scale, flash: '#ffe9c0', tail: '#b9e83a', body: '#2a1a12', lamp: '#ff7a22', ink: 0.35, wash: 0.030 },
      hint: 'Drag the knobs, click the keys. 1-5: ways to look. Arrows: what to listen to. Space: freeze. Esc: walk away',
    }, ctx);
    this.pitch = new Pitches(48000); this.lock = new Lock(); this.shown = new Float32Array(PER); this.cos = new Float32Array(OCTAVES * PER * 2 + 1); this.sin = new Float32Array(this.cos.length); this.wide = new Float32Array(OCTAVES * PER * 2 + 1); this.said = -1;
    this.window = new Screen(this.panel, 0.2320, 0.0165, { px: 3400, color: '#ffc27a', back: '#120a07', bright: 1.2 }); this.window.mesh.position.set(GX, 0.0012, 0.1435);
  }
  reset() { this.lock?.forget(); }
  /** Letters upright again after TURN moved: draw the scale anew. */
  upright(turn) { if (this.turned === undefined && !turn) { this.turned = turn; return; } this.turned = turn; const u = this.gu.tScale; if (this.ownScale) u.value.dispose(); this.ownScale = true; u.value = scale(-turn / 12 * TAU); }
  update(dt) {
    super.update(dt); const { v } = this; this.gu.light.value = 0.03 + v.light * v.light * 3.0; this.gu.which.value = v.mode < 2 ? 0 : 1; this.gu.turn.value = -v.turn / 12 * TAU; if (v.turn !== this.turned) this.upright(v.turn); this.voice(!!v.hear, SHAPES[v.test], hz(v.tone + 24)); this.glass.material.userData.u.glowK.value = 1.3;
    if (this.said !== v.mode) { this.said = v.mode; this.window.show([[SAY[v.mode], 0.5, 0.5, 0.62]]); }
  }
  trace(dt) {
    const { v, feed, tube, pitch } = this, pen = tube.pens[0].start(), a = this.from, b = feed.head, rate = feed.rate, heat = this.gu.heat.value; if (v.source === 7) this.own.set(SHAPES[v.test], hz(v.tone + 24), 0.55); const src = this.source(v.source);
    tube.power = 1.1 * Math.pow(18, v.bright - 0.5) * (v.bright < 0.02 ? 0 : 1); this.line(0.8, 0.030, 0.17, 0.012); tube.fast = 0.026; tube.slow = 0.06 * Math.pow(70, v.after); this.seconds[0] = 0;
    if (v.freeze) { if (!this.frozen) this.frozen = true; tube.fast = tube.slow = Infinity; tube.power = 0; return; } this.frozen = false;
    const gain = 0.12 * Math.pow(64, v.gain), g = 0.375 * Math.pow(256, v.gain), top = v.turn / 12 * TAU;
    if (v.mode < 3) { pitch.setRate(rate); pitch.feed(src, a, b, tube.level === 'low'); pitch.settle(dt, v.calm, gain); }
    for (let i = 0; i < 12; i++) heat[i] = v.mode < 2 ? pitch.note[i] * 2.6 : 0;
    if (v.mode === 0) { // petals: one closed line, shaking with the real sound
      const n = PER * 10, R = pitch.ring; let sum = 0; for (let i = -3; i <= n + 4; i++) { const f = ((i + n) % n) / 10, k = Math.floor(f), t = f - k, p0 = R[(k + PER - 1) % PER], p1 = R[k], p2 = R[(k + 1) % PER], p3 = R[(k + 2) % PER], h = Math.max(0, p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)))); sum += h;
        const w = src.L[(b - n + ((i + n) % n)) & MASK] * Math.min(1, gain * 0.6), r = 0.95 + 3.45 * h * h * (3 - 2 * Math.min(1, h)) * (1 + 0.16 * w) + 0.10 * w, q = f / PER * TAU - top; pen.to(Math.sin(q) * r, Math.cos(q) * r, i >= 0 && i <= n ? 0.35 + 1.6 * h : 0); }
      this.seconds[0] = dt * clamp(0.55 + sum / 120, 0.5, 1.6);
    } else if (v.mode === 1) { // a spiral from the deepest C to the highest B
      const n = OCTAVES * PER, A = pitch.amp; let sum = 0; for (let i = -3; i <= n * 3 + 1; i++) { const f = clamp(i / 3, 0, n - 1), k = Math.floor(f), t = f - k, h = A[k] + ((A[Math.min(n - 1, k + 1)]) - A[k]) * t * t * (3 - 2 * t), w = src.L[(b - n * 3 + i) & MASK] * Math.min(1, gain * 0.6), r = 0.75 + (i / 3) / n * 3.35 + h * h * 0.95 + w * h * 0.22, q = i / 3 / PER * TAU - top; sum += h; pen.to(Math.sin(q) * r, Math.cos(q) * r, i >= 0 && i < n * 3 - 2 ? 0.16 + 2.6 * h * h : 0); }
      this.seconds[0] = dt * clamp(1.6 + sum / 40, 1.6, 6);
    } else if (v.mode === 2) { // one turn = two waves of the strongest note, so the ring closes
      const f = pitch.pitch ? hz(pitch.pitch) : 110; let len = rate / f; while (len < 300) len *= 2; const ring = src.L, t0 = this.lock.find(ring, feed.written, len * 1.1, 0, true, 3000), s = t0 >= 0 ? t0 : feed.written - len * 1.1 - 8, n = Math.min(900, Math.max(240, Math.round(len))), st = len / n;
      for (let i = -3; i <= n + 4; i++) { const j = ((i % n) + n) % n; let y = soft(ring, s + j * st); const e = j / n; if (e > 0.92) { const m = (e - 0.92) / 0.08; y += (soft(ring, s + j * st - len) - y) * m * m * (3 - 2 * m); } const r = Math.max(0.05, 2.5 + clamp(y * g * 0.5, -2.4, 2.4)), q = i / n * TAU - top; pen.to(Math.sin(q) * r, Math.cos(q) * r, i >= 0 && i <= n ? 1 : 0); }
      this.seconds[0] = dt * 1.3;
    } else { const c = Math.cos(top) * Math.SQRT1_2 * g * 0.8, s = Math.sin(top) * Math.SQRT1_2 * g * 0.8; across(pen, src, a, b, -c - s, c - s, c - s, c + s); this.seconds[0] = pen.lit ? (b - a) / rate * 1.2 : 0; }
  }
}
export const build = (ctx) => new NoteScope(ctx);
