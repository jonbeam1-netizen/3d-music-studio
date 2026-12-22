// Lets any robot (robot/robot.js) jump, mine and those of friends, without changing the robot itself: leapOf(robot).start().
// It puts itself between the robot and its step: crouch, off the ground, legs drawn up, arms out, down into the knees.
// It also tells when a foot comes down: onStep(robot, foot), onLand(robot, power).
import { clamp, lerp, smooth } from '../core/util.js';

const CROUCH = 0.075, AIR = 0.50, HIGH = 0.33, GIVE = 0.34; // GIVE: how long the knees give after landing
export const leapOf = (robot) => (robot.leap ||= new Leap(robot));
class Leap {
  constructor(robot) {
    this.robot = robot; this.t = -1; this.power = 1; this.h = 0; this.was = [false, false]; this.onStep = this.onLand = null; this.floor = null; this.soft = 0;
    const step = robot.step.bind(robot), finish = robot.finish.bind(robot), gait = robot.gait, walk = gait.update.bind(gait); let real = null, env = null;
    const body = (x, z) => x === robot.x && z === robot.z;
    robot.step = (dt, e) => {
      if (e !== real) { real = e; env = Object.create(e); env.ground = (x, z) => real.ground(x, z) + (body(x, z) ? this.h - this.dip : 0); }
      this.fly(dt, real); step(dt, this.t < 0 && !this.soft ? real : env); this.feet();
    };
    gait.update = (dt, b, ground) => (this.up ? this.legs(b, real.ground) : walk(dt, b, ground));
    robot.finish = (dt) => { if (this.up) this.arms(); finish(dt); this.after?.(robot); };
  }
  /** In the air now? */ get up() { return this.t >= CROUCH; }
  get busy() { return this.t >= 0; }
  get dip() { return ((this.t >= 0 && !this.up ? 0.11 * smooth(0, CROUCH, this.t) : 0) + (this.soft > 0 ? 0.17 * Math.sin(Math.PI * Math.pow(1 - this.soft / GIVE, 0.62)) : 0)) * this.power; }
  /** false if it is jumping already */
  start(power = 1) { if (this.t >= 0 || this.robot.pose || this.robot.goal && !this.robot.goal.done && this.robot.goal.near > 0.1) return false; this.t = 0; this.power = clamp(power, 0.4, 1.3); return true; }
  fly(dt) {
    this.soft = Math.max(0, this.soft - dt); if (this.t < 0) return; const r = this.robot, S = r.sp.hip, up = this.up; this.t += dt; const u = clamp((this.t - CROUCH) / AIR, 0, 1), h = 4 * HIGH * this.power * u * (1 - u);
    if (!up && this.up) { this.from = r.gait.feet.map((f) => ({ x: f.x - r.x, z: f.z - r.z })); S.v = Math.max(S.v, 0.5); }
    S.x += h - this.h; r.last.py += h - this.h; this.h = h; this.u = u;
    if (u >= 1) { this.t = -1; this.h = 0; S.v = -1.5 * this.power; for (const f of r.gait.feet) { f.air = false; f.lift = 0; f.since = 0; f.pitch = f.strike = 0; } r.gait.moving = false; this.landed = true; this.soft = GIVE; }
  }
  legs(b, ground) { // off the ground: they travel with the body, drawn up, and reach down again
    const u = this.u, s = Math.sin(b.heading), c = Math.cos(b.heading), k = smooth(0, 0.3, u), run = smooth(0.2, 1.4, b.speed), tuck = 0.17 * Math.pow(Math.sin(Math.PI * u), 0.8) * this.power;
    this.robot.gait.feet.forEach((f, i) => {
      const w = 0.092 * f.side, along = (f.side > 0 ? 0.13 : -0.17) * run * Math.sin(Math.PI * u) - 0.05 * Math.sin(Math.PI * u) + (f.side > 0 ? 0.03 : -0.02), a = this.from[i];
      f.x = b.x + lerp(a.x, c * w + s * along, k); f.z = b.z + lerp(a.z, -s * w + c * along, k); f.yaw = b.heading + f.side * 0.16;
      f.y = ground(f.x, f.z) + this.h + tuck * (f.side > 0 ? 1 : 0.8); f.lift = 0; f.air = false; f.pitch = u < 0.6 ? 0.55 * smooth(0, 0.18, u) : lerp(0.55, -0.02, smooth(0.6, 0.97, u));
    });
  }
  arms() { // up and out like somebody who enjoys it
    const B = this.robot.bones, a = Math.pow(Math.sin(Math.PI * clamp(this.u * 0.96, 0, 1)), 0.75) * this.power;
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) { B['arm' + n].rotation.z += s * 1.05 * a; B['arm' + n].rotation.x -= 0.35 * a; B['fore' + n].rotation.x -= 0.55 * a; B['clav' + n].rotation.z += s * 0.12 * a; }
    B.head.rotation.x -= 0.16 * a;
  }
  feet() {
    const r = this.robot; r.gait.feet.forEach((f, i) => { if (this.was[i] && !f.air && !this.up && !this.landed) this.onStep?.(r, f); this.was[i] = f.air; });
    if (this.landed) { this.landed = false; this.onLand?.(r, this.power); }
  }
}
