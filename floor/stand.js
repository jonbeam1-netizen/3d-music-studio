// The stand beside the floor: a small walnut lectern with every setting of the floor on one panel, and a tiny floor
// in its corner that shows what the big one does. The same shape as a piece of gear (gear/gear.js).
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, lathe, rbox, tube } from '../core/geo.js';
import { ROOM_GEAR } from '../sound/gear/roomGear.js';
import { Many, Screen, Values, face, printed } from '../gear/parts.js';
import { Kit, assemble, cap } from '../gear/kit.js';
import { Front, sheetOf, slope, wedge } from '../gear/front.js';
import { Shelf } from '../gear/keyboard.js';
import { Hands } from '../gear/hands.js';
import { ACROSS, DEEP, TILES } from './place.js';
import { COLOURS, SHOWS } from './shows.js';

export const info = { id: 'floor', name: 'floor of lights', short: 'Floor of lights: walk, run and jump on it' };
const G = ROOM_GEAR.floor, light = (o) => Object.freeze({ min: 0, group: 'LIGHTS', ...o });
/** Settings that only the lights know. */
export const LIGHTS = Object.freeze([
  light({ id: 'show', label: 'LIGHT SHOW', max: SHOWS.length - 1, default: 1, steps: SHOWS, tip: 'What the tiles do by themselves. They follow the beat, and rest when none runs' }), light({ id: 'colours', label: 'COLOURS', max: COLOURS.length - 1, default: 0, steps: COLOURS, tip: 'The colours of the show. Your steps always have the colour of your robot' }),
  light({ id: 'glow', label: 'LIGHT', max: 1, default: 0.55, tip: 'How bright the floor is' }), light({ id: 'trail', label: 'TRAIL', max: 1, default: 0.45, tip: 'How long your footprints and tiles glow on behind you' }),
]);
const SWITCH = Object.freeze({ id: 'on', label: 'SOUND', min: 0, max: 1, default: 0, steps: ['OFF', 'ON'], group: 'SOUND', tip: 'The sound of the floor, for everybody in the room (key 0). The lights always play' });
export const KNOBS = [...G.knobs, ...LIGHTS, SWITCH], /** not for the instrument */ LIGHT_IDS = new Set([...LIGHTS, SWITCH].map((k) => k.id));
const SHOW_OF = [1, 3, 4, 2, 4, 6, 5, 7], SOUNDS = G.sounds.map((s, i) => ({ name: s.name, params: { ...s.params, show: SHOW_OF[i] } }));

const SIGN = { w: 0.400, d: 0.092 }, UP = 0.800, WIDE = 0.700, PW = 0.668, PD = 0.372, LEAN = 0.52, LOW = { y: 0.052, z: 0.180 }, AT = slope(LOW, LEAN, PD), INK = '#f7ead0', NIGHT = '#191420', GOLD = '#f2b83e', TEAL = '#4fcfbe', ROSE = '#f283a4', SKY = '#8fb8f0';
const COL = [-0.2475, -0.0825, 0.0825, 0.2475], HEAD = -0.0560, ROW = [-0.0080, 0.0400, 0.0880], KNOB = 0.1300, kx = (i) => -0.3060 + i * 0.0470 - (i > 7 ? 0.0320 : 0) - (i > 12 ? 0.0320 : 0), Z1 = -0.1550, Z2 = -0.0990;
const F = new Front(KNOBS, { ink: INK, words: 0.0083, r: 0.0125 });
[['NOTES', GOLD, ['mood', 'key', 'layout']], ['SOUND', TEAL, ['voice', 'octave', 'robots']], ['BAND', ROSE, ['groove', 'wakes', 'snap']], ['LIGHTS', SKY, ['show', 'colours', null]]].forEach(([name, c, ids], i) => {
  F.head(name, COL[i] - 0.0760, COL[i] + 0.0760, HEAD, c); ids.forEach((id, r) => id && F.choice(id, COL[i], ROW[r], 0.1500, { d: 0.0250, color: '#f3e6ca' })); });
F.knob('glow', COL[3] - 0.0380, ROW[2] - 0.0080, { color: SKY }).knob('trail', COL[3] + 0.0380, ROW[2] - 0.0080, { color: SKY });
[['bright', TEAL], ['attack', TEAL, 'SOFT'], ['release', TEAL, 'GLOW'], ['stay', TEAL, 'STAY'], ['sparkle', TEAL], ['feet', TEAL, 'FEET'], ['touch', TEAL], null, ['drums', ROSE], ['bass', ROSE], ['chords', ROSE], ['swing', ROSE], null, ['tune', GOLD], ['volume', GOLD]].forEach((k, i) => k && F.knob(k[0], kx(i), KNOB, { color: k[1], ...(k[2] ? { text: k[2] } : {}) }));

const print = () => printed(PW, PD, (p) => {
  p.x.fillStyle = NIGHT; p.x.fillRect(0, 0, 4096, 4096); p.grain(6000, 'rgba(230,210,255,.03)', 'rgba(0,0,0,.12)'); p.frame(0, 0, PW - 0.008, PD - 0.008, 0.008, 'rgba(201,160,82,.75)', 0.0013); F.print(p);
  for (const x of [-0.165, 0, 0.165]) p.line(x, HEAD - 0.006, x, 0.1060, 'rgba(247,234,208,.18)', 0.0010); p.field(0.2650, Z1 + 0.0030, 0.1080, 0.0560, 0.005, '#0b090d');
});
function shell(materials) {
  const B = new Batch(), g = new T.Group();
  B.within([0, UP, 0], [0, 0, 0], 1, () => { B.add('lacquer', wedge(WIDE, LOW, AT.top, AT.top.z - 0.045), { c: '#6f4429' }); for (const s of [-1, 1]) B.add('metal', rbox(0.010, 0.012, 0.300, 0.003, 2), { p: [s * (WIDE / 2 + 0.006), 0.060, 0.010], c: '#c9a052' }); });
  B.add('lacquer', rbox(0.085, UP - 0.02, 0.085, 0.014, 3), { p: [0, UP / 2 + 0.01, -0.020], c: '#5f3a23' }); B.add('metal', lathe([[0.060, 0], [0.066, 0.006], [0.060, 0.024], [0.047, 0.030]], 4), { p: [0, 0.030, -0.020], r: [0, Math.PI / 4, 0], c: '#c9a052' });
  B.add('lacquer', rbox(0.420, 0.034, 0.330, 0.014, 3), { p: [0, 0.017, -0.010], c: '#6f4429' }); for (const x of [-1, 1]) for (const z of [-1, 1]) B.add('matte', cyl(0.020, 0.022, 0.008, 14), { p: [x * 0.175, 0.004, -0.010 + z * 0.130], c: '#15110f' });
  B.add('satin', tube([[0.02, UP - 0.05, -0.066], [0.03, 0.40, -0.082], [0.02, 0.05, -0.090], [0.01, 0.012, -0.17], [-0.01, 0.010, -0.26]], 0.0060, 40, 8), { c: '#1d1a1b' }); B.build(materials, g); return g;
}

/** ctx: { materials, floor }: floor = { light: 48 x 4 numbers, playing, energy, stop() } */
export function build({ materials, floor }) {
  const group = shell(materials), panel = new T.Group(); group.name = info.name; panel.position.set(0, UP + AT.y, AT.z); panel.rotation.x = LEAN; group.add(panel); panel.add(face(print(), PW, PD, 0.7));
  const values = new Values(KNOBS), kit = new Kit('floor', { panel, group, values }), shelf = new Shelf({ values, presets: SOUNDS, limit: 8 }), rest = () => { const { on, ...v } = values.all(); return v; }; for (const p of shelf.presets) delete p.params.on; /* a sound never touches the switch */ let before = null, wait = 0;
  const rail = { y: UP + 0.050, z: 0.235 }, hands = new Hands({ L: [-0.300, UP + 0.045, 0.235], R: [-0.120, UP + 0.045, 0.235] }, { shoulders: [-0.55, -0.22], range: [-0.34, 0.33], look: [0, UP + 0.10, 0] });
  const keep = () => { before = rest(); }, choose = (i) => { keep(); shelf.choose(i); kit.say('SOUND ' + (i + 1), SOUNDS[i].name.toUpperCase()); }, any = (n) => Math.floor(Math.random() * n);
  const surprise = () => { keep(); const s = (id, v) => values.set(id, v), k = (id) => values.k.get(id).max + 1; s('voice', any(k('voice'))); s('mood', any(k('mood'))); s('key', any(12)); s('layout', any(3)); s('groove', 1 + any(k('groove') - 1)); s('robots', any(3)); s('show', 1 + any(7)); s('colours', Math.random() < 0.5 ? 0 : 1 + any(5)); s('bright', 0.25 + 0.4 * Math.random()); s('sparkle', 0.6 * Math.random()); s('release', 0.2 + 0.5 * Math.random()); s('swing', 0.5 * Math.random()); kit.say('SURPRISE', 'GO AND STEP ON IT'); };
  F.kinds(kit, { skirt: '#3a2f45', ridge: '#241c2c', mark: '#1b1420' }); const CAP = { y: 0.0056, roughness: 0.72 };
  kit.kind('sound', { geo: cap(0.0770, 0.0110, 0.0320, 0.0045), words: { ...sheetOf(0.0730, 0.0270, 44), wrap: true }, ...CAP }).kind('small', { geo: cap(0.0790, 0.0110, 0.0240, 0.0045), words: sheetOf(0.0750, 0.0180, 48), ...CAP }); F.controls(kit, {});
  SOUNDS.forEach((s, i) => kit.add('sound', { id: 'sound' + (i + 1), label: s.name.toUpperCase(), tip: `A whole floor: sound, notes, band and lights (key ${i + 1})`, text: s.name.toUpperCase(), x: -0.2870 + i * 0.0820, z: Z2, w: 0.0790, d: 0.0340, act: () => choose(i), tint: () => (shelf.current() === i ? '#ffd58a' : '#e6d3b0'), lit: () => (shelf.current() === i ? 0.5 : 0) }));
  kit.add('small', { id: 'surprise', label: 'SURPRISE', tip: 'A new floor out of everything there is (key R)', text: 'SURPRISE', x: 0.1600, z: Z1 - 0.0100, w: 0.0810, d: 0.0260, color: '#f3b3ca', act: surprise });
  kit.add('small', { id: 'back', label: 'ONE BACK', tip: 'Goes back to the floor before this one (key B)', text: 'ONE BACK', x: 0.1600, z: Z1 + 0.0170, w: 0.0810, d: 0.0260, color: '#dcd3e6', act: () => { if (!before) { kit.say('ONE BACK', 'NOTHING YET'); return; } const now = rest(); for (const id in before) values.set(id, before[id]); before = now; kit.say('ONE BACK', 'THE FLOOR BEFORE'); } });
  // the switch: a sign on the top edge, lit when the sound is on, to be read from both sides
  const sign = new T.Group(); sign.position.set(-0.0300, 0.0800, -PD / 2 - 0.0560); sign.rotation.x = 1.12 - LEAN; panel.add(sign);
  { const B = new Batch(); for (const x of [-1, 1]) B.add('metal', cyl(0.0060, 0.0060, 0.0900, 12), { p: [x * 0.1500, -0.0100, 0.0700], r: [Math.PI / 2, 0, 0], c: '#c9a052' }); B.build(materials, sign); }
  kit.kind('power', { geo: cap(SIGN.w, 0.0220, SIGN.d, 0.0080), on: sign, y: 0, sink: 0.004, glow: false, roughness: 0.6 }).add('power', { id: 'power', param: 'on', x: 0, z: 0, w: SIGN.w, d: SIGN.d, h: 0.030, color: '#2a211d' });
  kit.done();
  const plate = new Screen(sign, SIGN.w - 0.018, SIGN.d - 0.018, { px: 2400 }), back = new T.Mesh(plate.mesh.geometry, plate.mesh.material); plate.mesh.position.y = 0.0116; back.rotation.set(Math.PI / 2, 0, Math.PI); back.position.y = -0.0116; sign.add(back);
  const lcd = new Screen(panel, 0.4150, 0.0460, { px: 2100, color: '#ffc974', back: '#140d0a', bright: 1.45 }); lcd.mesh.position.set(-0.1130, 0.0016, Z1 + 0.0030);
  const mini = new Many(panel, new T.PlaneGeometry(0.0105, 0.0070).rotateX(-Math.PI / 2), TILES, { material: new T.MeshBasicMaterial(), cast: false }); for (let t = 0; t < TILES; t++) mini.put(t, 0.2650 + (t % ACROSS - (ACROSS - 1) / 2) * 0.0124, 0.0020, Z1 + 0.0030 - (Math.floor(t / ACROSS) - (DEEP - 1) / 2) * 0.0086);
  const KEYS = { Digit0: 'power', KeyR: 'surprise', KeyB: 'back' };
  const gear = assemble(kit, {
    info, group, rail, hands, tall: 1.14, own: true, stand: { x: -0.470, z: 0.560, heading: 2.66 }, camera: { eye: [0.230, 1.680, 0.810], look: [-0.005, 0.932, -0.036], fov: 34.6 }, plays: 'the floor of lights',
    presets: SOUNDS,
    plug(p) { values.port = shelf.port = p; }, data: () => ({ params: rest() }), load(d) { values.load({ ...(d?.params ?? SOUNDS[0].params), on: 0 }); before = null; kit.left = 0; }, stop() { floor.stop?.(); },
    key(code, down) { const n = /^Digit([1-8])$/.exec(code); if (n) { if (down) choose(n[1] - 1); return 'sound' + n[1]; } const id = KEYS[code]; if (!id) return false; down ? gear.press(id) : gear.release(id); return id; },
    update(dt) {
      if ((wait -= dt) < 0) { wait = 0.045; const l = floor.light; for (let t = 0; t < TILES; t++) { const o = t * 4, h = l[o + 3] * 0.4; mini.rgb(t, 0.02 + l[o] + h, 0.02 + l[o + 1] + h, 0.02 + l[o + 2] + h); } }
      const on = !!values.v.on; plate.back = on ? '#7be0a0' : '#120d0c'; plate.mesh.material.color.setScalar(on ? 1.25 : 0.95); plate.show([[on ? 'SOUND ON' : 'SOUND OFF', 0.5, 0.53, 0.74, 'center', on ? '#0c2416' : '#f0c9a0']]);
      const t = kit.telling, i = shelf.current(); if (t) lcd.show([[t.label, 0.03, 0.50, 0.42, 'left'], [t.text, 0.97, 0.50, 0.46, 'right', '#fff0d2']], t.unit === null ? null : t.unit);
      else lcd.show([[i >= 0 ? `${i + 1}  ${SOUNDS[i].name.toUpperCase()}` : 'YOUR OWN FLOOR', 0.03, 0.50, 0.44, 'left', '#fff0d2'], [floor.playing ? 'THE BAND PLAYS' : !on ? 'ONLY LIGHT' : floor.robots ? 'DANCE!' : 'STEP ON IT', 0.97, 0.52, 0.32, 'right']]);
    },
  });
  gear.values = values; Object.defineProperty(gear, 'hint', { get: () => `0: sound ${values.v.on ? 'off' : 'on'}. 1-8: whole floors. R: surprise. B: one back. Esc: walk away` }); Object.defineProperty(gear, 'running', { get: () => !!floor.playing, set() {} }); gear.load(null); gear.update(0.5); return gear;
}
