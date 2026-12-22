// Scope 1, "Porthole": the round green one. Old-school: the sweep runs free, and you catch the wave with
// SWEEP, FINE and SYNC. Turned sideways it draws loops against its own tone, or pictures made of sound.
import { Machine, LISTEN, LONG, TEST, XY, hz, noteOf, scaleTex } from './machine.js';
import { Screen } from '../gear/parts.js';
import { box, feet, handle, hood, screw, tail } from './case.js';
import { Edge, across, run } from './sweep.js';
import { MASK } from './feed.js';
import { PICTURES, PICTURE_NAMES, noteFor } from './tones.js';

export const info = { id: 'scopeRound', name: 'round green scope', short: 'Round green scope' };
const W = 0.46, D = 0.54, LIFT = 0.028, TILT = 0.14, DEPTH = 0.36, VIEW = 5.35, GR = 0.094, GZ = -0.142;
const INK = '#2a2320';
const X = [-0.168, -0.056, 0.056, 0.168], ROW = [0.028, 0.115, 0.1965], SIDE = 0.183, SY = [-0.226, -0.143, -0.060];
const SPEEDS = [10, 30, 100, 300, 1000, 3000];
const NAMES = Array.from({ length: 73 }, (_, i) => noteOf(i + 24));

const dials = [
  { id: 'bright', x: -SIDE, z: SY[0], s: 1, label: 'BRIGHT', def: 0.5, tip: 'How strong the beam is' },
  { id: 'updown', x: -SIDE, z: SY[1], s: 1, label: 'UP / DOWN', min: -5, max: 5, def: 0, tip: 'Moves the picture up or down' },
  { id: 'light', x: -SIDE, z: SY[2], s: 1, label: 'SCALE LIGHT', def: 0.45, tip: 'The little lamp behind the squares' },
  { id: 'sharp', x: SIDE, z: SY[0], s: 1, label: 'FOCUS', def: 0.5, old: ['focus', 0.8], tip: 'Left: soft and puffy. Right: thinner and finer, down to a hair. Double click: as it was' },
  { id: 'across', x: SIDE, z: SY[1], s: 1, label: 'LEFT / RIGHT', min: -5, max: 5, def: 0, tip: 'Moves the picture sideways' },
  { id: 'after', x: SIDE, z: SY[2], s: 1, label: 'AFTERGLOW', def: 0.35, tip: 'How long the light stays on the glass' },
  { id: 'height', x: X[0], z: ROW[0], s: 0, label: 'HEIGHT', def: 0.5, cap: '#ffffff', tip: 'Makes the wave taller' },
  { id: 'source', x: X[1], z: ROW[0], s: 0, label: 'LISTEN TO', steps: LISTEN, long: LONG, def: 0, tip: 'What you look at. With a drawing: what it dances to (TEST = it stays calm)' },
  { id: 'sweep', x: X[2], z: ROW[0], s: 0, label: 'SWEEPS A SECOND', h: 0.0074, steps: ['10', '30', '100', '300', '1000', '3000'], words: ['10', '30', '100', '300', '1K', '3K'], def: 2, tip: 'How often the dot runs across: fast shows short waves' },
  { id: 'width', x: X[3], z: ROW[0], s: 0, label: 'WIDTH', def: 0.5, tip: 'Makes the picture wider' },
  { id: 'sync', x: X[0], z: ROW[1], s: 0, label: 'SYNC', def: 0.8, ends: ['FREE', 'HOLD'], tip: 'Turn up to catch the wave, down to let it run' },
  { id: 'fine', x: X[1], z: ROW[1], s: 0, label: 'SWEEP FINE', def: 0.4, tip: 'Between two sweep speeds: hunt until the wave stands still' },
  { id: 'side', x: X[2], z: ROW[1], s: 0, label: 'SIDEWAYS', steps: ['SWEEP', 'TONE', 'L + R', 'DRAW'], long: ['the sweep', 'own tone makes loops', 'left against right', 'draw a picture'], def: 0, tip: 'What moves the dot sideways' },
  { id: 'phase', x: X[3], z: ROW[1], s: 0, label: 'PHASING', min: -0.5, max: 0.5, def: 0, tip: 'Shifts the wave, opens the loop, turns the drawing' },
  { id: 'tone', x: X[0], z: ROW[2], s: 1, label: 'OWN TONE', min: 0, steps: NAMES, plain: true, def: 33, tip: 'Pitch of the built-in tone, note by note', show: (v) => noteOf(v + 24) },
  { id: 'cents', x: X[1] - 0.012, z: ROW[2], s: 1, label: 'FINE TUNE', min: -1, max: 1, def: 0, gear: 0.4, tip: 'A hair higher or lower: the loops start to turn' },
  { id: 'draw', x: X[2] - 0.018, z: ROW[2], s: 1, label: 'DRAWING', steps: PICTURE_NAMES, plain: true, marks: PICTURES.length - 1, def: 1, show: (v) => PICTURE_NAMES[v].toLowerCase(), tip: 'A picture made of sound, for SIDEWAYS on DRAW. The PICTURES key goes through them' },
];
const V = { bright: 0.5, updown: 0, light: 0.45, sharp: 0.5, across: 0, after: 0.35, height: 0.5, source: 0, sweep: 2, width: 0.5, sync: 0.8, fine: 0.4, side: 0, phase: 0, tone: 33, cents: 0, draw: 1, hear: 0 };
const views = [
  { name: 'WAVE', tip: 'The music as a wave', params: { ...V } },
  { name: 'CATCH IT', tip: 'The wave runs away. Hunt with SWEEP FINE, hold it with SYNC', params: { ...V, source: 7, sync: 0, sweep: 1, fine: 0.09, after: 0.2 } },
  { name: 'LOOPS', tip: 'Test tone against own tone. Turn OWN TONE and FINE TUNE', params: { ...V, source: 7, side: 1, tone: 28, cents: 0, phase: 0.12, after: 0.45, height: 0.505, width: 0.505 } },
  { name: 'L AND R', tip: 'Left against right of the music', params: { ...V, side: 2, height: 0.55, width: 0.55, after: 0.5 } },
  { name: 'PICTURES', tip: 'Drawn with sound, dancing to the music. Press again: the next one. HEAR IT plays it', any: ['draw', 'tone', 'cents', 'phase', 'source', 'hear'], params: { ...V, side: 3, after: 0.3, height: 0.52, width: 0.52 }, enter: (g) => pick(g, g.v.draw), again: (g) => pick(g, (g.v.draw + 1) % PICTURES.length) },
  { name: 'GIANT SYNTH', tip: 'SCOPE X on the synth moves the light sideways, SCOPE Y up and down. Try its patches Night Flower, Moon Ring and Wire Globe', params: { ...V, source: XY, side: 2, height: 0.48, width: 0.48, after: 0.62, bright: 0.58 } },
];

const pick = (g, i) => { g.values.set('draw', i); g.values.set('tone', noteFor(i)); g.values.set('cents', 0); };

const print = (p) => {
  p.field(0, 0.0770, W - 0.022, 0.178, 0.010, 'rgba(255,255,255,.13)'); p.field(-0.053, ROW[2] + 0.007, 0.330, 0.068, 0.008, 'rgba(66,96,74,.30)'); p.field(0.170, ROW[2] + 0.007, 0.098, 0.068, 0.008, 'rgba(66,96,74,.30)');
  p.line(-0.215, 0.0755, 0.215, 0.0755, 'rgba(42,35,32,.35)', 0.0008);
  p.text('PORTHOLE', 0, -0.0165, 0.0100, INK, { sp: 5 });
};
const scale = () => scaleTex([VIEW, VIEW], 1024, (s) => {
  for (let i = -4; i <= 4; i++) { const e = Math.sqrt(25 - i * i), o = i ? 0.50 : 1, t = i ? 0.028 : 0.040; s.line(i, -e, i, e, t, o); s.line(-e, i, e, i, t, o); }
  for (let i = -24; i <= 24; i++) { const l = i % 5 ? 0.09 : 0.16; s.line(i / 5, -l, i / 5, l, 0.026, 0.9); s.line(-l, i / 5, l, i / 5, 0.026, 0.9); } s.circle(0, 0, 5, 0.05, 1);
});
function shell(B, at) {
  box(B, at, { W, D, depth: DEPTH, body: '#4d6656', plate: '#8f8878', metal: '#c7bda6', mat: 'satin' });
  B.within(at.p, [at.r, 0, 0], 1, () => { hood(B, 0, GZ, GR, 0.118, 0.026); for (const x of [-1, 1]) for (const z of [-1, 1]) screw(B, x * (W / 2 - 0.010), z * (D / 2 - 0.010), 0.0008, 0.0040, '#e2dccd', x + z); });
  const top = at.p[1] + D / 2 * Math.cos(TILT) + 0.014; handle(B, top + 0.012, at.p[2] - 0.155, 0.22, '#8d877a', '#3a2a22'); feet(B, W, DEPTH, LIFT); tail(B, 0.12, 0.16, -DEPTH / 2 - 0.03, 0.02, '#c4622f');
}

export class RoundScope extends Machine {
  constructor(ctx) {
    super({
      info, W, D, lift: LIFT, tilt: TILT, depth: DEPTH, dials, views, print, shell, view: [VIEW, VIEW], source: 'source', space: 'hear',
      keys: [{ id: 'hear', x: 0.172, z: ROW[2] + 0.018, w: 0.070, d: 0.0185, text: 'HEAR IT', kind: 'toggle', c: '#ff9d4a', tip: 'Plays the own tone or drawing out loud' }],
      viewKeys: (i) => ({ x: -0.1825 + i * 0.073, z: 0.2525, w: 0.068, d: 0.0170 }),
      knobs: [{ pointer: true, r: 0.0185, h: 0.026 }, { r: 0.0135, h: 0.017, ridges: 16, skirt: '#1b191c', ridge: '#0d0c0e', cap: '#3a363a', mark: '#fff4d8', side: '#fff4d8' }],
      colours: { panel: '#c6bda6', ink: INK, light: 'rgba(255,255,255,.10)', shade: 'rgba(60,40,20,.05)', key: '#5b5248', on: '#a9e86a', inkOn: '#15220c', inkKey: '#f3ead6' },
      glass: { x: 0, z: GZ, w: GR * 2.03, h: GR * 2.03, y: 0.0035, bulge: 0.011, round: true, scale, flash: '#4dff6a', tail: '#1fc64a', body: '#23352a', lamp: '#7fe06a', ink: 0.55, wash: 0.075 },
      hint: 'Drag the knobs, click a selector. 1-6: ways to look. Left and right arrow: what to listen to. Space: hear it. Esc: walk away',
    }, ctx);
    this.edge = new Edge(); this.beat = 0; this.t0 = 0; this.until = 0; this.old = '';
    this.window = new Screen(this.panel, 0.078, 0.0190, { px: 4200, color: '#a9f07a', back: '#0b120b', bright: 1.3 }); this.window.mesh.position.set(0.170, 0.0012, ROW[2] - 0.0085);
  }
  update(dt) {
    super.update(dt); const { v } = this; this.freq = hz(v.tone + 24 + v.cents); this.gu.light.value = v.light * v.light * 2.6;
    const pitch = this.touch > 0 && (this.touched?.id === 'tone' || this.touched?.id === 'cents'), says = pitch ? '' : v.side === 3 ? PICTURE_NAMES[v.draw] : v.side === 2 && v.source === XY ? (this.drawn(dt) ? 'X AND Y' : 'PLUG IN X + Y') : '', key = says || noteOf(v.tone + 24) + '|' + this.freq.toFixed(this.freq < 100 ? 1 : 0);
    if (key !== this.old) { this.old = key; const [n, f] = key.split('|'); this.window.show(f ? [[n, 0.24, 0.5, 0.78], [f + ' Hz', 0.66, 0.5, 0.56]] : [[n, 0.5, 0.5, 0.56]]); }
    this.voice(!!v.hear, v.side === 3 ? PICTURES[v.draw] : 'sine', this.freq);
  }
  trace(dt) {
    const { v, feed, tube } = this, pen = tube.pens[0].start(), a = this.from, b = feed.head, rate = feed.rate, gy = 0.375 * Math.pow(256, v.height), gx = 0.375 * Math.pow(256, v.width);
    tube.power = 2.2 * Math.pow(18, v.bright - 0.5) * (v.bright < 0.02 ? 0 : 1); this.line(0.8, 0.026, 0.16, 0.012); tube.fast = 0.030; tube.slow = 0.05 * Math.pow(90, v.after);
    const clip = tube.u.clip.value, sweep = v.side === 0; clip.x = sweep ? -5.3 : -99; clip.y = sweep ? 5.3 : 99;
    if (sweep) { if (v.source === TEST) this.own.set('sine', 110, 0.6); this.sweeps(pen, this.source(v.source), a, b, rate, gy); }
    else if (v.side === 1) { const src = v.source === TEST ? this.test(rate) : this.source(v.source); this.own.set('sine', this.freq, 0.6, v.phase).fill(); across(pen, this.own, a, b, 0, gx, 0.5 * gy, 0.5 * gy, v.across, v.updown, src); }
    else if (v.side === 2) { if (v.source === TEST) this.own.set('sides', 110, 0.6); const xy = v.source === XY ? 1 : 0; across(pen, this.source(v.source), a, b, xy * gx, (1 - xy) * gx, (1 - xy) * gy, xy * gy, v.across, v.updown); } // music: right sideways, left up; the synth: SCOPE X sideways, Y up
    else { this.own.set(PICTURES[v.draw], this.freq, 0.6).fill(); const q = v.phase * Math.PI * 2, c = Math.cos(q), s = Math.sin(q); if (v.source === TEST) across(pen, this.own, a, b, c * gx, s * gx, -s * gy, c * gy, v.across, v.updown); else this.dance(pen, this.source(v.source), a, b, c * gx, s * gx, -s * gy, c * gy); }
    this.seconds[0] = pen.lit ? (b - a) / rate : 0;
  }
  /** A drawing that hears the music: it grows with every beat, and its line shakes with the sound itself. */
  dance(pen, music, a, b, xl, xr, yl, yr) {
    const from = Math.floor(a), to = Math.floor(b), { v } = this, { L, R } = this.own, A = music.L, B = music.R; if (to <= from) return; let e = 0; for (let k = from; k < to; k++) { const i = k & MASK; e += A[i] * A[i] + B[i] * B[i]; }
    const loud = Math.min(1, 1.6 * Math.sqrt(e / (2 * (to - from)))), was = this.beat; this.beat += (loud - was) * (1 - Math.exp(-(to - from) / this.feed.rate / (loud > was ? 0.02 : 0.16))); const up = (this.beat - was) / (to - from);
    for (let k = from - 3; k <= to + 4; k++) { const i = k & MASK, g = 0.88 + 0.32 * (was + up * (k - from)) + 0.07 * Math.max(-1, Math.min(1, A[i] + B[i])); pen.to((L[i] * xl + R[i] * xr) * g + v.across, (L[i] * yl + R[i] * yr) * g + v.updown, k >= from && k <= to ? 1 : 0); }
  }
  /** The plain tone that LOOPS compares with: a second one, so the own tone stays free. */
  test() { if (!this.second) { const S = this.own.constructor; this.second = new S(this.feed); } return this.second.set('sine', 110, 0.6).fill(); }
  sweeps(pen, src, a, b, rate, gy) { // the dot runs across again and again; SYNC lets it wait for the wave
    const { v, edge } = this, len = rate / (SPEEDS[v.sweep] * Math.pow(10 / 3, v.fine)), wide = 0.25 * Math.pow(16, v.width), dx = 10 / len * wide, x0 = -5 * wide + v.across + v.phase * 10 * wide, wait = v.sync < 0.03 ? 0 : v.sync * Math.max(len * 1.2, 1400), ring = src.L;
    if (wait) edge.size(ring, Math.floor(a) - 1200, Math.floor(b)); let n = 0; if (this.t0 + len < a - 20000 || this.t0 > b) { this.t0 = a; this.until = 0; }
    const most = 26, skip = Math.max(0, Math.floor((b - a) / len) - most);
    while (n++ < 400) {
      const end = this.t0 + len; if (!this.until) { const from = Math.max(a, this.t0), to = Math.min(b, end); if (to > from && n > skip) run(pen, src, 1, from, to, this.t0, dx, x0, gy, v.updown, -5.3, 5.3); if (end > b) break; this.until = end; edge.armed = false; edge.seek = end; }
      if (!wait || edge.swing * gy < 0.05) { this.t0 = this.until; this.until = 0; continue; }
      const stop = this.until + wait, x = edge.next(ring, edge.seek, Math.min(Math.floor(b), stop), 0, true); if (x >= 0) { this.t0 = x; this.until = 0; } else if (stop <= b) { this.t0 = stop; this.until = 0; } else { edge.seek = Math.floor(b); break; }
    }
  }
}
export const build = (ctx) => new RoundScope(ctx);
