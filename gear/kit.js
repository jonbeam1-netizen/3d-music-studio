// The controls of a piece of gear: knobs, sliders, switches and buttons. Say what each one is and
// does; the kit draws them (one draw call per kind), moves them, lights them and tells what changed.
import * as T from '../lib/three.module.min.js';
import { Batch, lathe, rbox } from '../core/geo.js';
import { TAU, clamp, damp } from '../core/util.js';
import { Many, knobTurn, once, words } from './parts.js';
import { TIPS } from './tips.js';

export class Kit {
  /** name: of the piece (shared shapes and word sheets are kept under it); panel: where controls sit unless they say `on` */
  constructor(name, { panel, group, values }) { Object.assign(this, { name, panel, group, values, sets: new Map(), controls: [], told: null, left: 0 }); }
  /** One kind of control that looks the same. geo: () => geometry; look: 'knob' | 'fader' | 'button' | 'switch' | 'wheel' (rocks to and fro; with `spring` it goes back by itself and calls c.bend(-1..1))
      y: height of its middle above the panel; sink: how far it goes down; words: { rect, w, h, size, cols } prints c.text on top */
  kind(name, { geo, look = 'button', y = 0, sink = 0.003, words: sheet = null, glow = look === 'button', roughness, on = null, cast }) { this.sets.set(name, { name, geo, look, y, sink, sheet, glow, roughness, on, cast, list: [] }); return this; }
  /** c: { id, label, tip?, x, z, w, d, h, param?, value?, act?, text?, color?, ink?, lit? } */
  add(set, c) {
    const s = this.sets.get(set), v = c.param && this.values.k.get(c.param);
    const kind = { knob: 'knob', fader: 'slider', button: 'button', switch: 'switch', wheel: 'wheel' }[s.look];
    const out = { kind, label: v?.label, tip: c.tip ?? v?.tip ?? TIPS[c.param], h: 0.018, down: 0, shown: null, held: false, set: s, i: s.list.length, on: s.on || this.panel, base: 0, ...c };
    if (out.on !== this.panel && out.low === undefined) { out.low = out.base - 0.012; out.h += out.base; }
    s.list.push(out); this.controls.push(out); return out;
  }
  /** A button that shows what is chosen and goes on to the next at each press. plain: the words, in order */
  choice(set, c) { // out.param may change while playing: then the button belongs to another pad
    const at = c.now ?? (() => this.values.v[out.param] - (this.values.k.get(out.param).min || 0)), out = this.add(set, { texts: c.plain, says: () => c.plain[at()], ...c }); return out;
  }
  /** Everything has been said: make the shapes. */
  done() {
    for (const s of this.sets.values()) {
      if (!s.list.length) continue; let labels = null;
      if (s.sheet) { const all = [...new Set(s.list.flatMap((c) => c.texts || (c.text ? [c.text] : [])))]; s.words = once(`${this.name}-${s.name}-words`, () => words(all, s.sheet)); labels = { map: s.words.map, rect: s.sheet.rect }; }
      const geo = once(`${this.name}-${s.name}-geo`, s.geo); s.many = new Many(s.on || this.panel, geo, s.list.length, { glow: s.glow, labels, roughness: s.roughness, cast: s.cast });
      s.list.forEach((c, i) => s.many.color(i, c.color || '#f1e4c8'));
    }
    this.by = Object.fromEntries(this.controls.map((c) => [c.id, c])); return this;
  }
  more(list) { this.controls.push(...list); for (const c of list) this.by[c.id] = c; }
  // ---- telling what a control is set to ----
  say(label, text, unit = null, seconds = 1.8) { this.told = { label, text, unit }; this.left = seconds; }
  tell(c) { const k = this.values.k.get(c.param); if (k) this.say(c.name || c.label, c.shows ? c.shows(this.values.v[c.param]) : c.plain ? c.plain[this.values.v[c.param]] : this.values.text(c.param), k.steps ? null : this.values.unit(c.param)); }
  get telling() { return this.left > 0 ? this.told : null; }
  // ---- using them ----
  /** true if the kit knew what to do */
  press(id) {
    const c = this.by[id]; if (!c || !c.set) return false; c.held = true; c.down = Math.max(c.down, 0.6); const v = this.values, k = v.k.get(c.param);
    if (c.spring) { /* waits for the drag */ }
    else if (c.kind === 'slider') {
      if (c.hz !== undefined) { const u = 0.5 - c.hz / c.travel; if (Math.abs(u - (c.get ? c.get() : v.unit(c.param))) * c.travel > 0.011) this.toUnit(c, clamp(u, 0, 1)); } this.tell(c); if (c.act) c.act(c);
    } else if (c.kind === 'knob' || c.kind === 'wheel') { if (c.param) this.tell(c); else if (c.touch) c.touch(c); }
    else if (c.act) c.act(c);
    else if (c.arrows) { const n = k.max - k.min + 1; v.set(c.param, (v.v[c.param] - k.min + (c.hx !== undefined && c.hx < 0 ? -1 : 1) + n) % n + k.min); this.tell(c); }
    else if (c.value !== undefined) { v.set(c.param, c.value); this.tell(c); }
    else if (k) {
      const n = k.max - k.min + 1, now = v.v[c.param]; let to = (now - k.min + 1) % n + k.min;
      if (c.kind === 'switch' && c.travel && c.hx !== undefined && n > 2) { const off = c.axis === 'z' ? -c.hz : c.hx, at = clamp(Math.round((off / c.travel + 0.5) * (n - 1)), 0, n - 1) + k.min; if (at !== now) to = at; }
      v.set(c.param, to); this.tell(c);
    }
    return true;
  }
  toUnit(c, u) { if (c.put) c.put(u); else this.values.set(c.param, this.values.fromUnit(c.param, u)); }
  release(id) { const c = this.by[id]; if (c) { c.held = false; c.pull = 0; } }
  letGo() { for (const c of this.controls) { c.held = false; c.pull = 0; } }
  /** Dragged: amount is made of both directions (knobs), dy is up and down only (sliders). */
  turn(id, amount, dx = 0, dy = 0) {
    const c = this.by[id]; if (c?.spring) { c.pull = clamp((c.pull || 0) - dy / 90, -1, 1); return true; } if (c?.drag) { c.drag(dy); return true; } if (!c || (!c.param && !c.put)) return false; const v = this.values, k = v.k.get(c.param), now = c.put ? c.get() : v.unit(c.param);
    if (c.raw === undefined || c.rawOf !== now) c.raw = now;
    c.raw = clamp(c.raw + (c.kind === 'slider' && dy ? -dy / Math.max(40, c.travel * (globalThis.innerHeight || 800) * 1.15) : c.kind === 'wheel' ? -dy / 150 : amount * (k?.steps ? 1.3 : 1)), 0, 1);
    this.toUnit(c, c.raw); c.rawOf = c.put ? c.get() : v.unit(c.param); if (c.param) this.tell(c); return true;
  }
  /** Double click: back to its starting place. home: a number 0..1 or what to do, for controls that are no value of the sound. */
  home(id) {
    const c = this.by[id]; if (!c) return false; const k = this.values.k.get(c.param); c.raw = undefined;
    if (typeof c.home === 'function') c.home(c); else if (c.home !== undefined) this.toUnit(c, c.home); else if (k && !k.list) { this.values.set(c.param, k.default); this.tell(c); } else return false;
    return true;
  }
  // ---- every picture ----
  update(dt) {
    this.left = Math.max(0, this.left - dt);
    for (const c of this.controls) {
      const s = c.set; if (!s) continue; const m = s.many; if (c.spring) { const to = c.pull || 0; let b = damp(c.bent || 0, to, to ? 40 : 18, dt); if (Math.abs(b - to) < 0.002) b = to; if (b !== c.bent) { c.bent = b; c.bend(b); } }
      const unit = c.spring ? c.bent / 2 + 0.5 : c.get ? c.get() : c.param ? this.values.unit(c.param) : 0;
      c.down = Math.abs(c.down - (c.held ? 1 : 0)) < 1e-3 ? (c.held ? 1 : 0) : damp(c.down, c.held ? 1 : 0, c.held ? 45 : 16, dt);
      c.shown = c.shown === null ? unit : Math.abs(c.shown - unit) < 1e-4 ? unit : damp(c.shown, unit, c.glide ?? 30, dt);
      if (c.gone) { const to = c.gone() ? 1 : 0; c.sunk = Math.abs((c.sunk ?? to) - to) < 0.002 ? to : damp(c.sunk ?? to, to, 14, dt); } // slips into the panel while it has nothing to do
      const moved = c.shown * 7.3 + c.down * 31.7 + (c.sunk || 0) * 101; let x = c.x, y = s.y + c.base, z = c.z, r = 0, rx = 0;
      if (moved !== c.moved) {
        c.moved = moved;
        if (s.look === 'knob') r = knobTurn(c.shown); else if (s.look === 'fader') z += c.travel * (0.5 - c.shown);
        else if (s.look === 'switch') { if (c.axis === 'z') z += c.travel * (0.5 - c.shown); else x += c.travel * (c.shown - 0.5); y -= s.sink * c.down; } else if (s.look === 'wheel') rx = (0.5 - c.shown) * 1.24; else y -= s.sink * c.down; if (c.sunk) y -= c.sunk * c.h * 1.15;
        m.put(c.i, x, y, z, r, c.sx ?? 1, 1, c.sz ?? 1, rx);
      }
      if (c.tint) { const q = c.tint(c); if (q !== c.tinted) { c.tinted = q; m.color(c.i, q); } }
      if (s.glow) { const to = c.lit ? c.lit(c) : 0, now = m.glows.array[c.i]; if (Math.abs(now - to) > 2e-3) m.glow(c.i, to, 26, dt); else if (now !== to) m.glow(c.i, to, 0, dt); }
      if (s.words) { const t = c.says ? c.says() : c.text, ink = c.inkNow ? c.inkNow() : c.ink || '#150e0a'; if (t !== c.saidText || ink !== c.saidInk) { c.saidText = t; c.saidInk = ink; m.cell(c.i, s.words.cell(t), ink); } }
    }
  }
  /** Where a control is, in the space of the gear: for the robot's fingers. near: towards the player */
  at(c, near = 0) { const o = c.on || this.panel, p = P3.set(c.x, (c.set ? c.set.y + c.base : c.h) + 0.004, c.z + near); o.updateMatrix(); p.applyMatrix4(o.matrix); return [p.x, p.y, p.z]; }
  /** Send a hand: onto a button, or below a knob so that it stays readable. */
  reach(c, hands, rail) { const p = this.at(c, c.d * 0.25); c.kind === 'button' || c.kind === 'key' || c.kind === 'switch' ? hands.poke(p) : hands.near([p[0], rail.y + 0.02, rail.z]); }
}
/** Everything a piece of gear has to answer, with the usual answers filled in.
    o: { info, sound, group, camera, stand, rail, hint, hands?, kb?, press?, release?, turn?, key?, letGo?, update?, ... }: what is given goes before the usual */
export function assemble(kit, o) {
  const { by, controls } = kit, hands = o.kb ? o.kb.hands : o.hands, rail = o.rail;
  const gear = {
    running: false, start() {}, stop() { gear.letGo(); }, ...o, home: undefined, name: o.info.name, panel: kit.panel, controls, by, kit,
    press(id) { const c = by[id]; if (!c) return; c.held = true; if (c.pitch !== undefined && o.kb) { o.kb.press(c); o.press?.(c); return; } if (o.press?.(c) !== true) kit.press(id); if (c.set && !c.eyes) kit.reach(c, hands, rail); }, // eyes: the robot only looks, so that no arm covers what one reads
    release(id) { const c = by[id]; if (!c) return; c.held = false; if (c.pitch !== undefined) o.kb?.release(); o.release?.(c); },
    letGo() { kit.letGo(); o.kb?.letGo(); o.letGo?.(); },
    turn(id, amount, dx, dy) { if (o.turn?.(by[id], amount, dx, dy) !== true) kit.turn(id, amount, dx, dy); kit.reach(by[id], hands, rail); },
    /** Double click on a knob, wheel or slider. true if it had a starting place. */
    toStart(id) { const c = by[id]; if (!c || c.gone?.() || !(o.home?.(c) ?? kit.home(id))) return false; if (c.set && !c.eyes) kit.reach(c, hands, rail); return true; },
    key(code, down) { if (o.kb?.key(code, down)) return true; return o.key?.(code, down) ?? false; },
    update(dt) { o.kb?.piano.update(dt, o.kb.notes); o.update?.(dt); kit.update(dt); gear.hands = hands.update(dt); },
    get telling() { return kit.telling; },
  };
  return gear;
}
const P3 = new T.Vector3();
// Shapes many pieces share.
export const cap = (w, h, d, r = 0.004, seg = 2) => () => rbox(w, h, d, r, seg);
/** A slider cap with a line across. */
export const faderCap = (w, h, d, line = '#1b1a20') => () => {
  const a = rbox(w, h, d, Math.min(0.004, h / 2.2), 2).toNonIndexed(), b = new T.BoxGeometry(w * 0.86, 0.0012, 0.0022).translate(0, h / 2, 0).toNonIndexed(), g = new T.BufferGeometry(), c = new T.Color(line), n = a.attributes.position.count, m = b.attributes.position.count;
  for (const k of ['position', 'normal']) { const v = new Float32Array((n + m) * 3); v.set(a.attributes[k].array); v.set(b.attributes[k].array, n * 3); g.setAttribute(k, new T.BufferAttribute(v, 3)); }
  const col = new Float32Array((n + m) * 3).fill(1); for (let i = n; i < n + m; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; } g.setAttribute('color', new T.BufferAttribute(col, 3)); return g;
};
/** A wheel lying on its side, for the edge of a keyboard. */
export const wheelShape = (r, w, body, grip, mark) => () => { // a wheel lying on its side
  const B = new Batch(); B.add('a', lathe([[0, -w], [r - 0.003, -w], [r, -w + 0.003], [r, w - 0.003], [r - 0.003, w], [0, w]], 36), { r: [0, 0, Math.PI / 2], c: body });
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; B.add('a', new T.BoxGeometry(w * 1.7, i ? 0.0018 : 0.0030, i ? 0.0026 : 0.0050), { p: [0, Math.cos(a) * r, Math.sin(a) * r], r: [a, 0, 0], c: i ? grip : mark }); }
  const g = new T.Group(); B.build({ a: new T.MeshStandardMaterial() }, g); return g.children[0].geometry;
};
