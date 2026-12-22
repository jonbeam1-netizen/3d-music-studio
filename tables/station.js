// A round table for four as a station of the studio (the shape is told in stations/stations.js): four seats around it.
// The table itself (bowls/table.js, dice/table.js) only knows its own top; this file seats the players, turns everything
// to the seat they look from, moves the camera and brings friends together.
//
// A table has: group, state (tables/shared.js), info, hint, repeats, radius, stand (metres from the middle), view { eye, look, fov } as seen from
// the south seat, and
//   sit(seat, seats)      my seat 0..3 (south, east, north, west), or -1
//   pointer(type, ray, e) the mouse as in wall/wall.js; ray seen from my seat (as if I sat in the south)      words()  key(code, down)  letGo()
//   hands(seat, who, dt)  the hands of the robot there, as seen from its seat; who: a friend, or null = me
//   see()                 { see: [[x, y, z]...], mouse: [x, y, z] | null } seen from my seat: what must stay visible
//   update(dt, { seat, away, seen, taken })      running      stop()  quality(level)  listen(sound)  forget(d) = what is not remembered
import * as T from '../lib/three.module.min.js';
import { wrapAngle } from '../core/util.js';
import { TableNet } from './net.js';

export const SEATS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
/** From a seat to the table, and with -a back. */
export const turn = ([x, y, z], a) => { const s = Math.sin(a), c = Math.cos(a); return [x * c + z * s, y, z * c - x * s]; };
const V = (p) => new T.Vector3(...p);

/** friends(): the game's Friends (friends/friends.js), then up to four play here at once. at: { x, z } the middle */
export function tableStation({ id, name, where, ask, at, table, scene, room, friends = null }) {
  const holder = new T.Group(); holder.position.set(at.x, room.groundY(at.x, at.z), at.z); scene.add(holder); holder.add(table.group); holder.updateMatrixWorld(true);
  const { state } = table, theirs = [null, null, null, null], camera = { eye: [0, 1.6, 1], look: [0, 0.8, 0], fov: table.view.fov }; let seat = 0, used = null, last = 0, mine = null, net = null, angle = 0, own = null, walk = null;
  const aim = () => { camera.eye = turn(table.view.eye, angle); camera.look = turn(table.view.look, angle); camera.fov = table.view.fov; }; aim();
  const local = new T.Ray(), inv = new T.Matrix4(), rot = new T.Matrix4(), rayOf = (ray) => { if (!ray) return null; holder.updateWorldMatrix(true, false); inv.copy(holder.matrixWorld).invert(); inv.premultiply(rot.makeRotationY(-SEATS[seat])); return local.copy(ray).applyMatrix4(inv); };
  const turnHand = (h, a) => ({ ...h, p: turn(h.p, a), dir: turn(h.dir, a), palm: turn(h.palm, a), ...(h.elbow ? { elbow: h.elbow } : {}) }), turnHands = (h, a) => h && { L: turnHand(h.L, a), R: turnHand(h.R, a), look: turn(h.look, a) };
  const world = (p, a) => holder.localToWorld(V(turn(p, a)));
  const face = (s) => ({ // what main.js expects of a piece of gear
    info: table.info, name: table.info.name, tall: 1.12, group: table.group, panel: table.group, controls: [], by: {}, sound: null, camera, stand: { x: turn([0, 0, table.stand], SEATS[s])[0], z: turn([0, 0, table.stand], SEATS[s])[2], heading: Math.PI }, hint: table.hint, repeats: table.repeats || [],
    get hands() { table.taken?.(s); return used?.s !== s && theirs[s] || own; }, get running() { return table.running && s === (used ? used.s : 0); }, wall: { get walk() { return walk; } }, // main.js asks here whether to walk on to another place
    key: (code, down) => (table.key(code, down) ? id : null), press() {}, release() {}, turn() {}, text: () => null, letGo: () => table.letGo(), stop: () => table.stop(), pointer: (type, ray, e) => table.pointer(type, rayOf(ray), e || {}), words: () => table.words(),
    sight: () => { const q = table.see(), a = SEATS[seat]; return { see: q.see.map((p) => world(p, a)), mouse: q.mouse && world(q.mouse, a) }; }, clear: () => (table.near > 0.25 ? Math.min(1, table.near * 1.1) : 0), // looking down at the plate, one's own head and its cables hang in between
  });
  const places = SEATS.map((r, s) => { const g = turn([0, 0, 1], r); return { id: id + (s + 1), holder, place: { x: at.x + g[0], z: at.z + g[2], rot: r, name: where }, gear: face(s), fixed: true, own: true, ask, reach: 0.75, s,
    /** A friend sits there: this seat is not free, so its neighbours reach further. */ near: (x, z) => (net?.taken.has(s) ? Infinity : Math.hypot(at.x + g[0] - x, at.z + g[2] - z) / (net?.taken.size ? 1.15 : 0.75)) }; });
  const me = {
    id, name, places, table, state, holder, solids: (S) => S.post(at.x, at.z, table.radius, 0, 0.8), get net() { return net; },
    data: () => table.forget({ ...(mine || state.data()) }), load: (d) => state.load(d && table.forget(d)), // a guest's own table is remembered, not the host's
    enterRoom({ id: who, now, host }) { if (!host && !mine) mine = state.data(); state.enter({ id: who, now, bring: host }); },
    leaveRoom() { state.enter({ id: 'me', now: () => performance.now(), bring: true }); state.onSend = null; if (mine) { const d = mine; mine = null; state.load(table.forget(d)); } },
    move(s) { seat = s; walk = places[s]; }, listen: (sound) => table.listen(sound), stop: () => table.stop(), quality: (l) => table.quality?.(l),
    update(dt, now, away) {
      last = performance.now(); net?.update(dt, now); if (now !== used) { if (now) { seat = now.s; if (!used) angle = SEATS[seat]; } used = now; table.sit(now ? now.s : -1); } if (walk && now === walk) walk = null; if (!now) walk = null;
      angle += wrapAngle(SEATS[seat] - angle) * (1 - Math.exp(-4 * dt)); aim(); own = now ? turnHands(table.hands(now.s, null, dt), SEATS[now.s]) : null; for (let s = 0; s < 4; s++) { const w = net?.taken.get(s); theirs[s] = w ? turnHands(table.hands(s, w, dt), SEATS[s]) : null; }
      table.update(dt, { seat: now ? now.s : -1, away: now ? 0 : away, seen: !!now || away < 13, taken: net?.taken || null, colorOf: (w) => net?.colorOf(w) });
    },
  };
  const before = state.onChange; state.onChange = (fields, w) => { before?.(fields, w); me.changed?.(); }; if (friends) net = new TableNet({ kind: id, friends, me, places });
  // the big desk lies over the picture, or another tab is in front: nothing is drawn, but friends play on
  setInterval(() => { const t = performance.now(), dt = (t - last) / 1000; if (dt < 0.25) return; last = t; net?.update(dt, used); table.idle?.(Math.min(dt, 1.1)); state.update(Math.min(dt, 1.1)); }, 90);
  return me;
}
