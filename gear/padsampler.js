// Gear 12: the pad sampler. Our own design: powder blue case, sixteen dark rubber pads on lit rims to
// the left, and a wide screen that shows the recording of the pad you hit: drag its two lines to cut
// it. It can also grab what the studio is playing and chop that over all pads.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, rbox } from '../core/geo.js';
import { clamp } from '../core/util.js';
import { NEW_GEAR, PAD_SETS, SCALES } from '../sound/gear/newGear.js';
import { padNames, padPicture } from '../sound/gear/padsampler.js';
import { Recording, SET_IDS } from '../sound/gear/padRecordings.js';
import { Many, Screen, Values, face, knobGeo, once, printed, words } from './parts.js';
import { Kit, assemble, cap } from './kit.js';
import { Front, sheetOf, slope, wedge } from './front.js';
import { Hands, shouldersAt } from './hands.js';
import { Shelf } from './keyboard.js';
import { SEMI_WORDS, cellOf, rowsOf } from './patterns.js';
import { Beats } from './beats.js';
import * as takes from './takes.js';

export const info = { id: 'padsampler', name: 'pad sampler', short: 'Pad sampler: chop and play recordings' };
const G = NEW_GEAR.padsampler, SOUNDS = G.sounds, N = 16, IDS = Array.from({ length: N }, (_, i) => 'p' + (i + 1));

const W = 1.090, PW = 1.056, PD = 0.446, LEAN = 0.24, LOW = { y: 0.034, z: 0.292 }, AT = slope(LOW, LEAN, PD), BLUE = '#5f8fc4', NAVY = '#222b47', PAPER = '#86aed6', LABEL = '#ece5d4', INK = '#0d1430';
const HUE = ['#ff6f59', '#ffc043', '#3fd39a', '#9a7dff'], PITCH = 0.0855, KEY = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'Digit1', 'Digit2', 'Digit3', 'Digit4'];
const PLACE = IDS.map((_, i) => [-0.4800 + (i % 4) * PITCH, 0.1395 - (i >> 2) * PITCH]), stepX = (i) => -0.1450 + i * 0.0415 + (i >> 2) * 0.0060, kx = (i) => 0.2130 + i * 0.0695;
const Z = { head: -0.2085, set: -0.1775, all: -0.1755, head2: -0.1240, this: -0.0925, pick: -0.0245, cut: -0.0430, mid: 0.0300, step: 0.0830, num: 0.1160, run: 0.1660, slot: 0.1510, word: 0.1910, hard: 0.2050 };
const FIELD = ['pitch', 'crunch', 'tone', 'pan', 'level', 'reverse', 'hold', 'choke', 'start', 'end'], SCREEN = { x: 0.0050, z: -0.1485, w: 0.3300, d: 0.1370 };

const F = new Front(G.knobs, { ink: INK, words: 0.0102, r: 0.0138 });
F.head('THE SET', -0.5215, -0.1820, Z.head, '#dce9f5').head('ALL PADS', 0.1850, 0.5200, Z.head, '#8fe0b4').head('THIS PAD', 0.1850, 0.5200, Z.head2, '#ff9f87');
F.choice('set', -0.4560, Z.set, 0.1300, { text: '', color: '#dce9f5' });
['pitch', 'crunch', 'drive', 'touch', 'volume'].forEach((id, i) => F.knob(id, kx(i), Z.all, { color: '#5fae8a' })); ['pitch', 'crunch', 'tone', 'pan', 'level'].forEach((id, i) => F.knob('pad1.' + id, kx(i), Z.this, { color: '#ee8468', with: { id: 'pad.' + id } }));
F.choice('pad1.reverse', 0.2150, Z.pick, 0.0600, { with: { id: 'pad.reverse' }, on: '#ffb59f' }).choice('pad1.hold', 0.3240, Z.pick, 0.1480, { with: { id: 'pad.hold' } }).choice('pad1.choke', 0.4615, Z.pick, 0.1140, { with: { id: 'pad.choke' } });
F.knob('pad1.start', -0.1420, Z.cut, { color: '#ee8468', with: { id: 'pad.start' } }).knob('pad1.end', -0.0950, Z.cut, { color: '#ee8468', with: { id: 'pad.end' } });
F.choice('spread', -0.1380, Z.mid, 0.0520, { on: '#ffd27a' }).choice('from', -0.0760, Z.mid, 0.0620, { text: 'PAD' }).choice('scale', 0.0100, Z.mid, 0.1020);

// Our own beats for any set: 1 kick, 2 snare, 3 and 4 hats, 5 to 9 extras, 10 a crash, 11 to 14 chords and voices, 15 and 16 bass.
export const BEATS = [
  { name: 'Sunday Slippers', rows: { p1: 'X.....x..x......', p2: '....X.......X...', p3: 'x.x.x.x.x.x.x.x.', p11: 'X...............', p12: '........X.......', p16: 'x.....x...x.....' } },
  { name: 'Corner Shop', rows: { p1: 'X...X...X...X...', p2: '....X.......X...', p3: 'x.xxx.xxx.xxx.xx', p4: '..x...x...x...x.', p13: 'X..x..x.........', p16: 'x..x..x...x.x...' } },
  { name: 'Lost Umbrella', rows: { p1: 'X.........x.....', p2: '........X.......', p3: 'x...x...x...x.x.', p6: '...x.....x......', p14: 'X...............', p12: '..........x.....', p15: 'X.......x.......' } },
  { name: 'Two Left Shoes', rows: { p1: 'X..x....X..x..x.', p2: '....X..x....X...', p3: '..x...x...x...x.', p7: '.....x.......x.x', p11: 'X.....X.........', p13: '..........X.....', p16: 'X..x......x..x..' } },
  { name: 'Radio At Night', rows: { p1: 'X.......x.x.....', p2: '....X.......X..x', p3: 'xxxfxxxxxxxfxxxx', p11: 'X..x..x...x.....', p15: 'x.......x.......' } },
  { name: 'Elevator Party', rows: { p1: 'X...X...X...X...', p5: '....X.......X...', p4: '..X...X...X...X.', p9: 'x.xx.xx.x.xx.xx.', p12: 'X..X..X.........', p11: '..........X..X..', p16: '..x...x...x..xx.' } },
  { name: 'Stairs Going Down', rows: { p1: 'X.....X.........', p2: '....X.......X...', p13: 'X...............', p12: '....x...........', p11: '........x.......', p14: '............x...', p3: '..x...x...x...x.' } },
  { name: 'Rain On A Tent', rows: { p1: 'x.........x.....', p6: '..x..x....x..x..', p3: 'x.xx.x.xx.xx.x.x', p5: '............x...', p14: 'X...............', p16: 'x.......x.......' } },
];
const JOBS = ['kick', 'snare', 'hat', 'open', 'clap', 'extra', 'extra', 'extra', 'extra', 'none', 'extra', 'extra', 'none', 'extra', 'none', 'extra'];
export const second = { params: SOUNDS[1].params, pattern: { slots: [rowsOf(BEATS[5], IDS)] } };

const steps = (scale, i) => { const s = SCALES[scale], k = i - 4; return Math.floor(k / s.length) * 12 + s[((k % s.length) + s.length) % s.length]; }, signed = (n) => (n > 0 ? '+' : n < 0 ? '\u2212' : '') + Math.abs(n); // the notes of the pads when one sound is spread
const NAMES = [...new Set([...PAD_SETS.flatMap((_, s) => padNames(s)), ...SCALES.flatMap((_, s) => IDS.map((_, i) => signed(steps(s, i)))), 'MY TAKE', ...IDS.map((_, i) => 'PART ' + (i + 1))])];
/** How a recording looks and how long it lasts; own = { x, rate } */
const looks = new Map(), lookOf = (set, d, own) => { const key = own ? 'o' + own.id : set + '/' + d; let l = looks.get(key); if (!l) { l = { bars: padPicture(set, d, 110, own?.x), seconds: own ? own.x.length / own.rate : new Recording(24000, SET_IDS[set], d).n / 24000 }; looks.set(key, l); } return l; };

const print = () => printed(PW, PD, (p) => {
  p.x.fillStyle = PAPER; p.x.fillRect(0, 0, 4096, 4096); p.grain(9000, 'rgba(255,255,255,.16)', 'rgba(60,40,20,.035)');
  p.field(-0.3518, 0.0112, 0.3480, 0.3500, 0.010, '#5f86b3'); p.field(SCREEN.x, SCREEN.z, SCREEN.w + 0.014, SCREEN.d + 0.012, 0.007, NAVY); F.print(p); const line = 'rgba(13,20,48,.4)';
  p.line(-0.1650, -0.0020, 0.5200, -0.0020, line, 0.0012); p.line(-0.1650, 0.1270, 0.5200, 0.1270, line, 0.0012); p.line(0.1735, -0.2170, 0.1735, -0.0100, line, 0.0012);
  p.text('RECORD THE STUDIO INTO THIS PAD', 0.0480, Z.cut + 0.0258, 0.0102, INK, { sp: 0.1 }); p.text('THE KEYS WRITE', 0.1572, Z.mid - 0.0242, 0.0102, INK, { sp: 0.1 }); p.text('THIS PAD IN THE BEAT', 0.3555, Z.mid - 0.0242, 0.0102, INK, { sp: 0.1 }); p.text('BEAT', 0.4920, Z.mid - 0.0242, 0.0102, INK, { sp: 0.1 });
  p.ticks(0.0560, Z.run - 0.0050, 0.0248, 20, INK, { big: 5, len: 0.0022, more: 0.0014 }); p.text('TEMPO', 0.0560, Z.run + 0.0365, 0.0102, INK, { sp: 0.1 }); for (const [t, x] of [['SWING', 0.1150], ['ACCENT', 0.1680]]) { p.ticks(x, Z.run, 0.0166, 10, INK, { big: 5, len: 0.0022, more: 0.0014, t: 0.0008 }); p.text(t, x, Z.run + 0.0280, 0.0102, INK, { sp: 0.1 }); }
  for (let i = 0; i < 16; i++) p.text(String(i + 1), stepX(i), Z.num, 0.0102, INK, { sp: 0 });
  p.field(-0.3500, Z.hard, 0.1860, 0.0060, 0.003, 'rgba(0,0,0,.55)'); p.text('SOFT HITS', -0.4850, Z.hard, 0.0102, INK, { sp: 0 }); p.text('HARD HITS', -0.2140, Z.hard, 0.0102, INK, { sp: 0 });
});

function shell(materials) {
  const B = new Batch(), g = new T.Group(), back = -0.192; B.add('satin', wedge(W, LOW, AT.top, back), { c: BLUE });
  for (const q of [-1, 1]) { const x = q * (W / 2 + 0.002); B.add('matte', wedge(0.026, { y: LOW.y + 0.006, z: LOW.z + 0.006 }, { y: AT.top.y + 0.007, z: AT.top.z }, back - 0.006), { p: [x, 0, 0], c: NAVY }); B.add('metal', cyl(0.0110, 0.0110, 0.012, 20), { p: [x + q * 0.014, 0.085, -0.10], r: [0, 0, Math.PI / 2], c: '#cfd5dd' }); }
  for (const x of [-1, 1]) for (const z of [0.25, -0.15]) B.add('matte', cyl(0.018, 0.016, 0.014, 16), { p: [x * 0.48, 0.007, z], c: '#15141b' });
  // the slot for the set's cartridge, on the shelf at the back
  B.add('matte', rbox(0.150, 0.010, 0.036, 0.004, 2), { p: [-0.352, AT.top.y + 0.0070, -0.166], c: NAVY }); for (let i = 0; i < 9; i++) B.add('matte', rbox(0.030, 0.0030, 0.005, 0.0014, 1), { p: [0.10 + i * 0.044, AT.top.y + 0.0046, -0.166], c: '#7f9cb8' });
  B.build(materials, g); return g;
}
const CART = ['#ff9ab4', '#8fd8ff', '#d3a56b', '#a87be0', '#ff6f59', '#8d95a5', '#5fe0c0', '#ffc043', '#7fb04b', '#c2683c'];

export function build({ materials, clock }) {
  const group = once('padsampler', () => shell(materials)).clone(), panel = new T.Group(); group.name = info.name; panel.position.set(0, AT.y, AT.z); panel.rotation.x = LEAN; group.add(panel); panel.add(face(once('padPrint', print), PW, PD, 0.9));
  const values = new Values(G.knobs), kit = new Kit('pads', { panel, group, values }), beats = new Beats({ drums: IDS.map((id, i) => ({ id, note: 36 + i, name: 'PAD ' + (i + 1) })), ready: BEATS, jobs: JOBS, clock, tuned: IDS }), { book, hit } = beats, does = beats.common(kit);
  const shelf = new Shelf({ values, presets: SOUNDS, limit: 10 }), own = Array(N).fill(null), refs = Array(N).fill(0), lines = { grabbed: null }; let force = 0.75, before = null, dirty = false, from = 0, bars = 1, grab = null, chosen = 0, port = null, byHand = false;
  const nameOf = (d) => (values.v.spread ? signed(steps(values.v.scale, d)) : own[d] ? own[d].name : padNames(values.v.set)[d]), source = (d) => (values.v.spread ? values.v.from : d), keep = () => { before = values.all(); };

  // ---- playing ----
  const holds = (d) => values.v[`pad${source(d) + 1}.hold`];
  beats.strike = (d, vel, at, where = 0, semis = 0) => { // pads that sound only while held are let go again when nobody holds them
    if (!port) return; port.noteOn(36 + d, vel, at, 0, semis); if (byHand || !holds(d)) return; const len = 15 / clock.bpm; port.noteOff(36 + d, (at ?? port.now?.() ?? 0) + len * (holds(d) === 2 ? 3.8 : 0.95));
  };
  const letOff = () => { for (let d = 0; d < N; d++) port?.noteOff(36 + d); }, halt = beats.stop.bind(beats), forget = beats.forget.bind(beats); beats.stop = () => { if (!beats.running) return; halt(); letOff(); }; beats.forget = () => { forget(); letOff(); };
  const strike = (d) => { byHand = true; beats.tap(d, 0.25 + 0.75 * force); byHand = false; choose(d); }, off = (d) => port?.noteOff(36 + d);

  // ---- recordings of your own ----
  // own = the sounds themselves, refs = their names: only these are saved with the spot (takes.js has the drawer)
  takes.inUse(() => refs.filter(Boolean)); let loads = 0;
  const put = (d, tape) => { own[d] = tape; refs[d] = tape ? tape.id : 0; port?.param(`pad${d + 1}.own`, tape ? takes.at(tape, port.rate?.()) : new Float32Array(0)); if (tape) for (const f of ['start', 'end', 'reverse', 'pitch']) values.set(`pad${d + 1}.${f}`, f === 'end' ? 1 : 0); };
  const toDrawer = (list) => takes.keep(list).then((how) => { if (how !== 'kept') kit.say(how === 'full' ? 'NO ROOM TO KEEP IT' : 'THIS WINDOW KEEPS NOTHING', 'GONE AFTER A RELOAD', null, 7); });
  function fetchTakes(list) { // the sounds behind the names; one that is not on this computer stays a name, and the pad plays the set meanwhile
    const mine = ++loads; for (let d = 0; d < N; d++) { refs[d] = takes.isId(list?.[d]) ? list[d] : 0; own[d] = refs[d] ? takes.now(refs[d]) : null; if (refs[d] && !own[d]) takes.get(refs[d]).then((t) => { if (t && mine === loads && refs[d] === t.id) { own[d] = t; dirty = true; } }); }
  }
  function record() {
    if (grab) { grab.take.stop(); grab = null; kit.say('GRAB', 'STOPPED'); return; }
    const what = from ? 'spot' + from : 'mix', t = port?.tape?.(what, bars); if (!t) { kit.say('GRAB', 'THE SOUND IS STILL ASLEEP'); return; }
    const mine = grab = { ...t, pad: chosen }; kit.left = 0;
    t.take.done.then(({ left, right, sampleRate }) => {
      if (grab !== mine) return; grab = null; const x = new Float32Array(left.length); let top = 0; for (let i = 0; i < x.length; i++) { x[i] = (left[i] + right[i]) / 2; top = Math.max(top, Math.abs(x[i])); }
      if (x.length < 2000 || top < 0.002) { kit.say('GRAB', 'IT WAS SILENT: START A BEAT FIRST', null, 4); return; } for (let i = 0; i < x.length; i++) x[i] *= 0.9 / top; const t = takes.make(x, sampleRate, 'MY TAKE'); put(mine.pad, t); choose(mine.pad); port?.changed(); kit.say(`PAD ${mine.pad + 1}`, 'GOT IT. NOW CHOP IT', null, 4); toDrawer([t]);
    });
  }
  function chop() {
    const t = own[chosen]; if (!t) { kit.say('CHOP', 'GRAB SOMETHING FIRST'); return; } const a = values.v[`pad${chosen + 1}.start`], b = values.v[`pad${chosen + 1}.end`], first = Math.floor(Math.min(a, b) * t.x.length), n = Math.floor(Math.abs(b - a) * t.x.length / N); if (n < 600) { kit.say('CHOP', 'TOO SHORT'); return; }
    keep(); const parts = IDS.map((_, d) => takes.make(t.x.slice(first + d * n, first + (d + 1) * n + 200), t.rate, 'PART ' + (d + 1))); parts.forEach((q, d) => put(d, q)); toDrawer(parts); values.set('spread', 0); if (book.isEmpty(book.page)) book.page = beats.whole(IDS.map((_, d) => '.'.repeat(d) + 'x' + '.'.repeat(15 - d))); choose(0); port?.changed(); kit.say('CHOP', 'ONE PART ON EACH PAD', null, 3);
  }

  // ---- controls ----
  F.kinds(kit, { skirt: '#2b3350', ridge: '#1a2036', mark: '#141a2e' });
  const sheet = (w, h, size, cols = 4) => sheetOf(w, h, size, cols), CAP = { y: 0.0056, roughness: 0.72 }, D = { d: 0.0280 }, PLAIN = '#d9dfe6';
  kit.kind('pad', { geo: cap(0.0765, 0.0150, 0.0765, 0.0060, 2), y: 0.0105, sink: 0.0040, roughness: 0.80, words: { rect: [0, 0.0060, 0.0700, 0.0350], w: 260, h: 130, size: 44, cols: 7, weight: 800, wrap: true } })
    .kind('step', { geo: cap(0.0385, 0.0180, 0.0500, 0.0052), y: 0.0095, sink: 0.0055, words: { rect: [0, 0.0110, 0.0360, 0.0257], w: 112, h: 80, size: 62, cols: 7, weight: 800 } }).kind('mode', { geo: cap(0.0445, 0.0110, 0.0260, 0.0045), words: sheet(0.0420, 0.0190, 46), ...CAP }).kind('letter', { geo: cap(0.0340, 0.0110, 0.0260, 0.0045), words: sheet(0.0300, 0.0215, 58), ...CAP }).kind('word', { geo: cap(0.0495, 0.0110, 0.0260, 0.0045), words: sheet(0.0470, 0.0190, 46), ...CAP })
    .kind('small', { geo: cap(0.0590, 0.0110, 0.0260, 0.0045), words: sheet(0.0560, 0.0180, 46), ...CAP }).kind('run', { geo: cap(0.0840, 0.0140, 0.0420, 0.0060), y: 0.0074, sink: 0.004, roughness: 0.6, words: sheet(0.0780, 0.0240, 62, 3) })
    .kind('dial', { look: 'knob', geo: () => knobGeo(0.0220, 0.0170, 18, { skirt: '#2b3350', ridge: '#1a2036', mark: '#141a2e' }), y: 0.0003, roughness: 0.6 }).kind('force', { look: 'switch', geo: cap(0.0140, 0.0140, 0.0240, 0.0040), y: 0.0072, sink: 0, roughness: 0.5 });
  F.controls(kit, { choice: '#f8f4ea' });
  PLACE.forEach(([x, z], d) => kit.add('pad', { id: 'drum' + d, label: 'PAD ' + (d + 1), tip: 'Hit it. It is then the pad the screen and the red knobs work on', texts: NAMES, says: () => nameOf(d), x, z, w: 0.0800, d: 0.0800, h: 0.0190, act: () => { strike(d); kit.say(`PAD ${d + 1}`, nameOf(d)); }, color: '#39435f', ink: '#f6f0e0', lit: () => hit[d] * 0.8 }));
  for (let i = 0; i < 16; i++) kit.add('step', { ...does.step(i), texts: SEMI_WORDS, says: () => beats.sign(i), inkNow: () => '#1d2540', tip: 'Puts the chosen pad on this step, or takes it off', x: stepX(i), z: Z.step, w: 0.0410, d: 0.0540, h: 0.0190, tint: () => (beats.cell(i).on ? HUE[beats.drum >> 2] : (i >> 2) % 2 ? '#5d7796' : '#c9d6e4'), lit: () => (beats.cell(i).on ? 0.45 : 0) + (beats.step === i ? 0.9 : 0) });
  const K = { w: 0.0350, d: 0.0350, h: 0.0145 }, KN = 'knob' + F.r; kit.add('dial', { ...does.tempo, x: 0.0560, z: Z.run - 0.0050, w: 0.052, d: 0.052, h: 0.022, color: '#8fb4d8' }); kit.add(KN, { ...does.swing, x: 0.1150, z: Z.run, ...K, color: '#8fb4d8' }); kit.add(KN, { ...does.accent, x: 0.1680, z: Z.run, ...K, color: '#8fb4d8' });
  kit.add('run', { ...does.run, x: -0.1190, z: Z.run, w: 0.0860, d: 0.0440, color: '#7fd1a6' }); kit.add('run', { ...does.rec, x: -0.0310, z: Z.run, w: 0.0860, d: 0.0440, tint: () => (beats.rec ? '#ff7d68' : '#efb3a4') });
  [['hit', '#ffffff'], ['loud', '#ffc043'], ['two', '#7dc3ff'], ['note', '#9fe08a']].forEach(([m, c], k) => kit.add('mode', { ...does[m], tip: ['The 16 keys put hits on and off', 'The 16 keys make hits loud (key L)', 'The 16 keys make a hit stutter: two quick ones (key N)', 'Every hit gets its own note: drag a step key up or down (key M). Or pick the pad, then the arrows up and down'][k], x: 0.0890 + k * 0.0455, z: Z.mid, w: 0.0450, ...D, tint: () => (beats.mode === m ? c : '#b6c0ca'), lit: () => (beats.mode === m ? 0.4 : 0) }));
  const w2 = { z: Z.mid, w: 0.0505, ...D }; kit.add('word', { ...does.mute, tip: 'Silences the chosen pad in the beat, or brings it back', x: 0.2790, ...w2, tint: () => (beats.mute.has(IDS[beats.drum]) ? '#ff9d86' : PLAIN) }); kit.add('word', { ...does.solo, tip: 'Only the chosen pad plays in the beat. Press again for all', x: 0.3300, ...w2, tint: () => (beats.solo ? '#ffd27a' : PLAIN) }); kit.add('word', { ...does.earlier, x: 0.3810, ...w2 }); kit.add('word', { ...does.later, x: 0.4320, ...w2 });
  [['beatBefore', 'BEAT BEFORE', 'The ready-made beat before this one', '\u25C0', -1], ['beatNext', 'NEXT BEAT', 'The next ready-made beat', '\u25B6', 1]].forEach(([id, label, tip, text, by], k) => kit.add('letter', { id, label, tip, text, x: 0.4755 + k * 0.0330, z: Z.mid, w: 0.0345, ...D, color: PLAIN, sx: 0.94, act: () => kit.say('BEAT', book.step(by).name.toUpperCase()) }));
  book.buttons(kit, { slots: (i) => ({ x: 0.2400 + i * 0.0385, z: Z.slot }), chain: { x: 0.4180, z: Z.slot }, copy: { x: 0.2460, z: Z.word }, clear: { x: 0.2980, z: Z.word }, shake: { x: 0.3500, z: Z.word } }, { letter: 'letter', word: 'word' }, { W: 0.0510, d: 0.0280 });
  kit.add('force', { id: 'force', label: 'HIT HARDER', tip: 'How hard mouse and letters hit the pads', x: -0.3500, z: Z.hard, w: 0.1860, d: 0.0260, h: 0.0150, travel: 0.1660, home: () => { force = 0.75; kit.say('HIT HARDER', '75', force); }, get: () => force, put: (u) => { force = u; }, color: '#f8f4ea', act: (c) => { if (c.hx !== undefined) force = clamp(c.hx / c.travel + 0.5, 0, 1); else force = force > 0.95 ? 0.25 : Math.min(1, force + 0.25); kit.say('HIT HARDER', String(Math.round(force * 100)), force); port?.changed(); } });
  kit.kind('grab', { geo: cap(0.0450, 0.0110, 0.0260, 0.0045), words: sheet(0.0425, 0.0180, 46), ...CAP }).kind('src', { geo: cap(0.0580, 0.0110, 0.0260, 0.0045), words: sheet(0.0550, 0.0180, 46), ...CAP });
  const O = { z: Z.cut - 0.0030, ...D }, WHO = ['STUDIO', ...Array.from({ length: 6 }, (_, i) => 'SPOT ' + (i + 1))];
  kit.add('grab', { id: 'grab', label: 'GRAB', tip: 'Records what the studio plays into this pad, from the next bar on. It is remembered on this computer', texts: ['GRAB', 'STOP'], says: () => (grab ? 'STOP' : 'GRAB'), x: -0.0420, ...O, w: 0.0460, tint: () => (grab ? '#ff7d68' : '#efb3a4'), lit: () => (grab ? (beats.time * 3 % 1 < 0.5 ? 1.2 : 0.3) : 0), act: record });
  kit.add('src', { id: 'grabFrom', label: 'RECORD WHAT', tip: 'All of the studio, or only what stands on one of the six gear spots', texts: WHO.map((t) => `\u25C2 ${t} \u25B8`), says: () => `\u25C2 ${WHO[from]} \u25B8`, x: 0.0115, ...O, w: 0.0590, color: '#f8f4ea', act: (c) => { from = (from + (c.hx < 0 ? 6 : 1)) % 7; kit.say(from ? 'ONLY SPOT ' + from : 'RECORD WHAT', from ? (port?.where?.(from - 1) || '').toUpperCase() : 'ALL OF THE STUDIO'); } });
  kit.add('grab', { id: 'grabBars', label: 'HOW LONG', tip: 'Records one bar or two', texts: ['1 BAR', '2 BARS'], says: () => (bars === 1 ? '1 BAR' : '2 BARS'), x: 0.0650, ...O, w: 0.0460, color: '#f8f4ea', act: () => { bars = 3 - bars; kit.say('HOW LONG', bars === 1 ? 'ONE BAR' : 'TWO BARS'); } });
  kit.add('grab', { id: 'chop', label: 'CHOP', tip: 'Cuts your recording into sixteen parts, one for each pad. In an empty pattern it also puts them in a row', text: 'CHOP', x: 0.1115, ...O, w: 0.0460, color: '#ffd27a', act: chop });
  kit.add('grab', { id: 'original', label: 'ALL FROM THE SET', tip: 'Throws your recordings off the pads: all sixteen come from the set again', text: 'SET', x: 0.1515, ...O, w: 0.0330, sx: 0.72, color: PLAIN, act: () => { let n = 0; for (let d = 0; d < N; d++) if (refs[d]) { put(d, null); n++; } port?.changed(); kit.say('ALL FROM THE SET', n ? 'BACK AGAIN' : 'NOTHING OF YOURS HERE'); } });
  const S = { z: Z.set, w: 0.0610, ...D };
  kit.add('small', { id: 'surprise', label: 'SURPRISE', tip: 'Another set, with some pads turned, cut and tuned', text: 'SURPRISE', x: -0.3560, ...S, color: '#f6b9a8', act: () => { keep(); const r = Math.random; shelf.choose(Math.floor(r() * SOUNDS.length)); values.set('set', Math.floor(r() * PAD_SETS.length)); values.set('spread', 0); for (let d = 1; d <= N; d++) { if (r() < 0.25) values.set(`pad${d}.pitch`, [-12, -7, -5, 5, 7, 12][Math.floor(r() * 6)]); if (r() < 0.12) values.set(`pad${d}.reverse`, 1); if (r() < 0.2) values.set(`pad${d}.crunch`, r() * 0.7); if (d > 10 && r() < 0.3) values.set(`pad${d}.end`, 0.3 + r() * 0.5); } kit.say('NEW PADS', PAD_SETS[values.v.set]); } });
  kit.add('small', { id: 'back', label: 'ONE BACK', tip: 'Goes back to the settings before the last SURPRISE, CHOP or AS MADE', text: 'ONE BACK', x: -0.2920, ...S, color: PLAIN, act: () => { if (!before) { kit.say('ONE BACK', 'NOTHING YET'); return; } const now = values.all(); for (const id in before) values.set(id, before[id]); before = now; kit.say('ONE BACK', 'THE PADS BEFORE'); } });
  kit.add('small', { id: 'asmade', label: 'AS MADE', tip: 'Puts every knob back to how this set was made', text: 'AS MADE', x: -0.2280, ...S, color: PLAIN, act: () => { const { set } = values.v; keep(); shelf.choose(SOUNDS.findIndex((s) => s.params.set === set)); kit.say('AS MADE', PAD_SETS[set]); } });
  kit.done();
  const cut = { id: 'cut', kind: 'piano', label: 'CHOP VIEW', tip: 'Drag the two lines: they are where this pad begins and ends. Click to hear it', on: panel, x: SCREEN.x, z: SCREEN.z + 0.0080, w: SCREEN.w, d: SCREEN.d - 0.030, h: 0.006 }; kit.more([cut]);
  const mine = FIELD.map((f) => [kit.by['pad.' + f], f]); function choose(d) { chosen = d; for (const [c, f] of mine) { c.param = `pad${d + 1}.${f}`; c.name = `PAD ${d + 1} ${c.label}`; c.raw = undefined; } beats.drum = d; beats.fresh = true; }
  function dragLine() { if (cut.hx === undefined) return; const id = `pad${source(chosen) + 1}.`, u = clamp((cut.hx / SCREEN.w + 0.5 - 0.04) / 0.92, 0, 1), a = values.v[id + 'start'], b = values.v[id + 'end']; if (!lines.grabbed) lines.grabbed = Math.abs(u - a) < Math.abs(u - b) || (a === b && u < a) ? 'start' : 'end'; values.set(id + lines.grabbed, lines.grabbed === 'start' ? Math.min(u, b - 0.01) : Math.max(u, a + 0.01)); }

  // ---- lights ----
  const rims = new Many(panel, once('padRim', cap(0.0825, 0.0070, 0.0825, 0.0033, 1)), N, { glow: true, roughness: 0.4 }); PLACE.forEach(([x, z], i) => rims.put(i, x, 0.0034, z).color(i, HUE[i >> 2]));
  const signs = once('padSigns', () => words(KEY.map((k) => k.slice(-1)), { w: 64, h: 64, size: 52, cols: 4, weight: 800 })), tags = new Many(panel, once('padTag', cap(0.0150, 0.0016, 0.0150, 0.0007)), N, { labels: { map: signs.map, rect: [0, 0, 0.0170, 0.0170] } }); KEY.forEach((k, i) => tags.color(i, HUE[i >> 2]).cell(i, signs.cell(k.slice(-1)), '#141a2e'));
  const cells = new Many(panel, once('padCell', () => new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), 16 * N, { material: new T.MeshBasicMaterial(), cast: false }), tone = HUE.map((h) => new T.Color(h)), cellX = (d, i) => PLACE[d][0] - 0.0140 + i * 0.0029 + (i >> 2) * 0.0008;
  const marks = new Many(panel, once('punchMark', () => new T.BoxGeometry(0.0270, 0.0012, 0.0045)), 32, { material: new T.MeshBasicMaterial(), cast: false }); for (let i = 0; i < 16; i++) { marks.color(i, '#141a2e'); marks.color(16 + i, '#1b5ea8'); } let marksAt = -1;
  const cart = new T.Mesh(once('padCart', cap(0.128, 0.052, 0.022, 0.005, 3)), new T.MeshStandardMaterial({ roughness: 0.5 })), sticker = new T.Mesh(once('padSticker', () => new T.PlaneGeometry(0.100, 0.022)), new T.MeshStandardMaterial({ roughness: 0.8 })), stickers = once('padStickers', () => PAD_SETS.map((t) => printed(0.100, 0.022, (p) => { p.x.fillStyle = LABEL; p.x.fillRect(0, 0, 4096, 4096); p.text(t, 0, 0, 0.0110, INK); })));
  cart.position.set(-0.352, AT.top.y + 0.0300, -0.166); cart.castShadow = true; sticker.position.set(0, 0.0080, 0.01115); cart.add(sticker); group.add(cart); let cartAt = -1; sticker.material.map = stickers[0];
  const screen = new Screen(panel, SCREEN.w, SCREEN.d, { px: 2300, color: '#ffe9b8', back: '#10162a', bright: 1.35 }); screen.mesh.position.set(SCREEN.x, 0.0012, SCREEN.z);

  const stand = { x: -0.56, z: 0.66, heading: 2.86 }, rail = { y: 0.072, z: 0.335 }, sh = shouldersAt(stand.x), hands = new Hands({ L: [sh[0] + 0.05, rail.y, rail.z], R: [sh[1] + 0.06, rail.y, rail.z] }, { shoulders: sh, range: [-0.53, 0.50], look: [-0.1, 0.08, 0.05] });
  const tips = PLACE.map(([x, z]) => { const p = new T.Vector3(x, 0.0200, z + 0.0220).applyEuler(panel.rotation).add(panel.position); return [p.x, p.y, p.z]; }); let soonAt = -1;
  function fingers() { // the robot taps along on the pads, a moment ahead so that the finger lands on the beat
    if (beats.place === null) return; const i = Math.floor(beats.place + 0.4) % 16; if (i === soonAt) return; soonAt = i; let n = 0; for (const d of [0, 1, 4, 10, 11, 12, 13, 15, 14, 5, 6, 7, 8, 9, 3, 2]) if (n < 2 && beats.cell(i, d).on && beats.heard(d)) { hands.poke(tips[d], 0.55); n++; }
  }
  const heads = new Float32Array(N).fill(9); // seconds since each pad was hit
  function view(x, WW, H) {
    const d = source(chosen), v = values.v, k = (f) => v[`pad${d + 1}.${f}`], t = kit.telling, X = (u) => (0.04 + 0.92 * u) * WW, say = (s, a, b, h, align, c, w = 0.46) => { let z = h * H; x.fillStyle = c; x.textAlign = align; x.textBaseline = 'middle'; do { x.font = `800 ${z}px Trebuchet MS, Verdana, sans-serif`; z *= 0.96; } while (x.measureText(s).width > WW * w); x.fillText(s, a * WW, b * H); }, hue = HUE[d >> 2];
    if (grab) { const now = port?.now?.() ?? 0, u = clamp((now - grab.from) / (grab.to - grab.from), 0, 1); say(now < grab.from ? 'WAITING FOR THE NEXT BAR' : 'RECORDING', 0.5, 0.30, 0.17, 'center', '#ff7d68', 0.9); say(`INTO PAD ${grab.pad + 1}`, 0.5, 0.80, 0.12, 'center', '#ffe9b8', 0.9); x.fillStyle = '#2a3352'; x.fillRect(X(0), H * 0.48, X(1) - X(0), H * 0.12); x.fillStyle = '#ff7d68'; x.fillRect(X(0), H * 0.48, (X(1) - X(0)) * u, H * 0.12); return; }
    if (t) { say(t.label, 0.04, 0.115, 0.115, 'left', '#aab6d6', 0.40); say(t.text, 0.96, 0.115, 0.135, 'right', '#ffffff', 0.52); } else { say(`PAD ${d + 1}`, 0.04, 0.115, 0.125, 'left', hue, 0.2); say(own[d] ? own[d].name : refs[d] ? 'RECORDING IS NOT HERE' : padNames(v.set)[d], 0.96, 0.115, 0.125, 'right', refs[d] && !own[d] ? '#ff9d86' : '#ffffff', 0.68); }
    const l = lookOf(v.set, d, own[d]), a = Math.min(k('start'), k('end')), b = Math.max(k('start'), k('end')), mid = 0.54 * H, tall = 0.27 * H, n = l.bars.length; x.fillStyle = '#1a2240'; x.fillRect(X(a), mid - tall * 1.12, X(b) - X(a), tall * 2.24);
    const rate = Math.pow(2, (v.pitch + k('pitch') + (v.spread ? steps(v.scale, chosen) : 0)) / 12), long = Math.max(0.001, b - a), run = heads[chosen] * rate / l.seconds, looped = k('hold') === 2 && kit.by['drum' + chosen].held, u = run < long || looped ? run % long : -1, head = u < 0 ? -1 : k('reverse') ? b - u : a + u;
    for (let i = 0; i < n; i++) { const q = (i + 0.5) / n, on = q >= a && q <= b; x.fillStyle = on ? hue : '#46507a'; const h = Math.max(1.5, l.bars[i] * tall); x.fillRect(X(i / n) + 0.5, mid - h, (X(1) - X(0)) / n - 1.5, h * 2); }
    for (const [q, s] of [[k('start'), 1], [k('end'), -1]]) { x.fillStyle = '#ffffff'; x.fillRect(X(q) - 1.5, mid - tall * 1.16, 3, tall * 2.32); for (const e of [-1, 1]) { x.beginPath(); x.moveTo(X(q), mid + e * tall * 1.16); x.lineTo(X(q) + s * H * 0.08, mid + e * tall * 1.16); x.lineTo(X(q), mid + e * tall * 0.88); x.fill(); } }
    if (head >= 0) { x.fillStyle = '#ffffff'; x.fillRect(X(head) - 1.5, mid - tall, 3, tall * 2); }
    say(`${(l.seconds * long / rate).toFixed(2)} SEC` + (k('reverse') ? '  BACKWARDS' : '') + (k('hold') === 2 ? '  ROUND' : k('hold') ? '  WHILE HELD' : ''), 0.04, 0.925, 0.085, 'left', '#aab6d6', 0.50); say(`${book.name >= 0 ? BEATS[book.name].name.toUpperCase() : 'YOUR OWN BEAT'}  ${Math.round(clock.bpm)}`, 0.96, 0.925, 0.085, 'right', '#aab6d6', 0.42);
  }

  const gear = assemble(kit, {
    info, sound: 'padsampler', group, stand, rail, hands, beats, tall: 0.40, camera: { eye: [0.300, 1.330, 1.020], look: [-0.030, 0.086, 0.018], fov: 30.0 },
    hint: 'Pads: Z X C V, A S D F, Q W E R and 1 2 3 4, or the mouse. Arrows: pick a pad. L: loud. N: double. M: tune. G: grab. Enter: record. Space: start or stop. Esc: walk away',
    plug(p) { port = p; values.port = beats.port = shelf.port = p; grab = null; }, start() { beats.start(); }, stop() { beats.stop(); letOff(); if (grab) { grab.take.stop(); grab = null; } },
    data: () => ({ params: values.all(), pattern: { ...beats.data(), force, own: refs.slice() } }),
    load(d) { values.load(d?.params ?? SOUNDS[0].params); beats.load(d?.pattern); const f = d?.pattern?.force; force = Number.isFinite(f) ? clamp(f, 0, 1) : 0.75; fetchTakes(d?.pattern?.own); dirty = true; before = null; choose(grab ? chosen : 0); kit.left = 0; }, // a friend turns a knob, or a friend's recording arrives: what is being recorded here goes on
    press(c) { if (c === cut) { lines.grabbed = null; cut.held = true; dragLine(); return true; } return undefined; },
    release(c) { if (c === cut) { beats.strike(chosen, 0.25 + 0.75 * force); hit[chosen] = 1; } else if (c.id.startsWith('drum')) off(+c.id.slice(4)); },
    letGo() { letOff(); },
    key(code, down) {
      const d = KEY.indexOf(code); if (d >= 0) { const c = gear.by['drum' + d]; if (down) gear.press(c.id); else { c.held = false; off(d); } return true; }
      const id = { Enter: 'rec', KeyG: 'grab', Space: 'run', KeyL: 'mode-' + (beats.mode === 'loud' ? 'hit' : 'loud'), KeyN: 'mode-' + (beats.mode === 'two' ? 'hit' : 'two'), KeyM: 'mode-' + (beats.mode === 'note' ? 'hit' : 'note') }[code]; if (id) { if (down) gear.press(id); else for (const c of kit.controls) if (c.set && c.set.name !== 'pad') c.held = false; return true; }
      if (beats.mode === 'note' && (code === 'ArrowUp' || code === 'ArrowDown')) return beats.key(gear, code, down);
      if (/^Arrow/.test(code)) { if (down) { const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 4, ArrowDown: -4 }[code]; choose((chosen + by + N) % N); beats.strike(chosen, 0.7); hit[chosen] = 1; kit.say(`PAD ${chosen + 1}`, nameOf(chosen)); } return true; }
      return false;
    },
    update(dt) {
      for (let d = 0; d < N; d++) heads[d] = hit[d] === 1 ? 0 : Math.min(99, heads[d] + dt);
      beats.tick(dt); fingers(); if (cut.held) dragLine(); const v = values.v;
      if (dirty && port?.ready?.()) { dirty = false; for (let d = 0; d < N; d++) if (own[d]) port.param(`pad${d + 1}.own`, takes.at(own[d], port.rate?.())); }
      if (cartAt !== v.set) { cartAt = v.set; cart.material.color.set(CART[v.set]); sticker.material.map = stickers[v.set]; }
      if (beats.fresh) { beats.fresh = false; marksAt = -1; for (let d = 0; d < N; d++) for (let i = 0; i < 16; i++) { const c = cellOf(beats.rows[d][i]), on = beats.step === i, h = c.on ? (beats.heard(d) ? (c.loud ? 1 : 0.75) : 0.25) : 0, q = tone[d >> 2], b = c.on ? (on ? 5 : 1.5) : on ? 1 : 0.30, own2 = c.on || on; cells.rgb(d * 16 + i, b * (own2 ? q.r : 0.6), b * (own2 ? q.g : 0.7), b * (own2 ? q.b : 0.9)); cells.put(d * 16 + i, cellX(d, i), 0.0183, PLACE[d][1] + 0.0265, 0, 0.0021, 1, h ? 0.0035 + 0.0085 * h : 0.0022); } }
      let sum = 0; for (let i = 0; i < 16; i++) sum += kit.by['step' + i].down * (i + 1); if (sum !== marksAt) { marksAt = sum; for (let i = 0; i < 16; i++) { const c = beats.cell(i), k = kit.by['step' + i], y = 0.0190 - 0.0055 * k.down; marks.put(i, k.x, y, k.z - 0.0160, 0, c.loud ? 1 : 1e-4, 1, c.loud ? 1 : 1e-4); marks.put(16 + i, k.x, y, k.z - 0.0080, 0, c.two ? 1 : 1e-4, 1, c.two ? 1 : 1e-4); } }
      for (let i = 0; i < N; i++) { rims.glow(i, (chosen === i ? 1.5 : 0) + hit[i] * 2.0, 40, dt); const s = 0.0040 * kit.by['drum' + i].down; if (tags.sunk?.[i] !== s) { (tags.sunk ||= [])[i] = s; tags.put(i, PLACE[i][0] - 0.0275, 0.0184 - s, PLACE[i][1] + 0.0265); } }
      const d = source(chosen), playing = heads[chosen] < 4 ? Math.round(heads[chosen] * 30) : -1; screen.paint(JSON.stringify([d, v.set, chosen, v.pitch, v.spread, v.scale, FIELD.map((f) => v[`pad${d + 1}.${f}`]), own[d]?.id, refs[d], kit.telling, playing, clock.bpm, book.name, grab ? Math.round((port?.now?.() ?? 0) * 20) : 0]), view);
    },
  });
  Object.defineProperty(gear, 'running', { get: () => beats.running }); gear.load(null); gear.update(0.5); return gear;
}
