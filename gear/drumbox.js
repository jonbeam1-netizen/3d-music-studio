// Gear 1: the boomy drum machine. Our own design: plum panel between wooden cheeks, 16 chunky
// keys in blue, mint, lilac and rose, 16 drum pads, and four big knobs that always belong to the
// drum you picked: a knob that drum does not have slips down into the panel.
import * as T from '../lib/three.module.min.js';
import { Batch, rbox, cyl } from '../core/geo.js';
import { DRUMS } from '../sound/gear/boomyDrums.js';
import { CREAM, Many, Screen, Values, face, knobGeo, once, printed } from './parts.js';
import { Kit, assemble, cap } from './kit.js';
import { Hands, shouldersAt } from './hands.js';
import { BLANK, SEMI_WORDS, cellOf, rowsOf } from './patterns.js';
import { Beats, STEP_CODES as CODES } from './beats.js';
import { KIT_KNOB, Kits, allNames } from './kits.js';

export const info = { id: 'drumbox', name: 'drum machine', short: 'Drum machine' };

const W = 1.04, D = 0.56, TILT = 0.15, PLUM = '#33203c';
// the pads, in the order they lie: [drum, word on the pad, what it is for, first settings]
const PADS = [['kick', 'KICK', 'kick', [0.8, 0.45, 0.75]], ['snare', 'SNARE', 'snare', [0.75, 0.55, 0.5]], ['clap', 'CLAP', 'clap', [0.72]], ['closedHat', 'HAT', 'hat', [0.66, 0.5, 0.45]], ['openHat', 'OPEN HAT', 'open', [0.6, 0.5, 0.55]], ['cymbal', 'CYMBAL', 'none', [0.6]], ['rim', 'RIM', 'extra', [0.7]], ['claves', 'CLAVES', 'extra', [0.66]],
  ['lowTom', 'LOW TOM', 'extra', [0.72]], ['midTom', 'MID TOM', 'extra', [0.72]], ['highTom', 'HI TOM', 'extra', [0.72]], ['lowConga', 'LOW CONGA', 'extra', [0.7]], ['midConga', 'MID CONGA', 'extra', [0.7]], ['highConga', 'HI CONGA', 'extra', [0.7]], ['cowbell', 'COWBELL', 'extra', [0.6]], ['shaker', 'SHAKER', 'extra', [0.7]]];
const IDS = PADS.map((p) => p[0]), N = PADS.length, OF = Object.fromEntries(DRUMS.map((d) => [d.id, d])), HUE = ['#ff8a4c', '#5fb0ff', '#ff7fae', '#5fdc9a', '#5fdc9a', '#ffe07a', '#b99bff', '#b99bff', '#ffb257', '#ffb257', '#ffb257', '#56d3cf', '#56d3cf', '#56d3cf', '#e9e08a', '#c9d2e6'];
const KNOBS = [{ id: 'volume', label: 'VOLUME', min: 0, max: 1, default: 0.8 }, KIT_KNOB, ...PADS.flatMap(([id, name, , f]) => [{ id: id + '.level', label: name + ' LEVEL', min: 0, max: 1, default: f[0] }, ...OF[id].knobs.map((k) => ({ id: id + '.' + k, label: name + ' ' + { tone: 'TONE', tune: 'TUNE', decay: 'LENGTH', snap: 'SNAP' }[k], min: 0, max: 1, default: (k === 'decay' ? f[2] : f[1]) ?? 0.5 }))])];
const KEYS = ['#256aa3', '#27825a', '#5b41b4', '#a5325c'];
// Our own beats. x a hit, X a loud one, f a double hit
export const BEATS = [
  { name: 'Long Way Home', rows: { kick: 'X.....x..x......', snare: '....X.......X...', clap: '............x..x', closedHat: 'x.x.x.x.x.xxx.x.', openHat: '......x.......x.', lowTom: '.........x....x.' } },
  { name: 'Porch Light', rows: { kick: 'X...X...X...X...', snare: '............X...', clap: '....x..x....x..x', closedHat: '..x...x...x...x.', openHat: '..............x.', lowTom: 'x..x..x...x..x..' } },
  { name: 'Trunk Rattler', rows: { kick: 'X......x..X.....', snare: '........X.......', closedHat: 'x.x.xfx.x.xxx.xf', openHat: '..............x.', cowbell: '...x......x.....' } },
  { name: 'Roller Rink', rows: { kick: 'X..x..X...X..x..', clap: '....X.......X...', closedHat: 'x.xxx.xxx.xxx.xx', cowbell: 'x.x..x.x..x.x...', highConga: '..x..x....x..x..' } },
  { name: 'Beach Towel', rows: { kick: 'X.....x.X.....x.', rim: 'x..x..x...x.x...', shaker: 'xxXxxxXxxxXxxxXx', lowConga: '......x.......xx', highConga: '..x.x.....x.x...', midConga: '.......x........' } },
  { name: 'Cardboard Robot', rows: { kick: 'X..X..X...X.X...', snare: '....X.......X..x', closedHat: 'x.x.x.x.x.x.x.x.', highTom: '........x.......', midTom: '.........x......', lowTom: '..........xx....', claves: '...x..x...x.....' } },
  { name: 'Two In The Morning', rows: { kick: 'X.........x.....', snare: '....x.......x...', closedHat: 'x...x...x...x...', rim: '..x..x...x..x...', cymbal: 'X...............' } },
  { name: 'Parade Of Snails', rows: { kick: 'X.......X.......', clap: '........X.....x.', lowTom: '..x...x.........', midTom: '..........x.....', highTom: '............x.xx', shaker: 'x.x.x.x.x.x.x.x.', openHat: '....x.......x...' } },
];
export const second = { pattern: { slots: [rowsOf(BEATS[1], IDS)] } };

const px = (i) => -0.4650 + (i % 8) * 0.0735, pz = (i) => (i < 8 ? -0.2360 : -0.1905), stepX = (i) => -0.4486 + i * 0.0577 + Math.floor(i / 4) * 0.0105;
const KEYZ = 0.1020, SIGN = 0.1610, LOW = 0.2270, HEAD = 0.1975, WINDOW = { x: -0.2078, z: -0.0960, w: 0.5900, d: 0.1220 }, TEXT = { x: 0.3080, z: -0.2330, w: 0.3760, d: 0.0540 };
const BIG = [0.1640, 0.2600, 0.3560, 0.4520], BIGZ = -0.1500, ROW = -0.0420, TEMPO = 0.1640, SMALL = [0.2360, 0.2920, 0.3480], word = (k) => -0.3000 + k * 0.0600 + (k > 3 ? 0.0110 : 0) + (k > 7 ? 0.0110 : 0);
const TUNED = ['kick', 'snare', 'lowTom', 'midTom', 'highTom', 'lowConga', 'midConga', 'highConga', 'cowbell'];

const KITROW = { z: 0.0290, x: -0.3920, beat: -0.2340, reset: -0.1670, lamp: (n) => -0.1080 + n * 0.0284 + (n ? 0.0060 : 0) };
const OWN = Object.fromEntries(PADS.map((p) => [p[0], p[1]]));
const print = () => printed(W - 0.008, D - 0.006, (p) => {
  p.x.fillStyle = PLUM; p.x.fillRect(0, 0, 4096, 4096); p.grain(9000, 'rgba(255,240,255,.018)', 'rgba(0,0,0,.05)'); const small = (t, x, z, h = 0.0100) => p.text(t, x, z, h, CREAM, { sp: 0.3 });
  p.field(0.3080, BIGZ + 0.0080, 0.3920, 0.0940, 0.008, 'rgba(255,255,255,.085)'); ['LEVEL', 'TONE / TUNE', 'LENGTH', 'SNAP'].forEach((t, i) => { p.ticks(BIG[i], BIGZ, 0.0340, 8, 'rgba(241,228,200,.75)', { len: 0.0030 }); small(t, BIG[i], BIGZ + 0.0455, 0.0110); });
  p.ticks(TEMPO, ROW, 0.0325, 24, CREAM, { big: 4 }); small('TEMPO', TEMPO, ROW + 0.0430, 0.0110); ['VOLUME', 'SWING', 'ACCENT'].forEach((t, i) => { p.ticks(SMALL[i], ROW, 0.0190, 8, 'rgba(241,228,200,.75)', { len: 0.0020 }); small(t, SMALL[i], ROW + 0.0290, 0.0095); });
  for (let i = 0; i < 16; i++) { p.field(stepX(i), SIGN, 0.0270, 0.0230, 0.0045, 'rgba(12,6,16,.6)'); p.frame(stepX(i), SIGN, 0.0270, 0.0230, 0.0045, ['#7cc0f0', '#74d8a8', '#b39cf6', '#f58fb2'][i >> 2], 0.0013); p.text(CODES[i].slice(-1), stepX(i), SIGN, 0.0135); }
  const group = (t, a, b) => { p.line(a, HEAD, b, HEAD, 'rgba(241,228,200,.45)', 0.0012); const m = (a + b) / 2, w = t.length * 0.0078 + 0.012; p.field(m, HEAD, w, 0.014, 0.002, PLUM); small(t, m, HEAD, 0.0095); };
  p.field(-0.1950, KITROW.z - 0.0040, 0.6260, 0.0590, 0.008, 'rgba(255,255,255,.085)'); small('DRUM KIT', KITROW.x, KITROW.z - 0.0265, 0.0100); small('STRAIGHT TO A KIT', 0.0350, KITROW.z - 0.0265, 0.0095); // the row of the kits
  group('PATTERNS', -0.5000, word(3) + 0.028); group('THE KEYS WRITE', word(4) - 0.028, word(7) + 0.028); group('THE CHOSEN DRUM', word(8) - 0.028, word(11) + 0.028); group('BEAT', 0.4330, 0.5050);
});

const TILT_FRONT = 0.052, MID = TILT_FRONT + Math.sin(TILT) * D / 2;
function shell(materials) {
  const B = new Batch(), group = new T.Group(), mid = MID;
  B.within([0, mid, 0], [TILT, 0, 0], 1, () => {
    B.add('satin', rbox(W + 0.004, 0.03, D + 0.002, 0.004), { p: [0, -0.012, 0], c: '#241729' });
    for (const s of [-1, 1]) B.add('metal', rbox(0.004, 0.006, D - 0.004, 0.0015), { p: [s * (W / 2 - 0.0005), 0.0045, 0], c: '#c79a55' });
    for (const q of [WINDOW, TEXT]) B.add('matte', rbox(q.w + 0.012, 0.006, q.d + 0.012, 0.0025), { p: [q.x, 0.0078, q.z], c: '#120c15' });
    for (let i = 0; i < 4; i++) B.add('matte', rbox(0.2535, 0.004, 0.096, 0.002), { p: [stepX(i * 4 + 1.5), 0.0065, KEYZ], c: '#170e1b' }); // dark beds under the keys
  });
  B.add('satin', rbox(W - 0.02, 0.05, D - 0.04, 0.006), { p: [0, 0.031, 0], c: '#1b131f' }); B.add('satin', rbox(W - 0.02, 0.112, 0.03, 0.006), { p: [0, 0.064, -D / 2 + 0.02], c: '#1b131f' });
  for (const s of [-1, 1]) { // wooden cheeks
    const sh = new T.Shape(), z0 = D / 2 + 0.022, z1 = -D / 2 - 0.018; sh.moveTo(z0, 0.008); sh.lineTo(z0, 0.05); sh.quadraticCurveTo(z0, 0.074, z0 - 0.026, 0.077); sh.lineTo(z1 + 0.02, 0.158); sh.quadraticCurveTo(z1, 0.161, z1, 0.142); sh.lineTo(z1, 0.008); sh.closePath();
    const g = new T.ExtrudeGeometry(sh, { depth: 0.026, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 3, curveSegments: 10 }); g.translate(0, 0, -0.013); g.rotateY(-Math.PI / 2);
    B.add('lacquer', g, { p: [s * (W / 2 + 0.0205), 0, 0], c: '#b87646', uv: [1, 1, s, 0.3] });
    for (const z of [-0.22, 0.22]) B.add('matte', cyl(0.013, 0.012, 0.012, 14), { p: [s * 0.46, 0.005, z], c: '#141015' });
  }
  for (let i = 0; i < 5; i++) B.add('metal', cyl(0.0085, 0.0085, 0.02, 14), { p: [-0.3 + i * 0.09, 0.07, -D / 2 + 0.002], r: [Math.PI / 2, 0, 0], c: '#c79a55' });
  B.build(materials, group); return group;
}

export function build({ materials, clock }) {
  const group = once('drumbox', () => shell(materials)).clone(), panel = new T.Group(); group.name = info.name;
  panel.position.set(0, MID + 0.006, 0); panel.rotation.x = TILT; group.add(panel); panel.add(face(once('drumboxPrint', print), W - 0.008, D - 0.006));
  const values = new Values(KNOBS), kit = new Kit('drum', { panel, group, values }), beats = new Beats({ drums: PADS.map(([id, name]) => ({ id, name, note: OF[id].note })), ready: BEATS, jobs: PADS.map((p) => p[2]), clock, tuned: TUNED,
    old: (p) => { const rows = IDS.map(() => BLANK); ['kick', 'snare', 'clap', 'closedHat', 'openHat', 'lowTom'].forEach((id, i) => { if (/^[x.]{16}$/.test(p[i])) rows[IDS.indexOf(id)] = p[i]; }); return rows; } }), { book, hit } = beats, does = beats.common(kit); // old: how beats were kept when this machine had six drums

  // ---- controls ----
  const knob = (r, h, n) => () => knobGeo(r, h, n), W1 = { w: 0.0590, d: 0.0300, z: LOW }, PLAIN = '#e9d9b8', DIM = '#9b8a92', words = (w, h, size, cols = 4) => ({ rect: [0, 0, w, h], w: Math.round(w * 3600), h: Math.round(h * 3600), size, cols, weight: 800 });
  kit.kind('pad', { geo: cap(0.0690, 0.0150, 0.0400, 0.005), y: 0.0078, sink: 0.0045, words: words(0.0640, 0.0200, 54) }).kind('step', { geo: () => rbox(0.049, 0.023, 0.083, 0.0055, 2), y: 0.0120, sink: 0.0070, words: { rect: [0, 0.0180, 0.0420, 0.0300], w: 112, h: 80, size: 62, cols: 7, weight: 800 } })
    .kind('big', { look: 'knob', geo: knob(0.0300, 0.0210, 16), y: 0.0003 }).kind('knob', { look: 'knob', geo: knob(0.0165, 0.0150, 12), y: 0.0003 })
    .kind('letter', { geo: cap(0.0370, 0.0110, 0.0280, 0.0045), y: 0.0056, words: words(0.0320, 0.0230, 62) }).kind('word', { geo: cap(0.0572, 0.0110, 0.0280, 0.0045), y: 0.0056, words: words(0.0545, 0.0200, 52) }).kind('run', { geo: cap(0.1200, 0.0180, 0.0640, 0.007), y: 0.0090, sink: 0.005, words: words(0.0900, 0.0320, 84, 1) });
  kit.kind('chooser', { geo: cap(0.2240, 0.0120, 0.0290, 0.0050), y: 0.0061, words: words(0.2160, 0.0200, 60, 2) }).kind('lamp', { geo: cap(0.0262, 0.0110, 0.0262, 0.0050), y: 0.0056, words: words(0.0235, 0.0200, 54) });
  const kits = new Kits({ kind: 'boomyDrums', names: OWN, values, beats, clock, kit }), K = kits.controls(), names = allNames('boomyDrums', OWN);
  kit.add('chooser', { ...K.kit, x: KITROW.x, z: KITROW.z + 0.0040, w: 0.2260, d: 0.0320, color: '#ffc27a' }); kit.add('word', { ...K.beat, ...W1, x: KITROW.beat, z: KITROW.z + 0.0040, tint: () => (kits.playing ? '#ffd58a' : '#57d6c4'), lit: () => (kits.playing ? 0.4 : 0) }); kit.add('word', { ...K.reset, ...W1, x: KITROW.reset, z: KITROW.z + 0.0040, color: PLAIN });
  for (let n = 0; n <= 10; n++) kit.add('lamp', { ...K.lamp(n), x: KITROW.lamp(n), z: KITROW.z + 0.0040, w: n ? 0.0275 : 0.0370, sx: n ? 1 : 1.35, d: 0.0300, tint: () => (kits.now === n ? '#ffc27a' : DIM) });
  for (let i = 0; i < N; i++) kit.add('pad', { ...does.drum(i), texts: names, says: () => beats.drums[i].name, x: px(i), z: pz(i), w: 0.0720, d: 0.0430, h: 0.017, tint: () => (beats.drum === i ? HUE[i] : beats.mute.has(IDS[i]) ? '#8b7a86' : PLAIN), lit: () => (beats.drum === i ? 0.55 : 0) + hit[i] * 0.9 });
  for (let i = 0; i < 16; i++) kit.add('step', { ...does.step(i), texts: SEMI_WORDS, says: () => beats.sign(i), x: stepX(i), z: KEYZ, w: 0.0530, d: 0.0850, h: 0.024, color: KEYS[i >> 2], lit: () => (beats.cell(i).on ? 2.9 : 0) + (beats.step === i ? (beats.cell(i).on ? 4.0 : 0.9) : 0) });
  // the four big knobs: what they turn follows the chosen drum
  const wants = [['level'], ['tone', 'tune'], ['decay'], ['snap']], TIP = { level: 'How loud this drum is', tone: 'Dull or bright', tune: 'Higher or lower', decay: 'How long it rings', snap: 'More or less rattle' };
  wants.forEach((_, i) => kit.add('big', { id: 'big' + i, label: ['LEVEL', 'TONE', 'LENGTH', 'SNAP'][i], tip: '', x: BIG[i], z: BIGZ, w: 0.0660, d: 0.0660, h: 0.0220, gone: () => !kit.by['big' + i].param, tint: () => (i ? CREAM : HUE[beats.drum]) }));
  let dressed = -1; const dress = () => { dressed = beats.drum + kits.now * 100; const id = IDS[beats.drum], { name } = beats.drums[beats.drum], says = ['LEVEL', null, 'LENGTH', 'SNAP']; wants.forEach((l, i) => { const c = kit.by['big' + i], k = i ? l.find((q) => OF[id].knobs.includes(q) && kits.works(id + '.' + q)) : 'level'; c.param = k ? id + '.' + k : null; c.label = c.name = k ? name + ' ' + (says[i] || k.toUpperCase()) : name + ' HAS NO ' + ['', 'TONE', 'LENGTH', 'SNAP'][i]; c.tip = k ? TIP[k] : 'Other drums have this knob'; c.raw = undefined; }); };
  kit.add('big', { ...does.tempo, x: TEMPO, z: ROW, w: 0.0660, d: 0.0660, h: 0.0220, color: '#f3e3c2' }); [{ id: 'volume', param: 'volume' }, does.swing, does.accent].forEach((c, i) => kit.add('knob', { ...c, x: SMALL[i], z: ROW, w: 0.0400, d: 0.0400, h: 0.016, color: ['#f3e3c2', '#a9c4c9', '#ffcf5c'][i] }));
  kit.add('run', { ...does.run, x: 0.4430, z: ROW + 0.0040, w: 0.1240, d: 0.0680, h: 0.019, color: '#57d6c4' });
  book.buttons(kit, { slots: (i) => ({ x: -0.4820 + i * 0.0395, z: LOW }), chain: { x: word(0), z: LOW }, copy: { x: word(1), z: LOW }, clear: { x: word(2), z: LOW }, shake: { x: word(3), z: LOW }, before: { x: 0.4500, z: LOW, w: 0.0360 }, next: { x: 0.4890, z: LOW, w: 0.0360 } }, { letter: 'letter', word: 'word', arrow: 'letter' }, { w: 0.0385, W: 0.0590, d: 0.0300 });
  [['hit', CREAM], ['loud', '#ffcf5c'], ['two', '#6cc4ff'], ['note', '#9fe08a']].forEach(([m, c], k) => kit.add('word', { ...does[m], ...W1, x: word(4 + k), tint: () => (beats.mode === m ? c : DIM), lit: () => (beats.mode === m ? 0.7 : 0) }));
  kit.add('word', { ...does.mute, ...W1, x: word(8), tint: () => (beats.mute.has(IDS[beats.drum]) ? '#ff8d6e' : PLAIN) }); kit.add('word', { ...does.solo, ...W1, x: word(9), tint: () => (beats.solo ? '#ffd58a' : PLAIN) }); kit.add('word', { ...does.earlier, ...W1, x: word(10), color: PLAIN }); kit.add('word', { ...does.later, ...W1, x: word(11), color: PLAIN });
  kit.done();

  // ---- lights ----
  const DY = 0.0072, cells = new Many(panel, once('drumCell', () => new T.PlaneGeometry(0.0322, 0.0056).rotateX(-Math.PI / 2)), 16 * N, { material: new T.MeshBasicMaterial(), cast: false }), marks = new Many(panel, once('drumMark', () => new T.BoxGeometry(0.0300, 0.0012, 0.0050)), 32, { material: new T.MeshBasicMaterial(), cast: false }), hues = HUE.map((c) => new T.Color(c));
  for (let d = 0; d < N; d++) for (let i = 0; i < 16; i++) cells.put(d * 16 + i, WINDOW.x - WINDOW.w / 2 + 0.0205 + i * 0.0352 + (i >> 2) * 0.0060, 0.0056, WINDOW.z - WINDOW.d / 2 + 0.0070 + d * DY);
  const text = new Screen(panel, TEXT.w, TEXT.d, { px: 1700, color: '#ffb45c', back: '#120a0c', bright: 1.6 }); text.mesh.position.set(TEXT.x, 0.0056, TEXT.z); let marksAt = -1;
  function lights() { const rows = beats.rows, now = beats.step; for (let d = 0; d < N; d++) for (let i = 0; i < 16; i++) { const c = cellOf(rows[d][i]), q = hues[d], k = c.on ? (beats.heard(d) ? (c.loud ? 3.2 : 1.7) : 0.25) * (now === i ? 1.9 : 1) : 0, b = now === i ? 0.15 : d === beats.drum ? 0.085 : (i >> 2) % 2 ? 0.016 : 0.030; cells.rgb(d * 16 + i, b * 1.15 + q.r * k, b * 0.85 + q.g * k, b + q.b * k); } }

  const stand = { x: -0.56, z: 0.64, heading: 2.86 }, rail = { y: 0.066, z: 0.330 }, sh = shouldersAt(stand.x), hands = new Hands({ L: [sh[0] + 0.05, rail.y, rail.z], R: [sh[1] + 0.08, rail.y, rail.z] }, { shoulders: sh, range: [-0.50, 0.50], look: [0, 0.06, 0.05] });
  const gear = assemble(kit, {
    info, sound: 'boomyDrums', group, stand, rail, hands, beats, camera: { eye: [0.29, 1.40, 1.02], look: [-0.034, 0.078, 0.020], fov: 30 },
    hint: 'Pick a drum pad, then click keys. 1-8 and Q-I: steps. Arrows: pick a drum. J and K: drum kit. A: loud. S: double. D: tune. Space: start or stop. Esc: walk away',
    plug(p) { values.port = beats.port = p; }, start() { beats.start(); }, stop() { beats.stop(); },
    press(c) { if (/^big/.test(c.id) && !c.param) { kit.say(beats.drums[beats.drum].name, 'HAS NO ' + c.label.split(' ').pop()); return true; } }, turn: (c) => /^big/.test(c.id) && !c.param,
    data: () => ({ params: values.all(), pattern: { ...beats.data(), ...kits.data() } }), load(d) { values.load(d?.params); beats.load(d?.pattern); kits.load(d?.pattern); dress(); kit.left = 0; },
    key(code, down) { if (code === 'KeyK' || code === 'KeyJ') { const c = kit.by.kit; if (down) { c.hx = code === 'KeyJ' ? -1 : 1; gear.press('kit'); } else gear.release('kit'); return true; } return beats.key(gear, code, down); },
    update(dt) {
      beats.tick(dt); if (dressed !== beats.drum + kits.now * 100) dress();
      if (beats.fresh) { beats.fresh = false; lights(); for (let i = 0; i < 16; i++) { const c = beats.cell(i); marks.rgb(i, c.loud ? 2.6 : 0, c.loud ? 1.7 : 0, c.loud ? 0.3 : 0); marks.rgb(16 + i, c.two ? 0.4 : 0, c.two ? 1.5 : 0, c.two ? 2.8 : 0); } marksAt = -1; }
      let sum = 0; for (let i = 0; i < 16; i++) sum += kit.by['step' + i].down * (i + 1); if (sum !== marksAt) { marksAt = sum; for (let i = 0; i < 16; i++) { const c = beats.cell(i), k = kit.by['step' + i], y = 0.0240 - 0.0070 * k.down, on = (v) => (v ? 1 : 1e-4); marks.put(i, k.x, y, k.z - 0.0280, 0, on(c.loud), 1, on(c.loud)); marks.put(16 + i, k.x, y, k.z - 0.0190, 0, on(c.two), 1, on(c.two)); } }
      const t = kit.telling; if (t) text.show([[t.label, 0.5, 0.27, 0.31], [t.text, 0.5, t.unit === null ? 0.70 : 0.59, 0.40, 'center', '#ffe9cc']], t.unit); else text.show([[kits.now ? kits.title : book.name >= 0 ? BEATS[book.name].name.toUpperCase() : 'YOUR OWN BEAT', 0.5, 0.30, 0.34], [clock.bpm + ' BPM   ' + beats.drums[beats.drum].name, 0.5, 0.73, 0.31, 'center', '#ffe9cc']]);
      if (beats.place !== null) hands.follow(beats.place, (i) => beats.cell(i).on, (i) => stepAt[i]);
    },
  });
  const stepAt = Array.from({ length: 16 }, (_, i) => kit.at(kit.by['step' + i], kit.by['step' + i].d * 0.40));
  Object.defineProperty(gear, 'running', { get: () => beats.running }); gear.load(null); gear.update(0.5); return gear;
}
