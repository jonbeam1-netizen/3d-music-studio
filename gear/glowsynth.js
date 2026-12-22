// Gear 4: the glowing synth. Our own design: a dark tilted panel between curved wooden sides, four
// big knobs inside rings of small lights, each with its own family of lit buttons that choose what
// the knob controls, a small screen that says it in words, and wheels that glow from inside.
import * as T from '../lib/three.module.min.js';
import { Batch, rbox, cyl, lathe } from '../core/geo.js';
import { TAU, clamp } from '../core/util.js';
import { KNOBS, PRESETS } from '../sound/gear/glowSynth.js';
import { CREAM, Many, Piano, Screen, Values, envelopeCurve, face, knobGeo, once, printed } from './parts.js';
import { Kit, assemble, cap } from './kit.js';
import { Extras, Keyboard, filterCurve, waveCurve } from './keyboard.js';
import { MORE } from './sounds.js';
import { TIPS } from './tips.js';

export const info = { id: 'glowsynth', name: 'glowing synth', short: 'Glowing synth' };

const W = 1.0, LEAN = 0.66, PW = 0.99, PD = 0.385, HINGE = { y: 0.080, z: 0.052 }, COAL = '#17161d';
const KEYS = { y: 0.066, z: 0.082, unit: 0.0475, length: 0.185, x: -0.300, from: 48, count: 25 };
const GX = [-0.369, -0.123, 0.123, 0.369], KNOB = { z: 0.090, r: 0.038 }, RING = { r: 0.0545, n: 21 };
const HUE = ['#ffae3d', '#35d6c6', '#ff6f91', '#a98bff'], NAME = ['TONE', 'FILTER', 'SHAPE', 'MOVE'];
const COLS = [-0.0585, 0.0585], ROWS = [-0.1115, -0.0805, -0.0495, -0.0185];
// Every family: left column, then right column. [parameter, words on the button]
const FAMILY = [
  [['wave1', 'WAVE 1'], ['level1', 'LEVEL 1'], ['range1', 'OCTAVE 1'], ['sync', 'LOCK 2 TO 1'], ['wave2', 'WAVE 2'], ['level2', 'LEVEL 2'], ['range2', 'OCTAVE 2'], ['tune2', 'TUNE 2']],
  [['cutoff', 'CUTOFF'], ['resonance', 'RESONANCE'], ['overload', 'OVERLOAD'], ['slope', 'SLOPE'], ['amount', 'ENVELOPE'], ['track', 'KEY FOLLOW'], ['touch', 'TOUCH'], ['drift', 'AGE']],
  [['attack', 'FILTER ATTACK'], ['decay', 'FILTER DECAY'], ['sustain', 'FILTER SUSTAIN'], ['release', 'FILTER RELEASE'], ['loudAttack', 'LOUD ATTACK'], ['loudDecay', 'LOUD DECAY'], ['loudSustain', 'LOUD SUSTAIN'], ['loudRelease', 'LOUD RELEASE']],
  [['wobble', 'WOBBLE'], ['rate', 'WOBBLE SPEED'], ['source', 'WOBBLE SHAPE'], ['target', 'WOBBLE WHAT'], ['glide', 'GLIDE'], ['tune', 'TUNE ALL'], ['order', 'WHICH KEY WINS'], ['again', 'HIT EACH KEY']],
];
const PLAIN = {
  sync: ['FREE', 'LOCKED'], source: ['TRIANGLE', 'SQUARE', 'FALLING', 'RISING', 'ENVELOPE', 'WAVE 2'], target: ['PITCH', 'PITCH 2', 'FILTER', 'WAVES'], again: ['NO', 'YES'], range1: ['-1', '0', '+1', '+2'], range2: ['-1', '0', '+1', '+2'], slope: ['GENTLE', 'SOFT', 'STEEP', 'STEEPEST'] };
const SCREEN = { x: -0.055, z: -0.1610, w: 0.400, d: 0.0440 }, VOL = { x: 0.4545, z: 0.142, r: 0.0215 };

const TIP = {
  wave1: 'Melts wave 1 from soft triangle to saw to thin and nasal', wave2: 'Melts wave 2 from soft triangle to saw to thin and nasal', level1: 'How loud wave 1 is', level2: 'How loud wave 2 is', range1: 'How deep or high wave 1 sounds', range2: 'How deep or high wave 2 sounds', sync: 'Wave 2 has to start again with wave 1: it screams when you change TUNE 2', tune2: 'Tunes wave 2 away from wave 1: a little makes it fat',
  attack: 'How slowly the filter opens', decay: 'How fast the filter closes again', sustain: 'How far it stays open while you hold the key', release: 'How slowly it closes after you let go', touch: 'Hard notes open the filter more', wobble: 'How strong the wobble is', rate: 'How fast it wobbles', source: 'The shape of the wobble', target: 'What wobbles: the pitch, the filter or the waves', order: 'Which key you hear when you hold several', again: 'YES: every key starts the sound anew. NO: held keys flow into each other',
};
const GROUPS = [['wave1', 'level1', 'range1', 'sync', 'wave2', 'level2', 'range2', 'tune2'], ['cutoff', 'resonance', 'overload', 'slope', 'amount', 'track', 'touch', 'attack', 'decay', 'sustain', 'release'], ['loudAttack', 'loudDecay', 'loudSustain', 'loudRelease'], ['wobble', 'rate', 'source', 'target'], ['glide', 'order', 'again', 'drift']], SOUNDS = [...PRESETS, ...(MORE.glowSynth || [])];
const print = () => printed(PW - 0.004, PD - 0.004, (p) => {
  p.x.fillStyle = COAL; p.x.fillRect(0, 0, 4096, 4096); p.grain(9000, 'rgba(235,235,255,.022)');
  GX.forEach((x, g) => {
    p.field(x, 0.0330, 0.2400, 0.3130, 0.012, 'rgba(255,255,255,.035)'); p.frame(x, 0.0330, 0.2400, 0.3130, 0.012, HUE[g] + '66', 0.0012);
    p.text(NAME[g], x, 0.1735, 0.0142, HUE[g], { sp: 1.6 });
    p.x.fillStyle = '#0b0a0f'; p.x.beginPath(); p.x.arc(p.X(x), p.Z(KNOB.z), p.S(RING.r + 0.0085), 0, TAU); p.x.fill();
    p.line(x - 0.0585, 0.0055, x, 0.0205, HUE[g] + '55', 0.0011); p.line(x + 0.0585, 0.0055, x, 0.0205, HUE[g] + '55', 0.0011);
  });
  p.text('SOUND', -0.402, SCREEN.z, 0.0118);
});
const side = () => printed(0.186, 0.204, (p) => {
  p.x.fillStyle = COAL; p.x.fillRect(0, 0, 4096, 4096); p.grain(2500, 'rgba(235,235,255,.022)');
  for (const [t, x] of [['BEND', -0.044], ['WOBBLE', 0.036]]) { p.field(x, -0.020, 0.038, 0.118, 0.008, '#08070b'); p.text(t, x, 0.0510, 0.0112); }
  p.text('OCTAVE', 0.0005, 0.0770, 0.0112);
});
const right = () => printed(0.082, 0.204, (p) => { p.x.fillStyle = COAL; p.x.fillRect(0, 0, 4096, 4096); p.grain(1200, 'rgba(235,235,255,.022)'); p.ticks(0, 0, VOL.r + 0.0045, 10, 'rgba(241,228,200,.8)', { big: 5 }); p.text('VOLUME', 0, VOL.r + 0.0215, 0.0112); });

const panelAt = () => ({ y: HINGE.y + Math.sin(LEAN) * PD / 2, z: HINGE.z - Math.cos(LEAN) * PD / 2 });
function shell(materials) {
  const B = new Batch(), g = new T.Group(), top = { y: HINGE.y + Math.sin(LEAN) * PD, z: HINGE.z - Math.cos(LEAN) * PD }, WAL = '#c07a45', P = panelAt();
  for (const s of [-1, 1]) { // sides like a wave: one long curve from the keys up over the panel
    const sh = new T.Shape(), f = 0.292; sh.moveTo(f - 0.02, 0.010); sh.quadraticCurveTo(f + 0.006, 0.020, f + 0.004, 0.052); sh.bezierCurveTo(f - 0.006, 0.104, 0.150, 0.078, 0.080, 0.118);
    sh.bezierCurveTo(0.010, 0.160, -0.090, 0.262, top.z + 0.010, top.y + 0.030); sh.bezierCurveTo(top.z - 0.030, top.y + 0.052, top.z - 0.068, top.y + 0.030, top.z - 0.060, top.y - 0.030); sh.bezierCurveTo(top.z - 0.050, 0.160, top.z - 0.012, 0.090, top.z - 0.022, 0.010); sh.closePath();
    const e = new T.ExtrudeGeometry(sh, { depth: 0.026, bevelEnabled: true, bevelSize: 0.007, bevelThickness: 0.007, bevelSegments: 3, curveSegments: 14 }); e.translate(0, 0, -0.013); e.rotateY(-Math.PI / 2);
    B.add('lacquer', e, { p: [s * (W / 2 + 0.021), 0, 0], c: WAL, uv: [1, 1, s * 0.4, 0.55] });
  }
  B.add('satin', rbox(W, 0.030, 0.026, 0.009, 2), { p: [0, 0.046, 0.276], c: '#24222c' });
  B.add('satin', rbox(W, 0.030, 0.480, 0.006), { p: [0, 0.027, 0.040], c: '#100f15' });
  B.add('satin', rbox(W, 0.024, 0.036, 0.004), { p: [0, 0.062, 0.0640], c: '#1d1b24' });
  B.add('satin', rbox(0.190, 0.058, 0.212, 0.005), { p: [-0.405, 0.0440, 0.174], c: '#1d1b24' }); B.add('satin', rbox(0.086, 0.058, 0.212, 0.005), { p: [0.457, 0.0440, 0.174], c: '#1d1b24' });
  B.within([0, P.y, P.z], [LEAN, 0, 0], 1, () => {
    B.add('satin', rbox(W, 0.022, PD + 0.012, 0.007, 2), { p: [0, -0.0115, 0], c: '#24222c' });
    B.add('gloss', rbox(SCREEN.w + 0.012, 0.006, SCREEN.d + 0.010, 0.0025), { p: [SCREEN.x, 0.0020, SCREEN.z], c: '#050407' });
  });
  B.add('satin', rbox(W, top.y - 0.03, 0.02, 0.005), { p: [0, top.y / 2 + 0.006, top.z + 0.006], c: '#14131a' });
  for (let i = 0; i < 5; i++) B.add('metal', cyl(0.009, 0.009, 0.02, 14), { p: [0.1 + i * 0.07, 0.12, top.z - 0.006], r: [Math.PI / 2, 0, 0], c: '#aeb2ba' });
  for (const x of [-1, 1]) for (const z of [-0.2, 0.23]) B.add('matte', cyl(0.015, 0.013, 0.014, 14), { p: [x * 0.45, 0.007, z], c: '#0c0b0f' });
  B.build(materials, g); return g;
}
const wheelGeo = () => { // clear plastic wheel with soft grips
  const B = new Batch(), r = 0.050, w = 0.0135; B.add('a', lathe([[0, -w], [r - 0.004, -w], [r, -w + 0.004], [r, w - 0.004], [r - 0.004, w], [0, w]], 44), { r: [0, 0, Math.PI / 2], c: '#8f8f8f' });
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; B.add('a', rbox(w * 1.6, 0.0040, 0.0060, 0.0018), { p: [0, Math.cos(a) * r, Math.sin(a) * r], r: [a, 0, 0], c: i ? '#c8c8c8' : '#ffffff' }); }
  const g = new T.Group(); B.build({ a: new T.MeshStandardMaterial() }, g); return g.children[0].geometry;
};

export function build({ materials }) {
  const group = once('glowsynth', () => shell(materials)).clone(), panel = new T.Group(), flat = new T.Group(), P = panelAt(); group.name = info.name;
  panel.position.set(0, P.y, P.z); panel.rotation.x = LEAN; group.add(panel, flat);
  panel.add(face(once('glowPrint', print), PW - 0.004, PD - 0.004, 0.8));
  for (const [key, make, w, x] of [['glowSide', side, 0.186, -0.405], ['glowRight', right, 0.082, 0.4565]]) { const m = face(once(key, make), w, 0.204, 0.8); m.position.set(x, 0.0736, 0.174); flat.add(m); }

  const values = new Values(KNOBS), kit = new Kit('glow', { panel, group, values }), pickOf = [0, 0, 0, 0], piano = new Piano(flat, { ...KEYS, white: '#e9e6e0', black: '#1a181f', glow: '#ffb45c' }), extras = new Extras({ kit, values, groups: GROUPS }); let port = null;
  const stand = { x: -0.58, z: 0.64, heading: 2.86 }, rail = { y: 0.074, z: 0.284 }, kb = extras.kb = new Keyboard({ piano, values, presets: SOUNDS, limit: 12, stand, rail, on: (p, v) => extras.on(p, v), off: (p) => extras.off(p) }), does = extras.controls();
  const chosen = (g) => FAMILY[g][pickOf[g]][0];

  // ---- controls ----
  const DARK = { skirt: '#23212b', ridge: '#0e0d12', cap: '#d9d6de' };
  kit.kind('big', { look: 'knob', geo: () => knobGeo(KNOB.r, 0.030, 24, { ...DARK, mark: '#1a1820' }), y: 0.0003 }).kind('vol', { on: flat, look: 'knob', geo: () => knobGeo(VOL.r, 0.022, 14, DARK), y: 0.0738 })
    .kind('pick', { geo: cap(0.1125, 0.0110, 0.0265, 0.0050), y: 0.0040, sink: 0.0025, roughness: 0.75, words: { rect: [0, 0, 0.1085, 0.0224], w: 320, h: 66, size: 40, cols: 4, weight: 800 } })
    .kind('small', { roughness: 0.8, geo: cap(0.0440, 0.0120, 0.0300, 0.006), y: 0.0050, words: { rect: [0, 0, 0.0360, 0.0240], w: 96, h: 64, size: 60, cols: 4 } }).kind('word', { roughness: 0.8, geo: cap(0.0840, 0.0120, 0.0300, 0.006), y: 0.0050, words: { rect: [0, 0, 0.0780, 0.0230], w: 288, h: 84, size: 50, cols: 2, weight: 800 } })
    .kind('oct', { on: flat, geo: cap(0.0440, 0.0120, 0.0300, 0.006), y: 0.0780, words: { rect: [0, 0, 0.0360, 0.0240], w: 96, h: 64, size: 60, cols: 2 } }).kind('wheel', { on: flat, look: 'wheel', geo: wheelGeo, y: 0.0520, glow: true, roughness: 0.25 });
  FAMILY.forEach((f, g) => f.forEach(([param, t], i) => kit.add('pick', { id: param, of: param, label: t, tip: TIP[param] ?? TIPS[param], text: t, x: GX[g] + COLS[i >> 2], z: ROWS[i % 4], w: 0.1145, d: 0.0290, h: 0.012, act: () => { pickOf[g] = i; dress(g); kit.tell(kit.by['big' + g]); }, tint: () => (pickOf[g] === i ? HUE[g] : '#2b2935'), inkNow: () => (pickOf[g] === i ? '#1a1206' : '#e9e2d4'), lit: () => (pickOf[g] === i ? 0.3 : 0) })));
  GX.forEach((x, g) => kit.add('big', { id: 'big' + g, g, param: FAMILY[g][0][0], label: NAME[g], x, z: KNOB.z, w: 0.106, d: 0.106, h: 0.030, color: '#ffffff', glide: 26 }));
  function dress(g) { const [id, t] = FAMILY[g][pickOf[g]], c = kit.by['big' + g], tip = kit.by[id].tip; Object.assign(c, { param: id, label: t, name: t, plain: PLAIN[id], tip: tip + '. The lit button above chooses what this knob does', raw: undefined }); }
  kit.add('small', { ...does.before, x: -0.3160, z: SCREEN.z, w: 0.046, d: 0.034, h: 0.014, color: '#d9d2c2' }); kit.add('small', { ...does.next, x: 0.1780, z: SCREEN.z, w: 0.046, d: 0.034, h: 0.014, color: '#d9d2c2' });
  [['hold', '#8b8794'], ['surprise', '#d97c92'], ['back', '#69bdb2']].forEach(([id, color], i) => kit.add('word', { ...does[id], x: 0.2580 + i * 0.0895, z: SCREEN.z, w: 0.0860, d: 0.0330, h: 0.014, color, ...(id === 'hold' ? { tint: () => (extras.hold ? '#ffae3d' : color) } : {}) }));
  ['-', '+'].forEach((t, i) => kit.add('oct', { id: i ? 'up' : 'down', label: 'OCTAVE ' + t, tip: 'The whole keyboard one octave ' + (i ? 'higher (X)' : 'lower (Z)'), text: t, x: -0.4665 + i * 0.124, z: 0.2505, w: 0.048, d: 0.032, low: 0.06, h: 0.086, color: '#ffae3d', act: () => { values.set('octave', values.v.octave + (i ? 1 : -1)); kit.say('OCTAVE', values.text('octave'), values.unit('octave')); }, lit: () => (i ? values.v.octave > 0 : values.v.octave < 0) ? 0.7 * Math.abs(values.v.octave) : 0.02 }));
  kit.add('vol', { id: 'volume', param: 'volume', x: VOL.x, z: 0.174, w: 0.046, d: 0.046, low: 0.07, h: 0.096, color: '#ffffff' });
  kit.add('wheel', { id: 'bend', label: 'BEND', tip: 'Leans the pitch up or down and springs back', spring: true, bend: (b) => port?.param('tune', clamp(values.v.tune + b * 2, -2, 2)), x: -0.449, z: 0.154, w: 0.036, d: 0.110, low: 0.06, h: 0.104, color: '#ffae3d', lit: () => 0.45 + 1.2 * Math.abs(kit.by.bend.bent || 0) });
  kit.add('wheel', { id: 'wheel', param: 'wobble', tip: 'How strong the wobble is: the same as WOBBLE on the right', x: -0.369, z: 0.154, w: 0.036, d: 0.110, low: 0.06, h: 0.104, color: '#a98bff', lit: () => 0.45 + 1.2 * values.v.wobble });
  kit.done(); kit.more(piano.controls);
  const lights = new Many(panel, once('glowDot', () => new T.SphereGeometry(0.0036, 8, 6)), 4 * RING.n, { material: new T.MeshBasicMaterial() }), ringWas = [], colors = HUE.map((h) => new T.Color(h));
  for (let g = 0; g < 4; g++) for (let i = 0; i < RING.n; i++) { const a = (i / (RING.n - 1) * 270 - 225) * Math.PI / 180; lights.put(g * RING.n + i, GX[g] + Math.cos(a) * RING.r, 0.0016, KNOB.z + Math.sin(a) * RING.r); }
  const screen = new Screen(panel, SCREEN.w, SCREEN.d, { px: 2000, color: '#8ff0e2', back: '#07110f', bright: 1.5 }); screen.mesh.position.set(SCREEN.x, 0.0053, SCREEN.z);
  function ring(g) { // the small lights around a big knob
    const c = kit.by['big' + g], id = c.param, k = values.k.get(id), u = values.unit(id), shown = c.shown ?? u, was = id + u + '/' + shown; if (ringWas[g] === was) return; ringWas[g] = was;
    const n = RING.n - 1, col = colors[g], zero = k.min < 0 ? -k.min / (k.max - k.min) : 0, s = k.steps ? k.steps.length - 1 : 0;
    for (let i = 0; i <= n; i++) {
      const t = i / n; let l;
      if (s) l = Math.round(u * n) === i ? 1 : Math.round(Math.round(t * s) / s * n) === i ? 0.16 : 0.02;
      else { const lo = Math.min(zero, shown), hi = Math.max(zero, shown); l = Math.max(t >= lo - 1e-3 && t <= hi + 1e-3 ? 0.42 : 0.02, clamp(1.15 - Math.abs(t - shown) * n, 0, 1)); }
      lights.rgb(g * RING.n + i, 0.03 + col.r * l * 4.6, 0.03 + col.g * l * 4.6, 0.03 + col.b * l * 4.6);
    }
  }
  const melt = (w) => { // the wave between triangle, saw, square and thin
    const wide = 0.5 - clamp((w - 0.66) / 0.34, 0, 1) * 0.42, one = (t) => { const tri = 1 - Math.abs(t * 2 - 1) * 2, saw = t * 2 - 1, sq = t < wide ? 1 : -1, a = clamp(w / 0.33, 0, 1), b = clamp((w - 0.33) / 0.33, 0, 1); return (tri * (1 - a) + saw * a) * (1 - b) + sq * b; };
    return Array.from({ length: 81 }, (_, i) => [0.74 + i / 80 * 0.21, 0.5 + 0.30 * one(i / 40 % 1)]);
  };
  const picture = (t) => { // the shape of what is being turned
    const v = values.v, id = FAMILY.flat().find(([, w]) => w === t.label)?.[0];
    if (id === 'wave1' || id === 'wave2') return melt(v[id]); if (id === 'source' && v.source < 4) return waveCurve(['triangle', 'square', 'falling', 'saw'][v.source], 0.74); if (['cutoff', 'resonance', 'slope'].includes(id)) return filterCurve(v.cutoff, v.resonance, (v.slope + 1) / 4, 0.72);
    if (['attack', 'decay', 'sustain', 'release'].includes(id)) return envelopeCurve(v.attack, v.decay, v.sustain, v.release, 0.72); return id?.startsWith('loud') ? envelopeCurve(v.loudAttack, v.loudDecay, v.loudSustain, v.loudRelease, 0.72) : null;
  };

  const gear = assemble(kit, {
    info, sound: 'glowSynth', group, kb, piano, stand, rail, camera: { eye: [0.40, 1.34, 1.04], look: [-0.022, 0.120, 0.006], fov: 31.5 },
    hint: 'Lit buttons choose what the big knobs do. Play: A to \' are the white keys, W to P the black ones. Z and X: octave. 1-9: sounds. Space: hold. Esc: walk away',
    plug(p) { port = values.port = kb.port = extras.port = p; }, data: () => ({ params: values.all(), pattern: extras.data() }),
    load(d) { gear.stop(); values.load(d?.params ?? SOUNDS[0].params); extras.load(d?.pattern); pickOf.fill(0); pickOf[2] = 5; for (let g = 0; g < 4; g++) dress(g); piano.show(48); kit.left = 0; },
    stop() { gear.letGo(); port?.unqueue(); }, letGo() { extras.letGo(); },
    key(code, down) {
      const n = /^Digit([0-9])$/.exec(code); if (n) { if (down) extras.choose((+n[1] + 9) % 10); return true; }
      const id = { KeyZ: 'down', KeyX: 'up', Space: 'hold' }[code]; if (!id) return false; down ? gear.press(id) : gear.release(id); return true;
    },
    update(dt) {
      for (let g = 0; g < 4; g++) ring(g);
      const t = kit.telling, i = kb.current(); if (!t) { screen.show([[i >= 0 ? kb.presets[i].name.toUpperCase() : 'MY OWN SOUND', 0.04, 0.52, 0.60, 'left'], [i >= 0 ? `${i + 1} OF ${kb.presets.length}` : '', 0.96, 0.54, 0.36, 'right', '#5fa89d']]); return; }
      const c = picture(t); if (c) screen.show([[t.label, 0.03, 0.52, 0.42, 'left'], [t.text, 0.68, 0.52, 0.48, 'right', '#eafffb']], null, c); else screen.show([[t.label, 0.03, 0.40, 0.46, 'left'], [t.text, 0.97, 0.40, 0.54, 'right', '#eafffb']], t.unit);
    },
  });
  gear.load(null); gear.update(0.5); return gear;
}
