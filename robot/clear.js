// A robot that is in the way turns see-through. First its shape is drawn into the depth only, then
// its colours once on top: one clean ghost with a soft edge, never a mess of inner parts.
// Veil: how it looks (every robot has one, see robot.clear). Way: when it happens.
import * as T from '../lib/three.module.min.js';
import { clamp, smooth } from '../core/util.js';

// ---- which part of the robot a corner belongs to: 0 body, 1 left arm, 2 right arm, 3 head; and how much ----
const PARTS = ['all', 'armL', 'armR', 'head'];
export function partOf(bone, y = 0) {
  const n = bone.endsWith('L') ? 1 : 2;
  if (/^(face|head|ant|eye|mouth)/.test(bone)) return [3, 1]; if (bone === 'neck') return [3, 0.5];
  if (/^arm/.test(bone)) return [n, smooth(-0.015, -0.17, y)]; // solid at the shoulder, so the arm fades out of the body
  if (/^(fore|cuff|hand|f\d|th[ab])/.test(bone)) return [n, 1];
  return [0, 0];
}
export function markParts(geometry, bones, rest) {
  const { position: p, skinIndex: s } = geometry.attributes, a = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const b = bones[s.getX(i)], q = partOf(b.name, p.getY(i) - rest[b.name].y); a[i * 2] = q[0]; a[i * 2 + 1] = q[1]; }
  geometry.setAttribute('aPart', new T.BufferAttribute(a, 2));
}

// ---- how it looks ----
const HEAD = 'attribute vec2 aPart; uniform vec4 uClear; varying float vClear;\n', WHERE = 'vClear = max(uClear.x, aPart.y * (aPart.x < 0.5 ? 0.0 : aPart.x < 1.5 ? uClear.y : aPart.x < 2.5 ? uClear.z : uClear.w));';
/** The same surface, that can let the room through. keep: draws only what is still solid */
function thin(from, clear, keep) {
  const m = from.clone(), was = from.onBeforeCompile, round = !!m.isMeshStandardMaterial; m.color = from.color; // one colour for both
  m.transparent = !keep; m.depthWrite = keep;
  m.onBeforeCompile = (s, r) => {
    was.call(from, s, r); s.uniforms.uClear = clear;
    s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + WHERE);
    s.fragmentShader = 'varying float vClear;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (vClear ${keep ? '>' : '<='} 0.002) discard;`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + (keep ? '' : round ? '{ float edge = 1.0 - saturate(dot(normalize(vViewPosition), normal)); gl_FragColor.a = mix(1.0, 0.13 + 0.42 * edge * edge, vClear); }' : 'gl_FragColor.a = mix(1.0, 0.16, vClear);'));
  };
  m.customProgramCacheKey = () => 'thin' + keep + from.type + was.toString().length; return m;
}

export class Veil {
  constructor(meshes) {
    this.clear = { value: new T.Vector4() }; this.goal = [0, 0, 0, 0]; this.now = [0, 0, 0, 0]; this.time = [0.2, 0.2, 0.2, 0.2]; this.on = false; this.off = new T.Group(); this.off.visible = false;
    const { clear } = this, depth = new T.MeshBasicMaterial({ colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    depth.onBeforeCompile = (s) => { s.uniforms.uClear = clear; s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + WHERE); s.fragmentShader = 'varying float vClear;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vClear <= 0.002) discard;'); };
    depth.customProgramCacheKey = () => 'thin depth';
    const twin = (m, material) => { const t = m.isSkinnedMesh ? new T.SkinnedMesh(m.geometry, material) : new T.Mesh(m.geometry, material); if (m.isSkinnedMesh) t.bind(m.skeleton, m.bindMatrix); t.frustumCulled = false; t.castShadow = false; t.receiveShadow = m.receiveShadow; t.visible = false; m.parent.add(t); return t; };
    this.list = meshes.map((m) => { const solid = m.material, ghost = thin(solid, clear, false), rest = thin(solid, clear, true), q = { m, solid, ghost, rest, first: twin(m, depth), keep: twin(m, rest) }; q.spare = twin(m, ghost); return q; }); // the last twin never shows: it lets the graphics card prepare the ghost at the start
  }
  useEnv() { for (const { solid, ghost, rest } of this.list) if (solid.isMeshStandardMaterial) for (const m of [ghost, rest]) { m.envMap = solid.envMap; m.envMapIntensity = solid.envMapIntensity; } }
  /** The robot looks different now: the copies take the new shapes. */
  swap() { for (const q of this.list) for (const t of [q.first, q.keep, q.spare]) t.geometry = q.m.geometry; }
  want(part, amount, seconds = 0.22) { const i = PARTS.indexOf(part); this.goal[i] = clamp(amount, 0, 1); this.time[i] = seconds; if (!seconds) { this.now[i] = this.goal[i]; this.update(0); } }
  get amount() { return Math.max(...this.now); }
  update(dt) {
    const { now, goal, time } = this; for (let i = 0; i < 4; i++) { const d = goal[i] - now[i], step = time[i] ? dt / time[i] : 1; now[i] += clamp(d, -step, step); }
    const e = (v) => v * v * (3 - 2 * v); this.clear.value.set(e(now[0]), e(now[1]), e(now[2]), e(now[3]));
    const on = this.amount > 0.001, whole = now[0] > 0.001; if (on !== this.on) { this.on = on; for (const q of this.list) { q.m.material = on ? q.ghost : q.solid; if (!on) { q.first.visible = q.keep.visible = false; q.m.renderOrder = 0; } } }
    if (on) for (const q of this.list) { q.first.visible = q.m.visible; q.keep.visible = q.m.visible && !whole; }
  }
  /** Further away is drawn first, so one ghost shows through another. */
  order(far) { if (this.on) for (const q of this.list) { q.first.renderOrder = 100 - far; q.m.renderOrder = 100 - far + 0.0005; } }
}

// ---- when it happens ----
const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), D = new T.Vector3(), E = new T.Vector3(), HIT = [];
/** How near the line from the eye to a point comes to the rod p-q (not counting what is behind the point). */
function miss(eye, to, p, q) {
  A.subVectors(to, eye); B.subVectors(q, p); C.subVectors(eye, p); const a = A.dot(A), b = A.dot(B), c = B.dot(B) + 1e-9, d = A.dot(C), e = B.dot(C), n = a * c - b * b;
  let s = n > 1e-9 ? clamp((b * e - c * d) / n, 0, 0.985) : 0, t = clamp((b * s + e) / c, 0, 1); s = clamp((b * t - d) / a, 0, 0.985);
  return D.copy(eye).addScaledVector(A, s).distanceTo(E.copy(p).addScaledVector(B, t));
}
const at = (robot, bone, v) => v.setFromMatrixPosition(robot.bones[bone].matrixWorld), RODS = { armL: [['armL', 'foreL', 0.035], ['foreL', 'handL', 0.032], ['handL', 'f1bL', 0.050]], armR: [['armR', 'foreR', 0.035], ['foreR', 'handR', 0.032], ['handR', 'f1bR', 0.050]], head: [['head', 'face', 0.13]], body: [['pelvis', 'chest', 0.12], ['chest', 'neck', 0.15], ['thighL', 'footL', 0.06], ['thighR', 'footR', 0.06]] };
const P1 = new T.Vector3(), P2 = new T.Vector3();
/** Is this part of the robot between the eye and any of the points? extra: how much room around it counts too */
export function covers(robot, part, eye, points, extra = 0) {
  for (const [a, b, r] of RODS[part]) { at(robot, a, P1); at(robot, b, P2); for (const p of points) if (miss(eye, p, P1, P2) < r + extra) return true; }
  return false;
}

export class Way {
  constructor() { this.left = new Map(); this.points = []; }
  /** Stays on for a moment after the reason has gone, and lets go a little later than it starts: no flicker. */
  hold(key, test, dt, seconds) { const was = this.left.get(key) || 0, yes = test(was > 0 ? 0.045 : 0.012), now = yes ? seconds : Math.max(0, was - dt); this.left.set(key, now); return now > 0; }
  /** Every picture, after the camera has moved.
      eye: where the camera is; me: the own robot; others: all other robots
      see: [Vector3...] places that must stay free: at gear its corners and middle, walking nothing (then it is the own robot)
      mouse: Vector3 of the control under the mouse, or null; busy: the gear plays by itself: then, with the mouse on it, the arms fade wherever they cross it; close: 0..1 how tightly the camera is pressed against the own robot */
  update(dt, { eye, me, others = [], see = null, mouse = null, busy = false, close = 0 }) {
    const pts = this.points; if (!see) { pts.length = 0; for (const b of ['face', 'chest', 'pelvis']) pts.push(at(me, b, HIT[pts.length] ??= new T.Vector3())); see = pts; }
    for (const r of others) {
      const far = Math.hypot(eye.x - r.x, eye.z - r.z), way = this.hold(r, (extra) => far < 0.55 || ['body', 'head', 'armL', 'armR'].some((p) => covers(r, p, eye, see, extra + 0.03)), dt, 0.35);
      r.clear(way ? 1 : 0, 'all', 0.25); r.veil.order(far);
    }
    const one = busy && mouse ? [mouse, ...see] : [mouse]; for (const p of ['armL', 'armR', 'head']) me.clear(this.hold(p, (extra) => !!mouse && covers(me, p, eye, one, extra + 0.02), dt, 0.45) ? 1 : 0, p, 0.2);
    me.clear(close, 'all', 0.2); me.veil.order(Math.hypot(eye.x - me.x, eye.z - me.z));
  }
}
