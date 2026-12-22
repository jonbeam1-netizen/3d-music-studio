// The camera: follows behind the robot, keeps out of walls, furniture and leaves, and glides to the gear.
import * as T from '../lib/three.module.min.js';
import { clamp, lerp, damp, wrapAngle, ease, smooth } from '../core/util.js';

const EYE = 1.13, UP = new T.Vector3(0, 1, 0); // EYE: height the camera turns around
const V = (...a) => new T.Vector3(...a), D = V(), E = V(), O = V(), L = V(), M = new T.Matrix4(); // work space, so walking makes no garbage
const aim = (out, yaw, pitch) => { const c = Math.cos(pitch); return out.set(Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c); };
const TRY = [0, 0.3, 0.65];

export class FollowCamera {
  constructor(camera, solids) {
    this.cam = camera; this.solids = solids; this.yaw = Math.PI; this.pitch = 0.2; this.dist = 3.4; this.want = 3.4; this.focus = V(); this.cur = 3.4; this.rest = 9; this.off = 0; this.up = 0; this.tight = 0;
    this.at = V(); this.mix = 0; this.mixT = 0; this.rate = 0; this.gear = null; this.goal = 0; this.squeeze = 0; this.side = 0; this.showing = false;
    this.a = { eye: V(), q: new T.Quaternion(), fov: 46 }; this.b = { eye: V(), q: new T.Quaternion(), fov: 40 };
    // what the player can set: mouse speed, up and down swapped, how wide the view is, wheel speed, glide speed at gear, swinging round behind the robot
    this.fov = 46; this.mouse = 1; this.flip = false; this.wheel = 1; this.pace = 1; this.swing = true;
  }
  drag(dx, dy) { this.yaw -= dx * 0.0052 * this.mouse; this.pitch = clamp(this.pitch + dy * 0.0042 * this.mouse * (this.flip ? -1 : 1), -0.28, 1.15); this.rest = 0; }
  zoom(k) { this.want = clamp(this.want * Math.exp(k * 0.0011 * this.wheel), 1.5, 5.2); }
  snap(robot, ground = 0) { this.focus.set(robot.x, ground + EYE, robot.z); this.cur = this.dist = this.want; this.place(0); }
  /** How good is the view from there? Room behind, minus leaves in the way. */
  see(o, u, need) { const p = Math.min(1.2, this.pitch + u); aim(D, this.yaw + o, p); return (Math.min(need, this.solids.cast(this.focus, D, need, 0.2)) / need) * (1 - 0.45 * this.solids.leaves(this.focus, D, this.dist)); }
  // Back against a wall or a big plant? Swing sideways (and a little up) to the nearest free view of the robot.
  dodge(dt) {
    const need = Math.min(this.dist, 2.4); let best = this.see(0, 0, need) + 0.02, off = 0, up = 0;
    if (best < 0.92) for (let i = 0; i <= 9; i++) for (let s = i ? -1 : 1; s <= 1; s += 2) for (const u of TRY) { const o = s * i * 0.24, v = this.see(o, u, need) - i * 0.045 - u * 0.14 - Math.abs(o - this.off) * 0.05 - Math.abs(u - this.up) * 0.05; if (v > best + 0.03) { best = v; off = o; up = u; } }
    if (dt) { this.off = damp(this.off, off, 3.6, dt); this.up = damp(this.up, up, 3.6, dt); } else { this.off = off; this.up = up; }
  }
  get heading() { return this.yaw + this.off; } // the way the camera really looks from
  /** Glide to a piece of gear. at = the spot it stands on. update() is told how long the robot still needs, so both arrive together. */
  enter(at, view) { this.at0 = at; this.gear = view; this.goal = 1; }
  leave() { this.goal = 0; }
  /** left: seconds until the robot is ready at the gear */
  update(dt, robot, ground, left = 0) {
    this.rest += dt;
    if (this.showing) { const off = wrapAngle(robot.heading + 0.42 - this.yaw); if (this.rest > 1) { this.yaw += off * (1 - Math.exp(-3.2 * dt)); this.pitch = damp(this.pitch, 0.06, 3, dt); } }
    // swing gently round behind the robot while it walks, unless the mouse was just used. The exact solution, so it is the same at any frame rate.
    else if (this.swing && robot.speed > 0.4 && this.rest > 1.4) { const off = wrapAngle(robot.heading + Math.PI - this.yaw), k = 0.95 * Math.min(1, robot.speed / 1.5) * (Math.abs(off) > 2.6 ? 0.25 : 1); this.yaw += off - 2 * Math.atan(Math.tan(clamp(off, -3.1, 3.1) / 2) * Math.exp(-k * dt)); }
    const lead = robot.speed * 0.12; this.focus.x = damp(this.focus.x, robot.x + Math.sin(robot.heading) * lead, 9, dt); this.focus.z = damp(this.focus.z, robot.z + Math.cos(robot.heading) * lead, 9, dt); this.focus.y = damp(this.focus.y, ground + EYE, 8, dt);
    this.dist = damp(this.dist, this.showing ? Math.min(this.want, 2.5) : this.want, 9, dt); this.side = damp(this.side, this.showing ? 0.27 : this.title ? -0.34 : 0, this.title ? 9 : 3.5, dt);
    if (this.goal) { const go = (1 - this.mixT) / Math.max(0.28, left * this.pace); this.rate = damp(this.rate, Math.min(go, 1.05 / this.pace), 7, dt); } else this.rate = -1 / (1.05 * this.pace);
    this.mixT = clamp(this.mixT + this.rate * dt, 0, 1); if (this.goal && this.mixT > 0.995) this.mixT = 1; if (!this.goal && !this.mixT) this.rate = 0; this.mix = ease(this.mixT);
    this.place(dt);
  }
  place(dt) {
    this.dodge(dt);
    const yaw = this.heading, pitch = Math.min(1.2, this.pitch + this.up), f = this.focus;
    // whiskers: the room the camera has straight back, and a little to the sides
    const free = this.solids.cast(f, aim(D, yaw, pitch), this.dist, 0.2); let near = free;
    for (let s = -0.22; s < 0.3; s += 0.44) near = Math.min(near, lerp(this.solids.cast(f, aim(E, yaw + s, pitch), this.dist, 0.12), this.dist, 0.55));
    this.cur = near < this.cur ? Math.max(near, damp(this.cur, near, 14, dt)) : damp(this.cur, near, 3.2, dt); this.cur = Math.min(this.cur, free); if (!dt) this.cur = near;
    const squeeze = smooth(1.5, 0.55, this.cur), tight = smooth(2.1, 0.9, this.cur) * smooth(0.5, 1, this.dist / 2.4); // pushed close: rise, look over the shoulder and see wider
    this.tight = dt ? damp(this.tight, tight, 5, dt) : tight;
    const A = this.a; A.eye.copy(f).addScaledVector(D, Math.max(this.cur, 0.42)); A.eye.y = Math.min(A.eye.y + squeeze * 0.42 + this.tight * 0.10, 3.3);
    this.at.copy(f); this.at.y += 0.02 + squeeze * 0.12; if (squeeze > 0) { this.at.x -= Math.sin(yaw) * squeeze * 0.8; this.at.z -= Math.cos(yaw) * squeeze * 0.8; }
    if (Math.abs(this.side) > 0.001) { const k = this.side * this.cur; A.eye.x += Math.cos(yaw) * k; A.eye.z -= Math.sin(yaw) * k; this.at.x += Math.cos(yaw) * k; this.at.z -= Math.sin(yaw) * k; } // the robot moves to the free side of the picture
    A.q.setFromRotationMatrix(M.lookAt(A.eye, this.at, UP)); A.fov = Math.min(74, this.fov + this.tight * 11);
    this.squeeze = squeeze;
    const c = this.cam, g = this.gear;
    if (g && this.mix > 0) {
      const B = this.b, m = this.mix; this.at0.localToWorld(B.eye.fromArray(g.eye)); this.at0.localToWorld(L.fromArray(g.look)); B.q.setFromRotationMatrix(M.lookAt(B.eye, L, UP));
      B.fov = T.MathUtils.radToDeg(2 * Math.atan(Math.tan(T.MathUtils.degToRad(g.fov / 2)) * Math.max(1, 1.7778 / c.aspect)));
      c.position.lerpVectors(A.eye, B.eye, m); c.quaternion.slerpQuaternions(A.q, B.q, m); c.fov = lerp(A.fov, B.fov, m);
      if (m < 1) { O.lerpVectors(f, B.eye, m); E.subVectors(c.position, O); const d = E.length(); if (d > 0.05) { E.divideScalar(d); const r = this.solids.cast(O, E, d, 0.14); if (r < d) c.position.copy(O).addScaledVector(E, r); } } // never through a wall on the way
    } else { c.position.copy(A.eye); c.quaternion.copy(A.q); c.fov = A.fov; }
    c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
}
