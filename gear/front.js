// The front panel of a piece, straight from its list of settings (sound/gear/newGear.js): say where
// each setting goes, and its marks, words, tips and choices follow from the list.
import * as T from '../lib/three.module.min.js';
import { cap, faderCap } from './kit.js';
import { knobGeo } from './parts.js';

/** A low case with a sloping front and a flat shelf behind it, w wide. low, top: lower and upper edge of the slope; back: z of its back; all { y, z } from the side. */
export function wedge(w, low, top, back, shelf = top.y + 0.004) {
  const s = new T.Shape(), f = low.z + 0.012, t = shelf, d = w - 0.024;
  s.moveTo(f - 0.016, 0.012); s.quadraticCurveTo(f, 0.012, f, 0.026); s.quadraticCurveTo(f + 0.001, low.y + 0.003, f - 0.010, low.y); s.lineTo(top.z + 0.004, top.y - 0.0016); s.quadraticCurveTo(top.z - 0.002, t, top.z - 0.012, t); s.lineTo(back + 0.020, t); s.quadraticCurveTo(back, t, back, t - 0.022); s.lineTo(back, 0.030); s.quadraticCurveTo(back, 0.012, back + 0.016, 0.012); s.closePath();
  const e = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.012, bevelSegments: 4, curveSegments: 10 }); e.translate(0, 0, -d / 2); return e.rotateY(-Math.PI / 2);
}
/** The panel that lies on such a slope: { y, z } of its middle, and its lean. */
export const slope = (low, lean, depth) => ({ top: { y: low.y + Math.sin(lean) * depth, z: low.z - Math.cos(lean) * depth }, y: low.y + Math.sin(lean) * depth / 2 + 0.0066, z: low.z - Math.cos(lean) * depth / 2 + 0.0030 });
export const sheetOf = (w, h, size, cols = 4) => ({ rect: [0, 0, w, h], w: Math.round(w * 3700), h: Math.round(h * 3700), size, cols, weight: 800 });

export class Front {
  /** knobs: the list; ink: colour of the words; words: size of the words; r: size of a knob */
  constructor(knobs, { ink, words = 0.0098, r = 0.0145 }) { Object.assign(this, { by: new Map(knobs.map((k) => [k.id, k])), ink, words, r, list: [], heads: [], more: [] }); }
  /** A coloured heading from x a to x b. */
  head(text, a, b, z, color, ink = '#1b1210') { this.heads.push({ text, a, b, z, color, ink }); return this; }
  put(set, id, x, z, o = {}) { const k = this.by.get(id); if (!k && !o.free) throw new Error('no setting ' + id); this.list.push({ set, id, x, z, k, text: k?.label, ...o }); return this; }
  /** o: { text (shorter word on the panel), color, r, set } */
  knob(id, x, z, o) { return this.put('knob', id, x, z, o); }
  /** A button that shows what is chosen: its left half goes back, its right half goes on. */
  choice(id, x, z, w, o) { return this.put('choice', id, x, z, { w, ...o }); }
  fader(id, x, z, travel, o) { return this.put('fader', id, x, z, { travel, ...o }); }

  print(p) {
    const { ink, words } = this;
    for (const h of this.heads) { p.field((h.a + h.b) / 2, h.z, h.b - h.a, 0.0185, 0.0040, h.color); p.text(h.text, (h.a + h.b) / 2, h.z, 0.0118, h.ink); }
    for (const c of this.list) {
      const { k, x, z } = c, say = (t, b, h = c.size || words) => p.text(t, x, b, h, ink, { sp: 0.1 });
      if (c.set === 'choice') { say(c.text, z - (c.d || 0.026) / 2 - 0.0112); continue; }
      if (c.set === 'fader') {
        p.field(x, z, 0.0060, c.travel + 0.014, 0.003, 'rgba(0,0,0,.65)'); for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) p.line(x + s * 0.0145, z + c.travel * (0.5 - i / 8), x + s * (i % 4 ? 0.0180 : 0.0210), z + c.travel * (0.5 - i / 8), ink, 0.0008);
        say(c.text, z + c.travel / 2 + 0.0185); continue;
      }
      const r = (c.r || this.r) + 0.0028, n = k?.steps ? k.steps.length - 1 : r > 0.024 ? 20 : 10; p.ticks(x, z, r, n, ink, { big: k?.steps ? 1 : n / 2, len: 0.0022, more: 0.0014, t: 0.0008 });
      if (k?.min < 0) p.x.fillStyle = ink, p.x.beginPath(), p.x.arc(p.X(x), p.Z(z - r - 0.0052), p.S(0.0013), 0, 7), p.x.fill();
      say(c.text, z + r + 0.0092 + (r > 0.024 ? 0.002 : 0));
    }
  }
  /** Kinds of controls for the kit. caps: { knob, choice, fader: colours } */
  kinds(kit, { skirt = '#2b2730', ridge = '#1b1820', mark = '#17131a', side = '#ffffff', faderLine = '#1b1a20', capH = 0.0100 } = {}) {
    const sizes = new Map(); for (const c of this.list) if (c.set === 'choice') { const d = c.d || 0.026, key = c.w + '/' + d; if (!sizes.has(key)) sizes.set(key, { name: 'choice' + key, w: c.w, d, n: 0 }); c.kind = sizes.get(key).name; } else if (c.set === 'knob') { const r = c.r || this.r, key = 'k' + r; if (!sizes.has(key)) sizes.set(key, { name: 'knob' + r, r }); c.kind = 'knob' + r; } else c.kind = 'fader';
    for (const s of sizes.values()) if (s.r) kit.kind(s.name, { look: 'knob', geo: () => knobGeo(s.r, s.r * 0.85 + 0.001, s.r > 0.02 ? 18 : 12, { skirt, ridge, cap: '#ffffff', mark, side }), y: 0.0003, roughness: 0.6 });
      else kit.kind(s.name, { geo: cap(s.w, capH, s.d, 0.0042), y: capH / 2, sink: 0.0030, roughness: 0.72, words: sheetOf(s.w - 0.004, Math.min(0.0195, s.d - 0.006), 50) });
    if (this.list.some((c) => c.set === 'fader')) kit.kind('fader', { look: 'fader', geo: faderCap(0.0270, 0.0125, 0.0130, faderLine), y: 0.0066, roughness: 0.5 });
    return this;
  }
  /** The controls themselves. o: { knob, choice, fader: usual colours, ink: of the words on the buttons } */
  controls(kit, { knob = '#f4efe2', choice = '#efe4cb', fader = '#f4efe2', ink = '#1b1210' } = {}) {
    for (const c of this.list) {
      const { k, id, x, z } = c, r = c.r || this.r, base = { id, param: c.free ? undefined : id, label: k?.label, x, z, ...c.with };
      if (c.set === 'knob') kit.add(c.kind, { w: r * 2.5, d: r * 2.5, h: r * 0.85 + 0.003, color: c.color || knob, ...base });
      else if (c.set === 'fader') kit.add(c.kind, { w: 0.040, d: c.travel + 0.020, h: 0.014, travel: c.travel, color: c.color || fader, ...base });
      else { const plain = k.steps.map((s) => c.short?.[s] || s), many = plain.length > 2; kit.choice(c.kind, { w: c.w + 0.002, d: (c.d || 0.026) + 0.003, plain: many ? plain.map((t) => `\u25C2 ${t} \u25B8`) : plain, shows: (v) => k.steps[v - k.min], arrows: many, color: c.color || choice, ink, tint: many ? undefined : (b) => (kit.values.v[b.param] ? c.on || '#ffd58a' : c.color || choice), lit: many ? undefined : (b) => (kit.values.v[b.param] ? 0.5 : 0), ...base }); }
    }
    return this;
  }
}
