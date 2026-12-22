// Gear 11: hexagon drum pads. Our own design: eight sherbet-coloured rubber hexagons fitted together
// like a honeycomb on a chrome rack, and a pale desk box in front with everything there is to turn.
// The robot takes two sticks and hits them, and plays the running beat along with you.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, lathe, rbox, rod, tube } from '../core/geo.js';
import { clamp, damp } from '../core/util.js';
import { gripFor } from '../robot/sticks.js';
import { padName } from '../sound/gear/hexpads.js';
import { HEX_SETS, HEX_SOUNDS, NEW_GEAR } from '../sound/gear/newGear.js';
import { Many, Screen, Values, face, knobGeo, once, printed, words } from './parts.js';
import { Kit, assemble, cap } from './kit.js';
import { Front, sheetOf, slope, wedge } from './front.js';
import { Shelf } from './keyboard.js';
import { SEMI_WORDS, cellOf, rowsOf } from './patterns.js';
import { Beats, STEP_CODES as CODES } from './beats.js';

export const info = { id: 'hexpads', name: 'hexagon drum pads', short: 'Hexagon drum pads, hit with sticks' };
const G = NEW_GEAR.hexpads, SOUNDS = G.sounds, N = 8, IDS = Array.from({ length: N }, (_, i) => 'p' + (i + 1));

const W = 1.100, PW = 1.056, PD = 0.288, LEAN = 0.36, LOW = { y: 0.038, z: 0.292 }, AT = slope(LOW, LEAN, PD), CASE = '#b9b4cb', NIGHT = '#1d1e2b', INK = '#eef0fb', CHROME = '#d5d9e2';
const HUE = ['#5fc0a3', '#ee9160', '#a78ae0', '#e3bd4e', '#6ea8e6', '#e87c9c', '#a0cb5e', '#dc94c0'], DEEP = ['#1f8a70', '#c55f2a', '#7454c9', '#a98312', '#2f74bd', '#c23f69', '#5f8f1f', '#b04c86'];
// the honeycomb: where pads 1 to 8 hang (left and right as they sound), and the letters that hit them
const R = 0.0900, RACK = { y: 0.330, z: -0.112, tilt: 0.92 }, PLACE = [[-0.1245, 0.0720], [0.0415, 0.0720], [-0.2075, -0.0720], [-0.0415, -0.0720], [0.1245, -0.0720], [0.2905, -0.0720], [-0.2905, 0.0720], [0.2075, 0.0720]], KEY = ['KeyS', 'KeyD', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyA', 'KeyF'];
const Z = { head: -0.1275, a: -0.0920, b: -0.0340, step: 0.0440, sign: 0.0850, low: 0.1185 }, stepX = (i) => -0.5005 + i * 0.0485 + (i >> 2) * 0.0085;
const ax = (i) => -0.3680 + i * 0.0510, tx = (i) => -0.0890 + i * 0.0545, FIELD = ['tune', 'fall', 'length', 'snap', 'level'], JOBS = ['kick', 'snare', 'extra', 'extra', 'extra', 'extra', 'hat', 'extra'];

const F = new Front(G.knobs, { ink: INK, words: 0.0095, r: 0.0138 });
F.head('SET', -0.5190, -0.3980, Z.head, '#d9cdf5').head('ALL PADS', -0.3910, -0.1390, Z.head, '#bfe6da').head('THIS PAD', -0.1290, 0.1600, Z.head, '#ffcfae').head('THE BEAT', 0.1700, 0.5190, Z.head, '#cfe0fb');
F.choice('set', -0.4585, Z.a + 0.0060, 0.1210, { text: '', color: '#e6dcfa' });
['tune', 'fall', 'length', 'snap', 'volume'].forEach((id, i) => F.knob(id, ax(i), Z.a, { color: '#c9eee3' })); ['touch', 'edge', 'drive', 'wide'].forEach((id, i) => F.knob(id, ax(i), Z.b, { color: '#c9eee3' }));
F.choice('pad1.sound', -0.0350, Z.a + 0.0150, 0.1660, { d: 0.0280, with: { id: 'pad.sound' } }); FIELD.forEach((f, i) => F.knob('pad1.' + f, tx(i), Z.b, { with: { id: 'pad.' + f } }));
// Our own beats for eight pads: 1 is always a kick, 2 a snare or something like it, 3 to 6 fall from high to low, 7 and 8 are extras.
export const BEATS = [
  { name: 'Down The Stairs', rows: { p1: 'X.....x...x.....', p2: '....X.......X...', p3: '.............xx.', p4: '...............x', p7: 'x...............' } },
  { name: 'Eight Arms', rows: { p1: 'X..x..x.X..x..x.', p2: '....X.......X..x', p3: '..x.............', p4: '......x.........', p5: '..........x.....', p6: '..............x.', p7: '........x.......' } },
  { name: 'Neon Highway', rows: { p1: 'X...X...X...X...', p2: '....X.......X...', p7: 'x.x.x.x.x.x.x.x.', p5: '..............x.', p6: '...............x' } },
  { name: 'Rowing Boat', rows: { p1: 'X.......X.......', p2: '....X.......X...', p5: '..x..x....x..x..', p6: '......x.......x.', p8: '............x...' } },
  { name: 'Woodpecker Lunch', rows: { p1: 'X...x...X...x...', p3: 'x.xx..x.x.xx..x.', p4: '...x.x.....x.x..', p2: '....X.......X..f' } },
  { name: 'Giant On Tiptoe', rows: { p1: 'X.........X.....', p6: '...x...x........', p5: '............x.x.', p2: '........X.......', p7: '..x...x...x...x.' } },
  { name: 'Broken Robot Arm', rows: { p1: 'X..x....x.X.....', p2: '....X..x....X...', p8: '..f...........f.', p4: '.x.......x......', p3: '......x.......x.' } },
  { name: 'Parade At Noon', rows: { p1: 'X...X...X...X.x.', p2: 'x.xxX.xxx.xxX.ff', p7: '..x...x...x...x.' } },
];
export const second = { params: SOUNDS[5].params, pattern: { slots: [rowsOf(BEATS[2], IDS)] } };

const print = () => printed(PW, PD, (p) => {
  p.x.fillStyle = NIGHT; p.x.fillRect(0, 0, 4096, 4096); p.grain(8000, 'rgba(255,255,255,.025)', 'rgba(0,0,0,.10)');
  F.print(p); const line = 'rgba(238,240,251,.26)'; for (const x of [-0.3945, -0.1340, 0.1650]) p.line(x, -0.1360, x, 0.0020, line, 0.0012); p.line(-0.5190, 0.0060, 0.5190, 0.0060, line, 0.0012);
  p.ticks(0.3850, -0.0830, 0.0268, 20, INK, { big: 5, len: 0.0022, more: 0.0014 }); p.text('TEMPO', 0.3850, -0.0415, 0.0095, INK); for (const [t, x] of [['SWING', 0.4470], ['ACCENT', 0.4960]]) { p.ticks(x, Z.a, 0.0166, 10, INK, { big: 5, len: 0.0022, more: 0.0014, t: 0.0008 }); p.text(t, x, Z.a + 0.0258, 0.0095, INK, { sp: 0.1 }); }
  for (let i = 0; i < 16; i++) { p.field(stepX(i), Z.sign, 0.0225, 0.0185, 0.0040, '#0d0e18'); p.text(CODES[i].slice(-1), stepX(i), Z.sign, 0.0118, INK); }
  p.text('BEAT', 0.4000, -0.0190, 0.0098, INK); p.text('THE KEYS WRITE', 0.4090, 0.0240, 0.0098, INK); p.text('HIT HARDER', 0.4090, 0.0905, 0.0098, INK); p.field(0.4090, 0.1155, 0.1880, 0.0060, 0.003, 'rgba(0,0,0,.65)'); for (let i = 0; i <= 8; i++) p.line(0.4090 + (i / 8 - 0.5) * 0.1700, 0.1240, 0.4090 + (i / 8 - 0.5) * 0.1700, 0.1240 + (i % 4 ? 0.0030 : 0.0055), INK, 0.0009); p.text('SOFT', 0.3050, 0.1155, 0.0090, INK, { sp: 0 }); p.text('HARD', 0.5095, 0.1155, 0.0084, INK, { sp: 0 });
});

/** A six-sided shape, a corner to the back and a flat side to each neighbour. */
const hex = (pts) => { const g = lathe(pts, 6).toNonIndexed(); g.computeVertexNormals(); return g; };
const inRack = (x, z, y = 0) => { const c = Math.cos(RACK.tilt), s = Math.sin(RACK.tilt); return [x, RACK.y + y * c - z * s, RACK.z + y * s + z * c]; };
function shell(materials) {
  const B = new Batch(), g = new T.Group(); B.add('satin', wedge(W, LOW, AT.top, -0.055), { c: CASE });
  for (const q of [-1, 1]) { const x = q * (W / 2 + 0.002); B.add('matte', wedge(0.030, { y: LOW.y + 0.007, z: LOW.z + 0.006 }, { y: AT.top.y + 0.009, z: AT.top.z }, -0.061), { p: [x, 0, 0], c: '#2b2a38' }); for (const z of [0.215, 0.020]) B.add('metal', cyl(0.0075, 0.0075, 0.004, 6), { p: [x + q * 0.0145, 0.055, z], r: [0, 0, Math.PI / 2], c: CHROME }); }
  for (const x of [-1, 1]) for (const z of [0.255, -0.025]) B.add('matte', cyl(0.018, 0.016, 0.014, 16), { p: [x * 0.48, 0.007, z], c: '#15141b' });
  // the chrome rack: two legs with crossing feet, a tube behind each row, a clamp for every pad
  const pipe = (pts, r) => B.add('metal', tube(pts, r, 40, 10), { c: CHROME }), row = (z) => inRack(0, z, -0.050);
  for (const q of [-1, 1]) { const x = q * 0.265; pipe([[x, 0.008, -0.225], [x, 0.012, -0.215], inRack(x, 0.150, -0.062), inRack(x, -0.140, -0.062)], 0.0095); pipe([[x - 0.095, 0.0095, -0.205], [x, 0.0120, -0.215], [x + 0.095, 0.0095, -0.205]], 0.0085); for (const e of [-1, 1]) B.add('matte', cyl(0.012, 0.012, 0.018, 14), { p: [x + e * 0.095, 0.0095, -0.205], r: [0, 0, Math.PI / 2], c: '#22212b' }); for (const z of [-0.072, 0.072]) B.add('matte', rbox(0.030, 0.030, 0.036, 0.006, 2), { p: inRack(x, z, -0.056), r: [RACK.tilt, 0, 0], c: '#2b2a38' }); }
  for (const [z, a, b] of [[-0.072, -0.262, 0.345], [0.072, -0.345, 0.262]]) { const [, y, w] = row(z); B.add('metal', rod([a, y, w], [b, y, w], 0.0085, 12), { c: CHROME }); for (const e of [a, b]) B.add('matte', new T.SphereGeometry(0.0105, 12, 10), { p: [e, y, w], c: '#22212b' }); }
  B.within([0, RACK.y, RACK.z], [RACK.tilt, 0, 0], 1, () => PLACE.forEach(([x, z]) => {
    B.add('satin', hex([[0, -0.026], [R * 0.62, -0.026], [R * 0.95, -0.012], [R * 0.985, -0.002], [R * 0.985, 0.002], [0, 0.002]]), { p: [x, 0, z], c: '#33323f' }); B.add('metal', cyl(0.011, 0.011, 0.026, 12), { p: [x, -0.038, z], c: CHROME });
  }));
  B.build(materials, g); return g;
}

/** Two fists with sticks: they hit what you hit, and what the beat plays. */
class Drummer {
  constructor(home) { const h = (n) => ({ n, home: home[n], tip: [...home[n]], v: [0, 0, 0], goal: null, swing: 0, busy: 0, last: -9, lift: 0.35 }); this.L = h('L'); this.R = h('R'); this.time = 0; this.eyes = [0, 0.2, 0]; this.quiet = 9; }
  best(x) { const { L, R, time } = this, cost = (h) => Math.abs(x - (h.goal || h.home)[0] - (h.n === 'L' ? -0.05 : 0.05)) + (time - h.last < 0.16 ? 0.35 : 0); return cost(L) < cost(R) ? L : R; }
  /** The tip falls on this place now. pad: is it one of the pads (else a control on the box) */
  hit(at, pad = true) { const h = this.best(at[0]); h.goal = at; h.pad = pad; h.swing = 1; h.busy = 0.7; h.last = this.time; this.quiet = 0; this.look = at; }
  poke(at) { this.hit(at, false); } near(at) { const h = this.best(at[0]); h.goal = [at[0], at[1] + 0.02, at[2]]; h.pad = false; h.busy = 0.5; this.quiet = 0; }
  note() {} off() {} all() {}
  /** The next hit of the beat for one hand: where, and in how many seconds. */
  await(n, at, soon) { const h = this[n]; if (h.busy > 0.35 && !h.beat) return; h.goal = at; h.pad = true; h.busy = 0.3; h.beat = 1; h.soon = soon; this.quiet = 0; this.look = at; }
  update(dt) {
    this.time += dt; this.quiet += dt; const out = {}, t = this.time;
    for (const h of [this.L, this.R]) {
      h.busy -= dt; if (h.busy <= 0) { h.goal = null; h.beat = 0; h.soon = undefined; } const to = h.goal || h.home, w = h.goal ? 26 : 8; for (let i = 0; i < 3; i++) { const d = h.tip[i] - to[i], j = h.v[i] + w * d, e = Math.exp(-w * dt); h.tip[i] = to[i] + (d + j * dt) * e; h.v[i] = (h.v[i] - w * j * dt) * e; }
      h.swing = Math.max(0, h.swing - dt * 6); let up = h.goal ? 0.42 : 0.10; if (h.swing > 0) up *= Math.min(1, Math.abs(1 - h.swing) * 1.6 + (h.swing > 0.96 ? 0 : 0.02)); // down at once, back up
      if (h.soon !== undefined && h.swing <= 0) up = 0.46 * clamp(h.soon / 0.09, 0, 1); h.lift = damp(h.lift, up, up < h.lift ? 70 : 22, dt);
      const s = h.n === 'L' ? -0.165 : 0.165, yaw = clamp((h.tip[0] - (STAND.x + s)) * 0.55, -0.5, 0.75), steep = h.pad ? -0.62 : h.goal ? -0.42 : -0.12, along = [Math.sin(yaw) * Math.cos(steep), Math.sin(steep), -Math.cos(yaw) * Math.cos(steep)];
      h.along = h.along ? h.along.map((v, i) => damp(v, along[i], 16, dt)) : along; const g = gripFor(h.n, [h.tip[0], h.tip[1] + (h.goal ? 0 : Math.sin(t * 1.7 + (h.n === 'L' ? 0 : 2)) * 0.004), h.tip[2]], h.along, h.lift); out[h.n] = { ...g, curl: 1.05, spread: 0.02, own: true, stick: true, elbow: HIGH[h.n] };
    }
    const eye = this.quiet > 1.5 ? [0, 0.22, 0] : this.look; for (let i = 0; i < 3; i++) this.eyes[i] = damp(this.eyes[i], eye[i], 7, dt); return { ...out, look: this.eyes };
  }
}
const HIGH = { L: new T.Vector3(0.9, 0.9, -0.3), R: new T.Vector3(-0.5, 1, -0.2) }; // elbows up: the arms come in over the panel, not across it
const STAND = { x: -0.53, z: 0.80, heading: 2.84 };

export function build({ materials, clock }) {
  const group = once('hexpads', () => shell(materials)).clone(), panel = new T.Group(), rack = new T.Group(); group.name = info.name;
  panel.position.set(0, AT.y, AT.z); panel.rotation.x = LEAN; rack.position.set(0, RACK.y, RACK.z); rack.rotation.x = RACK.tilt; group.add(panel, rack); panel.add(face(once('hexPrint', print), PW, PD, 0.9));
  const values = new Values(G.knobs), kit = new Kit('hex', { panel, group, values }), beats = new Beats({ drums: IDS.map((id, i) => ({ id, note: 36 + i, name: 'PAD ' + (i + 1) })), ready: BEATS, jobs: JOBS, clock, tuned: IDS }), { book, hit } = beats, does = beats.common(kit);
  const shelf = new Shelf({ values, presets: SOUNDS, limit: 8 }), nameOf = (i) => padName(values.v.set, i, values.v[`pad${i + 1}.sound`]); let force = 0.7, before = null;
  const keep = () => { before = values.all(); }, strike = (d, where = 0) => { beats.tap(d, 0.25 + 0.75 * force, where); drummer.hit(tipAt(d, 0, 0)); choose(d); };

  // ---- controls ----
  F.kinds(kit, { skirt: '#34344a', ridge: '#1b1b28', mark: '#1b1b28' });
  const words2 = (w, h, size, cols = 4) => sheetOf(w, h, size, cols), CAP = { y: 0.0056, roughness: 0.72 };
  kit.kind('pad', { on: rack, geo: () => hex([[0, 0.013], [R * 0.80, 0.013], [R * 0.845, 0.009], [R * 0.845, 0.001], [0, 0.001]].reverse()), y: 0, sink: 0.0035, roughness: 0.82, words: { rect: [0, -0.0060, 0.1180, 0.0300], w: 384, h: 96, size: 66, cols: 3, weight: 800 } })
    .kind('step', { geo: cap(0.0430, 0.0200, 0.0560, 0.0055), y: 0.0110, sink: 0.0060, words: { rect: [0, 0.0100, 0.0370, 0.0264], w: 112, h: 80, size: 62, cols: 7, weight: 800 } }).kind('letter', { geo: cap(0.0340, 0.0110, 0.0260, 0.0045), words: words2(0.0300, 0.0215, 58), ...CAP }).kind('word', { geo: cap(0.0640, 0.0110, 0.0260, 0.0045), words: words2(0.0610, 0.0190, 48), ...CAP })
    .kind('mode', { geo: cap(0.0475, 0.0110, 0.0260, 0.0045), words: words2(0.0450, 0.0190, 48), ...CAP }).kind('run', { geo: cap(0.0870, 0.0140, 0.0380, 0.0060), y: 0.0074, sink: 0.004, roughness: 0.6, words: words2(0.0800, 0.0240, 62, 3) })
    .kind('dial', { look: 'knob', geo: () => knobGeo(0.0240, 0.0170, 18, { skirt: '#34344a', ridge: '#1b1b28', mark: '#1b1b28' }), y: 0.0003, roughness: 0.6 }).kind('force', { look: 'switch', geo: cap(0.0140, 0.0140, 0.0270, 0.0040), y: 0.0072, sink: 0, roughness: 0.5 });
  F.controls(kit, { knob: '#f3f1fb', choice: '#e9e7f3' });
  PLACE.forEach(([x, z], d) => kit.add('pad', { id: 'drum' + d, label: 'PAD ' + (d + 1), tip: 'Hit it. Near the edge it sounds thinner. It is then the pad the knobs and keys below work on', texts: HEX_SOUNDS, says: () => nameOf(d), x, z, w: R * 1.70, d: R * 1.46, h: 0.0140, low: -0.0020, act: (c) => { strike(d, c.hx === undefined ? 0 : clamp(Math.hypot(c.hx, c.hz) / (R * 0.82), 0, 1)); kit.say('PAD ' + (d + 1), nameOf(d)); }, color: HUE[d], ink: '#1c1a26', lit: () => hit[d] * 1.1 }));
  for (let i = 0; i < 16; i++) kit.add('step', { ...does.step(i), texts: SEMI_WORDS, says: () => beats.sign(i), inkNow: () => '#ffffff', tip: 'Puts the chosen pad on this step, or takes it off', x: stepX(i), z: Z.step, w: 0.0465, d: 0.0600, h: 0.0220, tint: () => (beats.cell(i).on ? DEEP[beats.drum] : (i >> 2) % 2 ? '#6a6980' : '#45445a'), lit: () => (beats.cell(i).on ? 1.2 : 0) + (beats.step === i ? (beats.cell(i).on ? 2.6 : 1.0) : 0) });
  const K = { w: 0.0350, d: 0.0350, h: 0.0145 }, PLAIN = '#dcd9e8', KN = 'knob' + F.r, D = { d: 0.0280 };
  kit.add('dial', { ...does.tempo, x: 0.3850, z: -0.0830, w: 0.056, d: 0.056, h: 0.022, color: '#dbe8fd' }); kit.add(KN, { ...does.swing, x: 0.4470, z: Z.a, ...K, color: '#dbe8fd' }); kit.add(KN, { ...does.accent, x: 0.4960, z: Z.a, ...K, color: '#dbe8fd' });
  kit.add('run', { ...does.run, x: 0.2170, z: -0.0190, w: 0.0890, d: 0.0400, color: '#79d2b5' }); kit.add('run', { ...does.rec, x: 0.3080, z: -0.0190, w: 0.0890, d: 0.0400, tint: () => (beats.rec ? '#ff8a72' : '#eab3a6') });
  kit.add('letter', { id: 'beatBefore', label: 'BEAT BEFORE', tip: 'The ready-made beat before this one', text: '\u25C0', x: 0.4470, z: -0.0190, w: 0.0360, ...D, color: '#dbe8fd', act: () => kit.say('BEAT', book.step(-1).name.toUpperCase()) }); kit.add('letter', { id: 'beatNext', label: 'NEXT BEAT', tip: 'The next ready-made beat', text: '\u25B6', x: 0.4830, z: -0.0190, w: 0.0360, ...D, color: '#dbe8fd', act: () => kit.say('BEAT', book.step(1).name.toUpperCase()) });
  [['hit', '#f4f1ea'], ['loud', '#f4c65a'], ['two', '#7dc3ff'], ['note', '#9fe08a']].forEach(([m, c], k) => kit.add('mode', { ...does[m], tip: ['The 16 keys put hits on and off', 'The 16 keys make hits loud (key L)', 'The 16 keys make a hit stutter: two quick ones (key N)', 'Every hit gets its own note: drag a step key up or down (key M). Or press its letter, then the arrows up and down'][k], x: 0.4100 + (k - 1.5) * 0.0500, z: 0.0500, w: 0.0490, ...D, tint: () => (beats.mode === m ? c : '#8f8da2'), lit: () => (beats.mode === m ? 0.7 : 0) }));
  kit.add('force', { id: 'force', label: 'HIT HARDER', tip: 'How hard mouse and letters hit the pads', x: 0.4090, z: 0.1155, w: 0.1900, d: 0.0260, h: 0.0150, travel: 0.1700, home: () => { force = 0.7; kit.say('HIT HARDER', '70', force); }, get: () => force, put: (u) => { force = u; }, color: '#f3f1fb', act: (c) => { if (c.hx !== undefined) force = clamp(c.hx / c.travel + 0.5, 0, 1); else force = force > 0.95 ? 0.25 : Math.min(1, force + 0.25); kit.say('HIT HARDER', String(Math.round(force * 100)), force); beats.port?.changed(); } });
  book.buttons(kit, { slots: (i) => ({ x: -0.5000 + i * 0.0375, z: Z.low }), chain: { x: -0.3330, z: Z.low }, copy: { x: -0.2640, z: Z.low }, clear: { x: -0.1950, z: Z.low }, shake: { x: -0.1260, z: Z.low } }, { letter: 'letter', word: 'word' }, { W: 0.0660, d: 0.0280 });
  const B = { z: Z.low, w: 0.0660, ...D }; kit.add('word', { ...does.mute, label: 'MUTE', tip: 'Silences the chosen pad in the beat, or brings it back', x: -0.0420, ...B, tint: () => (beats.mute.has(IDS[beats.drum]) ? '#ff9d86' : PLAIN) }); kit.add('word', { ...does.solo, tip: 'Only the chosen pad plays in the beat. Press again for all', x: 0.0270, ...B, tint: () => (beats.solo ? '#ffd58a' : PLAIN) }); kit.add('word', { ...does.earlier, x: 0.1110, ...B }); kit.add('word', { ...does.later, x: 0.1800, ...B });
  const pick = (l) => l[Math.floor(Math.random() * l.length)], S = { z: Z.b - 0.0030, w: 0.0400, ...D };
  kit.kind('small', { geo: cap(0.0590, 0.0110, 0.0260, 0.0045), words: words2(0.0560, 0.0180, 46), ...CAP });
  kit.add('small', { id: 'surprise', label: 'SURPRISE', tip: 'Mixes new pads out of all the sounds there are', text: 'SURPRISE', x: -0.4895, ...S, w: 0.0610, color: '#f3b3ca', act: () => { keep(); values.set('set', Math.floor(Math.random() * HEX_SETS.length)); for (let i = 1; i <= N; i++) { const r = Math.random; values.set(`pad${i}.sound`, i > 2 && r() < 0.45 ? 1 + Math.floor(r() * HEX_SOUNDS.length) : 0); values.set(`pad${i}.tune`, r() < 0.5 ? Math.round(r() * 10 - 5) : 0); for (const f of ['fall', 'length', 'snap']) values.set(`pad${i}.${f}`, r() < 0.4 ? 0.2 + 0.6 * r() : 0.5); } kit.say('NEW PADS', 'HIT THEM'); } });
  kit.add('small', { id: 'back', label: 'ONE BACK', tip: 'Goes back to the pads before the last surprise or AS MADE', text: 'ONE BACK', x: -0.4275, ...S, w: 0.0610, color: PLAIN, act: () => { if (!before) { kit.say('ONE BACK', 'NOTHING YET'); return; } const now = values.all(); for (const id in before) values.set(id, before[id]); before = now; kit.say('ONE BACK', 'THE PADS BEFORE'); } });
  kit.add('small', { id: 'asmade', label: 'AS MADE', tip: 'Puts every knob of this set back to how it was made', text: 'AS MADE', x: -0.1660, z: Z.b - 0.0030, w: 0.0610, ...D, sx: 0.80, color: PLAIN, act: () => { keep(); shelf.choose(values.v.set); kit.say('AS MADE', HEX_SETS[values.v.set]); } });
  kit.done();
  // the knobs of THIS PAD belong to the pad that was hit last
  let chosen = 0; const mine = ['sound', ...FIELD].map((f) => [kit.by['pad.' + f], f]);
  function choose(d) { chosen = d; for (const [c, f] of mine) { c.param = `pad${d + 1}.${f}`; c.name = `PAD ${d + 1} ${c.label}`; c.raw = undefined; } beats.drum = d; beats.fresh = true; }

  // ---- lights ----
  const rims = new Many(rack, once('hexRim', () => hex([[R * 0.865, 0], [R * 0.985, 0], [R * 0.985, 0.0070], [R * 0.925, 0.0105], [R * 0.865, 0.0085], [R * 0.865, 0]])), N, { glow: true, roughness: 0.4 }); PLACE.forEach(([x, z], i) => rims.put(i, x, 0.0015, z).color(i, DEEP[i]));
  const signs = once('hexSigns', () => words(KEY.map((k) => k.slice(-1)), { w: 64, h: 64, size: 50, cols: 4, weight: 800 })), tags = new Many(rack, once('hexTag', () => hex([[0, 0], [0.0135, 0], [0.0135, 0.0022], [0.0120, 0.0032], [0, 0.0032]])), N, { labels: { map: signs.map, rect: [0, 0, 0.0210, 0.0210] } }); KEY.forEach((k, i) => tags.color(i, '#1d1e2b').cell(i, signs.cell(k.slice(-1)), '#ffffff'));
  const marks = new Many(panel, once('punchMark', () => new T.BoxGeometry(0.0270, 0.0012, 0.0045)), 32, { material: new T.MeshBasicMaterial(), cast: false }), gold = new T.Color('#ffd35c').multiplyScalar(2.2), blue = new T.Color('#5cc0ff').multiplyScalar(2.4);
  const cells = new Many(rack, once('hexCell', () => new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), 16 * N, { material: new T.MeshBasicMaterial(), cast: false }); // the beat of each pad, as a row of sixteen lights on it
  for (let d = 0; d < N; d++) for (let i = 0; i < 16; i++) cells.put(d * 16 + i, PLACE[d][0] - 0.0510 + i * 0.0064 + (i >> 2) * 0.0020, 0.0136, PLACE[d][1] - 0.0290, 0, 0.0048, 1, 0.0085);
  const screen = new Screen(panel, 0.1620, 0.0620, { px: 2200, color: '#b9d2ff', back: '#0c0d18', bright: 1.5 }); screen.mesh.position.set(0.2560, 0.0020, Z.a + 0.0060);
  const spare = new T.Group(), rest = [-1, 1].map((q) => { const m = new T.Mesh(once('hexStick', () => lathe([[0, -0.19], [0.0060, -0.189], [0.0064, 0.10], [0.0042, 0.168], [0.0058, 0.180], [0, 0.190]], 12)), once('hexStickMat', () => new T.MeshStandardMaterial({ color: '#d9b27a', roughness: 0.5 }))); m.rotation.set(Math.PI / 2, 0, 0.06 * q + Math.PI / 2); m.position.set(0.06, AT.top.y + 0.0110, -0.022 + q * 0.012); m.castShadow = true; spare.add(m); return m; }); group.add(spare);

  const rail = { y: 0.110, z: 0.310 }, tipAt = (d, u = 0, v = 0.02) => inRack(PLACE[d][0] + u, PLACE[d][1] + v, 0.0170), drummer = new Drummer({ L: [-0.640, 0.150, 0.330], R: [-0.500, 0.140, 0.390] }), tips = PLACE.map((_, d) => tipAt(d)), side = (d) => (PLACE[d][0] < 0 ? 'L' : 'R');
  // what comes next for each hand while the beat runs
  function follow() {
    const pos = beats.place; if (pos === null) return; const len = 15 / clock.bpm, rows = beats.rows, now = Math.floor(pos);
    for (const n of ['L', 'R']) for (let k = 0; k < 9; k++) { const i = (now + k) % 16; let d = -1; for (let q = 0; q < N; q++) if (side(q) === n && cellOf(rows[q][i]).on && beats.heard(q)) { d = q; if (cellOf(rows[q][i]).loud) break; } if (d < 0) continue; const soon = (now + k - pos) * len; if (soon < -0.05) continue; if (soon < 0.45 || k < 6) drummer.await(n, tips[d], Math.max(0, soon)); break; }
  }

  const gear = assemble(kit, {
    info, sound: 'hexpads', group, stand: STAND, rail, hands: drummer, beats, tall: 0.50, camera: { eye: [0.340, 1.150, 1.330], look: [-0.010, 0.196, 0.055], fov: 31.0 },
    hint: 'Hit: A S D F and G H J K, or the mouse. 1-8 and Q-I: steps. Arrows: pick a pad. L: loud. N: double. M: tune. Enter: record. Space: start or stop. Esc: walk away',
    plug(p) { values.port = beats.port = shelf.port = p; }, start() { beats.start(); }, stop() { beats.stop(); },
    data: () => ({ params: values.all(), pattern: { ...beats.data(), force } }), load(d) { values.load(d?.params ?? SOUNDS[0].params); beats.load(d?.pattern); force = Number.isFinite(d?.pattern?.force) ? clamp(d.pattern.force, 0, 1) : 0.7; before = null; choose(0); kit.left = 0; },
    press(c) { return c.set?.name === 'pad' ? (kit.press(c.id), true) : undefined; },
    key(code, down) {
      const d = KEY.indexOf(code); if (d >= 0) { const c = gear.by['drum' + d]; if (down) { c.held = true; c.down = 1; strike(d); kit.say('PAD ' + (d + 1), nameOf(d)); } else c.held = false; return true; }
      const id = { Enter: 'rec', KeyL: 'loud', KeyN: 'two', KeyM: 'note' }[code]; if (id === 'rec') { down ? gear.press('rec') : gear.release('rec'); return true; } if (id) { const m = 'mode-' + (beats.mode === id ? 'hit' : id); if (down) gear.press(m); else for (const c of kit.controls) if (c.id.startsWith('mode-')) c.held = false; return true; }
      if (beats.mode === 'note' && (code === 'ArrowUp' || code === 'ArrowDown')) return beats.key(gear, code, down);
      if (/^Arrow/.test(code)) { if (down) { choose((chosen + (code === 'ArrowLeft' || code === 'ArrowUp' ? N - 1 : 1)) % N); beats.strike(chosen, 0.7); hit[chosen] = 0.6; kit.say('PAD ' + (chosen + 1), nameOf(chosen)); } return true; }
      return beats.key(gear, code, down);
    },
    update(dt) {
      beats.tick(dt); follow(); const v = values.v; spare.visible = !gear.used;
      if (beats.fresh) { beats.fresh = false; marksAt = -1; for (let i = 0; i < 16; i++) { const c = beats.cell(i); marks.rgb(i, c.loud ? gold.r : 0, c.loud ? gold.g : 0, c.loud ? gold.b : 0); marks.rgb(16 + i, c.two ? blue.r : 0, c.two ? blue.g : 0, c.two ? blue.b : 0); } for (let d = 0; d < N; d++) for (let i = 0; i < 16; i++) { const c = cellOf(beats.rows[d][i]), on = beats.step === i, k = c.on ? (beats.heard(d) ? (c.loud ? 1 : 0.8) : 0.3) : 0; cells.rgb(d * 16 + i, on ? (c.on ? 4 : 0.75) : c.on ? 0.02 : 0.32 * tone[d].r, on ? (c.on ? 4 : 0.75) : c.on ? 0.02 : 0.32 * tone[d].g, on ? (c.on ? 4 : 0.75) : c.on ? 0.03 : 0.32 * tone[d].b); cells.put(d * 16 + i, PLACE[d][0] - 0.0510 + i * 0.0064 + (i >> 2) * 0.0020, 0.0136, PLACE[d][1] - 0.0290, 0, 0.0048, 1, k ? 0.0040 + 0.0090 * k : 0.0030); } }
      let sum = 0; for (let i = 0; i < 16; i++) sum += kit.by['step' + i].down * (i + 1); if (sum !== marksAt) { marksAt = sum; for (let i = 0; i < 16; i++) { const c = beats.cell(i), k = kit.by['step' + i], y = 0.0216 - 0.0060 * k.down; marks.put(i, k.x, y, k.z - 0.0180, 0, c.loud ? 1 : 1e-4, 1, c.loud ? 1 : 1e-4); marks.put(16 + i, k.x, y, k.z - 0.0100, 0, c.two ? 1 : 1e-4, 1, c.two ? 1 : 1e-4); } }
      for (let i = 0; i < N; i++) { rims.glow(i, (chosen === i ? 1.0 : 0) + hit[i] * 2.4, 40, dt); const s = 0.0035 * kit.by['drum' + i].down; if (tags.sunk?.[i] !== s) { (tags.sunk ||= [])[i] = s; tags.put(i, PLACE[i][0], 0.0125 - s, PLACE[i][1] + 0.0330); } }
      const t = kit.telling; if (t) screen.show([[t.label, 0.5, 0.24, 0.24], [t.text, 0.5, t.unit === null ? 0.66 : 0.56, 0.34, 'center', '#ffffff']], t.unit); else screen.show([[HEX_SETS[v.set], 0.5, 0.20, 0.22], [`${chosen + 1}  ${nameOf(chosen)}`, 0.5, 0.52, 0.29, 'center', '#ffffff'], [(book.name >= 0 ? BEATS[book.name].name.toUpperCase() : 'YOUR OWN BEAT') + '  ' + clock.bpm, 0.5, 0.83, 0.18]]);
    },
  });
  let marksAt = -1; const tone = HUE.map((h) => new T.Color(h));
  Object.defineProperty(gear, 'running', { get: () => beats.running }); gear.load(null); gear.update(0.5); return gear;
}
