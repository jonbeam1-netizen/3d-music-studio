// A friend's robot: walks where its own player walks, dances when it dances, stands at the machine its player uses, and carries its name.
import * as T from '../lib/three.module.min.js';
import { Robot } from '../robot/robot.js';
import { unpack } from '../robot/look.js';
import { clamp, damp, smooth } from '../core/util.js';

const V = new T.Vector3();
const TO = new T.Vector3();
export class Walker {
  constructor(game, seed) {
    this.game = game; this.robot = new Robot(seed); this.robot.useEnv(game.scene.environment);
    const c = this.canvas = document.createElement('canvas'); c.width = 512; c.height = 96; this.tex = new T.CanvasTexture(c); this.tex.colorSpace = T.SRGBColorSpace;
    this.tag = new T.Sprite(new T.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false })); this.tag.scale.set(0.96, 0.18, 1); this.tag.center.set(0.5, 0); this.k = 0;
  }
  enter(p) { this.id = p.id; this.here = false; this.look(p.name, p.color, p.wear); }
  look(name, color, wear) {
    this.robot.setColor(color); this.robot.setLook(unpack(wear)); const x = this.canvas.getContext('2d'); x.clearRect(0, 0, 512, 96); x.font = '700 44px "Trebuchet MS", "Segoe UI", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = Math.min(500, x.measureText(name).width + 88);
    x.fillStyle = 'rgba(32,20,17,.80)'; x.beginPath(); x.roundRect(256 - w / 2, 14, w, 68, 22); x.fill(); x.fillStyle = color; x.beginPath(); x.arc(256 - w / 2 + 32, 48, 12, 0, 7); x.fill(); x.fillStyle = '#f6ead2'; x.fillText(name, 256 + 16, 50, w - 76); this.tex.needsUpdate = true;
  }
  leave() { this.robot.emote.stop(); this.told = null; if (!this.here) return; this.here = false; this.game.scene.remove(this.tag); this.game.part(this.robot); }
  /** w: { x, z, heading, walk, spot } or null while nothing is known; act: its emote (robot/emotes.js, word) or null */
  update(dt, w, act) {
    if (!w) return; const r = this.robot, { places } = this.game.stations;
    if (!this.here) { this.here = true; r.place(w.x, w.z, w.heading); this.game.join(r); this.game.scene.add(this.tag); }
    const at = places[w.spot], s = at?.gear.stand, dx = w.x - r.x, dz = w.z - r.z, d = Math.hypot(dx, dz); r.move.k = 0;
    this.late = d > 0.9 && !s ? (this.late || 0) + dt : 0; // behind for so long: something is in the way that was not there for its player
    if (d > 2.5 || this.late > 1.2) { this.late = 0; r.place(w.x, w.z, w.heading); r.pose = null; this.at = null; }
    if (s) { // at a machine: the same place and hands as its own player
      if (this.at !== at) { this.at = at; V.set(s.x, 0, s.z); at.holder.localToWorld(V); r.pose = null; r.goal = { x: V.x, z: V.z, heading: s.heading + at.place.rot }; }
      if (r.pose || r.goal?.done || r.goal?.near < 0.3 || r.goal?.t > 3.4) r.pose = this.game.poseAt(at);
    } else {
      this.at = null; r.pose = null; const still = w.walk < 0.08 && d < (r.emote.on ? 0.8 : 0.25); if (!act || !still) { if (r.emote.on) r.emote.stop(); } else { if (!r.emote.on) { r.goal = null; r.speed = 0; } if (act !== this.told || !r.emote.on) { this.told = act; r.emote.follow(act, this.game.env.beat, this.game.env.bpm); } if (r.emote.on) r.emote.to(w, dt); }
      if (r.emote.on) { /* it stays where it dances */ } else if (w.walk < 0.08 && d < 0.6) { const g = r.goal; if (!g || Math.hypot(g.x - w.x, g.z - w.z) > 0.03 || Math.abs(g.heading - w.heading) > 0.05) r.goal = { x: w.x, z: w.z, heading: w.heading }; } // standing: the last bit, and the same way round
      else { r.goal = null; if (d > 0.02) { r.move.x = dx / d; r.move.z = dz / d; r.move.k = clamp(w.walk * 0.82 + d * 1.4, 0.12, 1.25); } }
    }
    r.friend = null; r.update(dt, this.game.env); const eye = this.game.camera.position, far = Math.hypot(eye.x - r.x, eye.z - r.z);
    this.k = damp(this.k, smooth(1.0, 1.8, far) * smooth(12, 9, far) * (1 - this.game.follow.mix), 8, dt); this.tag.visible = this.k > 0.02; this.tag.material.opacity = this.k; const big = 0.75 + 0.075 * Math.min(far, 9); this.tag.scale.set(0.96 * big, 0.18 * big, 1);
    const p = this.tag.position.set(r.x, this.game.env.ground(r.x, r.z) + 1.98 - 0.72 * (r.seatK || 0), r.z);
    if (this.tag.visible) { TO.subVectors(p, eye); const l = TO.length(); this.tag.material.depthTest = this.game.follow.solids.cast(eye, TO.divideScalar(l), l, 0.02) < l - 0.05; } // a hanging lamp or a string of lights does not cover a name, a wall does
  }
}
