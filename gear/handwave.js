// Gear 10: the air singer. Our own design: a long, low burgundy lacquer case with brass edges, a flat
// copper coil on the left and a brass rod with a glass ball on the right. Nothing is touched: hold
// the mouse in the air between them and wave. Lines of light show where the notes are.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, lathe, rbox, rod, tube } from '../core/geo.js';
import { canvas, glowTex, toTex } from '../core/textures.js';
import { TAU, clamp, damp } from '../core/util.js';
import { NEW_GEAR, SCALES } from '../sound/gear/newGear.js';
import { handNote } from '../sound/gear/handwave.js';
import { Many, Notes, PIANO_CODES, Screen, Values, face, noteName, once, printed } from './parts.js';
import { Kit, assemble, cap } from './kit.js';
import { Front, sheetOf, wedge } from './front.js';
import { Extras, Shelf } from './keyboard.js';
import { BAR } from './steps.js';

export const info = { id: 'handwave', name: 'air singer', short: 'Air singer: play it without touching' };
const G = NEW_GEAR.handwave, SOUNDS = G.sounds;
export const second = { params: SOUNDS[2].params };

const W = 1.040, PW = 0.988, PD = 0.226, LEAN = 0.42, LOW = { y: 0.040, z: 0.262 }, WINE = '#4a0d1a', BRASS = '#c79a4e', INK = '#f6e6cc', NIGHT = '#241016';
const TOP = { y: LOW.y + Math.sin(LEAN) * PD, z: LOW.z - Math.cos(LEAN) * PD }, SHELF = { y: TOP.y + 0.004, z: TOP.z - 0.112 };
const AIR = { x: 0.030, y: 0.368, z: -0.045, w: 0.660, d: 0.360, lean: 1.30 }, ROD = { x: 0.448, z: -0.060, top: 0.560 }, COIL = { x: -0.420, z: -0.050, y: 0.176 };
const LONG = BAR * 2, FINE = 4, POINTS = LONG * FINE; // the loop: two bars, four points for every step
const HUE = { voice: '#f0b8a4', hands: '#e9cf8a', help: '#a9d8c2', wobble: '#b9c4ee', all: '#efe3d0' };

const vx = (i) => -0.4505 + i * 0.0715, F = new Front(G.knobs, { ink: INK, words: 0.0098, r: 0.0142 });
F.head('VOICE', -0.4880, -0.1290, -0.0985, HUE.voice).head('HANDS', -0.1170, 0.0560, -0.0985, HUE.hands).head('PITCH HELP', 0.0680, 0.2410, -0.0985, HUE.help).head('WOBBLE', 0.2530, 0.4010, -0.0985, HUE.wobble).head('ALL', 0.4130, 0.4880, -0.0985, HUE.all);
['mouth', 'bright', 'below', 'breath'].forEach((id, i) => F.knob(id, vx(i), -0.0230, { color: HUE.voice, text: id === 'below' ? 'DEEPER' : undefined, ...(id === 'below' ? {} : { text: G.knobs.find((k) => k.id === id).label }) }));
F.choice('singers', vx(4), -0.0150, 0.0640, { on: HUE.voice });
F.choice('low', -0.0740, -0.0520, 0.0800, { text: 'LOWEST' }).choice('reach', 0.0130, -0.0520, 0.0820, { short: { '1 OCTAVE': '1 OCT.', '2 OCTAVES': '2 OCT.', '3 OCTAVES': '3 OCT.', '4 OCTAVES': '4 OCT.' } });
F.knob('slide', -0.0740, -0.0080, { color: HUE.hands }).knob('swell', 0.0130, -0.0080, { color: HUE.hands });
F.choice('help', 0.1545, -0.0520, 0.1660, { text: 'HOW MUCH', short: { 'ONLY RIGHT NOTES': 'ONLY RIGHT ONES' } }).choice('scale', 0.1220, 0.0000, 0.1010, {}).choice('key', 0.2085, 0.0000, 0.0600, {});
F.knob('wobble', 0.2760, -0.0600, { text: 'DEPTH', color: HUE.wobble }).knob('wobbleSpeed', 0.3270, -0.0600, { text: 'SPEED', color: HUE.wobble }).knob('wobbleWait', 0.3780, -0.0600, { text: 'WAIT', color: HUE.wobble });
F.knob('warm', 0.4505, -0.0600).knob('tune', 0.4505, -0.0030).knob('volume', 0.4505, 0.0540);
const ZL = 0.0800;

const print = () => printed(PW, PD, (p) => {
  p.x.fillStyle = NIGHT; p.x.fillRect(0, 0, 4096, 4096); p.grain(8000, 'rgba(255,220,210,.03)', 'rgba(0,0,0,.10)'); p.frame(0, 0, PW - 0.008, PD - 0.008, 0.007, 'rgba(199,154,78,.75)', 0.0013);
  F.print(p); for (const x of [-0.1230, 0.0620, 0.2470, 0.4070]) p.line(x, -0.1070, x, 0.0270, 'rgba(246,230,204,.28)', 0.0012);
  p.line(-0.4800, 0.0390, 0.4000, 0.0390, 'rgba(246,230,204,.28)', 0.0012);
  p.text('SHAKE', 0.3270, 0.0300, 0.0098, INK, { sp: 0.1 }); p.text('\u25BC   \u25B2', 0.3270, -0.0190, 0.0075, 'rgba(246,230,204,.65)');
  p.text('SOUND', -0.4470, 0.0550, 0.0098, INK); p.text('YOUR WAVES, AGAIN AND AGAIN', 0.2080, 0.0550, 0.0098, INK, { sp: 0.3 });
});

function shell(materials) {
  const B = new Batch(), g = new T.Group(), f = LOW.z + 0.012, b = SHELF.z, t = SHELF.y; B.add('gloss', wedge(W, LOW, TOP, b), { c: WINE });
  for (const q of [-1, 1]) B.add('metal', tube([[q * (W / 2 + 0.002), 0.026, f - 0.010], [q * (W / 2 + 0.002), LOW.y + 0.002, f - 0.012], [q * (W / 2 + 0.002), TOP.y + 0.002, TOP.z], [q * (W / 2 + 0.002), t + 0.002, b + 0.030]], 0.0042, 40, 8), { c: BRASS });
  B.add('metal', rod([-W / 2 + 0.010, 0.030, f + 0.004], [W / 2 - 0.010, 0.030, f + 0.004], 0.0032, 8), { c: BRASS });
  B.add('wood', rbox(W - 0.070, 0.0040, 0.080, 0.0018), { p: [0, t + 0.0030, (TOP.z + b) / 2 - 0.002], c: '#7a4a30' });
  for (const x of [-1, 1]) for (const z of [f - 0.040, b + 0.035]) B.add('matte', cyl(0.017, 0.015, 0.014, 16), { p: [x * (W / 2 - 0.060), 0.007, z], c: '#160d0c' });
  // right: a brass foot and rod; left: three brass legs that carry the coil
  B.add('metal', lathe([[0, 0], [0.034, 0], [0.034, 0.006], [0.020, 0.012], [0.013, 0.026], [0.010, 0.040], [0, 0.040]], 28), { p: [ROD.x, t + 0.004, ROD.z], c: BRASS }); B.add('metal', cyl(0.0062, 0.0062, ROD.top - t - 0.03, 14), { p: [ROD.x, (ROD.top + t) / 2, ROD.z], c: '#dcb469' });
  for (const y of [0.30, 0.42]) B.add('metal', lathe([[0, -0.007], [0.0105, -0.005], [0.0125, 0], [0.0105, 0.005], [0, 0.007]], 20), { p: [ROD.x, y, ROD.z], c: BRASS });
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; B.add('metal', rod([COIL.x + Math.cos(a) * 0.026, t + 0.003, COIL.z + Math.sin(a) * 0.026], [COIL.x + Math.cos(a) * 0.050, COIL.y - 0.002, COIL.z + Math.sin(a) * 0.050], 0.0036, 8), { c: BRASS }); }
  B.add('metal', lathe([[0, 0], [0.036, 0], [0.036, 0.004], [0.026, 0.008], [0, 0.008]], 28), { p: [COIL.x, t + 0.003, COIL.z], c: BRASS });
  B.build(materials, g); return g;
}
const coilGeo = () => { const pts = []; for (let i = 0; i <= 150; i++) { const a = i / 150 * TAU * 4.6, r = 0.012 + 0.066 * i / 150; pts.push([Math.cos(a) * r, 0, Math.sin(a) * r]); } return tube(pts, 0.0042, 300, 8); };

/** The notes between far away and close, and which one a hand is at: { hand: exact pitch, note: what is heard, right: the nearest right one }. */
function notesOf(v) {
  const from = handNote(v, 0).hand, span = handNote(v, 1).hand - from, set = SCALES[v.scale], list = []; for (let n = Math.ceil(from); n <= from + span; n++) if (set.includes(((n - v.key) % 12 + 12) % 12)) list.push(n);
  return { from, span, list, at: (u) => handNote(v, u) };
}

/** Two hands in the air: the right one at the point of light, the left one over the coil, and both never quite still. */
class AirHands {
  constructor(home) { this.time = 0; this.L = { p: [...home.L], v: [0, 0, 0] }; this.R = { p: [...home.R], v: [0, 0, 0] }; this.home = home; this.eyes = [0, 0.2, 0]; this.touch = 0; this.at = null; }
  poke(p) { this.touch = 0.9; this.at = p; } near(p) { this.poke(p); } note() {} off() {} all() {}
  spring(h, to, w, dt) { for (let i = 0; i < 3; i++) { const d = h.p[i] - to[i], j = h.v[i] + w * d, e = Math.exp(-w * dt); h.p[i] = to[i] + (d + j * dt) * e; h.v[i] = (h.v[i] - w * j * dt) * e; } }
  /** dot: [x, y, z] of the light or null; loud 0..1; shiver: how far and how fast the pitch hand trembles */
  update(dt, dot, loud, shiver) {
    this.time += dt; this.touch = Math.max(0, this.touch - dt); const t = this.time, { L, R, home } = this, busy = this.touch > 0 && this.at;
    const left = busy && this.at[0] < 0, right = busy && this.at[0] >= 0, over = (a) => [a[0], a[1] + 0.050, a[2] + 0.050], sway = (k) => Math.sin(t * 1.3 + k) * 0.007;
    this.spring(R, right ? over(this.at) : dot ? [dot[0] - 0.032, dot[1] - 0.052, dot[2] + 0.050] : home.R, dot ? 17 : 7, dt); this.spring(L, left ? over(this.at) : [COIL.x + 0.004, dot ? COIL.y + 0.062 + 0.150 * loud : home.L[1], COIL.z + 0.030], dot ? 15 : 7, dt);
    const eye = busy ? this.at : dot || [0.02, 0.16, 0.05]; for (let i = 0; i < 3; i++) this.eyes[i] = damp(this.eyes[i], eye[i], 7, dt);
    const wave = (k, a) => [0, 1, 2].map((f) => (0.5 + 0.5 * Math.sin(t * 2.4 + f * 1.1 + k)) * a), tr = shiver ? Math.sin(t * shiver[1]) * shiver[0] : 0, tilt = clamp(R.v[0] * 0.5, -0.35, 0.35);
    return {
      L: { p: [L.p[0] + sway(1), L.p[1] + sway(2.2), L.p[2]], dir: [0.12, -0.10 + 0.05 * Math.sin(t * 1.1), -0.98], palm: [0.06, -0.99, 0.09], curl: 0.10, spread: 0.22, press: wave(0, 0.75), own: true },
      R: { p: [R.p[0] + tr + sway(0) * 0.5, R.p[1] + sway(3) * 0.6, R.p[2]], dir: right ? [0.30, -0.45, -0.84] : [0.42 + tilt, 0.52, -0.74], palm: right ? [0, -0.88, 0.47] : [0.52, -0.80, -0.27], curl: right ? 0.45 : 0.24, spread: 0.18, press: wave(2, dot ? 0.7 : 0.45), own: true },
      look: this.eyes,
    };
  }
}

export function build({ materials, clock }) {
  const group = once('handwave', () => shell(materials)).clone(), panel = new T.Group(), air = new T.Group(); group.name = info.name;
  panel.position.set(0, (LOW.y + TOP.y) / 2 + 0.0066, (LOW.z + TOP.z) / 2 + 0.0030); panel.rotation.x = LEAN; air.position.set(AIR.x, AIR.y, AIR.z); air.rotation.x = AIR.lean; group.add(panel, air); panel.add(face(once('wavePrint', print), PW, PD, 0.9));
  const values = new Values(G.knobs), kit = new Kit('wave', { panel, group, values }); let port = null, time = 0;
  const shelf = new Shelf({ values, presets: SOUNDS, limit: 12 }), extras = new Extras({ kit, values, groups: [['voice', 'mouth', 'bright', 'below', 'breath', 'singers', 'volume', 'warm'], ['low', 'reach'], ['slide', 'swell'], ['wobble', 'wobbleSpeed', 'wobbleWait']] }); extras.kb = shelf;

  // ---- what is being played: the mouse in the air, the letters, or the loop ----
  const now = { p: 0.4, l: 0, on: false }, sent = { p: -1, l: -1 }; let over = null, floating = false, base = 48, shaking = 0;
  const sky = { id: 'air', kind: 'piano', label: 'THE AIR', tip: 'Hold the mouse button here and wave: right is higher, up is louder', on: air, x: 0, z: 0, w: AIR.w, d: AIR.d, low: -0.004, h: 0.004 };
  const point = () => { now.p = clamp(sky.hx / AIR.w + 0.5, 0, 1); now.l = clamp(0.06 + 0.98 * (0.5 - sky.hz / AIR.d), 0, 1); };
  const tell = (p, l, t) => { port?.param('pitchHand', p, t); port?.param('loudHand', l, t); };
  const notes = new Notes((p, v) => port?.noteOn(p, v), (p) => port?.noteOff(p)); let letters = null; // the last letter key: where its note is

  // ---- the loop: two bars of waving, kept as two lists of numbers 0..99 ----
  const loop = { state: 'off', p: null, l: null, fresh: null, got: 0, first: 0 }; // off, ready (counts in), rec, play
  const machine = { forget() { if (loop.state === 'play') { port?.unqueue(); quiet(); } },  // the song jumped: nothing of the old place plays on
    play(step, t, len, count) {
    if (loop.state === 'ready' && count >= loop.first) { loop.state = 'rec'; loop.fresh = { p: new Array(POINTS).fill(40), l: new Array(POINTS).fill(0) }; loop.got = 0; }
    if (loop.state !== 'play' || sky.held || floating) return; const at = ((count - loop.first) % LONG + LONG) % LONG * FINE; for (let k = 0; k < FINE; k++) tell(loop.p[at + k] / 99, loop.l[at + k] / 99, t + k * len / FINE);
  } };
  const place = () => { const q = clock.place(machine); return q === null ? null : q - (clock.machines.get(machine) || 0) - loop.first; };
  function halt() { loop.fresh = null; if (loop.state !== 'off') { loop.state = 'off'; clock.stop(machine); port?.unqueue(); quiet(); } }
  const quiet = () => { sent.l = -1; if (!sky.held && !floating) { now.l = 0; now.on = false; } };
  function record() { if (loop.state === 'rec' || loop.state === 'ready') { halt(); kit.say('RECORD', 'STOPPED'); return; } halt(); loop.first = clock.running ? 0 : BAR; loop.state = 'ready'; clock.start(machine); kit.say('RECORD', 'GET READY'); }
  function again() { if (loop.state === 'play') { halt(); kit.say('YOUR WAVES', 'STOPPED'); return; } if (!loop.p) { kit.say('YOUR WAVES', 'RECORD FIRST'); return; } halt(); loop.first = 0; loop.state = 'play'; clock.start(machine); kit.say('YOUR WAVES', 'AGAIN AND AGAIN'); }

  // ---- controls ----
  F.kinds(kit, { skirt: '#3a1c22', ridge: '#24100f', mark: '#2a1210' });
  kit.kind('voice', { geo: cap(0.0680, 0.0110, 0.0270, 0.0045), y: 0.0056, roughness: 0.72, words: sheetOf(0.0640, 0.0195, 56) }).kind('arrow', { geo: cap(0.0340, 0.0110, 0.0290, 0.0045), y: 0.0056, roughness: 0.72, words: sheetOf(0.0280, 0.0220, 58) })
    .kind('do', { geo: cap(0.0720, 0.0110, 0.0290, 0.0045), y: 0.0056, roughness: 0.72, words: sheetOf(0.0680, 0.0200, 50) }).kind('slide', { look: 'fader', geo: cap(0.0200, 0.0120, 0.0300, 0.0040), y: 0.0066, roughness: 0.6 });
  F.controls(kit, { knob: '#f8ecd6', choice: '#f2e4c8' });
  const V = values.k.get('voice'); V.steps.forEach((t, i) => kit.add('voice', { id: 'voice' + i, param: 'voice', value: i, plain: V.steps, label: t, tip: ['A pure, simple tone', 'Somebody singing', 'A bowed string', 'A reed, like an old clarinet', 'A wet finger on a glass'][i], text: t, x: vx(i), z: -0.0630, w: 0.0700, d: 0.0290, tint: () => (values.v.voice === i ? '#ff9d86' : '#f2e4c8'), lit: () => (values.v.voice === i ? 0.7 : 0) }));
  kit.add('slide', { id: 'shake', label: 'SHAKE', name: 'SHAKE', tip: 'Drag it up and down for a quick shake of the pitch. It goes back by itself (keys Z and X)', x: 0.3270, z: 0.0045, w: 0.0400, d: 0.0420, h: 0.0140, travel: 0.0140, spring: true, bend: (b) => { shaking = b; port?.param('shake', b); }, color: HUE.wobble });
  const x = extras.controls(), D = { z: ZL, w: 0.0740, d: 0.0310 };
  kit.add('arrow', { ...x.before, x: -0.4650, z: ZL, w: 0.0360, d: 0.0310, color: '#f2e4c8' }); kit.add('arrow', { ...x.next, x: -0.4290, z: ZL, w: 0.0360, d: 0.0310, color: '#f2e4c8' });
  kit.add('do', { id: 'hold', label: 'HOLD', tip: 'It sings on without the mouse button: just move the mouse through the air (space bar)', text: 'HOLD', x: -0.1510, ...D, act: () => { extras.hold = !extras.hold; if (!extras.hold) drop(); kit.say('HOLD', extras.hold ? 'JUST MOVE THE MOUSE' : 'OFF'); port?.changed(); }, tint: () => (extras.hold ? '#ffc98a' : '#d9cdb6'), lit: () => (extras.hold ? 0.8 : 0) });
  kit.add('do', { ...x.surprise, x: -0.0750, ...D, color: '#f0a9bd' }); kit.add('do', { ...x.back, x: 0.0010, ...D, color: '#d9cdb6' });
  kit.add('do', { id: 'record', label: 'RECORD', tip: 'Remembers two bars of your waving and plays them on. Counts in four beats first (Enter)', texts: ['RECORD', 'READY...', 'STOP'], says: () => ({ ready: 'READY...', rec: 'STOP' }[loop.state] || 'RECORD'), x: 0.1310, ...D, act: record, tint: () => '#ff8f78', lit: () => (loop.state === 'ready' ? (time * 3.2 % 1 < 0.5 ? 1.2 : 0) : loop.state === 'rec' ? 1.2 : 0) });
  kit.add('do', { id: 'again', label: 'PLAY AGAIN', tip: 'Plays your waving round and round, in time with everything else', texts: ['PLAY', 'STOP', 'WAIT'], says: () => (loop.state === 'play' ? (place() === null ? 'WAIT' : 'STOP') : 'PLAY'), x: 0.2070, ...D, act: again, tint: () => (loop.p ? '#a9e0b8' : '#98907f'), lit: () => (loop.state === 'play' ? 0.7 : 0) });
  kit.add('do', { id: 'forget', label: 'FORGET', tip: 'Throws the recorded waving away', text: 'FORGET', x: 0.2830, ...D, act: () => { halt(); const had = !!loop.p; loop.p = loop.l = null; kit.say('YOUR WAVES', had ? 'GONE' : 'NOTHING YET'); port?.changed(); }, tint: () => (loop.p ? '#d9cdb6' : '#98907f') });
  kit.done(); kit.more([sky]);
  const drop = () => { floating = false; if (!sky.held) { now.l = 0; now.on = false; } };

  // ---- the air: lines where the notes are, a light at your hand with a tail ----
  const sheet = canvas(1400, 760), tex = toTex(sheet, { repeat: false }), lines = new T.Mesh(new T.PlaneGeometry(AIR.w, AIR.d).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: new T.Color(2.3, 2.3, 2.3) })); air.add(lines); let drawn = '', map = null;
  function sketch() {
    const v = values.v, key = [v.low, v.reach, v.scale, v.key, v.help, v.tune].join(); if (key === drawn) return; drawn = key; map = notesOf(v);
    const c = sheet.getContext('2d'), Wd = sheet.width, H = sheet.height, gap = Wd / map.span * 1.7; c.clearRect(0, 0, Wd, H); c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const n of map.list) {
      const a = 14 + (n - map.from) / map.span * (Wd - 28), home = (n - v.key) % 12 === 0, g = c.createLinearGradient(0, 0, 0, H), k = home ? 0.95 : v.help ? 0.42 : 0.26; g.addColorStop(0, `rgba(255,214,150,0)`); g.addColorStop(0.22, `rgba(255,${home ? 190 : 214},${home ? 110 : 170},${k})`); g.addColorStop(0.86, `rgba(255,${home ? 170 : 200},${home ? 90 : 150},${k})`); g.addColorStop(0.90, 'rgba(255,200,140,0)');
      c.fillStyle = g; c.fillRect(a - (home ? 2.5 : 1.4), 0, home ? 5 : 2.8, H); if (!home && gap < 40) continue;
      c.fillStyle = home ? 'rgba(255,214,140,1)' : 'rgba(255,226,196,.72)'; c.font = `800 ${home ? 40 : Math.min(32, gap * 0.62)}px "Trebuchet MS","Segoe UI",sans-serif`; c.fillText(noteName(Math.round(n + v.tune)).replace(/-?\d+$/, ''), clamp(a, 24, Wd - 24), H * 0.95);
    }
    tex.needsUpdate = true;
  }
  const TAIL = 18, dots = new Many(air, once('waveDot', () => new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), TAIL, { material: new T.MeshBasicMaterial({ map: glowTex(1.7), transparent: true, depthWrite: false, blending: T.AdditiveBlending }), cast: false }), tail = Array.from({ length: TAIL }, () => [0, 0, 0]);
  const beams = new Many(air, once('waveBeam', () => new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), 2, { material: new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }), cast: false }); beams.mesh.position.y = -0.001;
  const coil = new Many(group, once('waveCoil', coilGeo), 1, { glow: true, roughness: 0.35 }); coil.put(0, COIL.x, COIL.y, COIL.z).color(0, '#d98a55'); coil.mesh.material.metalness = 0.55;
  const ball = new Many(group, once('waveBall', () => new T.SphereGeometry(0.0230, 24, 16)), 1, { glow: true, roughness: 0.12 }); ball.put(0, ROD.x, ROD.top, ROD.z).color(0, '#ffcf9a');
  const bulbs = new Many(group, once('waveBulb', () => new T.SphereGeometry(0.0085, 14, 10)), 9, { material: new T.MeshBasicMaterial(), cast: false }); for (let i = 0; i < 9; i++) bulbs.put(i, -0.2200 + i * 0.0550, SHELF.y + 0.0085, TOP.z - 0.026);
  const screen = new Screen(panel, 0.2060, 0.0420, { px: 2200, color: '#ffc37d', back: '#160a0c', bright: 1.5 }); screen.mesh.position.set(-0.2980, 0.0020, ZL);

  const stand = { x: -0.57, z: 0.66, heading: 2.84 }, rail = { y: 0.060, z: 0.300 }, hands = new AirHands({ L: [COIL.x + 0.02, 0.255, COIL.z + 0.050], R: [-0.500, 0.080, 0.350] }), IN = new T.Matrix4(); air.updateMatrix(); IN.copy(air.matrix); const v3 = new T.Vector3(); let level = 0;
  const wave = hands.update.bind(hands); hands.update = (dt) => {
    let dot = null; if (now.on || letters) { v3.set((now.p - 0.5) * AIR.w, 0.004, (0.5 - now.l) * AIR.d * 0.98).applyMatrix4(IN); dot = [v3.x, v3.y, v3.z]; }
    return wave(dt, dot, now.l, now.on ? [0.0012 + 0.006 * values.v.wobble, 26 + 18 * values.v.wobbleSpeed] : null);
  };

  const gear = assemble(kit, {
    info, sound: 'handwave', group, stand, rail, hands, tall: 0.62, camera: { eye: [0.330, 1.000, 1.330], look: [-0.012, 0.222, 0.030], fov: 30.5 },
    hint: 'Hold the mouse in the air and wave: right is higher, up is louder. A to \' and W to P: notes. Space: hold. Enter: record. 1-7: sounds. Esc: walk away',
    plug(p) { port = values.port = shelf.port = extras.port = p; sent.p = sent.l = -1; },
    data: () => ({ params: values.all(), pattern: { ...extras.data(), wave: loop.p ? { p: [...loop.p], l: [...loop.l] } : null } }),
    load(d) { gear.stop(); values.load(d?.params ?? SOUNDS[1].params); extras.load(d?.pattern); const w = d?.pattern?.wave, ok = (a) => Array.isArray(a) && a.length === POINTS && a.every((q) => Number.isInteger(q) && q >= 0 && q <= 99); loop.p = loop.l = null; if (ok(w?.p) && ok(w?.l)) { loop.p = [...w.p]; loop.l = [...w.l]; } base = 48; kit.left = 0; },
    start() { if (loop.p && loop.state === 'off') again(); }, stop() { halt(); gear.letGo(); },
    letGo() { notes.all(); letters = null; sky.held = false; over = null; drop(); if (loop.state === 'ready' || loop.state === 'rec') halt(); if (loop.state !== 'play') { tell(sent.p = now.p, 0); sent.l = 0; } port?.param('shake', 0); },
    press(c) { if (c === sky) { floating = false; if (c.hx === undefined) { c.hx = c.hz = 0; } point(); now.on = true; return true; } },
    release(c) { if (c === sky && !(extras.hold && (floating = true))) { now.l = 0; now.on = false; } },
    key(code, down) {
      const n = PIANO_CODES.indexOf(code); if (n >= 0) { if (down) { notes.down(code, base + n, 0.85); letters = base + n; } else { notes.up(code); if (!notes.held.size) letters = null; else letters = [...notes.held.values()].pop(); } return true; }
      const d = /^Digit([1-7])$/.exec(code); if (d) { if (down) extras.choose(d[1] - 1); return true; }
      if (code === 'KeyZ' || code === 'KeyX') { kit.by.shake.pull = down ? (code === 'KeyZ' ? -1 : 1) : 0; return true; }
      if (code === 'ArrowLeft' || code === 'ArrowRight') { if (down) { base = clamp(base + (code === 'ArrowLeft' ? -12 : 12), 36, 72); kit.say('LETTERS', noteName(base) + ' TO ' + noteName(base + 17)); } return true; }
      const id = { Space: 'hold', Enter: 'record' }[code]; if (!id) return false; down ? gear.press(id) : gear.release(id); return true;
    },
    update(dt) {
      time += dt; sketch(); const at = sky.hx + ',' + sky.hz;
      if (sky.held) point(); else if (extras.hold && over !== null && at !== over) { floating = true; now.on = true; } if (floating && !sky.held) point(); if (sky.hx !== undefined) over = at;
      // the loop: write what the hand does, or show what it did
      const q = place(); if (loop.state === 'rec' && q !== null && q >= 0) { const to = Math.min(POINTS, Math.floor(q * FINE)); for (; loop.got < to; loop.got++) { loop.fresh.p[loop.got] = Math.round(now.p * 99); loop.fresh.l[loop.got] = Math.round(now.l * 99); } if (loop.got >= POINTS) { loop.p = loop.fresh.p; loop.l = loop.fresh.l; loop.fresh = null; loop.state = 'play'; kit.say('YOUR WAVES', 'AGAIN AND AGAIN'); port?.changed(); } }
      const mine = sky.held || floating;
      if (loop.state === 'play' && !mine) { if (q !== null && q >= 0) { const a = (q % LONG) * FINE, i = Math.floor(a), j = (i + 1) % POINTS, f = a - i; now.p = (loop.p[i] * (1 - f) + loop.p[j] * f) / 99; now.l = (loop.l[i] * (1 - f) + loop.l[j] * f) / 99; now.on = now.l > 0.01; } sent.p = sent.l = -1; }
      else if (Math.abs(now.p - sent.p) > 4e-4 || Math.abs(now.l - sent.l) > 4e-4) { sent.p = now.p; sent.l = now.l; tell(now.p, now.l); }
      if (letters !== null) { now.p = damp(now.p, clamp((letters - map.from) / map.span, 0, 1), 12, dt); if (!mine) now.l = 0.7; } else if (!mine && !now.on) now.l = 0;
      // what one sees
      const on = now.on || letters !== null, a = (now.p - 0.5) * AIR.w, b = (0.5 - now.l) * AIR.d * 0.98; level = damp(level, on ? now.l : 0, on ? 16 : 7, dt);
      for (let i = TAIL - 1; i > 0; i--) { const d = tail[i], e = tail[i - 1]; d[0] = damp(d[0], e[0], 30, dt); d[1] = damp(d[1], e[1], 30, dt); d[2] = damp(d[2], e[2], 26, dt); } tail[0] = [a, b, on ? 0.25 + 0.75 * now.l : 0];
      const near = map.at(now.p), right = Math.abs(near.note - near.right) < 0.22;
      for (let i = 0; i < TAIL; i++) { const [u, w, k] = tail[i], s = (i ? 0.060 * (1 - i / TAIL) : 0.150) * (0.5 + 0.5 * k), c = k * (i ? 1.8 * (1 - i / TAIL) : 3.6); dots.put(i, u, 0.002 + i * 1e-4, w, 0, s, 1, s); dots.rgb(i, c * (right ? 1.0 : 1.0), c * (right ? 0.86 : 0.52), c * (right ? 0.50 : 0.30)); }
      const nx = ((near.right - map.from) / map.span * (1 - 0.02) + 0.01 - 0.5) * AIR.w, k = level * (right ? 3.4 : 0.8); beams.put(0, nx, 0, -0.012, 0, right ? 0.0042 : 0.0024, 1, AIR.d * 0.80); beams.rgb(0, k, k * 0.75, k * 0.40); const len = ROD.x - AIR.x - a; beams.put(1, a + len / 2, 0, b, 0, len, 1, 0.0018 + 0.0014 * level); beams.rgb(1, level * 2.6, level * 1.3, level * 0.7);
      coil.glow(0, level * 1.1, 0, dt); ball.glow(0, 0.10 + level * (0.4 + 1.8 * now.p), 0, dt); for (let i = 0; i < 9; i++) { const l = clamp(level * 9 - i, 0, 1), hot = i > 6; bulbs.rgb(i, 0.16 + l * 3.2, 0.10 + l * (hot ? 0.9 : 2.0), 0.06 + l * 0.6); }
      const t = kit.telling, r = shelf.current();
      if (t) screen.show([[t.label, 0.5, 0.26, 0.30], [t.text, 0.5, t.unit === null ? 0.70 : 0.58, 0.40, 'center', '#fff0da']], t.unit);
      else if (loop.state === 'ready' || loop.state === 'rec') { const m = place(), left = m === null || m >= 0 ? null : Math.ceil(-m / 4); screen.show([[loop.state === 'rec' ? 'RECORDING' : 'GET READY', 0.5, 0.26, 0.30], [loop.state === 'rec' ? 'WAVE NOW' : left ? String(left) : 'WAIT', 0.5, 0.58, 0.40, 'center', '#ffd2c4']], loop.state === 'rec' ? loop.got / POINTS : null); }
      else if (on) screen.show([[letters !== null ? noteName(letters) : noteName(Math.round(near.note + values.v.tune)), 0.28, 0.52, 0.66, 'center', right ? '#fff0da' : '#ff9d86'], [right ? 'RIGHT ON IT' : near.note < near.right ? 'A BIT LOW' : 'A BIT HIGH', 0.72, 0.52, 0.27]]);
      else screen.show([[r >= 0 ? SOUNDS[r].name.toUpperCase() : 'YOUR OWN SOUND', 0.5, 0.34, 0.36], [r >= 0 ? `SOUND ${r + 1} OF ${SOUNDS.length}` : values.text('voice'), 0.5, 0.74, 0.26]]);
    },
  });
  Object.defineProperty(gear, 'running', { get: () => loop.state !== 'off' }); gear.load(null); gear.update(0.5); return gear;
}
