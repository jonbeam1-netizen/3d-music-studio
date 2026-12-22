// What all four scopes share: knobs and keys that print their own words, starting views, hands, and the
// shape every piece of gear in the studio has (see gear/gear.js). A scope file only says what is where
// and what the beam does.
import * as T from '../lib/three.module.min.js';
import { Batch, rbox, lathe } from '../core/geo.js';
import { clamp, damp, TAU } from '../core/util.js';
import { CREAM, Many, Values, drag, face, knobGeo, knobTurn, once, printed, words } from '../gear/parts.js';
import { SOURCES } from './feed.js';
import { ToneSource } from './tones.js';
import { Tube, glassGeo, glassMaterial } from './beam.js';

/** The LISTEN TO knob of every scope. Saved settings hold the number, so new ones go to the end. */
export const LISTEN = ['ALL', '1', '2', '3', '4', '5', '6', 'TEST', 'SYN', 'X Y', 'BOWLS', 'DICE', 'FLOOR', 'DRUMS', 'DECK'], TEST = 7, WALL = 8, XY = 9;
export const LONG = ['everything', ...[1, 2, 3, 4, 5, 6].map((n) => 'gear spot ' + n), 'the test tone', 'the giant synth', 'SCOPE X and SCOPE Y of the giant synth', 'the singing bowls', 'the dice orchestra', 'the floor of lights', 'the drum set', 'the DJ deck'];
export const sourceOf = (v) => SOURCES[v > TEST ? v - 1 : v];
/** The words of LISTEN TO right of the knob stand in even rows, or they would touch: [to the side, down, letter size at most], in knob sizes. More words: closer rows and smaller letters, because there is no room above or below. */
const ROWS = Array.from({ length: LISTEN.length - TEST }, (_, i, { length: n } = LISTEN.slice(TEST)) => { const top = -1.10, step = 2.04 / (n - 1), z = top + i * step; return [Math.max(z > 0 ? 0.62 : 0.36, Math.sqrt(Math.max(0, 1 - z * z))), z, step * 0.84]; });
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** Pitch in half steps (69 = the A at 440) <-> times per second, and its name. */
export const hz = (p) => 440 * Math.pow(2, (p - 69) / 12), noteOf = (p) => NOTES[((Math.round(p) % 12) + 12) % 12] + (Math.floor(Math.round(p) / 12) - 1);

/** A chunky pointer knob: a round foot with a long wedge on top. */
export function pointerGeo(r, h, { body = '#1a181b', mark = '#f4ead2' } = {}) {
  const B = new Batch(), s = new T.Shape(); s.moveTo(-r * 0.36, r * 0.92); s.quadraticCurveTo(0, r * 1.12, r * 0.36, r * 0.92); s.lineTo(r * 0.30, -r * 0.9); s.quadraticCurveTo(0, -r * 1.28, -r * 0.30, -r * 0.9); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: h * 0.62, bevelEnabled: true, bevelSize: r * 0.07, bevelThickness: r * 0.10, bevelSegments: 2, curveSegments: 8 }); g.rotateX(Math.PI / 2); g.translate(0, h, 0);
  B.add('a', lathe([[r, 0], [r, h * 0.22], [r * 0.93, h * 0.36], [r * 0.80, h * 0.42], [0, h * 0.42]], 30), { c: body }); B.add('a', g, { c: body });
  B.add('a', new T.BoxGeometry(r * 0.13, 0.0012, r * 0.95), { p: [0, h * 1.02 + r * 0.075, -r * 0.60], c: mark }); B.add('a', new T.BoxGeometry(r * 0.13, h * 0.5, 0.0012), { p: [0, h * 0.72, -r * 1.165], c: mark });
  const t = new T.Group(); B.build({ a: new T.MeshStandardMaterial() }, t); return t.children[0].geometry;
}

/**
 * o: { info, W, D, lift, tilt, depth, dials, keys, lamps, views, knobs, key, colours, print(p), shell(B, at), glass, tip, hint, tone }
 *   dials [{ id, x, z, s, label, tip, min, max, def, steps?, words?, show?, cap?, ring? }]   s = index into knobs
 *   keys  [{ id, x, z, w, d, text, tip, kind: 'toggle' | 'pick' | 'push', of?, is?, c? }]
 *   lamps [{ id, x, z, r, c }]      views [{ name, tip, params }]
 */
export class Machine {
  constructor(o, { materials, feed, hear }) {
    Object.assign(this, { o, feed, name: o.info.name, info: o.info, running: false, sound: null, tall: o.lift + o.D + 0.06, hear });
    const group = this.group = once(o.info.id, () => this.body(materials)).clone(), panel = this.panel = new T.Group(); group.name = o.info.name;
    const a = this.at = this.frame(); panel.position.set(...a.p); panel.rotation.x = a.r; group.add(panel);
    this.paper = face(once(o.info.id + 'Print', () => printed(o.W, o.D, (p) => this.print(p), 2600)), o.W, o.D, 0.5); panel.add(this.paper);
    // values: one per knob, one per key that stays on
    const list = (o.modes || []).map((id) => ({ id, label: id, min: 0, max: Math.max(o.most?.[id] ?? 0, ...o.views.map((w) => w.params[id] ?? 0)), default: 0, steps: Array(20).fill('') })).concat(o.dials.map((d) => ({ id: d.id, label: d.label, min: d.min ?? 0, max: d.steps ? d.steps.length - 1 : d.max ?? 1, default: d.def ?? 0, steps: d.steps })));
    for (const k of o.keys) if (k.kind === 'toggle') list.push({ id: k.id, label: k.text, min: 0, max: 1, default: k.def ?? 0, steps: ['off', 'on'] }); else if (k.kind === 'pick' && !list.some((q) => q.id === k.of)) list.push({ id: k.of, label: k.of, min: 0, max: Math.max(...o.keys.filter((q) => q.of === k.of).map((q) => q.is), k.of === 'mode' ? 2 : 0), default: 0, steps: Array(10).fill('') });
    if (o.backlit) { const q = this.paper.material; q.emissiveMap = q.map; q.emissive = new T.Color(o.backlit); }
    this.values = new Values(list); this.v = this.values.v; this.first = o.views[0].params;
    this.controls = []; this.build(); this.by = Object.fromEntries(this.controls.map((c) => [c.id, c]));
    if (!o.view) o.view = [5.3, 4.3];
    this.tube = new Tube({ view: o.view, pens: o.pens || 1 }); const G = o.glass;
    this.glass = new T.Mesh(once(o.info.id + 'Glass', () => glassGeo(G.w, G.h, G.bulge, G.round)), glassMaterial({ ...G, scale: once(o.info.id + 'Scale', G.scale) })); this.glass.position.set(G.x, G.y ?? 0.004, G.z); this.glass.receiveShadow = false; panel.add(this.glass); this.gu = this.glass.material.userData.u;
    this.own = new ToneSource(feed); this.wait = 0; this.touched = null; this.touch = 0; this.rest(); this.port = null; this.heard = false; this.load(null); this.animate(1);
  }
  frame() { const { o } = this, r = Math.PI / 2 - o.tilt; return { r, p: [0, o.lift + Math.cos(o.tilt) * o.D / 2, o.depth / 2 - Math.sin(o.tilt) * o.D / 2] }; }
  body(materials) { const B = new Batch(), g = new T.Group(), a = this.frame(); this.o.shell(B, a); B.build(materials, g); return g; }

  // ---- printing: every knob and key gets its words from the same table that makes it work ----
  print(p) {
    const { o } = this, C = o.colours; p.x.fillStyle = C.panel; p.x.fillRect(0, 0, 4096, 4096); p.grain(9000, C.light || 'rgba(255,255,255,.05)', C.shade || 'rgba(0,0,0,.05)'); o.print?.(p);
    for (const d of o.dials) {
      const r = o.knobs[d.s].r, ink = d.ink || C.ink, n = d.steps && !d.plain ? d.steps.length - 1 : d.marks || 10, h = d.th || 0.0074;
      if (d.steps && !d.plain) for (let i = 0; i <= n; i++) { const [x, z] = p.around(d.x, d.z, r + 0.0030, i, n), [x2, z2] = p.around(d.x, d.z, r + 0.0062, i, n), [tx, tz] = p.around(d.x, d.z, r + 0.0065 + h * (d.out || 1.15), i, n); p.line(x, z, x2, z2, ink, 0.0011); const w = (d.words || d.steps)[i]; if (w && d.steps === LISTEN && i >= TEST) { const R = r + 0.0072 + h * 0.62; p.text(w, Math.max(x2 + 0.0014, d.x + R * ROWS[i - TEST][0]), d.z + R * ROWS[i - TEST][1], Math.min(h * 0.92, R * ROWS[i - TEST][2]), ink, { sp: 0, align: 'left' }); } else if (w) p.text(w, tx + (d.shift?.[i] || 0), tz + (d.rise?.[i] || 0), h, ink, { sp: 0 }); }
      else { p.ticks(d.x, d.z, r + 0.0030, n, ink, { big: 5, len: 0.0026, more: 0.0016 }); if ((d.min ?? 0) < 0) p.text('0', d.x, d.z - r - 0.0125, 0.0066, ink, { sp: 0 }); if (d.ends) { for (const i of [0, 1]) { const [x, z] = p.around(d.x, d.z, r + 0.011, i, 1); p.text(d.ends[i], x + (i ? 1 : -1) * 0.005, z + 0.002, 0.0062, ink, { sp: 0 }); } } }
      p.text(d.label, d.x, d.z + r + ((d.steps && !d.plain) || d.ends ? 0.0200 : 0.0135) + (d.low || 0), d.h || 0.0082, ink, { sp: 0.3 });
    }
    for (const k of o.keys) if (k.title) p.text(k.title, k.x, k.z - k.d / 2 - 0.0075, 0.0072, C.ink, { sp: 0.3 });
  }
  build() {
    const { o, panel } = this, id = o.info.id, sets = o.knobs.map((k, s) => { const n = o.dials.filter((d) => d.s === s).length; return n ? new Many(panel, once(id + 'Knob' + s, () => (k.pointer ? pointerGeo(k.r, k.h, k) : knobGeo(k.r, k.h, k.ridges ?? 14, k))), n) : null; }), at = o.knobs.map(() => 0);
    for (const d of o.dials) { const i = at[d.s]++, k = o.knobs[d.s]; sets[d.s].color(i, d.cap || k.tint || '#ffffff'); this.controls.push({ ...d, kind: 'knob', param: d.id, w: k.r * 2.2, d: k.r * 2.2, h: k.h, m: sets[d.s], i, shown: 0.5 }); }
    // keys, grouped by size so the words are never stretched
    const views = o.views.map((v, i) => ({ id: 'view' + i, kind: 'view', text: v.name, tip: v.tip, view: i, ...o.viewKeys(i) })), keys = [...o.keys, ...views], sheet = once(id + 'Words', () => words([...new Set(keys.flatMap((k) => [k.text, ...(k.texts || [])]))], { w: 300, h: 72, size: 58, cols: 5 })), groups = new Map(); this.sheet = sheet;
    for (const k of keys) { const g = k.w.toFixed(4) + 'x' + k.d.toFixed(4); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(k); }
    for (const [g, list] of groups) {
      const { w, d } = list[0], lw = Math.min(w * 0.94, d * 0.86 * 300 / 72), m = new Many(panel, once('scopeKey' + g, () => rbox(w, 0.009, d, Math.min(0.0028, d * 0.22), 2)), list.length, { glow: true, roughness: 0.4, labels: { map: sheet.map, rect: [0, 0, lw, lw * 72 / 300] } });
      list.forEach((k, i) => this.controls.push({ ...k, what: k.kind, kind: 'button', label: k.text, h: 0.013, m, i, down: 0, lit: 0 }));
    }
    if (o.lamps?.length) { const g = once('scopeLamp', () => { const B = new Batch(); B.add('a', new T.SphereGeometry(1, 16, 8, 0, TAU, 0, Math.PI / 2), {}); const t = new T.Group(); B.build({ a: new T.MeshStandardMaterial() }, t); return t.children[0].geometry; }); this.lamps = new Many(panel, g, o.lamps.length, { glow: true, cast: false, roughness: 0.25 }); this.lampOn = {}; o.lamps.forEach((l, i) => { this.lamps.put(i, l.x, 0.0006, l.z, 0, l.r, l.r * 0.8, l.r); this.lampOn[l.id] = 0; }); }
  }

  // ---- the shape of a piece of gear ----
  plug(p) { this.port = this.values.port = p; }
  data() { return { params: this.values.all(), pattern: null }; }
  /** How thick the line is. FOCUS in the middle: as it was made; to the left soft, to the right thinner and thinner, with less light around it. was, a, b, c: the shape of the soft half. */
  line(was, a, b, c) {
    const { v, tube } = this, soft = was * Math.min(1, v.sharp * 2), k = Math.max(0, v.sharp * 2 - 1); tube.sigma = (a + b * (1 - soft) ** 2 + c * v.bright) * 0.18 ** k;
    tube.power *= 0.32 ** k; this.gu.glowK.value = 0.25 ** k; // a thin line holds all its light in little room: without this it would only get brighter
  }
  load(d) {
    const old = this.o.dials.find((k) => k.old), p = d?.params; if (old && Number.isFinite(p?.[old.old[0]]) && p[old.id] === undefined) d = { ...d, params: { ...p, [old.id]: 0.5 * Math.min(1, p[old.old[0]] / old.old[1]) } }; // saved before FOCUS could go finer
    this.letGo(); this.values.load({ ...this.first, ...(d?.params || {}) }); this.tube.wipe = true; this.reset?.();
  }
  start() {} stop() { this.letGo(); }
  /** Which starting view is on, or -1 once a knob was turned. */
  current() { const { v } = this, sets = this.sets ??= this.o.views.map((w) => Object.entries(w.params).filter((p) => p[0] !== 'sharp' && !w.any?.includes(p[0]))); next: for (let i = 0; i < sets.length; i++) { for (const p of sets[i]) if (Math.abs(v[p[0]] - p[1]) >= 1e-6 && !this.free(p[0], p[1], v[p[0]])) continue next; return i; } return -1; }
  /** A view that looks at music leaves the chosen gear alone; every view leaves FOCUS alone: how fine the line is, is taste. */
  free(id, wants, has) { return (id === 'source' || id === 'src1' || id === 'src2') && wants < TEST && (has < TEST || has === WALL || has > XY); }
  choose(i) { const w = this.o.views[i]; if (!w) return; if (w.again && this.current() === i) { w.again(this); return; } for (const id in w.params) if (id !== 'sharp' && !w.any?.includes(id) && !this.free(id, w.params[id], this.v[id])) this.values.set(id, w.params[id]); w.enter?.(this); this.reset?.(); } // any: values the view does not care about; again: pressed while it is on
  press(id) {
    const c = this.by[id]; if (!c) return; c.held = true; this.touched = c; this.touch = 4; this.moved = false; if (c.kind === 'knob') return; c.down = 1; const v = this.values;
    if (c.what === 'view') this.choose(c.view); else if (c.what === 'toggle') v.set(c.id, v.v[c.id] ? 0 : 1); else if (c.what === 'pick') v.set(c.of, c.is); else this.push?.(id);
  }
  release(id) { const c = this.by[id]; if (!c || !c.held) return; c.held = false; if (c.kind === 'knob' && c.steps && !c.plain && !this.moved) { const k = this.values.k.get(c.id), n = this.v[c.id] + 1; this.values.set(c.id, n > k.max ? k.min : n); } } // a click on a knob with steps = one step on
  letGo() { for (const c of this.controls || []) c.held = false; }
  /** Double click on a knob: back to its starting place. */
  toStart(id) { const c = this.by[id], k = c?.kind === 'knob' ? this.values.k.get(c.id) : null; if (!k) return false; c.raw = undefined; this.values.set(c.id, this.first?.[c.id] ?? k.default); this.touched = c; this.touch = 4; return true; }
  turn(id, amount) { const c = this.by[id]; if (c?.kind !== 'knob') return; if (Math.abs(amount) > 0.004) this.moved = true; drag(c, this.values, amount * (c.gear || 1)); this.touched = c; this.touch = 4; }
  key(code, down) {
    const n = /^Digit([1-9])$/.exec(code); if (n && this.by['view' + (n[1] - 1)]) { down ? this.press('view' + (n[1] - 1)) : this.release('view' + (n[1] - 1)); return 'view' + (n[1] - 1); }
    const s = { ArrowLeft: -1, ArrowRight: 1 }[code]; if (s && this.o.source) { if (down) { const k = this.values.k.get(this.o.source); this.values.set(this.o.source, (this.v[this.o.source] + s + k.max + 1) % (k.max + 1)); this.touched = this.by[this.o.source]; this.touch = 4; } return true; }
    if (code === 'Space' && this.o.space) { down ? this.press(this.o.space) : this.release(this.o.space); return this.o.space; } return false;
  }
  /** One line for the bottom of the screen: what the control in your hand does, else the keys. */
  get hint() { const c = this.touched; if (!c || this.touch <= 0) return this.o.hint; const t = c.tip || ''; if (c.kind !== 'knob') return `${c.text}: ${t}`; return `${c.label}: ${c.show ? c.show(this.v[c.id], this) : c.steps ? (c.long || c.steps)[this.v[c.id]] : this.values.text(c.id)}. ${t}`; }

  isOn(c) { const { v } = this; return c.what === 'toggle' ? !!v[c.id] : c.what === 'pick' ? v[c.of] === c.is : c.what === 'view' ? this.now === c.view : c.held || !!this.lit?.(c.id); }
  animate(dt) {
    this.touch -= dt; this.now = this.current(); const C = this.o.colours;
    for (const c of this.controls) {
      if (c.kind === 'knob') { if (c.seen === this.v[c.id] && dt < 1) continue; const to = this.values.unit(c.id); if (Math.abs(to - c.shown) > 1e-5 || dt >= 1) { c.shown = damp(c.shown, to, 30, dt); c.m.put(c.i, c.x, 0.0003, c.z, knobTurn(c.shown)); } else c.seen = this.v[c.id]; continue; }
      const on = this.isOn(c); if (c.calm && c.was === on && !c.held && dt < 1) continue; const dn = damp(c.down, c.held ? 1 : 0, c.held ? 45 : 16, dt), li = damp(c.lit, on ? 1 : 0, 22, dt); if (Math.abs(dn - c.down) < 1e-4 && Math.abs(li - c.lit) < 1e-4 && Math.abs(li - (on ? 1 : 0)) < 0.01 && dt < 1 && c.was === on) { c.calm = !c.held; continue; } c.calm = false; c.down = dn; c.lit = li;
      c.m.put(c.i, c.x, 0.0040 - 0.0028 * dn, c.z).glow(c.i, (c.shine ?? 1.0) * li); if (c.was !== on) { c.was = on; c.m.color(c.i, on ? c.c || C.on : C.key).cell(c.i, this.sheet.cell(c.text), on ? C.inkOn : C.inkKey); }
    }
    if (this.lamps) this.o.lamps.forEach((l, i) => { const k = this.lampOn[l.id]; if (l.was === undefined || this['lw' + i] !== k) { this['lw' + i] = k; this.lamps.color(i, k > 0.02 ? l.c : '#3a2c26').glow(i, k * 3.2); } });
    this.moveHands(dt);
  }

  // ---- hands: the right one goes to what is turned, the left one rests on the case ----
  rest() { const { o } = this; this.home = { x: o.W / 2 + 0.02, z: o.D / 2 - 0.12 }; this.h = { ...this.home, d: 0 }; this.camera = { ...this.look() }; this.stand = o.stand || { x: o.W / 2 + 0.33, z: o.depth / 2 + 0.44, heading: -2.42 }; this.moveHands(1); }
  look() { const { o, at } = this, d = Math.max(o.D, (o.W + 0.02) / 1.7778) * (o.near || 1.86), s = Math.sin(at.r), c = Math.cos(at.r), L = [0.012, at.p[1], at.p[2]]; return { eye: [0.012 + 0.10 * d * 0.6, at.p[1] + c * d + 0.08 * d * s, at.p[2] + s * d], look: L, fov: 34 }; }
  point(x, y, z) { const { r, p } = this.at, c = Math.cos(r), s = Math.sin(r); return [x + p[0], p[1] + y * c - z * s, p[2] + y * s + z * c]; }
  /** The robot stands on the right, its left hand follows along the edge of the panel and never covers glass or knobs. */
  moveHands(dt) {
    const { h, o } = this, to = this.touched && (this.touched.held || this.touch > 0) ? this.touched : null; h.z = damp(h.z, to ? to.z + 0.045 : this.home.z, 9, dt); h.d = damp(h.d, to ? 1 : 0, 9, dt); h.x = o.W / 2 + 0.030 - 0.012 * h.d;
    if (this.hands && to === h.to && Math.abs(h.z - h.was) < 1e-4) return; h.was = h.z; h.to = to; // hands at rest cost nothing
    if (this.far) { const { x, z } = this.stand; this.hands = { L: { p: [x - 0.46, 0.10, z - 0.42], dir: [-0.2, -0.1, -0.95], palm: [0, -1, 0], curl: 0.2 }, R: { p: [x + 0.06, 0.10, z - 0.46], dir: [-0.1, -0.1, -0.95], palm: [0, -1, 0], curl: 0.2 }, look: this.point(to ? to.x : 0, 0, to ? to.z : -0.05) }; return; } // behind a deep desk: hands lie on its edge
    const L = this.point(h.x, 0.035 + 0.02 * (1 - h.d), h.z), R = this.point(o.W / 2 + 0.055, -0.02, o.D / 2 - 0.05);
    this.hands = { L: { p: L, dir: [-0.42, 0.30, -0.86], palm: [-0.1, -0.75, -0.6], curl: 0.45 }, R: { p: R, dir: [-0.30, -0.15, -0.9], palm: [-0.9, -0.35, 0.1], curl: 0.5 }, look: this.point(to ? to.x : 0, 0, to ? to.z : -0.05) };
  }

  // ---- once per picture ----
  /** Only what can be seen costs anything. pixels = height of the glass on the screen, 0 = not in view. */
  update(dt) { this.animate(dt); }
  render(renderer, dt, pixels, level, exposure = 1) {
    if (pixels < 5) { if (this.tube.size && (this.away = (this.away || 0) + dt) > 3) this.tube.sleep(); this.done = 0; return false; }
    this.away = 0; this.wait += dt; if (pixels < 70 && !this.odd) { this.odd = true; return false; } this.odd = false; const t = Math.min(this.wait, 0.12); this.wait = 0; // small on the screen: every other picture is enough
    const F = this.feed; this.from = this.done > 0 && F.head >= this.done && F.head - this.done < 3900 ? this.done : F.from; this.done = F.head; // go on where the last picture stopped
    this.tube.fit(pixels, level); this.seconds ??= new Float32Array(this.tube.pens.length); this.trace(t); this.tube.draw(renderer, t, this.seconds); this.gu.tBeam.value = this.tube.texture; this.gu.on.value = exposure; return true;
  }
  /** Both sides of a source by the number of its selector. */
  source(v) { return v === TEST ? this.own.fill() : this.feed.get(sourceOf(v)); }
  /** Whether anything came out of SCOPE X and Y lately; for a word of help on the little window. */
  drawn(dt) { this.sinceXY = (this.sinceXY ?? 9) + dt; const { L, R } = this.feed.map.get('scope'), to = this.feed.written; for (let i = to - 900; i < to; i += 3) if (Math.abs(L[i & 16383]) + Math.abs(R[i & 16383]) > 1e-3) { this.sinceXY = 0; break; } return this.sinceXY < 1.5; }
  /** The test tone on the speakers, only while its switch is on. */
  voice(on, kind, freq) { const key = on ? kind + freq.toFixed(2) : ''; if (key === this.voiced) return; this.voiced = key; this.hear?.(on, kind, freq); }
}

/** Draw the scale once: everything in white on black. Coordinates in squares from the middle, y up. */
export function scaleTex(view, px, draw) {
  const c = document.createElement('canvas'), k = px / (2 * view[1]); c.height = px; c.width = Math.round(2 * view[0] * k); const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.translate(c.width / 2, c.height / 2); x.scale(k, -k); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = 'butt';
  draw({ x, line(a, b, a2, b2, t = 0.02, o = 1) { x.globalAlpha = o; x.lineWidth = t; x.beginPath(); x.moveTo(a, b); x.lineTo(a2, b2); x.stroke(); x.globalAlpha = 1; }, circle(a, b, r, t = 0.02, o = 1) { x.globalAlpha = o; x.lineWidth = t; x.beginPath(); x.arc(a, b, r, 0, TAU); x.stroke(); x.globalAlpha = 1; }, text(s, a, b, h, o = 1, turn = 0) { x.save(); x.globalAlpha = o; x.setTransform(1, 0, 0, 1, c.width / 2 + a * k, c.height / 2 - b * k); x.rotate(-turn); x.font = `700 ${h * k}px "Trebuchet MS","Segoe UI",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 0, h * k * 0.05); x.restore(); } });
  const t = new T.CanvasTexture(c); t.anisotropy = 8; return t;
}
export { CREAM, clamp };
