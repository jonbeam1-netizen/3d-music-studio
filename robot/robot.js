// The player: moves, walks, idles, looks around, and stands at gear with its hands on it.
import * as T from '../lib/three.module.min.js';
import { V } from '../core/geo.js';
import { TAU, clamp, lerp, smooth, damp, wrapAngle, frac, rng, Spring } from '../core/util.js';
import { buildBody, DIM } from './body.js';
import { headOf, moveFace } from './face.js';
import { hairOf } from './hair.js';
import { USUAL, GLOW, PARTS, clean } from './look.js';
import { Cables } from './cables.js';
import { Gait } from './gait.js';
import { Veil } from './clear.js';
import { makeSticks } from './sticks.js';
import { sit } from './seat.js';
import { Emotes } from './emotes.js';

const SPEED = 1.62, UP = V(0, 1, 0);
const LEG = DIM.thigh + DIM.shin;
const v1 = V(), v2 = V(), v3 = V(), v4 = V(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), m1 = new T.Matrix4();

// Turn a bone so that it points along dir with its front towards front (both in the world).
function aim(bone, dir, front, weight = 1) {
  v1.copy(dir).negate().normalize(); v2.copy(front).addScaledVector(v1, -front.dot(v1)).normalize(); v3.crossVectors(v1, v2);
  m1.makeBasis(v3, v1, v2); q1.setFromRotationMatrix(m1);
  bone.parent.getWorldQuaternion(q2).invert(); q1.premultiply(q2);
  weight >= 1 ? bone.quaternion.copy(q1) : bone.quaternion.slerp(q1, weight);
  bone.updateWorldMatrix(false, false);
}
// Two-part limb: where the middle joint goes. Returns the direction of the first part.
function bend(from, to, pole, l1, l2, outMid) {
  const d = v4.copy(to).sub(from), len = clamp(d.length(), 0.05, (l1 + l2) * 0.9995); d.normalize();
  const c = clamp((l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), -1, 1), s = Math.sqrt(1 - c * c);
  const p = V().copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
  return outMid.copy(from).addScaledVector(d, c * l1).addScaledVector(p, s * l1);
}

export class Robot {
  constructor(seed = 1, look = USUAL) {
    this.wear = clean(look); this.head = headOf(this.wear.head); const body = buildBody(this.wear); Object.assign(this, body);
    this.object = new T.Group(); this.object.add(this.root); this.root.rotation.order = 'YXZ';
    for (const b of Object.values(this.bones)) b.rotation.order = 'YXZ';
    this.cables = new Cables(this.bones);
    this.grow(this.cables);
    const L = (...a) => this.cables.addLink(...a);
    L('chest', [0.055, 0.03, -0.045], [0.3, -1, -0.3], 'pelvis', [0.062, 0.05, -0.03], [-0.5, -1, 0.2], '#e2743a', { k: 0.42 });
    L('chest', [-0.055, 0.035, -0.04], [-0.35, -1, -0.2], 'pelvis', [-0.06, 0.05, -0.025], [0.5, -1, 0.1], '#efe2c6', { k: 0.42 });
    L('chest', [0.03, 0.03, 0.045], [0.25, -1, 0.35], 'pelvis', [0.035, 0.055, 0.04], [-0.1, -1, -0.3], '#2b2a30', { k: 0.40 });
    L('chest', [-0.03, 0.03, -0.055], [-0.1, -1, -0.5], 'pelvis', [0.02, 0.055, -0.045], [0, -1, 0.3], '#c9463a', { k: 0.40, r: 0.0036 });
    L('face', this.head.jack(this.wear).toArray(), [0.25, -1, 0.05], 'chest', [0.0625, 0.158, 0.069], [-0.1, 0.35, -1], '#f0e2c4', { coil: 13, r: 0.0027, coilR: 0.0085, k: 0.36 });
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
      L('chest', [s * 0.03, 0.18, -0.098], [s * 0.7, 0.3, -1], 'arm' + n, [s * 0.004, -0.075, -0.021], [-s * 0.1, -1, 0.35], s > 0 ? '#2b2a30' : '#e2743a', { k: 0.45 });
      L('arm' + n, [0, -0.2, -0.02], [0, -1, -0.6], 'fore' + n, [0, -0.13, -0.012], [0, -1, 0.7], s > 0 ? '#e2743a' : '#2b2a30', { k: 0.42 });
      L('arm' + n, [s * 0.017, -0.19, 0], [s * 0.6, -1, -0.1], 'fore' + n, [s * 0.012, -0.12, 0], [-s * 0.6, -1, 0], '#efe2c6', { k: 0.36, r: 0.0034 });
      L('pelvis', [s * 0.055, -0.02, -0.052], [s * 0.4, -0.6, -1], 'thigh' + n, [0, -0.13, -0.028], [0, -1, 0.3], s > 0 ? '#efe2c6' : '#d9a441', { k: 0.42 });
      L('thigh' + n, [s * 0.008, -0.3, -0.026], [0, -1, -0.8], 'shin' + n, [s * 0.008, -0.14, -0.02], [0, -1, 0.8], s > 0 ? '#c9463a' : '#5f8fa0', { k: 0.4 });
      L('shin' + n, [s * 0.012, -0.24, -0.02], [0, -1, -0.5], 'foot' + n, [0, 0.03, -0.035], [0, -1, 0.35], '#2b2a30', { k: 0.36, r: 0.0036 });
    }
    this.object.add(this.cables.finish(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 })));
    this.sticks = makeSticks(this.bones); this.veil = new Veil([...Object.values(this.meshes), this.cables.mesh, this.sticks.L, this.sticks.R]);
    this.gait = new Gait(); this.R = rng(seed);
    this.x = 0; this.z = 0; this.heading = 0; this.speed = 0; this.turn = 0; this.time = 0; this.beat = 0; this.bpm = 88;
    this.move = { x: 0, z: 0, k: 0 }; this.goal = null; this.pose = null; this.poseK = 0; this.lookAt = null; this.tapKey = [0, 0]; this.room = 0.27; this.slide = 0; this.along = 0; this.ext = { L: 0, R: 0 }; this.want = null; this.wander = 0;
    this.sp = { pose: new Spring(0, 0.95, 0.95), shift: new Spring(0, 0.7, 0.95), hip: new Spring(0.89, 4.2, 0.62), sway: new Spring(0, 2.4, 0.7), lean: new Spring(0, 2.2, 0.55), roll: new Spring(0, 2.0, 0.55), yaw: new Spring(0, 3, 0.7), armL: new Spring(0, 2.6, 0.55), armR: new Spring(0, 2.6, 0.55), elL: new Spring(0.3, 2.8, 0.5), elR: new Spring(0.3, 2.8, 0.5), headY: new Spring(0, 1.7, 0.62), headP: new Spring(0, 2.1, 0.5), headR: new Spring(0, 1.8, 0.45), ant: new Spring(0, 3.6, 0.13), antS: new Spring(0, 3.3, 0.13), walk: new Spring(0, 1.6, 0.9), phones: new Spring(0, 0.62, 0.95) };
    this.look = { yaw: 0, pitch: 0, next: 1.5, ex: 0, ey: 0 }; this.blink = 2; this.shift = { v: 0, next: 3 }; this.gesture = { on: 0, next: 9 };
    this.color = new T.Color(); this.glow = new T.Color(); this.last = { x: 0, z: 0, v: 0, py: 0 };
    /** dances and the like (robot/emotes.js): emote.start(1, beat, bpm), emote.stop() */ this.emote = new Emotes(this); this.fit(); this.setColor('#2fa79b'); this.place(0, 0, 0);
  }
  /** Cables on the head */
  grow(cables) { for (const h of hairOf(this.wear, this.head)) cables.addFree('face', h.p, h.d, h.len, h.c, h.r, h); }
  /** Another face, head or hair (look.js). The meshes stay the same ones, only their shapes are exchanged. */
  setLook(look) {
    const was = this.wear, now = this.wear = clean(look), other = PARTS.filter((k) => was[k] !== now[k]); if (!other.length) return; this.head = headOf(now.head);
    if (other.some((k) => k !== 'glow')) {
      const fresh = this.make(now); for (const [n, m] of Object.entries(this.meshes)) { const f = fresh[n]; m.geometry.dispose(); m.geometry = f.geometry; m.userData.lod = f.userData.lod; m.onBeforeShadow = f.onBeforeShadow; m.onAfterShadow = f.onAfterShadow; }
      this.cables.links.find((l) => l.A.name === 'face').pa.copy(this.head.jack(now)); this.cables.change((c) => this.grow(c)); this.veil.swap();
    }
    this.fit(); this.shine();
  }
  /** Bones that sit elsewhere on another head */
  fit() { for (const [n, s] of [['ant1', -1], ['ant3', 1]]) this.bones[n].position.copy(this.head.foot(s, this.wear)); }
  shine(dim = 1) { const [h, s, l, power] = GLOW[this.wear.glow]; this.glow.setHSL(h, s, l); this.mats.glow.color.copy(this.glow).multiplyScalar(power * dim); }
  useEnv(tex) { for (const m of [...Object.values(this.mats), this.cables.mesh.material, this.sticks.L.material]) if (m.isMeshStandardMaterial) { m.envMap = tex; m.envMapIntensity = m === this.mats.visor ? 1.5 : 1.0; } this.veil.useEnv(); }
  /** Goes see-through softly, or solid again. amount: 0 solid .. 1 see-through; part: 'all', or only 'armL', 'armR', 'head'. seconds: 0 = at once */
  clear(amount, part = 'all', seconds) { this.veil.want(part, amount, seconds); }
  setColor(hex) {
    this.color.set(hex); this.mats.shell.color.copy(this.color);
    const h = {}; this.color.getHSL(h);
    this.mats.cloth.color.copy(this.color).multiplyScalar(0.82);
    // eyes stay warm white, leaning gently to the far side of the colour wheel
    this.shine();
  }
  place(x, z, heading = this.heading) {
    this.x = x; this.z = z; this.heading = heading; this.speed = 0; this.turn = 0; this.goal = null; this.room = 0.27; this.gait.place(x, z, heading); this.last = { x, z, v: 0, py: 0 }; /** the next step finds out how high the floor is here */ this.fresh = true; this.cables.reset();
    for (const k of ['walk', 'lean', 'roll', 'armL', 'armR', 'sway', 'pose', 'phones']) this.sp[k].set(0);
  }
  // step: seconds. env: { ground(x,z), solids, beat? }
  update(dt, env) {
    const m = this.move, to = m.k > 0.01 && !this.goal ? Math.atan2(m.x, m.z) : null, w = to === null || this.want === null ? 0 : wrapAngle(to - this.want) / dt; this.want = to;
    this.wander = to === null ? 0 : damp(this.wander, Math.abs(w) < 5 ? w : 0, 10, dt); // how fast the way itself turns (circles, the camera swinging round); another key is a jump, not that
    const n = Math.max(1, Math.ceil(dt / 0.0168)); for (let i = 0; i < n; i++) this.step(dt / n, env); this.finish(dt);
  }

  step(dt, env) {
    this.time += dt; const S = this.sp, act = this.emote; act.go(dt, env);
    // ---- where to go ----
    let mx = this.move.x, mz = this.move.z, k = this.move.k, face = null;
    if (this.goal) { // walk by itself to a spot and turn to face the gear
      const g = this.goal; this.slide = damp(this.slide, this.pose ? clamp(this.along * 0.25, -0.06, 0.06) : 0, 2.6, dt); // side-steps a little for keys far to one side
      const dx = g.x + Math.cos(g.heading) * this.slide - this.x, dz = g.z - Math.sin(g.heading) * this.slide - this.z, d = Math.hypot(dx, dz); g.t = (g.t || 0) + dt;
      if (d > (this.pose ? 9 : 0.045) && g.t < 3.5) { mx = dx / d; mz = dz / d; k = clamp(d * 1.9, 0.16, 1); if (d < 0.35) face = g.heading; } else { k = 0; face = g.heading; if (d > 0.002) { const q = 1 - Math.exp(-5 * dt); this.x += dx * q; this.z += dz * q; } }
      g.near = d; g.done = d < 0.06 && Math.abs(wrapAngle(g.heading - this.heading)) < 0.08;
    }
    else this.slide = 0;
    const sin0 = Math.sin(this.heading), cos0 = Math.cos(this.heading), want = k > 0.01 ? Math.atan2(mx, mz) : this.heading, h0 = this.heading;
    let target;
    if (face !== null) { this.faceK = Math.min(1, (this.faceK || 0) + dt * 5); const off = wrapAngle(face - this.heading), max = 4.2 * this.faceK; this.heading += clamp(off * (1 - Math.exp(-7 * dt)), -max * dt, max * dt); target = 0; if (k > 0.01) { this.x += mx * k * SPEED * 0.55 * dt; this.z += mz * k * SPEED * 0.55 * dt; } } // side-step the last bit
    else { this.faceK = 0; const off = wrapAngle(want - this.heading), max = lerp(6.6, 5.0, smooth(0.2, 1.4, this.speed)); this.heading += clamp(off * (1 - Math.exp(-10 * dt)), -max * dt, max * dt); target = k > 0.01 ? k * ((env.tread?.(this.x, this.z) || env.tread?.(this.x + sin0 * 0.55, this.z + cos0 * 0.55)) ? 0.5 : 1) * SPEED * smooth(-0.1, 0.75, Math.cos(off)) : 0; }
    this.heading = wrapAngle(this.heading); this.turn = damp(this.turn, wrapAngle(this.heading - h0) / dt, 14, dt);
    this.speed = damp(this.speed, target, target > this.speed ? 5.5 : 8, dt); if (this.speed < 0.004) this.speed = 0;
    const sin = Math.sin(this.heading), cos = Math.cos(this.heading), x0 = this.x, z0 = this.z;
    this.x += sin * this.speed * dt; this.z += cos * this.speed * dt;
    if (this.goal || this.pose) this.room = 0.2; else this.room = Math.min(0.27, this.room + dt * 0.12); // stands close at gear, then eases back out
    if (env.solids && !this.goal && !this.pose) { if (env.solids.push(this, this.room)) { const got = ((this.x - x0) * sin + (this.z - z0) * cos) / dt; this.speed = clamp(got, 0, this.speed); } }
    const acc = (this.speed - this.last.v) / dt; this.last.v = this.speed;
    this.gait.tread = env.tread; act.settled(); if (act.on) act.feet(dt, env.ground); else this.gait.update(dt, { x: this.x, z: this.z, heading: this.heading, turn: this.turn, speed: this.speed, wants: k > 0.01, off: wrapAngle((face ?? want) - this.heading), rate: this.wander }, env.ground); act.down(dt);

    // ---- rhythm ----
    if (env.beat != null) this.beat = env.beat; else this.beat += dt * this.bpm / 60;
    const w = S.walk.step(smooth(0.05, 1.2, this.speed), dt), still = 1 - w, fr = frac(this.beat), pulse = Math.pow(0.5 + 0.5 * Math.cos(fr * TAU), 1.5);
    const groove = still * (env.beat != null ? 1.35 : 0.8);

    // ---- hips from the feet ----
    const [fl, f2] = this.gait.feet, fwd = (f) => (f.x - this.x) * sin + (f.z - this.z) * cos;
    const dl = fwd(fl), dr = fwd(f2), stride = clamp((dl - dr) / 0.62, -1.1, 1.1);
    this.shift.next -= dt; if (this.shift.next < 0) { this.shift.v = this.R.pick([-1, 1, 0.3, -0.4]); this.shift.next = this.R.range(3, 6.5); }
    const weight = S.shift.step(this.shift.v, dt); // weight moves over to the other leg, never snaps
    const lifted = (fl.lift - f2.lift) / 0.08;
    const sway = S.sway.step(clamp(-lifted, -1, 1) * 0.026 * (0.4 + 0.6 * w) + still * weight * 0.022, dt);
    let limit = 9; const a = {};
    for (const f of this.gait.feet) { // how high may the hips be before a leg would be too short
      const an = this.ankle(f), hx = this.x + cos * f.side * DIM.hip, hz = this.z - sin * f.side * DIM.hip, r = Math.hypot(an.x - hx, an.z - hz);
      const l = an.y + Math.sqrt(Math.max(0.01, (LEG * 0.992) ** 2 - r * r)) + DIM.hipDrop + (f.air ? 0.05 * Math.sin(f.s * Math.PI) : 0); a[f.side] = an; limit = Math.min(limit, l);
    }
    const floor = env.ground(this.x, this.z) + (env.ramp ? env.ramp(this.x, this.z) : 0); // ramp: on stairs the body glides, only the feet take the steps
    if (this.fresh) { this.fresh = false; S.hip.set(floor + 0.89); this.last.py = floor + 0.89; } const front = env.ramp ? env.ground(this.x + sin * 0.3, this.z + cos * 0.3) + env.ramp(this.x + sin * 0.3, this.z + cos * 0.3) : floor;
    this.knees = damp(this.knees || 0, clamp((floor - front) / 0.186, 0, 1) * smooth(0.1, 0.5, this.speed), 7, dt); // downstairs with soft knees, so that the lower foot reaches its step without a jolt
    const stand = floor + 0.902 - 0.085 * this.knees - 0.013 * pulse * groove - 0.004 * Math.abs(weight) * still - (this.pose ? 0.02 : 0);
    const hipY = Math.min(S.hip.step(Math.min(stand + 0.012 * w, limit), dt), limit + 0.004); if (S.hip.x > limit + 0.004) S.hip.x = limit + 0.004;
    const lean = S.lean.step(0.055 * w + clamp(acc * 0.028, -0.12, 0.12), dt), roll = S.roll.step(clamp(-this.turn * this.speed * 0.03, -0.12, 0.12), dt);
    const twist = S.yaw.step(-0.17 * stride * w, dt), breathe = Math.sin(this.time * 1.9);
    if (this.pose) this.lastPose = this.pose; // still known while the hands come off the gear
    const B = this.bones, P = this.pose, pk = this.poseK = clamp(S.pose.step(P ? 1 : 0, dt), 0, 1), Q = P || (pk > 0.002 ? this.lastPose : null);
    // how far to one side the hands are, past what the arms reach with ease (+ = to its left)
    let past = 0; if (P) for (const [s, n] of [[1, 'L'], [-1, 'R']]) if (P[n]?.own) { const lat = (P[n].p.x - this.goal.x) * Math.cos(this.goal.heading) - (P[n].p.z - this.goal.z) * Math.sin(this.goal.heading) - s * 0.165; past += lat - clamp(lat, -0.54, 0.54); }
    this.along = damp(this.along, clamp(past, -0.26, 0.26), 6, dt); const side = this.along * pk;
    this.root.position.set(this.x, 0, this.z); this.root.rotation.set(0, this.heading, 0);
    B.pelvis.position.set(sway + side * 0.16, hipY, -0.012 * w + 0.35 * lean * 0.2 - 0.03 * pk);
    B.pelvis.rotation.set(-0.05 * still + lean * 0.45 + 0.09 * pk, twist, roll * 0.5 + clamp(lifted, -1, 1) * -0.055 * w - weight * 0.045 * still - side * 0.25);
    B.spine.rotation.set(0.05 + lean * 0.4 + 0.10 * pk + 0.01 * pulse * groove, -twist * 0.8, roll * 0.25 + clamp(lifted, -1, 1) * 0.035 * w + weight * 0.045 * still - side * 0.45);
    B.chest.rotation.set(0.045 + lean * 0.35 + 0.008 * breathe * still + 0.022 * pulse * groove + 0.13 * pk, -twist * 1.35 + 0.05 * Math.sin(this.beat * Math.PI) * groove + side * 0.5, roll * 0.25 + weight * 0.03 * still);

    const bow = this.bow = damp(this.bow || 0, P?.bow || 0, 5.5, dt); if (bow > 0.001) { B.pelvis.position.y -= 0.05 * bow; B.pelvis.position.z -= 0.16 * bow; B.pelvis.rotation.x += 0.50 * bow; B.spine.rotation.x += 0.32 * bow; B.chest.rotation.x += 0.25 * bow; } // bent over, at the pool table

    // ---- where to look ----
    const l = this.look; l.next -= dt;
    if (l.next < 0) { if (w > 0.4) { l.yaw = this.R.range(-0.3, 0.3); l.pitch = this.R.range(-0.05, 0.08); l.next = this.R.range(1.2, 3); } else { l.yaw = this.R() < 0.3 ? 0 : this.R.range(-0.85, 0.85); l.pitch = this.R.range(-0.14, 0.18); l.next = this.R.range(1.2, 3.6); } }
    let ly = l.yaw, lp = l.pitch;
    let eye = P?.look || this.lookAt, glance = false;
    if (P && this.friend) { const t = this.time % 9; if (t > 6.6 && t < 8.2) glance = true; } // a glance at you now and then
    if (eye) { B.head.getWorldPosition(v1); const dx = eye.x - v1.x, dy = eye.y - v1.y - 0.1, dz = eye.z - v1.z; ly = clamp(wrapAngle(Math.atan2(dx, dz) - this.heading), -1.0, 1.0); lp = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.5, 0.85); if (P) { ly += 0.12 * Math.sin(this.time * 0.6); if (glance) { const f = this.friend; ly = clamp(wrapAngle(Math.atan2(f.x - v1.x, f.z - v1.z) - this.heading), -0.8, 0.8); lp = 0.12; } } }
    ly += clamp(this.turn * 0.10, -0.35, 0.35);
    const hy = S.headY.step(ly, dt), hp = S.headP.step(lp + pulse * groove * (P ? 0.15 : 0.085) - acc * 0.012, dt), hr = S.headR.step(-hy * 0.10 - roll * 0.6 + 0.03 * stride * w + 0.05 * Math.sin(this.beat * Math.PI) * groove, dt);
    const chestPitch = B.pelvis.rotation.x + B.spine.rotation.x + B.chest.rotation.x, chestYaw = B.pelvis.rotation.y + B.spine.rotation.y + B.chest.rotation.y;
    B.neck.rotation.set(0.10 + (hp - chestPitch) * 0.35, (hy - chestYaw) * 0.35, hr * 0.4); B.head.rotation.set((hp - chestPitch) * 0.65 - 0.10, (hy - chestYaw) * 0.65, hr * 0.6);
    const feel = act.k > 0 ? act.body(B, floor, limit, dt) : null; // an emote takes over, softly
    // eyes run ahead of the head, and blink
    l.ex = damp(l.ex, clamp((ly - hy) * 0.9, -0.24, 0.24) + 0.05 * Math.sin(this.time * 0.9), 16, dt); l.ey = damp(l.ey, clamp((lp - hp) * -0.6, -0.16, 0.16), 16, dt);
    this.blink -= dt; if (this.blink < -0.15) this.blink = this.R() < 0.2 ? 0.12 : this.R.range(1.8, 5);
    const shut = this.blink < 0 ? Math.abs(-this.blink / 0.075 - 1) : 1, soft = env.beat != null ? 0.80 - 0.12 * pulse : 1;
    const tilt = (this.turn * 0.12 - this.sp.headY.v * 0.10), bob = clamp(-acc * 0.03 - S.headP.v * 0.12 + (hipY - this.last.py) / dt * 0.12 * w, -0.5, 0.5); this.last.py = hipY;
    const an = S.ant.step(bob + (feel?.bob || 0), dt), as = S.antS.step(clamp(tilt + (feel?.tilt || 0), -0.5, 0.5), dt), eyes = feel && act.eyes(); if (eyes) { l.ex = lerp(l.ex, eyes.ex, act.k); l.ey = lerp(l.ey, eyes.ey, act.k); }
    moveFace(B, this.head, this.wear, { l, shut: eyes ? shut * lerp(1, eyes.open, act.k) : shut, soft, beat: act.on ? act.p : this.beat, pulse, time: this.time, music: env.beat != null || act.on, an, as }); act.light(pulse);

    // ---- legs ----
    this.root.updateWorldMatrix(false, false); B.pelvis.updateWorldMatrix(false, true);
    for (const f of this.gait.feet) {
      const n = f.side > 0 ? 'L' : 'R', hip = B['thigh' + n].getWorldPosition(V()), knee = V();
      const tap = still > 0.9 && !P && !act.k && f.side < 0 && !f.air && this.gait.idleTime > 1.6 && this.gesture.on <= 0 ? Math.max(0, Math.sin(fr * TAU)) * 0.20 * smooth(1.6, 2.6, this.gait.idleTime) : 0, pitch = f.pitch - tap;
      const an2 = tap ? this.ankle({ ...f, pitch }) : a[f.side];
      const yaw = f.yaw, py = lerp(yaw, this.heading, 0.35), pole = v1.set(Math.sin(this.heading + wrapAngle(yaw - this.heading) * 0.7), 0.12, Math.cos(this.heading + wrapAngle(yaw - this.heading) * 0.7)).clone();
      bend(hip, an2, pole, DIM.thigh, DIM.shin, knee);
      aim(B['thigh' + n], v4.copy(knee).sub(hip).clone(), pole); aim(B['shin' + n], v4.copy(an2).sub(knee).clone(), pole);
      const foot = B['foot' + n]; q2.setFromEuler(E.set(pitch, yaw, 0, 'YXZ'));
      foot.parent.getWorldQuaternion(q1).invert(); foot.quaternion.copy(q1).multiply(q2); B['toe' + n].rotation.set(-Math.max(0, pitch) * (f.air ? 0.45 : 1), 0, 0);
    }

    if (P?.seat || this.seatK) sit(this, P?.seat, dt);
    // ---- arms ----
    const g = this.gesture; g.next -= dt; if (w > 0.3 || P) { g.on = 0; g.next = Math.max(g.next, 4); } else if (g.next < 0) { g.on = 4.2; g.next = this.R.range(9, 16); } g.on = Math.max(0, g.on - dt);
    const phones = S.phones.step(g.on > 0 && this.wear.ears === 'phones' ? 1 : 0, dt);
    const swing = 0.45 * stride * w, eb = 0.26 + 0.22 * w;
    const aL = S.armL.step(swing + lean * 0.5, dt), aR = S.armR.step(-swing + lean * 0.5, dt), eL = S.elL.step(eb - 0.42 * swing, dt), eR = S.elR.step(eb + 0.42 * swing, dt);
    const idle = still * 0.05;
    for (const [s, n, p, e] of [[1, 'L', aL, eL], [-1, 'R', aR, eR]]) {
      B['clav' + n].rotation.set(0, -s * p * 0.15, s * (0.02 + 0.014 * breathe * still + 0.04 * pulse * groove));
      B['arm' + n].rotation.set(p - 0.04 + idle * Math.sin(this.time * 0.9 + s) + 0.05 * still, s * 0.12, s * (0.13 + 0.04 * still + 0.05 * Math.abs(stride) * w) - roll * 0.4);
      B['cuff' + n].position.y = 0; B['fore' + n].rotation.set(-Math.max(0.08, e + 0.10 * pulse * groove), 0, -s * 0.05); B['hand' + n].rotation.set(-0.05 - 0.15 * p, s * 0.25, -s * 0.05);
      for (let f = 0; f < 3; f++) { const c = 0.28 + f * 0.07 + 0.05 * Math.sin(this.time * 1.3 + f + s); B['f' + f + 'a' + n].rotation.set((1 - f) * -0.05, 0, -s * c); B['f' + f + 'b' + n].rotation.set(0, 0, -s * (c + 0.12)); }
      B['tha' + n].rotation.set(-0.3, 0, s * 0.1); B['thb' + n].rotation.set(0.2, 0, -s * 0.3);
    }
    if (act.k > 0) { act.arms(B); g.on = 0; g.next = Math.max(g.next, 5); }
    B.chest.updateWorldMatrix(true, true);
    if (phones > 0.002) { // hand to the headphones
      // the hand travels up in front of the shoulder with the elbow out, never past the chin
      const cup = B.face.localToWorld(V(this.head.a + 0.065, this.head.y - 0.012 + 0.006 * pulse, 0.030)), inw = V(-1, 0, 0).transformDirection(B.face.matrixWorld), up = V(-0.05, 0.96, -0.12).transformDirection(B.face.matrixWorld);
this.guide('L', cup, up, inw, clamp(phones, 0, 1), V(1, -0.6, -0.15), V(0.35, 0, 1), 0.15); this.curl('L', 0.32, phones);
    }
    for (const n of ['L', 'R']) if (Q && Q[n] && pk > 0.002) {
      const i = n === 'L' ? 0 : 1, h = Q[n]; this.tapKey[i] = h.own ? 0 : Math.max(0, this.tapKey[i] - dt * 6); // `own`: the gear moves these hands itself
      const beatDip = h.tap ? 0.012 * Math.max(0, Math.sin(fr * TAU * (h.rate || 1))) * (env.beat != null ? 1 : 0.25) : 0, dip = Math.sin(this.tapKey[i] * Math.PI) * 0.02;
      this.guide(n, V().copy(h.p).setY(h.p.y + beatDip - dip), h.dir, h.palm, pk, h.elbow || V(n === 'L' ? 1 : -1, -0.55, -0.5), V(0, 0.6, 0.3), 0.08); this.curl(n, h.curl ?? 0.3, pk, h.spread, beatDip * 14 + dip * 10, h.press);
    }
    for (const n of ['L', 'R']) this.sticks[n].visible = !!(Q && Q[n]?.stick && pk > 0.5); // drum sticks, for gear that is hit
  }
  // Move the hand from where it hangs (k = 0) to p (k = 1) along a small arc, elbow first where it really is, so nothing jumps.
  guide(n, p, dir, palm, k, pole, arcDir, arcSize) {
    const B = this.bones, s = n === 'L' ? 1 : -1, hm = B['hand' + n].matrixWorld, d0 = V(0, -1, 0).transformDirection(hm), palm0 = V(-s, 0, 0).transformDirection(hm), wrist = B['hand' + n].getWorldPosition(V());
    const arc = Math.sin(k * Math.PI), out = arcDir.clone().applyAxisAngle(UP, this.heading), at = wrist.clone().addScaledVector(d0, 0.055).lerp(p, k).addScaledVector(out, arcSize * arc);
    const sh = B['arm' + n].getWorldPosition(V()), line = wrist.sub(sh).normalize(), el = B['fore' + n].getWorldPosition(V()).sub(sh);
    const po = el.addScaledVector(line, -el.dot(line)).normalize().applyAxisAngle(UP, -this.heading).lerp(pole.clone().normalize(), smooth(0, 0.6, k));
    this.reach(n, at, d0.lerp(dir, k).addScaledVector(out, 0.8 * arc * (arcSize / 0.15)), palm0.lerp(palm, k), 1, po);
  }
  // Put the middle of the hand at p, fingers along dir, palm facing palm.
  reach(n, p, dir, palm, k, pole) {
    const B = this.bones, s = n === 'L' ? 1 : -1, sh = B['arm' + n].getWorldPosition(V()), d = dir.clone().normalize(), wrist = p.clone().addScaledVector(d, -0.055), el = V(), po = pole.clone().applyAxisAngle(UP, this.heading);
    // far away: the forearm slides out before the arm would be straight
    const easy = (DIM.upper + DIM.fore) * 0.93, need = sh.distanceTo(wrist) - easy, out = need < -0.03 ? 0 : need > 0.03 ? need : (need + 0.03) ** 2 / 0.12; this.ext[n] = Math.min(0.24, out);
    bend(sh, wrist, po, DIM.upper, DIM.fore + this.ext[n], el);
    const fr = V().copy(wrist).sub(sh).cross(po).cross(V().copy(el).sub(sh)).negate(); if (fr.lengthSq() < 1e-8) fr.set(0, 0, 1);
    aim(B['arm' + n], V().copy(el).sub(sh), fr, k); aim(B['fore' + n], V().copy(wrist).sub(el), fr, k); B['cuff' + n].position.y = -this.ext[n]; B['cuff' + n].updateWorldMatrix(false, false);
    const x = palm.clone().multiplyScalar(-s), y = d.clone().negate(); x.addScaledVector(y, -x.dot(y)).normalize(); const z = V().crossVectors(x, y);
    m1.makeBasis(x, y, z); q1.setFromRotationMatrix(m1); B['fore' + n].getWorldQuaternion(q2).invert(); q1.premultiply(q2); B['hand' + n].quaternion.slerp(q1, k); B['hand' + n].updateWorldMatrix(false, true);
  }
  curl(n, c, k, spread = 0.05, wave = 0, press = null) {
    const B = this.bones, s = n === 'L' ? 1 : -1;
    for (let f = 0; f < 3; f++) { const q = c + (f === 1 ? -wave : wave * 0.5) + (press ? press[f] * 0.16 - 0.10 * (1 - press[f]) * Math.max(...press) : 0); B['f' + f + 'a' + n].rotation.set(lerp(B['f' + f + 'a' + n].rotation.x, -(1 - f) * spread, k), 0, lerp(B['f' + f + 'a' + n].rotation.z, -s * q, k)); B['f' + f + 'b' + n].rotation.z = lerp(B['f' + f + 'b' + n].rotation.z, -s * (q + 0.15), k); }
    B['tha' + n].rotation.set(lerp(-0.3, -0.55, k), 0, s * lerp(0.1, -0.1, k));
  }
  ankle(f) { // foot on the ground -> ankle joint, rolling over the ball or the heel
    const s = Math.sin(f.yaw), c = Math.cos(f.yaw), q = f.pitch >= 0 ? DIM.ball : -DIM.heel, cp = Math.cos(f.pitch), sp = Math.sin(f.pitch);
    // ankle seen from the pivot: (up 0.075, back q), turned by pitch
    const z = -q * cp + DIM.ankle * sp, y = DIM.ankle * cp + q * sp;
    return V(f.x + s * (q + z), f.y + f.lift + y, f.z + c * (q + z));
  }
  finish(dt) {
    this.root.updateMatrixWorld(true); this.veil.update(dt);
    const B = this.bones, ball = (b, x, y, z, r) => ({ p: V(x, y, z).applyMatrix4(b.matrixWorld), r });
    this.cables.update(dt, [...this.head.balls(this.wear).map((q) => ball(B.face, ...q)), ball(B.chest, 0, 0.17, -0.03, 0.098), ball(B.chest, 0.07, 0.19, 0, 0.066), ball(B.chest, -0.07, 0.19, 0, 0.066), ball(B.chest, 0, 0.13, -0.05, 0.08)]);
  }
}
const E = new T.Euler();
