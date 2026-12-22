// Gear 13: the tape keyboard. Our own design: a white wooden cabinet with sage green frames and oak
// edges, and behind the keys a long window: every key pulls its own strip of tape through it. You
// see the strip run while you hold the key, and whip back when you let go. A strip ends.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, lathe, rbox, rod } from '../core/geo.js';
import { TAU, clamp, damp } from '../core/util.js';
import { NEW_GEAR } from '../sound/gear/newGear.js';
import { rewindTimes, stripSeconds } from '../sound/gear/tapekeys.js';
import { Many, Piano, Screen, Values, face, noteName, once, printed } from './parts.js';
import { Kit, assemble, cap } from './kit.js';
import { Front, sheetOf, slope, wedge } from './front.js';
import { Extras, Keyboard } from './keyboard.js';

export const info = { id: 'tapekeys', name: 'tape keyboard', short: 'Tape keyboard: every key pulls a tape' };
const G = NEW_GEAR.tapekeys, SOUNDS = G.sounds, N = 44, FIRST = 41;
export const second = { params: SOUNDS[1].params };

const W = 1.100, PW = 1.072, PD = 0.318, LEAN = 0.42, LOW = { y: 0.090, z: 0.150 }, AT = slope(LOW, LEAN, PD), BACK = -0.215;
const WHITE = '#f3eee2', SAGE = '#7fa08a', DEEP = '#2f4a3e', OAK = '#b98650', INK = '#10231b', AMBER = '#ffb35c', RUST = '#e2825e', SKY = '#7fc3e6', MOSS = '#9bd37c', SAND = '#f3cf86';
const KEYS = { from: FIRST, count: N, x: -0.4180, z: 0.1620, y: 0.0860, unit: 0.0264, length: 0.1040 }, KEND = KEYS.x + 26 * KEYS.unit;
const WIN = { x: (KEYS.x + KEND) / 2, z: 0.0500, w: KEND - KEYS.x + 0.004, d: 0.1700 }, RUN = { top: WIN.z - 0.066, end: WIN.z + 0.040, head: WIN.z + 0.058 }; // where a strip begins and ends in the window, and where the heads are
const RX = 0.4040, FLAT = 0.0840, WHEEL = { x: -0.4820, z: 0.2100, r: 0.0430 };

const kx = (i) => -0.3860 + i * 0.0735, F = new Front(G.knobs, { ink: INK, words: 0.0106, r: 0.0155 });
F.head('THE MACHINE', -0.4200, -0.0560, -0.1440, SKY).head('THE STRIPS', -0.0460, 0.2690, -0.1440, MOSS).head('TWO TAPES', 0.2830, 0.5250, -0.0350, AMBER).head('SHAPE', 0.2830, 0.5250, 0.0700, SAND);
['speed', 'wobble', 'worn', 'uneven', 'clunk'].forEach((id, i) => F.knob(id, kx(i), -0.1020, { color: SKY, text: { speed: 'SPEED', worn: 'WORN', uneven: 'UNEVEN' }[id] || G.knobs.find((k) => k.id === id).label }));
['length', 'rewind', 'head'].forEach((id, i) => F.knob(id, kx(i + 5) + 0.0020, -0.1020, { color: MOSS, text: { length: 'LENGTH' }[id] || G.knobs.find((k) => k.id === id).label }));
F.choice('runsOut', 0.2170, -0.0980, 0.1000, { text: 'AT THE END', short: { 'THE NOTE ENDS': 'IT STOPS', 'GOES ON': 'GOES ON' }, on: MOSS });
F.choice('tapeA', 0.3420, 0.0065, 0.1140).choice('tapeB', 0.4660, 0.0065, 0.1140);
['attack', 'release', 'touch', 'tone', 'volume'].forEach((id, i) => F.knob(id, 0.3060 + i * 0.0490, 0.1080, { r: 0.0145, size: 0.0092, color: SAND }));
const BLEND = { x: RX, z: 0.0400, travel: 0.1300 };

const print = () => printed(PW, PD, (p) => {
  p.x.fillStyle = '#b9c9b4'; p.x.fillRect(0, 0, 4096, 4096); p.grain(9000, 'rgba(255,255,255,.22)', 'rgba(70,60,40,.045)'); for (let i = 1; i < 6; i++) p.line(-PW / 2, -PD / 2 + i * PD / 6 + 0.003, PW / 2, -PD / 2 + i * PD / 6 + 0.003, 'rgba(80,70,50,.10)', 0.0010); // painted boards
  p.field(WIN.x, WIN.z, WIN.w, WIN.d, 0.004, '#1c1712'); F.print(p);
  for (const [t, z, c] of [['START', RUN.top, '#d9c9a8'], ['END', RUN.end, RUST]]) { p.line(WIN.x - WIN.w / 2 + 0.004, z, WIN.x + WIN.w / 2 - 0.004, z, c, t === 'END' ? 0.0022 : 0.0010); }
  p.text('START', -0.4600, RUN.top, 0.0098, INK, { sp: 0 }); p.text('END', -0.4600, RUN.end, 0.0098, '#8c2408', { sp: 0 }); p.text('HEADS', -0.4600, RUN.head, 0.0098, INK, { sp: 0 });
  p.field(BLEND.x, BLEND.z, BLEND.travel + 0.018, 0.0060, 0.003, 'rgba(0,0,0,.6)'); p.text('A', BLEND.x - 0.0850, BLEND.z, 0.0130, INK, { sp: 0 }); p.text('B', BLEND.x + 0.0850, BLEND.z, 0.0130, INK, { sp: 0 }); for (let i = 0; i <= 8; i++) p.line(BLEND.x + (i / 8 - 0.5) * BLEND.travel, BLEND.z + 0.0125, BLEND.x + (i / 8 - 0.5) * BLEND.travel, BLEND.z + (i % 4 ? 0.0145 : 0.0165), INK, 0.0008);
  p.line(0.2760, -0.1500, 0.2760, 0.1500, 'rgba(36,56,47,.3)', 0.0012);
});

function shell(materials) {
  const B = new Batch(), g = new T.Group(), f = LOW.z; B.add('satin', wedge(W, LOW, AT.top, BACK), { c: WHITE });
  // the bed under the keys, a shelf on each side of them, the board in front
  const z0 = f + 0.004, z1 = 0.2900, bed = (a, b, h, c = WHITE) => B.add('satin', rbox(b - a, h, z1 - z0, 0.006, 2), { p: [(a + b) / 2, h / 2 + 0.010, (z0 + z1) / 2], c });
  bed(-W / 2 + 0.002, KEYS.x - 0.004, FLAT - 0.010); bed(KEND + 0.004, W / 2 - 0.002, FLAT - 0.010); bed(KEYS.x - 0.006, KEND + 0.006, 0.040); B.add('wood', rbox(KEND - KEYS.x + 0.010, 0.050, 0.014, 0.004, 2), { p: [WIN.x, 0.046, 0.2800], c: OAK });
  B.add('matte', new T.BoxGeometry(KEND - KEYS.x, 0.004, 0.012), { p: [WIN.x, KEYS.y + 0.002, KEYS.z - 0.004], c: '#7a2f2a' }); // felt behind the keys
  for (const q of [-1, 1]) { // oak edges on both ends, rounded
    const x = q * (W / 2 + 0.006); B.add('wood', wedge(0.030, { y: LOW.y + 0.005, z: LOW.z + 0.002 }, { y: AT.top.y + 0.007, z: AT.top.z }, BACK - 0.005), { p: [x, 0, 0], c: OAK }); B.add('wood', rbox(0.018, 0.084, 0.150, 0.006, 2), { p: [x, 0.052, 0.2200], c: OAK });
    for (const z of [0.24, -0.16]) B.add('matte', cyl(0.020, 0.017, 0.012, 18), { p: [q * 0.48, 0.006, z], c: '#1c1a16' });
  }
  for (let i = 0; i < 12; i++) B.add('matte', rbox(0.040, 0.0030, 0.0060, 0.0014, 1), { p: [-0.33 + i * 0.060, AT.top.y + 0.0046, -0.176], c: '#8f9c8c' }); // holes for the warm air of the motor
  // motor wheel: a post and a ring to sit in
  B.add('metal', new T.TorusGeometry(WHEEL.r + 0.006, 0.0030, 8, 44).rotateX(Math.PI / 2), { p: [WHEEL.x, FLAT + 0.0010, WHEEL.z], c: '#c9a45c' });
  // the window: sage frame, steel bar with the heads
  const w = new Batch(), h = new T.Group(); h.position.set(0, AT.y, AT.z); h.rotation.x = LEAN; g.add(h); const e = 0.011, X = WIN.x, Z = WIN.z, hw = WIN.w / 2, hd = WIN.d / 2;
  for (const q of [-1, 1]) { w.add('satin', rbox(WIN.w + e * 2, 0.012, e, 0.003, 2), { p: [X, 0.006, Z + q * (hd + e / 2)], c: SAGE }); w.add('satin', rbox(e, 0.012, WIN.d, 0.003, 2), { p: [X + q * (hw + e / 2), 0.006, Z], c: SAGE }); }
  w.add('metal', rod([X - hw, 0.0062, RUN.head + 0.0100], [X + hw, 0.0062, RUN.head + 0.0100], 0.0034, 12), { c: '#cfd4d6' }); w.add('metal', rod([X - hw, 0.0040, RUN.top - 0.0110], [X + hw, 0.0040, RUN.top - 0.0110], 0.0028, 10), { c: '#9aa3a4' });
  B.build(materials, g); w.build(materials, h); return g;
}
const wheelGeo = () => { // the motor's flywheel, lying flat, with a mark so that one sees it turn
  const B = new Batch(), r = WHEEL.r; B.add('a', lathe([[r * 0.80, 0], [r, 0], [r, 0.010], [r * 0.95, 0.0125], [r * 0.82, 0.0125], [r * 0.80, 0.010]], 40), { c: '#e9e2cf' }); B.add('a', cyl(0.0110, 0.0120, 0.015, 20), { p: [0, 0.0075, 0], c: '#c9a45c' });
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; B.add('a', rbox(0.0060, 0.0060, r * 0.80, 0.0020, 1), { p: [Math.sin(a) * r * 0.42, 0.0060, Math.cos(a) * r * 0.42], r: [0, a, 0], c: i ? '#7fa08a' : '#e2825e' }); }
  const g = new T.Group(); B.build({ a: new T.MeshStandardMaterial() }, g); return g.children[0].geometry;
};

export function build({ materials }) {
  const group = once('tapekeys', () => shell(materials)).clone(), panel = new T.Group(), flat = new T.Group(); group.name = info.name; panel.position.set(0, AT.y, AT.z); panel.rotation.x = LEAN; group.add(panel, flat); panel.add(face(once('tapePrint', print), PW, PD, 0.85));
  const values = new Values(G.knobs), kit = new Kit('tape', { panel, group, values }), piano = new Piano(flat, { ...KEYS, glow: AMBER, white: '#f2ead8', black: '#2a2420' }); let port = null, time = 0;
  const extras = new Extras({ kit, values, groups: [['tapeA'], ['tapeB', 'blend'], ['speed', 'length', 'runsOut', 'rewind', 'head'], ['wobble', 'worn', 'uneven', 'clunk', 'tone'], ['attack', 'release', 'touch', 'volume']] });
  const stand = { x: -0.55, z: 0.68, heading: 2.86 }, rail = { y: 0.070, z: 0.330 }, kb = new Keyboard({ piano, values, presets: SOUNDS, limit: 8, stand, rail, on: (p, v) => { extras.on(p, v); pull(p); }, off: (p) => extras.off(p) }); extras.kb = kb;
  const held = (p) => extras.down.has(p) || extras.ringing.has(p);

  // ---- the tapes, moving as those in the sound do ----
  const at = new Float32Array(N), done = new Uint8Array(N), moved = new Float32Array(N); let motor = 1, braking = false, turned = 0; // seconds of tape gone by; has it run out; how far the marks on it have gone
  function pull(p) { const k = p - FIRST; if (k >= 0 && k < N) done[k] = 0; }
  function tapes(dt) {
    const v = values.v, want = braking ? 0 : 1, long = stripSeconds(v), back = rewindTimes(v); motor += (want - motor) * Math.min(1, dt * (want < motor ? 2.2 : 4.5)); if (motor < 0.004) motor = 0;
    const speed = Math.pow(2, v.speed / 12) * motor * (1 + 0.05 * v.wobble * v.wobble * Math.sin(time * 3.9)); turned += dt * speed * 5.2;
    for (let k = 0; k < N; k++) {
      const was = at[k]; if (held(FIRST + k) && !done[k]) { at[k] += speed * dt; if (at[k] >= long) { if (v.runsOut) at[k] = long * 0.98; else { at[k] = long; done[k] = 1; } moved[k] += speed * dt; } else moved[k] += at[k] - was; } else if (!held(FIRST + k) && was > 0) { at[k] = Math.max(0, was - dt * back); moved[k] += at[k] - was; }
    }
    return long;
  }

  // ---- controls ----
  F.kinds(kit, { skirt: DEEP, ridge: '#22382e', mark: '#1c2c25' }); const sheet = (w, h, size, cols = 4) => sheetOf(w, h, size, cols), CAP = { y: 0.0056, roughness: 0.72 };
  kit.kind('small', { geo: cap(0.0600, 0.0110, 0.0260, 0.0045), words: sheet(0.0570, 0.0180, 46), ...CAP }).kind('letter', { geo: cap(0.0330, 0.0110, 0.0260, 0.0045), words: sheet(0.0290, 0.0215, 58), ...CAP })
    .kind('blend', { look: 'switch', geo: cap(0.0160, 0.0150, 0.0260, 0.0045), y: 0.0076, sink: 0, roughness: 0.5 }).kind('hold', { geo: cap(0.0980, 0.0120, 0.0380, 0.0055), y: 0.0062, sink: 0.0036, roughness: 0.7, words: sheet(0.0900, 0.0240, 62, 2), on: flat }).kind('oct', { geo: cap(0.0460, 0.0120, 0.0380, 0.0055), y: 0.0062, sink: 0.0036, roughness: 0.7, words: sheet(0.0420, 0.0240, 66, 2), on: flat });
  F.controls(kit, { choice: '#f8f4ea' }); const E = extras.controls(), S = { z: -0.0680, d: 0.0280 };
  kit.add('letter', { ...E.before, x: 0.2990, ...S, w: 0.0350, sx: 0.96, color: AMBER }); kit.add('letter', { ...E.next, x: 0.3330, ...S, w: 0.0350, sx: 0.96, color: AMBER }); kit.add('small', { ...E.surprise, x: 0.3830, ...S, w: 0.0620, color: RUST }); kit.add('small', { ...E.back, x: 0.4450, ...S, w: 0.0620, color: '#e3e2d4' });
  kit.add('letter', { id: 'rewound', label: 'ALL BACK', tip: 'Winds all strips back at once, so every key starts at its beginning', text: '\u25C2\u25C2', x: 0.4990, ...S, w: 0.0350, color: MOSS, act: () => { for (let k = 0; k < N; k++) if (!held(FIRST + k)) moved[k] -= at[k], at[k] = 0; port?.param('rewind', 0); setTimeout(() => port?.param('rewind', values.v.rewind), 260); kit.say('ALL BACK', 'EVERY STRIP AT ITS START'); } });
  const blend = values.k.get('blend'); kit.add('blend', { id: 'blend', label: blend.label, tip: blend.tip, x: BLEND.x, z: BLEND.z, w: BLEND.travel + 0.026, d: 0.0280, h: 0.0160, travel: BLEND.travel, home: () => { values.set('blend', blend.default); tellBlend(); }, get: () => values.unit('blend'), put: (u) => { values.set('blend', values.fromUnit('blend', u)); tellBlend(); }, color: '#fdf8ec', act: (c) => { if (c.hx !== undefined) values.set('blend', values.fromUnit('blend', c.hx / c.travel + 0.5)); tellBlend(); } });
  const tellBlend = () => { const u = values.unit('blend'); kit.say('BLEND', u < 0.02 ? 'ONLY TAPE A' : u > 0.98 ? 'ONLY TAPE B' : `A ${Math.round(100 - u * 100)}  B ${Math.round(u * 100)}`, u); };
  const H = { z: 0.2160, d: 0.0420, base: FLAT }; kit.add('hold', { ...E.hold, x: 0.3330, ...H, w: 0.1000, tint: () => (extras.hold ? AMBER : '#f8f4ea') });
  ['-', '+'].forEach((t, i) => kit.add('oct', { id: i ? 'up' : 'down', label: i ? 'KEYS HIGHER' : 'KEYS LOWER', tip: 'Moves the letters to higher or lower keys (Z and X)', text: i ? '\u25B6' : '\u25C0', x: 0.4310 + i * 0.0520, ...H, w: 0.0480, color: SAGE, ink: '#12201a', act: () => { piano.show(clamp(piano.base + (i ? 12 : -12), 48, 72)); kit.say('THE LETTERS', noteName(piano.base) + ' TO ' + noteName(Math.min(84, piano.base + 17))); } }));
  kit.done(); const wheel = { id: 'brake', kind: 'button', label: 'THE MOTOR', tip: 'Lay a hand on the wheel and hold it: all tapes slow down until they stop (key B). Let go and they speed up again', on: flat, x: WHEEL.x, z: WHEEL.z, w: WHEEL.r * 2, d: WHEEL.r * 2, low: FLAT, h: FLAT + 0.0150 }; kit.more([wheel, ...piano.controls]);
  const brake = (on) => { if (on === braking) return; braking = on; port?.param('brake', on ? 0.985 : 0); /* not quite 1: from a full stop the motor in the sound does not start again */ if (on) kit.say('THE MOTOR', 'YOU HOLD IT BACK'); };

  // ---- what moves ----
  const lane = Array.from({ length: N }, (_, k) => piano.place(FIRST + k)), strip = new Many(panel, once('tapeStrip', () => new T.BoxGeometry(0.0092, 0.0012, 1)), N, { glow: true, roughness: 0.55 }), roll = new Many(panel, once('tapeRoll', () => new T.CylinderGeometry(0.0034, 0.0034, 0.0112, 12).rotateZ(Math.PI / 2)), N, { glow: true, roughness: 0.35 });
  const pads = new Many(panel, once('tapePad', cap(0.0100, 0.0060, 0.0130, 0.0018, 1)), N, { roughness: 0.8 }), marks = new Many(panel, once('tapeMark', () => new T.PlaneGeometry(0.0084, 0.0036).rotateX(-Math.PI / 2)), N * 3, { material: new T.MeshBasicMaterial(), cast: false }), LONG = RUN.head - RUN.top + 0.018;
  lane.forEach((q, k) => { strip.put(k, q.x, 0.0014, (RUN.top + RUN.head) / 2 + 0.001, 0, 1, 1, LONG).color(k, q.black ? '#3a2014' : '#6a3d22'); roll.color(k, q.black ? '#a9b0ad' : '#d9b26a'); pads.color(k, q.black ? '#5f7d6b' : '#8fb09a'); for (let i = 0; i < 3; i++) marks.color(k * 3 + i, ['#e8d9b8', '#a78a5e', '#a78a5e'][i]); });
  const wheels = new T.Mesh(once('tapeWheel', wheelGeo), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 })); wheels.position.set(WHEEL.x, FLAT + 0.0015, WHEEL.z); wheels.castShadow = wheels.receiveShadow = true; group.add(wheels);
  const shownAt = new Float32Array(N).fill(-1), padAt = new Float32Array(N), was = new Int8Array(N), markAt = new Float32Array(N).fill(1e9), GAP = (RUN.end - RUN.top + 0.026) / 3;
  function draw(dt, long) {
    for (let k = 0; k < N; k++) {
      const x = lane[k].x, u = Math.min(1, at[k] / long), on = held(FIRST + k), pad = padAt[k] = damp(padAt[k], on ? 1 : 0, 40, dt); if (Math.abs(u - shownAt[k]) > 1e-4) { shownAt[k] = u; roll.put(k, x, 0.0052, RUN.top + u * (RUN.end - RUN.top)); }
      const glow = done[k] ? 0 : on ? 0.9 : at[k] > 0 ? 0.18 : 0; if (Math.abs(strip.glows.array[k] - glow) > 1e-3) { strip.glow(k, glow, 18, dt); const lit = on && !done[k] ? 2 : at[k] > 0 ? 1 : 0; if (lit !== was[k]) { was[k] = lit; strip.color(k, lit === 2 ? '#e8842f' : lit ? '#a8562a' : lane[k].black ? '#3a2014' : '#6a3d22'); } roll.glow(k, glow * 0.9, 18, dt); }
      if (pads.was?.[k] !== pad) { (pads.was ||= [])[k] = Math.abs(pad - (on ? 1 : 0)) < 1e-3 ? (padAt[k] = on ? 1 : 0) : pad; pads.put(k, x, 0.0110 - 0.0052 * pad, RUN.head); }
      if (markAt[k] !== moved[k]) { markAt[k] = moved[k]; for (let i = 0; i < 3; i++) { let z = (moved[k] * 0.060 + i * GAP) % (GAP * 3); if (z < 0) z += GAP * 3; marks.put(k * 3 + i, x, 0.0022, RUN.top - 0.006 + z); } }
    }
    wheels.rotation.y = -turned;
  }
  const lcd = new Screen(panel, 0.2360, 0.0480, { px: 2400, color: '#ffd9a0', back: '#1a1e18', bright: 1.4 }); lcd.mesh.position.set(RX, 0.0016, -0.1140); let shown = 0;

  const gear = assemble(kit, {
    info, sound: 'tapekeys', group, kb, piano, stand, rail, tall: 0.42, camera: { eye: [0.300, 1.360, 1.050], look: [-0.010, 0.098, 0.024], fov: 30.5 },
    hint: 'Play: A to \' are the white keys, W to P the black ones. Z and X: octave. 1-8: sounds. B: hold the motor back. Space: hold notes. Esc: walk away',
    plug(p) { port = values.port = kb.port = extras.port = p; braking = false; },
    data: () => ({ params: values.all(), pattern: extras.data() }),
    load(d) { gear.stop(); values.load(d?.params ?? SOUNDS[0].params); extras.load(d?.pattern); piano.show(60); kit.left = 0; at.fill(0); done.fill(0); motor = 1; },
    press(c) { if (c === wheel) { brake(true); kb.hands.near([WHEEL.x + 0.004, FLAT + 0.018, WHEEL.z + 0.010]); return true; } return undefined; }, release(c) { if (c === wheel) brake(false); }, turn(c) { return c === wheel ? true : undefined; },
    letGo() { extras.letGo(); brake(false); },
    key(code, down) {
      if (code === 'KeyB') { down ? gear.press('brake') : gear.release('brake'); return true; } const n = /^Digit([1-8])$/.exec(code); if (n) { if (down) { extras.choose(n[1] - 1); kit.say('SOUND ' + n[1], SOUNDS[n[1] - 1].name.toUpperCase()); } return true; }
      const id = { KeyZ: 'down', KeyX: 'up', Space: 'hold' }[code]; if (!id) return false; down ? gear.press(id) : gear.release(id); return true;
    },
    update(dt) {
      time += dt; const long = tapes(dt); draw(dt, long); if (wheel.held) kb.hands.near([WHEEL.x + 0.004, FLAT + 0.018, WHEEL.z + 0.010]); shown = kb.current(); const t = kit.telling, v = values.v;
      let left = Infinity; for (let k = 0; k < N; k++) if (held(FIRST + k)) left = Math.min(left, done[k] ? 0 : long - at[k]); const under = left === Infinity ? `STRIPS OF ${long.toFixed(1)} SECONDS` : v.runsOut ? 'THE TAPE GOES ON' : left <= 0 ? 'THE STRIP HAS RUN OUT' : `${(left / Math.max(0.05, Math.pow(2, v.speed / 12))).toFixed(1)} SECONDS LEFT`;
      lcd.show(t ? [[t.label, 0.5, 0.24, 0.22], [t.text, 0.5, 0.62, 0.34, 'center', '#fff6e2']] : [[shown >= 0 ? SOUNDS[shown].name.toUpperCase() : 'YOUR OWN SOUND', 0.5, 0.32, 0.32, 'center', '#fff6e2'], [under, 0.5, 0.74, 0.21, 'center', left <= 0 ? '#ff8f6a' : '#ffd9a0']], t?.unit ?? null);

    },
  });
  gear.load(null); gear.update(0.5); return gear;
}
