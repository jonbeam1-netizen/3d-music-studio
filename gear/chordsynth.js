// Gear 6: the warm chord synth. Our own design: one long ivory shell without corners, its panel
// painted like a sunset, everything on sliders, and four pillow buttons for the chorus that
// breathe as slowly as the chorus does. One key can play a whole chord, and an arpeggio joins the beat.
import * as T from '../lib/three.module.min.js';
import { Batch, rbox, cyl } from '../core/geo.js';
import { TAU, clamp } from '../core/util.js';
import { KNOBS, PRESETS, arpNote } from '../sound/gear/chordSynth.js';
import { MORE } from './sounds.js';
import { Piano, Screen, Values, envelopeCurve, face, once, printed } from './parts.js';
import { Kit, assemble, cap, faderCap, wheelShape } from './kit.js';
import { Keyboard, waveIcon } from './keyboard.js';
import { swung } from './steps.js';

export const info = { id: 'chordsynth', name: 'warm chord synth', short: 'Warm chord synth' };
const SOUNDS = [...PRESETS, ...(MORE.chordSynth || [])];
export const second = { params: SOUNDS[2]?.params };

const W = 1.14, LEAN = 0.52, PW = 1.095, PD = 0.372, HINGE = { y: 0.080, z: 0.060 }, IVORY = '#e2d3b4', NIGHT = '#1d1636';
const KEYS = { y: 0.070, z: 0.084, unit: 0.0424, length: 0.176, x: -0.392, from: 36, count: 37 };
const HUE = ['#ffd27a', '#ff9d62', '#ff7590', '#c493ff', '#f3e8d2'], GAP = 0.0555;
// the sliders: heading, first x, [parameter, words under it, plain name]
const GROUPS = [
  ['WAVES', -0.5077, [['width', 'WIDTH'], ['sub', 'DEEP'], ['noise', 'HISS']]],
  ['FILTER', -0.3232, [['cutoff', 'CUTOFF'], ['resonance', 'PEAK', 'Resonance: makes the filter whistle around its cutoff'], ['amount', 'SWEEP', 'How far each note opens the filter by itself. Middle is not at all'], ['filterWobble', 'WOBBLE'], ['track', 'BY KEY']]],
  ['ENVELOPE', -0.0277, [['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE']]],
  ['WOBBLE', 0.2123, [['rate', 'SPEED'], ['delay', 'WAIT'], ['pitchWobble', 'PITCH']]],
  ['ALL', 0.3968, [['tune', 'TUNE'], ['touch', 'TOUCH'], ['volume', 'VOLUME']]],
];
const Z = { head: -0.1680, slide: -0.1040, travel: 0.072, name: -0.0495, top: -0.0160, a: 0.0180, mid: 0.0600, b: 0.0940, foot: 0.1390 };
const COL = [-0.4940, -0.4140, -0.3260, 0.0480, 0.1280, 0.2080], PILLOW = [-0.2350, -0.1700, -0.1050, -0.0400], SCREEN = { x: 0.3985, z: 0.0160, w: 0.2700, d: 0.0560 };
const SPEEDS = [4, 2, 1], CHORDS = [[0], [0, 4, 7], [0, 3, 7], [0, 4, 7, 11], [0, 3, 7, 10], [0, 5, 7]];
const PLAIN = { range: ['LOW', 'MIDDLE', 'HIGH'], widthBy: ['WOBBLE', 'HAND', 'ENVELOPE'], lowCut: ['MORE BASS', 'ALL', 'LESS BASS', 'NO BASS'], shape: ['ENVELOPE', 'KEY ONLY'], way: ['UP', 'DOWN', 'UP DOWN', 'ANY'], octaves: ['1 OCTAVE', '2 OCTAVES', '3 OCTAVES'], speed: ['SLOW', 'NORMAL', 'FAST'], chord: ['1 NOTE', 'HAPPY', 'SAD', 'DREAMY', 'JAZZY', 'OPEN'] };
const HEADS = [[COL[2], Z.top, 'LOW CUT'], [COL[0], Z.mid, 'OCTAVE'], [COL[1], Z.mid, 'WIDTH BY'], [COL[2], Z.mid, 'LOUDNESS BY'], [COL[4], Z.top, 'DIRECTION'], [COL[5], Z.top, 'SPEED'], [COL[4], Z.mid, 'REACH'], [COL[5], Z.mid, 'SWING'], [0.4870, Z.mid, 'ONE KEY PLAYS']];

const print = () => printed(PW - 0.006, PD - 0.006, (p) => {
  const x = p.x, w = p.S(PW), h = p.S(PD), sky = x.createLinearGradient(0, 0, w, 0); [['#2a1f58', 0], ['#5a2a68', 0.30], ['#97375f', 0.58], ['#bb5140', 0.82], ['#c66a33', 1]].forEach(([c, at]) => sky.addColorStop(at, c)); x.fillStyle = sky; x.fillRect(0, 0, w, h);
  x.save(); x.globalAlpha = 0.16; x.fillStyle = '#ffd98a'; const cx = p.X(0.36), cz = p.Z(0.150), r = p.S(0.300); for (let i = 0; i < 9; i++) { x.save(); x.beginPath(); x.rect(0, cz - r + i * r * 0.115, w, r * (0.095 - i * 0.007)); x.clip(); x.beginPath(); x.arc(cx, cz, r, 0, TAU); x.fill(); x.restore(); } x.restore(); // a low sun in stripes
  p.grain(7000, 'rgba(255,240,230,.022)');
  GROUPS.forEach(([t, x0, list], g) => {
    const n = list.length, mid = x0 + (n - 1) * GAP / 2, wide = n * GAP - 0.002; p.field(mid, (Z.head + Z.name) / 2 + 0.002, wide, Z.name - Z.head + 0.032, 0.008, 'rgba(18,10,40,.32)'); p.field(mid, Z.head - 0.0010, wide, 0.0200, 0.0055, HUE[g]); p.text(t, mid, Z.head - 0.0010, 0.0118, NIGHT);
    list.forEach(([id, t2], i) => { const a = x0 + i * GAP; p.field(a, Z.slide, 0.0066, Z.travel + 0.014, 0.003, '#120b26'); for (let k = 0; k <= 10; k += 2) for (const s of [-1, 1]) p.line(a + s * 0.0160, Z.slide + Z.travel * (0.5 - k / 10), a + s * (k % 10 ? 0.0200 : 0.0225), Z.slide + Z.travel * (0.5 - k / 10), 'rgba(255,240,215,.6)', 0.0009); if (id === 'amount' || id === 'tune') p.text('0', a - 0.0238, Z.slide, 0.0072, '#fff0d8', { sp: 0 }); p.text(t2, a, Z.name, 0.0090, '#fff3df', { sp: 0 }); });
  });
  p.field((COL[0] + COL[2]) / 2, 0.0385, 0.2540, 0.1430, 0.008, 'rgba(18,10,40,.32)'); p.field(-0.1375, 0.0385, 0.2680, 0.1430, 0.008, 'rgba(18,10,40,.32)'); p.field(COL[4], 0.0385, 0.2440, 0.1430, 0.008, 'rgba(18,10,40,.32)');
  waveIcon(p, 'saw', COL[0], Z.top, 0.030, 0.0135, '#fff3df', 0.0016); waveIcon(p, 'square', COL[1], Z.top, 0.030, 0.0135, '#fff3df', 0.0016);
  for (const [a, b, t] of HEADS) p.text(t, a, b, 0.0094, '#fff3df', { sp: 0.2 });
  p.text('CHORUS', -0.1375, -0.0140, 0.0125, '#fff3df', { sp: 3 }); p.text('makes one sound wide', -0.1375, 0.0935, 0.0094, '#ffd9b0', { w: 400, sp: 0.2 }); p.text('ARPEGGIO', COL[3], Z.top, 0.0094, '#fff3df', { sp: 0.2 }); p.text('KEEP PLAYING', COL[3], Z.mid, 0.0082, '#fff3df', { sp: 0 });
  p.text('SOUND', 0.2935, 0.0940, 0.0105, '#fff3df');
});
const deck = () => printed(0.150, 0.208, (p) => { p.x.fillStyle = '#2a1f58'; p.x.fillRect(0, 0, 4096, 4096); p.grain(1500, 'rgba(255,240,230,.022)'); for (const [t, x] of [['BEND', -0.036], ['WOBBLE', 0.036]]) { p.field(x, -0.0330, 0.0300, 0.1080, 0.006, '#120b26'); p.text(t, x, 0.0320, 0.0100, '#fff3df', { sp: 0.3 }); } p.text('KEYS', 0, 0.0720, 0.0100, '#fff3df', { sp: 0.3 }); });

const panelAt = () => ({ y: HINGE.y + Math.sin(LEAN) * PD / 2, z: HINGE.z - Math.cos(LEAN) * PD / 2 });
function shell(materials) {
  const B = new Batch(), g = new T.Group(), P = panelAt(), top = { y: HINGE.y + Math.sin(LEAN) * PD, z: HINGE.z - Math.cos(LEAN) * PD };
  const side = (grow) => { // the outline seen from the side, soft all round
    const s = new T.Shape(), f = 0.288 + grow, b = top.z - 0.040 - grow, u = top.y + 0.004 + grow; s.moveTo(f - 0.030, 0.010); s.quadraticCurveTo(f, 0.012, f, 0.040); s.quadraticCurveTo(f, 0.070 + grow, f - 0.026, 0.071 + grow); s.lineTo(0.090, 0.078 + grow); s.quadraticCurveTo(0.066, 0.080 + grow, 0.048, 0.092 + grow); s.lineTo(top.z + 0.012, u - 0.003); s.quadraticCurveTo(top.z - 0.016, u + 0.010, b + 0.012, u - 0.016); s.quadraticCurveTo(b - 0.004, u - 0.034, b, u - 0.070); s.quadraticCurveTo(b + 0.004, 0.030, b + 0.040, 0.010); s.closePath(); return s;
  };
  for (const s of [-1, 1]) { const e = new T.ExtrudeGeometry(side(0.008), { depth: 0.020, bevelEnabled: true, bevelSize: 0.013, bevelThickness: 0.013, bevelSegments: 5, curveSegments: 12 }); e.translate(0, 0, -0.010); e.rotateY(-Math.PI / 2); B.add('gloss', e, { p: [s * (W / 2 - 0.002), 0, 0], c: IVORY }); }
  B.add('gloss', rbox(W - 0.03, 0.044, 0.030, 0.013, 4), { p: [0, 0.0420, 0.2760], c: IVORY }); // lip in front of the keys
  B.add('gloss', rbox(W - 0.03, 0.050, 0.058, 0.022, 5), { p: [0, top.y - 0.036, top.z - 0.022], c: IVORY }); B.add('satin', rbox(W - 0.03, top.y - 0.03, 0.02, 0.006), { p: [0, top.y / 2, top.z - 0.030], c: '#cbbb9a' });
  B.add('satin', rbox(W - 0.04, 0.018, 0.520, 0.005), { p: [0, 0.018, 0.010], c: '#4a3c2c' }); B.add('satin', rbox(W - 0.04, 0.034, 0.200, 0.003), { p: [0, 0.028, 0.170], c: NIGHT });
  B.add('satin', rbox(W - 0.03, 0.060, 0.022, 0.004), { p: [0, 0.046, 0.0700], c: '#2a1f58' }); B.add('satin', rbox(0.1500, 0.060, 0.208, 0.004), { p: [-0.4720, 0.0420, 0.1660], c: '#2a1f58' }); B.add('gloss', rbox(0.0220, 0.060, 0.190, 0.006, 2), { p: [0.5500, 0.0440, 0.1740], c: IVORY });
  B.within([0, P.y, P.z], [LEAN, 0, 0], 1, () => { B.add('satin', rbox(PW, 0.02, PD, 0.003), { p: [0, -0.0105, 0], c: NIGHT }); B.add('gloss', rbox(SCREEN.w + 0.012, 0.006, SCREEN.d + 0.012, 0.0025), { p: [SCREEN.x, 0.0015, SCREEN.z], c: '#0d0820' }); });
  for (let i = 0; i < 5; i++) B.add('metal', cyl(0.009, 0.009, 0.02, 14), { p: [-0.25 + i * 0.07, 0.12, top.z - 0.040], r: [Math.PI / 2, 0, 0], c: '#c79a55' });
  for (const x of [-1, 1]) for (const z of [-0.22, 0.22]) B.add('matte', cyl(0.020, 0.018, 0.014, 16), { p: [x * 0.48, 0.007, z], c: '#2a1f18' });
  B.build(materials, g); return g;
}
export function build({ materials, clock }) {
  const group = once('chordsynth', () => shell(materials)).clone(), panel = new T.Group(), flat = new T.Group(), Q = panelAt(); group.name = info.name;
  panel.position.set(0, Q.y, Q.z); panel.rotation.x = LEAN; group.add(panel, flat); panel.add(face(once('chordPrint', print), PW - 0.006, PD - 0.006, 0.62));
  const dk = face(once('chordDeck', deck), 0.150, 0.208, 0.7); dk.position.set(-0.4720, 0.0723, 0.1660); flat.add(dk);
  const values = new Values(KNOBS), kit = new Kit('chord', { panel, group, values }), piano = new Piano(flat, { ...KEYS, white: '#f0e7d6', black: '#241d3c' }); let port = null, time = 0;
  const arp = { on: false, hold: false, way: 0, octaves: 1, speed: 1, chord: 0, swing: 0 };
  const stand = { x: -0.53, z: 0.62, heading: 2.86 }, rail = { y: 0.070, z: 0.306 };
  const kb = new Keyboard({ piano, values, presets: SOUNDS, limit: 16, stand, rail, on: (p, v) => down(p, v), off: (p) => up(p) });

  // ---- which notes sound: keys -> chords -> held or played one by one ----
  const keysDown = new Map(), kept = new Map(), sounding = new Map(), open = new Set(), soon = []; let index = 0, dice = 0, lit = null;
  function down(p, v) { if (arp.hold && !keysDown.size) kept.clear(); keysDown.set(p, v); kept.set(p, v); renew(p); }
  function up(p) { keysDown.delete(p); if (!arp.hold) kept.delete(p); renew(); }
  const wanted = () => { const m = new Map(); for (const [p, v] of kept) for (const s of CHORDS[arp.chord]) if (!m.has(p + s)) m.set(p + s, v); return m; };
  function renew(hitKey = null) {
    const want = wanted(), again = hitKey === null ? [] : CHORDS[arp.chord].map((s) => hitKey + s);
    for (const p of [...sounding.keys()]) if (arp.on || !want.has(p) || again.includes(p)) { sounding.delete(p); port?.noteOff(p); }
    if (arp.on) { if (want.size && !gear.running) { index = 0; gear.running = true; clock.start(machine, SPEEDS[arp.speed]); } else if (!want.size && gear.running) halt(); return; }
    if (gear.running) halt(); for (const [p, v] of want) if (!sounding.has(p)) { sounding.set(p, v); port?.noteOn(p, v); }
  }
  function halt() { gear.running = false; clock.stop(machine); port?.unqueue(); for (const p of open) port?.noteOff(p); open.clear(); soon.length = 0; lit = null; }
  const machine = { forget() { port?.unqueue(); for (const p of open) port?.noteOff(p); open.clear(); soon.length = 0; lit = null; },  // the song jumped: nothing of the old place plays on
    play(step, at, len, count) {
    const every = SPEEDS[arp.speed]; if (count % every) return; const want = wanted(), list = [...want.keys()]; if (!list.length) return;
    let n = index++; if (arp.way === 3) { dice = (dice + 1 + Math.floor(Math.random() * Math.max(1, list.length * (arp.octaves + 1) - 1))) % (list.length * (arp.octaves + 1)); n = dice; }
    const p = arpNote(list, arp.way === 3 ? 0 : arp.way, arp.octaves + 1, n), t = at + swung(count / every, len * every, arp.swing); open.add(p); port?.noteOn(p, step % 4 ? 0.72 : 0.9, t); port?.noteOff(p, t + len * every * 0.62); soon.push([t, p, t + len * every * 0.7]);
  } };
  piano.lit = (p) => (lit === p ? 0.9 : kb.notes.has(p) ? 0.35 : kept.size && !arp.on && sounding.has(p) ? 0.28 : arp.hold && kept.has(p) ? 0.2 : 0);

  // ---- controls ----
  kit.kind('fader', { look: 'fader', geo: faderCap(0.0300, 0.0145, 0.0145, '#1d1636'), y: 0.0075, roughness: 0.35 })
    .kind('choice', { geo: cap(0.0740, 0.0110, 0.0270, 0.0055), y: 0.0056, roughness: 0.75, words: { rect: [0, 0, 0.0700, 0.0200], w: 224, h: 64, size: 44, cols: 4, weight: 800 } })
    .kind('pillow', { geo: cap(0.0600, 0.0220, 0.0600, 0.0105, 4), y: 0.0100, sink: 0.006, words: { rect: [0, 0, 0.0520, 0.0390], w: 128, h: 96, size: 50, cols: 4, weight: 800 } })
    .kind('small', { roughness: 0.75, geo: cap(0.0480, 0.0110, 0.0270, 0.0055), y: 0.0056, words: { rect: [0, 0, 0.0360, 0.0240], w: 96, h: 64, size: 54, cols: 4 } })
    .kind('key', { on: flat, geo: cap(0.0380, 0.0110, 0.0250, 0.0055), y: 0.0780, words: { rect: [0, 0, 0.0320, 0.0213], w: 96, h: 64, size: 58, cols: 2, weight: 800 } })
    .kind('wheel', { on: flat, look: 'wheel', geo: wheelShape(0.0460, 0.0105, '#f0b27a', '#c97b4a', '#fff2d6'), y: 0.0480 });
  GROUPS.forEach(([t, x0, list], g) => list.forEach(([id, short, tip], i) => kit.add('fader', { id, param: id, name: values.k.get(id).label, ...(tip ? { tip } : {}), x: x0 + i * GAP, z: Z.slide, w: 0.0480, d: 0.0900, h: 0.016, travel: Z.travel, color: HUE[g] })));
  const C = { w: 0.0760, d: 0.0300 }, wave = (id, i) => kit.choice('choice', { id, param: id, plain: ['OFF', 'ON'], x: COL[i], z: Z.a, ...C, tint: () => (values.v[id] ? '#ffd27a' : '#8a7f9c'), lit: () => (values.v[id] ? 0.7 : 0) });
  wave('saw', 0); wave('pulse', 1);
  for (const [id, x, z] of [['lowCut', COL[2], Z.a], ['range', COL[0], Z.b], ['widthBy', COL[1], Z.b], ['shape', COL[2], Z.b]]) kit.choice('choice', { id, param: id, plain: PLAIN[id], x, z, ...C, color: '#e0d2b6' });
  ['OFF', 'I', 'II', 'I+II'].forEach((t, i) => kit.add('pillow', { id: 'chorus' + i, label: 'CHORUS ' + t, param: 'chorus', value: i, tip: i ? ['', 'One slow, gentle chorus', 'A quicker, wider chorus', 'Both at once: it shivers like an organ'][i] : 'The plain sound, without chorus', text: t, x: PILLOW[i], z: 0.0420, w: 0.0620, d: 0.0620, h: 0.022, tint: () => (values.v.chorus === i ? '#ffb15e' : '#cdb9a6'), lit: () => (values.v.chorus === i ? (i ? 0.85 + 0.45 * Math.sin(time * TAU * [0, 0.51, 0.86, 3][i]) : 0.4) : 0) }));
  const arpSay = (t, v) => { kit.say(t, v); port?.changed(); };
  kit.choice('choice', { id: 'arp', label: 'ARPEGGIO', tip: 'Plays the held keys one after the other, in time with the studio (space bar)', plain: ['OFF', 'ON'], now: () => +arp.on, x: COL[3], z: Z.a, ...C, act: () => { arp.on = !arp.on; renew(); arpSay('ARPEGGIO', arp.on ? 'ON' : 'OFF'); }, tint: () => (arp.on ? '#ffb15e' : '#8a7f9c'), lit: () => (arp.on ? 0.8 : 0) });
  kit.choice('choice', { id: 'hold', label: 'KEEP PLAYING', tip: 'The notes stay when you let go of the keys, until you play new ones', plain: ['OFF', 'ON'], now: () => +arp.hold, x: COL[3], z: Z.b, ...C, act: () => { arp.hold = !arp.hold; if (!arp.hold) { for (const p of [...kept.keys()]) if (!keysDown.has(p)) kept.delete(p); renew(); } arpSay('KEEP PLAYING', arp.hold ? 'ON' : 'OFF'); }, tint: () => (arp.hold ? '#ffb15e' : '#8a7f9c'), lit: () => (arp.hold ? 0.8 : 0) });
  const own = (id, label, tip, x, z, after) => kit.choice('choice', { id, label, tip, plain: PLAIN[id], now: () => arp[id], x, z, ...C, color: '#e0d2b6', act: () => { arp[id] = (arp[id] + 1) % PLAIN[id].length; after?.(); arpSay(label, PLAIN[id][arp[id]]); } });
  own('way', 'ARPEGGIO DIRECTION', 'Which way the arpeggio walks through the notes', COL[4], Z.a); own('speed', 'ARPEGGIO SPEED', 'How quickly the arpeggio runs, always in time', COL[5], Z.a); own('octaves', 'ARPEGGIO REACH', 'Over how many octaves the arpeggio climbs', COL[4], Z.b);
  kit.choice('choice', { id: 'swing', label: 'SWING', tip: 'Every second note comes a little late, so it dances', plain: ['STRAIGHT', 'A LITTLE', 'A LOT'], now: () => Math.round(arp.swing * 2), x: COL[5], z: Z.b, ...C, color: '#e0d2b6', act: () => { arp.swing = (Math.round(arp.swing * 2) + 1) % 3 / 2; arpSay('SWING', ['STRAIGHT', 'A LITTLE', 'A LOT'][Math.round(arp.swing * 2)]); } });
  own('chord', 'ONE KEY PLAYS', 'One key plays a whole chord: happy, sad, dreamy, jazzy or open', 0.4870, Z.b, () => renew());
  kit.add('small', { id: 'before', label: 'SOUND BEFORE', tip: 'The sound before this one', text: '\u25C0', x: 0.3490, z: Z.b, w: 0.0500, d: 0.0300, act: () => kb.step(-1), color: '#f3e8d2' }); kit.add('small', { id: 'next', label: 'NEXT SOUND', tip: 'The next sound. The number keys pick one directly', text: '\u25B6', x: 0.4030, z: Z.b, w: 0.0500, d: 0.0300, act: () => kb.step(1), color: '#e0d2b6' });
  for (const [i, t] of ['-', '+'].entries()) kit.add('key', { id: i ? 'up' : 'down', label: i ? 'KEYS HIGHER' : 'KEYS LOWER', tip: 'Moves the letters to higher or lower keys (Z and X)', text: t, x: -0.5200 + i * 0.0960, z: 0.2380, w: 0.0400, d: 0.0290, base: 0, low: 0.07, h: 0.086, color: '#ffb15e', act: () => { piano.show(clamp(piano.base + (i ? 12 : -12), 36, 60)); kit.say('KEYS', piano.base === 48 ? 'MIDDLE' : piano.base < 48 ? 'LOW' : 'HIGH'); } });
  kit.add('wheel', { id: 'bend', label: 'BEND', tip: 'Leans the pitch up or down and springs back', spring: true, bend: (b) => port?.param('tune', clamp(values.v.tune + b, -1, 1)), x: -0.5080, z: 0.1330, w: 0.030, d: 0.092, low: 0.06, h: 0.096 });
  kit.add('wheel', { id: 'wheel', param: 'pitchWobble', label: 'WOBBLE', tip: 'Wobbles the pitch: the same as the PITCH slider', x: -0.4360, z: 0.1330, w: 0.030, d: 0.092, low: 0.06, h: 0.096 });
  kit.done(); kit.more(piano.controls);
  const screen = new Screen(panel, SCREEN.w, SCREEN.d, { px: 2000, color: '#ffc27a', back: '#150c2c', bright: 1.5 }); screen.mesh.position.set(SCREEN.x, 0.0049, SCREEN.z);
  const ENV = ['attack', 'decay', 'sustain', 'release'].map((id) => values.k.get(id).label);

  const gear = assemble(kit, {
    info, sound: 'chordSynth', group, kb, piano, stand, rail, camera: { eye: [0.33, 1.36, 1.04], look: [-0.030, 0.108, 0.006], fov: 31 },
    hint: 'Play: A to \' are the white keys, W to P the black ones. Z and X: octave. 1-9: sounds. Space: arpeggio. Esc: walk away',
    plug(p) { port = values.port = kb.port = p; },
    data: () => ({ params: values.all(), pattern: { ...arp } }),
    load(d) { gear.stop(); values.load(d?.params ?? SOUNDS[0].params); const p = d?.pattern || {}, n = (v, max, or) => (Number.isInteger(v) && v >= 0 && v <= max ? v : or); Object.assign(arp, { on: p.on === true, hold: p.hold === true, way: n(p.way, 3, 0), octaves: n(p.octaves, 2, 1), speed: n(p.speed, 2, 1), chord: n(p.chord, 5, 0), swing: [0, 0.5, 1].includes(p.swing) ? p.swing : 0 }); piano.show(48); kit.left = 0; },
    stop() { kb.letGo(); keysDown.clear(); kept.clear(); kit.letGo(); renew(); if (port) port.unqueue(); },
    letGo() { if (!arp.on) { kept.clear(); renew(); } }, // a kept arpeggio plays on like any running pattern; a kept chord does not
    key(code, isDown) {
      const n = /^Digit([1-9])$/.exec(code), id = code === 'KeyZ' ? 'down' : code === 'KeyX' ? 'up' : code === 'Space' ? 'arp' : null;
      if (n) { if (isDown) { kb.choose(n[1] - 1); kit.left = 0; } return true; } if (!id) return false; isDown ? gear.press(id) : gear.release(id); return true;
    },
    update(dt) {
      time += dt; if (soon.length) { const now = clock.time(); while (soon.length && soon[0][2] <= now) soon.shift(); lit = soon.length && soon[0][0] <= now ? soon[0][1] : null; } else lit = null;
      const t = kit.telling, v = values.v;
      if (t && ENV.includes(t.label)) screen.show([[t.label, 0.25, 0.28, 0.27], [t.text, 0.25, 0.68, 0.36, 'center', '#fff1d8']], null, envelopeCurve(v.attack, v.decay, v.sustain, v.release));
      else if (t) screen.show([[t.label, 0.5, 0.26, 0.28], [t.text, 0.5, t.unit === null ? 0.68 : 0.58, 0.38, 'center', '#fff1d8']], t.unit);
      else { const i = kb.current(); screen.show([[i >= 0 ? kb.presets[i].name.toUpperCase() : 'MY OWN SOUND', 0.5, 0.36, 0.36], [i >= 0 ? `SOUND ${i + 1} OF ${kb.presets.length}` : 'PRESS AN ARROW TO GO BACK', 0.5, 0.76, 0.19, 'center', '#c99a86']]); }
    },
  });
  gear.load(null); gear.update(0.5); return gear;
}
