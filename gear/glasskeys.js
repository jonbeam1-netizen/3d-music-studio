// Gear 7: the glassy keys. Our own design: a slim white bar between two crystals that light up as
// you play. Eight sliders sit right under a wide window that names them, so eight sliders are enough
// for all 130 settings: a page button swaps what they do and they glide to their new places.
import * as T from '../lib/three.module.min.js';
import { Batch, rbox, cyl } from '../core/geo.js';
import { clamp, damp } from '../core/util.js';
import { KNOBS, PRESETS } from '../sound/gear/glassKeys.js';
import { ALGORITHMS } from '../sound/dsp/operators.js';
import { MORE } from './sounds.js';
import { Many, Piano, Screen, Values, face, knobGeo, noteName, once, printed } from './parts.js';
import { Kit, assemble, cap, faderCap, wheelShape } from './kit.js';
import { Keyboard } from './keyboard.js';

export const info = { id: 'glasskeys', name: 'glassy keys', short: 'Glassy keys' };
const SOUNDS = [...PRESETS, ...(MORE.glassKeys || [])], KINDS = ['PIANO', 'BASS', 'BELL', 'BRASS', 'MARIMBA', 'PAD', 'ORGAN', 'PLUCK', 'FLUTE', 'STEEL', 'HARP', 'STRINGS', 'TOY BOX', 'WHISTLE', 'GONG', 'CLICKY'];
export const second = { params: SOUNDS[4].params };

const W = 1.130, PW = 1.118, PD = 0.236, LEAN = 0.20, HINGE = { y: 0.0660, z: 0.0600 }, SEA = '#0c3a44', ICE = '#e9f1f2', AQUA = '#7fe3e0', ROSE = '#ff9fb8', SUN = '#ffd98a', LEAF = '#a8e59a';
const KEYS = { y: 0.0600, z: 0.0720, unit: 0.0305, length: 0.150, x: -0.549, from: 36, count: 61 };
const LCD = { x: 0.0450, z: -0.0650, w: 0.4240, d: 0.0880 }, STEP = 0.0515, fx = (i) => LCD.x + (i - 3.5) * STEP, F = { z: 0.0465, travel: 0.0740 }, MAP = { x: 0.3640, z: -0.0620, w: 0.1760, d: 0.0940 };
const SX = (i) => -0.4060 + (i % 4) * 0.0625, SZ = (i) => -0.0700 + (i >> 2) * 0.0355, KNOB = 0.5150;

// ---- the pages: [parameter, word in the window, what it does, colour] ----
const RATIOS = [0.5, 0.71, 0.78, 0.87, 1, 1.41, 1.57, 1.73, 2, 2.4, 2.82, 3, 3.14, 3.46, 4, 4.24, 5, 5.65, 6, 7, 7.07, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 27, 31];
const CURVE = ['FALL', 'FALL MORE', 'RISE MORE', 'RISE'], WAVE = ['TRIANGLE', 'FALLING', 'RISING', 'SQUARE', 'ROUND', 'RANDOM'];
const MAIN = {
  SOUND: [['algorithm', 'WIRING', 'Which tone pushes which. The picture on the right shows it', AQUA], ['feedback', 'GRIT', 'One tone pushes itself: from pure to rough', AQUA], ['bright', 'GLASS', 'Duller or sharper glass', SUN], ['bell', 'BELL', 'Bends the bell tones away from the note', SUN], ['attack', 'ATTACK', 'Everything starts quicker or slower', ROSE], ['decay', 'DECAY', 'Everything fades quicker or slower', ROSE], ['release', 'RELEASE', 'Everything rings shorter or longer after you let go', ROSE], ['touch', 'TOUCH', 'How much soft and hard notes differ', LEAF]],
  WOBBLE: [['wave', 'SHAPE', 'The shape of the wobble', AQUA], ['speed', 'SPEED', 'How fast it wobbles', AQUA], ['delay', 'WAIT', 'The wobble waits before it starts', AQUA], ['vibrato', 'PITCH', 'The wobble bends the pitch', ROSE], ['tremolo', 'LOUD', 'The wobble makes it louder and softer', ROSE], ['octave', 'OCTAVE', 'The whole keyboard lower or higher', SUN], ['tune', 'TUNE', 'Tunes the whole thing up or down', SUN], ['volume', 'VOLUME', 'How loud this piece is', LEAF]],
};
const TONE = {
  PITCH: [['level', 'LEVEL', 'How strongly this tone is heard, or pushes the next one', AQUA], ['ratio', 'TIMES', 'Its pitch: this many times the note you play. Whole numbers sound clean, others like bells', SUN], ['detune', 'DETUNE', 'A hair above or below, for a slow shimmer', SUN], ['fixed', 'FIXED', 'The same pitch on every key, for knocks and hums', SUN], ['touch', 'TOUCH', 'How much hard notes bring this tone out', ROSE], ['quicker', 'QUICK UP', 'High notes fade quicker', ROSE], ['algorithm', 'WIRING', 'Which tone pushes which', LEAF], ['feedback', 'GRIT', 'One tone pushes itself: from pure to rough', LEAF]],
  SHAPE: [['rate1', 'SPEED 1', 'How quickly it goes to level 1', ROSE], ['level1', 'LEVEL 1', 'Where it goes first', ROSE], ['rate2', 'SPEED 2', 'How quickly it goes on to level 2', SUN], ['level2', 'LEVEL 2', 'Where it goes next', SUN], ['rate3', 'SPEED 3', 'How quickly it goes on to level 3', AQUA], ['level3', 'LEVEL 3', 'Where it stays while you hold the key', AQUA], ['rate4', 'SPEED 4', 'How quickly it goes away when you let go', LEAF], ['level4', 'LEVEL 4', 'Where the shape starts from and ends', LEAF]],
  KEYS: [['split', 'MIDDLE', 'The key from which low and high are counted', SUN], ['low', 'BELOW', 'How much this tone changes on the lower keys', AQUA], ['lowCurve', 'HOW', 'Falls or rises towards the lower keys', AQUA], ['high', 'ABOVE', 'How much this tone changes on the higher keys', ROSE], ['highCurve', 'HOW', 'Falls or rises towards the higher keys', ROSE], ['touch', 'TOUCH', 'How much hard notes bring this tone out', LEAF], ['quicker', 'QUICK UP', 'High notes fade quicker', LEAF], ['level', 'LEVEL', 'How strongly this tone is heard, or pushes the next one', LEAF]],
};
const WHOLE = ['algorithm', 'feedback'];

const print = () => printed(PW - 0.004, PD - 0.004, (p) => {
  const x = p.x, w = p.S(PW), h = p.S(PD); x.fillStyle = SEA; x.fillRect(0, 0, w, h);
  x.save(); for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(150,240,240,${0.012 + (i * 7 % 5) * 0.006})`; const a = (i * 137 % 100) / 100 * w * 1.1 - w * 0.05, b = p.S(0.02 + (i * 53 % 7) * 0.012); x.beginPath(); x.moveTo(a, 0); x.lineTo(a + b, 0); x.lineTo(a + b - h * 0.55, h); x.lineTo(a - h * 0.55, h); x.fill(); } x.restore(); // light through glass
  const head = (t, a, w2, c) => { p.field(a, -0.1005, w2, 0.0165, 0.0035, c); p.text(t, a, -0.1005, 0.0108, '#062028'); };
  head('SOUNDS', -0.3123, 0.2480, AQUA); 
  for (const [t, a] of [['BEND', -0.5270], ['WOBBLE', -0.4760]]) { p.field(a, -0.0450, 0.0260, 0.0960, 0.005, '#041b21'); p.text(t, a, 0.0125, 0.0092, ICE, { sp: 0 }); }
  p.text('KEYS', -0.5015, 0.0780, 0.0100, ICE);
  for (let i = 0; i < 8; i++) { const a = fx(i); p.field(a, F.z, 0.0062, F.travel + 0.013, 0.003, '#041b21'); for (let k = 0; k <= 4; k++) for (const s of [-1, 1]) p.line(a + s * 0.0155, F.z + F.travel * (0.5 - k / 4), a + s * (k % 2 ? 0.0190 : 0.0215), F.z + F.travel * (0.5 - k / 4), 'rgba(210,245,245,.6)', 0.0009); p.line(a, LCD.z + LCD.d / 2 + 0.0060, a, F.z - F.travel / 2 - 0.0100, 'rgba(210,245,245,.35)', 0.0009); }
  p.text('ONE OF THE SIX TONES', MAP.x, 0.0345, 0.0092, ICE, { sp: 0 });
  for (const [t, z] of [['VOLUME', -0.0760], ['GLASS', -0.0060]]) { p.ticks(KNOB, z, 0.0220, 10, 'rgba(210,245,245,.8)', { big: 5, len: 0.0022, more: 0.0014 }); p.text(t, KNOB, z + 0.0325, 0.0098, ICE); }
});

const panelAt = () => ({ y: HINGE.y + Math.sin(LEAN) * PD / 2, z: HINGE.z - Math.cos(LEAN) * PD / 2 });
function shell(materials) {
  const B = new Batch(), g = new T.Group(), P = panelAt(), top = { y: HINGE.y + Math.sin(LEAN) * PD, z: HINGE.z - Math.cos(LEAN) * PD };
  const s = new T.Shape(); s.moveTo(0.238, 0.014); s.lineTo(0.238, 0.048); s.lineTo(0.232, 0.0535); s.lineTo(0.066, 0.0535); s.lineTo(HINGE.z, HINGE.y - 0.0012); s.lineTo(top.z + 0.001, top.y - 0.0012); s.lineTo(top.z - 0.010, top.y - 0.012); s.lineTo(top.z - 0.010, 0.024); s.lineTo(top.z + 0.014, 0.014); s.closePath();
  const e = new T.ExtrudeGeometry(s, { depth: W, bevelEnabled: false }); e.translate(0, 0, -W / 2); e.rotateY(-Math.PI / 2); B.add('gloss', e, { c: ICE });
  B.add('gloss', rbox(W, 0.0100, 0.0160, 0.004), { p: [0, 0.0560, 0.2310], c: ICE }); B.add('satin', rbox(W - 0.02, 0.006, 0.150, 0.002), { p: [0, 0.0500, 0.147], c: '#0a2a31' });
  B.within([0, P.y, P.z], [LEAN, 0, 0], 1, () => {
    B.add('gloss', rbox(LCD.w + 0.012, 0.006, LCD.d + 0.012, 0.0025), { p: [LCD.x, 0.0012, LCD.z], c: '#03161b' }); B.add('gloss', rbox(MAP.w + 0.010, 0.006, MAP.d + 0.012, 0.0025), { p: [MAP.x, 0.0012, MAP.z], c: '#03161b' });
    for (const sx of [-1, 1]) B.add('metal', rbox(0.0050, 0.0060, PD, 0.0015), { p: [sx * (W / 2 - 0.0025), 0.0010, 0], c: '#cfe3e6' }); B.add('metal', rbox(W, 0.0060, 0.0050, 0.0015), { p: [0, 0.0010, -PD / 2 - 0.002], c: '#cfe3e6' });
  });
  for (const x of [-1, 1]) for (const z of [-0.13, 0.19]) B.add('matte', cyl(0.018, 0.016, 0.016, 14), { p: [x * 0.46, 0.008, z], c: '#123' });
  for (let i = 0; i < 4; i++) B.add('metal', cyl(0.008, 0.008, 0.018, 14), { p: [0.24 + i * 0.05, 0.070, top.z - 0.014], r: [Math.PI / 2, 0, 0], c: '#b9c4c8' });
  B.build(materials, g); return g;
}
const crystal = () => { // a rough-cut stone, long as the keyboard is deep
  const g = new T.CylinderGeometry(1, 1, 1, 6, 5), p = g.attributes.position, q = [[0.10, -0.5], [0.80, -0.40], [1.0, -0.12], [0.90, 0.20], [0.72, 0.42], [0.16, 0.5]], bump = (i, j) => 1 + 0.10 * Math.sin(i * 2.4 + j * 3.7);
  for (let k = 0; k < p.count; k++) { const j = clamp(Math.round((0.5 - p.getY(k)) * 5), 0, 5), a = Math.atan2(p.getZ(k), p.getX(k)), i = Math.round(a / (Math.PI / 3)), far = Math.hypot(p.getX(k), p.getZ(k)) > 0.5 ? 1 : 0, r = q[j][0] * bump((i + 6) % 6, j) * far; p.setXYZ(k, Math.cos(a) * r * 0.0300, Math.sin(a) * r * 0.0520, q[j][1] * 0.460); }
  const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
};
/** Where the six tones stand in the picture of a wiring: those that are heard at the bottom. */
export function wiringPlaces(alg) {
  const at = {}; let next = 0; const targets = alg.into.map((_, o) => alg.into.flatMap((from, t) => (from.includes(o) ? [t] : [])));
  const put = (o, deep) => { const kids = alg.into[o].filter((k) => !at[k]); kids.forEach((k) => put(k, deep + 1)); at[o] = [kids.length ? kids.reduce((s, k) => s + at[k][0], 0) / kids.length : next++, deep]; };
  for (const o of alg.out) put(o, 0); for (let o = 0; o < 6; o++) if (targets[o].length > 1) at[o][0] = targets[o].reduce((s, t) => s + at[t][0], 0) / targets[o].length;
  return { at, wide: Math.max(...Object.values(at).map((q) => q[0])) };
}

export function build({ materials }) {
  const group = once('glasskeys', () => shell(materials)).clone(), panel = new T.Group(), flat = new T.Group(), Q = panelAt(); group.name = info.name;
  panel.position.set(0, Q.y, Q.z); panel.rotation.x = LEAN; group.add(panel, flat); panel.add(face(once('glassPrint', print), PW - 0.004, PD - 0.004, 0.42));
  const values = new Values(KNOBS), kit = new Kit('glass', { panel, group, values }), piano = new Piano(flat, { ...KEYS, white: '#eef3f3', black: '#12343c', glow: AQUA }); let port = null, time = 0, light = 0;
  const stand = { x: -0.56, z: 0.62, heading: 2.86 }, rail = { y: 0.060, z: 0.262 }, ringing = new Set(); let pedal = false, hold = false, page = 'SOUND', tone = 0, before = null;
  const kb = new Keyboard({ piano, values, presets: SOUNDS, limit: 16, stand, rail, on: (p, v) => { ringing.delete(p); port?.noteOn(p, v); light = Math.min(1.6, light + 0.5 + v * 0.4); }, off: (p) => { if (pedal || hold) ringing.add(p); else port?.noteOff(p); } });
  const letRing = () => { if (pedal || hold) return; for (const p of ringing) port?.noteOff(p); ringing.clear(); };
  piano.lit = (p) => (kb.notes.has(p) ? 0.55 : ringing.has(p) ? 0.22 : 0);
  const stones = new Many(group, once('glassStone', crystal), 2, { glow: true, roughness: 0.12 }); for (const i of [0, 1]) stones.put(i, (i ? 1 : -1) * (W / 2 + 0.010), 0.0520, 0.0350, i ? Math.PI : 0).color(i, i ? '#6fd8dc' : '#86e6df');

  // ---- controls ----
  const words = (w, h, size, cols = 4) => ({ rect: [0, 0, w, h], w: Math.round(w * 3600), h: Math.round(h * 3600), size, cols, weight: 800 });
  kit.kind('fader', { look: 'fader', geo: faderCap(0.0290, 0.0130, 0.0150, '#0a2a31'), y: 0.0070, roughness: 0.25 })
    .kind('sound', { geo: cap(0.0585, 0.0080, 0.0310, 0.0035), y: 0.0042, sink: 0.0026, roughness: 0.6, words: words(0.0555, 0.0200, 46) })
    .kind('page', { geo: cap(0.0540, 0.0080, 0.0270, 0.0035), y: 0.0042, sink: 0.0026, roughness: 0.6, words: words(0.0510, 0.0195, 46) })
    .kind('small', { geo: cap(0.0265, 0.0080, 0.0270, 0.0035), y: 0.0042, sink: 0.0026, roughness: 0.6, words: words(0.0230, 0.0195, 54) })
    .kind('long', { geo: cap(0.1210, 0.0080, 0.0290, 0.0035), y: 0.0042, sink: 0.0026, roughness: 0.6, words: words(0.0900, 0.0195, 46, 2) })
    .kind('hold', { geo: cap(0.0760, 0.0080, 0.0300, 0.0035), y: 0.0042, sink: 0.0026, roughness: 0.6, words: words(0.0600, 0.0195, 48, 1) })
    .kind('knob', { look: 'knob', geo: () => knobGeo(0.0190, 0.0150, 14, { skirt: '#d9e6e8', ridge: '#b9cbd0', cap: '#ffffff', mark: '#0a2a31', side: '#0a2a31' }), y: 0.0003 })
    .kind('wheel', { look: 'wheel', geo: wheelShape(0.0420, 0.0095, '#cfe3e6', '#6fa9b0', '#ff9fb8'), y: -0.0220 });
  for (let i = 0; i < 8; i++) kit.add('fader', { id: 'slide' + i, label: '', x: fx(i), z: F.z, w: 0.0470, d: 0.0920, h: 0.015, travel: F.travel, glide: 11, tint: () => rows()[i][3] });
  SOUNDS.forEach((q, i) => kit.add('sound', { id: 'sound' + i, label: q.name.toUpperCase(), tip: `Takes the sound "${q.name}"`, text: KINDS[i], x: SX(i), z: SZ(i), w: 0.0610, d: 0.0340, act: () => { before = values.all(); kb.choose(i); kit.say('SOUND ' + (i + 1), q.name.toUpperCase()); }, tint: () => (chosen === i ? AQUA : '#c3d3d5'), lit: () => (chosen === i ? 0.75 : 0) }));
  kit.add('long', { id: 'surprise', label: 'SURPRISE', tip: 'Mixes a new sound out of the parts of others', text: 'SURPRISE', x: -0.3748, z: 0.0790, w: 0.1230, d: 0.0320, color: ROSE, act: () => { before = values.all(); values.load(mixed()); send(); kit.say('A NEW SOUND', 'PLAY A KEY'); } });
  kit.add('long', { id: 'back', label: 'ONE BACK', tip: 'Goes back to the sound before the last change of sound', text: 'ONE BACK', x: -0.2498, z: 0.0790, w: 0.1230, d: 0.0320, act: () => { if (!before) { kit.say('ONE BACK', 'NOTHING YET'); return; } const now = values.all(); values.load(before); before = now; send(); kit.say('ONE BACK', 'THE SOUND BEFORE'); }, tint: () => (before ? '#c3d3d5' : '#6f8d92') });
  const send = () => { for (const id in values.v) port?.param(id, values.v[id]); port?.changed(); };
  const turnTo = (t, o = tone) => { page = t; tone = o; dress(); kit.say(MAIN[t] ? 'EVERYTHING' : 'TONE ' + (o + 1), t, null, 0.9); };
  [['SOUND', 'The eight main settings of the whole sound'], ['WOBBLE', 'Wobble, octave, tune and volume']].forEach(([t, tip], k) => kit.add('page', { id: 'page-' + t, label: t + ' PAGE', tip, text: t, x: MAP.x + (k - 0.5) * 0.0620, z: 0.0060, w: 0.0600, d: 0.0300, act: () => turnTo(t), tint: () => (page === t ? SUN : '#c3d3d5'), lit: () => (page === t ? 0.7 : 0) }));
  for (let o = 0; o < 6; o++) kit.add('small', { id: 'tone' + o, label: 'TONE ' + (o + 1), tip: 'Puts the sliders on this one of the six tones. Bright ones are heard, the others push', text: String(o + 1), x: MAP.x + (o - 2.5) * 0.0295, z: 0.0640, w: 0.0290, d: 0.0290, act: () => turnTo(MAIN[page] ? 'PITCH' : page, o), tint: () => (!MAIN[page] && tone === o ? SUN : alg().out.includes(o) ? '#9fe6e3' : '#8fa9ae'), lit: () => (!MAIN[page] && tone === o ? 0.7 : 0) });
  Object.keys(TONE).forEach((t, k) => kit.add('page', { id: 'page-' + t, label: t + ' PAGE', tip: { PITCH: 'Pitch, level and touch of this tone', SHAPE: 'How this tone comes and goes, in four stages', KEYS: 'How this tone changes from low to high keys' }[t], text: t, x: MAP.x + (k - 1) * 0.0590, z: 0.0960, w: 0.0570, d: 0.0290, act: () => turnTo(t), tint: () => (page === t ? SUN : '#c3d3d5'), lit: () => (page === t ? 0.7 : 0) }));
  kit.add('knob', { id: 'volume', param: 'volume', x: KNOB, z: -0.0760, w: 0.044, d: 0.044, h: 0.017 }); kit.add('knob', { id: 'bright', param: 'bright', label: 'GLASS', name: 'GLASS', x: KNOB, z: -0.0060, w: 0.044, d: 0.044, h: 0.017 });
  kit.add('hold', { id: 'hold', label: 'HOLD', tip: 'Notes ring on after you let go. The space bar does it for as long as you hold it', text: 'HOLD', x: KNOB, z: 0.0720, w: 0.0780, d: 0.0320, act: () => { hold = !hold; letRing(); kit.say('HOLD', hold ? 'NOTES RING ON' : 'OFF'); port?.changed(); }, tint: () => (hold || pedal ? ROSE : '#c3d3d5'), lit: () => (hold || pedal ? 0.8 : 0) });
  kit.add('wheel', { id: 'bend', label: 'BEND', tip: 'Leans the pitch up or down and springs back', spring: true, bend: (b) => port?.param('tune', clamp(values.v.tune + b, -1, 1)), x: -0.5270, z: -0.0450, w: 0.028, d: 0.090, h: 0.021 });
  kit.add('wheel', { id: 'wheel', param: 'vibrato', label: 'WOBBLE', tip: 'Wobbles the pitch', x: -0.4760, z: -0.0450, w: 0.028, d: 0.090, h: 0.021 });
  ['-', '+'].forEach((t, i) => kit.add('small', { id: i ? 'up' : 'down', label: i ? 'KEYS HIGHER' : 'KEYS LOWER', tip: 'Moves the letters to higher or lower keys (Z and X)', text: t, x: -0.5200 + i * 0.0370, z: 0.0480, w: 0.0300, d: 0.0300, color: SUN, act: () => { piano.show(clamp(piano.base + (i ? 12 : -12), 36, 72)); kit.say('KEYS', noteName(piano.base) + ' TO ' + noteName(piano.base + 17)); } }));
  kit.done(); kit.more(piano.controls);

  // ---- pages ----
  const alg = () => ALGORITHMS[values.v.algorithm], rows = () => MAIN[page] || TONE[page], idOf = (q) => (MAIN[page] || WHOLE.includes(q) ? q : `op${tone + 1}.${q}`);
  const shows = (q, v) => (q === 'ratio' ? 'x ' + +v.toFixed(2) : q === 'split' ? noteName(Math.round(v)) : /Curve$/.test(q) ? CURVE[v] : q === 'wave' ? WAVE[v] : q === 'algorithm' ? String(v + 1) : q === 'fixed' ? (v ? 'YES' : 'NO') : null);
  const textOf = ([q]) => { const id = idOf(q), v = values.v[id]; return shows(q, v) ?? (id.startsWith('op') ? (q === 'detune' && v > 0 ? '+' : '') + Math.round(v) : values.text(id)); };
  function dress() { // give the eight sliders their jobs
    rows().forEach((row, i) => {
      const [q, label, tip] = row, c = kit.by['slide' + i], id = idOf(q), op = id.startsWith('op') && !values.k.get(id).steps; c.param = id; c.label = c.name = (MAIN[page] || WHOLE.includes(q) ? '' : 'TONE ' + (tone + 1) + ' ') + label; c.tip = tip; c.raw = undefined; c.shows = () => textOf(row);
      c.get = q === 'ratio' ? () => near(values.v[id]) / (RATIOS.length - 1) : () => values.unit(id); c.put = q === 'ratio' ? (u) => values.set(id, RATIOS[Math.round(u * (RATIOS.length - 1))]) : (u) => { const v = values.fromUnit(id, u); values.set(id, op ? Math.round(v) : v); };
    });
  }
  const near = (v) => { let b = 0; RATIOS.forEach((r, i) => { if (Math.abs(r - v) < Math.abs(RATIOS[b] - v)) b = i; }); return b; };
  function mixed() { // the wiring of one sound, its six tones each from this or another sound of the same family
    const pick = (l) => l[Math.floor(Math.random() * l.length)], base = pick(SOUNDS).params, out = { ...base }, soft = (base['op1.rate1'] ?? 99) < 80, family = SOUNDS.map((s) => s.params).filter((q) => ((q['op1.rate1'] ?? 99) < 80) === soft), g = ALGORITHMS[base.algorithm];
    for (let o = 1; o <= 6; o++) if (Math.random() < 0.6) { const from = pick(family), k = 1 + Math.floor(Math.random() * 6), loud = base[`op${o}.level`]; for (const id in from) if (id.startsWith(`op${k}.`)) out[`op${o}.${id.slice(4)}`] = from[id]; out[`op${o}.level`] = clamp(loud + (Math.random() * 14 - 8), 0, 99); if (g.out.includes(o - 1) && Math.random() < 0.8) out[`op${o}.ratio`] = base[`op${o}.ratio`]; }
    out.feedback = Math.floor(Math.random() * 7); return out;
  }
  const lcd = new Screen(panel, LCD.w, LCD.d, { px: 2400, color: AQUA, back: '#062028', bright: 1.35 }), map = new Screen(panel, MAP.w, MAP.d, { px: 2400, color: AQUA, back: '#062028', bright: 1.35 }); lcd.mesh.position.set(LCD.x, 0.0046, LCD.z); map.mesh.position.set(MAP.x, 0.0046, MAP.z); let chosen = 0;
  const FONT = '"Trebuchet MS","Segoe UI",Verdana,sans-serif';
  function wiring(x, W2, H) {
    const a = alg(), { at, wide } = wiringPlaces(a), deep = Math.max(...Object.values(at).map((q) => q[1])), big = Math.min(H * 0.150, H * 0.62 / (deep + 1), W2 * 0.33 / (wide + 1)), r = big, px = (o) => W2 * 0.5 + (at[o][0] - wide / 2) * r * 2.75, py = (o) => H * 0.86 - r - at[o][1] * Math.min(r * 2.35, H * 0.72 / Math.max(1, deep + 0.4)); x.lineWidth = H * 0.014; x.lineCap = 'round';
    x.strokeStyle = 'rgba(127,227,224,.8)'; a.into.forEach((from, t) => from.forEach((o) => { x.beginPath(); x.moveTo(px(o), py(o)); x.lineTo(px(t), py(t)); x.stroke(); }));
    { const o = a.loop; x.strokeStyle = values.v.feedback ? ROSE : 'rgba(255,159,184,.35)'; x.beginPath(); x.arc(px(o) + r, py(o) - r * 0.8, r * 0.75, -Math.PI * 0.95, Math.PI * 0.55); x.stroke(); }
    for (const o of a.out) { x.strokeStyle = 'rgba(127,227,224,.8)'; x.beginPath(); x.moveTo(px(o), py(o)); x.lineTo(px(o), H * 0.95); x.stroke(); } x.beginPath(); x.moveTo(px(a.out[0]), H * 0.95); x.lineTo(px(a.out[a.out.length - 1]), H * 0.95); x.stroke();
    for (let o = 0; o < 6; o++) { const heard = a.out.includes(o), on = !MAIN[page] && tone === o, l = values.v[`op${o + 1}.level`] / 99; x.globalAlpha = 0.25 + 0.75 * l; x.fillStyle = on ? SUN : heard ? AQUA : '#3e8790'; x.beginPath(); x.roundRect(px(o) - r, py(o) - r * 0.85, r * 2, r * 1.7, r * 0.35); x.fill(); x.globalAlpha = 1; x.fillStyle = '#062028'; x.font = `800 ${r * 1.35}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(o + 1), px(o), py(o) + r * 0.08); }
  }
  function shape(x, W2, H) { // the four stages of one tone
    const v = (q) => values.v[`op${tone + 1}.${q}`], wide = (r) => 0.05 + 0.19 * (1 - r / 99), y = (l) => H * (0.88 - 0.60 * l / 99), pts = [[0.05, v('level4')]]; for (let i = 1; i <= 3; i++) pts.push([pts[i - 1][0] + wide(v('rate' + i)), v('level' + i)]); pts.push([Math.max(0.76, pts[3][0]), v('level3')]); pts.push([pts[4][0] + wide(v('rate4')), v('level4')]);
    x.fillStyle = AQUA; x.font = `700 ${H * 0.115}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(`TONE ${tone + 1}: HOW IT COMES AND GOES`, W2 / 2, H * 0.11); x.strokeStyle = 'rgba(127,227,224,.25)'; x.lineWidth = H * 0.01; x.beginPath(); x.moveTo(pts[4][0] * W2, H * 0.24); x.lineTo(pts[4][0] * W2, H * 0.92); x.stroke();
    const col = [ROSE, SUN, AQUA, AQUA, LEAF]; x.lineWidth = H * 0.035; x.lineCap = x.lineJoin = 'round'; for (let i = 0; i < 5; i++) { x.strokeStyle = col[i]; x.beginPath(); x.moveTo(pts[i][0] * W2, y(pts[i][1])); x.lineTo(pts[i + 1][0] * W2, y(pts[i + 1][1])); x.stroke(); }
  }
  dress();

  const gear = assemble(kit, {
    info, sound: 'glassKeys', group, kb, piano, stand, rail, camera: { eye: [0.31, 1.33, 0.98], look: [-0.020, 0.060, 0.030], fov: 30 },
    hint: 'Play: A to \' are the white keys, W to P the black ones. Z and X: octave. 1-8: sounds. Space: hold. Esc: walk away',
    plug(p) { port = values.port = kb.port = p; },
    data: () => ({ params: values.all(), pattern: { hold } }),
    load(d) { gear.stop(); values.load(d?.params ?? SOUNDS[0].params); hold = d?.pattern?.hold === true; piano.show(60); before = null; page = 'SOUND'; tone = 0; dress(); kit.left = 0; },
    letGo() { pedal = false; for (const p of ringing) port?.noteOff(p); ringing.clear(); },
    key(code, down) {
      const n = /^Digit([1-8])$/.exec(code), id = n ? 'sound' + (n[1] - 1) : code === 'KeyZ' ? 'down' : code === 'KeyX' ? 'up' : null;
      if (code === 'Space') { pedal = down; letRing(); return true; } if (!id) return false; down ? gear.press(id) : gear.release(id); return true;
    },
    update(dt) {
      time += dt; chosen = kb.current(); light = damp(light, kb.notes.held.size ? 0.55 : ringing.size ? 0.35 : 0, 2.4, dt); for (const i of [0, 1]) { const to = 0.42 + light * 1.1 + 0.05 * Math.sin(time * 0.9 + i * 2); if (Math.abs(stones.glows.array[i] - to) > 0.004) stones.glow(i, to, 14, dt); }
      const t = kit.telling, r = rows(), name = chosen >= 0 ? SOUNDS[chosen].name.toUpperCase() : 'MY OWN SOUND', where = MAIN[page] ? page : `TONE ${tone + 1} ${page}`;
      const lines = t ? [[t.label, 0.27, 0.22, 0.20], [t.text, 0.73, 0.22, 0.26, 'center', '#eafffb']] : [[name, 0.36, 0.22, 0.26, 'center', '#eafffb'], [where, 0.86, 0.22, 0.17]];
      r.forEach((row, i) => { const u = 0.5 + (i - 3.5) * STEP / LCD.w; lines.push([row[1], u, 0.60, 0.135, 'center', row[3]], [textOf(row).slice(0, 8), u, 0.83, 0.155, 'center', '#eafffb']); }); lcd.show(lines);
      if (page === 'SHAPE') map.paint('s' + tone + ['rate1', 'rate2', 'rate3', 'rate4', 'level1', 'level2', 'level3', 'level4'].map((q) => Math.round(values.v[`op${tone + 1}.${q}`])), shape);
      else map.paint('w' + [values.v.algorithm, values.v.feedback, MAIN[page] ? -1 : tone, ...[1, 2, 3, 4, 5, 6].map((o) => Math.round(values.v[`op${o}.level`]))], wiring);
    },
  });
  gear.load(null); gear.update(0.5); return gear;
}
