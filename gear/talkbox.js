// Gear 17: the talking box. Our own design: an orange robot head with a mint face plate, two lamp eyes
// and a rubber mouth that really forms what it says. Build a word out of pieces, then play it on the keys;
// or take the mouth between two fingers and pull it from OO to EE.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, lathe, rbox, rod } from '../core/geo.js';
import { clamp, damp } from '../core/util.js';
import { CONSONANTS, NEW_GEAR, VOWELS, WORDS, spelled } from '../sound/gear/newGear.js';
import { syllableSeconds, wordOf } from '../sound/gear/talkbox.js';
import { Many, Piano, Screen, Values, face, noteName, once, printed } from './parts.js';
import { Kit, assemble, cap } from './kit.js';
import { Front, sheetOf, slope, wedge } from './front.js';
import { Extras, Keyboard } from './keyboard.js';

export const info = { id: 'talkbox', name: 'talking box', short: 'Talking box: build a word and sing it' };
const G = NEW_GEAR.talkbox, SOUNDS = G.sounds, OWN = WORDS.length, LONG = 8;
export const second = { params: SOUNDS[3].params };

const W = 1.090, PW = 1.060, PD = 0.166, LEAN = 0.36, LOW = { y: 0.066, z: 0.176 }, AT = slope(LOW, LEAN, PD), BACK = -0.215, FLAT = 0.060;
const ORANGE = '#cf6420', RUST = '#8f3d14', COCOA = '#18243a', PLATE = '#4fa9a2', INK = '#f6efdc', LIPS = '#f2842c', MINT = '#7fd3a4', PEACH = '#f7b27c', SKY = '#8cc6e6', DEEP = '#12242f', LEMON = '#efd071', ROSE = '#f0a3b4', CREAM = '#fbf0da';
const KEYS = { from: 36, count: 49, x: -0.5210, z: 0.1860, y: 0.0620, unit: 0.0262, length: 0.1000 }, KEND = KEYS.x + 29 * KEYS.unit;
const HEAD = { w: 1.060, d: 0.362, lean: 1.04, y: 0.2770, z: -0.0620 }, M = { x: -0.2900, z: 0.0330, w: 0.1260, h: 0.0560 }, EYE = { x: 0.0830, z: -0.1020, r: 0.0370 }, X0 = -0.0300, X1 = 0.5080, XM = (X0 + X1) / 2, LCD = { z: -0.1070, w: X1 - X0, d: 0.1140 }, TZ = 0.0230;

const F = new Front(G.knobs, { ink: INK, words: 0.0098, r: 0.0142 }), H0 = -0.0680, R1 = -0.0290, R2 = 0.0330, RC = -0.0160, RD = 0.0450;
F.head('IT SAYS', -0.5210, -0.3310, H0, MINT).head('THE MOUTH', -0.3190, -0.1390, H0, ROSE).head('SINGING', -0.1270, 0.1590, H0, SKY).head('ALL', 0.1710, 0.2290, H0, PEACH).head('SOUNDS', 0.2410, 0.5210, H0, LEMON);
F.choice('says', -0.4560, RC, 0.1260, { text: 'EACH KEY', short: { 'NEXT SYLLABLE': 'NEXT PIECE', 'THE WHOLE WORD': 'WHOLE WORD' } }).choice('word', -0.4560, RD, 0.1260).knob('speed', -0.3610, R1, { color: MINT, text: 'SPEED' }).knob('clear', -0.3610, R2, { color: MINT, text: 'CLEAR' });
[['vowel', 0, 0], ['size', 1, 0], ['robot', 2, 0], ['buzz', 0, 1], ['breath', 1, 1], ['chip', 2, 1, 'CHIP']].forEach(([id, i, j, text]) => F.knob(id, -0.2890 + i * 0.0600, j ? R2 : R1, { color: ROSE, ...(text ? { text } : {}) }));
F.choice('choir', -0.0800, RC, 0.0900).knob('apart', -0.0800, R2, { color: SKY }); [['slide', 0, 0], ['wobble', 1, 0], ['wobbleSpeed', 2, 0, 'FAST'], ['attack', 0, 1], ['release', 1, 1], ['touch', 2, 1]].forEach(([id, i, j, text]) => F.knob(id, 0.0070 + i * 0.0600, j ? R2 : R1, { color: SKY, ...(text ? { text } : {}) })); F.knob('tune', 0.2000, R1, { color: PEACH }).knob('volume', 0.2000, R2, { color: PEACH });

const ground = (p) => { p.x.fillStyle = COCOA; p.x.fillRect(0, 0, 4096, 4096); p.grain(7000, 'rgba(255,220,190,.03)', 'rgba(0,0,0,.08)'); };
const print = () => printed(PW, PD, (p) => { ground(p); F.print(p); for (const x of [-0.3250, -0.1330, 0.1650, 0.2350]) p.line(x, -0.0580, x, 0.0740, 'rgba(255,236,208,.25)', 0.0011); p.text('KEYS 1 TO 8', 0.2920, 0.0040, 0.0098, INK, { sp: 0.1 }); });
const VLINE = ['OO', 'OH', 'AH', 'EH', 'EE'], ZROW = { first: -0.0330, a: -0.0050, b: 0.0290, then: 0.0570, v: 0.0850, act: 0.1330 };
const headPrint = () => printed(HEAD.w - 0.030, HEAD.d - 0.024, (p) => {
  ground(p); p.field(M.x, 0, 0.446, 0.326, 0.030, PLATE); p.frame(M.x, 0, 0.430, 0.310, 0.024, 'rgba(20,50,60,.45)', 0.0016); for (const a of [-1, 1]) for (const b of [-1, 1]) { p.x.fillStyle = 'rgba(20,50,60,.55)'; p.x.beginPath(); p.x.arc(p.X(M.x + a * 0.196), p.Z(b * 0.136), p.S(0.0048), 0, 7); p.x.fill(); } p.text('PULL THE MOUTH', M.x, 0.1225, 0.0110, DEEP, { sp: 0.14 }); VLINE.forEach((t, i) => { const x = M.x + (i / 4 - 0.5) * 0.300; p.text(t, x, 0.1445, 0.0140, DEEP); if (i) p.line(x - 0.0530, 0.1445, x - 0.0220, 0.1445, 'rgba(18,36,48,.5)', 0.0011); });
  p.field(XM, ZROW.first, X1 - X0, 0.0185, 0.004, MINT); p.text('A PIECE BEGINS WITH', XM, ZROW.first, 0.0118, '#1b1210'); p.field(XM, ZROW.then, X1 - X0, 0.0185, 0.004, LEMON); p.text('AND SOUNDS LIKE', XM, ZROW.then, 0.0118, '#1b1210');
});

function shell(materials) {
  const B = new Batch(), g = new T.Group(); B.add('satin', wedge(W, LOW, AT.top, BACK), { c: ORANGE });
  const z0 = LOW.z + 0.004, z1 = 0.3020, bed = (a, b, h) => B.add('satin', rbox(b - a, h, z1 - z0, 0.006, 2), { p: [(a + b) / 2, h / 2 + 0.010, (z0 + z1) / 2], c: ORANGE }); bed(-W / 2 + 0.002, KEYS.x - 0.003, FLAT - 0.008); bed(KEND + 0.003, W / 2 - 0.002, FLAT - 0.010); bed(KEYS.x - 0.006, KEND + 0.006, 0.022);
  B.add('matte', new T.BoxGeometry(KEND - KEYS.x, 0.004, 0.010), { p: [(KEYS.x + KEND) / 2, KEYS.y + 0.001, KEYS.z - 0.004], c: LIPS }); B.add('satin', rbox(W - 0.012, 0.010, 0.016, 0.004, 2), { p: [0, 0.021, 0.3000], c: RUST }); for (const q of [-1, 1]) for (const z of [0.25, -0.16]) B.add('matte', cyl(0.020, 0.017, 0.014, 18), { p: [q * 0.48, 0.007, z], c: '#1d1418' });
  const t = AT.top.y + 0.004; B.add('satin', rbox(0.420, 0.060, 0.110, 0.012, 3), { p: [0, t + 0.026, -0.130], c: RUST }); B.build(materials, g);
  const S = new Batch(), h = new T.Group(); h.position.set(0, HEAD.y, HEAD.z); h.rotation.x = HEAD.lean; g.add(h); S.add('satin', rbox(HEAD.w, 0.070, HEAD.d, 0.022, 4), { p: [0, -0.0330, 0], c: ORANGE }); S.add('satin', rbox(HEAD.w - 0.110, 0.060, HEAD.d - 0.080, 0.024, 3), { p: [0, -0.0800, -0.010], c: RUST });
  for (const q of [-1, 1]) { S.add('metal', cyl(0.0420, 0.0420, 0.0140, 30), { p: [q * (HEAD.w / 2 + 0.006), -0.0330, 0.0100], r: [0, 0, Math.PI / 2], c: '#b9a68c' }); S.add('matte', cyl(0.0300, 0.0300, 0.0180, 26), { p: [q * (HEAD.w / 2 + 0.007), -0.0330, 0.0100], r: [0, 0, Math.PI / 2], c: COCOA }); // ears
    const x = M.x + q * EYE.x; S.add('metal', lathe([[EYE.r, 0], [EYE.r + 0.0090, 0], [EYE.r + 0.0085, 0.0070], [EYE.r + 0.0040, 0.0090], [EYE.r, 0.0070], [EYE.r, 0]], 36), { p: [x, 0.0010, EYE.z], c: '#c8b08c' }); }
  S.add('metal', rod([M.x, -0.0330, -HEAD.d / 2], [M.x, -0.0330, -HEAD.d / 2 - 0.0500], 0.0030, 8), { c: '#b9a68c' }); S.add('gloss', new T.SphereGeometry(0.0115, 18, 14), { p: [M.x, -0.0330, -HEAD.d / 2 - 0.0560], c: LIPS }); // a feeler
  S.build(materials, h); return g;
}

/** What the mouth looks like: [how wide, how open, how pursed, teeth 0..1, tongue 0..1], each 0..1. */
const LINE = [[0.34, 0.22, 1, 0, 0], [0.46, 0.60, 0.65, 0, 0.1], [0.66, 1, 0.1, 1.0, 0.7], [0.84, 0.62, 0, 1.0, 0.5], [1, 0.30, 0, 1.1, 0.2]], CLOSED = [0.62, 0, 0.1, 0, 0], REST = [0.70, 0.02, 0, 0, 0], AS = {
  M: CLOSED, B: [0.60, 0, 0.35, 0, 0], P: [0.58, 0, 0.4, 0, 0], N: [0.68, 0.18, 0, 0.8, 0.9], D: [0.70, 0.18, 0, 0.9, 0.8], T: [0.72, 0.18, 0, 1, 0.8], L: [0.66, 0.36, 0, 0.6, 1.2], R: [0.44, 0.28, 0.7, 0.4, 0.4], W: [0.26, 0.10, 1.1, 0, 0], Y: [0.92, 0.20, 0, 0.8, 0.5],
  G: [0.66, 0.34, 0, 0.4, 0.9], K: [0.68, 0.36, 0, 0.5, 0.9], S: [0.86, 0.14, 0, 1.6, 0], Z: [0.86, 0.14, 0, 1.6, 0], SH: [0.46, 0.26, 1, 1.4, 0], F: [0.70, 0.10, 0, 1.6, 0], V: [0.70, 0.10, 0, 1.6, 0],
};
const WHERE = [0.5, 0.75, 1, 0.25, 0, null, [0.74, 0.97], [0.5, 0.06]], UH = [0.56, 0.52, 0.2, 0.3, 0.3]; // VOWELS on the line OO OH AH EH EE, as in the sound
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), along = (u) => { const q = clamp(u, 0, 1) * 4, i = Math.min(3, Math.floor(q)); return mix(LINE[i], LINE[i + 1], q - i); };
/** The mouth t seconds into a syllable; q: how slowly it talks. */
function shapeOf(n, t, q) {
  const c = CONSONANTS[Math.floor(n / 10)], w = WHERE[n % 10], hold = c && c !== 'H' ? 0.085 * q + 0.03 : 0, k = clamp((t - hold) / (0.075 * q), 0, 1), s = k * k * (3 - 2 * k), v = w === null ? UH : Array.isArray(w) ? along(w[0] + (w[1] - w[0]) * clamp((t - hold - 0.07 * q) / (0.24 * q), 0, 1)) : along(w); return AS[c] ? mix(AS[c], v, s) : v;
}

/** The rubber mouth: lips as a ring that changes its shape, and what lies behind them. */
class Lips {
  constructor(parent) {
    const N = this.N = 48, R = this.R = 9, ix = []; this.pos = new Float32Array(N * R * 3); this.nor = new Float32Array(N * R * 3); this.out = Array.from({ length: R }, (_, j) => [Math.cos(j / R * Math.PI * 2), Math.sin(j / R * Math.PI * 2)]); for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = ((i + 1) % N) * R + j, a1 = i * R + (j + 1) % R, b1 = ((i + 1) % N) * R + (j + 1) % R; ix.push(a, a1, b, b, a1, b1); }
    const g = this.g = new T.BufferGeometry(); g.setIndex(ix); g.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage)); this.mat = new T.MeshStandardMaterial({ color: LIPS, roughness: 0.32, metalness: 0, emissive: '#ff8a2a', emissiveIntensity: 0 }); g.setAttribute('normal', new T.BufferAttribute(this.nor, 3).setUsage(T.DynamicDrawUsage)); const m = new T.Mesh(g, this.mat); m.frustumCulled = false; m.castShadow = true; parent.add(m);
    const K = this.K = 33, jx = []; this.in = new Float32Array(K * 6 * 3); const col = new Float32Array(K * 6 * 3), set = [['#dfe9ea', 0, 1], ['#0c1722', 2, 3], ['#5b86c9', 4, 5]]; for (const [c, a, b] of set) { const q = new T.Color(c); for (let i = 0; i < K; i++) for (const r of [a, b]) q.toArray(col, (i * 6 + r) * 3); for (let i = 0; i < K - 1; i++) { const p = i * 6 + a, p1 = i * 6 + b, n = p + 6, n1 = p1 + 6; jx.push(p, p1, n, n, p1, n1); } }
    const h = this.h = new T.BufferGeometry(); h.setIndex(jx); h.setAttribute('position', new T.BufferAttribute(this.in, 3).setUsage(T.DynamicDrawUsage)); h.setAttribute('color', new T.BufferAttribute(col, 3)); const o = new T.Mesh(h, new T.MeshBasicMaterial({ vertexColors: true, color: '#b9b0a8', side: T.DoubleSide })); o.frustumCulled = false; parent.add(o); this.was = '';
  }
  set([wide, open, purse, teeth, tongue]) {
    const key = [wide, open, purse, teeth, tongue].map((v) => v.toFixed(3)).join(); if (key === this.was) return; this.was = key; const { N, R, pos, nor, out, K } = this, w = M.w * (0.30 + 0.70 * wide), h = M.h * open * 0.94 + 0.0012, smile = 0.016 * clamp(wide - 0.45, 0, 1) * (1 - 0.6 * open);
    for (let i = 0; i < N; i++) { // around the mouth
      const a = i / N * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), corner = Math.abs(ca) ** 6, fat = (0.0115 + 0.0060 * purse) * (1 - 0.45 * corner) * (sa > 0 ? 1.14 : 1) * (sa < 0 ? 1 - 0.18 * Math.exp(-((ca / 0.16) ** 2)) : 1); let nx = ca / w, nz = sa / Math.max(h, 0.010); const l = Math.hypot(nx, nz); nx /= l; nz /= l;
      const x = M.x + ca * (w + fat * 0.3), z = M.z + sa * (h + fat * 0.55) - smile * ca * ca + smile * 0.5; for (let j = 0; j < R; j++) { const cb = out[j][0], sb = out[j][1], o = (i * R + j) * 3; pos[o] = x + nx * cb * fat; pos[o + 1] = 0.0030 + 0.0050 * purse + sb * fat * 0.92; pos[o + 2] = z + nz * cb * fat; nor[o] = nx * cb; nor[o + 1] = sb; nor[o + 2] = nz * cb; }
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
    for (let i = 0; i < K; i++) { // teeth from above, the tongue from below, dark between them
      const u = i / (K - 1) * 2 - 1, e = Math.sqrt(Math.max(0, 1 - u * u)), x = M.x + u * w, off = -smile * u * u + smile * 0.5, t = M.z - e * h + off, b = M.z + e * h + off, gap = 0.06 * Math.abs(Math.sin(u * w * 160)), up = Math.min(b, t + (0.0230 - gap * 0.03) * clamp(teeth, 0, 1.6) * e), down = Math.max(up, b - h * 0.75 * clamp(tongue, 0, 1.2) * Math.max(0, 1 - (u / 0.72) ** 2)); for (let r = 0; r < 6; r++) { const o = (i * 6 + r) * 3; this.in[o] = x; this.in[o + 1] = 0.0024 + (r < 2 ? 0.0006 : r > 3 ? 0.0004 : 0); this.in[o + 2] = r === 0 ? t : r < 3 ? up : r < 5 ? down : b; }
    }
    this.h.attributes.position.needsUpdate = true;
  }
}

export function build({ materials }) {
  const group = once('talkbox', () => shell(materials)).clone(), panel = new T.Group(), flat = new T.Group(), head = new T.Group(); group.name = info.name; panel.position.set(0, AT.y, AT.z); panel.rotation.x = LEAN; head.position.set(0, HEAD.y, HEAD.z); head.rotation.x = HEAD.lean; head.translateY(0.0026); group.add(panel, flat, head); panel.add(face(once('talkPrint', print), PW, PD, 0.88)); head.add(face(once('talkHead', headPrint), HEAD.w - 0.030, HEAD.d - 0.024, 0.88));
  const values = new Values(G.knobs), kit = new Kit('talk', { panel, group, values }), piano = new Piano(flat, { ...KEYS, glow: '#ffb27a', white: '#fbf0da', black: '#223049' }); let port = null, time = 0;
  const extras = new Extras({ kit, values, groups: [['says', 'word'], ['speed', 'clear'], ['vowel', 'size'], ['robot', 'buzz', 'chip'], ['breath'], ['choir', 'apart'], ['slide', 'wobble', 'wobbleSpeed'], ['attack', 'release'], ['touch', 'volume']] });

  // ---- what it is saying, for the mouth and the screen: the same steps as the sound ----
  const say = { list: [0], t: 9, on: false, at: 0, last: -1, piece: 0, first: 0, held: false }; let trial = null, hand = null, pull = 0;
  const word = () => wordOf(values.v), q = () => 1.75 * Math.pow(0.33, values.v.speed);
  function begin(list, first) { say.list = list; say.first = first; say.t = 0; say.on = true; }
  function sing() { const w = word(), s = values.v.says; if (s === 0) begin(null, 0); else if (s === 2) begin(w, 0); else { if (time - say.last > 0.035) { say.piece = say.at % w.length; say.at = (say.at + 1) % w.length; say.last = time; } begin([w[say.piece]], say.piece); } }
  const restart = () => { say.at = 0; say.last = -1; port?.param('again', 1); };
  function endTrial() { if (!trial) return; port?.noteOff(trial.note); for (const id of ['own', 'word', 'says', 'attack']) port?.param(id, values.v[id]); trial = null; }
  /** Say something once, whatever the keys are set to. */
  function tryOut(list, first = 0) { endTrial(); port?.param('own', list); port?.param('word', OWN); port?.param('says', 2); port?.param('attack', Math.min(0.1, values.v.attack)); trial = { note: 55, left: list.length * syllableSeconds(values.v) + 0.22, off: false }; port?.noteOn(55, 0.8); begin(list, first); }
  const stand = { x: -0.56, z: 0.68, heading: 2.86 }, rail = { y: 0.062, z: 0.340 }, kb = new Keyboard({ piano, values, presets: SOUNDS, limit: 8, stand, rail, on: (p, v) => { endTrial(); extras.on(p, v); sing(); }, off: (p) => extras.off(p) }); extras.kb = kb; for (const p of kb.presets) delete p.params.own; // a sound never takes your word away
  const mouth = (u) => { hand = u; port?.param('mouthHand', u); };

  // ---- building a word ----
  let cur = 0; const old = [], name = () => (values.v.word < OWN ? WORDS[values.v.word].name : values.v.own.map(spelled).join('')), keep = () => { old.push([values.v.word, [...values.v.own]]); if (old.length > 30) old.shift(); };
  function write(list, at = cur) { keep(); values.set('own', list.slice(0, LONG)); values.set('word', OWN); cur = clamp(at, 0, Math.min(LONG - 1, values.v.own.length)); restart(); port?.changed(); }
  function put(part, n) { const w = [...word()], had = cur < w.length ? w[cur] : 0; w[cur] = part ? Math.floor(had / 10) * 10 + n : n * 10 + had % 10; const at = cur; write(w, at); const s = w[at]; tryOut([s], at); kit.say('PIECE ' + (at + 1), spelled(s)); }
  const nextReady = (by) => { keep(); values.set('word', ((values.v.word >= OWN ? (by > 0 ? -1 : 0) : values.v.word) + by + OWN) % OWN); cur = 0; restart(); tryOut(word()); kit.say('WORD', name()); };
  const tiles = { id: 'tiles', kind: 'piano', label: 'THE WORD', tip: 'Click a piece to hear it and to change it with the buttons below. Click the empty one to add a piece', on: head, x: XM, z: TZ + LCD.z, w: LCD.w * 0.970, d: 0.0560, low: 0, h: 0.003 }, grab = { id: 'mouth', kind: 'piano', label: 'THE MOUTH', tip: 'Hold it and pull: left is OO, right is EE. It sings, or bends what you are playing (arrows left and right)', on: head, x: M.x, z: 0.0600, w: 0.330, d: 0.186, low: 0, h: 0.014 };
  const pickTile = () => { const i = clamp(Math.floor(((tiles.hx ?? 0) / tiles.w + 0.5) * LONG), 0, LONG - 1), w = word(); cur = Math.min(i, w.length); if (cur < w.length) { tryOut([w[cur]], cur); kit.say('PIECE ' + (cur + 1), spelled(w[cur])); } else kit.say('A NEW PIECE', 'PICK A SOUND BELOW'); };

  // ---- controls ----
  F.kinds(kit, { skirt: '#33445f', ridge: '#223049', mark: '#121b2b' }); const CAP = { y: 0.0056, roughness: 0.72 }, T2 = { y: 0.0080, sink: 0.0034, roughness: 0.7, on: head };
  kit.kind('small', { geo: cap(0.0820, 0.0110, 0.0300, 0.0045), words: sheetOf(0.0780, 0.0200, 54), ...CAP }).kind('letter', { geo: cap(0.0390, 0.0110, 0.0300, 0.0045), words: sheetOf(0.0340, 0.0235, 62), ...CAP }).kind('piece', { geo: cap(0.0510, 0.0110, 0.0310, 0.0045), words: sheetOf(0.0460, 0.0240, 74, 5), ...T2 }).kind('vow', { geo: cap(0.0640, 0.0110, 0.0310, 0.0045), words: sheetOf(0.0580, 0.0240, 74), ...T2 }).kind('tool', { geo: cap(0.0720, 0.0110, 0.0320, 0.0045), words: sheetOf(0.0680, 0.0210, 54), ...T2 }).kind('arrow', { geo: cap(0.0400, 0.0110, 0.0320, 0.0045), words: sheetOf(0.0350, 0.0230, 66, 2), ...T2 })
    .kind('hold', { geo: cap(0.1080, 0.0120, 0.0400, 0.0055), y: 0.0062, sink: 0.0036, roughness: 0.7, words: sheetOf(0.1000, 0.0250, 64, 2), on: flat }).kind('oct', { geo: cap(0.0520, 0.0120, 0.0400, 0.0055), y: 0.0062, sink: 0.0036, roughness: 0.7, words: sheetOf(0.0460, 0.0250, 66, 2), on: flat });
  F.controls(kit, { choice: CREAM }); { const c = kit.controls.find((b) => b.param === 'word'); c.act = (b) => { keep(); const n = OWN + 1; values.set('word', (values.v.word + (b.hx < 0 ? n - 1 : 1)) % n); cur = 0; restart(); kit.say('WORD', name()); }; }
  const here = () => { const w = word(); return cur < w.length ? w[cur] : -1; }, LOUDER = new Set(['M', 'N', 'L', 'R', 'W', 'Y']), POPS = new Set(['B', 'D', 'G', 'P', 'T', 'K']), step = (X1 - X0) / 10;
  CONSONANTS.forEach((c, i) => kit.add('piece', { id: 'cons' + i, label: c || 'NOTHING BEFORE IT', tip: c ? `The piece begins with ${c}` : 'The piece begins with its vowel', text: c || '\u2013', x: X0 + step * ((i % 10) + 0.5), z: i < 10 ? ZROW.a : ZROW.b, w: step, d: 0.0330, tint: () => (here() >= 0 && Math.floor(here() / 10) === i ? '#ffffff' : !c ? '#d9ccb4' : LOUDER.has(c) ? '#a9dcb9' : POPS.has(c) ? '#f3b58a' : '#a6cfe6'), lit: () => (here() >= 0 && Math.floor(here() / 10) === i ? 0.8 : 0), act: () => put(0, i) }));
  kit.add('piece', { id: 'delete', label: 'TAKE OUT', tip: 'Takes the chosen piece out of the word (Backspace)', text: 'OUT', x: X0 + step * 9.5, z: ZROW.b, w: step, d: 0.0330, color: '#e88a7a', act: () => { const w = [...word()], i = Math.min(cur, w.length - 1); if (w.length < 2) { kit.say('TAKE OUT', 'ONE PIECE MUST STAY'); return; } w.splice(i, 1); write(w, Math.min(i, w.length - 1)); kit.say('THE WORD', name()); } });
  VOWELS.forEach((v, i) => kit.add('vow', { id: 'vow' + i, label: v, tip: `The piece sounds like ${v}`, text: v, x: X0 + (X1 - X0) / 8 * (i + 0.5), z: ZROW.v, w: (X1 - X0) / 8, d: 0.0330, tint: () => (here() >= 0 && here() % 10 === i ? '#ffffff' : '#f1d989'), lit: () => (here() >= 0 && here() % 10 === i ? 0.8 : 0), act: () => put(1, i) }));
  const Z = { z: ZROW.act, d: 0.0340 }, tool = (id, label, tip, text, x, color, act) => kit.add('tool', { id, label, tip, text, x, ...Z, w: 0.0750, color, act });
  tool('sayit', 'SAY IT', 'Says the whole word once (Enter)', 'SAY IT', 0.0080, MINT, () => { tryOut(word()); kit.say('IT SAYS', name()); }); kit.add('arrow', { id: 'wordBefore', label: 'WORD BEFORE', tip: 'The ready-made word before this one', text: '\u25C0', x: 0.0690, ...Z, w: 0.0420, color: CREAM, act: () => nextReady(-1) }); kit.add('arrow', { id: 'wordNext', label: 'NEXT WORD', tip: 'The next ready-made word', text: '\u25B6', x: 0.1110, ...Z, w: 0.0420, color: CREAM, act: () => nextReady(1) });
  tool('made', 'MAKE ONE UP', 'Makes up a word nobody has said before', 'MAKE UP', 0.1730, ROSE, () => { const r = Math.random, n = 2 + Math.floor(r() * 3); write(Array.from({ length: n }, () => Math.floor(r() * CONSONANTS.length) * 10 + Math.floor(r() * 8)), 0); tryOut(word()); kit.say('A NEW WORD', name()); });
  tool('newword', 'NEW WORD', 'Starts an empty word: pick its first piece', 'NEW', 0.2485, CREAM, () => { write([Math.floor(Math.random() * 8)], 0); kit.say('A NEW WORD', 'PICK ITS SOUNDS'); }); tool('undo', 'UNDO', 'Takes the last change to the word back, many steps', 'UNDO', 0.3240, CREAM, () => { const u = old.pop(); if (!u) { kit.say('UNDO', 'NOTHING LEFT'); return; } values.set('own', u[1]); values.set('word', u[0]); cur = Math.min(cur, word().length); restart(); kit.say('UNDO', name()); });
  tool('twist', 'TURN AROUND', 'The same pieces the other way round', 'TURN', 0.3995, CREAM, () => { write([...word()].reverse(), 0); tryOut(word()); kit.say('TURNED AROUND', name()); }); tool('again', 'FROM THE START', 'The next key begins with the first piece of the word again', 'RESTART', 0.4750, CREAM, () => { restart(); kit.say('THE NEXT KEY', spelled(word()[0])); });
  const E = extras.controls(), S1 = { z: -0.0290, d: 0.0320 }, S2 = { z: 0.0270, d: 0.0320 }; kit.add('letter', { ...E.before, x: 0.2720, ...S1, w: 0.0410, color: LEMON }); kit.add('letter', { ...E.next, x: 0.3130, ...S1, w: 0.0410, color: LEMON }); kit.add('small', { ...E.surprise, x: 0.4240, ...S1, w: 0.0840, color: ROSE }); kit.add('small', { ...E.back, x: 0.4240, ...S2, w: 0.0840, color: CREAM });
  const Hz = { z: 0.2420, d: 0.0440, base: FLAT - 0.0006 }; kit.add('hold', { ...E.hold, x: 0.3200, ...Hz, w: 0.1100, tint: () => (extras.hold ? '#ffc48a' : CREAM) });
  ['-', '+'].forEach((t, i) => kit.add('oct', { id: i ? 'up' : 'down', label: i ? 'KEYS HIGHER' : 'KEYS LOWER', tip: 'Moves the letters to higher or lower keys (Z and X)', text: i ? '\u25B6' : '\u25C0', x: 0.4210 + i * 0.0590, ...Hz, w: 0.0540, color: SKY, act: () => { piano.show(clamp(piano.base + (i ? 12 : -12), 36, 60)); kit.say('THE LETTERS', noteName(piano.base) + ' TO ' + noteName(piano.base + 17)); } }));
  kit.done(); kit.more([...piano.controls, tiles, grab]);

  // ---- the face ----
  const lips = new Lips(head), eyes = new Many(head, once('talkEye', () => lathe([[0, 0.0140], [EYE.r * 0.5, 0.0120], [EYE.r * 0.86, 0.0060], [EYE.r, 0]].reverse(), 30)), 2, { roughness: 0.25, cast: false }), balls = new Many(head, once('talkBall', () => new T.SphereGeometry(1, 20, 14)), 4, { glow: true, roughness: 0.2, cast: false }), marker = new Many(head, once('talkMark', () => cyl(0.0060, 0.0060, 0.0040, 18)), 1, { glow: true });
  for (let i = 0; i < 2; i++) { eyes.color(i, '#ffe9a8'); balls.color(i, '#12324a'); balls.color(i + 2, '#ffffff'); } marker.color(0, '#ffb27a'); const look = [0, 0], shape = [...REST]; let blink = 2.5, lid = 1, bright = 0, wide = 0;
  const lcd = new Screen(head, LCD.w, LCD.d, { px: 2000, color: '#ffbd7c', back: '#0c1420', bright: 1.4 }); lcd.mesh.position.set(XM, 0.0014, LCD.z);
  function draw(x, W2, H, s) {
    const line = (t, a, b, h, al, c, w) => { let z = h * H; x.fillStyle = c; x.textAlign = al; x.textBaseline = 'middle'; do { x.font = `700 ${z}px "Trebuchet MS", sans-serif`; z *= 0.95; } while (x.measureText(t).width > W2 * w && z > 8); x.fillText(t, a * W2, b * H); };
    if (s.tell) { line(s.tell.label, 0.02, 0.24, 0.20, 'left', '#ffbd7c', 0.42); line(s.tell.text, 0.98, 0.24, 0.27, 'right', '#ffffff', 0.52); } else { line(s.name, 0.02, 0.24, 0.27, 'left', '#ffffff', 0.50); line(s.sound, 0.98, 0.24, 0.17, 'right', '#ffbd7c', 0.44); }
    const w = 0.970 / LONG, y = 0.455, h = 0.485; for (let i = 0; i < LONG; i++) { const a = (0.015 + i * w + 0.004) * W2, b = y * H, c = (w - 0.008) * W2, d = h * H, t = s.list[i], on = s.now === i, sel = s.cur === i; if (t === undefined && i > s.list.length) continue; x.beginPath(); x.roundRect(a, b, c, d, 14); x.fillStyle = on ? '#ffbd7c' : t === undefined ? 'rgba(255,189,124,.08)' : 'rgba(255,189,124,.22)'; x.fill(); if (sel) { x.lineWidth = 6; x.strokeStyle = '#ffffff'; x.stroke(); } line(t === undefined ? '+' : spelled(t), 0.015 + (i + 0.5) * w, y + h * 0.53, 0.27, 'center', on ? '#0c1420' : '#ffe9cf', w - 0.022); }
  }
  function live(dt) {
    say.t += dt; const singing = extras.down.size + extras.ringing.size > 0 || (trial && !trial.off) || grab.held; if (!singing) say.on = false; const v = values.v; let to = REST, now = -1;
    if (say.on) { if (hand !== null) to = along(hand); else if (!say.list) to = along(v.vowel); else { const sec = syllableSeconds(v), i = Math.min(say.list.length - 1, Math.floor(say.t / sec)), t = say.t - i * sec; to = shapeOf(say.list[i], t, q()); now = say.first + i; if (word()[now] === undefined) now = -1; } if (v.wobble > 0.02 && say.t > 0.3) to = mix(to, REST, 0.10 * v.wobble * (1 + Math.sin(time * (18 + 26 * v.wobbleSpeed)))); }
    const fast = say.on ? 34 : 9; for (let i = 0; i < 5; i++) shape[i] = damp(shape[i], to[i], fast, dt); lips.set(shape); bright = damp(bright, say.on ? 0.22 : 0, 12, dt); lips.mat.emissiveIntensity = bright;
    const keys = [...extras.down], k = keys.length ? piano.place(keys[keys.length - 1]) : null, tx = grab.held ? clamp((grab.hx || 0) / 0.16, -1, 1) : k ? clamp((k.x + 0.14) / 0.42, -1, 1) : 0.6 * Math.sin(time * 0.37), tz = k ? 0.8 : grab.held ? 1 : 0.25 * Math.sin(time * 0.61); look[0] = damp(look[0], tx, 9, dt); look[1] = damp(look[1], tz, 9, dt); blink -= dt; if (blink < 0) blink = 2 + Math.random() * 4; const closed = blink < 0.13 ? 0.08 : 1; lid = damp(lid, closed, 40, dt); wide = damp(wide, say.on ? 0.10 : 0, 10, dt);
    for (let i = 0; i < 2; i++) { const x = M.x + (i ? 1 : -1) * EYE.x; eyes.put(i, x, 0.0010, EYE.z, 0, 1, 1, lid); const px = x + look[0] * 0.0125, pz = EYE.z + look[1] * 0.0110 * lid, r = 0.0135 * (1 + wide); balls.put(i, px, 0.0115, pz, 0, r, 0.0040, r * lid); balls.put(i + 2, px - 0.0045, 0.0154, pz - 0.0050 * lid, 0, 0.0036, 0.0010, 0.0036 * lid); }
    const u = hand !== null ? hand : v.vowel, on = hand !== null || v.says === 0; marker.put(0, M.x + (u - 0.5) * 0.300, 0.0020, 0.1600); marker.glow(0, on ? 1.2 : 0.05, 14, dt); const t = kit.telling, r = kb.current(), s = { tell: t && { label: t.label, text: t.text }, name: name(), sound: r >= 0 ? SOUNDS[r].name.toUpperCase() : 'YOUR OWN SOUND', list: word(), now, cur }; lcd.paint(JSON.stringify(s), (x, a, b) => draw(x, a, b, s));
  }
  const eye = new T.Vector3(), follow = (c) => { eye.set(c.x + (c.hx || 0), 0, c.z + (c.hz || 0)).applyMatrix4(head.matrix); kb.hands.eyes = [eye.x, eye.y, eye.z]; kb.hands.quiet = 0; };

  let own = false; // the mouth sings a note of its own while it is pulled and no key is down
  const gear = assemble(kit, {
    info, sound: 'talkbox', group, kb, piano, stand, rail, tall: 0.46, camera: { eye: [0.300, 1.120, 1.270], look: [-0.006, 0.190, 0.030], fov: 30.5 },
    hint: 'A to \' and W to P: play. Pull the mouth, or arrows left and right. Click a piece of the word to change it. Enter: say it. Z X: octave. 1-8: sounds. Space: hold. Esc: walk away',
    plug(p) { port = values.port = kb.port = extras.port = p; }, data: () => ({ params: values.all(), pattern: { ...extras.data() } }),
    load(d) { gear.stop(); values.load(d?.params ?? SOUNDS[0].params); values.v.own = values.v.own.map(Math.round).map((n) => (n % 10 < 8 ? n : n - n % 10)); extras.load(d?.pattern); cur = 0; old.length = 0; say.at = 0; say.on = false; piano.show(48); kit.left = 0; },
    press(c) { if (c.on === head) { c.eyes = true; follow({ x: c.x, z: c.z }); } if (c === tiles) { pickTile(); return true; } if (c === grab) { endTrial(); if (!extras.down.size && !extras.ringing.size) { own = true; port?.noteOn(55, 0.75); begin(null, 0); } return true; } }, release(c) { if (c === grab) { mouth(null); if (own) { own = false; port?.noteOff(55); } } }, turn(c) { if (c === tiles || c === grab) return true; },
    letGo() { endTrial(); if (own) { own = false; port?.noteOff(55); } if (hand !== null) mouth(null); pull = 0; grab.held = tiles.held = false; extras.letGo(); },
    key(code, down) {
      const n = /^Digit([1-8])$/.exec(code); if (n) { if (down) { extras.choose(n[1] - 1); restart(); kit.say('SOUND ' + n[1], SOUNDS[n[1] - 1].name.toUpperCase()); } return true; }
      if (code === 'ArrowLeft' || code === 'ArrowRight') { const d = code === 'ArrowLeft' ? -1 : 1; if (down) { pull = d; if (hand === null) hand = 0.5; } else if (pull === d) { pull = 0; mouth(null); } return true; }
      const id = { KeyZ: 'down', KeyX: 'up', Space: 'hold', Enter: 'sayit', Backspace: 'delete' }[code]; if (!id) return false; down ? gear.press(id) : gear.release(id); return true;
    },
    update(dt) {
      time += dt; if (trial) { trial.left -= dt; if (!trial.off && trial.left <= 0) { trial.off = true; port?.noteOff(trial.note); trial.left = 0.30; } else if (trial.off && trial.left <= 0) endTrial(); }
      if (grab.held && grab.hx !== undefined) { const u = clamp(grab.hx / 0.300 + 0.5, 0, 1); if (hand === null || Math.abs(u - hand) > 0.004) mouth(u); follow(grab); } else if (pull) mouth(clamp((hand ?? 0.5) + pull * dt * 2.6, 0, 1)); live(dt);
    },
  });
  gear.load(null); gear.update(0.5); return gear;
}
