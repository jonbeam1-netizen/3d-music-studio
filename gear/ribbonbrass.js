// Gear 15: the ribbon brass synth. Our own design: the biggest piece of all, a petrol lacquer case
// with brass corners. Two whole layers of sound, each a row of fifteen coloured paddles, five
// octaves of keys that listen to how hard they are pressed, and a long ribbon to slide on.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, lathe, rbox, rod } from '../core/geo.js';
import { TAU, clamp, damp } from '../core/util.js';
import { NEW_GEAR } from '../sound/gear/newGear.js';
import { Many, Piano, Screen, Values, face, noteName, once, printed } from './parts.js';
import { Kit, assemble, cap } from './kit.js';
import { Front, sheetOf, slope, wedge } from './front.js';
import { Extras, Keyboard } from './keyboard.js';

export const info = { id: 'ribbonbrass', name: 'ribbon brass synth', short: 'Ribbon brass synth: press harder, slide on the ribbon' };
const G = NEW_GEAR.ribbonbrass, SOUNDS = G.sounds, LAYERS = ['a', 'b'];
export const second = { params: SOUNDS[2].params };

const W = 1.114, PW = 1.084, PD = 0.336, LEAN = 0.42, LOW = { y: 0.074, z: 0.170 }, AT = slope(LOW, LEAN, PD), BACK = -0.206, FLAT = 0.066;
const PETROL = '#17505a', NIGHT = '#10252b', BRASS = '#c9a052', INK = '#f7ead0', GOLD = '#f2b83e', TEAL = '#4fcfbe', ROSE = '#f283a4', SKY = '#8fb8f0', LIME = '#b7d468', SAND = '#ecdcbb';
const KEYS = { from: 36, count: 61, x: -0.4020, z: 0.2060, y: 0.0680, unit: 0.02605, length: 0.0940 }, KEND = KEYS.x + 36 * KEYS.unit, RIB = { x: (KEYS.x + KEND) / 2, z: 0.1880, w: KEND - KEYS.x - 0.006, d: 0.0220, n: 64 };
const ROW = [-0.0670, 0.0270], TRAVEL = 0.0500, ZT = -0.1450, ZH = -0.1120, ZC = 0.0980, KC = 0.1300;
const PADDLES = [['saw', 'SAW'], ['pulse', 'PULSE'], ['width', 'WIDTH'], ['pure', 'PURE'], ['noise', 'NOISE'], ['thin', 'LOW CUT'], ['cutoff', 'CUTOFF'], ['peak', 'PEAK'], ['sweep', 'SWEEP'], ['rise', 'RISE'], ['fall', 'FALL'], ['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE']];
const groupOf = (i) => (i < 5 ? 0 : i < 11 ? 1 : 2), HUE = [GOLD, TEAL, ROSE], px = (i) => -0.3930 + i * 0.0602 + groupOf(i) * 0.0130;

const F = new Front(G.knobs, { ink: INK, words: 0.0100, r: 0.0150 });
F.head('WAVE', px(0) - 0.026, px(4) + 0.026, ZH, GOLD).head('FILTER', px(5) - 0.026, px(10) + 0.026, ZH, TEAL).head('SHAPE', px(11) - 0.026, px(14) + 0.026, ZH, ROSE);
F.head('BOTH LAYERS', -0.5320, -0.3020, ZC, SAND).head('PRESS HARDER', -0.2900, -0.0060, ZC, GOLD).head('RIBBON', 0.0060, 0.1580, ZC, LIME).head('ENSEMBLE', 0.1700, 0.3220, ZC, SKY).head('ALL', 0.3340, 0.5320, ZC, SAND);
[['blend', 'A OR B'], ['apart', 'APART'], ['bright', 'BRIGHT'], ['drift', 'WANDER']].forEach(([id, text], i) => F.knob(id, -0.5020 + i * 0.0567, KC, { text, color: SAND })); [['pressBright', 'BRIGHT'], ['pressLoud', 'LOUD'], ['pressWobble', 'WOBBLE'], ['wobbleSpeed', 'SPEED'], ['touch', 'TOUCH']].forEach(([id, text], i) => F.knob(id, -0.2620 + i * 0.0570, KC, { text, color: GOLD }));
F.choice('ribbonReach', 0.0530, KC + 0.0145, 0.0880, { text: 'REACH' }).knob('ribbonBack', 0.1290, KC, { text: 'RETURN', color: LIME }).choice('ensemble', 0.2170, KC + 0.0145, 0.0880, { text: 'HALL' }).knob('ensembleDepth', 0.2930, KC, { text: 'DEPTH', color: SKY }); ['glide', 'tune', 'volume'].forEach((id, i) => F.knob(id, 0.3700 + i * 0.0630, KC, { color: SAND }));
LAYERS.forEach((p, r) => F.choice(p + '.octave', -0.4780, ROW[r] + 0.0010, 0.0920, { text: '' }));

const print = () => printed(PW, PD, (p) => {
  p.x.fillStyle = NIGHT; p.x.fillRect(0, 0, 4096, 4096); p.grain(9000, 'rgba(210,240,255,.03)', 'rgba(0,0,0,.10)'); p.frame(0, 0, PW - 0.008, PD - 0.008, 0.008, 'rgba(201,160,82,.75)', 0.0014);
  LAYERS.forEach((l, r) => { const z = ROW[r]; for (const [g, a, b] of [[0, 0, 4], [1, 5, 10], [2, 11, 14]]) p.field((px(a) + px(b)) / 2, z + 0.0080, px(b) - px(a) + 0.054, 0.0880, 0.006, ['rgba(242,184,62,.13)', 'rgba(79,207,190,.13)', 'rgba(242,131,164,.13)'][g]);
    p.text('LAYER ' + l.toUpperCase(), -0.4780, z - 0.0270, 0.0165, INK, { w: 800 });
    PADDLES.forEach(([, t], i) => { const x = px(i); p.field(x, z, 0.0070, TRAVEL + 0.012, 0.0035, 'rgba(0,0,0,.8)'); for (let k = 0; k <= 10; k++) for (const s of [-1, 1]) p.line(x + s * 0.0200, z + TRAVEL * (0.5 - k / 10), x + s * (k % 5 ? 0.0225 : 0.0250), z + TRAVEL * (0.5 - k / 10), 'rgba(247,234,208,.7)', 0.0009); p.text(t, x, z + 0.0445, t === 'LOW CUT' ? 0.0088 : 0.0099, INK, { sp: 0.1 }); }); });
  F.print(p); for (const x of [-0.2960, 0.0000, 0.1640, 0.3280]) p.line(x, ZC + 0.014, x, 0.1590, 'rgba(247,234,208,.25)', 0.0011);
});
const flatPrint = () => printed(0.146, 0.128, (p) => { p.x.fillStyle = '#143c44'; p.x.fillRect(0, 0, 4096, 4096); p.text('PRESS', -0.0380, 0.0560, 0.0104, INK, { sp: 0.1 }); p.text('OCTAVE', 0.0300, 0.0095, 0.0104, INK, { sp: 0.1 }); p.field(-0.0380, -0.0060, 0.0080, 0.0860, 0.004, 'rgba(0,0,0,.75)'); });

function shell(materials) {
  const B = new Batch(), g = new T.Group(), f = LOW.z; B.add('gloss', wedge(W, LOW, AT.top, BACK), { c: PETROL });
  const z0 = f + 0.002, z1 = 0.3060, bed = (a, b, h, c = PETROL, m = 'gloss') => B.add(m, rbox(b - a, h, z1 - z0, 0.006, 2), { p: [(a + b) / 2, h / 2 + 0.008, (z0 + z1) / 2], c });
  bed(-W / 2 + 0.002, KEYS.x - 0.003, FLAT - 0.008); bed(KEND + 0.003, W / 2 - 0.002, FLAT + 0.006); bed(KEYS.x - 0.006, KEND + 0.006, 0.032); B.add('metal', rbox(W - 0.008, 0.012, 0.010, 0.003, 2), { p: [0, 0.030, 0.3080], c: BRASS });
  B.add('matte', rbox(RIB.w + 0.012, 0.030, 0.030, 0.004, 2), { p: [RIB.x, KEYS.y - 0.009, RIB.z], c: '#1a1416' }); for (const q of [-1, 1]) B.add('metal', rbox(0.010, 0.010, 0.032, 0.003, 2), { p: [RIB.x + q * (RIB.w / 2 + 0.004), KEYS.y + 0.004, RIB.z], c: BRASS });
  for (const q of [-1, 1]) { // brass along the ends, corners and feet
    const x = q * (W / 2 + 0.002), path = [[x, 0.024, z1 - 0.004], [x, FLAT + 0.004, z1 - 0.008], [x, FLAT + 0.004, f + 0.012], [x, LOW.y + 0.012, f - 0.002], [x, AT.top.y + 0.002, AT.top.z], [x, AT.top.y + 0.004, BACK + 0.026], [x, AT.top.y - 0.024, BACK + 0.002], [x, 0.030, BACK + 0.002]];
    for (let i = 1; i < path.length; i++) B.add('metal', rod(path[i - 1], path[i], 0.0042, 8), { c: BRASS }); for (const s of path) B.add('metal', new T.SphereGeometry(0.0052, 10, 8), { p: s, c: BRASS }); for (const z of [0.27, -0.16]) B.add('metal', cyl(0.022, 0.018, 0.012, 20), { p: [q * 0.50, 0.006, z], c: BRASS });
  }
  const t = AT.top.y + 0.004; for (let i = 0; i < 16; i++) B.add('matte', rbox(0.030, 0.0030, 0.0060, 0.0014, 1), { p: [-0.48 + i * 0.042, t + 0.0006, -0.172], c: NIGHT }); // warm air
  B.add('metal', lathe([[0, 0], [0.030, 0], [0.030, 0.005], [0.018, 0.010], [0.010, 0.024], [0.0075, 0.040], [0, 0.040]], 28), { p: [0.400, t, -0.166], c: BRASS });
  B.build(materials, g); return g;
}
const paddleGeo = () => { const B = new Batch(); B.add('a', new T.BoxGeometry(0.0070, 0.0160, 0.0070), { p: [0, 0.0060, 0], c: '#3b4a50' }); B.add('a', rbox(0.0340, 0.0070, 0.0230, 0.0032, 2), { p: [0, 0.0155, 0.0010], r: [0.30, 0, 0], c: '#ffffff' }); B.add('a', new T.BoxGeometry(0.0250, 0.0020, 0.0024), { p: [0, 0.0191, 0.0004], r: [0.30, 0, 0], c: '#1a1416' }); const g = new T.Group(); B.build({ a: new T.MeshStandardMaterial() }, g); return g.children[0].geometry; };
const hornGeo = () => { // two little horns back to back: they turn as the ENSEMBLE does
  const B = new Batch(), bell = () => lathe([[0.0040, 0], [0.0046, 0.022], [0.0075, 0.040], [0.0140, 0.054], [0.0235, 0.062], [0.0225, 0.0635], [0.0130, 0.0555], [0.0060, 0.040], [0.0030, 0.022]], 26); for (const q of [-1, 1]) B.add('a', bell(), { r: [0, 0, q * Math.PI / 2], c: q > 0 ? '#e9c069' : '#d9a94c' }); B.add('a', lathe([[0, -0.009], [0.009, -0.006], [0.011, 0], [0.009, 0.006], [0, 0.009]], 20), { c: '#8a6a30' }); const g = new T.Group(); B.build({ a: new T.MeshStandardMaterial() }, g); return g.children[0].geometry;
};

export function build({ materials }) {
  const group = once('ribbonbrass', () => shell(materials)).clone(), panel = new T.Group(), flat = new T.Group(); group.name = info.name; panel.position.set(0, AT.y, AT.z); panel.rotation.x = LEAN; group.add(panel, flat); panel.add(face(once('brassPrint', print), PW, PD, 0.7));
  const side = face(once('brassSide', flatPrint), 0.146, 0.128, 0.8); side.position.set(-0.4790, FLAT + 0.0006, 0.2390); flat.add(side);
  const values = new Values(G.knobs), kit = new Kit('brass', { panel, group, values }), piano = new Piano(flat, { ...KEYS, glow: '#ffc463', white: '#f6ead0', black: '#1d1b20' }); let port = null, time = 0;
  const ids = (p) => [...PADDLES.map(([w]) => `${p}.${w}`), p + '.octave'], extras = new Extras({ kit, values, groups: [ids('a'), ids('b'), ['blend', 'apart', 'bright', 'drift', 'glide'], ['pressBright', 'pressLoud', 'pressWobble', 'wobbleSpeed', 'touch'], ['ribbonReach', 'ribbonBack'], ['ensemble', 'ensembleDepth', 'volume']] });
  const stand = { x: -0.58, z: 0.69, heading: 2.86 }, rail = { y: 0.074, z: 0.344 }, kb = new Keyboard({ piano, values, presets: SOUNDS, limit: 8, stand, rail, on: (p, v) => extras.on(p, v), off: (p) => extras.off(p) }); extras.kb = kb;

  // ---- pressing harder, and the ribbon ----
  const press = { now: 0, sent: 0, mouse: 0, key: 0, lever: 0 }, rib = { sent: 0, from: 0, now: 0, on: false, key: 0, slid: 0 };
  function hard(dt) { const to = Math.max(press.mouse, press.key, press.lever); press.now = Math.abs(press.now - to) < 0.004 ? to : damp(press.now, to, to > press.now ? 9 : 14, dt); if (Math.abs(press.now - press.sent) > 0.004 || (press.now === to && press.sent !== to)) { press.sent = press.now; port?.param('press', press.now); } }
  const strip = { id: 'ribbon', kind: 'piano', label: 'THE RIBBON', tip: 'Touch it anywhere and slide: all notes slide along. Let go and they come back (arrows left and right)', on: flat, x: RIB.x, z: RIB.z, w: RIB.w, d: RIB.d + 0.004, low: KEYS.y - 0.01, h: KEYS.y + 0.008 };
  function slide(dt) {
    if (strip.held && strip.hx !== undefined) { if (!rib.on) { rib.on = true; rib.from = strip.hx; } rib.now = clamp((strip.hx - rib.from) / RIB.w, -1, 1); rib.at = strip.hx; }
    else if (rib.key) { if (!rib.on) { rib.on = true; rib.slid = 0; } rib.slid = damp(rib.slid, rib.key, 5, dt); rib.now = Math.abs(rib.slid - rib.key) < 0.003 ? rib.key : rib.slid; rib.from = 0; rib.at = rib.now * RIB.w * 0.48; } else if (rib.on) { rib.on = false; rib.now = 0; }
    if (rib.now !== rib.sent && (Math.abs(rib.now - rib.sent) > 5e-4 || rib.now === 0)) { rib.sent = rib.now; port?.param('ribbon', rib.now); }
  }
  const copy = (from, to) => { extras.before = values.all(); for (const [w] of PADDLES) values.set(`${to}.${w}`, values.v[`${from}.${w}`]); values.set(to + '.octave', values.v[from + '.octave']); kit.say('LAYER ' + to.toUpperCase(), 'NOW LIKE LAYER ' + from.toUpperCase()); };

  // ---- controls ----
  F.kinds(kit, { skirt: '#2c4950', ridge: '#1c343a', mark: '#14262b' }); const sheet = (w, h, size, cols = 4) => sheetOf(w, h, size, cols), CAP = { y: 0.0056, roughness: 0.72 }, FL = { y: 0.0062, sink: 0.0036, roughness: 0.7, on: flat };
  kit.kind('paddle', { look: 'fader', geo: paddleGeo, y: 0.0002, roughness: 0.42 }).kind('small', { geo: cap(0.0880, 0.0110, 0.0280, 0.0045), words: sheet(0.0840, 0.0195, 54), ...CAP }).kind('letter', { geo: cap(0.0400, 0.0110, 0.0280, 0.0045), words: sheet(0.0340, 0.0220, 60), ...CAP }).kind('copy', { geo: cap(0.0920, 0.0100, 0.0230, 0.0040), words: sheet(0.0880, 0.0180, 46), ...CAP })
    .kind('oct', { geo: cap(0.0390, 0.0120, 0.0360, 0.0050), words: sheet(0.0350, 0.0230, 62, 2), ...FL }).kind('hold', { geo: cap(0.0820, 0.0120, 0.0400, 0.0055), words: sheet(0.0760, 0.0240, 62, 2), ...FL }).kind('lever', { look: 'fader', geo: () => { const g = paddleGeo(); g.scale(1.25, 1.15, 1.25); return g; }, y: 0.0002, roughness: 0.42, on: flat, glow: true });
  F.controls(kit, { choice: '#f3e6ca' });
  LAYERS.forEach((l, r) => { PADDLES.forEach(([w], i) => kit.add('paddle', { id: `${l}.${w}`, param: `${l}.${w}`, name: `${l.toUpperCase()}  ${values.k.get(`${l}.${w}`).label}`, x: px(i), z: ROW[r], w: 0.0480, d: TRAVEL + 0.030, h: 0.0220, travel: TRAVEL, color: HUE[groupOf(i)] })); const o = r ? 'A' : 'B'; kit.add('copy', { id: 'copy' + l, label: 'COPY TO ' + o, tip: `Makes layer ${o} the same as this one, to start from`, text: 'COPY TO ' + o, x: -0.4780, z: ROW[r] + 0.0330, w: 0.0940, d: 0.0250, color: '#9db8b8', act: () => copy(l, r ? 'a' : 'b') }); });
  const E = extras.controls(), S1 = { z: ZT, d: 0.0300 }; kit.add('letter', { ...E.before, x: 0.0130, ...S1, w: 0.0420, color: GOLD }); kit.add('letter', { ...E.next, x: 0.0560, ...S1, w: 0.0420, color: GOLD }); kit.add('small', { ...E.surprise, x: 0.1290, ...S1, w: 0.0900, color: '#f4a3a0' }); kit.add('small', { ...E.back, x: 0.2210, ...S1, w: 0.0900, color: '#f3e6ca' });
  const FB = { base: FLAT + 0.0004 }; kit.add('hold', { ...E.hold, x: -0.4490, z: 0.2150, w: 0.0840, d: 0.0420, ...FB, tint: () => (extras.hold ? '#ffc463' : '#f3e6ca') });
  ['-', '+'].forEach((t, i) => kit.add('oct', { id: i ? 'up' : 'down', label: i ? 'KEYS HIGHER' : 'KEYS LOWER', tip: 'Moves the letters to higher or lower keys (Z and X)', text: i ? '\u25B6' : '\u25C0', x: -0.4700 + i * 0.0420, z: 0.2760, w: 0.0410, d: 0.0380, ...FB, color: '#8fc3c4', act: () => { piano.show(clamp(piano.base + (i ? 12 : -12), 36, 72)); kit.say('THE LETTERS', noteName(piano.base) + ' TO ' + noteName(piano.base + 17)); } }));
  kit.add('lever', { id: 'press', label: 'PRESS HARDER', tip: 'Pull it down: as if you pressed all held keys harder (key B). Or drag a key downwards with the mouse', x: -0.5170, z: 0.2330, w: 0.0480, d: 0.0960, h: 0.0260, ...FB, travel: 0.0600, spring: true, bend: (b) => { press.lever = Math.abs(b); }, color: '#ff9f5a', lit: () => press.now * 0.9 });
  kit.done(); kit.more([strip, ...piano.controls]);
  piano.lit = (p) => { const on = kb.notes.has(p) || extras.ringing.has(p); return on ? 0.30 + 0.9 * press.now : 0; };

  // ---- lights ----
  const lamps = new Many(flat, once('brassLamp', () => new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), RIB.n, { material: new T.MeshBasicMaterial(), cast: false }), cell = RIB.w / RIB.n; for (let i = 0; i < RIB.n; i++) lamps.put(i, RIB.x + (i + 0.5 - RIB.n / 2) * cell, KEYS.y + 0.0065, RIB.z, 0, cell * 0.90, 1, RIB.d * 0.84); const shine = new Float32Array(RIB.n), was = new Float32Array(RIB.n).fill(-1);
  const horn = new T.Mesh(once('brassHorn', hornGeo), new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.28 })); horn.position.set(0.400, AT.top.y + 0.052, -0.166); horn.castShadow = true; group.add(horn); let spin = 0;
  const lcd = new Screen(panel, 0.4900, 0.0360, { px: 2100, color: '#ffc974', back: '#140d0a', bright: 1.45 }); lcd.mesh.position.set(-0.2790, 0.0016, ZT);

  const gear = assemble(kit, {
    info, sound: 'ribbonbrass', group, kb, piano, stand, rail, tall: 0.36, camera: { eye: [0.300, 1.340, 1.080], look: [-0.012, 0.098, 0.030], fov: 31.0 },
    hint: 'Play: A to \' are the white keys, W to P the black ones. Z X: octave. B: press harder. Arrows left and right: the ribbon. 1-8: sounds. Space: hold. Esc: walk away',
    plug(p) { port = values.port = kb.port = extras.port = p; press.sent = rib.sent = 0; }, data: () => ({ params: values.all(), pattern: extras.data() }),
    load(d) { gear.stop(); values.load(d?.params ?? SOUNDS[0].params); extras.load(d?.pattern); piano.show(48); kit.left = 0; },
    press(c) { if (c === strip) { rib.on = false; return true; } if (c.pitch) { press.mouse = 0; press.on = c; press.from = c.hz; } }, release(c) { if (c.pitch) { press.mouse = 0; press.on = null; } },
    turn(c) { return c === strip ? true : undefined; },
    letGo() { extras.letGo(); press.on = null; press.mouse = press.key = press.lever = press.now = 0; strip.held = false; rib.key = 0; rib.on = false; rib.now = 0; if (press.sent) { press.sent = 0; port?.param('press', 0); } if (rib.sent) { rib.sent = 0; port?.param('ribbon', 0); } },
    key(code, down) {
      const n = /^Digit([1-8])$/.exec(code); if (n) { if (down && SOUNDS[n[1] - 1]) { extras.choose(n[1] - 1); kit.say('SOUND ' + n[1], SOUNDS[n[1] - 1].name.toUpperCase()); } return true; }
      if (code === 'KeyB') { press.key = down ? 1 : 0; return true; } if (code === 'ArrowLeft' || code === 'ArrowRight') { const to = code === 'ArrowLeft' ? -1 : 1; if (down) rib.key = to; else if (rib.key === to) rib.key = 0; return true; }
      const id = { KeyZ: 'down', KeyX: 'up', Space: 'hold' }[code]; if (!id) return false; down ? gear.press(id) : gear.release(id); return true;
    },
    update(dt) {
      time += dt; if (press.on) { press.from ??= press.on.hz; press.mouse = clamp(((press.on.hz ?? 0) - (press.from ?? 0)) / 0.045, 0, 1); } hard(dt); slide(dt); const v = values.v; if (rib.on) kb.hands.near([RIB.x + rib.at, KEYS.y + 0.012, RIB.z + 0.012]);
      const a = Math.min(rib.from, rib.at ?? 0), b = Math.max(rib.from, rib.at ?? 0); for (let i = 0; i < RIB.n; i++) { const x = (i + 0.5 - RIB.n / 2) * cell, on = rib.on ? (Math.abs(x - rib.at) < cell * 0.8 ? 1.6 : x >= a && x <= b ? 0.75 : 0) : 0, s = shine[i] = Math.abs(shine[i] - on) < 0.004 ? on : damp(shine[i], on, on ? 40 : 6, dt); if (s !== was[i]) { was[i] = s; const c = i % 8 === 0 ? 1.5 : 1; lamps.rgb(i, 0.50 * c + s * 2.6, 0.075 * c + s * 1.35, 0.085 * c + s * 0.30); } }
      const live = extras.down.size + extras.ringing.size > 0, to = live ? [0, 1.6, 9, 0][v.ensemble] : v.ensemble ? 0.5 : 0; spin = damp(spin, to, 1.5, dt); horn.rotation.y = (horn.rotation.y + spin * dt) % TAU; if (v.ensemble === 3 && live) horn.rotation.y += Math.sin(time * 38) * 0.05 * v.ensembleDepth;
      const t = kit.telling, i = kb.current(); if (t) lcd.show([[t.label, 0.03, 0.50, 0.50, 'left'], [t.text, 0.62, 0.50, 0.58, 'right', '#fff0d2']], null, t.unit === null ? null : [[0.66, 0.5], [0.66 + 0.31 * t.unit, 0.5], [0.66 + 0.31 * t.unit, 0.75], [0.66 + 0.31 * t.unit, 0.25]]);
      else lcd.show([[i >= 0 ? `${i + 1}  ${SOUNDS[i].name.toUpperCase()}` : 'YOUR OWN SOUND', 0.03, 0.50, 0.58, 'left', '#fff0d2'], [rib.on ? `RIBBON ${rib.now > 0 ? '+' : ''}${Math.round(rib.now * [2, 12, 24][v.ribbonReach] * 10) / 10}` : press.now > 0.02 ? `PRESSED ${Math.round(press.now * 100)}` : live ? '' : 'PULL A KEY DOWN: LOUDER, BRIGHTER', 0.97, 0.52, 0.36, 'right']]);
    },
  });
  gear.load(null); gear.update(0.5); return gear;
}
