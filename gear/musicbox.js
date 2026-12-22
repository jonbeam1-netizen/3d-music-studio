// Gear 16: the music box. Our own design: an indigo box with copper clockwork. A strip of paper runs
// under a comb of twenty teeth: click holes into it, then turn the crank by hand, as fast as you
// like, or let the clockwork turn it in time with the studio.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, lathe, rbox, rod } from '../core/geo.js';
import { canvas, toTex } from '../core/textures.js';
import { TAU, clamp, damp } from '../core/util.js';
import { NEW_GEAR } from '../sound/gear/newGear.js';
import { Crank, STRIPS } from '../sound/gear/musicbox.js';
import { Many, Screen, Values, face, noteName, once, printed } from './parts.js';
import { Kit, assemble, cap } from './kit.js';
import { Front, sheetOf, slope, wedge } from './front.js';
import { Hands, shouldersAt } from './hands.js';
import { Extras, Shelf } from './keyboard.js';
import { Book } from './patterns.js';

export const info = { id: 'musicbox', name: 'music box', short: 'Music box: punch holes, turn the crank' };
const G = NEW_GEAR.musicbox, SOUNDS = G.sounds, ROWS = 20, MOST = 64, PER_BEAT = 2;

// ---- the teeth: which twenty notes the comb has, low to high ----
const twenty = (from, scale, root) => { const out = []; for (let n = from; out.length < ROWS; n++) if (scale.includes(((n - root) % 12 + 12) % 12)) out.push(n); return out; }, MAJOR = [0, 2, 4, 5, 7, 9, 11];
export const TEETH = [
  { name: 'E MINOR', notes: [48, 50, 52, 54, 55, 57, 59, 60, 62, 63, 64, 66, 67, 69, 71, 72, 74, 76, 78, 79] }, { name: 'F MAJOR', notes: twenty(48, MAJOR, 5) }, { name: 'D MAJOR', notes: twenty(47, MAJOR, 2) }, { name: 'C MAJOR', notes: twenty(48, MAJOR, 0) },
  { name: 'FIVE NOTES', notes: twenty(48, [0, 2, 4, 7, 9], 0) }, { name: 'A MINOR', notes: twenty(48, [0, 2, 3, 5, 7, 8, 10], 9) }, { name: 'MOONLIGHT', notes: twenty(48, [0, 2, 4, 6, 7, 9, 11], 5) },
];
/** One strip: teeth = which tuning; cols = for every half beat the holes in it, one bit per tooth. */
const page = (teeth, beats, holes) => { const cols = new Array(beats * PER_BEAT).fill(0); for (const [at, tooth] of holes) cols[Math.round(at * PER_BEAT)] |= 1 << tooth; return { teeth, cols }; };
const fits = (s) => TEETH.findIndex((t) => s.holes.every((h) => t.notes.includes(h.note)));
const ours = (name, bpm, teeth, beats, text) => ({ name, bpm, page: page(teeth, beats, text.trim().split(/\s+/).flatMap((w) => { const [at, list] = w.split(':'); return list.split(',').map((t) => [+at, +t]); })) });
export const PAPERS = [
  ...STRIPS.map((s) => { const t = Math.max(0, fits(s)); return { name: s.name, bpm: s.bpm, page: page(t, s.beats, s.holes.map((h) => [h.at, TEETH[t].notes.indexOf(h.note)]).filter(([, i]) => i >= 0)) }; }),
  ours('THE LAMP FALLS ASLEEP', 76, 4, 16, '0:0,10 1:12 2:13 3:12 4:2,10 5:11 6:8 8:1,9 9:11 10:13 11:14 12:3,12 13:11 13.5:10 14:9 15:3'),
  ours('STAIRS IN SOCKS', 104, 3, 16, '0:0,7 0.5:9 1:11 1.5:9 2:4,12 3:11 4:3,8 4.5:10 5:12 5.5:10 6:5,14 7:12 8:2,9 8.5:11 9:13 9.5:16 10:4,15 11:13 12:1,8 12.5:10 13:12 13.5:11 14:4,9 15:7'),
  ours('MOTH AT THE WINDOW', 88, 5, 24, '0:0,14 1:12 1.5:11 2:9 3:4,16 4:14 5:11 6:3,13 7:11 7.5:10 8:8 9:5,15 10:13 11:10 12:2,12 13:9 14:14 15:4,11 16:9 17:13 18:1,10 19:8 20:12 21:4,11 22:9 23:6'),
];
export const second = { params: SOUNDS[2].params, pattern: { slots: [PAPERS[3].page] } };

const W = 1.100, PW = 1.066, PD = 0.456, LEAN = 0.27, LOW = { y: 0.040, z: 0.290 }, AT = slope(LOW, LEAN, PD), BACK = -0.200;
const INDIGO = '#2c3166', DEEP = '#1c2047', COPPER = '#c98352', PAPER = '#cdb98e', INK = '#f4e8d2', MINT = '#86d7b4', PEACH = '#f5b183', PINK = '#ee9fb8', SKY = '#92c4ee', LEMON = '#ecd37c';
const COLS = 44, CW = 0.0166, RH = 0.0104, PZ = -0.1000, READ = -0.2320, PX0 = READ - 0.1000, PX1 = READ + COLS * CW, CR = { x: -0.4290, z: -0.1040, r: 0.0700 }, ROLL = 0.0170; // the paper, the line where it is read, the crank
const rowZ = (t) => PZ + (ROWS / 2 - 0.5 - t) * RH, ZB = 0.0500, ZH = 0.0880, R1 = 0.1260, R2 = 0.1870, KEY = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'], SIGN = 'ZXCVBNM,./ASDFGHJKL;'.split('');

const F = new Front(G.knobs, { ink: INK, words: 0.0106, r: 0.0150 });
F.head('THE COMB', -0.5220, -0.1870, ZH, PEACH).head('THE BOX', -0.1750, -0.0550, ZH, MINT).head('THE CRANK', -0.0430, 0.0770, ZH, SKY).head('ALL', 0.0890, 0.1510, ZH, PINK).head('SOUNDS', 0.1630, 0.5220, ZH, LEMON);
F.choice('material', -0.4560, R1 + 0.0060, 0.1280, { text: 'TEETH OF' }).choice('second', -0.4560, R2 + 0.0060, 0.1280, { text: 'SECOND COMB' }).choice('octave', -0.3380, R1 + 0.0060, 0.0980, { short: { 'AS WRITTEN': 'HIGH' } }).knob('blend', -0.3380, R2, { text: 'HOW MUCH', color: PEACH });
[['soft', 'SOFT', 0, 0], ['length', 'RING', 0, 1], ['twin', 'TWIN', 1, 0], ['touch', 'TOUCH', 1, 1]].forEach(([id, text, i, j]) => F.knob(id, -0.2610 + i * 0.0520, j ? R2 : R1, { text, color: PEACH }));
[['box', 'BOX', 0, 0], ['boxSize', 'SIZE', 1, 0], ['rattle', 'TICKING', 0, 1], ['paper', 'PAPER', 1, 1]].forEach(([id, text, i, j]) => F.knob(id, -0.1450 + i * 0.0600, j ? R2 : R1, { text, color: MINT })); F.knob('bend', -0.0130, R2, { text: 'PITCH', color: SKY }).knob('worn', 0.0470, R2, { text: 'WORN', color: SKY }).knob('tune', 0.1200, R1, { color: PINK }).knob('volume', 0.1200, R2, { color: PINK });

const print = () => printed(PW, PD, (p) => {
  p.x.fillStyle = DEEP; p.x.fillRect(0, 0, 4096, 4096); p.grain(9000, 'rgba(200,210,255,.03)', 'rgba(0,0,0,.09)'); p.frame(0, 0, PW - 0.008, PD - 0.008, 0.008, 'rgba(201,131,82,.8)', 0.0014);
  p.field((PX0 + PX1) / 2 + 0.004, PZ, PX1 - PX0 + 0.030, ROWS * RH + 0.032, 0.006, '#10132c'); p.x.strokeStyle = 'rgba(201,131,82,.45)'; p.x.lineWidth = p.S(0.0012); for (const r of [0.084, 0.078]) { p.x.beginPath(); p.x.arc(p.X(CR.x), p.Z(CR.z), p.S(r), 0, 7); p.x.stroke(); }
  p.text('TURN ME ROUND', CR.x, CR.z + 0.1010, 0.0112, INK); F.print(p); for (const x of [-0.1810, -0.0490, 0.0830, 0.1570]) p.line(x, ZH + 0.012, x, 0.2140, 'rgba(244,232,210,.25)', 0.0011); p.text('SPEED', 0.0170, R1 - 0.0182, 0.0106, INK, { sp: 0.1 });
});
const paperTex = () => { // four beats of empty paper, to be repeated; the holes along both edges pull it along
  const K = 3000, w = CW * 8, h = ROWS * RH + 0.020, c = canvas(Math.round(w * K), Math.round(h * K), (x) => {
    const W2 = w * K, H = h * K, col = W2 / 8; x.fillStyle = PAPER; x.fillRect(0, 0, W2, H); for (let i = 0; i < 900; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,255,.25)' : 'rgba(150,110,60,.06)'; x.fillRect(Math.random() * W2, Math.random() * H, 5, 2); }
    for (let r = 0; r < ROWS; r++) { const y = (0.010 + (r + 0.5) * RH) * K; if (r % 2) { x.fillStyle = 'rgba(120,130,190,.10)'; x.fillRect(0, y - RH * K / 2, W2, RH * K); } x.fillStyle = 'rgba(70,70,120,.28)'; x.fillRect(0, y - 1, W2, 2); }
    for (let i = 0; i < 8; i++) { x.fillStyle = i ? (i % 2 ? 'rgba(70,70,120,.16)' : 'rgba(70,70,120,.42)') : 'rgba(180,70,40,.65)'; const t = i ? 3 : 6; x.fillRect(((i + 0.5) * col - t / 2 + W2) % W2, 0, t, H); x.fillStyle = '#2a2440'; for (const y of [0.0048 * K, H - 0.0048 * K]) { x.beginPath(); x.arc((i + 0.5) * col, y, 0.0017 * K, 0, 7); x.fill(); } }
  }); const t = toTex(c, { repeat: true }); return t;
};

function shell(materials) {
  const B = new Batch(), g = new T.Group(); B.add('gloss', wedge(W, LOW, AT.top, BACK), { c: INDIGO });
  for (const q of [-1, 1]) { const x = q * (W / 2 + 0.003); B.add('metal', rod([x, LOW.y + 0.004, LOW.z], [x, AT.top.y + 0.005, AT.top.z], 0.0046, 8), { c: COPPER }); B.add('metal', new T.SphereGeometry(0.0080, 14, 10), { p: [x, LOW.y + 0.004, LOW.z], c: COPPER }); B.add('metal', new T.SphereGeometry(0.0080, 14, 10), { p: [x, AT.top.y + 0.005, AT.top.z], c: COPPER }); for (const z of [0.25, -0.15]) B.add('metal', lathe([[0, 0], [0.012, 0], [0.020, 0.006], [0.020, 0.012], [0.012, 0.018], [0, 0.018]], 20), { p: [q * 0.49, 0, z], c: COPPER }); }
  const h = new Batch(), P = new T.Group(); P.position.set(0, AT.y, AT.z); P.rotation.x = LEAN; g.add(P); const zr = ROWS * RH / 2 + 0.0135;
  h.add('metal', rbox(0.0200, 0.0110, ROWS * RH + 0.014, 0.003, 2), { p: [PX0 + 0.004, 0.0100, PZ], c: COPPER }); for (const q of [-1, 1]) h.add('metal', rbox(PX1 - PX0 + 0.020, 0.0060, 0.0050, 0.0016, 1), { p: [(PX0 + PX1) / 2, 0.0030, PZ + q * zr], c: COPPER }); for (let i = 0; i < 4; i++) h.add('metal', cyl(0.0034, 0.0034, 0.004, 12), { p: [PX0 + 0.004, 0.0165, PZ + (i - 1.5) * 0.058], c: '#8a5230' });
  for (const q of [-1, 1]) h.add('metal', rbox(0.0140, 0.0260, 0.0060, 0.003, 1), { p: [PX1 + 0.004, 0.0120, PZ + q * (zr + 0.002)], c: COPPER }); // holds the roll
  B.build(materials, g); h.build(materials, P); return g;
}
const crankGeo = () => { // a copper wheel with teeth, five spokes and a wooden grip
  const B = new Batch(), r = CR.r, put = (geo, o) => B.add('a', geo, o); put(lathe([[r * 0.80, 0.001], [r * 0.95, 0.001], [r * 0.95, 0.009], [r * 0.80, 0.009], [r * 0.80, 0.001]], 44), { c: '#d6925f' }); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; put(new T.BoxGeometry(0.0062, 0.0070, 0.0080), { p: [Math.sin(a) * r * 0.985, 0.0050, Math.cos(a) * r * 0.985], r: [0, a, 0], c: '#c98352' }); }
  for (let i = 0; i < 5; i++) { const a = (i + 0.5) / 5 * TAU; put(new T.BoxGeometry(0.0070, 0.0050, r * 0.78), { p: [Math.sin(a) * r * 0.42, 0.0050, Math.cos(a) * r * 0.42], r: [0, a, 0], c: '#c98352' }); } put(cyl(0.0130, 0.0140, 0.0160, 22), { p: [0, 0.0080, 0], c: '#8a5230' });
  put(rbox(0.0110, 0.0060, r * 0.86, 0.002, 1), { p: [0, 0.0150, -r * 0.38], c: '#e7b48a' }); put(lathe([[0, 0], [0.0075, 0], [0.0068, 0.008], [0.0112, 0.024], [0.0106, 0.034], [0.0060, 0.039], [0, 0.040]], 22), { p: [0, 0.0170, -r * 0.74], c: '#e8c33f' }); const g = new T.Group(); B.build({ a: new T.MeshStandardMaterial() }, g); return g.children[0].geometry;
};
const rollGeo = () => { const B = new Batch(), l = ROWS * RH + 0.018; B.add('a', cyl(ROLL, ROLL, l, 28), { r: [Math.PI / 2, 0, 0], c: '#efe0bd' }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; B.add('a', new T.BoxGeometry(0.0016, 0.0010, l), { p: [Math.cos(a) * ROLL, Math.sin(a) * ROLL, 0], r: [0, 0, a - Math.PI / 2], c: '#b9a987' }); } const g = new T.Group(); B.build({ a: new T.MeshStandardMaterial() }, g); return g.children[0].geometry; };

export function build({ materials, clock }) {
  const group = once('musicbox', () => shell(materials)).clone(), panel = new T.Group(); group.name = info.name; panel.position.set(0, AT.y, AT.z); panel.rotation.x = LEAN; group.add(panel); panel.add(face(once('boxPrint', print), PW, PD, 0.82));
  const values = new Values(G.knobs), kit = new Kit('box', { panel, group, values }), shelf = new Shelf({ values, presets: SOUNDS, limit: 9 }), extras = new Extras({ kit, values, groups: [['material', 'soft', 'length', 'twin'], ['second', 'blend'], ['octave'], ['box', 'boxSize'], ['rattle', 'paper', 'worn', 'bend'], ['touch', 'volume']] }); extras.kb = shelf;
  let port = null, time = 0, rec = false, pace = 1; const lit = new Float32Array(ROWS), hop = new Float32Array(ROWS);

  // ---- the strips of paper: A to D ----
  const copyOf = (p) => ({ teeth: p.teeth, cols: [...p.cols] }), empty = () => ({ teeth: book?.page?.teeth ?? 0, cols: new Array(book?.page?.cols.length ?? 32).fill(0) }), isEmpty = (p) => p.cols.every((c) => !c); let book = null; const old = []; // old: the strips before, for UNDO
  const remember = () => { old.push([book.now, copyOf(book.page)]); if (old.length > 30) old.shift(); };
  function madeUp() { // a tune that walks: a low note now and then, a melody of small steps
    const r = Math.random, n = book.page.cols.length, cols = new Array(n).fill(0); let t = 9 + Math.floor(r() * 4); const busy = 0.25 + r() * 0.4; for (let i = 0; i < n; i++) { if (i % 2 === 0 ? r() < 0.86 : r() < busy) { t = clamp(t + Math.round((r() + r() - 1) * 4.4), 7, 18); cols[i] |= 1 << t; if (r() < 0.10) cols[i] |= 1 << Math.max(5, t - 2); } if (i % 8 === 0) cols[i] |= 1 << [0, 3, 4, 1][(i / 8) % 4]; else if (i % 8 === 4 && r() < 0.6) cols[i] |= 1 << (3 + Math.floor(r() * 4)); } return { teeth: book.page.teeth, cols };
  }
  book = new Book({ empty, isEmpty, copyOf, random: madeUp, changed: () => port?.changed(), ready: PAPERS, give: (i) => copyOf(PAPERS[i].page) });
  const order = () => { if (!book.chain) return [book.now]; const full = book.slots.map((_, i) => i).filter((i) => !isEmpty(book.slots[i])); return full.length ? full : [book.now]; };
  /** Which strip and which column lies at place c, when the strips follow one another. */
  function lies(c) { const o = order(); let all = 0; for (const i of o) all += book.slots[i].cols.length; c = ((c % all) + all) % all; for (const i of o) { const n = book.slots[i].cols.length; if (c < n) return { slot: i, col: c, n }; c -= n; } return { slot: o[0], col: 0, n: 1 }; }

  // ---- the crank and the clockwork ----
  const hand = new Crank(), grip = { id: 'crank', kind: 'piano', label: 'THE CRANK', tip: 'Hold it and turn round and round: as fast as you turn, the tune plays. It rolls on a little (arrow up)', on: panel, x: CR.x, z: CR.z, w: 0.188, d: 0.188, low: 0.004, h: 0.012 }; let pos = -0.25, last = null, want = 0, crankKey = false, sentTurn = 0, angle = 0, ahead = 0, base = 0, pos0 = 0, lastCount = 0, lastCol = 0;
  const sound = (tooth, vel, at) => port?.noteOn(TEETH[book.page.teeth].notes[tooth], vel, at), later = []; // later: teeth to be seen moving when they are heard
  function pluckColumn(c, at) { const { slot, col } = lies(c), p = book.slots[slot], bits = p.cols[col]; if (!bits) return; for (let t = 0; t < ROWS; t++) if (bits >> t & 1) { port?.noteOn(TEETH[p.teeth].notes[t], col % 8 === 0 ? 0.92 : 0.76, at); if (at === undefined) strike(t); else later.push([at, t]); } }
  const strike = (t) => { lit[t] = 1; hop[t] = 1; }, per = () => [4, 2, 1][pace];
  const machine = { play(step, t, len, count) { lastCount = count; if (count < base || (count - base) % per()) return; lastCol = pos0 + (count - base) / per(); pluckColumn(lastCol, t); }, forget() { later.length = 0; port?.unqueue(); } };
  const turning = (v) => { if (Math.abs(v - sentTurn) > 0.015 || (v === 0 && sentTurn)) { sentTurn = v; port?.param('crank', clamp(v, 0, 3)); } };
  const rebase = () => { if (!gear.running) return; base = (Math.floor(lastCount / 4) + 1) * 4; pos0 = lastCol + 1; };
  function run() { if (gear.running) return; gear.running = true; hand.speed = 0; base = 0; pos0 = Math.ceil(pos - 1e-6); lastCol = pos0 - 1; lastCount = 0; clock.start(machine); }
  function halt() { if (!gear.running) return; gear.running = false; clock.stop(machine); port?.unqueue(); later.length = 0; turning(0); pos = Math.max(pos, -0.25); }
  const toStart = () => { pos = -0.25; if (gear.running) { pos0 = 0; base = (Math.floor(lastCount / 4) + 1) * 4; } };

  // ---- punching ----
  const sheet = { id: 'sheet', kind: 'piano', label: 'THE PAPER', tip: 'Click a hole into the paper, or close it again. Hold the button and draw to make many', on: panel, x: (READ + PX1) / 2, z: PZ, w: PX1 - READ, d: ROWS * RH, low: 0, h: 0.003 }; let punch = null;
  function cellAt() { if (sheet.hx === undefined) return null; const x = (sheet.hx + sheet.w / 2) / CW + pos, t = clamp(Math.round(ROWS / 2 - 0.5 - sheet.hz / RH), 0, ROWS - 1), c = Math.round(x); return { c, t, ...lies(c) }; }
  function doPunch() { const q = cellAt(); if (!q || (punch && punch.key === q.slot + '/' + q.col + '/' + q.t)) return; const p = book.slots[q.slot], had = p.cols[q.col] >> q.t & 1; if (!punch) punch = { on: !had }; punch.key = q.slot + '/' + q.col + '/' + q.t; if (!!had === punch.on) return; p.cols[q.col] ^= 1 << q.t; book.name = -1; const note = TEETH[p.teeth].notes[q.t]; if (punch.on && !gear.running) { port?.noteOn(note, 0.75); strike(q.t); } kit.say(punch.on ? 'HOLE' : 'CLOSED', `${noteName(note)}  BEAT ${Math.floor(q.col / 2) + 1}${q.col % 2 ? ' AND' : ''}`); port?.changed(); }
  function pluck(t) { sound(t, 0.8); strike(t); kit.say('TOOTH ' + (t + 1), noteName(TEETH[book.page.teeth].notes[t])); if (rec) { const { slot, col } = lies(Math.round(pos)); if (!(book.slots[slot].cols[col] >> t & 1)) { remember(); book.slots[slot].cols[col] |= 1 << t; book.name = -1; port?.changed(); } } }
  const change = (label, text, f) => { remember(); const p = book.page; f(p); book.name = -1; port?.changed(); kit.say(label, text); };

  // ---- controls ----
  F.kinds(kit, { skirt: '#3b4080', ridge: '#272b5c', mark: '#1a1d3d' }); const sh = (w, h, size, cols = 4) => sheetOf(w, h, size, cols), CAP = { y: 0.0056, roughness: 0.72 };
  kit.kind('letter', { geo: cap(0.0330, 0.0110, 0.0270, 0.0045), words: sh(0.0290, 0.0215, 60), ...CAP }).kind('word', { geo: cap(0.0540, 0.0110, 0.0270, 0.0045), words: sh(0.0510, 0.0190, 48), ...CAP }).kind('pick', { geo: cap(0.0960, 0.0110, 0.0270, 0.0045), words: sh(0.0920, 0.0190, 48), ...CAP }).kind('go', { geo: cap(0.0860, 0.0130, 0.0300, 0.0055), words: sh(0.0800, 0.0220, 60, 3), y: 0.0066, sink: 0.0036, roughness: 0.65 }).kind('small', { geo: cap(0.0840, 0.0110, 0.0290, 0.0045), words: sh(0.0800, 0.0200, 54), ...CAP })
    ;
  for (const q of [0, 1]) kit.kind('tooth' + q, { geo: cap(0.0860, 0.0034, 0.0096, 0.0012, 1), y: 0.0110, sink: 0, roughness: 0.3, words: { rect: [q ? 0.0240 : -0.0100, 0, 0.0320, 0.0190], w: 192, h: 114, size: 104, cols: 5, weight: 800 } }); // the letters stand in two rows, so they can be big
  F.controls(kit, { choice: '#f6ead2' }); 
  for (let t = 0; t < ROWS; t++) kit.add('tooth' + t % 2, { id: 'tooth' + t, label: 'TOOTH ' + (t + 1), tip: 'Plucks this tooth. With RECORD on it also makes the hole', text: SIGN[t], x: READ - 0.0440, z: rowZ(t), w: 0.0840, d: RH, h: 0.0130, tint: () => (t === 9 || t < 9 ? '#a86238' : '#c07c4a'), ink: '#fff2da', lit: () => lit[t] * 1.3, act: () => pluck(t) });
  book.buttons(kit, { slots: (i) => ({ x: -0.3180 + i * 0.0345, z: ZB }), chain: { x: -0.1690, z: ZB, w: 0.0440, sx: 0.80 }, copy: { x: -0.1175, z: ZB, sx: 0.96 }, clear: { x: -0.0635, z: ZB, sx: 0.96 }, shake: { x: -0.0095, z: ZB, sx: 0.96 }, before: { x: 0.0410, z: ZB, w: 0.0345 }, next: { x: 0.0755, z: ZB, w: 0.0345 } }, { letter: 'letter', word: 'word', arrow: 'letter' }, { w: 0.0345, W: 0.0540, d: 0.0290, on: '#ffcf8a', what: 'tune', heard: () => { if (!gear.running) toStart(); } });
  for (const id of ['clear', 'shake', 'before', 'next']) { const c = kit.by?.[id] || kit.controls.find((q) => q.id === id), f = c.act; c.act = (q) => { remember(); f(q); rebase(); }; }
  const B1 = { z: ZB, d: 0.0290 }, LONG = [8, 16, 24, 32];
  kit.add('pick', { id: 'long', label: 'LENGTH', tip: 'How long the paper is before it begins again', texts: LONG.map((n) => `\u25C2 ${n} BEATS \u25B8`), says: () => `\u25C2 ${book.page.cols.length / 2} BEATS \u25B8`, x: 0.1440, ...B1, w: 0.0980, color: '#f6ead2', act: (c) => { const i = LONG.indexOf(book.page.cols.length / 2), n = LONG[(i + (c.hx < 0 ? 3 : 1)) % 4]; change('LENGTH', n + ' BEATS', (p) => { const cols = p.cols; p.cols = Array.from({ length: n * 2 }, (_, k) => cols[k] ?? cols[k % cols.length]); }); rebase(); } });
  kit.add('pick', { id: 'teeth', label: 'TUNED TO', tip: 'Another comb: the same holes play other notes', texts: TEETH.map((t) => `\u25C2 ${t.name} \u25B8`), says: () => `\u25C2 ${TEETH[book.page.teeth].name} \u25B8`, x: 0.2420, ...B1, w: 0.0980, color: '#f6ead2', act: (c) => change('TUNED TO', '', (p) => { p.teeth = (p.teeth + (c.hx < 0 ? TEETH.length - 1 : 1)) % TEETH.length; queueMicrotask(() => kit.say('TUNED TO', TEETH[p.teeth].name)); }) });
  kit.add('word', { id: 'over', label: 'TURN OVER', tip: 'Puts the paper in upside down: high notes become low ones', text: 'FLIP', x: 0.3190, ...B1, w: 0.0520, sx: 0.90, color: '#c9d4ee', act: () => change('FLIP', 'UPSIDE DOWN', (p) => { p.cols = p.cols.map((c) => { let o = 0; for (let t = 0; t < ROWS; t++) if (c >> t & 1) o |= 1 << (ROWS - 1 - t); return o; }); }) });
  kit.add('word', { id: 'backwards', label: 'BACKWARDS', tip: 'Puts the paper in the wrong way round: the tune runs backwards', text: 'BACKW.', x: 0.3718, ...B1, w: 0.0520, sx: 0.92, color: '#c9d4ee', act: () => change('BACKWARDS', 'LAST NOTE FIRST', (p) => { p.cols = p.cols.map((_, i) => p.cols[(p.cols.length - i) % p.cols.length]); }) });
  kit.add('word', { id: 'undo', label: 'UNDO', tip: 'Takes the last change to the paper back, many steps (Backspace)', text: 'UNDO', x: 0.4248, ...B1, w: 0.0520, sx: 0.92, color: '#f6ead2', act: () => { const u = old.pop(); if (!u) { kit.say('UNDO', 'NOTHING LEFT'); return; } book.now = u[0]; book.page = u[1]; rebase(); kit.say('UNDO', 'PAPER ' + 'ABCD'[u[0]]); } });
  kit.add('word', { id: 'tostart', label: 'TO THE START', tip: 'Pulls the paper back to its beginning', text: 'REWIND', x: 0.4785, ...B1, w: 0.0530, sx: 0.96, color: '#f6ead2', act: () => { toStart(); kit.say('THE PAPER', 'AT THE START'); } });
  kit.add('go', { id: 'run', label: 'CLOCKWORK', tip: 'Winds it up: it turns by itself, in time with the studio (space bar)', texts: ['START', 'STOP', 'WAIT'], says: () => (!gear.running ? 'START' : clock.place(machine) === null ? 'WAIT' : 'STOP'), x: -0.4760, z: ZB, w: 0.0880, d: 0.0320, color: MINT, lit: () => (gear.running ? 0.6 : 0), act: () => { gear.running ? halt() : run(); } });
  kit.add('go', { id: 'rec', label: 'RECORD', tip: 'Teeth you pluck make holes where the paper is read (Enter)', text: 'RECORD', x: -0.3840, z: ZB, w: 0.0880, d: 0.0320, tint: () => (rec ? '#ff8f78' : '#e9b5a4'), lit: () => (rec ? (time * 3 % 1 < 0.5 ? 1 : 0.3) : 0), act: () => { rec = !rec; kit.say('RECORD', rec ? 'PLUCK THE TEETH' : 'OFF'); } });
  const PACE = ['HALF', 'NORMAL', 'DOUBLE']; kit.add('pick', { id: 'pace', label: 'SPEED', tip: 'How fast the clockwork turns: half the tempo of the studio, the same, or double', texts: PACE.map((t) => `\u25C2 ${t} \u25B8`), says: () => `\u25C2 ${PACE[pace]} \u25B8`, x: 0.0170, z: R1 + 0.0060, d: 0.0290, w: 0.0980, color: '#f6ead2', act: (c) => { pace = (pace + (c.hx < 0 ? 2 : 1)) % 3; rebase(); kit.say('SPEED', PACE[pace]); port?.changed(); } });
  const E = extras.controls(), S2 = { z: R2 + 0.0060, d: 0.0310 }; kit.add('letter', { ...E.before, id: 'soundBefore', x: 0.1860, ...S2, w: 0.0350, color: LEMON }); kit.add('letter', { ...E.next, id: 'soundNext', x: 0.2210, ...S2, w: 0.0350, color: LEMON }); kit.add('small', { ...E.surprise, x: 0.2870, ...S2, w: 0.0860, color: PINK }); kit.add('small', { ...E.back, x: 0.3750, ...S2, w: 0.0860, color: '#f6ead2' });
  kit.add('small', { id: 'fast', label: 'ITS TEMPO', tip: 'Sets the studio to the tempo this tune was written for', text: 'ITS TEMPO', x: 0.4720, ...S2, w: 0.0860, color: '#c9d4ee', act: () => { const r = PAPERS[book.name]; if (!r) { kit.say('ITS TEMPO', 'THIS ONE IS YOURS'); return; } clock.setBpm(r.bpm); kit.say('TEMPO', String(r.bpm)); } });
  kit.done(); kit.more([sheet, grip]);

  // ---- what one sees ----
  const strip = once('boxPaper', paperTex).clone(); strip.needsUpdate = true; const pw = PX1 - PX0, paper = new T.Mesh(new T.PlaneGeometry(pw, ROWS * RH + 0.020), new T.MeshStandardMaterial({ map: strip, roughness: 0.9 })); strip.wrapS = T.RepeatWrapping; strip.repeat.set(pw / (CW * 8), 1); paper.rotation.x = -Math.PI / 2; paper.position.set((PX0 + PX1) / 2, 0.0024, PZ); paper.receiveShadow = true; panel.add(paper);
  const HOLES = 420, holes = new Many(panel, once('boxHole', () => new T.PlaneGeometry(0.0146, 0.0088).rotateX(-Math.PI / 2)), HOLES, { material: new T.MeshBasicMaterial(), cast: false }), seam = new Many(panel, once('boxSeam', () => new T.PlaneGeometry(0.0022, ROWS * RH + 0.018).rotateX(-Math.PI / 2)), 7, { material: new T.MeshBasicMaterial(), cast: false }), reader = new Many(panel, once('boxRead', () => new T.BoxGeometry(0.0024, 0.0050, ROWS * RH + 0.016)), 1, { glow: true }); reader.put(0, READ, 0.0050, PZ).color(0, '#ffb060'); for (let i = 0; i < 7; i++) seam.color(i, '#c0482a');
  const wheel = new T.Mesh(once('boxCrank', crankGeo), new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.4 })); wheel.position.set(CR.x, 0.0010, CR.z); wheel.castShadow = wheel.receiveShadow = true; panel.add(wheel); const roll = new T.Mesh(once('boxRoll', rollGeo), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })); roll.position.set(PX1 + 0.0040, 0.0120, PZ); roll.castShadow = true; panel.add(roll);
  let seen = '', used = 0, known = null; const HOT = new T.Color('#ff9a3a');
  function show() {
    const key = pos.toFixed(3) + book.slots.map((p) => p.cols.join()).join('/') + book.now + book.chain; if (key === seen) return; seen = key; { const l = book.page.cols.join(); if (l !== known) { known = l; book.name = PAPERS.findIndex((q) => q.page.cols.join() === l); } } strip.offset.x = ((pos - 100 * 8 - (READ - PX0) / CW + 0.5) / 8) % 1; let n = 0, s = 0;
    const a = Math.ceil(pos - (READ - PX0) / CW + 0.6), b = Math.floor(pos + COLS - 0.4); for (let c = a; c <= b; c++) { const q = lies(c), x = READ + (c - pos) * CW, bits = book.slots[q.slot].cols[q.col]; if (q.col === 0 && s < 7) seam.put(s++, x - CW / 2, 0.0028, PZ); if (!bits) continue; const near = clamp(1 - Math.abs(c - pos) * 1.6, 0, 1); for (let t = 0; t < ROWS && n < HOLES; t++) if (bits >> t & 1) { holes.put(n, x, 0.0031, rowZ(t)); holes.rgb(n, 0.030 + HOT.r * near * 2.4, 0.026 + HOT.g * near * 2.4, 0.060 + HOT.b * near * 2.4); n++; } }
    for (let i = n; i < used; i++) holes.put(i, 0, -1, 0, 0, 1e-4, 1e-4, 1e-4); used = n; for (; s < 7; s++) seam.put(s, 0, -1, 0, 0, 1e-4, 1e-4, 1e-4);
    roll.rotation.z = pos * CW / ROLL;
  }
  const lcd = new Screen(panel, 0.3500, 0.0500, { px: 2200, color: '#bcd0ff', back: '#0c0f24', bright: 1.35 }); lcd.mesh.position.set(0.3430, 0.0016, R1 + 0.0010);
  const stand = { x: -0.57, z: 0.67, heading: 2.86 }, rail = { y: 0.066, z: 0.335 }, sd = shouldersAt(stand.x), hands = new Hands({ L: [sd[0] + 0.05, rail.y, rail.z], R: [sd[1] + 0.06, rail.y, rail.z] }, { shoulders: sd, range: [-0.53, 0.52], look: [-0.05, 0.08, 0.02] }), V3 = new T.Vector3(), place = (x, y, z) => { V3.set(x, y, z).applyEuler(panel.rotation).add(panel.position); return [V3.x, V3.y, V3.z]; };

  const gear = assemble(kit, {
    info, sound: 'musicbox', group, stand, rail, hands, tall: 0.38, camera: { eye: [0.300, 1.330, 1.030], look: [-0.018, 0.086, 0.018], fov: 30.4 },
    hint: 'Click holes into the paper. Hold the crank and turn it (or arrow up). Space: clockwork. Z to / and A to ;: teeth. Enter: record. 1-7: sounds. Backspace: undo. Esc: walk away',
    plug(p) { port = values.port = shelf.port = extras.port = p; sentTurn = 0; }, start() { run(); }, stop() { halt(); hand.speed = 0; want = 0; turning(0); },
    data: () => ({ params: values.all(), pattern: { slots: book.slots.map((p) => ({ teeth: p.teeth, cols: [...p.cols] })), now: book.now, chain: book.chain, pace, name: book.name } }),
    load(d) {
      gear.stop(); values.load(d?.params ?? SOUNDS[0].params); extras.load(null); book.reset(); const p = d?.pattern, good = (q) => q && Number.isInteger(q.teeth) && q.teeth >= 0 && q.teeth < TEETH.length && Array.isArray(q.cols) && LONG.includes(q.cols.length / 2) && q.cols.length <= MOST && q.cols.every((c) => Number.isInteger(c) && c >= 0 && c < 1 << ROWS);
      if (Array.isArray(p?.slots)) { book.slots = book.slots.map((s, i) => (good(p.slots[i]) ? copyOf(p.slots[i]) : i ? s : p.slots.length ? empty() : s)); book.name = -1; } if (Number.isInteger(p?.now) && p.now >= 0 && p.now < 4) book.now = p.now; book.chain = p?.chain === true; pace = [0, 1, 2].includes(p?.pace) ? p.pace : 1; if (Number.isInteger(p?.name) && p.name >= -1 && p.name < PAPERS.length) book.name = p.name; else if (p?.slots) book.name = PAPERS.findIndex((q) => q.page.teeth === book.page.teeth && q.page.cols.join() === book.page.cols.join()); old.length = 0; rec = false; pos = -0.25; kit.left = 0; seen = '';
    },
    press(c) { if (c === sheet) { punch = null; remember(); doPunch(); return true; } if (c === grip) { if (gear.running) { const at = pos; halt(); pos = at; } last = null; want = 0; return true; } }, release(c) { if (c === sheet) punch = null; if (c === grip) last = null; }, turn(c) { if (c === sheet || c === grip) return true; },
    letGo() { punch = null; last = null; crankKey = false; sheet.held = grip.held = false; want = 0; },
    key(code, down) {
      const t = KEY.indexOf(code); if (t >= 0) { const c = kit.by['tooth' + t]; if (down) gear.press(c.id); else c.held = false; return true; } const n = /^Digit([1-9])$/.exec(code); if (n) { if (down && SOUNDS[n[1] - 1]) { extras.choose(n[1] - 1); kit.say('SOUND ' + n[1], SOUNDS[n[1] - 1].name.toUpperCase()); } return true; }
      if (code === 'ArrowUp') { crankKey = down; if (down && gear.running) halt(); return true; } if (code === 'ArrowLeft' || code === 'ArrowRight') { if (down && !gear.running) { pos = Math.max(0, Math.round(pos) + (code === 'ArrowLeft' ? -2 : 2)); } return true; }
      const id = { Space: 'run', Enter: 'rec', Backspace: 'undo' }[code]; if (!id) return false; down ? gear.press(id) : gear.release(id); return true;
    },
    update(dt) {
      time += dt; if (sheet.held) doPunch(); hand.bpm = clock.bpm;
      if (gear.running) { const p = clock.place(machine); if (p !== null) { const at = p - (clock.machines.get(machine) || 0); pos = at < base ? Math.max(pos0 - 1, Math.min(pos0, pos)) : pos0 + (at - base) / per(); } turning(p === null ? 0 : [0.5, 1, 2][pace]); if (book.chain && p !== null) { const q = lies(Math.floor(pos + 0.5)); if (q.slot !== book.now) book.now = q.slot; } }
      else { // by hand: the angle of the mouse around the middle of the wheel
        let on = null; if (grip.held && grip.hx !== undefined) { const a = Math.atan2(grip.hz, grip.hx); let d = last === null ? 0 : a - last; last = a; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; want = damp(want, Math.abs(d) / TAU * 2 / Math.max(dt, 0.004) / (clock.bpm / 60), 14, dt); on = want; } else if (crankKey) on = 1;
        const was = pos, moved = hand.turn(on, dt) * PER_BEAT; if (moved > 0) { pos += moved; for (let c = Math.floor(was) + 1; c <= Math.floor(pos); c++) pluckColumn(c); } turning(hand.speed < 0.02 ? 0 : hand.speed);
      }
      const now = clock.time(); for (let i = later.length - 1; i >= 0; i--) if (now !== null && later[i][0] <= now) { strike(later[i][1]); later.splice(i, 1); }
      for (let t = 0; t < ROWS; t++) { lit[t] = lit[t] < 0.004 ? 0 : damp(lit[t], 0, 7, dt); if (hop[t]) { hop[t] = hop[t] < 0.01 ? 0 : damp(hop[t], 0, 9, dt); const c = kit.by['tooth' + t], y = Math.sin(time * 90 + t) * hop[t] * 0.0016; c.set.many.put(c.i, c.x, c.set.y + y, c.z); } } show(); { const own = -pos / 4 * TAU; if (grip.held && last !== null) { let d = (-last - Math.PI / 2 - angle) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; angle += d * Math.min(1, dt * 22); ahead = angle - own; } else angle = own + ahead; wheel.rotation.y = angle; } reader.glow(0, 0.35 + 0.8 * Math.max(...lit), 0, dt);
      if (grip.held || crankKey) { const r = CR.r * 0.74; hands.near(place(CR.x - Math.sin(angle) * r + 0.004, 0.048, CR.z - Math.cos(angle) * r + 0.012)); }
      const t = kit.telling, p = book.page, q = lies(Math.max(0, Math.floor(pos + 0.001))), i = shelf.current(); if (t) lcd.show([[t.label, 0.03, 0.30, 0.30, 'left'], [t.text, 0.97, 0.34, 0.40, 'right', '#ffffff']], t.unit);
      else lcd.show([[book.name >= 0 ? PAPERS[book.name].name : 'YOUR OWN PAPER', 0.03, 0.30, 0.36, 'left', '#ffffff'], ['PAPER ' + 'ABCD'[book.now], 0.97, 0.30, 0.28, 'right'], [i >= 0 ? SOUNDS[i].name.toUpperCase() : 'YOUR OWN SOUND', 0.03, 0.74, 0.28, 'left'], [`BEAT ${Math.floor(q.col / 2) + 1} OF ${p.cols.length / 2}`, 0.97, 0.74, 0.28, 'right']]);
    },
  });
  gear.load(null); gear.update(0.5); return gear;
}
