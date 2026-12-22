// Gear 8: the tiny calculator keyboard. Our own design: a bubblegum pink toy with a little window
// that stands up like a lid and has a face, a round mint speaker for an ear, and white keys that
// are also the keys of a real calculator. Ask it a sum and it sings the answer.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, rbox } from '../core/geo.js';
import { TAU, clamp } from '../core/util.js';
import { DIGITS, KNOBS, RHYTHMS, TONES, TUNE_LIMIT, fromDigits, rhythmNotes, toDigits, tuneAdd, tuneDelete, tuneLength, tuneNotes, tuneRetime } from '../sound/gear/tinyCalc.js';
import { Piano, Screen, Values, face, knobGeo, noteName, once, printed } from './parts.js';
import { Kit, assemble, cap } from './kit.js';
import { Keyboard } from './keyboard.js';
import { BPM } from './steps.js';

export const info = { id: 'tinycalc', name: 'tiny calculator keyboard', short: 'Tiny calculator keyboard' };
export const second = { params: { tone: 3, rhythm: 6 } };

const W = 0.560, PINK = '#e56fa2', DEEP = '#c2497f', MINT = '#9fe3c9', LILAC = '#c9b2f2', MILK = '#fbeef2', INK = '#360b26';
const PW = 0.530, PD = 0.128, LEAN = 0.26, HINGE = { y: 0.0440, z: 0.0040 }, KEYS = { y: 0.0410, z: 0.0110, unit: 0.0300, length: 0.0960, x: -0.2650, from: 60, count: 25 };
const SIGNS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '+', '\u2212', '\u00d7', '\u00f7', '='], LID = { x: -0.0840, w: 0.3560, h: 0.1000 }, EAR = { x: 0.1860, r: 0.0520 };
const Z = { top: -0.0205, low: 0.0400 }, SW = { sound: { x: -0.1960, travel: 0.0840, n: 7 }, octave: { x: -0.0850, travel: 0.0440, n: 3 }, mode: { x: 0.0130, travel: 0.0460, n: 3 } };
const MODES = ['PLAY', 'RECORD', 'CALCULATE'], KNOBX = [0.1020, 0.1680, 0.2330];
// little tunes of our own: [pitch or null, length in steps]
const TUNES = [
  ['Snail On A Skateboard', 4, [[72, 2], [76, 2], [79, 2], [76, 1], [79, 1], [81, 3], [79, 1], [76, 4], [74, 2], [77, 2], [76, 2], [74, 1], [72, 1], [74, 3], [67, 1], [72, 4]]],
  ['Two Socks, One Shoe', 1, [[67, 4], [72, 2], [74, 2], [76, 4], [72, 4], [74, 2], [76, 2], [74, 2], [69, 2], [67, 6], [null, 2], [65, 4], [69, 2], [72, 2], [71, 4], [67, 4], [72, 8]]],
  ['The Kettle Is Late', 6, [[76, 3], [75, 1], [76, 2], [79, 2], [83, 3], [81, 1], [79, 4], [78, 3], [76, 1], [74, 2], [71, 2], [76, 6], [null, 2]]],
];
const tuneOf = (i) => TUNES[i][2].map(([pitch, length]) => ({ pitch, length }));

const print = () => printed(PW, PD, (p) => {
  p.x.fillStyle = PINK; p.x.fillRect(0, 0, 4096, 4096); for (let i = 0; i < 9; i++) p.field(-0.24 + i * 0.062, (i % 2 ? 0.01 : -0.02), 0.020, 0.020, 0.010, 'rgba(255,255,255,.07)');
  const word = (t, x, z, h = 0.0058, c = INK) => p.text(t, x, z, h, c, { sp: 0.2, w: 800 });
  for (const [t, s] of [['SOUND', SW.sound], ['OCTAVE', SW.octave], ['MODE', SW.mode]]) {
    word(t, s.x, Z.top - 0.0170, 0.0078); p.field(s.x, Z.top, s.travel + 0.018, 0.0110, 0.0040, '#7c2752');
    for (let i = 0; i < s.n; i++) { const x = s.x + s.travel * (i / (s.n - 1) - 0.5); p.line(x, Z.top + 0.0075, x, Z.top + 0.0105, INK, 0.0010); if (t === 'SOUND') word(String(i + 1), x, Z.top + 0.0160, 0.0070); }
  }
  ['LOW', 'MID', 'HIGH'].forEach((t, i) => word(t, SW.octave.x + (i - 1) * 0.0225, Z.top + 0.0160, 0.0064)); ['PLAY', 'REC', 'CALC'].forEach((t, i) => word(t, SW.mode.x + (i - 1) * 0.0230, Z.top + 0.0160, 0.0064));
  ['VOLUME', 'BEAT OR TUNE', 'TUNING'].forEach((t, i) => { p.ticks(KNOBX[i], Z.top - 0.0040, 0.0135, 8, INK, { len: 0.0014, more: 0.0012, t: 0.0006 }); word(t, KNOBX[i], Z.top + 0.0160, 0.0066); });
  const group = (t, a, b) => { p.field((a + b) / 2, Z.low, b - a, 0.0330, 0.0060, 'rgba(255,255,255,.20)'); word(t, (a + b) / 2, Z.low - 0.0195, 0.0072); };
  group('RHYTHM', -0.2620, -0.1350); group('TEMPO', -0.1290, -0.0660); group('TUNE MEMORY  /  SUMS', -0.0600, 0.1850); group('NEW SOUND', 0.1910, 0.2620);
});
const strip = () => printed(0.540, 0.028, (p) => { p.x.fillStyle = DEEP; p.x.fillRect(0, 0, 4096, 4096); SIGNS.forEach((t, i) => { const x = KEYS.x + (i + 0.5) * KEYS.unit; p.field(x, 0, 0.0220, 0.0200, 0.0100, i > 9 ? MINT : MILK); p.text(t, x, 0, 0.0115, INK, { w: 800, sp: 0 }); }); p.text('NEXT NOTE', 0.2275, 0, 0.0082, MILK, { w: 800, sp: 0.2 }); });

const panelAt = () => ({ y: HINGE.y + Math.sin(LEAN) * PD / 2, z: HINGE.z - Math.cos(LEAN) * PD / 2 }), BACK = { y: HINGE.y + Math.sin(LEAN) * PD, z: HINGE.z - Math.cos(LEAN) * PD }, STAND = 1.02;
function shell(materials) {
  const B = new Batch(), g = new T.Group(), P = panelAt();
  const s = new T.Shape(), f = 0.1450, b = BACK.z - 0.022, u = BACK.y + 0.002; s.moveTo(f - 0.016, 0.006); s.quadraticCurveTo(f, 0.006, f, 0.022); s.quadraticCurveTo(f, 0.0385, f - 0.012, 0.0385); s.lineTo(0.012, 0.0385); s.lineTo(HINGE.z, HINGE.y - 0.0010); s.lineTo(BACK.z, u - 0.0030); s.quadraticCurveTo(b, u, b, u - 0.022); s.lineTo(b, 0.022); s.quadraticCurveTo(b, 0.006, b + 0.016, 0.006); s.closePath();
  const e = new T.ExtrudeGeometry(s, { depth: W - 0.024, bevelEnabled: true, bevelSize: 0.0040, bevelOffset: -0.0040, bevelThickness: 0.0120, bevelSegments: 5, curveSegments: 8 }); e.translate(0, 0, -(W - 0.024) / 2); e.rotateY(-Math.PI / 2); B.add('gloss', e, { c: PINK });
  B.add('satin', rbox(0.4540, 0.004, 0.1000, 0.001), { p: [KEYS.x + 0.2250, 0.0365, 0.0610], c: INK });
  B.within([0, BACK.y - 0.010, BACK.z - 0.008], [STAND, 0, 0], 1, () => { // the lid with the window, and the ear
    B.add('gloss', rbox(LID.w, 0.0140, LID.h, 0.0065, 4), { p: [LID.x, 0, -LID.h / 2 + 0.004], c: PINK }); B.add('gloss', rbox(LID.w - 0.024, 0.0030, LID.h - 0.022, 0.0014), { p: [LID.x, 0.0072, -LID.h / 2 + 0.004], c: INK });
    B.add('gloss', cyl(EAR.r, EAR.r, 0.016, 40), { p: [EAR.x, 0, -EAR.r + 0.006], c: MINT }); B.add('satin', cyl(EAR.r - 0.008, EAR.r - 0.008, 0.003, 40), { p: [EAR.x, 0.0082, -EAR.r + 0.006], c: '#6fbfa3' });
    for (let ring = 0; ring < 4; ring++) for (let i = 0, n = ring ? ring * 6 : 1; i < n; i++) B.add('matte', cyl(0.0030, 0.0030, 0.0012, 10), { p: [EAR.x + Math.cos(i / n * TAU) * ring * 0.0112, 0.0100, -EAR.r + 0.006 + Math.sin(i / n * TAU) * ring * 0.0112], c: '#24584a' });
  });
  for (const x of [-0.20, 0.03]) B.add('metal', cyl(0.0055, 0.0055, 0.030, 12), { p: [x, BACK.y - 0.002, BACK.z + 0.002], r: [0, 0, Math.PI / 2], c: '#d8c7ce' });
  B.add('fabric', new T.TorusGeometry(0.0300, 0.0042, 8, 28), { p: [-W / 2 - 0.024, 0.0130, -0.050], r: [Math.PI / 2 + 0.12, 0, 0], c: LILAC }); // a strap to carry it by
  for (const x of [-1, 1]) for (const z of [-0.09, 0.10]) B.add('matte', cyl(0.011, 0.010, 0.008, 14), { p: [x * 0.235, 0.004, z], c: INK });
  B.build(materials, g); return g;
}
// ---- a number made of seven strokes ----
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', E: 'afged', r: 'eg', o: 'cdeg' };
const LINES = { a: [0, 0, 1, 0], b: [1, 0, 1, 1], c: [1, 1, 1, 2], d: [0, 2, 1, 2], e: [0, 1, 0, 2], f: [0, 0, 0, 1], g: [0, 1, 1, 1] };
function segments(x, text, right, top, w, h) {
  const step = w * 1.62; let a = right - w, all = [...text].reverse(); x.lineCap = 'round'; x.lineWidth = w * 0.20;
  for (const ch of all) { if (ch === '.') { x.beginPath(); x.arc(a + w * 1.34, top + h, w * 0.13, 0, TAU); x.fill(); continue; } for (const s of SEG[ch] || '') { const [p, q, r, t] = LINES[s], lean = (v) => (2 - v) * w * 0.06; x.beginPath(); x.moveTo(a + p * w + lean(q) + (s === 'a' || s === 'g' || s === 'd' ? w * 0.13 : 0), top + q * h / 2 + ('bcef'.includes(s) ? h * 0.05 : 0)); x.lineTo(a + r * w + lean(t) - ('agd'.includes(s) ? w * 0.13 : 0), top + t * h / 2 - ('bcef'.includes(s) ? h * 0.05 : 0)); x.stroke(); } a -= step; }
}
/** An ordinary pocket calculator with eight places. */
export class Sums {
  constructor() { this.clear(); }
  clear() { this.now = '0'; this.kept = null; this.op = null; this.fresh = true; this.bad = false; }
  get value() { return parseFloat(this.now); }
  show(v) { // eight digits at most, as many places after the point as fit
    if (!Number.isFinite(v) || Math.abs(v) >= 1e8) { this.clear(); this.now = 'Error'; this.bad = true; return; }
    const whole = String(Math.trunc(Math.abs(v))).length; let t = v.toFixed(Math.max(0, 8 - whole)); if (t.includes('.')) t = t.replace(/\.?0+$/, ''); this.now = t === '-0' ? '0' : t; this.fresh = true;
  }
  work() { const a = this.kept, b = this.value; if (this.op === null || a === null) return; this.show(this.op === '+' ? a + b : this.op === '\u2212' ? a - b : this.op === '\u00d7' ? a * b : b === 0 ? NaN : a / b); }
  /** One key: a digit, '.', '+', minus, times, divide, '=', 'DEL', 'C', '+/-' or 'ROOT' */
  key(k) {
    if (this.bad && k !== 'C') this.clear();
    if (/^\d$/.test(k)) { if (this.fresh) { this.now = k; this.fresh = false; } else if (this.now.replace(/\D/g, '').length < 8) this.now = this.now === '0' ? k : this.now + k; }
    else if (k === '.') { if (this.fresh) { this.now = '0.'; this.fresh = false; } else if (!this.now.includes('.')) this.now += '.'; }
    else if (k === 'C') this.clear(); else if (k === 'DEL') { this.now = this.fresh || this.now.length < 2 || /^-.$/.test(this.now) ? '0' : this.now.slice(0, -1); this.fresh = this.now === '0'; }
    else if (k === '+/-') { if (this.value) this.now = this.now[0] === '-' ? this.now.slice(1) : '-' + this.now; } else if (k === 'ROOT') this.show(Math.sqrt(this.value));
    else if (k === '=') { this.work(); this.op = null; this.kept = null; this.fresh = true; }
    else { if (this.op && !this.fresh) this.work(); if (this.bad) return; this.kept = this.value; this.op = k; this.fresh = true; }
  }
}

export function build({ materials, clock }) {
  const group = once('tinycalc', () => shell(materials)).clone(), panel = new T.Group(), flat = new T.Group(), lid = new T.Group(), Q = panelAt(); group.name = info.name;
  panel.position.set(0, Q.y, Q.z); panel.rotation.x = LEAN; lid.position.set(0, BACK.y - 0.010, BACK.z - 0.008); lid.rotation.x = STAND; group.add(panel, flat, lid); panel.add(face(once('tinyPrint', print), PW, PD, 0.5));
  const st = face(once('tinyStrip', strip), 0.540, 0.028, 0.5); st.position.set(0, 0.0389, 0.1240); flat.add(st);
  const values = new Values(KNOBS), kit = new Kit('tiny', { panel, group, values }), piano = new Piano(flat, { ...KEYS, white: '#fff6f8', black: INK, glow: MINT }), sums = new Sums(); let port = null, time = 0, tempoOf = 0;
  const stand = { x: -0.40, z: 0.56, heading: 2.90 }, rail = { y: 0.0420, z: 0.205 };
  const kb = new Keyboard({ piano, values, presets: [], stand, rail, on: (p, v) => down(p, v), off: (p) => up(p) });
  let mode = 0, tune = tuneOf(0), named = TUNES[0][0], at = 0, beat = false, singing = false, from = 0, last = null, song = 0; const open = new Set(), key = new Map(); // key: the big buttons -> pitch

  // ---- playing, writing down, sums ----
  const inSteps = (s) => s / (60 / clock.bpm / 4), tidy = (s) => clamp(Math.round(inSteps(s) * 2) / 2, 0.5, 16), number = (t) => (/^\d+$/.test(t) ? t : null);
  function down(p, v) {
    if (mode === 2) { const w = piano.place(p); if (w && !w.black) type(SIGNS[w.i], p); else port?.noteOn(p, v); return; }
    if (mode === 1) { const now = clock.time(); if (last && now - last.t < 6) tune = tuneRetime(tune, last.i, tidy(now - last.t)); if (tune.length < TUNE_LIMIT) { tune = tuneAdd(tune, { pitch: p, length: 2 }); last = { i: tune.length - 1, t: now, p }; named = 'MY OWN TUNE'; kit.say('NOTE ' + tune.length, noteName(p)); } else kit.say('MEMORY', 'FULL'); }
    port?.noteOn(p, v);
  }
  function up(p) { if (mode === 1 && last?.p === p) { tune = tuneRetime(tune, last.i, tidy(clock.time() - last.t)); port?.changed(); } port?.noteOff(p); }
  const DIGIT = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76];
  function type(k, pitch) { // every key of the calculator has its own little note; the answer is sung
    hush(); sums.key(k); if (k !== '=') { port?.noteOn(pitch ?? 72, 0.7); if (pitch === undefined) { open.add(72); port?.noteOff(72, clock.time() + 0.09); } return; }
    if (sums.bad) { sing([60, 59, 58]); return; } sing([...sums.now].map((c) => (/\d/.test(c) ? DIGIT[+c] : c === '-' ? 48 : null)));
  }
  function sing(list) { const t = clock.time() + 0.06; list.forEach((p, i) => { if (p === null) return; open.add(p); port?.noteOn(p, 0.85, t + i * 0.16); port?.noteOff(p, t + i * 0.16 + (i === list.length - 1 ? 0.42 : 0.13)); }); }
  function hush() { if (!open.size) return; if (!gear.running) port?.unqueue(); for (const p of open) port?.noteOff(p); open.clear(); }
  const machine = { forget() { port?.unqueue(); for (const p of open) port?.noteOff(p); open.clear(); },  // the song jumped: nothing of the old place plays on
    play(step, t, len, count) {
    if (beat) for (const n of rhythmNotes(values.v.rhythm, count)) port?.noteOn(n.pitch, n.vel, t + n.at * len);
    if (!singing) return; const i = count - from; if (i < 0) return; if (i >= tuneLength(tune) * 4) { singing = false; settle(); return; }
    for (const n of tuneNotes(tune, i, 4)) { open.add(n.pitch); port?.noteOn(n.pitch, n.vel, t + n.at * len); port?.noteOff(n.pitch, t + (n.at + n.length) * len - 0.012); }
  } };
  function settle() { // the clock runs while the beat or the tune does
    const want = beat || singing; if (want && !gear.running) { gear.running = true; from = 0; clock.start(machine); } else if (!want && gear.running) { gear.running = false; clock.stop(machine); port?.unqueue(); for (const p of open) port?.noteOff(p); open.clear(); }
  }
  function playTune() { if (singing) { singing = false; if (beat) { port?.unqueue(); for (const p of open) port?.noteOff(p); open.clear(); } settle(); return; } if (!tune.length) { kit.say('TUNE MEMORY', 'EMPTY'); return; } singing = true; if (gear.running) from = Math.ceil((clock.place(machine) ?? 0) / 16 + 0.02) * 16; settle(); }
  function nextNote(who) { if (!tune.length) { kit.say('TUNE MEMORY', 'EMPTY'); return; } for (let i = 0; i < tune.length && tune[at % tune.length].pitch === null; i++) at++; const i = at % tune.length, p = tune[i].pitch; if (p === null) return; at = i + 1; for (const [w, q] of key) if (w !== who) { port?.noteOff(q); key.delete(w); } key.set(who, p); port?.noteOn(p, 0.85); const c = piano.place(p); if (c) kb.hands.poke([c.x, KEYS.y, kb.touchZ(c)], 0.4); shown = { p, i }; }
  let shown = null;

  // ---- controls ----
  const words = (w, h, size, cols = 4) => ({ rect: [0, 0, w, h], w: Math.round(w * 5200), h: Math.round(h * 5200), size, cols, weight: 800 }), CAP = { y: 0.0042, sink: 0.0024, roughness: 0.65 };
  kit.kind('slide', { look: 'switch', geo: cap(0.0130, 0.0095, 0.0150, 0.0030), y: 0.0052, sink: 0 }).kind('knob', { look: 'knob', geo: () => knobGeo(0.0112, 0.0110, 10, { skirt: '#7c2752', ridge: '#5b1a3a', cap: '#ffffff', mark: '#4a1636' }), y: 0.0002 })
    .kind('small', { geo: cap(0.0270, 0.0085, 0.0220, 0.0040), words: words(0.0230, 0.0170, 72), ...CAP }).kind('mid', { geo: cap(0.0450, 0.0085, 0.0220, 0.0040), words: words(0.0415, 0.0150, 58), ...CAP })
    .kind('wide', { geo: cap(0.0640, 0.0085, 0.0220, 0.0040), words: words(0.0600, 0.0150, 58, 2), ...CAP }).kind('big', { on: flat, geo: cap(0.0360, 0.0140, 0.0420, 0.0065, 4), y: 0.0440, sink: 0.0045, words: words(0.0240, 0.0240, 104, 2) });
  const slide = (id, label, tip, s, now, set) => kit.add('slide', { id, label, tip, x: s.x, z: Z.top, w: s.travel + 0.022, d: 0.0200, h: 0.012, travel: s.travel, get: () => now() / (s.n - 1), color: MILK, act: (c) => { let to = c.hx === undefined ? (now() + 1) % s.n : clamp(Math.round((c.hx / s.travel + 0.5) * (s.n - 1)), 0, s.n - 1); if (to === now()) to = (to + 1) % s.n; set(to); } });
  slide('tone', 'SOUND', 'Seven sounds. The last one is made from a number you type in CALC (keys 1 to 7)', SW.sound, () => values.v.tone, (v) => { values.set('tone', v); kit.say('SOUND ' + (v + 1), TONES[v]); });
  slide('octave', 'OCTAVE', 'Lower or higher keys', SW.octave, () => values.v.octave, (v) => { values.set('octave', v); kit.say('OCTAVE', ['LOW', 'MIDDLE', 'HIGH'][v]); });
  slide('mode', 'MODE', 'PLAY: just play. REC: every key you press is written down. CALC: the white keys are a calculator', SW.mode, () => mode, (v) => setMode(v));
  function setMode(v) { hush(); kb.letGo(); mode = v; last = null; if (v === 1) { singing = false; settle(); kit.say('RECORD', tune.length ? 'ADDS TO THE TUNE' : 'PRESS KEYS'); } else kit.say('MODE', MODES[v]); port?.changed(); }
  kit.add('knob', { id: 'volume', param: 'volume', x: KNOBX[0], z: Z.top - 0.0040, w: 0.030, d: 0.030, h: 0.012 }); kit.add('knob', { id: 'balance', param: 'balance', label: 'BEAT OR TUNE', name: 'BEAT OR TUNE', tip: 'Left only the beat, right only the keys, middle both', x: KNOBX[1], z: Z.top - 0.0040, w: 0.030, d: 0.030, h: 0.012, color: MINT }); kit.add('knob', { id: 'tune', param: 'tune', x: KNOBX[2], z: Z.top - 0.0040, w: 0.030, d: 0.030, h: 0.012, color: LILAC });
  const step = (d) => { values.set('rhythm', (values.v.rhythm + d + RHYTHMS.length) % RHYTHMS.length); kit.say('RHYTHM ' + (values.v.rhythm + 1), RHYTHMS[values.v.rhythm]); };
  kit.add('small', { id: 'rhythmBefore', label: 'RHYTHM BEFORE', tip: 'The rhythm before this one', text: '\u25C0', x: -0.2455, z: Z.low, w: 0.028, d: 0.026, color: MILK, act: () => step(-1) }); kit.add('small', { id: 'rhythmNext', label: 'NEXT RHYTHM', tip: 'The next of ten rhythms', text: '\u25B6', x: -0.2160, z: Z.low, w: 0.028, d: 0.026, color: MILK, act: () => step(1) });
  kit.add('wide', { id: 'run', label: 'START / STOP', tip: 'Starts and stops the rhythm (space bar)', texts: ['START', 'STOP', 'WAIT'], says: () => (!beat ? 'START' : gear.place === null ? 'WAIT' : 'STOP'), x: -0.1690, z: Z.low, w: 0.066, d: 0.026, tint: () => (beat ? MINT : MILK), lit: () => (beat ? (gear.place === null ? (time * 3.2 % 1 < 0.5 ? 0.9 : 0) : 0.3 + 0.5 * (1 - gear.place / 4 % 1) ** 2) : 0), act: () => { beat = !beat; settle(); port?.changed(); } });
  const tempo = (d) => { clock.setBpm(clamp(clock.bpm + d, BPM.min, BPM.max)); kit.say('TEMPO', String(clock.bpm)); };
  kit.add('small', { id: 'slower', label: 'SLOWER', tip: 'Slows the whole studio down', text: '\u2212', x: -0.1125, z: Z.low, w: 0.028, d: 0.026, color: LILAC, act: () => tempo(-4) }); kit.add('small', { id: 'faster', label: 'FASTER', tip: 'Speeds the whole studio up', text: '+', x: -0.0825, z: Z.low, w: 0.028, d: 0.026, color: LILAC, act: () => tempo(4) });
  // five buttons with two jobs: the tune memory, or sums
  const TWO = [
    ['TUNE', '+/\u2212', 'Plays the tune in the memory four times, or stops it', 'Turns the number into minus or back', () => { playTune(); kit.say('TUNE', singing ? named.toUpperCase() : 'STOPPED'); }, '+/-'],
    ['REWIND', '.', 'Back to the first note, for the two big buttons', 'The point in a number', () => { at = 0; shown = null; kit.say('REWIND', 'FROM THE FIRST NOTE'); }, '.'],
    ['DELETE', 'DEL', 'Takes the last note out of the tune', 'Takes the last digit away', () => { tune = tuneDelete(tune); last = null; kit.say('TUNE', tune.length + ' NOTES LEFT'); port?.changed(); }, 'DEL'],
    ['CLEAR', 'C', 'Empties the tune memory', 'Starts the sum again', () => { singing = false; settle(); tune = []; named = 'MY OWN TUNE'; at = 0; last = null; kit.say('TUNE MEMORY', 'EMPTY'); port?.changed(); }, 'C'],
    ['DEMO', '\u221A', 'Puts the next of three little tunes into the memory and plays it', 'The square root', () => { song = named === TUNES[song][0] ? (song + 1) % TUNES.length : song; if (singing) playTune(); tune = tuneOf(song); named = TUNES[song][0]; values.set('rhythm', TUNES[song][1]); at = 0; playTune(); kit.say('DEMO', named.toUpperCase()); port?.changed(); }, 'ROOT'],
  ];
  TWO.forEach(([a, b, tip, tip2, act, k], i) => kit.add('mid', { id: 'two' + i, get label() { return mode === 2 ? b : a; }, tip, texts: [a, b], says: () => (mode === 2 ? b : a), x: -0.0355 + i * 0.0490, z: Z.low, w: 0.047, d: 0.026, tint: () => (mode === 2 ? MINT : i === 0 && singing ? '#ffd1e3' : MILK), lit: () => (i === 0 && singing && mode !== 2 ? 0.8 : 0), act: () => (mode === 2 ? type(k) : act()) }));
  kit.add('wide', { id: 'make', label: 'NUMBER TO SOUND', tip: 'Type up to eight digits in CALC, press this, and the number is a sound. With 0 it makes one up', text: 'MAKE IT', x: 0.2265, z: Z.low, w: 0.066, d: 0.026, color: LILAC, act: () => { let t = number(sums.now); if (!t || /^0+$/.test(t)) { const r = (n, m = 0) => m + Math.floor(Math.random() * (n - m)); t = [r(10), r(6), r(8, 1), r(10), r(10, 2), r(9, 1), r(2) * r(9), r(2) * r(9)].join(''); sums.clear(); sums.now = t.replace(/^0+(?=\d)/, ''); sums.fresh = true; } const d = fromDigits(t); for (const k of DIGITS) values.set(k, d[k]); values.set('tone', 6); kit.say('MY OWN SOUND', toDigits(values.v)); sing([72, 76, 79]); } });
  [[0.0350, '\u25CF', 0], [0.0830, '\u25CF', 1]].forEach(([z, t, i]) => kit.add('big', { id: 'go' + i, label: 'ONE KEY PLAY', tip: 'Every push plays the next note of the tune in the memory: you only make the rhythm (keys N and M)', text: t, x: 0.2275, z, w: 0.040, d: 0.046, low: 0.034, h: 0.052, color: i ? LILAC : MINT, act: () => nextNote('go' + i) }));
  kit.done(); kit.more(piano.controls);

  // ---- the window ----
  const win = new Screen(lid, LID.w - 0.032, LID.h - 0.030, { px: 2700, color: '#1d2b22', back: '#b4cfae', bright: 1.12 }); win.mesh.position.set(LID.x, 0.0090, -LID.h / 2 + 0.004); const FONT = '"Trebuchet MS","Segoe UI",Verdana,sans-serif';
  function paint(x, W2, H, s) {
    x.fillStyle = 'rgba(29,43,34,.07)'; for (let i = 0; i < 9; i++) x.fillRect(0, i * H / 9, W2, 1); x.fillStyle = x.strokeStyle = '#1d2b22'; x.textBaseline = 'middle';
    const say = (t, a, b, h, al = 'left') => { let z = h * H; x.textAlign = al; do { x.font = `800 ${z}px ${FONT}`; z *= 0.95; } while (x.measureText(t).width > W2 * 0.66 && z > 8); x.fillText(t, a * W2, b * H); };
    // the face: eyes that blink, a mouth that opens with every note
    const cx = W2 * 0.115, ey = H * 0.42, r = H * 0.075; for (const q of [-1, 1]) { if (s.shut) x.fillRect(cx + q * H * 0.17 - r, ey - H * 0.012, r * 2, H * 0.03); else { x.beginPath(); x.ellipse(cx + q * H * 0.17, ey, r * 0.8, r * 1.15, 0, 0, TAU); x.fill(); } }
    x.lineWidth = H * 0.035; x.lineCap = 'round'; x.beginPath(); if (s.open) { x.ellipse(cx, H * 0.70, H * 0.085, H * 0.095, 0, 0, TAU); x.fill(); } else if (s.bad) { x.arc(cx, H * 0.80, H * 0.12, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); } else { x.arc(cx, H * 0.60, H * 0.13, Math.PI * 0.12, Math.PI * 0.88); x.stroke(); }
    say(s.top, 0.255, 0.15, 0.135); say(s.side, 0.965, 0.15, 0.135, 'right'); x.fillRect(W2 * 0.255, H * 0.255, W2 * 0.71, H * 0.012);
    if (s.digits !== undefined) { segments(x, s.digits, W2 * 0.945, H * 0.36, H * 0.215, H * 0.46); if (s.op) say(s.op, 0.255, 0.60, 0.30); } else say(s.big, 0.61, 0.56, 0.34, 'center');
    if (s.low) say(s.low, 0.61, 0.88, 0.125, 'center'); if (s.beats !== undefined) for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(W2 * (0.045 + i * 0.047), H * 0.935, H * (s.beats === i ? 0.045 : 0.020), 0, TAU); x.fill(); }
  }
  piano.lit = (p) => (kb.notes.has(p) ? 0.45 : mode === 2 && piano.place(p)?.black ? 0 : [...key.values()].includes(p) ? 0.6 : 0);

  const gear = assemble(kit, {
    info, sound: 'tinyCalc', group, kb, piano, stand, rail, place: null, camera: { eye: [0.190, 0.965, 0.800], look: [-0.012, 0.060, -0.012], fov: 24.5 },
    hint: 'Play: A to \' and W to P. 1-7: sounds. N and M: play the tune note by note. Space: rhythm. In CALC type a sum and press Enter. Esc: walk away',
    plug(p) { port = values.port = kb.port = p; },
    data: () => ({ params: values.all(), pattern: { tune: tune.map((n) => [n.pitch, n.length]), named, mode, number: sums.now } }),
    load(d) {
      gear.stop(); values.load(d?.params); const p = d?.pattern || {}; mode = [0, 1, 2].includes(p.mode) ? p.mode : 0; sums.clear(); if (typeof p.number === 'string' && /^-?\d{1,8}(\.\d*)?$/.test(p.number)) { sums.now = p.number; }
      tune = Array.isArray(p.tune) ? p.tune.slice(0, TUNE_LIMIT).reduce((t, n) => (Array.isArray(n) ? tuneAdd(t, { pitch: n[0], length: n[1] }) : t), []) : tuneOf(0); named = typeof p.named === 'string' ? p.named.slice(0, 40) : Array.isArray(p.tune) ? 'MY OWN TUNE' : TUNES[0][0]; at = 0; last = shown = null; piano.show(60); kit.left = 0; tempoOf = 0;
    },
    start() { if (!beat) { beat = true; settle(); } }, stop() { beat = singing = false; settle(); gear.letGo(); },
    letGo() { for (const q of key.values()) port?.noteOff(q); key.clear(); hush(); last = null; },
    release(c) { if (key.has(c.id)) { const p = key.get(c.id); key.delete(c.id); port?.noteOff(p); } if (c.id === 'go0' || c.id === 'go1') if (mode === 1 && shown) port?.changed(); },
    key(code, isDown) {
      const n = /^(?:Digit|Numpad)(\d)$/.exec(code);
      if (mode === 2) { const k = n ? n[1] : { NumpadAdd: '+', Equal: '+', Minus: '\u2212', NumpadSubtract: '\u2212', KeyX: '\u00d7', NumpadMultiply: '\u00d7', Slash: '\u00f7', NumpadDivide: '\u00f7', Enter: '=', NumpadEnter: '=', Period: '.', NumpadDecimal: '.', Backspace: 'DEL', Delete: 'C', KeyC: 'C' }[code]; if (k) { const i = SIGNS.indexOf(k), w = i < 0 ? null : piano.controls.find((c) => { const q = piano.place(c.pitch); return !q.black && q.i === i; }); if (w) { isDown ? kb.notes.down(code, w.pitch, 0.8) : kb.notes.up(code); } else if (isDown) type(k); return true; } }
      else if (n && +n[1] >= 1 && +n[1] <= 7) { if (isDown) { values.set('tone', n[1] - 1); kit.say('SOUND ' + n[1], TONES[n[1] - 1]); } return true; }
      const id = { Space: 'run', KeyN: 'go0', KeyM: 'go1', KeyR: 'mode', KeyX: 'rhythmNext', KeyZ: 'rhythmBefore' }[code]; if (!id) return false; if (isDown) { kit.by[id].hx = undefined; gear.press(id); } else gear.release(id); return true;
    },
    update(dt) {
      time += dt; const pos = gear.place = gear.running ? clock.place(machine) : null; if (tempoOf !== clock.bpm) { tempoOf = clock.bpm; values.set('tempo', clamp(Math.round(9 * Math.log2(clock.bpm / 120)), -9, 9) + 9); }
      const t = kit.telling, v = values.v, noise = kb.notes.held.size > 0 || key.size > 0 || (singing && pos !== null && pos * 1.0 % 2 < 1.1) || (open.size > 0 && !gear.running && time % 0.3 < 0.17);
      const s = { shut: time % 4.3 < 0.13, open: noise, bad: sums.bad, beats: pos === null ? undefined : Math.floor(pos / 4) % 4, side: String(clock.bpm), top: mode === 2 ? 'CALCULATOR' : mode === 1 ? 'RECORDING' : TONES[v.tone] };
      if (t && mode !== 2) { s.top = t.label; s.big = t.text; s.low = ''; } else if (mode === 2) { s.digits = sums.now; s.op = sums.op || ''; if (t) s.top = t.label + ' ' + t.text; } else if (v.tone === 6 && !kb.notes.held.size) { s.digits = toDigits(v); s.top = 'MY OWN SOUND'; } else { const p = [...kb.notes.held.values()].pop(); s.big = p !== undefined ? noteName(p) : RHYTHMS[v.rhythm]; s.low = p !== undefined ? '' : mode === 1 ? `${tune.length} NOTES WRITTEN DOWN` : `TUNE: ${named.toUpperCase()}`; }
      win.paint(JSON.stringify(s), (x, w, h) => paint(x, w, h, s));
      if (open.size && !gear.running && !clock.running) { quiet += dt; if (quiet > 3) { open.clear(); quiet = 0; } } else quiet = 0;
    },
  });
  let quiet = 0; gear.load(null); gear.update(0.5); return gear;
}
