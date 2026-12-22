// Gear 5: the punchy drum machine. Our own design: a cobalt panel in a pale steel case with coral
// rubber corners, built like a mixing desk: every drum has its own strip with knobs, a slider for
// how loud it is and a pad. A window shows the whole beat of all drums at once.
import * as T from '../lib/three.module.min.js';
import { Batch, rbox, cyl } from '../core/geo.js';
import { DRUMS, KNOBS, PRESETS as KITS } from '../sound/gear/punchyDrums.js';
import { Many, Screen, Values, face, knobGeo, once, printed } from './parts.js';
import { Kit, assemble, cap, faderCap } from './kit.js';
import { Hands, shouldersAt } from './hands.js';
import { SEMI_WORDS, cellOf, rowsOf } from './patterns.js';
import { Beats, STEP_CODES as CODES } from './beats.js';
import { KIT_KNOB, Kits, allNames } from './kits.js';

export const info = { id: 'punchbox', name: 'punchy drum machine', short: 'Punchy drum machine' };

const W = 1.09, D = 0.505, TILT = 0.17, COBALT = '#1f3f94', INK = '#121a33', WHITE = '#f3f1ea', PALE = '#b9bdc6', CORAL = '#ee6a4d';
const IDS = DRUMS.map((d) => d.id), N = DRUMS.length, HUE = { kick: '#e4553a', snare: '#3a62d8', lowTom: '#c98412', midTom: '#c98412', highTom: '#c98412', rim: '#7d4fc0', clap: '#7d4fc0', closedHat: '#0f9488', openHat: '#0f9488', crash: '#c43d82', ride: '#c43d82' };
const SAYS = { kick: 'KICK', snare: 'SNARE', lowTom: 'LOW TOM', midTom: 'MID TOM', highTom: 'HI TOM', rim: 'RIM', clap: 'CLAP', closedHat: 'HAT', openHat: 'OPEN HAT', crash: 'CRASH', ride: 'RIDE' };
const WORD = { tune: 'TUNE', attack: 'CLICK', decay: 'LENGTH', tone: 'TONE', snap: 'SNAP' }, TIP = { tune: 'Higher or lower', attack: 'How hard the click at the start is', decay: 'How long it rings', tone: 'Dull or bright', snap: 'More or less rattle' };
const GROUPS = [['KICK', 0, 0], ['SNARE', 1, 1], ['TOMS', 2, 4], ['HANDS', 5, 6], ['HATS', 7, 8], ['CYMBALS', 9, 10]];
const JOBS = ['kick', 'snare', 'extra', 'extra', 'extra', 'extra', 'clap', 'hat', 'open', 'none', 'extra'];
const PITCH = 0.0735, sx = (i) => -0.4985 + i * PITCH, stepX = (i) => -0.5095 + i * 0.0482 + (i >> 2) * 0.0105;
const Z = { head: -0.2300, knob: [-0.1955, -0.1430, -0.0905], fader: -0.0270, travel: 0.048, level: 0.0125, pad: 0.0390, step: 0.1040, sign: 0.1610, low: 0.2110 };
const M = 0.4180, TEMPO = { x: 0.3560, z: -0.1010 }, WINDOW = { x: 0.0665, z: -0.1660, w: 0.4290, d: 0.0890 }, TEXT = { x: 0.4180, z: -0.1865, w: 0.2180, d: 0.0440 }, SMALL = [[0.4430, -0.1290], [0.5060, -0.1290], [0.4745, -0.0740]];
// Our own beats. x a hit, X a loud one, f a double hit
export const BEATS = [
  { name: 'Warehouse Door', rows: { kick: 'X...X...X...X...', clap: '....x.......x...', closedHat: 'x.x.x.x.x.x.x.xx', openHat: '..X...X...X...X.', rim: '...x..x....x..x.' } },
  { name: 'Night Bus', rows: { kick: 'X...X...X...X..x', snare: '....X.......X...', closedHat: 'xxXxxxXxxxXxxxXx', ride: '..x...x...x...x.', lowTom: '..........x..x..' } },
  { name: 'Broken Lift', rows: { kick: 'X..x..X...x.....', snare: '....X..x.x..X...', closedHat: 'x.x.x.x.x.x.x.x.', openHat: '..............x.', clap: '............x...' } },
  { name: 'Garage Stairs', rows: { kick: 'X.........x.....', snare: '....X.......X..f', closedHat: 'x.xx.xx.x.xx.xx.', openHat: '..x...x...x...x.', rim: '...x.....x.x....' } },
  { name: 'Hammer And Nail', rows: { kick: 'X.x.X.x.X.x.X.xx', clap: '....X.......X...', closedHat: '..X...X...X...X.', highTom: '.............x.x', midTom: '...........x....' } },
  { name: 'Lazy Marching Band', rows: { kick: 'X.....x.x.......', snare: 'x.xxX.xxx.xxX.ff', rim: '..x...x...x...x.', crash: 'X...............' } },
  { name: 'Tom Climber', rows: { kick: 'X...X...X...X...', lowTom: '..x..x..........', midTom: '........x..x....', highTom: '.............xxX', closedHat: '..x...x...x...x.', clap: '....x.......x...' } },
  { name: 'Slow Elevator', rows: { kick: 'X.......x.x.....', snare: '........X.......', closedHat: 'x..xx..xx..xx..f', ride: 'X...x...x...x...', openHat: '......x.......x.' } },
];
export const second = { pattern: { slots: [rowsOf(BEATS[3], IDS)] } };

const ROWS = { kit: -0.0190, own: 0.0130, beat: 0.0440, write: 0.1000, run: 0.1590 };
const print = () => printed(W - 0.008, D - 0.006, (p) => {
  p.x.fillStyle = COBALT; p.x.fillRect(0, 0, 4096, 4096); p.grain(9000, 'rgba(255,255,255,.03)', 'rgba(5,10,40,.06)'); const TICK = 'rgba(243,241,234,.75)', ticks = (x, z, r) => p.ticks(x, z, r, 8, TICK, { len: 0.0020, more: 0.0014, t: 0.0008 });
  DRUMS.forEach((d, i) => { p.field(sx(i), -0.0855, PITCH - 0.004, 0.2490, 0.005, i % 2 ? 'rgba(255,255,255,.055)' : 'rgba(255,255,255,.10)'); });
  for (const [t, a, b] of GROUPS) { const w = (b - a + 1) * PITCH - 0.004, x = (sx(a) + sx(b)) / 2; p.field(x, Z.head, w, 0.0195, 0.004, HUE[IDS[a]]); p.text(t, x, Z.head, 0.0122, a > 1 ? INK : '#ffffff'); }
  DRUMS.forEach((d, i) => {
    d.knobs.forEach((k, j) => { const z = Z.knob[3 - d.knobs.length + j]; ticks(sx(i), z, 0.0165); p.text(WORD[k], sx(i), z + 0.0243, 0.0092, WHITE, { sp: 0.2 }); });
    p.field(sx(i), Z.fader, 0.0060, Z.travel + 0.014, 0.003, '#080d1e'); for (let k = 0; k <= 5; k++) for (const s of [-1, 1]) p.line(sx(i) + s * 0.0150, Z.fader + Z.travel * (0.5 - k / 5), sx(i) + s * (k % 5 ? 0.0195 : 0.0225), Z.fader + Z.travel * (0.5 - k / 5), 'rgba(243,241,234,.6)', 0.0009);
    p.text('LEVEL', sx(i), Z.level, 0.0088, WHITE, { sp: 0.2 });
  });
  p.line(0.2925, -0.2360, 0.2925, 0.2360, 'rgba(243,241,234,.30)', 0.0014); p.line(-0.5300, 0.1860, 0.2800, 0.1860, 'rgba(243,241,234,.30)', 0.0014);
  for (let i = 0; i < 16; i++) { p.field(stepX(i), Z.sign, 0.0240, 0.0200, 0.0040, '#0a1330'); p.text(CODES[i].slice(-1), stepX(i), Z.sign, 0.0125, WHITE); }
  p.field(M, Z.head, 0.2290, 0.0195, 0.004, WHITE); p.text('ALL DRUMS', M, Z.head, 0.0122, INK);
  p.ticks(TEMPO.x, TEMPO.z, 0.0365, 24, WHITE, { big: 4 }); p.text('TEMPO', TEMPO.x, TEMPO.z + 0.0485, 0.0105, WHITE);
  for (const [t, x, z] of [['VOLUME', ...SMALL[0]], ['SWING', ...SMALL[1]], ['ACCENT', ...SMALL[2]]]) { ticks(x, z, 0.0165); p.text(t, x, z + 0.0243, 0.0095, WHITE, { sp: 0.2 }); }
  p.text('KIT', 0.3190, ROWS.kit, 0.0115, WHITE); p.text('OWN DRUMS', 0.3400, ROWS.own, 0.0105, WHITE, { sp: 0.2 }); p.text('BEAT', 0.3230, ROWS.beat, 0.0115, WHITE); p.text('THE KEYS WRITE', M, ROWS.write - 0.0275, 0.0105, WHITE);
});

const MID = 0.052 + Math.sin(TILT) * D / 2;
function shell(materials) {
  const B = new Batch(), g = new T.Group();
  B.within([0, MID, 0], [TILT, 0, 0], 1, () => {
    B.add('satin', rbox(W + 0.036, 0.060, D + 0.036, 0.010, 2), { p: [0, -0.0335, 0], c: PALE });
    for (const s of [-1, 1]) { B.add('satin', rbox(0.018, 0.016, D + 0.036, 0.005, 2), { p: [s * (W / 2 + 0.009), 0.0010, 0], c: PALE }); B.add('satin', rbox(W + 0.036, 0.016, 0.018, 0.005, 2), { p: [0, 0.0010, s * (D / 2 + 0.009)], c: PALE }); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) { // rubber corners that take a knock
      B.add('matte', rbox(0.070, 0.086, 0.070, 0.022, 3), { p: [x * (W / 2 + 0.0055), -0.0300, z * (D / 2 + 0.0055)], c: CORAL });
      B.add('metal', cyl(0.0045, 0.0045, 0.003, 12), { p: [x * (W / 2 + 0.016), 0.0135, z * (D / 2 + 0.016)], c: '#c9ccd2' });
    }
    B.add('matte', rbox(WINDOW.w + 0.014, 0.006, WINDOW.d + 0.014, 0.0025), { p: [WINDOW.x, 0.0020, WINDOW.z], c: '#0c0f18' });
    B.add('gloss', rbox(TEXT.w + 0.010, 0.006, TEXT.d + 0.010, 0.0025), { p: [TEXT.x, 0.0020, TEXT.z], c: '#0c0f18' });
    for (let i = 0; i < 4; i++) B.add('matte', rbox(0.1985, 0.004, 0.078, 0.002), { p: [stepX(i * 4 + 1.5) - 0.00525, 0.0010, Z.step], c: '#171a26' });
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) B.add('matte', rbox(0.004, 0.030, 0.012, 0.0015), { p: [s * (W / 2 + 0.0185), -0.036, -0.09 + i * 0.03], c: '#5d626e' }); // slots to breathe
  });
  B.add('satin', rbox(W - 0.10, 0.10, 0.03, 0.006), { p: [0, 0.060, -D / 2 + 0.03], c: '#7c818c' });
  for (let i = 0; i < 6; i++) B.add('metal', cyl(0.0085, 0.0085, 0.02, 14), { p: [-0.35 + i * 0.075, 0.090, -D / 2 - 0.022], r: [Math.PI / 2, 0, 0], c: '#c9ccd2' });
  B.build(materials, g); return g;
}

export function build({ materials, clock }) {
  const group = once('punchbox', () => shell(materials)).clone(), panel = new T.Group(); group.name = info.name;
  panel.position.set(0, MID, 0); panel.rotation.x = TILT; panel.translateY(0.0006); group.add(panel); panel.add(face(once('punchPrint', print), W - 0.008, D - 0.006, 0.7));
  const values = new Values([...KNOBS, KIT_KNOB]), kit = new Kit('punch', { panel, group, values }), beats = new Beats({ drums: DRUMS.map((d) => ({ id: d.id, note: d.note, name: SAYS[d.id] })), ready: BEATS, jobs: JOBS, clock, tuned: ['kick', 'snare', 'lowTom', 'midTom', 'highTom'] }), { book, hit } = beats, does = beats.common(kit);

  const kits = new Kits({ kind: 'punchyDrums', names: SAYS, values, beats, clock, kit }), KC = kits.controls(), names = allNames('punchyDrums', SAYS), says = (i) => beats.drums[i].name; // ---- controls ----
  kit.kind('knob', { look: 'knob', geo: () => knobGeo(0.0137, 0.0115, 10, { skirt: '#232734', ridge: '#141722', cap: '#ffffff', mark: '#ffffff' }), y: 0.0003 })
    .kind('dial', { look: 'knob', geo: () => knobGeo(0.0310, 0.0190, 22, { skirt: '#232734', ridge: '#141722', cap: '#ffffff', mark: '#ffffff' }), y: 0.0003 })
    .kind('fader', { look: 'fader', geo: faderCap(0.0290, 0.0130, 0.0135, '#ffffff'), y: 0.0068, roughness: 0.4 })
    .kind('pad', { geo: cap(0.0660, 0.0120, 0.0275, 0.005), y: 0.0062, sink: 0.0035, words: { rect: [0, 0, 0.0620, 0.0155], w: 256, h: 64, size: 56, cols: 4, weight: 800 } })
    .kind('step', { geo: cap(0.0425, 0.0220, 0.0680, 0.0055), y: 0.0120, sink: 0.0065, words: { rect: [0, 0.0140, 0.0370, 0.0264], w: 112, h: 80, size: 62, cols: 7, weight: 800 } })
    .kind('mode', { geo: cap(0.0500, 0.0110, 0.0250, 0.0045), y: 0.0056, words: { rect: [0, 0, 0.0475, 0.0190], w: 176, h: 70, size: 46, cols: 4, weight: 800 } })
    .kind('letter', { geo: cap(0.0340, 0.0110, 0.0250, 0.0045), y: 0.0056, words: { rect: [0, 0, 0.0300, 0.0225], w: 64, h: 48, size: 46, cols: 4, weight: 800 } })
    .kind('word', { geo: cap(0.0640, 0.0110, 0.0250, 0.0045), y: 0.0056, words: { rect: [0, 0, 0.0610, 0.0190], w: 192, h: 60, size: 46, cols: 4, weight: 800 } })
    .kind('run', { geo: cap(0.2100, 0.0170, 0.0520, 0.007), y: 0.0090, sink: 0.005, words: { rect: [0, 0, 0.1300, 0.0325], w: 256, h: 64, size: 50, cols: 1 } });
  DRUMS.forEach((d, i) => {
    d.knobs.forEach((k, j) => kit.add('knob', { id: d.id + '.' + k, param: d.id + '.' + k, label: SAYS[d.id] + ' ' + WORD[k], tip: TIP[k], gone: () => !kits.works(d.id + '.' + k), x: sx(i), z: Z.knob[3 - d.knobs.length + j], w: 0.036, d: 0.036, h: 0.014, color: HUE[d.id] }));
    kit.add('fader', { id: d.id + '.level', param: d.id + '.level', label: SAYS[d.id] + ' LEVEL', tip: 'How loud this drum is', x: sx(i), z: Z.fader, w: 0.044, d: 0.068, h: 0.014, travel: Z.travel, color: HUE[d.id] });
    kit.add('pad', { ...does.drum(i), texts: names, says: () => says(i), x: sx(i), z: Z.pad, w: 0.0700, d: 0.0305, tint: () => (beats.drum === i ? HUE[d.id] : '#e4e1d8'), inkNow: () => (beats.drum === i ? '#ffffff' : INK), lit: () => (beats.drum === i ? 0.35 : 0) + hit[i] * 0.8 });
  });
  for (let i = 0; i < 16; i++) kit.add('step', { ...does.step(i), texts: SEMI_WORDS, says: () => beats.sign(i), inkNow: () => '#ffffff', x: stepX(i), z: Z.step, w: 0.0460, d: 0.0720, h: 0.024, tint: () => (beats.cell(i).on ? HUE[IDS[beats.drum]] : (i >> 2) % 2 ? '#5b6072' : '#2c3040'), lit: () => (beats.cell(i).on ? 1.3 : 0) + (beats.step === i ? (beats.cell(i).on ? 3.0 : 1.4) : 0) });
  const K = { w: 0.036, d: 0.036, h: 0.014 }, B = { z: Z.low, w: 0.0660, d: 0.0270 }, PLAIN = '#d9d2c4';
  kit.add('dial', { ...does.tempo, x: TEMPO.x, z: TEMPO.z, w: 0.068, d: 0.068, h: 0.021, color: '#f4f1ea' });
  kit.add('knob', { id: 'volume', param: 'volume', x: SMALL[0][0], z: SMALL[0][1], ...K, color: '#f4f1ea' }); kit.add('knob', { ...does.swing, x: SMALL[1][0], z: SMALL[1][1], ...K, color: '#f4f1ea' }); kit.add('knob', { ...does.accent, x: SMALL[2][0], z: SMALL[2][1], ...K, color: '#f4c04a' });
  [['hit', '#f4f1ea'], ['loud', '#f4c04a'], ['two', '#59b7ff'], ['note', '#8fdc86']].forEach(([m, c], k) => kit.add('mode', { ...does[m], x: M + (k - 1.5) * 0.0530, z: ROWS.write, w: 0.0520, d: 0.0270, tint: () => (beats.mode === m ? c : '#8f94a3'), lit: () => (beats.mode === m ? 0.7 : 0) }));
  kit.add('run', { ...does.run, x: M, z: ROWS.run, w: 0.212, d: 0.054, color: CORAL, ink: '#ffffff' });
  book.buttons(kit, { slots: (i) => ({ x: -0.5080 + i * 0.0385, z: Z.low }), chain: { x: -0.3370, z: Z.low }, copy: { x: -0.2350, z: Z.low }, clear: { x: -0.1660, z: Z.low }, shake: { x: -0.0970, z: Z.low }, before: { x: 0.3700, z: ROWS.beat, w: 0.0350 }, next: { x: 0.4060, z: ROWS.beat, w: 0.0350 } }, { letter: 'letter', word: 'word', arrow: 'letter' });
  kit.kind('chooser', { geo: cap(0.1840, 0.0120, 0.0275, 0.0050), y: 0.0061, words: { rect: [0, 0, 0.1770, 0.0190], w: 660, h: 71, size: 56, cols: 2, weight: 800 } });
  kit.add('chooser', { ...KC.kit, x: 0.4330, z: ROWS.kit, w: 0.1860, d: 0.0300, color: '#ffd0a8' }); kit.add('word', { ...KC.beat, x: 0.4610, z: ROWS.beat, w: 0.0660, d: 0.0270, tint: () => (kits.playing ? '#ffd58a' : '#7fe0c2'), lit: () => (kits.playing ? 0.4 : 0) }); kit.add('word', { ...KC.reset, x: 0.4920, z: ROWS.own, w: 0.0660, d: 0.0270, color: PLAIN });
  let kitNow = 0; const drums = (d) => { if (kits.now) kits.choose(0); const same = KITS.findIndex((q) => Object.keys(q.params).every((id) => id === 'volume' || Math.abs(values.v[id] - q.params[id]) < 1e-6)); kitNow = ((same < 0 ? kitNow : same) + d + KITS.length) % KITS.length; for (const id in KITS[kitNow].params) if (id !== 'volume') values.set(id, KITS[kitNow].params[id]); kit.say('OWN DRUMS ' + (kitNow + 1) + ' OF ' + KITS.length, KITS[kitNow].name.toUpperCase()); if (!beats.running) beats.strike(beats.drum, 0.95); };
  [['ownBefore', 'OWN DRUMS', 'The machine\u2019s own drums, set another way: the one before. Your beat stays', '\u25C0', 0.4040, -1], ['ownNext', 'OWN DRUMS', 'The machine\u2019s own drums, set another way: the next one. Your beat stays', '\u25B6', 0.4400, 1]].forEach(([id, label, tip, t, x, d]) => kit.add('letter', { id, label, tip, text: t, x, z: ROWS.own, w: 0.0350, d: 0.0270, color: '#a9c8ff', act: () => drums(d) }));
  kit.add('word', { ...does.mute, ...B, x: 0.0110, tint: () => (beats.mute.has(IDS[beats.drum]) ? '#ff8d6e' : PLAIN) }); kit.add('word', { ...does.solo, ...B, x: 0.0800, tint: () => (beats.solo ? '#ffd58a' : PLAIN) }); kit.add('word', { ...does.earlier, ...B, x: 0.1690 }); kit.add('word', { ...does.later, ...B, x: 0.2380 });
  kit.done(); const named = DRUMS.map((d, i) => [i, kit.controls.filter((c) => c.param?.startsWith(d.id + '.')).map((c) => [c, c.param.endsWith('.level') ? 'LEVEL' : WORD[c.param.split('.')[1]]])]); let namedFor = -1; const rename = () => { namedFor = kits.now; for (const [i, l] of named) for (const [c, w] of l) c.name = c.label = says(i) + ' ' + w; };

  // ---- lights: marks on the keys, the whole beat in the window ----
  const marks = new Many(panel, once('punchMark', () => new T.BoxGeometry(0.0270, 0.0012, 0.0045)), 32, { material: new T.MeshBasicMaterial(), cast: false }), gold = new T.Color('#ffd35c').multiplyScalar(2.2), blue = new T.Color('#5cc0ff').multiplyScalar(2.4);
  const cells = new Many(panel, once('punchCell', () => new T.PlaneGeometry(0.0232, 0.0062).rotateX(-Math.PI / 2)), 16 * N, { material: new T.MeshBasicMaterial(), cast: false }), colors = IDS.map((id) => new T.Color(HUE[id]));
  for (let d = 0; d < N; d++) for (let i = 0; i < 16; i++) cells.put(d * 16 + i, WINDOW.x - WINDOW.w / 2 + 0.0170 + i * 0.0252 + (i >> 2) * 0.0050, 0.0054, WINDOW.z - WINDOW.d / 2 + 0.0050 + d * 0.0075);
  const text = new Screen(panel, TEXT.w, TEXT.d, { px: 2000, color: '#ffb38a', back: '#0c0f18', bright: 1.5 }); text.mesh.position.set(TEXT.x, 0.0054, TEXT.z);
  function window_() {
    const rows = beats.rows, now = beats.step;
    for (let d = 0; d < N; d++) for (let i = 0; i < 16; i++) { const c = cellOf(rows[d][i]), q = colors[d], off = !beats.heard(d), k = c.on ? (off ? 0.25 : c.loud ? 3.4 : 1.9) * (now === i ? 1.9 : 1) : 0, b = now === i ? 0.16 : d === beats.drum ? 0.075 : (i >> 2) % 2 ? 0.020 : 0.036; cells.rgb(d * 16 + i, b + q.r * k, b + q.g * k, b * 1.2 + q.b * k); }
  }
  const stand = { x: -0.55, z: 0.64, heading: 2.86 }, rail = { y: 0.050, z: 0.318 }, s = shouldersAt(stand.x);
  const hands = new Hands({ L: [s[0] + 0.05, rail.y, rail.z], R: [s[1] + 0.08, rail.y, rail.z] }, { shoulders: s, range: [-0.53, 0.52], look: [0, 0.06, 0.05] });

  const gear = assemble(kit, {
    info, sound: 'punchyDrums', group, stand, rail, hands, beats, camera: { eye: [0.30, 1.36, 0.98], look: [-0.030, 0.062, 0.022], fov: 29.5 },
    hint: 'Pick a drum pad, then click keys. 1-8 and Q-I: steps. Arrows: pick a drum. J and K: drum kit. A: loud. S: double. D: tune. Space: start or stop. Esc: walk away',
    plug(p) { values.port = beats.port = p; }, start() { beats.start(); }, stop() { beats.stop(); },
    data: () => ({ params: values.all(), pattern: { ...beats.data(), ...kits.data() } }), load(d) { values.load(d?.params); beats.load(d?.pattern); kits.load(d?.pattern); rename(); kit.left = 0; },
    key(code, down) { if (code === 'KeyK' || code === 'KeyJ') { const c = kit.by.kit; if (down) { c.hx = code === 'KeyJ' ? -1 : 1; gear.press('kit'); } else gear.release('kit'); return true; } return beats.key(gear, code, down); },
    press(c) { if (c.gone?.()) { kit.say(c.label, c.id === 'kitBeat' ? 'PICK A KIT FIRST' : 'THIS KIT HAS NONE'); return true; } return undefined; }, turn: (c) => !!c.gone?.(),
    update(dt) {
      beats.tick(dt); if (namedFor !== kits.now) rename(); if (beats.fresh) { beats.fresh = false; window_(); for (let i = 0; i < 16; i++) { const c = beats.cell(i); marks.rgb(i, c.loud ? gold.r : 0, c.loud ? gold.g : 0, c.loud ? gold.b : 0); marks.rgb(16 + i, c.two ? blue.r : 0, c.two ? blue.g : 0, c.two ? blue.b : 0); } marksAt = -1; }
      let sum = 0; for (let i = 0; i < 16; i++) sum += kit.by['step' + i].down * (i + 1); if (sum !== marksAt) { marksAt = sum; for (let i = 0; i < 16; i++) { const c = beats.cell(i), k = kit.by['step' + i], y = 0.0236 - 0.0065 * k.down; marks.put(i, k.x, y, k.z - 0.0220, 0, c.loud ? 1 : 1e-4, 1, c.loud ? 1 : 1e-4); marks.put(16 + i, k.x, y, k.z - 0.0130, 0, c.two ? 1 : 1e-4, 1, c.two ? 1 : 1e-4); } }
      const t = kit.telling; if (t) text.show([[t.label, 0.5, 0.27, 0.32], [t.text, 0.5, t.unit === null ? 0.70 : 0.60, 0.42, 'center', '#fff1e4']], t.unit); else text.show([[kits.now ? kits.title : book.name >= 0 ? BEATS[book.name].name.toUpperCase() : 'YOUR OWN BEAT', 0.5, 0.30, 0.33], [clock.bpm + ' BPM', 0.5, 0.72, 0.36, 'center', '#fff1e4']]);
      if (beats.place !== null) hands.follow(beats.place, (i) => beats.cell(i).on, (i) => stepAt[i]);
    },
  });
  let marksAt = -1; const stepAt = Array.from({ length: 16 }, (_, i) => kit.at(kit.by['step' + i], kit.by['step' + i].d * 0.40));
  Object.defineProperty(gear, 'running', { get: () => beats.running }); gear.load(null); gear.update(0.5); return gear;
}
