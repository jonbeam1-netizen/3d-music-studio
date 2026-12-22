// Everything about how the picture is made: quality level, size, light, shadows, finish.
import * as T from '../lib/three.module.min.js';
import { Post } from './post.js';
import { light } from './light.js';
import { KeptLight } from './keptlight.js';
import { LampShadows } from './shadows.js';
import { Detail } from './detail.js';
import { Thin } from './thin.js';
import { envSix } from './envmap.js';
import { atMost } from './patient.js';
import { Floors } from './floors.js';
import { DOOR, DOWN } from '../world/basement.js'; // for the test pages, which build only the studio
import { LEVELS, Auto, guess, dotsFor } from './quality.js';

export class Picture {
  /** want: { quality: 'auto' | 'low' | 'medium' | 'high', sharp, corner, walkers, glow, bright, warm, detail }; kept: what Auto learned here before */
  constructor({ renderer, scene, camera, room, robots, want, kept, learned, lower = DOWN, door = DOOR }) {
    Object.assign(this, { renderer, scene, camera, room, want, learned }); this.post = new Post(renderer); this.shadows = new LampShadows(renderer, scene, room.shades, robots, room.group);
    this.keptLight = new KeptLight(renderer, [{ ...room.bounds, y0: 0, y1: 3.7 }, lower], room.dais, door.z - 0.05); this.floors = new Floors({ scene, room, robots, door }); this.shadows.whole = (on) => this.floors.whole(on); /** the lamps of the basement, one after the other */ this.todo = null; this.detail = new Detail(room.group); for (const r of robots) this.detail.seek(r.object, r); envSix(light.uniforms.envCube.value);
    this.card = guess(renderer); this.level = -1; this.turn = 0; this.stale = false;
    this.auto = new Auto(renderer, { kept, get: () => this.level, set: (n, top) => { learned?.({ level: n, top }); this.change(n); } });
    this.first = Math.min(kept?.level ?? this.card.level, this.auto.top);
  }
  get isAuto() { return this.want.quality === 'auto'; }
  wanted() { const i = LEVELS.findIndex((l) => l.id === this.want.quality); return i < 0 ? (this.level < 0 ? this.first : this.level) : i; }
  setLight(n) { const L = LEVELS[n]; light.mode = L.mode; light.lite = L.lite; this.floors.lamps(); }
  /** Prepares every surface for a level while the old picture stays on the screen, then changes over. */
  async change(n, quick = false) {
    const turn = ++this.turn, old = this.level; if (n === old) return;
    if (!quick) {
      const r = this.renderer, t = r.getRenderTarget(); this.setLight(n); if (!this.post.main) this.size(); r.setRenderTarget(this.post.main); // the target decides which kind of shader is made
      const ready = atMost(r.compileAsync(this.scene, this.camera), 20000); r.setRenderTarget(t); if (old >= 0) this.setLight(old); await ready; if (turn !== this.turn) return;
    }
    this.setLight(n); this.level = n; const L = LEVELS[n], p = this.post; this.shadows.setSize(L.shadow);
    p.samples = Math.min(L.samples, this.renderer.capabilities.maxSamples); p.small = L.small; p.bloomStep = L.bloomStep; this.size(); if (L.mode === 'full') { this.shadows.drop(); this.todo = null; } else if (!this.keptLight.ready || this.stale) this.relight(); else if (this.floors.lower && !this.keptLight.full[1]) this.lightBelow();
    this.onLevel?.(L);
  }
  /** The lamps changed (or the kept light is filled for the first time). */
  relight() {
    this.stale = true; if (light.mode === 'full') return; this.stale = false; this.scene.updateMatrixWorld(true); this.detail.all(); this.thin?.all();
    this.shadows.drawStill(); this.keptLight.fill(this.room.lamps, (l) => this.shadows.still(l)); this.shadows.drop(); this.lightBelow();
  }
  /** Makes the shaders of something that is still hidden, beside the game; without this the first picture of it would stand still. */
  async prepare(group) { const r = this.renderer, t = r.getRenderTarget(); if (!this.post.main) this.size(); r.setRenderTarget(this.post.main); const ready = atMost(r.compileAsync(group, this.camera, this.scene), 8000); r.setRenderTarget(t); await ready; }
  /** The basement stands. */
  below(b) { b.group.visible = true; this.floors.add(b); this.shadows.add(b.group, b.shades); this.detail.seek(b.group); this.lightBelow(); }
  /** Its kept light: a lamp in each picture, so nobody notices the work. at once: when somebody is there to see it. */
  lightBelow() {
    const b = this.floors.lower; if (!b || light.mode === 'full') return; this.todo = b.lamps.filter((l) => l.intensity > 0 && !l.userData.of); this.first1 = true; while (this.floors.low && this.todo) this.oneBelow();
  }
  oneBelow() {
    const l = this.todo.shift(), s = this.shadows, own = s.shades.find((q) => q.l === l); if (l) { l.updateWorldMatrix(true, false); const now = l.intensity; l.intensity = l.userData.want ?? now; if (own) { this.detail.all(); this.thin?.all(); own.dirty = true; s.drawStill([own]); } this.keptLight.fill([l], (q) => s.still(q), 1, !this.first1); this.first1 = false; if (own) s.drop([own]); l.intensity = now; }
    if (!this.todo.length) this.todo = null;
  }
  /** After any setting was changed. */
  apply() {
    const w = this.want, p = this.post; p.glow = w.glow; p.bloom = w.glow > 0; p.bright = w.bright; p.warm = w.warm; this.shadows.walkers = w.walkers !== false;
    if (!this.isAuto && LEVELS.findIndex((l) => l.id === w.quality) !== this.level) this.change(this.wanted()); this.size();
  }
  size() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), L = LEVELS[Math.max(0, this.level)], p = this.post, r = this.renderer; p.ao = L.ao && this.want.corner !== false;
    r.setPixelRatio(dotsFor(Math.max(0, this.level), w, h, devicePixelRatio || 1, this.want.sharp)); const key = [w, h, r.getPixelRatio(), p.ao, p.samples, p.small, p.bloomStep].join(); if (key === this.key) return; this.key = key;
    r.setSize(w, h, false); const b = r.getDrawingBufferSize(new T.Vector2()); p.setSize(b.x, b.y); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  /** The machines at these places get simpler with distance. */
  machines(places) { this.thin = new Thin(places); }
  draw(time) {
    const L = LEVELS[this.level], c = this.camera; if (this.todo && light.mode !== 'full') this.oneBelow(); this.floors.before(c); this.renderer.info.reset(); this.detail.k = L.detail * this.want.detail; this.detail.dot = L.id === 'high' ? 0.8 : L.id === 'medium' ? 1.3 : 2.2; const melt = this.detail.melt = L.melt / Math.max(0.4, this.want.detail); this.detail.update(c, this.post.h);
    if (this.thin) { this.thin.update(c, 2 * Math.tan(c.fov * Math.PI / 360) / this.post.h, melt, L.mode !== 'full'); this.thin.robots(this.detail.list); }
    this.auto.begin(); try { this.post.render(this.scene, c, time); } finally { this.floors.after(); } this.auto.end();
  }
}
