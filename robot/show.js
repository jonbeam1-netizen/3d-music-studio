// The robot shows itself while its page in the settings is open: the view comes close, the robot turns to it and sways gently;
// after a choice for the hair it turns its back for a moment. The view stays where it is, so no wall gets in between.
import { wrapAngle } from '../core/util.js';

export class Show {
  constructor({ robot, follow }) { this.robot = robot; this.follow = follow; this.on = false; this.behind = 0; this.stay = false; this.t = 0; this.goal = null; }
  set(on) {
    if (on === this.on) return; this.on = this.follow.showing = on; this.stay = false; this.behind = 0;
    if (on) { this.follow.rest = 9; this.t = 0; this.base = this.follow.heading; } else { if (this.robot.goal === this.goal) this.robot.goal = null; this.goal = null; }
  }
  /** What was chosen just now: hair is best seen from behind. */
  chose(part) { this.behind = ['hair', 'dye'].includes(part) ? 3.4 : 0; if (this.behind) this.stay = false; }
  /** Turn round, and stay so until the next click */
  turn() { const back = this.back; this.behind = 0; this.stay = !back; }
  get back() { return this.stay || this.behind > 0; }
  /** Before the robot moves. walks: the player wants to go on. */
  update(dt, walks, eye) {
    if (!this.on) return; if (walks) { this.set(false); return; }
    this.t += dt; this.behind = Math.max(0, this.behind - dt); if (this.follow.rest > 1) this.base += wrapAngle(this.follow.heading - this.base) * (1 - Math.exp(-2.5 * dt)); // the player may look round with the mouse meanwhile
    const r = this.robot, want = wrapAngle(this.base + (this.back ? Math.PI - 0.55 : 0) + 0.42 * Math.sin(this.t * 0.62)); this.heading = this.goal ? this.heading + wrapAngle(want - this.heading) * (1 - Math.exp(-3 * dt)) : want;
    if (!this.goal || r.goal !== this.goal) this.goal = r.goal = { x: r.x, z: r.z, heading: want }; this.goal.heading = this.heading; r.lookAt = this.back ? null : eye;
  }
}
