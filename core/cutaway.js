// Looking past walls, like into a dollhouse: whatever solid thing stands between the camera and the robot melts away, together with
// everything behind it on the camera's side. The floor stays. It works in every surface of the studio by itself: the lines below are put
// into the shader pieces of three.js once, before the first surface is made, and all of them read the same six numbers.
// Import this before anything is drawn.
import * as T from '../lib/three.module.min.js';

const N = 4, CUT = Array.from({ length: N + 2 }, () => new T.Vector4()); // 0..3: cuts, 4: the floor, 5: how far each cut has melted. Counted in pixels and depth, so a surface has to know nothing else
for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'matcap', 'points', 'dashed', 'sprite']) if (T.ShaderLib[k]) T.ShaderLib[k].uniforms.cut = { value: CUT };
T.ShaderChunk.clipping_planes_pars_fragment += `\nuniform vec4 cut[${N + 2}];`;
T.ShaderChunk.clipping_planes_fragment += `
  if (cut[5] != vec4(0.0)) {
    vec4 cutAt = vec4(vec3(gl_FragCoord.xy, 1.0) / gl_FragCoord.w, 1.0);
    if (dot(cut[4], cutAt) > 0.0) {
      vec4 cutOff = step(vec4(dot(cut[0], cutAt), dot(cut[1], cutAt), dot(cut[2], cutAt), dot(cut[3], cutAt)), vec4(0.0)) * cut[5];
      if (max(max(cutOff.x, cutOff.y), max(cutOff.z, cutOff.w)) > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) + 0.001) discard;
    }
  }`;

const P = new T.Plane(), Q = new T.Vector3();
export class Cutaway {
  constructor() { this.slots = Array.from({ length: N }, () => ({ id: null, k: 0, want: false, plane: new T.Plane() })); this.floor = new T.Plane(new T.Vector3(0, 1, 0), 0); this.on = false; }
  /** hits: [{ id, x, z (a point of the face), nx, nz (away from the camera) }], the nearest first. y: height of the floor here. */
  update(hits, y, dt) {
    for (const s of this.slots) s.want = false; this.floor.constant = -(y + 0.035); this.on = false;
    for (const h of hits) {
      const s = this.slots.find((q) => q.id === h.id) || this.slots.find((q) => !q.k && !q.want) || null; if (!s) continue; // all four busy melting: next picture
      s.id = h.id; s.want = true; s.plane.normal.set(h.nx, 0, h.nz); s.plane.constant = -(h.x * h.nx + h.z * h.nz);
    }
    for (const s of this.slots) { s.k = dt ? Math.max(0, Math.min(1, s.k + (s.want ? dt / 0.14 : -dt / 0.2))) : +s.want; if (s.k) this.on = true; }
  }
  /** Before the picture: w, h = size of the target in pixels. */
  show(camera, w, h) {
    if (!this.on) return; const e = camera.projectionMatrix.elements, ax = 1 / e[0], ay = 1 / e[5];
    const put = (to, plane) => { P.copy(plane).applyMatrix4(camera.matrixWorldInverse); const n = P.normal; to.set(n.x * ax * 2 / w, n.y * ay * 2 / h, -n.x * ax - n.y * ay - n.z, P.constant); };
    this.slots.forEach((s, i) => { if (s.k) put(CUT[i], s.plane); CUT[5].setComponent(i, s.k); }); put(CUT[4], this.floor);
  }
  /** After the picture: whatever else is drawn (shadows, small pictures) is whole. */
  hide() { CUT[5].set(0, 0, 0, 0); }
  /** Is this point cut away? */
  gone(x, y, z) { return y > -this.floor.constant && this.slots.some((s) => s.want && s.plane.distanceToPoint(Q.set(x, y, z)) < 0); }
}
