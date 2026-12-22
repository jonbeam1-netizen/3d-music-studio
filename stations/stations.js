// One way in for everything a robot can walk up to and use: the six gear spots, the effects board, the scopes,
// the big desk, and whatever comes next. main.js knows only this list, never a single machine.
//
// A station is a plain object. Only `id` and `places` are needed, the rest may be left out:
//   id
//   places     where somebody can use it: [{ id, holder, place: { x, z, rot, name }, gear, ... }]
//                holder    the group it stands in; camera, stand and hands of `gear` are seen from there
//                gear      like a piece of gear (gear/gear.js): camera, stand, hands (null = arms at rest), controls, press,
//                          release, turn, key, letGo, hint, tall; arrived() = the camera is there;
//                          running = it plays by itself (shown in the list of what is playing); text(id) = a control's value in words
//                fixed     true: it stays, no flipping through the gear
//                ask       the words at the prompt, "Use the effects board"
//                front     [x, y, z] in the holder: where to stand to reach it; reach: how many metres around that place
//                around    [half width, half depth]: instead of front, it can be reached from every side of a box this big
//                near(x, z)  own test instead of front and reach: how far away as a part of the reach (under 1 = near), or Infinity
//                box       a T.Box3 in the room to click on, instead of the box around gear.group
//                enter()   does the using itself (the big desk opens) instead of the camera going to the gear
//   solids(S)  boxes to walk around
//   click(ray)  the player clicked somewhere in the room (a T.Raycaster): true if this station took it
//   update(dt, used, away)   once per step of time; used = its place in use or null, away = metres from the robot to its nearest place
//   draw(renderer, camera, dt, used)   once per picture, before the room is drawn
//   listen(sound)   the sound is awake (may be asynchronous; it gets a time limit and one more try)
//   quality(level)  0 low, 1 medium, 2 high
//   stop()          "Stop everything"
//   data(), load(d) what is remembered; call this.changed() (given by add) after a change
import * as T from '../lib/three.module.min.js';
import { keepsake } from '../core/keep.js';
import { patient } from '../core/patient.js';

const P = new T.Vector3(), FRONT = [0, 0, 0.75];
export class Stations {
  constructor() { this.list = []; this.places = []; this.level = -1; this.sound = null; this.keep = keepsake('studio3d.stations', () => ({ ...this.kept, ...Object.fromEntries(this.list.filter((s) => s.data).map((s) => [s.id, s.data()])) })); this.kept = this.keep.read() || {}; }
  /** A station joins, also later on while the game runs. */
  add(s, solids) {
    this.list.push(s); for (const p of s.places) { p.station = s; this.places.push(p); } s.changed = () => this.keep.changed();
    if (s.load) try { s.load(this.kept[s.id] ?? null); } catch (e) { console.warn(`What ${s.id} remembered was damaged, it starts fresh.`, e); }
    s.solids?.(solids); if (this.level >= 0) s.quality?.(this.level); if (this.sound) this.wake(s); return s;
  }
  /** How far a place is, as a part of its reach: under 1 = it can be used from here. */
  far(p, x, z) { if (p.near) return p.near(x, z); if (p.around) { P.set(x, p.holder.position.y, z); p.holder.worldToLocal(P); return Math.hypot(Math.max(0, Math.abs(P.x) - p.around[0]), Math.max(0, Math.abs(P.z) - p.around[1])) / (p.reach || 0.8); }
    P.fromArray(p.front || FRONT); p.holder.localToWorld(P); return Math.hypot(P.x - x, P.z - z) / (p.reach || 1.35); }
  nearest(x, z) { let best = 1, hit = null; for (const p of this.places) { const d = this.far(p, x, z); if (d < best) { best = d; hit = p; } } return hit; }
  /** Everything within reach, for a click. */
  inReach(x, z) { return this.places.filter((p) => this.far(p, x, z) < 1); }
  click(ray) { return this.list.some((s) => s.click?.(ray)); }
  update(dt, used, robot) { for (const s of this.list) if (s.update) { let away = Infinity; for (const p of s.places) away = Math.min(away, Math.hypot(p.place.x - robot.x, p.place.z - robot.z)); s.update(dt, used?.station === s ? used : null, away); } }
  draw(renderer, camera, dt, used) { for (const s of this.list) s.draw?.(renderer, camera, dt, used?.station === s ? used : null); }
  quality(level) { if (level === this.level) return; this.level = level; for (const s of this.list) s.quality?.(level); }
  /** The sound is awake. */
  listen(sound) { if (this.sound) return; this.sound = sound; for (const s of this.list) this.wake(s); }
  wake(s) { if (s.listen) patient(() => s.listen(this.sound), { what: `The sound of ${s.name || s.id}` }).catch((e) => console.warn(e.message + '. The rest plays on.')); }
  stop() { for (const s of this.list) s.stop?.(); }
  save() { this.keep.save(); }
}
