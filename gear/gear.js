// The common shape of every piece of gear, and picking controls with the mouse.
//
// A gear file exports
//   info       { id, name, short }   plain words, used in the prompt ("Play the drum machine")
//   build(ctx) ctx = { materials, clock }; returns an object with:
//   group      the 3D object, standing on y = 0, player side towards +z
//   panel      a child of group; its flat top is the main control panel (x right, z towards the player)
//   controls   [{ id, kind, label, x, z, w, d, h, on? }] in the space of `on` (left out = panel)
//              kinds: 'key', 'button' and 'switch' are pressed, 'knob', 'slider' and 'wheel' are dragged, 'piano' is played
//              tip: what it does in a few plain words, to show with the label while the mouse is over it
//   by         the same controls by id
//   camera     { eye, look, fov } seen from the gear itself (group space)
//   stand      { x, z, heading } where the robot stands (group space)
//   hands      { L, R, look } where hands and eyes go (group space); may move while playing
//   press(id, how), release(id), turn(id, amount), key(code, down) -> true or an id if used
//   letGo()    let go of every key and note that is being held
//   stop()     stop a running pattern
//   telling    { label, text, unit } while a control has just been turned or pressed (unit 0..1 or null), else null
//   update(dt)
//   hint       one short line with its keys
//   data()     { params, pattern }: everything that makes up its sound, as plain values
//   load(data) take over such values; anything missing or broken becomes the starting value
// and, for the sound (see sound/):
//   sound      the kind the sound thread puts on this spot
//   what it hands to clock.start(...) has forget(): the song jumped, take back planned notes and let go of sounding ones, but keep running
//   plug(port) gets { noteOn(pitch, vel, time, slide, semis), noteOff(pitch, time), param(id, v), unqueue(), changed() }
// Everything with steps runs on the studio clock (gear/steps.js).
import * as T from '../lib/three.module.min.js';

const inv = new T.Matrix4(), o = new T.Vector3(), d = new T.Vector3();
// Which control is under a ray? Exact boxes first, then with a little forgiveness.
export function pick(gear, ray, slack = 0.007) {
  for (const pad of [0, slack]) {
    let best = null, near = Infinity, last = null;
    for (const c of gear.controls) {
      const on = c.on || gear.panel;
      if (on !== last) { last = on; inv.copy(on.matrixWorld).invert(); o.copy(ray.origin).applyMatrix4(inv); d.copy(ray.direction).transformDirection(inv); }
      let a = 0, b = Infinity, ok = true;
      for (const [p, v, lo, hi] of [[o.x, d.x, c.x - c.w / 2 - pad, c.x + c.w / 2 + pad], [o.y, d.y, c.low ?? -0.002, c.h], [o.z, d.z, c.z - c.d / 2 - pad, c.z + c.d / 2 + pad]]) {
        if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) ok = false; continue; }
        let s = (lo - p) / v, e = (hi - p) / v; if (s > e) [s, e] = [e, s]; a = Math.max(a, s); b = Math.min(b, e);
      }
      if (ok && a <= b && a < near) { near = a; best = c; const t = -o.y / d.y; c.hx = o.x + d.x * t - c.x; c.hz = o.z + d.z * t - c.z; } // hx, hz: where it was touched, from its middle
    }
    if (best) return best;
  }
  return null;
}
export function centre(gear, c, out = new T.Vector3()) { return (c.on || gear.panel).localToWorld(out.set(c.x, c.h * 0.8, c.z)); }
