// What the pieces of gear are made of: printed panels, knobs, lit keys, piano keys, values, notes.
import * as T from '../lib/three.module.min.js';
import { Batch, rbox, cyl, lathe } from '../core/geo.js';
import { canvas, toTex } from '../core/textures.js';
import { TAU, clamp, damp } from '../core/util.js';

export const CREAM = '#f1e4c8';
const FONT = '"Trebuchet MS","Segoe UI",Verdana,sans-serif';
// Pieces that look the same on every spot are made once.
const made = new Map();
export const once = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key); };

// ---- printing on panels: x right, z towards the player, in metres from the middle ----
export function printed(W, D, draw, K = 2048) {
  const c = canvas(Math.round(W * K), Math.round(D * K), (x) => {
    const X = (v) => (v + W / 2) * K, Z = (v) => (v + D / 2) * K, S = (v) => v * K;
    const p = {
      x, X, Z, S,
      text(t, a, b, h, c = CREAM, { align = 'center', w = 700, sp = 0.6 } = {}) { x.font = `${w} ${S(h / 0.7)}px ${FONT}`; x.fillStyle = c; x.textAlign = align; x.textBaseline = 'middle'; x.letterSpacing = S(h * 0.07 * sp) + 'px'; x.fillText(t, X(a), Z(b) + S(h * 0.06)); },
      field(a, b, w, d, r, c) { x.fillStyle = c; x.beginPath(); x.roundRect(X(a - w / 2), Z(b - d / 2), S(w), S(d), S(r)); x.fill(); },
      frame(a, b, w, d, r, c, t = 0.0012) { x.strokeStyle = c; x.lineWidth = S(t); x.beginPath(); x.roundRect(X(a - w / 2), Z(b - d / 2), S(w), S(d), S(r)); x.stroke(); },
      line(a, b, a2, b2, c, t = 0.0012) { x.strokeStyle = c; x.lineWidth = S(t); x.lineCap = 'round'; x.beginPath(); x.moveTo(X(a), Z(b)); x.lineTo(X(a2), Z(b2)); x.stroke(); },
      ticks(a, b, r, n, c, { big = 4, len = 0.0024, more = 0.0018, t = 0.0009 } = {}) { // marks around a knob, from 7 to 5 o'clock
        x.strokeStyle = c; x.lineCap = 'round';
        for (let k = 0; k <= n; k++) { const g = (k / n * 270 - 225) * Math.PI / 180, m = k % big === 0, r1 = r + len + (m ? more : 0); x.lineWidth = S(m ? t * 1.7 : t); x.beginPath(); x.moveTo(X(a) + Math.cos(g) * S(r), Z(b) + Math.sin(g) * S(r)); x.lineTo(X(a) + Math.cos(g) * S(r1), Z(b) + Math.sin(g) * S(r1)); x.stroke(); }
      },
      around(a, b, r, k, n) { const g = (n ? k / n * 270 - 225 : -90) * Math.PI / 180; return [a + Math.cos(g) * r, b + Math.sin(g) * r]; }, // place of mark k of n
      grain(n, light = 'rgba(255,240,255,.018)', dark = 'rgba(0,0,0,.05)') { for (let i = 0; i < n; i++) { x.fillStyle = Math.random() < 0.5 ? light : dark; x.fillRect(Math.random() * W * K, Math.random() * D * K, 3, 3); } },
    };
    draw(p);
  });
  return toTex(c, { repeat: false });
}
export function face(tex, w, d, roughness = 0.55) {
  const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({ map: tex, roughness }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.0002; m.receiveShadow = true; return m;
}

// ---- knobs ----
export function knobGeo(r, h, ridges, { skirt = '#2b2730', ridge = '#1d1a22', cap = '#ffffff', mark = '#17131a', side = '#ffffff' } = {}) { // dark skirt, pale cap, pointer line
  const B = new Batch(), k = r / 0.019, box = (w, hh, d) => new T.BoxGeometry(w, hh, d);
  B.add('a', lathe([[0, 0], [r, 0], [r, h * 0.16], [r * 0.86, h * 0.26], [r * 0.80, h * 0.92], [r * 0.74, h], [0, h]].slice(1), 28), { c: skirt });
  for (let i = 0; i < ridges; i++) { const a = i / ridges * TAU; B.add('a', box(0.0022 * k, h * 0.62, 0.0022 * k), { p: [Math.sin(a) * r * 0.825, h * 0.58, Math.cos(a) * r * 0.825], r: [0, a, 0], c: ridge }); }
  B.add('a', cyl(r * 0.64, r * 0.64, 0.0016, 24), { p: [0, h, 0], c: cap });
  B.add('a', box(0.0034 * k, 0.0022, r * 0.98), { p: [0, h + 0.0004, -r * 0.46], c: mark }); B.add('a', box(0.0034 * k, h * 0.5, 0.0024), { p: [0, h * 0.62, -r * 0.83], c: side });
  B.add('a', box(0.0034 * k, 0.003, r * 0.2), { p: [0, h * 0.2, -r * 0.90], c: side });
  const tmp = new T.Group(); B.build({ a: new T.MeshStandardMaterial() }, tmp, {}); return tmp.children[0].geometry;
}
export const knobTurn = (v) => (135 - v * 270) * Math.PI / 180;

// ---- many of the same thing, each with its own colour, glow and printed label ----
// labels: { map, rect: [cx, cz, w, d] } prints on the flat top; each copy shows its own cell of the map.
function lit(labels) {
  const m = new T.MeshStandardMaterial({ roughness: 0.42 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute float aGlow; varying float vGlow;\n' + (labels ? 'attribute vec4 aCell; attribute vec3 aInk; varying vec4 vCell; varying vec3 vInk; varying vec3 vFlat;\n' : '')
      + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;' + (labels ? 'vCell = aCell; vInk = aInk; vFlat = vec3(position.xz, normal.y);' : ''));
    if (labels) { s.uniforms.tLabel = { value: labels.map }; s.uniforms.uRect = { value: new T.Vector4(...labels.rect) }; }
    s.fragmentShader = 'varying float vGlow;\n' + (labels ? 'varying vec4 vCell; varying vec3 vInk; varying vec3 vFlat; uniform sampler2D tLabel; uniform vec4 uRect; float ink = 0.0;\n' : '')
      + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + (labels ? `
        { vec2 q = (vFlat.xy - uRect.xy) / uRect.zw + 0.5; vec2 k = clamp(q, 0.0, 1.0);
          ink = texture2D(tLabel, vec2(vCell.x + k.x * vCell.z, vCell.y + (1.0 - k.y) * vCell.w)).a; ink = smoothstep(0.12, 0.62, ink) * step(0.5, vFlat.z) * step(abs(q.x - 0.5), 0.5) * step(abs(q.y - 0.5), 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, vInk, ink); }` : ''))
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow' + (labels ? ' * (1.0 - ink) + vInk * ink * 0.25' : '') + ';');
  };
  m.customProgramCacheKey = () => (labels ? 'lit-label' : 'lit');
  return m;
}
const M4 = new T.Matrix4(), Q = new T.Quaternion(), P3 = new T.Vector3(), S3 = new T.Vector3(), EU = new T.Euler(), C3 = new T.Color();
export class Many {
  constructor(parent, geo, n, { glow = false, labels = null, material, cast = true, roughness } = {}) {
    const mat = material || (glow || labels ? lit(labels) : new T.MeshStandardMaterial({ vertexColors: !!geo.attributes.color, roughness: roughness ?? 0.45 }));
    if (roughness !== undefined) mat.roughness = roughness;
    let g = geo;
    if (glow || labels) { // same shape, own list of glows
      g = new T.BufferGeometry(); g.setIndex(geo.index); for (const k of ['position', 'normal']) g.setAttribute(k, geo.attributes[k]);
      g.setAttribute('aGlow', this.glows = new T.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(T.DynamicDrawUsage));
      if (labels) { g.setAttribute('aCell', this.cells = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('aInk', this.inks = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3)); }
    }
    const m = this.mesh = new T.InstancedMesh(g, mat, n); m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.castShadow = cast && !mat.isMeshBasicMaterial; m.receiveShadow = !mat.isMeshBasicMaterial; m.frustumCulled = false; for (let i = 0; i < n; i++) m.setColorAt(i, C3.set('#ffffff')); parent.add(m);
  }
  put(i, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0) { this.mesh.setMatrixAt(i, M4.compose(P3.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, 0)), S3.set(sx, sy, sz))); this.mesh.instanceMatrix.needsUpdate = true; return this; }
  color(i, c) { this.mesh.setColorAt(i, C3.set(c)); this.mesh.instanceColor.needsUpdate = true; return this; }
  rgb(i, r, g, b) { this.mesh.setColorAt(i, C3.setRGB(r, g, b)); this.mesh.instanceColor.needsUpdate = true; return this; }
  cell(i, c, ink = '#2a1f1a') { this.cells.setXYZW(i, ...c); C3.set(ink); this.inks.setXYZ(i, C3.r, C3.g, C3.b); this.cells.needsUpdate = this.inks.needsUpdate = true; return this; }
  glow(i, to, speed, dt) { this.glows.array[i] = speed ? damp(this.glows.array[i], to, speed, dt) : to; this.glows.needsUpdate = true; return this; }
}
// A sheet of words; cell(word) says where each one is.
export function words(list, { w = 256, h = 64, size = 40, cols = 4, weight = 700, wrap = false } = {}) { // wrap: names of more words go on two lines
  const rows = Math.ceil(list.length / cols), at = new Map();
  const c = canvas(w * cols, h * rows, (x) => {
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    list.forEach((t, i) => { const a = i % cols, b = Math.floor(i / cols), cut = wrap ? t.lastIndexOf(' ') : -1; let s = size;
      if (cut > 0) { const two = [t.slice(0, cut), t.slice(cut + 1)]; do { x.font = `${weight} ${s}px ${FONT}`; s -= 1; } while (Math.max(...two.map((q) => x.measureText(q).width)) > w * 0.95 && s > 8); two.forEach((q, k) => x.fillText(q, (a + 0.5) * w, (b + 0.54) * h + (k - 0.5) * s * 1.12)); at.set(t, [a / cols, 1 - (b + 1) / rows, 1 / cols, 1 / rows]); return; }
      do { x.font = `${weight} ${s}px ${FONT}`; s -= 1; } while (x.measureText(t).width > w * 0.95 && s > 8); x.fillText(t, (a + 0.5) * w, (b + 0.54) * h); at.set(t, [a / cols, 1 - (b + 1) / rows, 1 / cols, 1 / rows]); });
  });
  return { map: toTex(c, { repeat: false, srgb: false }), cell: (t) => at.get(t) || [0, 0, 0, 0] };
}
// A small glowing screen that can show any words.
export class Screen {
  constructor(parent, w, d, { px = 2400, color = '#ffb45c', back = '#120a08', bright = 1.7 } = {}) {
    this.c = canvas(Math.round(w * px), Math.round(d * px)); this.t = toTex(this.c, { repeat: false }); this.color = color; this.back = back; this.was = null;
    this.mesh = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: this.t, color: new T.Color(bright, bright, bright) })); this.mesh.rotation.x = -Math.PI / 2; parent.add(this.mesh);
  }
  /** lines: [[text, x 0..1, y 0..1, size 0..1 of the height, align?, colour?]] ; bar: 0..1; curve: [[x, y], ...] 0..1, y up */
  show(lines, bar = null, curve = null) {
    const key = JSON.stringify([lines, bar === null ? null : Math.round(bar * 200), curve]); if (key === this.was) return; this.was = key;
    const { width: W, height: H } = this.c, x = this.c.getContext('2d'); x.fillStyle = this.back; x.fillRect(0, 0, W, H);
    for (const [t, a, b, s, align = 'center', c] of lines) { let z = s * H; x.fillStyle = c || this.color; x.textAlign = align; x.textBaseline = 'middle'; do { x.font = `700 ${z}px ${FONT}`; z *= 0.96; } while (x.measureText(t).width > W * 0.94 && z > 6); x.fillText(t, a * W, b * H + s * H * 0.05); }
    if (bar !== null) { x.globalAlpha = 0.25; x.fillStyle = this.color; x.fillRect(W * 0.05, H * 0.82, W * 0.9, H * 0.08); x.globalAlpha = 1; x.fillRect(W * 0.05, H * 0.82, W * 0.9 * clamp(bar, 0, 1), H * 0.08); }
    if (curve) { x.strokeStyle = this.color; x.lineWidth = H * 0.045; x.lineJoin = x.lineCap = 'round'; x.beginPath(); curve.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * W, (1 - b) * H)); x.stroke(); }
    this.t.needsUpdate = true;
  }
}
/** Draw anything on a screen: paint(key, draw) calls draw(context, width, height) when key changes. */
Screen.prototype.paint = function (key, draw) { if (key === this.was) return; this.was = key; const { width: W, height: H } = this.c, x = this.c.getContext('2d'); x.fillStyle = this.back; x.fillRect(0, 0, W, H); draw(x, W, H); this.t.needsUpdate = true; };
/** The picture of an envelope between x0 and x1: up, down, stay, away. */
export const envelopeCurve = (a, d, s, r, x0 = 0.52, x1 = 0.97, y0 = 0.16, y1 = 0.86) => { const w = x1 - x0, h = y1 - y0, p = [[x0, y0], [x0 + w * 0.27 * a + 0.004, y1], [x0 + w * (0.27 * a + 0.06 + 0.24 * d), y0 + h * s], [x0 + w * 0.70, y0 + h * s], [x0 + w * (0.72 + 0.28 * r), y0]]; return p.map((q) => q.map((v) => Math.round(v * 500) / 500)); };

// ---- values: the real parameters of the sound, and where a knob stands for them ----
/** Are two settings alike? They are numbers, or lists of numbers. */
export const same = (a, b) => (Array.isArray(a) ? Array.isArray(b) && a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-6) : Math.abs(a - b) < 1e-6);
export class Values {
  /** knobs: [{ id, label, min, max, default, steps?, unit? }] as the sound modules list them */
  constructor(knobs) { this.k = new Map(knobs.map((k) => [k.id, k])); this.v = {}; this.port = null; this.load(null); }
  load(given) { for (const [id, k] of this.k) { const v = given?.[id]; this.v[id] = k.list ? this.whole(k, v) || k.default : Number.isFinite(v) ? this.fit(k, v) : k.default; } }
  /** A drawing: a list of numbers, always replaced as a whole. null if it is not one. */
  whole(k, v) { return Array.isArray(v) && v.length > 0 && v.length <= k.count && v.every(Number.isFinite) ? v.map((q) => clamp(q, k.min, k.max)) : null; }
  fit(k, v) { v = clamp(v, k.min, k.max); return k.steps ? Math.round(v) : v; }
  has(id) { return this.k.has(id); }
  set(id, v) { const k = this.k.get(id); if (!k) return false; if (k.list) { v = this.whole(k, v); if (!v || same(v, this.v[id])) return false; } else { if (!Number.isFinite(v)) return false; v = this.fit(k, v); if (v === this.v[id]) return false; } this.v[id] = v; this.port?.param(id, v); this.port?.changed(); return true; }
  all() { return { ...this.v }; }
  unit(id) { const k = this.k.get(id); return (this.v[id] - k.min) / (k.max - k.min); } // 0..1
  fromUnit(id, u) { const k = this.k.get(id); return k.min + clamp(u, 0, 1) * (k.max - k.min); }
  text(id) { const k = this.k.get(id), v = this.v[id]; if (k.steps) return String(k.steps[v - k.min]); if (k.min < 0) { const n = k.unit ? v.toFixed(2) : String(Math.round(v / k.max * 100)); return (v > 0.004 ? '+' : '') + n; } return String(Math.round(this.unit(id) * 100)); }
}
// Turning a control: adds up small drags, so knobs with clicks step and never get stuck.
export function drag(c, values, amount) {
  const k = values.k.get(c.param); if (c.raw === undefined || c.rawOf !== values.v[c.param]) c.raw = values.unit(c.param);
  c.raw = clamp(c.raw + amount * (k.steps ? 1.3 : 1), 0, 1); const was = values.v[c.param]; values.set(c.param, values.fromUnit(c.param, c.raw)); c.rawOf = values.v[c.param]; return was !== c.rawOf;
}

// ---- notes that are being held. Every key has its own hold, and letting go always works. ----
export class Notes {
  constructor(on, off) { this.on = on; this.off = off; this.held = new Map(); }
  down(who, pitch, vel = 0.8) { if (this.held.has(who)) this.up(who); this.held.set(who, pitch); this.on(pitch, vel); }
  up(who) { const p = this.held.get(who); if (p === undefined) return; this.held.delete(who); for (const q of this.held.values()) if (q === p) return; this.off(p); }
  all() { for (const w of [...this.held.keys()]) this.up(w); }
  has(pitch) { for (const p of this.held.values()) if (p === pitch) return true; return false; }
}

// ---- piano keys ----
export const NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const noteName = (p) => NOTE[((p % 12) + 12) % 12] + (Math.floor(p / 12) - 1);
const isBlack = (p) => [1, 3, 6, 8, 10].includes(((p % 12) + 12) % 12);
// The computer keys as a piano: home row white, the row above black.
export const PIANO_CODES = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK', 'KeyO', 'KeyL', 'KeyP', 'Semicolon', 'Quote'];
const SIGN = ['A', 'W', 'S', 'E', 'D', 'F', 'T', 'G', 'Y', 'H', 'U', 'J', 'K', 'O', 'L', 'P', ';', "'"];
export class Piano {
  /** from: pitch of the first key (a C); x: its left edge; z: the far end of the keys */
  constructor(parent, { from, count, x, y = 0, z, unit, length, glow = '#ffb45c', white = '#efe6d2', black = '#231e22' }) {
    Object.assign(this, { from, count, unit, length, y, z, group: parent, down: new Float32Array(count), tint: glow });
    const pitches = Array.from({ length: count }, (_, i) => from + i), wh = pitches.filter((p) => !isBlack(p)), bl = pitches.filter(isBlack);
    const gW = once(`wk${unit}_${length}`, () => rbox(unit - 0.0014, 0.02, length, 0.003, 2).translate(0, -0.01, length / 2)), LB = length * 0.62;
    const gB = once(`bk${unit}_${length}`, () => rbox(unit * 0.56, 0.022, LB, 0.0035, 2).translate(0, 0.0, LB / 2));
    const sheet = once('pianoSigns', () => words(SIGN, { w: 64, h: 64, size: 46, cols: 6 }));
    this.sheet = sheet;
    this.whites = new Many(parent, gW, wh.length, { glow: true, roughness: 0.32, labels: { map: sheet.map, rect: [0, length * 0.87, 0.022, 0.022] } });
    this.blacks = new Many(parent, gB, bl.length, { glow: true, roughness: 0.3, labels: { map: sheet.map, rect: [0, LB * 0.80, 0.0195, 0.0195] } });
    this.controls = []; this.at = new Map();
    let n = 0; for (const p of pitches) if (!isBlack(p)) { const cx = x + (n + 0.5) * unit; this.at.set(p, { p, x: cx, i: n, black: false }); this.whites.color(n, white); n++; }
    bl.forEach((p, i) => { const s = { 1: -0.09, 3: 0.09, 6: -0.12, 8: 0, 10: 0.12 }[((p % 12) + 12) % 12]; this.at.set(p, { p, x: this.at.get(p - 1).x + unit * (0.5 + s), i, black: true }); this.blacks.color(i, black); });
    for (const k of this.at.values()) this.controls.push({ id: 'note' + k.p, kind: 'piano', label: noteName(k.p), tip: 'Play this note. Nearer the front edge is louder', pitch: k.p, on: parent, x: k.x, z: z + (k.black ? LB : length) / 2, w: k.black ? unit * 0.56 : unit, d: k.black ? LB : length, low: k.black ? y : y - 0.02, h: y + (k.black ? 0.011 : 0) });
    this.width = n * unit; this.x = x; this.LB = LB; this.show(from);
  }
  /** Print the computer keys on the piano keys they play. */
  show(base) { this.base = base; for (const k of this.at.values()) { const s = SIGN[k.p - base]; (k.black ? this.blacks : this.whites).cell(k.i, s ? this.sheet.cell(s) : [0, 0, 0, 0], k.black ? '#efe4cc' : '#4a4038'); } }
  pitchOf(code) { const i = PIANO_CODES.indexOf(code); return i < 0 ? null : this.base + i; }
  place(p) { return this.at.get(p) || null; }
  update(dt, notes) {
    let moving = false;
    for (const k of this.at.values()) {
      const i = k.p - this.from, on = notes.has(k.p), was = this.down[i]; this.down[i] = damp(was, on ? 1 : 0, on ? 60 : 22, dt); if (Math.abs(this.down[i] - was) > 1e-4) moving = true;
      const m = k.black ? this.blacks : this.whites, lit = this.lit?.(k.p) ?? (on ? 0.35 : 0); // `lit`: a piece may light keys itself
      if (k.was === undefined || Math.abs(k.was - this.down[i]) > 1e-5) { k.was = this.down[i]; m.put(k.i, k.x, this.y, this.z, 0, 1, 1, 1, this.down[i] * (k.black ? 0.075 : 0.065)); }
      if (Math.abs(m.glows.array[k.i] - lit) > 1e-3) m.glow(k.i, lit, 30, dt);
    }
    return moving;
  }
}
