// Two floors, one picture: only what can be seen is drawn, lit and shadowed.
//   What stands on the other floor is left out, except what shows through the door between them.
//   In full light (High) each floor has its own set of lamps. Both sets hold the same number of each kind of lamp, dark ones fill
//   the gaps, so the surfaces keep their programs and nothing waits when somebody walks down. A few lamps belong to both.
import * as T from '../lib/three.module.min.js';
import { light } from './light.js';

const kindOf = (l) => (l.isPointLight ? 2 : l.castShadow ? 0 : 1), B = new T.Box3(), C = new T.Vector3(), V = new T.Vector3(), W = new T.Vector3();
export class Floors {
  /** door: { x0, x1, h, z }: the opening; whatever lies beyond z belongs to the basement */
  constructor({ scene, room, robots, door }) {
    Object.assign(this, { scene, room, robots, door }); this.low = false; this.lower = null; /** true or false: the camera looks through a wall, and this is the floor of the robot (true: the basement). null: the floor of the camera counts */ this.side = null; this.out = []; this.boxes = new Map(); this.turn = 0; this.view = new T.Frustum(); this.M = new T.Matrix4(); this.planes = Array.from({ length: 4 }, () => new T.Plane());
    const c = (x, y) => new T.Vector3(x, y, door.z); this.corners = [c(door.x0, 0), c(door.x1, 0), c(door.x1, door.h), c(door.x0, door.h)]; this.hole = new T.Box3().setFromPoints(this.corners);
  }
  /** The basement stands. twins: how many shadow lamps of the studio, the nearest to the door, also shine while somebody is downstairs and looks back */
  add(lower, twins = 2) {
    this.lower = lower; const D = this.door, near = (l) => Math.hypot(l.position.x - (D.x0 + D.x1) / 2, l.position.z - D.z), up = this.room.lamps, sets = [0, 1, 2].map((k) => up.filter((l) => kindOf(l) === k)), low = [0, 1, 2].map((k) => lower.lamps.filter((l) => kindOf(l) === k));
    const twin = (l) => { const t = l.clone(); t.userData = { kind: l.userData.kind, of: l }; if (l.target) { t.target = l.target; t.shadow = l.shadow.clone(); t.castShadow = l.castShadow; } this.scene.add(t); return t; };
    for (const l of [...sets[0]].sort((a, b) => near(a) - near(b)).slice(0, Math.min(twins, sets[0].length - low[0].length))) { const t = twin(l), s = this.room.shades.find((q) => q.l === l); low[0].push(t); lower.shades.push({ ...s, l: t, twin: true, still: null, live: null }); lower.lamps.push(t); }
    for (const l of [...sets[2]].sort((a, b) => near(a) - near(b)).slice(0, Math.min(3, sets[2].length - low[2].length))) { const t = twin(l); low[2].push(t); lower.lamps.push(t); }
    for (let k = 0; k < 3; k++) for (const [a, b, list] of [[sets[k], low[k], up], [low[k], sets[k], lower.lamps]]) for (let n = a.length; n < b.length; n++) { // dark ones
      const l = k === 2 ? new T.PointLight(0, 0, 0.01) : new T.SpotLight(0, 0, 0.01); l.position.set(0, -50, 0); l.userData.kind = 'dark'; if (l.isSpotLight) this.scene.add(l.target); if (k === 0) { l.castShadow = true; l.shadow.mapSize.set(16, 16); l.shadow.autoUpdate = l.shadow.needsUpdate = false; } this.scene.add(l); a.push(l); list.push(l);
    }
    this.scene.updateMatrixWorld(true); this.lamps();
  }
  /** Which lamps shine now. */
  lamps() { const full = light.mode === 'full'; for (const l of this.room.lamps) l.visible = full && !this.low; if (this.lower) for (const l of this.lower.lamps) { l.visible = full && this.low; const o = l.userData.of; if (o) { l.intensity = o.intensity; l.color.copy(o.color); } } }
  /** Everything visible for a moment (for the shadows of still things), and back. */
  whole(on) { for (const o of this.out) o.visible = on; }
  boxOf(o) { let b = this.boxes.get(o); if (!b) { b = new T.Box3().setFromObject(o); if (!b.isEmpty()) b.expandByScalar(0.25); this.boxes.set(o, b); } return b; }
  through(b) { if (b.isEmpty()) return true; for (const p of this.planes) { V.set(p.normal.x > 0 ? b.max.x : b.min.x, p.normal.y > 0 ? b.max.y : b.min.y, p.normal.z > 0 ? b.max.z : b.min.z); if (p.distanceToPoint(V) < 0) return false; } return true; }
  /** From down in the room the door only shows through the hole in the ceiling: do any lines from the eye to the door go through that? */
  upShaft(c) {
    const S = this.lower.shaft; if (!S || c.y >= S.y) return true; let left = true, right = true, back = true;
    for (const q of this.corners) { const t = (S.y - c.y) / (Math.max(q.y, S.y + 0.1) - c.y), x = c.x + t * (q.x - c.x), z = c.z + t * (q.z - c.z); if (x > S.x0) left = false; if (x < S.x1) right = false; if (z > S.z0) back = false; }
    return !(left || right || back);
  }
  /** Before a picture. Afterwards call after(). */
  before(camera) {
    this.out.length = 0; if (!this.lower) return; const c = camera.position, z = this.door.z, low = this.side ?? c.z < z - 0.15; if (low !== this.low) { this.low = low; this.lamps(); }
    const close = Math.abs(c.z - z) < 0.45, seen = close || this.view.setFromProjectionMatrix(this.M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsBox(this.hole) && this.upShaft(c); this.seen = seen;
    if (seen && !close) for (let i = 0; i < 4; i++) { const p = this.planes[i], q = this.corners; p.setFromCoplanarPoints(c, q[i], q[(i + 1) % 4]); C.set((this.door.x0 + this.door.x1) / 2, this.door.h / 2, z); if (p.distanceToPoint(C) < 0) p.negate(); }
    const hide = (o) => { if (o.visible) { o.visible = false; this.out.push(o); } }, test = (o) => { if (!seen || (!close && !this.through(this.boxOf(o)))) hide(o); };
    if (low) for (const o of this.room.group.children) { if (!o.isLight) test(o); } else if (seen) for (const o of this.lower.group.children) { if (!o.isLight) test(o); } else hide(this.lower.group);
    for (const o of this.scene.children) {
      if (o === this.room.group || o === this.lower.group || o.isLight || !o.visible) continue; const r = this.robots.find((q) => q.object === o);
      if (r || o.isSprite) { const x = r ? r.x : o.position.x, y = r ? this.room.groundY(r.x, r.z) : o.position.y - 1, zz = r ? r.z : o.position.z; if ((zz < z) === low || Math.abs(zz - z) < 0.6) continue; if (!seen) hide(o); else if (!close) { B.min.set(x - 0.7, y - 0.3, zz - 0.7); B.max.set(x + 0.7, y + 2.3, zz + 0.7); if (!this.through(B)) hide(o); } }
      else if (low !== !!o.userData.low) test(o);
    }
    if (seen && ++this.turn % 20 === 0) { const all = [...this.boxes.keys()], o = all[(this.turn / 20) % all.length | 0]; if (o) this.boxes.delete(o); } // things move and grow: measured anew, one after the other
  }
  after() { for (const o of this.out) o.visible = true; this.out.length = 0; }
}
