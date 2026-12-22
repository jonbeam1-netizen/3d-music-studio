// Drum sticks in the fists of a robot. A piece of gear that wants to be hit asks for them with
// `stick: true` in the hand it gives; gripFor() tells where that hand has to be so that the tip of
// the stick is where it should be.
import * as T from '../lib/three.module.min.js';
import { lathe } from '../core/geo.js';

const OUT = 0.285, BACK = 0.095, GRIP = [0.022, 0.062], TURN = 0.42; // tip and end from the fist; where the fist closes (towards the palm, along the fingers); how far the stick turns to the thumb
const C = Math.cos(TURN), S = Math.sin(TURN), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), UP = new T.Vector3(0, 1, 0);

export function makeSticks(bones) {
  const q = [[0, -BACK], [0.0052, -BACK + 0.001], [0.0064, -BACK + 0.006], [0.0064, OUT - 0.09], [0.0042, OUT - 0.022], [0.0036, OUT - 0.017], [0.0058, OUT - 0.010], [0.0052, OUT - 0.003], [0, OUT]], shape = lathe(q, 14), n = shape.attributes.position.count, col = new Float32Array(n * 3), c = new T.Color();
  for (let i = 0; i < n; i++) { const y = shape.attributes.position.getY(i); c.set(y > OUT - 0.019 ? '#f4ead2' : y < -BACK + 0.05 ? '#2c2a30' : '#d9b27a'); col.set([c.r, c.g, c.b], i * 3); } shape.setAttribute('color', new T.BufferAttribute(col, 3));
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), out = {};
  for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
    const g = shape.clone(), dir = new T.Vector3(0, -C, S), m = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(UP, dir)); m.setPosition(-s * GRIP[0], -GRIP[1], 0); g.applyMatrix4(m);
    const part = new Float32Array(n * 2); for (let i = 0; i < n; i++) { part[i * 2] = s > 0 ? 1 : 2; part[i * 2 + 1] = 1; } g.setAttribute('aPart', new T.BufferAttribute(part, 2));
    const mesh = out[k] = new T.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.visible = false; mesh.name = 'stick ' + k; bones['hand' + k].add(mesh);
  }
  return out;
}
/** Where a hand has to be. n: 'L' or 'R'; tip: [x, y, z]; along: the direction the stick points; lift: how far it is raised, turned in the wrist (radians).
    -> { p, dir, palm } as robot.pose wants them */
export function gripFor(n, tip, along, lift = 0) {
  const back = (w) => X.copy(UP).addScaledVector(w, -UP.dot(w)).normalize(), w = new T.Vector3(...along).normalize();
  const hand = (v) => { const b = back(v).clone(), th = new T.Vector3().crossVectors(n === 'R' ? b : v, n === 'R' ? v : b); return { d: v.clone().multiplyScalar(C).addScaledVector(th, -S), palm: b.negate() }; };
  const { d, palm } = hand(w), wrist = new T.Vector3(...tip).addScaledVector(w, -OUT).addScaledVector(palm, -GRIP[0]).addScaledVector(d, -GRIP[1]); // the wrist stays where it is, the stick swings around it
  if (lift) { const axis = Z.crossVectors(w, UP).normalize(), r = Y.copy(d).applyAxisAngle(axis, lift); d.copy(r); palm.applyAxisAngle(axis, lift); }
  const p = wrist.addScaledVector(d, 0.055); return { p: [p.x, p.y, p.z], dir: [d.x, d.y, d.z], palm: [palm.x, palm.y, palm.z] };
}
