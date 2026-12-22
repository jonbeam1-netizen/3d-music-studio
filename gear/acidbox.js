// Gear 2: the acid box. Our own design: a small mustard enamel box with a carrying handle. Every
// step has its own little slider, so the tune is drawn on the panel like a line of hills, and three
// lit rows below it: play, accent, slide.
import * as T from '../lib/three.module.min.js';
import { Batch, rbox, cyl, tube, blob } from '../core/geo.js';
import { clamp, damp } from '../core/util.js';
import { KNOBS, PRESETS } from '../sound/gear/acidBox.js';
import { MORE } from './sounds.js';
import { CREAM, Many, Screen, Values, face, knobGeo, noteName, once, printed, words } from './parts.js';
import { Kit, assemble, cap } from './kit.js';
import { Hands, shouldersAt } from './hands.js';
import { Book } from './patterns.js';
import { STEP_CODES as CODES } from './beats.js';
import { BPM, swung } from './steps.js';

export const info = { id: 'acidbox', name: 'acid box', short: 'Acid box' };

const W = 0.90, D = 0.47, TILT = 0.17, MUSTARD = '#cf9222', DEEP = '#173531', SOUNDS = [...PRESETS, ...(MORE.acidBox || [])];
const LOW = 24, HIGH = 48; // C1 to C3
const colX = (i) => -0.341 + i * 0.0468 + Math.floor(i / 4) * 0.0085;
const Z = { knob: -0.1780, name: -0.1020, top: -0.0810, low: 0.0170, play: 0.0480, accent: 0.0835, slide: 0.1095, sign: 0.1365, head: 0.1640, foot: 0.1920 };
const noteZ = (p) => Z.low - (p - LOW) / (HIGH - LOW) * (Z.low - Z.top);
const DIALS = [['cutoff', -0.393, 0.028], ['resonance', -0.3170, 0.028], ['amount', -0.2400, 0.0190], ['decay', -0.1840, 0.0190], ['accent', -0.1280, 0.0190], ['tune', -0.0730, 0.0190], ['volume', 0.0540, 0.0190]];
const WAVE = { x: -0.0110, z: Z.knob }, SWING = 0.1090, TEMPO = { x: 0.1740, z: Z.knob, r: 0.026 }, RUN = { x: 0.3250, z: -0.1450 }, WINDOW = { x: 0.3250, z: -0.2020, w: 0.2160, d: 0.0430 };
const LABEL = { cutoff: 'CUTOFF', resonance: 'RESONANCE', amount: 'SWEEP', decay: 'DECAY', accent: 'ACCENT', tune: 'TUNE', volume: 'VOLUME' }, foot = (k) => -0.2390 + k * 0.0610 + (k > 3 ? 0.0120 : 0);

// Our own tunes. A number is the note (33 = low A), a dot is a rest, ! is loud, ~ slides into the next.
const tune = (text) => text.trim().split(/\s+/).map((t, i, all) => { const n = parseInt(t, 10); let last = 33; for (let k = i; k >= 0; k--) if (!Number.isNaN(parseInt(all[k], 10))) { last = parseInt(all[k], 10); break; } return { pitch: Number.isNaN(n) ? last : n, on: !Number.isNaN(n), accent: t.includes('!'), slide: t.includes('~') }; });
export const TUNES = [
  { name: 'Cellar Stairs', steps: tune('33! 33 45~ 43 . 36 33~ 40! 33 . 31~ 43 45! 33 28~ 31') },
  { name: 'Itchy Sweater', steps: tune('33! . 33 34~ 33 . 45! . 33 33 46~ 45 . 33! 34 .') },
  { name: 'Drip Drip', steps: tune('40! . . 40 . 28 . . 43! . 40~ 41 . 28 . 28~') },
  { name: 'Elevator Worm', steps: tune('26 26! 38~ 26 29 26 38! 41~ 38 26 26 33~ 34! 33 29~ 26') },
  { name: 'Tin Can Alley', steps: tune('36! . 36~ 48 . 36 43! . 36 . 46~ 48 43 . 39! 41~') },
  { name: 'Midnight Laundry', steps: tune('31! 31 31 . 34~ 36 . 31 31! 31 43 . 41~ 38 34 .') },
  { name: 'Snake Charmer', steps: tune('28! 29~ 32 . 33~ 32 29! 28 . 40~ 41 40! 32 . 29~ 28') },
];
const copyOf = (p) => p.map((q) => ({ ...q })), empty = () => Array.from({ length: 16 }, () => ({ pitch: 33, on: false, accent: false, slide: false }));
const madeUp = () => { const pick = (l) => l[Math.floor(Math.random() * l.length)], root = pick([28, 31, 33, 33, 36]), scale = pick([[0, 0, 0, 3, 5, 7, 10, 12, 12, 15], [0, 0, 0, 1, 7, 8, 12, 12, 13], [0, 0, 0, 3, 7, 12, 12, 10, -2]]), busy = 0.6 + Math.random() * 0.3; return Array.from({ length: 16 }, (_, i) => ({ pitch: clamp(root + (i % 8 === 0 ? 0 : pick(scale)), LOW, HIGH), on: i === 0 || Math.random() < busy, accent: Math.random() < 0.25, slide: Math.random() < 0.25 })); };
const tidy = (p) => empty().map((s, i) => { const q = Array.isArray(p) ? p[i] : null; return q && Number.isFinite(q.pitch) ? { pitch: clamp(Math.round(q.pitch), LOW, HIGH), on: !!q.on, accent: !!q.accent, slide: !!q.slide } : s; });
export const second = { params: SOUNDS[2].params, pattern: { slots: [TUNES[3].steps] } };

const print = () => printed(W - 0.008, D - 0.006, (p) => {
  p.x.fillStyle = DEEP; p.x.fillRect(0, 0, 4096, 4096); p.grain(7000, 'rgba(230,255,240,.018)');
  for (const [id, x, r] of DIALS) { p.ticks(x, Z.knob, r + 0.004, 8, 'rgba(241,228,200,.8)'); p.text(LABEL[id], x, Z.knob + r + (r > 0.025 ? 0.0150 : 0.0240), 0.0092, CREAM, { sp: 0.2 }); }
  p.ticks(SWING, Z.knob, 0.0230, 8, 'rgba(241,228,200,.8)'); p.text('SWING', SWING, Z.knob + 0.0430, 0.0092, CREAM, { sp: 0.2 });
  p.ticks(TEMPO.x, TEMPO.z, TEMPO.r + 0.004, 12, 'rgba(241,228,200,.8)', { big: 6 }); p.text('TEMPO', TEMPO.x, TEMPO.z + 0.0430, 0.0092, CREAM, { sp: 0.2 });
  // wave switch: a saw and a square
  const w = (pts) => { p.x.strokeStyle = CREAM; p.x.lineWidth = p.S(0.0018); p.x.lineJoin = 'round'; p.x.beginPath(); pts.forEach(([a, b], i) => p.x[i ? 'lineTo' : 'moveTo'](p.X(WAVE.x + a), p.Z(WAVE.z + b))); p.x.stroke(); };
  w([[-0.034, 0.006], [-0.021, -0.007], [-0.021, 0.006]]); w([[0.021, 0.006], [0.021, -0.007], [0.0285, -0.007], [0.0285, 0.006], [0.036, 0.006]]); p.text('WAVE', WAVE.x, Z.knob + 0.0430, 0.0092, CREAM, { sp: 0.2 });
  // the grid
  for (let i = 0; i < 16; i++) {
    const x = colX(i); p.field(x, (Z.name + Z.slide) / 2 + 0.0005, 0.0445, Z.slide - Z.name + 0.037, 0.006, Math.floor(i / 4) % 2 ? 'rgba(255,255,255,.045)' : 'rgba(255,255,255,.11)');
    for (let n = LOW; n <= HIGH; n++) { const m = n % 12, white = [0, 2, 4, 5, 7, 9, 11].includes(m); p.line(x - (m === 0 ? 0.0185 : white ? 0.012 : 0.008), noteZ(n), x + (m === 0 ? 0.0185 : white ? 0.012 : 0.008), noteZ(n), m === 0 ? 'rgba(241,228,200,.85)' : white ? 'rgba(241,228,200,.32)' : 'rgba(241,228,200,.12)', m === 0 ? 0.0012 : 0.0008); }
    p.field(x, (Z.top + Z.low) / 2, 0.0056, Z.low - Z.top + 0.012, 0.0028, '#0a1513');
    p.field(x, Z.sign, 0.0225, 0.021, 0.0045, 'rgba(6,16,14,.6)'); p.frame(x, Z.sign, 0.0225, 0.021, 0.0045, Math.floor(i / 4) % 2 ? '#8fb59a' : CREAM, 0.0011); p.text(CODES[i].slice(-1), x, Z.sign, 0.0125);
  }
  for (const [t, z] of [['NOTE', (Z.top + Z.low) / 2], ['PLAY', Z.play], ['ACCENT', Z.accent], ['SLIDE', Z.slide]]) p.text(t, -0.4055, z, 0.0108);
  const group = (t, a, b) => { p.line(a, Z.head, b, Z.head, 'rgba(241,228,200,.45)', 0.0011); const m = (a + b) / 2; p.field(m, Z.head, t.length * 0.0074 + 0.012, 0.013, 0.002, DEEP); p.text(t, m, Z.head, 0.0090, CREAM, { sp: 0.2 }); };
  group('PATTERNS', -0.4310, foot(3) + 0.028); group('MOVE THE TUNE', foot(4) - 0.028, foot(7) + 0.028); group('TUNES', 0.2900, 0.3540); group('SOUNDS', 0.3660, 0.4310);
  p.text('HIGH', -0.4055, Z.top + 0.004, 0.0085, '#a9c2b2'); p.text('LOW', -0.4055, Z.low - 0.004, 0.0085, '#a9c2b2');
});

const MID = 0.048 + Math.sin(TILT) * D / 2;
function shell(materials) {
  const B = new Batch(), g = new T.Group();
  B.within([0, MID, 0], [TILT, 0, 0], 1, () => {
    B.add('gloss', rbox(W + 0.05, 0.052, D + 0.05, 0.02, 4), { p: [0, -0.026, 0], c: MUSTARD }); // enamel tray
    for (const s of [-1, 1]) B.add('gloss', rbox(0.024, 0.022, D + 0.05, 0.010, 3), { p: [s * (W / 2 + 0.013), 0.003, 0], c: MUSTARD });
    for (const s of [-1, 1]) B.add('gloss', rbox(W + 0.05, 0.022, 0.024, 0.010, 3), { p: [0, 0.003, s * (D / 2 + 0.013)], c: MUSTARD });
    B.add('satin', rbox(W, 0.008, D, 0.002), { p: [0, -0.0035, 0], c: '#0f2421' });
    B.add('gloss', rbox(WINDOW.w + 0.010, 0.005, WINDOW.d + 0.010, 0.002), { p: [WINDOW.x, 0.0055, WINDOW.z], c: '#0a1513' });
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.add('metal', cyl(0.004, 0.004, 0.002, 12), { p: [x * (W / 2 - 0.011), 0.0065, z * (D / 2 - 0.011)], c: '#c7cbc4' });
    // the handle folds down behind
    for (const s of [-1, 1]) B.add('metal', cyl(0.012, 0.012, 0.018, 16), { p: [s * 0.2, 0.004, -D / 2 - 0.03], r: [0, 0, Math.PI / 2], c: '#b9bdb6' });
    B.add('metal', tube([[-0.2, 0.004, -D / 2 - 0.03], [-0.2, 0.045, -D / 2 - 0.055], [-0.17, 0.066, -D / 2 - 0.066], [0, 0.068, -D / 2 - 0.067], [0.17, 0.066, -D / 2 - 0.066], [0.2, 0.045, -D / 2 - 0.055], [0.2, 0.004, -D / 2 - 0.03]], 0.0055, 44, 8), { c: '#b9bdb6' });
    B.add('matte', rbox(0.24, 0.024, 0.022, 0.010, 3), { p: [0, 0.068, -D / 2 - 0.067], r: [0.4, 0, 0], c: '#5a3320' });
  });
  B.add('satin', rbox(W - 0.06, 0.03, D - 0.08, 0.006), { p: [0, 0.024, 0], c: '#241a10' }); B.add('satin', rbox(W - 0.06, 0.07, 0.03, 0.006), { p: [0, 0.045, -D / 2 + 0.06], c: '#241a10' });
  for (const x of [-1, 1]) { B.add('matte', blob(0.05, 0.028, 0.05, 0.8, 16, 10), { p: [x * 0.39, 0.013, 0.17], c: '#1a1310' }); B.add('wood', rbox(0.05, 0.075, 0.05, 0.012, 2), { p: [x * 0.39, 0.038, -0.17], c: '#c48a55' }); }
  for (let i = 0; i < 4; i++) B.add('metal', cyl(0.0085, 0.0085, 0.02, 14), { p: [0.12 + i * 0.07, 0.075, -D / 2 - 0.012], r: [Math.PI / 2, 0, 0], c: '#b9bdb6' });
  B.build(materials, g); return g;
}

export function build({ materials, clock }) {
  const group = once('acidbox', () => shell(materials)).clone(), panel = new T.Group(); group.name = info.name;
  panel.position.set(0, MID + 0.0012, 0); panel.rotation.x = TILT; group.add(panel);
  panel.add(face(once('acidPrint', print), W - 0.008, D - 0.006));

  const names = once('acidNotes', () => words(Array.from({ length: HIGH - LOW + 1 }, (_, i) => noteName(LOW + i)), { w: 128, h: 64, size: 50, cols: 5 }));
  const tags = new Many(panel, once('acidTag', () => rbox(0.040, 0.007, 0.0205, 0.0025)), 16, { labels: { map: names.map, rect: [0, 0, 0.038, 0.019] } });
  const caps = new Many(panel, once('acidCap', () => rbox(0.0355, 0.013, 0.0135, 0.0035, 2)), 16, { glow: true });
  const mark = new T.Mesh(once('acidMark', () => { const s = new T.Shape(), h = new T.Path(), a = 0.0236, b = (Z.slide - Z.name) / 2 + 0.0195, r = (q, x, z) => { q.moveTo(-x + 0.006, -z); q.lineTo(x - 0.006, -z); q.quadraticCurveTo(x, -z, x, -z + 0.006); q.lineTo(x, z - 0.006); q.quadraticCurveTo(x, z, x - 0.006, z); q.lineTo(-x + 0.006, z); q.quadraticCurveTo(-x, z, -x, z - 0.006); q.lineTo(-x, -z + 0.006); q.quadraticCurveTo(-x, -z, -x + 0.006, -z); }; r(s, a, b); r(h, a - 0.0016, b - 0.0016); s.holes.push(h); return new T.ShapeGeometry(s, 6).rotateX(-Math.PI / 2); }), new T.MeshBasicMaterial({ color: new T.Color('#ffd58a').multiplyScalar(1.6) }));
  panel.add(mark);
  const text = new Screen(panel, WINDOW.w, WINDOW.d, { px: 2600, bright: 1.6 }); text.mesh.position.set(WINDOW.x, 0.0084, WINDOW.z);
  const values = new Values(KNOBS), kit = new Kit('acid', { panel, group, values }); let port = null, time = 0, sel = 0, sliding = null, running = false, place = null, swing = 0; const open = new Set();
  const book = new Book({ empty, isEmpty: (p) => p.every((q) => !q.on), copyOf, random: madeUp, changed: () => { hush(); port?.changed(); }, ready: TUNES, give: (i) => copyOf(TUNES[i].steps) }), page = () => book.page, hush = () => { if (!running) quiet(); };

  // ---- controls ----
  const W1 = { w: 0.0600, d: 0.0290, z: Z.foot }, sheet = (w, h, size, cols = 4) => ({ rect: [0, 0, w, h], w: Math.round(w * 3800), h: Math.round(h * 3800), size, cols, weight: 800 }), SKIRT = { skirt: '#21150d', ridge: '#120b07' };
  kit.kind('knob', { look: 'knob', geo: () => knobGeo(0.0190, 0.0175, 10, SKIRT), y: 0.0003 }).kind('big', { look: 'knob', geo: () => knobGeo(0.0280, 0.0200, 14, SKIRT), y: 0.0003 }).kind('lever', { look: 'switch', geo: cap(0.0220, 0.0120, 0.0160, 0.005), y: 0.0065, sink: 0 })
    .kind('play', { geo: cap(0.0400, 0.0140, 0.0340, 0.0055), y: 0.0075, sink: 0.0042 }).kind('bit', { geo: cap(0.0400, 0.0100, 0.0185, 0.0045), y: 0.0055, sink: 0.0030 }).kind('run', { geo: cap(0.2160, 0.0130, 0.0320, 0.006), y: 0.0070, sink: 0.0040, words: sheet(0.1200, 0.0260, 82, 1) })
    .kind('letter', { geo: cap(0.0340, 0.0105, 0.0265, 0.0045), y: 0.0054, words: sheet(0.0290, 0.0220, 62) }).kind('word', { geo: cap(0.0585, 0.0105, 0.0265, 0.0045), y: 0.0054, words: sheet(0.0560, 0.0190, 54) });
  const HUE = { cutoff: '#e4573d', resonance: '#e4573d', amount: '#7fc4b2', decay: '#7fc4b2', accent: '#ef8a5a' };
  for (const [id, x, q] of DIALS) kit.add(q > 0.025 ? 'big' : 'knob', { id, param: id, name: LABEL[id], label: LABEL[id], ...(id === 'accent' ? { tip: 'How much louder and sharper the ACCENT steps are' } : {}), x, z: Z.knob, w: q * 2.1, d: q * 2.1, h: 0.020, color: HUE[id] || CREAM });
  kit.add('knob', { id: 'swing', label: 'SWING', tip: 'Every second step comes a little late, so it dances', x: SWING, z: Z.knob, w: 0.040, d: 0.040, h: 0.020, home: 0, get: () => swing, put: (u) => { swing = u; kit.say('SWING', String(Math.round(u * 100)), u); port?.changed(); } });
  kit.add('big', { id: 'tempo', kind: 'knob', label: 'TEMPO', tip: 'Speed of the whole studio, in beats a minute', x: TEMPO.x, z: TEMPO.z, w: 0.058, d: 0.058, h: 0.021, home: BPM.home, get: () => (clock.bpm - BPM.min) / (BPM.max - BPM.min), put: (u) => { clock.setBpm(BPM.min + u * (BPM.max - BPM.min)); kit.say('TEMPO', String(clock.bpm)); } });
  kit.add('lever', { id: 'wave', label: 'WAVE', tip: 'Left the buzzy saw, right the hollow square', x: WAVE.x, z: WAVE.z, w: 0.076, d: 0.030, h: 0.014, travel: 0.0140, get: () => values.v.wave, act: () => { values.set('wave', values.v.wave < 0.5 ? 1 : 0); kit.say('WAVE', values.v.wave ? 'SQUARE' : 'SAW'); } });
  const waiting = () => running && place === null, here = (i) => place !== null && Math.floor(place) % 16 === i;
  kit.add('run', { id: 'run', label: 'START / STOP', tip: 'Starts and stops the tune (space bar)', texts: ['START', 'STOP', 'WAIT'], says: () => (waiting() ? 'WAIT' : running ? 'STOP' : 'START'), x: RUN.x, z: RUN.z, w: 0.2180, d: 0.0340, color: '#f0b04a', ink: '#2a1408', act: () => (running ? gear.stop() : gear.start()), lit: () => (waiting() ? (time * 3.2 % 1 < 0.5 ? 1.6 : 0) : running ? 0.6 + 0.6 * Math.pow(1 - (place / 4 % 1), 2) : 0.08) });
  const row = (set, id, field, label, tip, z, d, color, k) => { for (let i = 0; i < 16; i++) kit.add(set, { id: id + i, kind: 'key', label: label + ' ' + (i + 1), tip, i, x: colX(i), z, w: 0.0420, d, h: set === 'play' ? 0.015 : 0.011, act: () => { const q = page()[i]; sel = i; q[field] = !q[field]; if (q.on && field !== 'slide') hear(); port?.changed(); }, tint: () => (page()[i][field] ? color : field === 'on' ? '#40544a' : '#3d4a42'), lit: () => (page()[i][field] ? (page()[i].on ? (here(i) ? 4.7 : k) : 0.35) : here(i) && field === 'on' ? 0.9 : 0) }); };
  row('play', 'step', 'on', 'PLAY', 'This step sounds, or is a rest', Z.play, 0.0355, '#8fce3c', 1.1); row('bit', 'accent', 'accent', 'ACCENT', 'This step is louder and sharper (key A)', Z.accent, 0.022, '#ff6a35', 1.4); row('bit', 'slide', 'slide', 'SLIDE', 'This note slides into the next one (key S)', Z.slide, 0.022, '#46a8f0', 1.4);
  kit.by = {}; for (let i = 0; i < 16; i++) kit.controls.push({ id: 'note' + i, kind: 'slider', label: 'NOTE ' + (i + 1), tip: 'Up is a higher note', i, x: colX(i), z: (Z.name - 0.0105 + Z.low + 0.0075) / 2, w: 0.0440, d: Z.low - Z.name + 0.018, h: 0.012 });
  book.buttons(kit, { slots: (i) => ({ x: -0.4130 + i * 0.0355, z: Z.foot }), chain: { x: foot(0), z: Z.foot }, copy: { x: foot(1), z: Z.foot }, clear: { x: foot(2), z: Z.foot }, shake: { x: foot(3), z: Z.foot }, before: { x: 0.3045, z: Z.foot, w: 0.0350 }, next: { x: 0.3395, z: Z.foot, w: 0.0350 } }, { letter: 'letter', word: 'word', arrow: 'letter' }, { w: 0.0350, W: 0.0600, d: 0.0290, what: 'tune' });
  const move = (id, label, tip, k, f) => kit.add('word', { id, label, tip, text: label, x: foot(k), ...W1, color: '#d9d2c4', act: () => { f(); kit.say('THE TUNE', 'MOVED ' + label); port?.changed(); } }), by = (n) => { const p = page(); if (p.every((q) => q.pitch + n >= LOW && q.pitch + n <= HIGH)) for (const q of p) q.pitch += n; };
  move('earlier', 'EARLIER', 'The whole tune one step earlier', 4, () => page().push(page().shift())); move('later', 'LATER', 'The whole tune one step later', 5, () => page().unshift(page().pop())); move('lower', 'LOWER', 'All notes a half step down', 6, () => by(-1)); move('higher', 'HIGHER', 'All notes a half step up', 7, () => by(1));
  const soundNow = () => SOUNDS.findIndex((q) => Object.keys(q.params).every((id) => Math.abs(values.v[id] - q.params[id]) < 1e-6)); let lastSound = 0;
  const sound = (d) => { const now = soundNow(), i = lastSound = ((now < 0 ? lastSound : now) + d + SOUNDS.length) % SOUNDS.length; for (const id in SOUNDS[i].params) values.set(id, SOUNDS[i].params[id]); kit.say('SOUND ' + (i + 1), SOUNDS[i].name.toUpperCase()); hear(); };
  kit.add('letter', { id: 'soundBefore', label: 'SOUND BEFORE', tip: 'The ready-made sound before this one', text: '\u25C0', x: 0.3810, z: Z.foot, w: 0.0350, d: 0.0290, color: '#7fc4b2', act: () => sound(-1) }); kit.add('letter', { id: 'soundNext', label: 'NEXT SOUND', tip: 'The next ready-made sound', text: '\u25B6', x: 0.4160, z: Z.foot, w: 0.0350, d: 0.0290, color: '#7fc4b2', act: () => sound(1) });
  kit.done();

  const on = (pitch, vel, at, slide) => { open.add(pitch); port?.noteOn(pitch, vel, at, slide); }, off = (pitch, at) => port?.noteOff(pitch, at);
  function quiet() { port?.unqueue(); for (const p of open) off(p, 0); open.clear(); sliding = null; }
  const machine = { forget: quiet, // the song jumped
   
    // `sliding` = the note that is still held because it slides into this step
    play(step, at0, len, count) {
      const s = book.slots[book.slotFor(count)][step], next = book.slots[book.slotFor(count + 1)][(step + 1) % 16], from = sliding, at = at0 + swung(step, len, swing); sliding = null;
      if (!s.on) { if (from !== null) off(from, at); return; }
      on(s.pitch, s.accent ? 1 : 0.7, at, from !== null ? 60 : 0);
      if (from !== null && from !== s.pitch) off(from, at);
      if (s.slide && next.on) sliding = s.pitch; else off(s.pitch, at + len * 0.55);
    },
  };
  function hear() { if (running) return; const t = clock.time(), p = page()[sel]; quiet(); on(p.pitch, p.accent ? 1 : 0.7, 0, 0); if (t !== null) off(p.pitch, t + 0.18); }
  const setNote = (i, pitch) => { pitch = clamp(Math.round(pitch), LOW, HIGH); const s = page()[i]; if (s.pitch === pitch) return; s.pitch = pitch; kit.say('NOTE ' + (i + 1), noteName(pitch)); port?.changed(); hear(); };

  const stand = { x: -0.52, z: 0.60, heading: 2.86 }, rail = { y: 0.062, z: 0.286 }, sh = shouldersAt(stand.x), hands = new Hands({ L: [sh[0] + 0.12, rail.y, rail.z], R: [sh[1] + 0.11, rail.y, rail.z] }, { shoulders: sh, range: [-0.43, 0.43], look: [0, 0.06, 0.04] });
  const gear = assemble(kit, {
    info, sound: 'acidBox', group, stand, rail, hands, camera: { eye: [0.26, 1.20, 0.95], look: [-0.030, 0.076, 0.010], fov: 30 }, repeats: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
    hint: 'Drag the sliders to pick notes, click the rows. 1-8 and Q-I: play. Arrows: pick a step and its note. A: accent. S: slide. Space: start or stop. Esc: walk away',
    plug(p) { port = values.port = p; },
    data: () => ({ params: values.all(), pattern: { slots: book.slots.map(copyOf), now: book.now, chain: book.chain, swing } }),
    load(d) { values.load(d?.params); const p = d?.pattern; book.reset(); if (Array.isArray(p) && p.length === 16) book.slots[0] = tidy(p); else if (Array.isArray(p?.slots)) p.slots.slice(0, 4).forEach((q, i) => { if (Array.isArray(q)) book.slots[i] = tidy(q); }); book.now = clamp(p?.now | 0, 0, 3); book.chain = p?.chain === true; swing = clamp(Number.isFinite(p?.swing) ? p.swing : 0, 0, 1); sel = 0; kit.left = 0; kit.letGo(); },
    start() { if (running) return; quiet(); running = true; clock.start(machine); },
    stop() { if (running) { running = false; place = null; clock.stop(machine); } quiet(); },
    press(c) { // the sliders of the notes; everything else is the kit's
      if (c.kind !== 'slider') return false; const p = page(); sel = c.i; c.raw = p[c.i].pitch; const z = c.z + (c.hz ?? 0), at = noteZ(c.raw); if (c.hz !== undefined && z > Z.top - 0.006 && Math.abs(z - at) > 0.010) { c.raw = LOW + (Z.low - z) / (Z.low - Z.top) * (HIGH - LOW); setNote(c.i, c.raw); } else hear(); kit.say('NOTE ' + (c.i + 1), noteName(p[c.i].pitch)); return true;
    },
    home(c) { if (c.kind !== 'slider') return undefined; c.raw = undefined; sel = c.i; setNote(c.i, 33); kit.say('NOTE ' + (c.i + 1), noteName(33)); return true; }, // the deep A every row is built on
    turn(c, amount, dx, dy = 0) { if (c.kind !== 'slider') return false; c.raw = clamp((c.raw ?? page()[c.i].pitch) - dy / 6.5, LOW, HIGH); setNote(c.i, c.raw); return true; },
    key(code, down) {
      const i = CODES.indexOf(code), id = code === 'Space' ? 'run' : i >= 0 ? 'step' + i : code === 'KeyA' ? 'accent' + sel : code === 'KeyS' ? 'slide' + sel : null;
      if (id) { down ? gear.press(id) : (gear.release(id), code === 'KeyA' || code === 'KeyS' ? kit.controls.forEach((c) => { if (/^(accent|slide)\d/.test(c.id)) c.held = false; }) : 0); return id; }
      const a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[code]; if (!a) return false;
      if (down) { if (a[0]) { sel = (sel + a[0] + 16) % 16; kit.say('NOTE ' + (sel + 1), noteName(page()[sel].pitch)); } else setNote(sel, page()[sel].pitch + a[1]); }
      return true;
    },
    update(dt) {
      time += dt; place = running ? clock.place(machine) : null; if (place !== null && book.chain) book.now = book.slotFor(Math.floor(place) - clock.machines.get(machine));
      page().forEach((q, i) => {
        const x = colX(i), sl = kit.by['note' + i], lit = q.on ? (here(i) ? 3.2 : 0.55) : 0, key = q.pitch * 2 + (q.on ? 1 : 0); sl.shown = damp(sl.shown ?? noteZ(q.pitch), noteZ(q.pitch), 40, dt);
        if (sl.key !== key) { sl.key = key; tags.put(i, x, 0.0035, Z.name).cell(i, names.cell(noteName(q.pitch)), q.on ? '#ffcf7a' : '#7d8f83').color(i, '#0b1a17'); caps.color(i, q.on ? '#ffcf7a' : '#5e6d62'); }
        if (Math.abs((sl.at ?? 9) - sl.shown) > 1e-5) { sl.at = sl.shown; caps.put(i, x, 0.0085, sl.shown); } if (Math.abs(caps.glows.array[i] - lit) > 2e-3) caps.glow(i, lit, 30, dt);
      });
      mark.position.x = damp(mark.position.x, colX(sel), 40, dt); mark.position.y = 0.0012; mark.position.z = (Z.name + Z.slide) / 2 + 0.0005;
      const t = kit.telling, k = soundNow(); if (t) text.show([[t.label, 0.5, 0.27, 0.31], [t.text, 0.5, t.unit === null ? 0.70 : 0.59, 0.40, 'center', '#ffe9cc']], t.unit); else text.show([[book.name >= 0 ? TUNES[book.name].name.toUpperCase() : 'MY OWN TUNE', 0.5, 0.29, 0.35], [`${clock.bpm} BPM   ${k >= 0 ? SOUNDS[k].name.toUpperCase() : 'MY OWN SOUND'}`, 0.5, 0.74, 0.25, 'center', '#ffe9cc']]);
      if (place !== null) hands.follow(place, (i) => page()[i].on, (i) => stepAt[i]);
    },
  });
  const stepAt = Array.from({ length: 16 }, (_, i) => kit.at(kit.by['step' + i], kit.by['step' + i].d * 0.40));
  Object.defineProperty(gear, 'running', { get: () => running }); gear.load(null); gear.update(0.5); return gear;
}
