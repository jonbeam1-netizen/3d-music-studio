// The camera: follows behind the robot and glides to the gear. The mouse always turns it: walls and furniture never push it away.
// Walls and tall shelves melt while they stand between it and the robot (core/cutaway.js). Only ceilings and stairs stop it.
import * as T from '../lib/three.module.min.js';
import { clamp, lerp, damp, wrapAngle, ease, smooth } from '../core/util.js';

const EYE = 1.13, UP = new T.Vector3(0, 1, 0); // EYE: height the camera turns around
const V = (...a) => new T.Vector3(...a), D = V(), E = V(), O = V(), L = V(), M = new T.Matrix4(); // work space, so walking makes no garbage
const aim = (out, yaw, pitch) => { const c = Math.cos(pitch); return out.set(Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c); };

export class FollowCamera {
  constructor(camera, solids) {
    this.cam = camera; this.solids = solids; this.yaw = Math.PI; this.pitch = 0.2; this.dist = 3.4; this.want = 3.4; this.focus = V(); this.cur = 3.4; this.rest = 9; this.tight = 0; /** where it looks through, for the cutaway; past: it stands behind a wall */ this.hits = []; this.past = false;
    this.at = V(); this.mix = 0; this.mixT = 0; this.rate = 0; this.gear = null; this.goal = 0; this.squeeze = 0; this.side = 0; this.showing = false; /** how far it has come near to show the robot */ this.close = 0; /** room.slopeY; room.below: how high the camera may be */ this.ground = null; this.top = null; this.tilt = 0;
    this.a = { eye: V(), q: new T.Quaternion(), fov: 46 }; this.b = { eye: V(), q: new T.Quaternion(), fov: 40 };
    // what the player can set: mouse speed, up and down swapped, how wide the view is, wheel speed, glide speed at gear, swinging round behind the robot
    this.fov = 46; this.mouse = 1; this.flip = false; this.wheel = 1; this.pace = 1; this.swing = true;
  }
  drag(dx, dy) { this.yaw -= dx * 0.0052 * this.mouse; this.pitch = clamp(this.pitch + dy * 0.0042 * this.mouse * (this.flip ? -1 : 1), -0.28, 1.15); this.rest = 0; }
  zoom(k) { this.want = clamp(this.want * Math.exp(k * 0.0011 * this.wheel), 1.5, 5.2); }
  snap(robot, ground = 0) { this.focus.set(robot.x, ground + EYE, robot.z); this.cur = this.dist = this.want; this.place(0); }
  get heading() { return this.yaw; }
  /** Glide to a piece of gear. at = the spot it stands on. update() is told how long the robot still needs, so both arrive together. */
  enter(at, view) { this.at0 = at; this.gear = view; this.goal = 1; }
  leave() { this.goal = 0; }
  /** left: seconds until the robot is ready at the gear */
  update(dt, robot, ground, left = 0) {
    this.rest += dt;
    if (this.showing) { if (this.rest > 1) this.pitch = damp(this.pitch, 0.08, 3, dt); } // the robot turns to the view (robot/show.js)
    // swing gently round behind the robot while it walks, unless the mouse was just used. The exact solution, so it is the same at any frame rate.
    else if (this.swing && robot.speed > 0.4 && this.rest > 1.4) { const off = wrapAngle(robot.heading + Math.PI - this.yaw), k = 0.95 * Math.min(1, robot.speed / 1.5) * (Math.abs(off) > 2.6 ? 0.25 : 1); this.yaw += off - 2 * Math.atan(Math.tan(clamp(off, -3.1, 3.1) / 2) * Math.exp(-k * dt)); }
    const lead = robot.speed * 0.12; this.focus.x = damp(this.focus.x, robot.x + Math.sin(robot.heading) * lead, 9, dt); this.focus.z = damp(this.focus.z, robot.z + Math.cos(robot.heading) * lead, 9, dt); this.focus.y = damp(this.focus.y, ground + (this.showing ? 1.42 : EYE), this.showing ? 4 : 8, dt); this.close = damp(this.close, this.showing ? 1 : 0, 4, dt);
    this.dist = damp(this.dist, this.showing ? clamp(this.want * 0.42, 1.05, 2.4) : this.want, this.showing ? 4 : 9, dt); this.side = damp(this.side, this.showing ? clamp(309 / innerWidth, 0.14, 0.36) /* the middle of what the panel leaves free */ : this.title ? -0.34 : 0, this.title ? 9 : 3.5, dt);
    if (this.goal) { const go = (1 - this.mixT) / Math.max(0.28, left * this.pace); this.rate = damp(this.rate, Math.min(go, 1.05 / this.pace), 7, dt); } else this.rate = -1 / (1.05 * this.pace);
    this.mixT = clamp(this.mixT + this.rate * dt, 0, 1); if (this.goal && this.mixT > 0.995) this.mixT = 1; if (!this.goal && !this.mixT) this.rate = 0; this.mix = ease(this.mixT);
    this.place(dt);
  }
  /** On stairs the camera looks along them: from above on the way down, from below on the way up. */
  lean(dt) { let to = 0; aim(E, this.heading, 0); if (this.ground && !this.solids.through(this.focus, E, 2.2).some((h) => h.wall)) { const { x, z } = this.focus, d = 2.2, y0 = this.ground(x, z); let h = 0; for (let k = 1; k < 9; k++) { const y = this.ground(x + Math.sin(this.heading) * d * k / 8, z + Math.cos(this.heading) * d * k / 8) - y0; if (Math.abs(y - h) > 0.42) { h = 0; break; } h = y; } /* over the side of the stairs is not along them */ if (Math.abs(h) > 0.15) to = clamp(Math.atan2(h, d) * 0.95, -0.42, 0.6); } this.tilt = dt ? damp(this.tilt, to, 5, dt) : to;
    if (this.tilt > 0 && this.top) { // never up into a low ceiling, as far as it does not look through a wall
      const f = this.focus; aim(E, this.heading, this.pitch + this.tilt); const far = Math.min(this.dist, this.solids.through(f, E, this.dist)[0]?.t ?? 9); let least = this.tilt;
      for (let d = 0.6; d < far; d += 0.5) least = Math.min(least, Math.atan2(this.top(f.x + Math.sin(this.heading) * d, f.z + Math.cos(this.heading) * d) - 0.1 - f.y, d) - this.pitch);
      least = Math.max(0, least); this.tilt = dt ? Math.max(least, damp(this.tilt, least, 12, dt)) : least;
    } }
  /** Behind an outer wall: the walls round the corner go too. rooms: [{ x0, x1, z0, z1 }], the one the robot is in counts. */
  edges(p, f) {
    if (!this.hits.length || !this.rooms) return; const r = this.rooms.find((q) => f.x > q.x0 - 0.2 && f.x < q.x1 + 0.2 && f.z > q.z0 - 0.2 && f.z < q.z1 + 0.2 && f.y > q.y0 && f.y < q.y1); if (!r) return;
    if (p.x < r.x0) this.hits.push({ id: 'w', x: r.x0, z: f.z, nx: 1, nz: 0 }); if (p.x > r.x1) this.hits.push({ id: 'e', x: r.x1, z: f.z, nx: -1, nz: 0 }); if (p.z < r.z0) this.hits.push({ id: 'n', x: f.x, z: r.z0, nx: 0, nz: 1 }); if (p.z > r.z1) this.hits.push({ id: 's', x: f.x, z: r.z1, nx: 0, nz: -1 });
  }
  /** How far it can go that way. Only what lies flat stops it, and only well before the first wall it looks through. */
  room(f, d) { const flat = this.solids.cast(f, d, this.dist, 0.2, true), past = !!this.solids.through(f, d, Math.min(this.dist, flat + 0.35)).length; return { past, free: past ? this.dist : flat }; }
  place(dt) {
    this.lean(dt);
    const yaw = this.heading, pitch = Math.min(1.2, this.pitch + this.tilt), f = this.focus; aim(D, yaw, pitch);
    const one = this.room(f, D); this.past = one.past; let free = one.free;
    for (let k = 1; k < 7; k++) for (const s of [-1, 1]) { const t = k * 0.13; aim(E, yaw + s * t, pitch); free = Math.min(free, this.room(f, E).free + t * 4); } // comes closer before a low ceiling is reached, so turning never makes it jump
    this.cur = free < this.cur ? Math.max(free, damp(this.cur, free, 14, dt)) : damp(this.cur, free, 5, dt); this.cur = Math.min(this.cur, free); if (!dt) this.cur = free;
    const usual = 1 - this.close, squeeze = smooth(1.5, 0.55, this.cur) * usual, tight = smooth(2.1, 0.9, this.cur) * smooth(0.5, 1, this.dist / 2.4) * usual; // pushed close: rise, look over the shoulder and see wider
    this.tight = dt ? damp(this.tight, tight, 5, dt) : tight;
    const A = this.a; A.eye.copy(f).addScaledVector(D, Math.max(this.cur, 0.42)); const under = this.past ? f : A.eye; A.eye.y = Math.min(A.eye.y + squeeze * 0.42 + this.tight * 0.10, this.top ? this.top(under.x, under.z) : 3.3); if (this.past) A.eye.y = Math.max(A.eye.y, f.y - EYE + 0.14);
    this.at.copy(f); this.at.y += 0.02 + squeeze * 0.12; if (squeeze > 0) { this.at.x -= Math.sin(yaw) * squeeze * 0.8; this.at.z -= Math.cos(yaw) * squeeze * 0.8; }
    if (Math.abs(this.side) > 0.001) { const k = this.side * this.cur; A.eye.x += Math.cos(yaw) * k; A.eye.z -= Math.sin(yaw) * k; this.at.x += Math.cos(yaw) * k; this.at.z -= Math.sin(yaw) * k; } // the robot moves to the free side of the picture
    A.q.setFromRotationMatrix(M.lookAt(A.eye, this.at, UP)); A.fov = Math.min(74, this.fov + this.tight * 11);
    this.squeeze = squeeze;
    const c = this.cam, g = this.gear;
    if (g && this.mix > 0) {
      const B = this.b, m = this.mix; this.at0.localToWorld(B.eye.fromArray(g.eye)); this.at0.localToWorld(L.fromArray(g.look)); B.q.setFromRotationMatrix(M.lookAt(B.eye, L, UP));
      B.fov = T.MathUtils.radToDeg(2 * Math.atan(Math.tan(T.MathUtils.degToRad(g.fov / 2)) * Math.max(1, 1.7778 / c.aspect)));
      c.position.lerpVectors(A.eye, B.eye, m); c.quaternion.slerpQuaternions(A.q, B.q, m); c.fov = lerp(A.fov, B.fov, m);
      O.lerpVectors(f, B.eye, m);
    } else { c.position.copy(A.eye); c.quaternion.copy(A.q); c.fov = A.fov; O.copy(f); }
    E.subVectors(c.position, O); const d = E.length(); this.hits = d > 0.05 ? this.solids.through(O, E.divideScalar(d), d) : []; this.edges(c.position, f); // what it looks through, also on the way to the gear
    c.near = lerp(0.3, 0.06, smooth(0, 0.4, this.mix)); // a leaf or a post right at the lens is not drawn; at the gear everything is
    c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
}
