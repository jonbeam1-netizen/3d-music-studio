// The mixing desk beside the big desk: one strip for every table, one for the giant synth, one for bowls, dice and floor, one for the effects board, and the whole studio.
// It remembers the whole mix of the room (sound.mixer with it), so nothing else has to.
import * as T from '../lib/three.module.min.js';
import * as MIX from '../mixer/console.js';
import { besideStrip, boardStrip, nameOf, spotStrip, wallStrip, SPOT_COLOURS } from '../mixer/strips.js';

const LEVEL = ['low', 'medium', 'high'], BACK = 1.05, UP = 0.010;
/** more: strips of other instruments ([] or a list). send(list): the turned controls, for friends. */
export function mixerStation({ scene, room, camera, sound, spots, meter, fx, more = [], send }) {
  const strips = spots.list.map((s, i) => spotStrip(sound.mixer, s.id, { name: () => nameOf(s.gear.info), color: SPOT_COLOURS[i] }));
  const at = (id) => sound.levelAt(id); strips.push(...more, wallStrip(sound.mixer, at), besideStrip(sound.mixer, at), boardStrip(sound.mixer, at));
  const desk = MIX.build({ mixer: sound.mixer, strips, meter, materials: room.materials, outputOf: (id) => sound.outputOf(id), send: (list) => { me.changed?.(); send?.(list); } });
  const holder = new T.Group(), P = MIX.PLACE; holder.position.set(P.x, room.groundY(P.x, P.z), P.z); holder.rotation.y = P.rot; holder.add(desk.group); scene.add(holder); holder.updateMatrixWorld(true);
  // one step back and a little up, so that the name plate and the loudness screen are whole; a fader still follows the mouse
  const seen = desk.camera, view = { eye: [...seen.eye], look: [...seen.look], fov: seen.fov }, turn = desk.turn; desk.camera = view; desk.ownScreen = true; desk.turn = (id, amount, dx = 0, dy = 0) => turn(id, amount, dx, dy * BACK);
  const stepBack = () => { for (let k = 0; k < 3; k++) { const up = k === 1 ? UP : 0; view.look[k] = seen.look[k] + up; view.eye[k] = seen.look[k] + (seen.eye[k] - seen.look[k]) * BACK + up; } }; stepBack();
  // Saved before the effects board had a real strip: its fader was the board's own level, and MUTE had turned that to nothing.
  const early = (o) => { if (!o) return; if (Number.isFinite(o.volume)) fx.level = o.volume; sound.mixer.set('board', 'mute', o.mute ? 1 : 0); };
  const me = {
    id: 'mixer', name: 'the mixing desk', desk, places: [{ id: 'mixer', holder, place: { ...P, name: 'Mixing desk' }, gear: desk, fixed: true, ask: 'Use the mixing desk', around: [0.84, 0.35], front: [0, 0, 0.95], reach: 0.75 }],
    solids: (S) => desk.solids(S), quality: (n) => desk.setQuality(LEVEL[n]), data: () => desk.data(), load: (d) => { if (!d) return; desk.load(d); early(d.others?.board); },
    draw: (r, c, dt) => { desk.update(dt, camera.position); stepBack(); },
    listen(s) { s.watchLevels((v) => desk.levels(v)); },
  };
  sound.mixer.watch(() => me.changed?.()); return me;
}
