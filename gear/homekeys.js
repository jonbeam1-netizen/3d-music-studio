// Gear 9: the home keyboard with its own band. Our own design: an avocado green front-room
// instrument with cloth speakers at both ends, a dark wood panel in four plain groups and a music
// stand whose page shows what the band is playing. Hold one key on the left and the band follows.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, rbox } from '../core/geo.js';
import { clamp } from '../core/util.js';
import { KNOBS, PRESETS, RHYTHMS, TONES } from '../sound/gear/homeKeys.js';
import { CHORD_KEYS, bandNotes, barSteps, readChord } from '../sound/gear/homeBand2.js';
import { PART } from '../sound/dsp/grid.js';
import { Many, NOTE, Piano, Screen, Values, face, knobGeo, noteName, once, printed } from './parts.js';
import { Kit, assemble, cap } from './kit.js';
import { Keyboard } from './keyboard.js';
import { BPM } from './steps.js';

export const info = { id: 'homekeys', name: 'home keyboard with a band', short: 'Home keyboard with a band' };
export const second = { params: PRESETS[2].params };

const W = 1.140, GREEN = '#58682c', CREAM = '#e6d8b4', BROWN = '#3b2a1b', RUST = '#b4532a', TEAL = '#2f7f7a', GOLD = '#d9a441', PLUM = '#7d4468';
const PW = 1.036, PD = 0.232, LEAN = 0.26, HINGE = { y: 0.0680, z: 0.0800 }, KEYS = { y: 0.0620, z: 0.0920, unit: 0.0366, length: 0.1480, x: -0.5307, from: 36, count: 49 }, PANEL = '#33241a', PRINT = '#f1e2bd';
const tx = (i) => -0.4760 + (i % 5) * 0.0665, tz = (i) => -0.0760 + Math.floor(i / 5) * 0.0315, rx = (i) => -0.1140 + (i % 3) * 0.0690, rz = (i) => -0.0760 + Math.floor(i / 3) * 0.0315, ROW = 0.0745, FX = [-0.4720, -0.3870, -0.3020, -0.2170];
const SHORT = { 'PIPE ORGAN': 'PIPES', ACCORDION: 'ACCORD.', HARPSICHORD: 'HARPSI', 'ELEC. PIANO': 'E-PIANO', VIBRAPHONE: 'VIBES', 'ELEC. GUITAR': 'GUITAR', 'LATIN SWING': 'LATIN', 'BOSSA NOVA': 'BOSSA', 'SLOW ROCK': 'SLOW' };
const MIX = [['band', 'BAND', 'How loud bass, chords and arpeggio are'], ['drums', 'DRUMS', 'How loud the drums are'], ['tune', 'TUNE', 'Tunes the whole thing up or down'], ['volume', 'VOLUME', 'How loud this piece is']], mixX = (i) => 0.0985 + i * 0.0530;
const VAR = [['bassKind', 'BASS'], ['chordKind', 'CHORDS'], ['arpKind', 'ARPEGGIO']], varX = (i) => 0.1180 + i * 0.0600;
const KIND = { major: '', minor: ' MINOR', seventh: ' 7', minor7: ' MINOR 7', other: '' }, CHORDKEY = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM'], ROOTS = [36, 38, 40, 41, 43, 45, 47];
const Z = { head: -0.1035 }, BX = [0.3540, 0.4590], BZ = [-0.0500, 0.0110, 0.0720];

const print = () => printed(PW, PD, (p) => {
  p.x.fillStyle = PANEL; p.x.fillRect(0, 0, 4096, 4096); for (let i = 0; i < 60; i++) p.line(-0.52, -0.115 + i * 0.004 + Math.sin(i * 5) * 0.001, 0.52, -0.115 + i * 0.004 + Math.cos(i * 3) * 0.001, i % 3 ? 'rgba(255,200,140,.035)' : 'rgba(0,0,0,.12)', 0.0012);
  const head = (t, a, b, c) => { p.field((a + b) / 2, Z.head, b - a, 0.0180, 0.0035, c); p.text(t, (a + b) / 2, Z.head, 0.0118, '#fff6e2'); }, small = (t, a, b, h = 0.0094) => p.text(t, a, b, h, PRINT, { sp: 0 });
  head('SOUNDS', -0.5085, -0.1775, TEAL); head('RHYTHMS', -0.1480, 0.0580, RUST); head('LOUDNESS', 0.0730, 0.2840, PLUM); head('THE BAND', 0.3010, 0.5120, '#66762f');
  for (const x of [-0.1630, 0.0655, 0.2925]) p.line(x, -0.1080, x, 0.1080, 'rgba(241,226,189,.35)', 0.0014);
  ['EDGE I', 'EDGE II', 'VIBRATO', 'RING ON'].forEach((t, i) => small(t, FX[i], ROW - 0.0225));
  p.ticks(-0.1190, 0.0680, 0.0245, 12, PRINT, { big: 6, len: 0.0022, more: 0.0014 }); small('SPEED', -0.1190, 0.1040);
  MIX.forEach(([, t], i) => { p.ticks(mixX(i), -0.0600, 0.0180, 8, PRINT, { len: 0.0020, more: 0.0014, t: 0.0008 }); small(t, mixX(i), -0.0320); });
  p.field(varX(1), 0.0475, 0.1960, 0.1180, 0.006, 'rgba(241,226,189,.12)'); VAR.forEach(([, t], i) => { p.field(varX(i), 0.0500, 0.0070, 0.0560, 0.003, '#0f0905'); small(t, varX(i), 0.0940); for (let k = 0; k < 4; k++) { const z = 0.0500 + 0.0420 * (0.5 - k / 3); p.line(varX(i) - 0.0170, z, varX(i) - 0.0120, z, PRINT, 0.0009); small(String(k + 1), varX(i) - 0.0215, z, 0.0082); } }); small('4 WAYS TO PLAY', varX(1), 0.0030);
  [['LEFT KEYS', 'OWN BASS'], ['ARPEGGIO', 'KEEPS CHORD'], ['READY-MADE', 'START WITH ME']].forEach((q, j) => q.forEach((t, i) => small(t, BX[i], BZ[j] - 0.0245)));
});
const strip = () => printed(1.050, 0.0150, (p) => { // names of the chords over the left keys
  const w = p.S(1.05), zone = 11 * KEYS.unit; p.x.fillStyle = BROWN; p.x.fillRect(0, 0, w, 400); p.field(-0.525 + zone / 2 + 0.0080, 0, zone, 0.0128, 0.003, GOLD); 'CDEFGABCDEF'.split('').forEach((t, i) => p.text(t, KEYS.x + (i + 0.5) * KEYS.unit, 0, 0.0085, BROWN));
  p.text('\u25C0  CHORD KEYS: ONE FINGER IS ENOUGH', KEYS.x + zone + 0.0300, -0.0026, 0.0080, '#f3dca4', { align: 'left', sp: 0.2 }); p.text('TUNE KEYS  \u25B6', 0.4800, -0.0026, 0.0080, '#f3dca4', { align: 'right', sp: 0.2 });
});

const panelAt = () => ({ y: HINGE.y + Math.sin(LEAN) * PD / 2, z: HINGE.z - Math.cos(LEAN) * PD / 2 }), BACK = { y: HINGE.y + Math.sin(LEAN) * PD, z: HINGE.z - Math.cos(LEAN) * PD }, STAND = 1.08;
function shell(materials) {
  const B = new Batch(), g = new T.Group(), P = panelAt(), s = new T.Shape(), f = 0.2580, b = BACK.z - 0.030, u = BACK.y - 0.002;
  s.moveTo(f - 0.012, 0.010); s.quadraticCurveTo(f, 0.012, f, 0.026); s.lineTo(f, 0.050); s.quadraticCurveTo(f, 0.0625, f - 0.014, 0.0625); s.lineTo(HINGE.z + 0.002, 0.0625); s.lineTo(HINGE.z, HINGE.y); s.lineTo(BACK.z, u - 0.0040); s.quadraticCurveTo(b, u + 0.004, b, u - 0.030); s.lineTo(b, 0.026); s.quadraticCurveTo(b, 0.010, b + 0.016, 0.010); s.closePath();
  for (const q of [-1, 1]) { const e = new T.ExtrudeGeometry(s, { depth: 0.030, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 4, curveSegments: 8 }); e.translate(0, 0, -0.015); e.rotateY(-Math.PI / 2); B.add('satin', e, { p: [q * (W / 2 + 0.006), 0, 0], c: GREEN }); }
  B.add('satin', rbox(W, 0.040, 0.0140, 0.005, 3), { p: [0, 0.0360, 0.2500], c: GREEN }); B.add('satin', rbox(W, 0.024, 0.440, 0.004), { p: [0, 0.0250, 0.030], c: BROWN }); B.add('satin', rbox(W, BACK.y - 0.012, 0.020, 0.005), { p: [0, BACK.y / 2, BACK.z - 0.016], c: '#586530' });
  B.add('satin', rbox(W, 0.020, 0.040, 0.008, 3), { p: [0, BACK.y - 0.016, BACK.z - 0.018], c: GREEN });
  for (const q of [-1, 1]) B.add('satin', rbox(0.0180, 0.0300, 0.160, 0.003), { p: [q * 0.5460, 0.0480, 0.166], c: GREEN });
  B.within([0, P.y, P.z], [LEAN, 0, 0], 1, () => {
    B.add('satin', rbox(W, 0.030, PD, 0.003), { p: [0, -0.0156, 0], c: GREEN });
    for (const q of [-1, 1]) { B.add('grille', rbox(0.0400, 0.0060, PD - 0.022, 0.003, 2), { p: [q * 0.5460, 0.0014, 0], c: '#a08a5c' }); B.add('metal', rbox(0.0050, 0.0050, PD - 0.020, 0.0015), { p: [q * 0.5215, 0.0014, 0], c: '#b98d4a' }); }
  });
  B.within([0, BACK.y - 0.014, BACK.z - 0.030], [STAND, 0, 0], 1, () => { B.add('satin', rbox(0.5000, 0.0080, 0.1560, 0.004, 2), { p: [0, 0, -0.0820], c: BROWN }); B.add('satin', rbox(0.5000, 0.0200, 0.0080, 0.003, 2), { p: [0, 0.0100, -0.0060], c: BROWN }); });
  for (const x of [-1, 1]) for (const z of [-0.12, 0.21]) B.add('matte', cyl(0.016, 0.014, 0.014, 14), { p: [x * 0.49, 0.007, z], c: '#1b1510' });
  B.build(materials, g); return g;
}

export function build({ materials, clock }) {
  const group = once('homekeys', () => shell(materials)).clone(), panel = new T.Group(), flat = new T.Group(), sheet = new T.Group(), Q = panelAt(); group.name = info.name;
  panel.position.set(0, Q.y, Q.z); panel.rotation.x = LEAN; sheet.position.set(0, BACK.y - 0.014, BACK.z - 0.030); sheet.rotation.x = STAND; group.add(panel, flat, sheet); panel.add(face(once('homePrint', print), PW, PD, 0.6));
  const st = face(once('homeStrip', strip), 1.050, 0.0150, 0.6); st.position.set(0, 0.0672, 0.0850); st.rotation.x = -Math.PI / 2 + LEAN; flat.add(st);
  const values = new Values(KNOBS), kit = new Kit('home', { panel, group, values }), piano = new Piano(flat, { ...KEYS, white: '#f1e8d4', black: '#241a14', glow: GOLD }); let port = null, time = 0;
  const stand = { x: -0.55, z: 0.63, heading: 2.86 }, rail = { y: 0.0620, z: 0.284 };

  // ---- keys: the left ones may be chords, the right ones are the tune ----
  const chordKeys = new Map(), open = new Map(), extra = new Map(); let chord = null, keep = true, sync = false, fill = false, ready = 0, bar = 0;
  const kb = new Keyboard({ piano, values, presets: PRESETS, limit: 12, stand, rail, on: (p, v) => down(p, v), off: (p) => up(p) });
  const zone = (p) => values.v.chordMode > 0 && p <= CHORD_KEYS.to, sounding = (p) => p + (values.v.manualBass && p <= CHORD_KEYS.to && !values.v.chordMode ? PART.bass : PART.keys);
  function down(p, v) { if (zone(p)) { chordKeys.set(p, 1); extra.set(p, null); readKeys(true); return; } const q = sounding(p); extra.set(p, q); port?.noteOn(q, v); }
  function up(p) { if (chordKeys.delete(p)) { extra.delete(p); readKeys(false); return; } const q = extra.get(p) ?? p; extra.delete(p); port?.noteOff(q); }
  function readKeys(pressed) {
    const now = readChord([...chordKeys.keys()], values.v.chordMode); if (now || !(keep && gear.running)) { const was = chord; chord = now || (keep && !pressed && gear.running ? chord : null); if (gear.running && was && (!chord || chord.root !== was.root || chord.kind !== was.kind)) quiet([PART.bass, PART.chord, PART.arp]); }
    if (pressed && sync && !gear.running && chord) { sync = false; gear.start(); }
    if (!gear.running) holdChord();
  }
  // without the beat a chord simply sounds for as long as it is held
  const still = new Set(); function holdChord() { const want = new Set(!gear.running && chord && chordKeys.size ? [...chord.notes.map((n) => PART.chord + n), ...(values.v.manualBass ? [] : [PART.bass + 36 + chord.root])] : []); for (const q of [...still]) if (!want.has(q)) { still.delete(q); port?.noteOff(q); } for (const q of want) if (!still.has(q)) { still.add(q); port?.noteOn(q, 0.75); } }
  function quiet(parts) { for (const [q] of open) if (!parts || parts.some((a) => q >= a && q < a + 128)) { port?.noteOff(q); open.delete(q); } }
  const machine = { forget() { port?.unqueue(); quiet(); },  // the song jumped: nothing of the old place plays on
    play(step, t, len, count) {
    const v = values.v, long = barSteps(v.rhythm), s = count % long; if (s === 0) { bar = Math.floor(count / long); if (fillNext) { fill = fillNext; fillNext = false; } else fill = false; }
    for (const n of bandNotes({ step: count, rhythm: v.rhythm, chord, bass: v.bassKind, chords: v.chordKind, arps: v.arpKind, arpeggio: !!v.arpeggio, fill, drums: true })) { if (v.manualBass && n.pitch >= PART.bass && n.pitch < PART.chord) continue; const a = t + n.at * len; port?.noteOn(n.pitch, n.vel, a); if (n.pitch < PART.drum) { port?.noteOff(n.pitch, a + Math.max(0.03, n.length * len - 0.008)); open.set(n.pitch, 1); } }
  } };
  let fillNext = false;

  // ---- controls ----
  const words = (w, h, size, cols = 5) => ({ rect: [0, 0, w, h], w: Math.round(w * 3700), h: Math.round(h * 3700), size, cols, weight: 800 }), CAP = { y: 0.0048, sink: 0.0030, roughness: 0.7 };
  kit.kind('tone', { geo: cap(0.0635, 0.0095, 0.0285, 0.0040), words: words(0.0610, 0.0200, 52), ...CAP }).kind('beat', { geo: cap(0.0660, 0.0095, 0.0285, 0.0040), words: words(0.0630, 0.0200, 54, 4), ...CAP }).kind('fx', { geo: cap(0.0780, 0.0095, 0.0270, 0.0040), words: words(0.0740, 0.0190, 52, 4), ...CAP })
    .kind('do', { geo: cap(0.0780, 0.0115, 0.0360, 0.0055), words: words(0.0720, 0.0210, 58, 3), y: 0.0058, sink: 0.0036, roughness: 0.6 }).kind('band', { geo: cap(0.0980, 0.0095, 0.0285, 0.0040), words: words(0.0930, 0.0200, 54, 3), ...CAP }).kind('small', { geo: cap(0.0460, 0.0095, 0.0285, 0.0040), words: words(0.0300, 0.0220, 58), ...CAP })
    .kind('knob', { look: 'knob', geo: () => knobGeo(0.0150, 0.0135, 12, { skirt: BROWN, ridge: '#22170d', cap: '#ffffff', mark: BROWN }), y: 0.0002 }).kind('dial', { look: 'knob', geo: () => knobGeo(0.0215, 0.0165, 18, { skirt: BROWN, ridge: '#22170d', cap: '#ffffff', mark: BROWN }), y: 0.0002 })
    .kind('lever', { look: 'switch', geo: cap(0.0190, 0.0120, 0.0110, 0.0030), y: 0.0064, sink: 0, roughness: 0.5 });
  TONES.forEach((t, i) => kit.add('tone', { id: 'tone' + i, param: 'tone', value: i, plain: TONES, label: t, tip: 'The tune keys sound like this', text: SHORT[t] || t, x: tx(i), z: tz(i), w: 0.0660, d: 0.0310, tint: () => (values.v.tone === i ? '#7fd6cc' : '#efe3c4'), lit: () => (values.v.tone === i ? 0.7 : 0) }));
  RHYTHMS.forEach((t, i) => kit.add('beat', { id: 'rhythm' + i, label: t, tip: 'The band plays in this style', text: SHORT[t] || t, x: rx(i), z: rz(i), w: 0.0685, d: 0.0310, act: () => { values.set('rhythm', i); quiet(); kit.say('RHYTHM', t); }, tint: () => (values.v.rhythm === i ? '#ffab7c' : '#efe3c4'), lit: () => (values.v.rhythm === i ? 0.7 : 0) }));
  const fx = (id, label, tip, x, plain) => kit.choice('fx', { id, param: id, label, tip, plain, x, z: ROW, w: 0.0800, d: 0.0290, tint: () => (values.v[id] ? '#7fd6cc' : '#cdbf9c'), lit: () => (values.v[id] ? 0.6 : 0) });
  fx('change1', 'EDGE I', 'Changes the colour of the sound', FX[0], ['OFF', 'ON']); fx('change2', 'EDGE II', 'Changes the colour another way. Both together make a third', FX[1], ['OFF', 'ON']); fx('vibrato', 'VIBRATO', 'Wobbles the pitch, at once or only after a while', FX[2], ['OFF', 'ON', 'LATER']); fx('sustain', 'RING ON', 'Notes fade slowly after you let go, a little or a lot', FX[3], ['OFF', 'SHORT', 'LONG']);
  kit.add('dial', { id: 'tempo', kind: 'knob', label: 'SPEED', tip: 'Speed of the whole studio, in beats a minute', x: -0.1190, z: 0.0680, w: 0.048, d: 0.048, h: 0.018, color: '#ffe0b0', home: BPM.home, get: () => (clock.bpm - BPM.min) / (BPM.max - BPM.min), put: (u) => { clock.setBpm(BPM.min + u * (BPM.max - BPM.min)); kit.say('SPEED', String(clock.bpm)); } });
  const waiting = () => gear.running && gear.place === null;
  kit.add('do', { id: 'run', label: 'START / STOP', tip: 'Starts and stops the band (space bar)', texts: ['START', 'STOP', 'WAIT'], says: () => (waiting() ? 'WAIT' : gear.running ? 'STOP' : 'START'), x: -0.0445, z: 0.0720, w: 0.0800, d: 0.0380, act: () => { sync = false; gear.running ? gear.stopBand() : gear.start(); }, tint: () => RUST, ink: '#fff3dc', lit: () => (waiting() ? (time * 3.2 % 1 < 0.5 ? 1.2 : 0) : gear.running ? 0.6 + 0.6 * Math.pow(1 - (gear.place / 4 % 1), 2) : 0.1) });
  kit.add('do', { id: 'fill', label: 'FILL IN', tip: 'The drummer shows off for one bar (Enter)', text: 'FILL IN', x: 0.0260, z: 0.0720, w: 0.0600, d: 0.0380, sx: 0.74, act: () => { if (!gear.running) { gear.start(); } fillNext = true; kit.say('FILL IN', 'COMING UP'); }, tint: () => GOLD, lit: () => (fillNext ? (time * 5 % 1 < 0.5 ? 1.2 : 0.3) : fill && gear.running ? 1.1 : 0) });
  MIX.forEach(([id, t, tip], i) => kit.add('knob', { id, param: id, label: t, name: t, tip, x: mixX(i), z: -0.0600, w: 0.0400, d: 0.0400, h: 0.015, color: ['#a9c27a', '#ffab7c', '#d7b7d0', '#ffffff'][i] }));
  VAR.forEach(([id, t], i) => kit.add('lever', { id, param: id, label: t, name: t + ' WAY', plain: ['1', '2', '3', '4'], tip: `Four ways the band plays its ${t.toLowerCase()}, from plain to lively`, axis: 'z', x: varX(i), z: 0.0500, w: 0.0480, d: 0.0620, h: 0.0150, travel: 0.0420, color: ['#a9c27a', '#ffd98a', '#7fd6cc'][i] }));
  const bnd = (id, label, tip, [x, z], plain) => kit.choice('band', { id, param: id, label, tip, plain, x, z, w: 0.1000, d: 0.0310, tint: () => (values.v[id] ? '#c2d68a' : '#cdbf9c'), lit: () => (values.v[id] ? 0.45 : 0) });
  bnd('chordMode', 'LEFT KEYS', 'ONE FINGER: one key is a whole chord, a second key above makes it sad. FULL HAND: play the chord yourself. OFF: ordinary keys', [BX[0], BZ[0]], ['OFF', 'FULL HAND', 'ONE FINGER']); bnd('manualBass', 'OWN BASS', 'The band leaves the bass to you. With LEFT KEYS off, the left keys are the bass', [BX[1], BZ[0]], ['OFF', 'ON']); bnd('arpeggio', 'ARPEGGIO', 'Little broken chords on top', [BX[0], BZ[1]], ['OFF', 'ON']);
  kit.choice('band', { id: 'keep', label: 'KEEPS CHORD', tip: 'The band goes on with the last chord when you let go', plain: ['OFF', 'ON'], now: () => +keep, x: BX[1], z: BZ[1], w: 0.1000, d: 0.0310, act: () => { keep = !keep; if (!keep && !chordKeys.size) { chord = null; quiet([PART.bass, PART.chord, PART.arp]); } kit.say('KEEPS CHORD', keep ? 'ON' : 'OFF'); port?.changed(); }, tint: () => (keep ? '#c2d68a' : '#cdbf9c'), lit: () => (keep ? 0.45 : 0) });
  const load1 = (d) => { ready = (ready + d + PRESETS.length) % PRESETS.length; quiet(); kb.choose(ready); kit.say('READY-MADE ' + (ready + 1), PRESETS[ready].name.toUpperCase()); };
  kit.add('small', { id: 'before', label: 'READY-MADE BEFORE', tip: 'A sound and a rhythm that go together: the one before', text: '\u25C0', x: BX[0] - 0.0250, z: BZ[2], w: 0.0480, d: 0.0310, color: '#d7b7d0', act: () => load1(-1) }); kit.add('small', { id: 'next', label: 'NEXT READY-MADE', tip: 'A sound and a rhythm that go together: the next one (keys 1 to 7)', text: '\u25B6', x: BX[0] + 0.0250, z: BZ[2], w: 0.0480, d: 0.0310, color: '#d7b7d0', act: () => load1(1) });
  kit.add('band', { id: 'sync', label: 'START WITH ME', tip: 'The band waits and begins together with your first chord', texts: ['OFF', 'READY'], says: () => (sync ? 'READY' : 'OFF'), x: BX[1], z: BZ[2], w: 0.1000, d: 0.0310, act: () => { if (gear.running) gear.stopBand(); sync = !sync; kit.say('START WITH ME', sync ? 'PLAY A CHORD' : 'OFF'); }, tint: () => (sync ? '#d7b7d0' : '#cdbf9c'), lit: () => (sync ? (time * 2 % 1 < 0.5 ? 1.0 : 0.25) : 0) });
  kit.done(); kit.more(piano.controls);

  // ---- the page on the music stand ----
  const page = new Screen(sheet, 0.4600, 0.1300, { px: 2100, color: BROWN, back: '#f4ead2', bright: 0.92 }); page.mesh.position.set(0, 0.0048, -0.0840); const FONT = '"Trebuchet MS","Segoe UI",Verdana,sans-serif', bulbs = new Many(sheet, once('homeBulb', () => new T.SphereGeometry(0.0080, 12, 8)), 4, { material: new T.MeshBasicMaterial(), cast: false }); for (let i = 0; i < 4; i++) bulbs.put(i, -0.0450 + i * 0.0300, 0.0080, -0.1620);
  function paint(x, W2, H, s) {
    const say = (t, a, b, h, al = 'center', c = BROWN, w = 0.6) => { let z = h * H; x.fillStyle = c; x.textAlign = al; x.textBaseline = 'middle'; do { x.font = `800 ${z}px ${FONT}`; z *= 0.95; } while (x.measureText(t).width > W2 * w && z > 8); x.fillText(t, a * W2, b * H); };
    x.fillStyle = 'rgba(59,42,27,.18)'; x.fillRect(W2 * 0.335, H * 0.08, W2 * 0.004, H * 0.84);
    say('CHORD', 0.168, 0.15, 0.10, 'center', '#8a7350'); say(s.chord, 0.168, 0.43, 0.34, 'center', RUST, 0.30);
    for (let i = 0; i < 24; i++) { const n = i % 12, black = [1, 3, 6, 8, 10].includes(n), on = s.notes.includes(i); if (black) continue; const k = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][n] + (i > 11 ? 7 : 0), a = W2 * (0.030 + k * 0.0197); x.fillStyle = on ? RUST : '#fffaf0'; x.fillRect(a, H * 0.68, W2 * 0.0180, H * 0.25); x.strokeStyle = 'rgba(59,42,27,.5)'; x.lineWidth = 2; x.strokeRect(a, H * 0.68, W2 * 0.0180, H * 0.25); }
    for (let i = 0; i < 24; i++) { const n = i % 12; if (![1, 3, 6, 8, 10].includes(n)) continue; const k = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 }[n] + (i > 11 ? 7 : 0); x.fillStyle = s.notes.includes(i) ? RUST : BROWN; x.fillRect(W2 * (0.030 + k * 0.0197 - 0.0060), H * 0.68, W2 * 0.0120, H * 0.145); }
    say(s.top, 0.37, 0.15, 0.115, 'left', '#8a7350', 0.44); say(s.right, 0.965, 0.15, 0.115, 'right', '#8a7350', 0.2); say(s.big, 0.667, 0.42, 0.27, 'center', BROWN, 0.60); if (s.unit !== null) { x.fillStyle = 'rgba(59,42,27,.2)'; x.fillRect(W2 * 0.42, H * 0.66, W2 * 0.49, H * 0.07); x.fillStyle = TEAL; x.fillRect(W2 * 0.42, H * 0.66, W2 * 0.49 * s.unit, H * 0.07); } else say(s.low, 0.667, 0.68, 0.125, 'center', TEAL, 0.58); say(s.tip, 0.667, 0.88, 0.092, 'center', '#8a7350', 0.60);
  }
  piano.lit = (p) => (kb.notes.has(p) ? 0.5 : gear.running && chord && zone(p) && p % 12 === chord.root && p < 48 ? 0.30 : 0);

  const gear = assemble(kit, {
    info, sound: 'homeKeys', group, kb, piano, stand, rail, place: null, camera: { eye: [0.315, 1.370, 1.030], look: [-0.022, 0.100, 0.004], fov: 31.5 },
    hint: 'Tune: A to \' and W to P. Chords: Z to M, with comma sad, period bluesy. Space: band. Enter: fill in. 1-7: ready-made. Arrows: octave. Esc: walk away',
    plug(p) { port = values.port = kb.port = p; },
    data: () => ({ params: values.all(), pattern: { keep, chord: gear.running && chord ? { root: chord.root, kind: chord.kind } : null } }),
    load(d) { gear.stop(); values.load(d?.params ?? PRESETS[1].params); keep = d?.pattern?.keep !== false; ready = Math.max(0, kb.current()); piano.show(60); kit.left = 0; },
    start() { if (gear.running) return; gear.running = true; holdChord(); bar = 0; fill = fillNext = false; clock.start(machine); },
    stopBand() { if (!gear.running) return; gear.running = false; clock.stop(machine); port?.unqueue(); quiet(); fill = fillNext = false; if (!chordKeys.size) chord = null; holdChord(); },
    stop() { sync = false; gear.stopBand(); gear.letGo(); chord = null; },
    letGo() { sync = sync && false; roots.clear(); if (!gear.running) { chord = null; holdChord(); } },
    key(code, isDown) {
      const r = CHORDKEY.indexOf(code), add = code === 'Comma' ? 1 : code === 'Period' ? 2 : 0;
      if (r >= 0 || add) { if (!values.v.chordMode) { if (r >= 0) { isDown ? kb.notes.down(code, ROOTS[r], 0.8) : kb.notes.up(code); } return true; } if (r >= 0) isDown ? (roots.delete(code), roots.set(code, ROOTS[r])) : roots.delete(code); else if (isDown) adds.add(add); else adds.delete(add); oneChord(); return true; }
      const n = /^Digit([1-7])$/.exec(code); if (n) { if (isDown) { ready = n[1] - 1; load1(0); } return true; }
      if (code === 'ArrowLeft' || code === 'ArrowRight') { if (isDown) { piano.show(clamp(piano.base + (code === 'ArrowLeft' ? -12 : 12), 48, 72)); kit.say('LETTERS', noteName(piano.base) + ' TO ' + noteName(piano.base + 17)); } return true; }
      const id = { Space: 'run', Enter: 'fill' }[code]; if (!id) return false; isDown ? gear.press(id) : gear.release(id); return true;
    },
    update(dt) {
      time += dt; const pos = gear.place = gear.running ? clock.place(machine) : null, v = values.v, t = kit.telling, long = barSteps(v.rhythm), at = pos === null ? 0 : (pos - (clock.machines.get(machine) || 0)) % long, beat = pos === null ? -1 : Math.floor(at / 4);
      for (let i = 0; i < 4; i++) { const on = beat === i ? 1 : 0, dim = i < long / 4; bulbs.rgb(i, on ? (i ? 3.0 : 5.0) : dim ? 0.20 : 0.05, on ? (i ? 2.2 : 0.9) : dim ? 0.13 : 0.04, on ? 0.5 : 0.05); }
      const rk = kb.current(), s = { chord: chord ? NOTE[chord.root] + KIND[chord.kind] : '-', notes: chord ? [...new Set(chord.notes.map((p) => p % 24))] : [], unit: t ? t.unit : null };
      if (t) { s.top = t.label; s.right = ''; s.big = t.text; s.low = ''; } else { s.top = rk >= 0 ? PRESETS[rk].name.toUpperCase() : 'MY OWN MIX'; s.right = String(clock.bpm); s.big = TONES[v.tone]; s.low = (gear.running ? 'BAND: ' : 'RHYTHM: ') + RHYTHMS[v.rhythm]; }
      s.tip = v.chordMode === 2 ? (gear.running ? (chord ? 'ADD A KEY ABOVE: SAD, TWO: BLUESY' : 'HOLD ONE OF THE LEFT KEYS') : 'START, THEN HOLD ONE LEFT KEY') : v.chordMode === 1 ? 'PLAY FULL CHORDS WITH THE LEFT HAND' : 'ALL KEYS PLAY THE TUNE'; page.paint(JSON.stringify(s), (x, w, h) => paint(x, w, h, s));
    },
  });
  // chords from the letter keys: the last letter names the chord, comma and period colour it
  const roots = new Map(), adds = new Set(); let made = [];
  function oneChord() {
    const root = [...roots.values()].pop(), n = root === undefined ? 0 : adds.has(1) ? (adds.has(2) ? 3 : 1) : adds.has(2) ? 2 : 0, want = root === undefined ? [] : values.v.chordMode === 2 ? [root, root + 2, root + 4, root + 5].slice(0, n + 1) : [0, adds.has(1) ? 3 : 4, 7, ...(adds.has(2) ? [10] : [])].map((k) => root + k).filter((p) => p <= CHORD_KEYS.to);
    for (const p of made) if (!want.includes(p)) kb.notes.up('chord' + p); for (const p of want) if (!made.includes(p)) kb.notes.down('chord' + p, p, 0.8); made = want;
  }
  const all = gear.letGo; gear.letGo = () => { made = []; adds.clear(); all(); };
  gear.load(null); gear.update(0.5); return gear;
}
