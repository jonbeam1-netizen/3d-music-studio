// Scope 2, "Tidewater": the big blue bench scope with two inputs. Everything is measured in squares:
// how loud one square is (PER SQUARE) and how long one square is (TIME PER SQUARE).
import { Machine, LISTEN, LONG, TEST, XY, hz, noteOf, scaleTex } from './machine.js';
import { Screen } from '../gear/parts.js';
import { box, feet, frame, handle, screw, tail } from './case.js';
import { Edge, Lock, across, run } from './sweep.js';
import { PICTURES, PICTURE_NAMES, noteFor } from './tones.js';
import { clamp } from '../core/util.js';

export const info = { id: 'scopeBlue', name: 'big blue scope', short: 'Big blue scope' };
const W = 0.80, D = 0.42, LIFT = 0.030, TILT = 0.10, DEPTH = 0.40, VIEW = [5.4, 4.4], SQ = 0.0242, GX = -0.2465, GZ = -0.0690;
const INK = '#2b2622', C1 = '#d9704a', C2 = '#2f8f8a', SAND = '#7b7264';
export const PER = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1], TIME = [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];
const SHAPES = ['sine', 'triangle', 'saw', 'square', 'chord', 'fifth', 'star', 'robot', 'box', null], NAMES = Array.from({ length: 73 }, (_, i) => noteOf(i + 24));
const long = LONG, SIDES = ['L', 'MIX', 'R'];
const A = -0.0170, Bx = 0.1190, TX = 0.2880; // middles of the three columns

const channel = (n, x, cap) => [
  { id: 'per' + n, x, z: -0.1180, s: 0, label: 'LOUD PER SQUARE', h: 0.0070, steps: PER.map(String), words: ['.01', '.02', '.05', '.1', '.2', '.5', '1'], def: 4, cap, tip: `Input ${n}: how loud one square is. Smaller number = taller wave` },
  { id: 'pos' + n, x: x - 0.034, z: -0.0350, s: 2, label: 'UP / DOWN', h: 0.0066, min: -4, max: 4, def: 0, cap, tip: `Moves wave ${n} up or down` },
  { id: 'side' + n, x: x + 0.034, z: -0.0350, s: 2, label: 'SIDE', h: 0.0066, steps: SIDES, long: ['left', 'both mixed', 'right'], def: 1, cap, tip: `Which speaker side input ${n} hears` },
  { id: 'src' + n, x, z: 0.0375, s: 1, label: 'LISTEN TO', h: 0.0076, steps: LISTEN, long, def: 0, cap, tip: `What goes into input ${n}` },
];
const dials = [...channel(1, A, '#e9946f'), ...channel(2, Bx, '#6cc0b8'),
  { id: 'time', x: TX - 0.042, z: -0.1130, s: 3, label: 'TIME PER SQUARE (MS)', h: 0.0070, steps: TIME.map(String), words: ['.02', '.05', '.1', '.2', '.5', '1', '2', '5', '10', '20', '50'], def: 5, tip: 'How long one square is, in thousandths of a second' },
  { id: 'fine', x: TX + 0.0330, z: -0.1400, s: 2, label: 'FINE', h: 0.0058, def: 0, tip: 'Squeezes the time a little, up to 2.5 times' },
  { id: 'across', x: TX + 0.0770, z: -0.1400, s: 2, label: 'LEFT / RIGHT', h: 0.0058, min: -5, max: 5, def: 0, tip: 'Moves the picture sideways' },
  { id: 'level', x: TX - 0.074, z: 0.0050, s: 1, label: 'LEVEL', h: 0.0076, min: -4, max: 4, def: 0, tip: 'The height the wave must pass to start the picture. The mark on the left edge shows it' },
  { id: 'tone', x: TX - 0.0790, z: 0.1120, s: 2, label: 'PITCH', h: 0.0066, steps: NAMES, plain: true, def: 45, tip: 'Pitch of the test tone', show: (v) => noteOf(v + 24) + ', ' + hz(v + 24).toFixed(0) + ' times a second' },
  { id: 'shape', x: TX - 0.0060, z: 0.1100, s: 1, label: 'SHAPE', h: 0.0066, steps: ['SINE', 'TRIANGLE', 'SAW', 'SQUARE', 'CHORD', 'FIFTH', 'STAR', 'ROBOT', 'BOX', 'PICTURES'], words: ['SINE', 'TRI', 'SAW', 'SQR', 'CHORD', '5TH', 'STAR', 'ROBOT', 'BOX', 'PICS'], th: 0.0052, out: 2.0, rise: { 4: -0.0022, 5: -0.0010 }, shift: { 4: -0.0030, 5: 0.0030, 7: 0.0050 }, def: 0, tip: 'Waves, two notes at once, or pictures for X-Y. PICS: the PICTURES key picks which' },
  { id: 'bright', x: -0.3600, z: 0.1140, s: 1, label: 'BRIGHT', h: 0.0076, def: 0.5, tip: 'How strong the beam is' },
  { id: 'sharp', x: -0.2850, z: 0.1140, s: 1, label: 'FOCUS', h: 0.0076, def: 0.5, old: ['focus', 0.85], tip: 'Left: soft and puffy. Right: thinner and finer, down to a hair. Double click: as it was' },
  { id: 'after', x: -0.2100, z: 0.1140, s: 1, label: 'AFTERGLOW', h: 0.0076, def: 0.22, tip: 'How long the light stays on the glass' },
  { id: 'light', x: -0.1350, z: 0.1140, s: 1, label: 'SCALE LIGHT', h: 0.0076, def: 0.5, tip: 'The lamp behind the squares' },
];
const KW = 0.0500, keys = [
  ...['1', '2', 'BOTH', 'ADDED', 'X - Y'].map((text, i) => ({ id: 'show' + i, x: -0.0590 + i * 0.0550, z: 0.1080, w: KW, d: 0.0190, text, kind: 'pick', of: 'show', is: i, c: i === 0 ? '#ff9a6a' : i === 1 ? '#5fd6cb' : '#8fd8ff', tip: ['Only input 1', 'Only input 2', 'Both waves', 'Both added into one wave', 'Input 1 sideways, input 2 up: loops and pictures'][i] })),
  { id: 'inv1', x: A, z: 0.0790 + 0.0065, w: KW, d: 0.0150, text: 'FLIP 1', kind: 'toggle', c: '#ff9a6a', tip: 'Turns wave 1 upside down' }, { id: 'inv2', x: Bx, z: 0.0855, w: KW, d: 0.0150, text: 'FLIP 2', kind: 'toggle', c: '#5fd6cb', tip: 'Turns wave 2 upside down' },
  { id: 'times10', x: TX + 0.060, z: -0.0850, w: 0.0680, d: 0.0190, text: 'ZOOM x10', kind: 'toggle', c: '#ffd27a', tip: 'Looks ten times closer at the middle' },
  { id: 'rise', x: TX - 0.012, z: -0.0110, w: KW, d: 0.0165, text: 'RISING', kind: 'pick', of: 'slope', is: 0, c: '#ffd27a', tip: 'Start where the wave goes up' }, { id: 'fall', x: TX + 0.042, z: -0.0110, w: KW, d: 0.0165, text: 'FALLING', kind: 'pick', of: 'slope', is: 1, c: '#ffd27a', tip: 'Start where the wave goes down' },
  { id: 'by1', x: TX - 0.012, z: 0.0095, w: KW, d: 0.0165, text: 'BY 1', kind: 'pick', of: 'by', is: 0, c: '#ff9a6a', tip: 'Input 1 holds the picture still' }, { id: 'by2', x: TX + 0.042, z: 0.0095, w: KW, d: 0.0165, text: 'BY 2', kind: 'pick', of: 'by', is: 1, c: '#5fd6cb', tip: 'Input 2 holds the picture still' },
  { id: 'auto', x: TX - 0.0185, z: 0.0305, w: 0.0370, d: 0.0170, text: 'AUTO', kind: 'pick', of: 'mode', is: 0, c: '#a9e86a', tip: 'Always shows something' }, { id: 'normal', x: TX + 0.0225, z: 0.0305, w: 0.0370, d: 0.0170, text: 'WAIT', kind: 'pick', of: 'mode', is: 1, c: '#a9e86a', tip: 'Dark until the wave passes the level' }, { id: 'single', x: TX + 0.0635, z: 0.0305, w: 0.0370, d: 0.0170, text: 'ONCE', kind: 'push', of: 'mode', is: 2, c: '#ff8a5a', tip: 'Catches one wave and keeps it. Press again for the next one' },
  { id: 'hear', x: TX + 0.072, z: 0.1000, w: 0.0620, d: 0.0190, text: 'HEAR IT', kind: 'toggle', c: '#ff9d4a', tip: 'Plays the test tone out loud' }, { id: 'find', x: TX + 0.072, z: 0.1260, w: 0.0620, d: 0.0190, text: 'FIND BEAM', kind: 'push', c: '#8fd8ff', tip: 'Hold it: squeezes everything onto the glass so you see where the beam went' },
];
const V = { ...Object.fromEntries(dials.map((d) => [d.id, d.def])), show: 0, inv1: 0, inv2: 0, times10: 0, slope: 0, by: 0, mode: 0, hear: 0, pic: 1 };
const views = [
  { name: 'THE WAVE', tip: 'All the music, 2 thousandths of a second for each square', params: { ...V, time: 6 } },
  { name: 'L AND R', tip: 'Left on top, right below', params: { ...V, show: 2, side1: 0, side2: 2, pos1: 2, pos2: -2, per1: 5, per2: 5, time: 6 } },
  { name: 'SLOW DRUMS', tip: 'Long enough to see whole drum hits pass', params: { ...V, time: 9, after: 0.55, level: 0.5 } },
  { name: 'TEST TONE', tip: 'A plain tone. Turn TIME and LOUD and count the squares', params: { ...V, src1: 7, per1: 4, time: 5, tone: 45 } },
  { name: 'TEST CHORD', tip: 'Three notes at once, held still', params: { ...V, src1: 7, shape: 4, tone: 36, time: 7 } },
  { name: 'STEREO X-Y', tip: 'Left sideways, right up', params: { ...V, show: 4, side1: 0, side2: 2, after: 0.4 } },
  { name: 'PICTURES', tip: 'Drawn with sound, in X-Y. Press again: the next one. HEAR IT plays it', any: ['pic', 'tone', 'hear'], params: { ...V, show: 4, src1: TEST, src2: TEST, side1: 0, side2: 2, shape: 9, pic: 1, tone: 9 }, enter: (g) => pick(g, g.v.pic), again: (g) => pick(g, (g.v.pic + 1) % PICTURES.length) },
  { name: 'GIANT SYNTH', tip: 'SCOPE X on the synth moves the light sideways, SCOPE Y up and down. Try its patches Night Flower, Moon Ring and Wire Globe', params: { ...V, show: 4, src1: XY, src2: XY, side1: 0, side2: 2, after: 0.52, bright: 0.56 } },
];
const pick = (g, i) => { g.values.set('pic', i); g.values.set('tone', noteFor(i)); };

const print = (p) => {
  const col = (x, w, c, t, z0, z1, big = 0.0100) => { p.field(x, (z0 + z1) / 2, w, z1 - z0, 0.008, 'rgba(255,255,255,.20)'); p.field(x, z0 + 0.0090, w, 0.0180, 0.006, c); p.text(t, x, z0 + 0.0092, big, '#fbf2df', { sp: 1.2 }); };
  col(A, 0.130, C1, 'INPUT 1', -0.201, 0.0965); col(Bx, 0.130, C2, 'INPUT 2', -0.201, 0.0965); col(TX, 0.200, '#3c5a78', 'TIME', -0.201, -0.0545); col(TX, 0.200, '#8a6a34', 'TRIGGER: HOLDS IT STILL', -0.0480, 0.0480, 0.0088); col(TX, 0.200, SAND, 'TEST TONE', 0.0545, 0.1505);
  p.field(0.0510, 0.1215, 0.266, 0.0580, 0.008, 'rgba(255,255,255,.20)'); p.text('WHAT TO SHOW', 0.0510, 0.1350, 0.0084, INK);
  p.field(-0.2475, 0.1235, 0.298, 0.0560, 0.008, 'rgba(255,255,255,.20)');
  p.text('TIDEWATER', -0.340, -0.2005, 0.0086, INK, { sp: 4 }); p.text('TWO INPUTS', -0.150, -0.2005, 0.0066, INK, { sp: 2 });
  p.text('STILL', TX + 0.0880, 0.0165, 0.0062, INK, { sp: 0.2 });
};
const scale = () => scaleTex(VIEW, 1024, (s) => {
  for (let i = -5; i <= 5; i++) s.line(i, -4, i, 4, i ? 0.024 : 0.032, i && Math.abs(i) < 5 ? 0.55 : 1); for (let i = -4; i <= 4; i++) s.line(-5, i, 5, i, i ? 0.024 : 0.032, i && Math.abs(i) < 4 ? 0.55 : 1);
  for (let i = -24; i <= 24; i++) if (i % 5) s.line(i / 5, -0.09, i / 5, 0.09, 0.022, 0.9); for (let i = -19; i <= 19; i++) if (i % 5) s.line(-0.09, i / 5, 0.09, i / 5, 0.022, 0.9);
});
function shell(B, at) {
  box(B, at, { W, D, depth: DEPTH, body: '#2f4d63', plate: '#a79d88', metal: '#d7ccb4' });
  B.within(at.p, [at.r, 0, 0], 1, () => { frame(B, GX, GZ, SQ * 10.8, SQ * 8.8, 0.013, 0.0150, '#d9cfb8', '#15161c'); for (const x of [-1, 1]) for (const z of [-1, 1]) { screw(B, GX + x * (SQ * 5.4 + 0.0065), GZ + z * (SQ * 4.4 + 0.0065), 0.0185, 0.0044, '#cfc8b8', x * z); screw(B, x * (W / 2 - 0.0095), z * (D / 2 - 0.0095), 0.0008, 0.0038, '#e2dccd', x + z); } for (const s of [-1, 1]) B.add('satin', cyl2(), { p: [s * (W / 2 + 0.026), -DEPTH * 0.42, 0.02], r: [0, 0, Math.PI / 2], c: '#22303c' }); });
  const top = at.p[1] + D / 2 * Math.cos(TILT) + 0.016; handle(B, top + 0.008, at.p[2] - 0.17, 0.40, '#b9b1a0', '#1f2a33', 0.040); feet(B, W, DEPTH, LIFT); tail(B, 0.2, 0.15, -DEPTH / 2 - 0.035, 0.02, '#d9704a'); tail(B, 0.26, 0.15, -DEPTH / 2 - 0.035, 0.02, '#2f8f8a');
}
import { cyl } from '../core/geo.js';
const cyl2 = () => cyl(0.030, 0.034, 0.020, 26);

export class BlueScope extends Machine {
  constructor(ctx) {
    super({
      info, W, D, lift: LIFT, tilt: TILT, depth: DEPTH, dials, keys, views, print, shell, view: VIEW, pens: 3, source: 'src1', space: 'single', near: 1.80, modes: ['pic'], most: { pic: PICTURES.length - 1 },
      viewKeys: (i) => ({ x: -0.3424 + i * 0.0978, z: 0.1815, w: 0.0930, d: 0.0205 }),
      lamps: [{ id: 'locked', x: TX + 0.0790, z: 0.0040, r: 0.0050, c: '#8dff7a' }],
      knobs: [{ r: 0.0190, h: 0.022, ridges: 20, skirt: '#55504a', ridge: '#3b3732', cap: '#ffffff' }, { r: 0.0142, h: 0.018, ridges: 16, skirt: '#55504a', ridge: '#3b3732', cap: '#ffffff', }, { r: 0.0112, h: 0.016, ridges: 14, skirt: '#55504a', ridge: '#3b3732', cap: '#ffffff' }, { r: 0.0225, h: 0.024, ridges: 26, skirt: '#45413c', ridge: '#2d2a26', cap: '#ffffff', }].map((k) => ({ ...k, tint: '#efe6d2' })),
      colours: { panel: '#cdc3ae', ink: INK, light: 'rgba(255,255,255,.08)', shade: 'rgba(60,40,20,.05)', key: '#efe6cf', on: '#8fd8ff', inkOn: '#1a1614', inkKey: '#3a322a' },
      glass: { x: GX, z: GZ, w: SQ * 10.8, h: SQ * 8.8, y: 0.0030, bulge: 0.0075, round: false, scale, flash: '#59c8ff', tail: '#2f7dff', body: '#17303f', lamp: '#5fc4e8', ink: 0.5, wash: 0.085 },
      hint: 'Drag the knobs, click a selector. 1-8: ways to look. Arrows: what input 1 hears. Space: catch one wave. Esc: walk away',
    }, ctx);
    this.lock = new Lock(); this.edge = new Edge(); this.kept = null; this.keep = { L: new Float32Array(16384), R: new Float32Array(16384), t0: -1 }; this.keep2 = { L: new Float32Array(16384), R: new Float32Array(16384) }; this.t0 = -1; this.heard = 0; this.told = 0; this.lampOn.locked = 0;
    this.window = new Screen(this.panel, 0.288, 0.0200, { px: 3000, color: '#8fdcff', back: '#081017', bright: 1.25 }); this.window.mesh.position.set(GX, 0.0012, 0.0665);
  }
  reset() { this.lock?.forget(); if (this.keep) this.keep.t0 = -1; this.t0 = -1; }
  push(id) { if (id === 'single') { this.values.set('mode', 2); this.keep.t0 = -1; this.lock.forget(); this.t0 = -1; this.armed = true; } }
  lit(id) { return id === 'single' && this.v.mode === 2; }
  update(dt) {
    super.update(dt); const { v } = this; this.gu.light.value = v.light * v.light * 2.6; this.voice(!!v.hear, SHAPES[v.shape] || PICTURES[v.pic], this.testHz ?? hz(v.tone + 24)); this.told -= dt;
    if (this.told < 0) { this.told = 0.2; let f = v.show === 4 ? 0 : (this.lock.freq || 0) * this.feed.rate; if (Math.abs(f - this.heard) > f * 0.004) { this.heard = f; f = 0; } // only a pitch that stays is worth writing down
      const ms = TIME[v.time] / (1 + 1.5 * v.fine) / (v.times10 ? 10 : 1), one = v.show !== 1, two = v.show !== 0, t = +ms.toPrecision(3) + ' ms';
      this.window.show([[one ? '1:  ' + PER[v.per1] : '', 0.02, 0.5, 0.62, 'left', '#ff9f78'], [two ? '2:  ' + PER[v.per2] : '', 0.19, 0.5, 0.62, 'left', '#6fdccf'], v.show === 4 ? [this.loops(0.2), 0.585, 0.5, 0.58] : [t, 0.44, 0.5, 0.62], [f > 20 ? noteOf(69 + 12 * Math.log2(f / 440)) + '  ' + f.toFixed(f < 200 ? 1 : 0) + ' Hz' : this.state || '', 0.98, 0.5, 0.62, 'right', f > 20 ? '#c7f59a' : '#8fdcff']]); }
  }
  /** What X-Y shows, in a word. */
  loops(dt) { const { v } = this; return v.src1 === TEST && v.shape === 9 ? PICTURE_NAMES[v.pic] : v.src1 === XY || v.src2 === XY ? (this.drawn(dt) ? 'GIANT SYNTH' : 'PLUG IN X + Y') : 'LOOPS'; }
  gain(n) { return (this.v['inv' + n] ? -1 : 1) / PER[this.v['per' + n]]; }
  trace(dt) {
    const { v, feed, tube } = this, rate = feed.rate, [p1, p2, p3] = tube.pens; p1.start(); p2.start(); p3.start(); const find = !!this.by.find.held, clip = tube.u.clip.value; this.seconds.fill(0);
    tube.power = 1.7 * Math.pow(18, v.bright - 0.5) * (find ? 2.5 : 1) * (v.bright < 0.02 ? 0 : 1); this.line(0.85, 0.024, 0.15, 0.010); tube.fast = 0.024; tube.slow = 0.035 * Math.pow(100, v.after);
    if (v.src1 === TEST || v.src2 === TEST) this.own.set(SHAPES[v.shape] || PICTURES[v.pic], this.testHz ?? hz(v.tone + 24), 0.6);
    const s1 = this.source(v.src1), s2 = this.source(v.src2), g1 = this.gain(1), g2 = this.gain(2);
    if (v.show === 4) {
      clip.x = -99; clip.y = 99; const a = this.from, b = feed.head, l = [1, 0.5, 0][v.side1], m = [1, 0.5, 0][v.side2]; across(p1, s1, a, b, l * g1, (1 - l) * g1, m * g2, (1 - m) * g2, v.across + v.pos1, v.pos2, s2); this.seconds[0] = p1.lit / rate; this.state = 'X - Y'; this.lampOn.locked = 0;
    } else {
      clip.x = -5; clip.y = 5; const len = TIME[v.time] * 10 / (1 + 1.5 * v.fine) * rate / 1000, zoom = v.times10 ? 10 : 1, dx = 10 / len * zoom, x0 = -5 * zoom + v.across * zoom;
      const by = v.by === 1, bs = by ? s2 : s1, side = by ? v.side2 : v.side1, gb = by ? g2 : g1, pb = by ? v.pos2 : v.pos1, ring = this.trig(bs, side), level = (v.level - pb) / gb, up = (v.slope === 0) === (gb > 0);
      const draw = (a, b, t0, k1 = s1, k2 = s2) => { if (v.show === 0 || v.show === 2) run(p1, k1, v.side1, a, b, t0, dx, x0, g1, v.pos1, -5.05, 5.05); if (v.show === 1 || v.show === 2) run(p2, k2, v.side2, a, b, t0, dx, x0, g2, v.pos2, -5.05, 5.05); if (v.show === 3) run(p1, k1, v.side1, a, b, t0, dx, x0, g1, v.pos1, -5.05, 5.05, k2, v.side2, g2); };
      let on = 0; const visible = len / zoom;
      if (v.mode === 2 && this.keep.t0 >= 0) { draw(this.keep.t0, this.keep.t0 + len, this.keep.t0, this.keep, this.keep2); on = dt; this.state = 'CAUGHT'; this.lampOn.locked = 1; }
      else if (len <= 2600 || (v.mode === 2 && len <= 9000)) { // short: the newest complete sweep that matches the last one, all of it in every picture
        let t0 = this.lock.find(ring, feed.written, len, level, up); const got = t0 >= 0; if (!got && v.mode === 0) { t0 = feed.written - len - 8; this.lock.forget(); }
        if (t0 >= 0) { draw(t0, t0 + len, t0, s1, s2); on = dt; }
        if (got && v.mode === 2) { this.keep.L.set(s1.L); this.keep.R.set(s1.R); this.keep2.L.set(s2.L); this.keep2.R.set(s2.R); this.keep.t0 = t0; }
        this.lampOn.locked = got ? 1 : 0; this.state = got ? '' : v.mode === 0 ? 'FREE' : 'WAITING';
      } else on = this.slow(ring, len, level, up, draw, dt); void visible;
      const both = v.show === 2 ? 0.75 : 1; this.seconds[0] = p1.lit ? on * both : 0; this.seconds[1] = p2.lit ? on * both : 0;
      if (this.touch > 0 && this.touched?.id === 'level' && Math.abs(v.level) < 4.2) { for (let i = -3; i <= 5; i++) p3.to(-5 + clamp(i, 0, 1) * 0.5, v.level, i >= 0 && i <= 1 ? 1 : 0); this.seconds[2] = dt * 0.06; }
    }
    if (find) for (const p of tube.pens) { const a = p.xy; for (let i = 0; i < p.n; i++) { a[i * 2] = 4.4 * Math.tanh(a[i * 2] / 4.4 * 0.8); a[i * 2 + 1] = 3.5 * Math.tanh(a[i * 2 + 1] / 3.5 * 0.8); } }
  }
  /** The trigger's own ear: mixes both sides only when it has to. */
  trig(src, side) {
    if (side !== 1) return side ? src.R : src.L; const m = this.mix ??= new Float32Array(16384), { L, R } = src, to = this.feed.written; let from = Math.max(this.mixAt || 0, to - 16384); if (this.mixOf !== src) { from = to - 16384; this.mixOf = src; }
    for (let i = from; i < to; i++) m[i & 16383] = (L[i & 16383] + R[i & 16383]) * 0.5; this.mixAt = to; return m;
  }
  /** Long sweeps: the dot really travels, at the speed of the sound. */
  slow(ring, len, level, up, draw, dt) {
    const { feed, edge, v } = this, a = this.from, b = feed.head, was = this.t0; edge.size(ring, b - 4096, b); let t = 0; if (was >= 0 && was + len < a - 9000) this.t0 = -1; if (this.t0 < 0) { this.t0 = -1; this.seek ??= a; if (this.seek < a - 9000 || this.seek > b) this.seek = a; }
    for (let i = 0; i < 6; i++) {
      if (this.t0 >= 0) { const end = this.t0 + len, from = Math.max(a, Math.floor(this.t0)), to = Math.min(b, end); if (to > from) { draw(from, to, this.t0); t += (to - from) / feed.rate; } if (end > b) break; this.t0 = -1; this.seek = end; this.since = end; edge.armed = false; }
      const x = edge.swing > 1e-4 ? edge.next(ring, this.seek, b, level, up) : -1; if (x >= 0) { this.t0 = x; this.hit = true; continue; } this.seek = b; this.since ??= b; if (v.mode === 0 && b - this.since > feed.rate * 0.15) { this.t0 = b; this.hit = false; } break;
    }
    this.lampOn.locked = this.t0 >= 0 && this.hit ? 1 : 0; this.lock.freq = 0; this.state = this.t0 >= 0 ? (this.hit ? 'LOCKED' : 'FREE') : 'WAITING'; void dt; return t;
  }
}
export const build = (ctx) => new BlueScope(ctx);
