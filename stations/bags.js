// The basement as a station (the shape is told in stations.js): sitting down in a bean bag, and the dimmer.
// Four bags are for lying back, looking around and listening; the two before the old TV belong to it (tv/station.js), here they
// only give way and sink in. How low the light is counts for the whole room, like the effects board (friends/friends.js, ROOM).
import * as T from '../lib/three.module.min.js';
import { SEAT } from '../world/beanbags.js';
import { BAGS, FLOOR } from '../world/basement.js';
import { DIMMER } from '../world/hangout.js';
import { clamp, damp, smooth, wrapAngle } from '../core/util.js';

const HEAD = [0, 0.80, -0.16], START = { yaw: 0.42, pitch: -0.20, dist: 1.75 }, LEVELS = ['The light is on', 'The light is low', 'Only the stars'], NEXT = ['Turn the light low', 'Turn the light off', 'Turn the light on'];
const UP = new T.Vector3(0, 1, 0);
/** below: the room (world/basement.js, Below); robots(): everybody here; friends(): the game's Friends or null; say(words); mouse(): how the walking camera answers to it */
export function bagStation({ below, robots, friends = () => null, say = () => {}, mouse = () => ({ speed: 1, flip: false }) }) {
  const holder = new T.Group(); below.group.add(holder); const info = { id: 'bag', name: 'BEAN BAG', short: 'BEAN BAG' }, still = new T.Vector3(); let light = 0, used = null;
  const place = ([x, z, turn], i) => {
    const h = new T.Group(); h.position.set(x, FLOOR, z); h.rotation.y = turn; holder.add(h); h.updateWorldMatrix(true, false); const at = (p) => h.localToWorld(new T.Vector3(...p)).toArray(), foot = (s) => ({ p: at([s * SEAT.feet[0], SEAT.feet[1], SEAT.feet[2] + (s > 0 ? 0.05 : 0)]), pitch: 0, yaw: turn + s * 0.2 });
    const seat = { p: at(SEAT.hips), lean: SEAT.lean, turn: 0, L: foot(1), R: foot(-1) }, camera = { eye: [0, 1.3, -1.6], look: [0, 0.75, 1], fov: 54 }, now = { ...START }, to = { ...START }, o = new T.Vector3(), d = new T.Vector3(), head = [0, 0.8, 2];
    const arm = (s) => ({ p: [s * 0.15, 0.475, 0.17], dir: [-s * 0.30, -0.10, 1], palm: [0, -1, 0], curl: 0.35, elbow: new T.Vector3(s, 0.30, -0.15) }), hands = { L: arm(1), R: arm(-1), look: head, seat }, solid = below.bagSolids[i];
    const gear = {
      info, name: 'bean bag', tall: 0.85, group: h, controls: [], by: {}, sound: null, running: false, camera, stand: { x: 0, z: 0.16, heading: 0 }, hands, hint: 'Drag the mouse: look around, also up at the ceiling. Wheel: closer. Esc: get up',
      key: () => null, press() {}, release() {}, turn() {}, letGo() {}, stop() {}, text: () => null, words: () => null, sight: () => ({ see: null, mouse: null }), clear: () => 0,
      pointer(type, _, e) { if (type === 'move' && e) { const { speed, flip } = mouse(); to.yaw -= e.dx * 0.0046 * speed; to.pitch = clamp(to.pitch - e.dy * 0.0042 * speed * (flip ? -1 : 1), -0.80, 1.35); } else if (type === 'wheel') to.dist = clamp(to.dist * Math.exp(e.delta * 0.0009), 0.9, 3.2); },
      fresh() { Object.assign(to, START); Object.assign(now, to); },
      look(dt) { // the camera goes around the one who sits; looking up it comes in over the head, so that nothing is between it and the ceiling
        for (const q in now) now[q] = damp(now[q], to[q], 11, dt); const { yaw, pitch } = now, c = Math.cos(pitch), v = [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c], away = now.dist * (1 - 0.94 * smooth(0.05, 0.75, pitch)), high = 0.36 + Math.max(0, -pitch) * now.dist * 0.75;
        o.set(...HEAD).setY(HEAD[1] + 0.30); h.localToWorld(o); d.set(-Math.sin(yaw) * away, high - 0.30, -Math.cos(yaw) * away); const len = d.length(); d.divideScalar(len).applyAxisAngle(UP, turn); const free = below.solids.cast(o, d, len, 0.16) / len;
        const eye = camera.eye; eye[0] = HEAD[0] - Math.sin(yaw) * away * free; eye[1] = Math.min(HEAD[1] + 0.30 + (high - 0.30) * free, 2.05); eye[2] = HEAD[2] - Math.cos(yaw) * away * free; camera.look = [eye[0] + v[0], eye[1] + v[1], eye[2] + v[2]]; camera.fov = 54 + 22 * smooth(0.25, 0.9, pitch); // up there: a whole picture of stars at once
        const w = clamp(wrapAngle(yaw), -1.1, 1.1); head[0] = Math.sin(w) * 2; head[1] = 0.85 + Math.tan(clamp(pitch + 0.15, -0.4, 0.9)) * 2; head[2] = Math.cos(w) * 2; // the robot looks where the player looks
      },
    }; gear.look(1);
    return { id: 'bag' + (i + 1), holder: h, place: { x, z, rot: turn, name: 'Basement' }, gear, fixed: true, own: true, ask: 'Flop into the bean bag', box: new T.Box3(new T.Vector3(x - 0.5, FLOOR, z - 0.5), new T.Vector3(x + 0.5, FLOOR + 0.7, z + 0.5)), solid, near(px, pz) { return friends()?.at(this) ? Infinity : Math.hypot(px - x, pz - z) / 0.98; } };
  };
  const seats = BAGS.map(place).slice(2), knob = new T.Mesh(new T.CylinderGeometry(0.024, 0.027, 0.024, 28), new T.MeshStandardMaterial({ color: '#2b1d16', roughness: 0.4 })), mark = new T.Mesh(new T.BoxGeometry(0.004, 0.002, 0.018), new T.MeshBasicMaterial({ color: '#ffd9a0' }));
  { const g = new T.Group(); g.position.set(DIMMER.x, FLOOR + DIMMER.y, DIMMER.z); g.rotation.set(0, -Math.PI / 2, 0); knob.rotation.x = Math.PI / 2; knob.position.z = 0.02; mark.position.set(0, 0.0125, -0.013); knob.add(mark); g.add(knob); holder.add(g); }
  const turn = () => { light = (light + 1) % 3; say(LEVELS[light]); station.changed?.(); };
  const switchGear = { info: { id: 'dimmer', name: 'DIMMER', short: 'DIMMER' }, name: 'light', tall: 0.2, group: knob, controls: [], by: {}, running: false, stop() {}, letGo() {}, camera: { eye: [0, 0, 1], look: [0, 0, 0], fov: 40 }, stand: { x: 0, z: 0.6, heading: Math.PI } }, sw = new T.Group(); sw.position.set(DIMMER.x, FLOOR + DIMMER.y, DIMMER.z); sw.rotation.y = -Math.PI / 2; holder.add(sw);
  const dimmer = { id: 'dimmer', holder: sw, place: { x: DIMMER.x - 0.5, z: DIMMER.z, rot: -Math.PI / 2, name: 'Basement' }, gear: switchGear, fixed: true, own: true, get ask() { return NEXT[light]; }, box: new T.Box3(new T.Vector3(DIMMER.x - 0.12, FLOOR + DIMMER.y - 0.14, DIMMER.z - 0.14), new T.Vector3(DIMMER.x + 0.08, FLOOR + DIMMER.y + 0.14, DIMMER.z + 0.14)), near: (x, z) => Math.hypot(x - DIMMER.x + 0.42, z - DIMMER.z) / 0.72, enter: turn };
  const press = BAGS.map(() => ({ k: 0, v: 0 }));
  const station = {
    id: 'basement', name: 'the basement', places: [...seats, dimmer], holder, get light() { return light; }, turn,
    data: () => ({ light }), load(d) { light = clamp(Math.round(d?.light) || 0, 0, 2); },
    update(dt, at) {
      if (at !== used) { if (at?.gear.fresh) at.gear.fresh(); used = at; } used?.gear.look?.(dt);
      below.dim(light); knob.rotation.y = damp(knob.rotation.y, [-2.2, 0, 2.2][light], 9, dt);
      const all = robots(); BAGS.forEach(([x, z], i) => { // a bag gives way to whoever sits in it, and only closes again when he has left it
        const s = below.bagSolids[i], q = press[i]; let on = false, close = false; for (const r of all) { const d = Math.hypot(r.x - x, r.z - z); if (d < 0.66) close = true; if (d < 0.5 && r.seatK > 0.55) on = true; }
        const sits = all.some((r) => r.goal && Math.hypot(r.goal.x - x, r.goal.z - z) < 0.4); s.walk = sits ? false : s.walk || !close;
        q.v += ((on ? 1 : 0) - q.k) * 160 * dt - q.v * 11 * dt; q.k += q.v * dt; const m = below.bagMeshes?.[i]; if (m && Math.abs(q.k - (q.shown ?? 9)) > 0.002) { q.shown = q.k; m.scale.set(1 + 0.028 * q.k, 1 - 0.075 * q.k, 1 + 0.022 * q.k); m.updateMatrix(); }
      });
    },
  };
  return station;
}
