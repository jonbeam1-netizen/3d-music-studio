// All scopes of the room: where they stand, when they draw, and what they remember.
// main.js only needs this file; what it has to do is in WIRING.md.
import * as T from '../lib/three.module.min.js';
import { Batch } from '../core/geo.js';
import { Feed, SOURCES } from './feed.js';
import { Tap } from './tap/tap.js';
import { cart } from './case.js';
import * as round from './roundscope.js';
import * as blue from './bluescope.js';
import * as sides from './sidescope.js';
import * as notes from './notescope.js';

export const SCOPES = [round, blue, sides, notes];
/** Where they stand. rot = the way the front looks (0 = +z, like the gear spots). cart = [wide, deep, colour] stands it on a trolley of height y. */
export const PLACES = [
  { scope: 'scopeRound', x: 3.90, z: 5.05, y: 0.74, rot: 0.16, cart: [0.56, 0.46, '#c8683a'] },        // beside the workbench
  { scope: 'scopeBlue', x: 11.95, z: 7.35, y: 0.80, rot: -Math.PI / 2, cart: [0.92, 0.50, '#3e6b66'] }, // by the big desk, on the east wall
  { scope: 'scopeSides', x: 8.60, z: 10.27, y: 0.961, rot: Math.PI, stand: { x: 0.30, z: 1.06, heading: -2.75 } },                                   // on the big desk, under the screen
  { scope: 'scopeNotes', x: 4.88, z: -2.75, y: 0.78, rot: Math.PI / 2, cart: [0.60, 0.42, '#6b3b28'] },        // amp den
];
const KEY = 'studio3d.scopes', FAR = { high: 10, medium: 8, low: 5.5 };

export class Scopes {
  constructor({ scene, materials, places = PLACES, ground = () => 0, remember = true }) {
    this.feed = new Feed(); this.tap = new Tap(this.feed); this.out = null; this.level = 'high'; this.remember = remember; this.timer = null; this.time = 0; this.cost = 0; this.drawn = 0;
    this.hear = (on, kind, freq) => { this.tap.hear(on, kind, freq, this.out); };
    const kept = remember ? this.read() : null, own = new Map();
    this.list = places.map((p, i) => {
      const kind = SCOPES.find((s) => s.info.id === p.scope), holder = new T.Group(); holder.position.set(p.x, p.y + ground(p.x, p.z), p.z); holder.rotation.y = p.rot;
      const gear = kind.build({ materials, feed: this.feed, hear: (on, k, f) => { own.set(i, on ? [k, f] : null); const v = [...own.values()].find(Boolean); this.hear(!!v, v ? v[0] : 'sine', v ? v[1] : 220); } }); gear.info = kind.info; if (p.stand) { gear.stand = p.stand; gear.far = true; } holder.add(gear.group);
      if (p.cart) { const B = new Batch(), g = new T.Group(); cart(B, p.cart[0], p.cart[1], p.y, { tray: p.cart[2] }); B.build(materials, g); g.position.y = -p.y; holder.add(g); }
      scene.add(holder); holder.updateMatrixWorld(true); gear.group.traverse((o) => { if (o !== holder) o.matrixAutoUpdate = false; });
      gear.plug({ param() {}, changed: () => this.changed() }); gear.load(kept?.[p.scope] ? { params: kept[p.scope] } : null);
      return { i, id: p.scope, place: p, holder, gear, swap: null, at: gear.glass.getWorldPosition(new T.Vector3()), out: new T.Vector3(0, 1, 0).transformDirection(gear.panel.matrixWorld), size: gear.o.glass.h, r: Math.max(gear.o.glass.w, gear.o.glass.h) * 0.7, pixels: 0 };
    });
  }
  /** Boxes to walk around: give them to Solids.box. */
  solids(S) { for (const s of this.list) { const p = s.place; if (p.cart) S.box(p.x, p.z, p.cart[0] + 0.04, p.cart[1] + 0.04, p.rot, 0, p.y + s.gear.tall); } }
  /** The nearest scope whose standing place is within reach, or null. */
  near(x, z, reach = 0.95) { let best = reach, hit = null; for (const s of this.list) { const p = V.set(0, 0, s.place.stand ? 1.15 : 0.85).applyMatrix4(s.holder.matrixWorld), d = Math.hypot(p.x - x, p.z - z); if (d < best) { best = d; hit = s; } } return hit; }
  setQuality(level) { this.level = level; }
  /** The sound is awake: listen to the mix and to every spot that has an output of its own. sound = GearSound. Safe to call again. */
  async listen(sound) {
    await this.tap.open(sound.context); this.out = sound.out;
    for (const id of SOURCES) { const o = sound.outputOf(id === 'all' ? 'mix' : id); if (o >= 0) this.tap.listen(id, sound.node, o); else this.tap.unlisten(id); }
  }

  /** Once per picture, before the room is drawn. using = the scope somebody stands at. */
  draw(renderer, camera, dt, using = null) {
    const t0 = performance.now(), F = FAR[this.level], h = renderer.getDrawingBufferSize(S2).y, k = h / (2 * Math.tan(camera.fov * Math.PI / 360)); this.drawn = 0;
    M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); FR.setFromProjectionMatrix(M); this.feed.update(dt);
    for (const s of this.list) {
      BALL.center.copy(s.at); BALL.radius = s.r; V.copy(camera.position).sub(s.at); const d = V.length(), face = V.dot(s.out) / d;
      const seen = s === using || (d < F && face > 0.08 && FR.intersectsSphere(BALL)); s.pixels = seen ? s.size / d * k * Math.max(0.5, face) : 0;
      if (seen || s.pixelsWas) s.gear.update(dt); s.pixelsWas = seen; if (s.gear.render(renderer, dt, s.pixels, this.level)) this.drawn++;
    }
    this.tap.ask(this.feed.want); this.cost += (performance.now() - t0 - this.cost) * 0.05;
  }

  changed() { if (this.remember && !this.timer) this.timer = setTimeout(() => this.save(), 500); }
  data() { return Object.fromEntries(this.list.map((s) => [s.id, s.gear.data().params])); }
  save() { clearTimeout(this.timer); this.timer = null; try { const d = this.data(); for (const p of Object.values(d)) p.hear = 0; localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private window */ } } // a test tone never starts by itself on the next visit
  read() { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === 'object' ? v : null; } catch { return null; } }
}
const V = new T.Vector3(), S2 = new T.Vector2(), M = new T.Matrix4(), FR = new T.Frustum(), BALL = new T.Sphere();
