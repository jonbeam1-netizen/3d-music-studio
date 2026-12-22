// The giant cable synth as a station of the studio (the shape is told in stations/stations.js): four places at one wall.
import * as T from '../lib/three.module.min.js';
import { PLACE, solids } from './place.js';
import { WallNet } from './net.js';
import { plugWall } from './sound/plug.js';
import { WallState } from './state.js';
import { Wall, info } from './wall.js';

/** color(): the colour of this player's cables; id: this player's name on the line to the friends; moved(place): the cables hang differently now, for the still shadows; friends(): the game's Friends (friends/friends.js), then up to four play here at once */
export function wallStation({ scene, room, clock, color = () => '#27b1c9', id = 'me', moved = null, friends = null }) {
  const holder = new T.Group(); holder.position.set(PLACE.x, room.groundY(PLACE.x, PLACE.z), PLACE.z); holder.rotation.y = PLACE.rot; scene.add(holder);
  const state = new WallState(id), wall = new Wall({ materials: room.materials, state, color: color() }); holder.add(wall.group); holder.updateMatrixWorld(true); wall.load(null); state.run(false); let port = null, used = null, wait = 0, hung = '', mine = null, last = 0, net = null; const theirs = [null, null, null, null];
  const face = (s) => ({ // what main.js expects of a piece of gear
    info: { ...info }, name: info.name, tall: 1.55, group: wall.group, panel: wall.group, controls: [], by: {}, sound: null, wall, camera: wall.camera, stand: Wall.placeAt(s), hint: wall.hint, repeats: wall.repeats, get hands() { return used?.s !== s && theirs[s] || wall.hands; }, get running() { return !!state.knob('clock.run') && s === (used ? used.s : 0); },
    key: (code, down) => (wall.key(code, down) ? 'wall' : null), press() {}, release() {}, turn() {}, text: () => null, letGo: () => wall.letGo(), stop: () => state.run(false), pointer: (...a) => wall.pointer(...a), words: () => wall.text(), sight: () => wall.sight(),
    /** How much this player's own robot stands in the way, 0 to 1: it does when the view shows the whole wall. */ clear: (eye, robot) => wall.inTheWay(eye, [robot])[0]?.amount || 0,
  });
  const places = [0, 1, 2, 3].map((s) => { const g = Wall.placeAt(s); return { id: 'wall' + (s + 1), holder, place: { x: PLACE.x + g.x, z: PLACE.z + g.z, rot: PLACE.rot, name: PLACE.name }, gear: face(s), fixed: true, own: true, ask: 'Play the giant cable synth', front: [g.x, 0, 1.25], reach: 0.72, s,
    /** A friend stands there: this place is not free, so its neighbours reach further. */ near: (x, z) => (net?.taken.has(s) ? Infinity : Math.hypot(PLACE.x + g.x - x, PLACE.z + 1.25 - z) / (net?.taken.size ? 1.3 : 0.72)) }; });
  const me = {
    id: 'wall', name: 'the giant cable synth', places, wall, state, holder, solids,
    data: () => (mine ? { ...mine, kept: wall.keptPatches } : wall.data()), load: (d) => wall.load(d), // a guest's own wall is remembered, not the host's
    /** Into a room with friends (wall/WIRING.md). id: my name there; now(): the shared clock in ms; host: is the room mine? */
    enterRoom({ id: name, now, host }) { if (!host && !mine) mine = wall.data(); state.enter({ id: name, now, bring: host }); },
    leaveRoom() { state.enter({ id, now: () => performance.now(), bring: true }); state.onSend = null; if (mine) { const d = { ...mine, kept: wall.keptPatches }; mine = null; wall.load(d); state.run(false); } },
    async listen(sound) { port = await plugWall(sound); wall.plug(port); },
    stop() { state.run(false); state.letGo(); },
    update(dt, now, away) {
      last = performance.now(); net?.update(dt, now); for (let s = 0; s < 4; s++) { const w = net?.taken.get(s); theirs[s] = w ? wall.handsOf(w, s, dt) : null; }
      if (now !== used) { if (now) { wall.color = color(); wall.stand(now.s); wall.look(now.s); if (!used) wall.view.now = { ...wall.view.to }; } used = now; }
      wall.walk = null; if (now && wall.station !== now.s) { if (net?.taken.has(wall.station)) wall.stand(now.s); /* only the view goes there */ else wall.walk = places[wall.station]; }
      if (wait > 0 && (wait -= dt) <= 0) { const now = state.cables().map((c) => c.from + c.into).join(); if (now !== hung) { hung = now; moved?.(PLACE); } }
      if (port) port.beat(clock); state.studio(clock.bpm, clock.running); wall.update(dt, port?.levels ?? null, !!now || away < 14, now ? 0 : away);
    },
  };
  wall.listen(() => { wait = 1.5; me.changed?.(); }); wall.onKeep = () => me.changed?.(); net = me.net = friends && new WallNet({ friends, me, places, color });
  // the big desk lies over the picture, or another tab is in front: nothing is drawn, but friends play on
  setInterval(() => { const t = performance.now(), dt = (t - last) / 1000; if (dt < 0.25) return; last = t; net?.update(dt, used); if (port) port.beat(clock); state.studio(clock.bpm, clock.running); state.update(Math.min(dt, 1.1)); }, 90);
  return me;
}
