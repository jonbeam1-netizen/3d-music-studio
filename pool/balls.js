// The sixteen balls as one thing to draw: one round shape, sixteen places, and one picture with all sixteen skins (4 by 4).
// Each has a soft dark spot under it, so it also stands on the cloth where lamps draw no shadow (Medium, Low).
import * as T from '../lib/three.module.min.js';

export const COUNT = 16;
export function ballMeshes({ balls, worn }, R, fine = true) {
  const g = new T.SphereGeometry(R, fine ? 28 : 18, fine ? 18 : 12), at = new Float32Array(COUNT * 2); for (let i = 0; i < COUNT; i++) { at[i * 2] = i % 4; at[i * 2 + 1] = 3 - (i >> 2); }
  g.setAttribute('skin', new T.InstancedBufferAttribute(at, 2));
  const m = new T.MeshStandardMaterial({ map: balls, roughness: 0.62, roughnessMap: worn });
  // his balls lie in cells of 512 by 256 with a rim of 8 that repeats their neighbours
  m.onBeforeCompile = (s) => { s.vertexShader = 'attribute vec2 skin;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (skin + vec2(8.0 / 512.0, 8.0 / 256.0) + uv * vec2(496.0 / 512.0, 240.0 / 256.0)) / 4.0;'); };
  m.customProgramCacheKey = () => 'pool balls';
  const mesh = new T.InstancedMesh(g, m, COUNT); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), x = c.getContext('2d'), f = x.createRadialGradient(32, 32, 2, 32, 32, 32); for (const [k, a] of [[0, 0.95], [0.3, 0.8], [0.55, 0.36], [0.8, 0.09], [1, 0]]) f.addColorStop(k, `rgba(0,0,0,${a})`); x.fillStyle = f; x.fillRect(0, 0, 64, 64);
  const spot = new T.PlaneGeometry(R * 3.1, R * 3.1).rotateX(-Math.PI / 2), under = new T.InstancedMesh(spot, new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), color: 0x000000, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), COUNT);
  under.frustumCulled = false; under.instanceMatrix.setUsage(T.DynamicDrawUsage); under.renderOrder = 1;
  mesh.boundingSphere = new T.Sphere(new T.Vector3(), 1.7); under.boundingSphere = mesh.boundingSphere; // the whole table: the balls move, a sphere found once would be wrong
  const M = new T.Matrix4(), one = new T.Vector3(1, 1, 1), none = new T.Vector3(0, 0, 0), p = new T.Vector3(), flat = new T.Quaternion();
  return {
    mesh, under,
    /** pos: { x, y, z } the middle, y over the cloth; q: how it is turned; the spot moves away from the lamp in the middle and fades as the ball falls or hops */
    set(i, pos, q, shown = true) { mesh.setMatrixAt(i, M.compose(p.copy(pos), q, shown ? one : none)); const low = shown && pos.y < R * 1.6 && pos.y > R * 0.6; under.setMatrixAt(i, M.compose(p.set(pos.x * 1.012, 0.0006, pos.z * 1.012), flat, low ? one : none)); },
    done() { mesh.instanceMatrix.needsUpdate = under.instanceMatrix.needsUpdate = true; },
  };
}
