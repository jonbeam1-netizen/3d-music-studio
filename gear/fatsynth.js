// Gear 3: the fat wooden synth. Our own design: a big walnut case with a midnight-blue panel that
// leans back, one coloured column for each of its three voices, turned wooden wheels.
import * as T from '../lib/three.module.min.js';
import { Batch, rbox, cyl, lathe } from '../core/geo.js';
import { clamp } from '../core/util.js';
import { KNOBS, PRESETS } from '../sound/gear/fatSynth.js';
import { CREAM, Piano, Screen, Values, envelopeCurve, face, knobGeo, once, printed } from './parts.js';
import { Kit, assemble, cap, faderCap } from './kit.js';
import { Extras, Keyboard, filterCurve, waveCurve, waveIcon } from './keyboard.js';
import { MORE } from './sounds.js';

// A second one in the room starts with another sound.
const SOUNDS = [...PRESETS, ...(MORE.fatSynth || [])];
export const second = { params: SOUNDS[2]?.params };
export const info = { id: 'fatsynth', name: 'fat wooden synth', short: 'Fat wooden synth' };

const W = 1.16, LEAN = 0.86, PW = 1.13, PD = 0.43, HINGE = { y: 0.090, z: 0.018 }; // panel size, how far it leans back, its lower edge
const NIGHT = '#1b2540', VOICE = ['#e8a13c', '#4fb3a4', '#e07a72'], SAND = '#b9c3d6';
const KEYS = { y: 0.074, z: 0.092, unit: 0.0440, length: 0.185, x: -0.435, from: 36, count: 37 };
const ROW = [-0.141, -0.044, 0.053, 0.150], OSC = [-0.497, -0.386, -0.275], MIX = -0.170, FIL = 0.003, ENV = [0.193, 0.288, 0.383], OUT = 0.497;
// [parameter, x, z, size, label]
const DIALS = [];
[1, 2, 3].forEach((n, i) => DIALS.push(['range' + n, OSC[i], ROW[0], 0, 'OCTAVE'], ['wave' + n, OSC[i], ROW[1], 0, 'WAVE'], [i ? 'tune' + n : 'tune', OSC[i], ROW[2], 0, i ? 'TUNE' : 'TUNE ALL'], ['level' + n, OSC[i], ROW[3], 0, 'LEVEL']));
DIALS.push(['noise', MIX, ROW[0], 0, 'NOISE'], ['drift', MIX, ROW[3], 0, 'AGE'],
  ['cutoff', FIL, -0.112, 2, 'CUTOFF'], ['resonance', FIL - 0.062, 0.036, 1, 'RESONANCE'], ['amount', FIL + 0.062, 0.036, 1, 'ENVELOPE'], ['track', FIL - 0.062, ROW[3], 0, 'KEY FOLLOW'], ['drive', FIL + 0.062, ROW[3], 0, 'DRIVE'],
  ['volume', OUT, -0.112, 1, 'VOLUME'], ['glide', OUT, 0.022, 0, 'GLIDE']);
const R = [0.0195, 0.0255, 0.040], FADE = [-0.1370, 0.0290], TRAVEL = 0.0720; // the two envelopes are sliders, so their shape can be seen
const SLIDES = ['attack', 'decay', 'sustain', 'loudAttack', 'loudDecay', 'loudSustain'].map((id, i) => [id, ENV[i % 3], FADE[i / 3 | 0], ['ATTACK', 'DECAY', 'SUSTAIN'][i % 3]]);
const TIP = { range: 'How deep or high this voice sounds', wave: 'The shape of the sound wave: round is soft, sharp is buzzy', level: 'How loud this voice is', tune: 'Tunes this voice away from the first: a little makes it fat', keys3: 'NO: voice 3 stays on one note, or wobbles things when set to LOW', release: 'YES: the note rings on after you let go', wheel: 'Voice 3 wobbles the sound: push the wheel up', wheelPitch: 'The wheel makes the pitch wobble', wheelFilter: 'The wheel makes the filter wobble', volume: 'How loud this piece is' };
const SCREEN = { x: -0.0980, z: 0.0535, w: 0.3980, d: 0.0330 }, GROUPS = [['range1', 'range2', 'range3', 'wave1', 'wave2', 'wave3', 'level1', 'level2', 'level3', 'tune2', 'tune3', 'keys3', 'noise', 'pink', 'wheel'], ['cutoff', 'resonance', 'amount', 'track', 'drive', 'attack', 'decay', 'sustain'], ['loudAttack', 'loudDecay', 'loudSustain', 'release'], ['glide', 'drift']];
// [parameter, x, z, words when off, on]
const FLIPS = [['pink', MIX, ROW[1], 'WHITE', 'PINK'], ['keys3', MIX, ROW[2], 'NO', 'YES'], ['release', ENV[1], 0.150, 'NO', 'YES']];
const octaves = ['LOW', '-2', '-1', '0', '+1', '+2'], waves = ['triangle', 'shark', 'saw', 'square', 'wide', 'narrow'];

const print = () => printed(PW - 0.004, PD - 0.004, (p) => {
  p.x.fillStyle = NIGHT; p.x.fillRect(0, 0, 4096, 4096); p.grain(9000, 'rgba(230,240,255,.018)');
  const head = (t, a, w, c, z = -0.1985) => { p.field(a, z, w, 0.0205, 0.005, c); p.text(t, a, z, 0.0122, '#141a2c'); };
  OSC.forEach((x, i) => { p.field(x, 0.0025, 0.1035, 0.418, 0.008, 'rgba(255,255,255,.055)'); head('VOICE ' + (i + 1), x, 0.1035, VOICE[i]); });
  p.field(MIX, 0.0025, 0.0945, 0.418, 0.008, 'rgba(255,255,255,.03)'); head('MIX', MIX, 0.0945, SAND);
  p.field(FIL, 0.0025, 0.238, 0.418, 0.008, 'rgba(255,255,255,.055)'); head('FILTER', FIL, 0.238, CREAM);
  p.field(ENV[1], -0.128, 0.292, 0.157, 0.008, 'rgba(255,255,255,.03)'); head('FILTER ENVELOPE', ENV[1], 0.292, CREAM);
  p.field(ENV[1], 0.0815, 0.292, 0.260, 0.008, 'rgba(255,255,255,.055)'); head('LOUDNESS ENVELOPE', ENV[1], 0.292, CREAM, -0.0395);
  p.field(OUT, 0.0025, 0.105, 0.418, 0.008, 'rgba(255,255,255,.03)'); head('OUT', OUT, 0.105, SAND);
  for (const [id, x, z, s, t] of DIALS) {
    const k = KNOBS.find((q) => q.id === id), r = R[s];
    if (k.steps) {
      const n = k.steps.length - 1;
      for (let i = 0; i <= n; i++) {
        const [a, b] = p.around(x, z, r + 0.0045, i, n), [a2, b2] = p.around(x, z, r + 0.0075, i, n); p.line(a, b, a2, b2, CREAM, 0.0014);
        const [u, v] = p.around(x, z, r + 0.0165, i, n);
        if (id.startsWith('range')) p.text(octaves[i], u + (i === 0 ? -0.001 : 0), v, 0.0092, CREAM, { sp: 0 });
        else if (id.startsWith('wave')) waveIcon(p, id === 'wave3' && i === 1 ? 'falling' : waves[i], u, v, 0.0125, 0.0085, CREAM);
        else p.text(['OFF', '1/3', '2/3', 'ALL'][i], u, v + (i === 0 || i === n ? 0.002 : 0), 0.0090, CREAM, { sp: 0 });
      }
    } else { p.ticks(x, z, r + 0.0045, 10, 'rgba(241,228,200,.8)', { big: 5 }); if (k.min < 0) p.text('0', x, z - r - 0.0135, 0.0085, SAND); }
    p.text(t, x, z + r + (s === 2 ? 0.0205 : 0.0215), 0.0118);
  }
  for (const [, x, z, t] of SLIDES) { p.field(x, z, 0.0070, TRAVEL + 0.012, 0.0035, '#0a0e1a'); for (let i = 0; i <= 10; i++) { const q = z + TRAVEL * (0.5 - i / 10), l = i % 5 ? 0.004 : 0.008; for (const s of [-1, 1]) p.line(x + s * 0.0185, q, x + s * (0.0185 + l), q, 'rgba(241,228,200,.8)', i % 5 ? 0.0009 : 0.0014); } p.text(t, x, z + 0.0580, 0.0118); }
  for (const [id, x, z, a, b] of FLIPS) { const wide = id === 'release', dz = wide ? 0 : -0.0185; p.text(a, x - (wide ? 0.0345 : 0.0215), z + dz, 0.0088, CREAM, { sp: 0 }); p.text(b, x + (wide ? 0.0335 : 0.0215), z + dz, 0.0088, CREAM, { sp: 0 }); p.text({ pink: 'NOISE COLOUR', keys3: 'KEYS PLAY 3', release: 'FADE OUT AFTER THE KEY' }[id], x, z + 0.0265, id === 'release' ? 0.0118 : 0.0096, CREAM, { sp: 0.2 }); }
});
const deck = () => printed(0.142, 0.262, (p) => { // the wooden corner with the wheels
  p.x.fillStyle = NIGHT; p.x.fillRect(0, 0, 4096, 4096); p.grain(2500, 'rgba(230,240,255,.018)');
  for (const [t, x] of [['BEND', -0.034], ['WHEEL', 0.034]]) { p.field(x, 0.020, 0.032, 0.108, 0.006, '#0a0e1a'); p.text(t, x, 0.0885, 0.0108); }
  p.text('WHEEL MOVES', 0, -0.1165, 0.0108); p.text('PITCH', -0.034, -0.0605, 0.0098); p.text('FILTER', 0.034, -0.0605, 0.0098);
});

const panelAt = () => ({ y: HINGE.y + Math.sin(LEAN) * PD / 2, z: HINGE.z - Math.cos(LEAN) * PD / 2 });
function shell(materials) {
  const B = new Batch(), g = new T.Group(), top = { y: HINGE.y + Math.sin(LEAN) * PD, z: HINGE.z - Math.cos(LEAN) * PD }, WAL = '#96603c', P = panelAt();
  for (const s of [-1, 1]) { // cheeks: low at the keys, then up along the panel
    const sh = new T.Shape(), f = 0.302, b = top.z - 0.050; sh.moveTo(f, 0.012); sh.lineTo(f, 0.066); sh.quadraticCurveTo(f, 0.094, f - 0.026, 0.096); sh.lineTo(HINGE.z + 0.075, 0.104); sh.quadraticCurveTo(HINGE.z + 0.030, 0.108, HINGE.z + 0.010, 0.134);
    sh.lineTo(top.z + 0.014, top.y + 0.022); sh.quadraticCurveTo(top.z - 0.002, top.y + 0.040, top.z - 0.022, top.y + 0.036); sh.quadraticCurveTo(b, top.y + 0.030, b, top.y - 0.010); sh.lineTo(b, 0.012); sh.closePath();
    const e = new T.ExtrudeGeometry(sh, { depth: 0.024, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 3, curveSegments: 10 }); e.translate(0, 0, -0.012); e.rotateY(-Math.PI / 2);
    B.add('lacquer', e, { p: [s * (W / 2 + 0.018), 0, 0], c: WAL, uv: [1, 1, s * 0.7, 0.1] });
  }
  B.add('lacquer', rbox(W, 0.062, 0.024, 0.008, 2), { p: [0, 0.046, 0.292], c: WAL }); // rail in front of the keys
  B.add('lacquer', rbox(W, 0.030, 0.075, 0.008, 2), { p: [0, top.y + 0.004, top.z - 0.041], c: WAL, uv: [1, 1, 0.3, 0.6] }); // top board
  B.add('wood', rbox(W, top.y - 0.02, 0.02, 0.004), { p: [0, top.y / 2 + 0.008, top.z - 0.034], c: '#6e452d' });
  B.add('satin', rbox(W, 0.02, 0.55, 0.004), { p: [0, 0.024, 0.02], c: '#171a24' });
  B.add('satin', rbox(W, 0.05, 0.190, 0.003), { p: [0, 0.030, 0.188], c: '#0f1119' }); // bed under the keys
  B.add('satin', rbox(W, 0.056, 0.078, 0.004), { p: [0, 0.057, 0.0545], c: '#121829' }); // strip for the sound buttons
  B.add('satin', rbox(0.143, 0.075, 0.268, 0.004), { p: [-0.5085, 0.0475, 0.147], c: '#121829' }); B.add('lacquer', rbox(0.045, 0.082, 0.196, 0.006, 2), { p: [0.5575, 0.045, 0.188], c: WAL, uv: [1, 1, 0.1, 0.9] });
  B.add('metal', rbox(0.97, 0.006, 0.004, 0.0015), { p: [0.049, 0.079, 0.0905], c: '#c79a55' });
  B.add('gloss', rbox(SCREEN.w + 0.010, 0.006, SCREEN.d + 0.008, 0.0025), { p: [SCREEN.x, 0.0850, SCREEN.z], c: '#0a0604' });
  B.within([0, P.y, P.z], [LEAN, 0, 0], 1, () => {
    B.add('satin', rbox(PW + 0.002, 0.02, PD, 0.003), { p: [0, -0.0105, 0], c: '#121829' });
    for (const s of [-1, 1]) B.add('metal', rbox(PW, 0.004, 0.004, 0.0012), { p: [0, 0.0005, s * (PD / 2 - 0.001)], c: '#c79a55' });
    B.add('metal', rbox(0.060, 0.004, 0.0205, 0.002), { p: [OUT, 0.002, 0.182], c: '#d2a660' }); // blank badge
    B.add('metal', new T.TorusGeometry(0.0125, 0.003, 8, 24), { p: [OUT, 0.002, 0.118], r: [Math.PI / 2, 0, 0], c: '#c79a55' });
  });
  for (let i = 0; i < 5; i++) B.add('metal', cyl(0.009, 0.009, 0.02, 14), { p: [0.2 + i * 0.07, 0.10, top.z - 0.048], r: [Math.PI / 2, 0, 0], c: '#c79a55' });
  for (const x of [-1, 1]) for (const z of [-0.24, 0.24]) B.add('matte', cyl(0.016, 0.014, 0.014, 14), { p: [x * 0.52, 0.007, z], c: '#141015' });
  B.build(materials, g); return g;
}
const wheelGeo = () => { // a turned wooden wheel lying on its side, with grooves and a brass notch
  const B = new Batch(), r = 0.046, w = 0.0115; B.add('a', lathe([[0.0, -w], [r - 0.003, -w], [r, -w + 0.003], [r, w - 0.003], [r - 0.003, w], [0.0, w]], 40), { r: [0, 0, Math.PI / 2], c: '#d3a36a' });
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; if (i) B.add('a', new T.BoxGeometry(w * 1.7, 0.0016, 0.0022), { p: [0, Math.cos(a) * r, Math.sin(a) * r], r: [a, 0, 0], c: '#8a5a34' }); }
  B.add('a', new T.BoxGeometry(w * 2, 0.003, 0.005), { p: [0, r, 0], c: '#fff0c8' });
  const g = new T.Group(); B.build({ a: new T.MeshStandardMaterial() }, g); return g.children[0].geometry;
};

export function build({ materials }) {
  const group = once('fatsynth', () => shell(materials)).clone(), panel = new T.Group(), flat = new T.Group(), P = panelAt(); group.name = info.name;
  panel.position.set(0, P.y, P.z); panel.rotation.x = LEAN; group.add(panel, flat);
  panel.add(face(once('fatPrint', print), PW - 0.004, PD - 0.004));
  const dk = face(once('fatDeck', deck), 0.142, 0.262); dk.position.set(-0.508, 0.0853, 0.148); flat.add(dk);

  const values = new Values(KNOBS), kit = new Kit('fat', { panel, group, values }), piano = new Piano(flat, { ...KEYS, glow: '#ffb45c' }), extras = new Extras({ kit, values, groups: GROUPS }); let port = null;
  const stand = { x: -0.62, z: 0.64, heading: 2.86 }, rail = { y: 0.090, z: 0.300 }, kb = extras.kb = new Keyboard({ piano, values, presets: SOUNDS, limit: 16, stand, rail, on: (p, v) => extras.on(p, v), off: (p) => extras.off(p) }), does = extras.controls();

  // ---- controls ----
  const word = { rect: [0, 0, 0.0680, 0.0210], w: 256, h: 80, size: 50, cols: 4, weight: 800 }, FLIP = () => once('fatFlip', () => rbox(0.031, 0.013, 0.0165, 0.004, 2)), STRIP = 0.0535, lamp = (id) => ({ tint: () => (values.v[id] ? '#ff9a3c' : '#5d6880'), lit: () => (values.v[id] ? 1.2 : 0) });
  R.forEach((r, i) => kit.kind('knob' + i, { look: 'knob', geo: () => knobGeo(r, [0.020, 0.023, 0.026][i], [12, 14, 22][i], { skirt: '#15161c', ridge: '#0b0c11', cap: '#e9e2d2' }), y: 0.0003 }));
  kit.kind('fader', { look: 'fader', geo: faderCap(0.0290, 0.0150, 0.0145, '#3a2718'), y: 0.0080, roughness: 0.6 }).kind('flip', { look: 'switch', geo: FLIP, y: 0.0060, glow: true }).kind('low', { on: flat, look: 'switch', geo: FLIP, y: 0.0915, glow: true })
    .kind('word', { on: flat, geo: cap(0.0740, 0.0130, 0.0300, 0.005), y: 0.0905, sink: 0.004, roughness: 0.7, words: word }).kind('wheel', { on: flat, look: 'wheel', geo: wheelGeo, y: 0.0600, roughness: 0.4 });
  const TINT = ['#f0c98e', '#a6d9cf', '#eeb4ae'], NAMES = { range: 'OCTAVE', wave: 'WAVE', level: 'LEVEL', tune: 'TUNE' };
  for (const [id, x, z, s, t] of DIALS) { const m = /^([a-z]+)([123])$/.exec(id), v = OSC.indexOf(x); kit.add('knob' + s, { id, param: id, label: m ? NAMES[m[1]] + ' ' + m[2] : t, ...(m ? { tip: TIP[m[1]] } : TIP[id] ? { tip: TIP[id] } : {}), ...(m?.[1] === 'range' ? { plain: octaves } : {}), x, z, w: R[s] * 2.15, d: R[s] * 2.15, h: 0.022, color: id === 'cutoff' ? '#f3c871' : TINT[v] || '#f1e4c8' }); }
  for (const [id, x, z] of SLIDES) kit.add('fader', { id, param: id, x, z, w: 0.0560, d: 0.0920, h: 0.018, travel: TRAVEL, color: id.startsWith('loud') ? '#f0d9a8' : '#f3c871', ...(id === 'attack' ? { tip: 'How slowly the filter opens' } : id === 'decay' ? { tip: 'How fast the filter closes again' } : id === 'sustain' ? { tip: 'How far it stays open while you hold the key' } : {}) });
  for (const [id, x, z, a, b] of FLIPS) kit.add('flip', { id, param: id, plain: [a, b], ...(TIP[id] ? { tip: TIP[id] } : {}), x, z, w: 0.040, d: 0.024, h: 0.014, travel: 0.0110, ...lamp(id) });
  [['wheelPitch', -0.542], ['wheelFilter', -0.474]].forEach(([id, x]) => kit.add('low', { id, param: id, tip: TIP[id], x, z: 0.0610, w: 0.040, d: 0.024, low: 0.08, h: 0.100, travel: 0.0110, ...lamp(id) }));
  const B1 = { z: STRIP, w: 0.0760, d: 0.0330, low: 0.07, h: 0.100 }, WOOD = '#cdbb95', at = (i) => 0.1540 + i * 0.0785;
  kit.add('word', { ...does.before, ...B1, x: -0.3890, w: 0.0430, sx: 0.55, color: WOOD }); kit.add('word', { ...does.next, ...B1, x: -0.3420, w: 0.0430, sx: 0.55, color: WOOD });
  kit.add('word', { ...does.hold, ...B1, x: at(0), tint: () => (extras.hold ? '#ffb24a' : WOOD) }); kit.add('word', { ...does.surprise, ...B1, x: at(1), color: '#eeb4ae' }); kit.add('word', { ...does.back, ...B1, x: at(2), color: '#a6d9cf' });
  ['LOWER', 'HIGHER'].forEach((t, i) => kit.add('word', { id: i ? 'up' : 'down', label: 'KEYS ' + t, tip: 'Moves the letters to higher or lower keys (Z and X)', text: 'KEYS ' + '-+'[i], ...B1, x: at(3 + i), color: WOOD, act: () => { piano.show(clamp(piano.base + (i ? 12 : -12), 36, 60)); kit.say('KEYS', { 36: 'LOW', 48: 'MIDDLE', 60: 'HIGH' }[piano.base]); } }));
  kit.add('wheel', { id: 'bend', label: 'BEND', tip: 'Leans the pitch up or down and springs back', spring: true, bend: (b) => port?.param('tune', clamp(values.v.tune + b * 2, -2.5, 2.5)), x: -0.542, z: 0.168, w: 0.030, d: 0.100, low: 0.07, h: 0.108, color: '#ffffff' });
  kit.add('wheel', { id: 'wheel', param: 'wheel', tip: TIP.wheel, x: -0.474, z: 0.168, w: 0.030, d: 0.100, low: 0.07, h: 0.108, color: '#ffffff' });
  kit.done(); kit.more(piano.controls);
  const jewel = new T.Mesh(once('jewel', () => new T.SphereGeometry(0.0105, 18, 10, 0, 7, 0, 1.4)), new T.MeshBasicMaterial()), GLOW = new T.Color('#ff8a3c'); jewel.position.set(OUT, 0.001, 0.118); panel.add(jewel); let shine = 1;
  const screen = new Screen(flat, SCREEN.w, SCREEN.d, { px: 2200, color: '#ffb45c', back: '#120a08', bright: 1.6 }); screen.mesh.position.set(SCREEN.x, 0.0883, SCREEN.z);

  const picture = (t) => { // the shape of what is being turned
    const v = values.v, m = /^(OCTAVE|WAVE) ([123])$/.exec(t.label), k = (id) => values.k.get(id).label;
    if (m?.[1] === 'WAVE') return waveCurve(m[2] === '3' && v.wave3 === 1 ? 'falling' : waves[v['wave' + m[2]]], 0.74);
    if (t.label === k('cutoff') || t.label === k('resonance')) return filterCurve(v.cutoff, v.resonance, 1, 0.72);
    if (['attack', 'decay', 'sustain'].some((id) => k(id) === t.label)) return envelopeCurve(v.attack, v.decay, v.sustain, v.release ? v.decay : 0.03, 0.72);
    return ['loudAttack', 'loudDecay', 'loudSustain', 'release'].some((id) => k(id) === t.label) ? envelopeCurve(v.loudAttack, v.loudDecay, v.loudSustain, v.release ? v.loudDecay : 0.03, 0.72) : null;
  };
  const gear = assemble(kit, {
    info, sound: 'fatSynth', group, kb, piano, stand, rail, camera: { eye: [0.42, 1.38, 1.08], look: [-0.020, 0.128, -0.004], fov: 32.5 },
    hint: 'Play: A to \' are the white keys, W to P the black ones. Z and X: octave. 1-9: sounds. Space: hold. Esc: walk away',
    plug(p) { port = values.port = kb.port = extras.port = p; }, data: () => ({ params: values.all(), pattern: extras.data() }),
    load(d) { gear.stop(); values.load(d?.params ?? SOUNDS[0].params); extras.load(d?.pattern); piano.show(48); kit.left = 0; },
    stop() { gear.letGo(); port?.unqueue(); }, letGo() { extras.letGo(); },
    key(code, down) {
      const n = /^Digit([0-9])$/.exec(code); if (n) { if (down) extras.choose((+n[1] + 9) % 10); return true; }
      const id = { KeyZ: 'down', KeyX: 'up', Space: 'hold' }[code]; if (!id) return false; down ? gear.press(id) : gear.release(id); return true;
    },
    update(dt) {
      const live = extras.down.size + extras.ringing.size > 0, to = live ? 3.4 : 1.1; shine += (to - shine) * Math.min(1, dt * 14); jewel.material.color.copy(GLOW).multiplyScalar(shine); // the jewel lights up while it sounds
      const t = kit.telling, i = kb.current(); if (!t) { screen.show([[i >= 0 ? kb.presets[i].name.toUpperCase() : 'MY OWN SOUND', 0.04, 0.52, 0.64, 'left'], [i >= 0 ? `${i + 1} OF ${kb.presets.length}` : '', 0.96, 0.54, 0.44, 'right', '#b98a5a']]); return; }
      const c = picture(t); if (c) screen.show([[t.label, 0.04, 0.52, 0.50, 'left'], [t.text, 0.66, 0.52, 0.56, 'right', '#fff1d8']], null, c); else screen.show([[t.label, 0.04, 0.40, 0.50, 'left'], [t.text, 0.96, 0.40, 0.56, 'right', '#fff1d8']], t.unit);
    },
  });
  gear.load(null); gear.update(0.5); return gear;
}
