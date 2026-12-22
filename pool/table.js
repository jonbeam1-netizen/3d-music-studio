// The pool table as a thing in the room: loads when somebody comes near, draws table, balls, lamp. The game itself: pool/game.js
import * as T from '../lib/three.module.min.js';
import { loadTable } from './load.js';
import { ballMeshes, COUNT } from './balls.js';
import { body, lamp, TOP } from './body.js';

export const R = 0.028575;
export class PoolTable {
  /** materials: the room's (the lamp uses them); ceiling: metres over the floor */
  constructor({ materials, ceiling = 2.7, withLamp = true }) { this.group = new T.Group(); this.top = new T.Group(); this.top.position.y = TOP; this.group.add(this.top); this.lamp = new T.Group(); this.top.add(this.lamp); if (withLamp) lamp(this.lamp, materials, ceiling - TOP); this.ready = false; this.loading = null; }
  /** Once: fetch and build. */
  wake(small = false) { return this.loading ??= loadTable({ small }).then((all) => { this.build(all, small); }).catch((e) => { console.warn(e); this.loading = null; }); }
  build(all, small) {
    const { shapes, looks } = all; this.looks = looks; this.cue = shapes.cue;
    const casts = ['side', 'metal', 'leather', 'plain']; for (const k of Object.keys(shapes)) { if (k === 'cue') continue; const m = new T.Mesh(shapes[k], looks[k]); m.name = 'pool ' + k; m.receiveShadow = true; m.castShadow = casts.includes(k); this.top.add(m); }
    const under = new T.Group(); body(under, looks); this.top.add(under); this.balls = ballMeshes(all, R, !small); this.top.add(this.balls.under, this.balls.mesh);
    this.ready = true; this.onReady?.();
  }
  /** A stick of its own. */
  stick() { const m = new T.Mesh(this.cue, this.looks.cue); m.castShadow = true; m.name = 'pool cue'; return m; }
  show(list) { for (let i = 0; i < COUNT; i++) { const b = list[i]; this.balls.set(i, b.pos, b.q, b.shown !== false); } this.balls.done(); }
}
