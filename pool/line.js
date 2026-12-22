// The help for aiming, seen only by whoever aims: a thin line on the cloth, a ring where the cue ball will meet the first ball,
// and a short stroke where that ball goes.
import * as T from '../lib/three.module.min.js';
import { R } from './rules.js';

export class AimLine {
  constructor(parent) {
    const flat = (g) => g.rotateX(-Math.PI / 2), mat = (o) => new T.MeshBasicMaterial({ color: '#fff3dc', transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const bar = flat(new T.PlaneGeometry(1, 1)).translate(0, 0, 0.5); this.group = new T.Group(); this.group.name = 'pool aim'; this.group.visible = false; parent.add(this.group);
    this.way = new T.Mesh(bar, mat(0.42)); this.ring = new T.Mesh(flat(new T.RingGeometry(R * 0.86, R, 40)), mat(0.65)); this.go = new T.Mesh(bar, mat(0.6)); for (const m of [this.way, this.ring, this.go]) { m.position.y = 0.0015; m.renderOrder = 4; m.castShadow = m.receiveShadow = false; this.group.add(m); }
  }
  /** cue: { x, z } the cue ball; dx, dz the way; s: sightLine(); far: how far the eye is, so the line stays thin but visible */
  set(cue, dx, dz, s, far = 1) {
    const w = 0.0016 * Math.max(1, far * 0.9), long = Math.max(0.001, s.d - 2 * R), a = Math.atan2(dx, dz); this.way.position.set(cue.x + dx * R, 0.0015, cue.z + dz * R); this.way.rotation.y = a; this.way.scale.set(w, 1, long); this.way.visible = s.d > 2 * R; this.ring.position.set(s.x, 0.0015, s.z);
    this.go.visible = !!s.hit; if (s.hit) { this.go.position.set(s.hit.x + s.ox * R, 0.0015, s.hit.z + s.oz * R); this.go.rotation.y = Math.atan2(s.ox, s.oz); this.go.scale.set(w * 1.2, 1, 0.05 + 0.22 * s.cut); }
  }
}
