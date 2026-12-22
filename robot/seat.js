// Sitting down. A machine that is played sitting gives, together with the hands, where the robot sits and where its feet are:
//   pose.seat = { p: [x, y, z], lean?, turn?, L: { p: [x, y, z], pitch, yaw }, R: { ... } }     all in the room
// p: the hips, and the ankle of each foot (0.075 above a floor it stands flat on); lean: forward, below 0 lying back (to about -0.55),
// turn: to its left (radians); pitch: toes up is below 0. L and R (the hands) of the pose may be left out: the arms rest.
// robot.js asks for it once in each step, after the legs and before the arms: if (P?.seat || this.seatK > 0) sit(this, P?.seat, dt);
import * as T from '../lib/three.module.min.js';
import { clamp, lerp, wrapAngle } from '../core/util.js';
import { DIM } from './body.js';

const V = () => new T.Vector3(), a = V(), b = V(), c = V(), hip = V(), knee = V(), ankle = V(), pole = V(), M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Quaternion(), E = new T.Euler();
function aim(bone, dir, front) { a.copy(dir).negate().normalize(); b.copy(front).addScaledVector(a, -front.dot(a)).normalize(); c.crossVectors(a, b); Q.setFromRotationMatrix(M.makeBasis(c, a, b)); bone.parent.getWorldQuaternion(P).invert(); bone.quaternion.copy(Q.premultiply(P)); bone.updateWorldMatrix(false, false); }

export function sit(r, seat, dt) {
  const down = !!seat; if (seat) r.lastSeat = seat; const s = r.lastSeat; r.seatK = clamp((r.seatK || 0) + (down ? dt / 0.75 : -dt / 0.5), 0, 1); if (!s || r.seatK <= 0) { r.seatK = 0; return; }
  const u = r.seatK, k = u * u * (3 - 2 * u), B = r.bones, dx = s.p[0] - r.x, dz = s.p[2] - r.z, sn = Math.sin(r.heading), cs = Math.cos(r.heading);
  // back first, then down
  const p = B.pelvis.position; p.x = lerp(p.x, dx * cs - dz * sn, k); p.y = lerp(p.y, s.p[1], k ** 1.25); p.z = lerp(p.z, dx * sn + dz * cs, k ** 0.8); const q = s.lean ?? 0.10, on = Math.max(0, q), off = Math.min(0, q), tilt = [off * 0.40 - 0.10, on + off * 0.35 - 0.10, off * 0.25 - 0.05]; B.pelvis.rotation.x += Math.sin(k * Math.PI) * 0.35 + tilt[0] * k; B.pelvis.rotation.y *= 1 - k; B.pelvis.rotation.z *= 1 - k * 0.7; B.spine.rotation.x += tilt[1] * k; B.chest.rotation.x += tilt[2] * k; const nod = (tilt[0] + tilt[1] + tilt[2]) * k; B.neck.rotation.x -= nod * 0.35; B.head.rotation.x -= nod * 0.65; // the head goes on looking where it looked
  B.chest.rotation.y = lerp(B.chest.rotation.y, s.turn ?? 0, k);
  r.root.updateWorldMatrix(false, false); B.pelvis.updateWorldMatrix(false, true);
  for (const f of r.gait.feet) {
    const n = f.side > 0 ? 'L' : 'R', g = s[n], q = clamp(u * 1.35 - (f.side > 0 ? 0.35 : 0), 0, 1), w = q * q * (3 - 2 * q); // one foot after the other
    const from = r.ankle(f); ankle.set(lerp(from.x, g.p[0], w), lerp(from.y, g.p[1], w) + 0.07 * Math.sin(w * Math.PI), lerp(from.z, g.p[2], w));
    const yaw = f.yaw + wrapAngle(g.yaw - f.yaw) * w, pitch = lerp(f.pitch, g.pitch, w); B['thigh' + n].getWorldPosition(hip);
    const out = lerp(r.heading, r.heading + wrapAngle(yaw - r.heading) * 0.8 + f.side * 0.22, w); pole.set(Math.sin(out), lerp(0.12, 0.75, w), Math.cos(out));
    const d = c.copy(ankle).sub(hip).clone(), len = clamp(d.length(), 0.05, (DIM.thigh + DIM.shin) * 0.9995); d.normalize(); const cos = clamp((DIM.thigh ** 2 + len * len - DIM.shin ** 2) / (2 * DIM.thigh * len), -1, 1), side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    knee.copy(hip).addScaledVector(d, cos * DIM.thigh).addScaledVector(side, Math.sqrt(1 - cos * cos) * DIM.thigh); aim(B['thigh' + n], knee.clone().sub(hip), pole); aim(B['shin' + n], ankle.clone().sub(knee), pole);
    const foot = B['foot' + n]; foot.parent.getWorldQuaternion(P).invert(); foot.quaternion.copy(P).multiply(Q.setFromEuler(E.set(pitch, yaw, 0, 'YXZ'))); B['toe' + n].rotation.set(-Math.max(0, pitch), 0, 0); foot.updateWorldMatrix(false, true);
  }
}
