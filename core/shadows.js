// Lamp shadows that cost little: the shadow of the still room is drawn once per lamp and kept.
// 'full' light: every frame only the moving ones (the robots) are drawn on top of a copy of it.
// 'kept' light: the still shadows go into the kept light (core/keptlight.js) and are then thrown away;
// every frame only the robots are drawn, for the one lamp that lights the player most.
import * as T from '../lib/three.module.min.js';
import { light } from './light.js';
import { damp } from './util.js';

export class LampShadows {
  /** shades: [{ l: SpotLight, x, z, reach, full: size of its picture }]; robots: [{ object, x, z }], their object right under the scene */
  constructor(renderer, scene, shades, robots, room) {
    Object.assign(this, { renderer, scene, robots, rooms: [room] }); shades = this.shades = [...shades]; /** core/floors.js: everything visible, also the floor that is not seen now */ this.whole = () => {}; this.k = 0; this.lamp = null; this.size = 1024; this.only = false; this.fresh = true; this.walkers = true;
    this.take(shades);
    const paste = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { map: { value: null } }, depthFunc: T.AlwaysDepth, toneMapped: false, blending: T.NoBlending, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: '#include <packing>\nuniform sampler2D map; varying vec2 u; void main(){ vec4 t = texture2D(map, u); gl_FragColor = t; gl_FragDepth = unpackRGBAToDepth(t); }' }));
    paste.frustumCulled = false; const cam = new T.Camera(), own = new T.Scene(); own.add(paste); this.tiny = new T.WebGLRenderTarget(1, 1); renderer.setRenderTarget(this.tiny); renderer.render(own, cam); renderer.setRenderTarget(null); // uploads the shape
    const sm = renderer.shadowMap, draw = sm.render.bind(sm), clear = renderer.clear.bind(renderer), own0 = renderer.clear, seen = [];
    const pass = (list, lights, camera, keep, base) => {
      const all = scene.children; for (let i = 0; i < all.length; i++) { const o = all[i]; seen[i] = o.visible; if (!o.isLight && (robots.some((r) => r.object === o) !== keep || (this.only && !this.rooms.includes(o)))) o.visible = false; } // the kept light only knows the room itself
      for (const s of shades) s.l.shadow.needsUpdate = false; for (const s of list) s.l.shadow.needsUpdate = true;
      if (base) { const order = lights.filter((l) => l.shadow.needsUpdate); let i = 0; renderer.clear = (...a) => { clear(...a); const s = shades.find((q) => q.l === order[i]); i++; paste.material.uniforms.map.value = s.still.texture; paste.material.uniformsNeedUpdate = true; renderer.renderBufferDirect(cam, null, paste.geometry, paste.material, paste, null); }; }
      try { draw(lights, scene, camera); } finally { renderer.clear = own0; for (let i = 0; i < all.length; i++) all[i].visible = seen[i]; }
    };
    const still = (list, lights, camera) => { for (const s of list) { s.l.shadow.mapSize.set(s.full, s.full); s.l.shadow.map = s.still || null; } this.whole(true); try { pass(list, lights, camera, false, false); } finally { this.whole(false); } for (const s of list) { s.still = s.l.shadow.map; s.dirty = false; } };
    sm.render = (lights, scn, camera) => {
      if (scn !== scene || !this.fresh) return; this.fresh = false;
      if (this.only) { const L = this.only.map((s) => s.l); still(this.only.filter((s) => s.dirty || !s.still), L, this.eye); return; }
      if (light.mode !== 'full') { // one lamp, robots only
        const s = this.lamp; if (!s || light.uniforms.moverK.value.x <= 0) return;
        this.map ??= new T.WebGLRenderTarget(this.size, this.size); s.l.shadow.mapSize.set(this.size, this.size); s.l.shadow.map = this.map; pass([s], [s.l], camera, true, false);
        light.uniforms.moverMap.value = this.map.texture; light.uniforms.moverMatrix.value.copy(s.l.shadow.matrix); return;
      }
      const on = shades.filter((s) => s.l.visible && lights.includes(s.l)), dirty = on.filter((s) => s.dirty), near = !this.walkers ? [] : on.filter((s) => robots.some((r) => r.object.visible && Math.hypot(r.x - s.x, r.z - s.z) < s.reach));
      if (dirty.length) still(dirty, lights, camera);
      for (const s of on) s.l.shadow.map = s.still;
      if (near.length) { for (const s of near) { s.live ??= s.still.clone(); s.l.shadow.map = s.live; } pass(near, lights, camera, true, true); }
    };
    this.eye = new T.PerspectiveCamera(); this.none = new T.PerspectiveCamera(); this.none.layers.disableAll();
  }
  take(shades) { for (const s of shades) { s.dirty = true; s.l.shadow.autoUpdate = false; s.full = s.l.shadow.mapSize.x; } }
  /** Another room with its own lamps. */
  add(room, shades) { this.take(shades); this.shades.push(...shades); this.rooms.push(room); }
  /** Draws the still shadows of these lamps now, outside a picture. */
  drawStill(list = this.shades) { const r = this.renderer, t = r.getRenderTarget(); this.fresh = true; this.only = list; try { r.setRenderTarget(this.tiny); r.render(this.scene, this.none); } finally { this.only = false; r.setRenderTarget(t); } this.fresh = true; }
  still(l) { return this.shades.find((s) => s.l === l)?.still?.texture ?? null; }
  /** Gives the memory back; the pictures are drawn again when they are needed. */
  drop(list = this.shades) { for (const s of list) { s.still?.dispose(); s.live?.dispose(); s.still = s.live = null; s.l.shadow.map = null; s.dirty = true; } }
  setSize(n) { if (n === this.size) return; this.size = n; this.map?.dispose(); this.map = null; }
  /** p: where the player stands, floor: how high it is there */
  update(dt, p, floor = 0) {
    this.fresh = true; if (light.mode === 'full' || !p) return;
    const strength = (s) => { const l = s.l, dx = p.x - l.position.x, dz = p.z - l.position.z, dy = l.position.y - floor - 0.9; if (dy < 0 || dy > 4 || !l.shadow || s.twin) return 0; const d = Math.hypot(dx, dy, dz), c = dy / d; const e = (c - Math.cos(l.angle)) / (Math.cos(l.angle * (1 - l.penumbra)) - Math.cos(l.angle)); return l.intensity * Math.min(1, Math.max(0, e)) * Math.pow(d, -l.decay) * c; };
    let best = null, most = 0.35; for (const s of this.shades) { const v = strength(s) * (s === this.lamp ? 1.35 : 1); if (v > most) { most = v; best = s; } }
    this.k = damp(this.k, best && best === this.lamp ? 1 : 0, best === this.lamp ? 7 : 11, dt); if (best !== this.lamp && this.k < 0.03) { this.lamp = best; this.k = 0; }
    const u = light.uniforms, l = this.lamp?.l; u.moverK.value.set(l && this.walkers && this.k > 0.02 ? this.k * 0.92 : 0, this.size, 0);
    if (l) { u.moverPos.value.copy(l.position); u.moverDir.value.copy(l.position).sub(l.target.position).normalize(); u.moverColor.value.set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity); u.moverCone.value.set(Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra)), l.distance, l.decay); }
  }
  /** Something still has changed at p. */
  touch(p) { for (const s of this.shades) if (Math.hypot(p.x - s.x, p.z - s.z) < s.reach) s.dirty = true; }
}
